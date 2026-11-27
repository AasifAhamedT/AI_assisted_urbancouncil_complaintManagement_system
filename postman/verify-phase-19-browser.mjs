// Local Docker UI regression check using an isolated headless Edge profile.
// Prerequisite: npm install --prefix storage/phase19/browser-tool playwright
import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";
import { chromium } from "../storage/phase19/browser-tool/node_modules/playwright/index.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const env = parse(await readFile(resolve(root, "infra/.env")));
assert.equal(env.PUBLIC_ORIGIN, "http://localhost:8080");
const state = JSON.parse(await readFile(resolve(root, "storage/phase19/demo-state.json")));
const output = resolve(root, "storage/phase19/browser-results");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "msedge", headless: true });
let step = "start";
const errors = [];
const results = [];
async function signIn(email, password, viewport = { width: 1440, height: 1000 }) {
  const context = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await context.newPage();
  page.on("pageerror", () => errors.push("uncaught page error"));
  page.on("console", message => {
    if (message.type() === "error" && /Content Security Policy/i.test(message.text())) errors.push("browser policy violation");
  });
  page.on("request", request => {
    if (request.url().includes("/api/v1/api/v1/")) errors.push("duplicated API prefix");
  });
  await page.goto(`${env.PUBLIC_ORIGIN}/login`);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(url => !url.pathname.includes("/login"), { timeout: 25_000 });
  return { page, context };
}
try {
  step = "administrator sign-in and reports";
  const { page, context } = await signIn(env.ADMIN_BOOTSTRAP_EMAIL, env.ADMIN_BOOTSTRAP_PASSWORD);
  const reportsPage = await page.goto(`${env.PUBLIC_ORIGIN}/reports`);
  assert.ok(reportsPage?.headers()["content-security-policy"]?.includes("script-src 'self'"));
  await page.getByRole("heading", { name: "Reports and analytics" }).waitFor();
  await page.getByRole("button", { name: "Download CSV", exact: true }).waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll("button")].some(b => b.textContent.includes("Download CSV") && !b.disabled));
  await page.screenshot({ path: resolve(output, "admin-reports-desktop.png"), fullPage: true });
  for (const format of ["CSV", "PDF"]) {
    step = `administrator ${format} download`;
    const downloaded = page.waitForEvent("download", { timeout: 60_000 });
    await page.getByRole("button", { name: `Download ${format}`, exact: true }).click();
    const file = await downloaded;
    assert.equal(await file.failure(), null);
    await file.saveAs(resolve(output, `admin-report.${format.toLowerCase()}`));
  }
  const csv = await readFile(resolve(output, "admin-report.csv"), "utf8");
  assert.ok(csv.includes("All departments") && csv.includes("Docker Demo Department B"));
  const pdf = await readFile(resolve(output, "admin-report.pdf"));
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  results.push("Administrator login, reports, CSV and PDF downloads");
  step = "mobile report layout";
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  // A viewport change starts the sidebar's CSS transition; inspect the settled layout.
  await page.waitForFunction(() => document.querySelector(".sidebar")?.getBoundingClientRect().right <= 0);
  await page.screenshot({ path: resolve(output, "admin-reports-mobile.png"), fullPage: true });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  results.push("Mobile reports fit the viewport");
  step = "internal service readiness display";
  await page.goto(`${env.PUBLIC_ORIGIN}/admin/integrations`);
  await page.locator(".service-card").first().waitFor();
  assert.equal(await page.locator(".service-card").count(), 2);
  for (const text of await page.locator(".service-heading").allTextContents()) assert.match(text, /ready/i);
  await page.screenshot({ path: resolve(output, "services-ready.png"), fullPage: true });
  results.push("Both internal services displayed ready");
  await context.close();

  for (const [role, email, password, expectedCount] of [
    ["Citizen", state.citizenEmail, state.citizenPassword, 1],
    ["Department A", state.departmentAEmail, state.departmentAPassword, 0],
    ["Department B", state.departmentBEmail, state.departmentBPassword, 1]
  ]) {
    step = `${role} login and scoped complaint list`;
    const { page: rolePage, context: roleContext } = await signIn(email, password);
    const listing = rolePage.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/complaints" && response.request().method() === "GET");
    await rolePage.goto(`${env.PUBLIC_ORIGIN}/complaints`);
    const response = await listing;
    assert.equal(response.status(), 200);
    const body = await response.json();
    assert.equal(body.data.items.length, expectedCount);
    if (expectedCount) await rolePage.getByText("Docker demo uncollected rubbish", { exact: true }).waitFor();
    else await rolePage.getByText("No matching complaints", { exact: true }).waitFor();
    await rolePage.screenshot({ path: resolve(output, `${role.toLowerCase().replaceAll(" ", "-")}-complaints.png`), fullPage: true });
    results.push(`${role} browser list contained ${expectedCount} authorized complaints`);
    if (role === "Citizen") {
      step = "citizen mobile complaint form and map under browser policy";
      await rolePage.setViewportSize({ width: 390, height: 844 });
      // Verify the browser request and referrer without relying on the public tile server.
      await rolePage.route("https://tile.openstreetmap.org/**", route => route.fulfill({
        contentType: "image/png",
        body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jcBAAAAAASUVORK5CYII=", "base64")
      }));
      const tile = rolePage.waitForRequest(request => request.url().startsWith("https://tile.openstreetmap.org/"));
      await rolePage.goto(`${env.PUBLIC_ORIGIN}/complaints/new`);
      assert.equal((await tile).headers().referer, `${env.PUBLIC_ORIGIN}/`);
      await rolePage.locator(".leaflet-map").click({ position: { x: 115, y: 95 } });
      assert.ok(await rolePage.getByLabel("Latitude").inputValue());
      assert.ok(await rolePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      results.push("Citizen mobile complaint form and map interaction passed with the browser policy enabled");
    }
    await roleContext.close();
  }
  assert.equal(errors.length, 0, "Browser errors observed");
  await writeFile(resolve(output, "result.json"), JSON.stringify({ status: "passed", results, pageErrors: errors.length }, null, 2));
  console.log(JSON.stringify({ status: "passed", results, pageErrors: errors.length }));
} catch {
  console.error(`Docker browser verification failed at: ${step}. Credentials and browser input are intentionally omitted.`);
  process.exitCode = 1;
} finally { await browser.close(); }
