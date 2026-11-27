// Local demo runtime smoke check. No database/domain writes or provider calls.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";
import { dockerExecutable } from "./docker-path.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
if (args.some(arg => arg !== "--staging")) throw new Error("Only --staging is supported.");
const staging = args.includes("--staging");
const settingsFile = staging ? "infra/.env.staging" : "infra/.env";
const compose = staging
  ? ["compose", "--env-file", settingsFile, "-p", "sucms-staging", "-f", "infra/compose.yaml", "-f", "infra/compose.staging.yaml"]
  : ["compose", "--env-file", settingsFile, "-f", "infra/compose.yaml"];
let step = staging ? "load local staging settings" : "load local demo settings";
try {
  const settings = parse(await readFile(resolve(root, settingsFile)));
  const origin = new URL(settings.PUBLIC_ORIGIN);
  const localOrigin = ["localhost", "127.0.0.1"].includes(origin.hostname);
  assert.ok(localOrigin || (staging && origin.protocol === "https:"), "Staging must use HTTPS unless it is a local rehearsal");
  const docker = args => execFileSync(dockerExecutable(), [...compose, ...args], {
    cwd: root, encoding: "utf8", timeout: 30_000, stdio: ["ignore", "pipe", "pipe"]
  }).trim();
  step = "check container health and published ports";
  const statusText = docker(["ps", "--format", "json"]);
  const status = statusText.startsWith("[") ? JSON.parse(statusText)
    : statusText.split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
  for (const name of ["mysql", "api", "ai-classifier", "rag", "web"]) {
    const service = status.find(item => item.Service === name);
    assert.equal(service?.State, "running");
    assert.equal(service.Health, "healthy");
    const published = (service.Publishers || []).filter(port => port.PublishedPort > 0);
    assert.equal(published.length, name === "web" ? 1 : 0);
    if (name === "web") assert.equal(published[0].URL, "127.0.0.1");
  }
  if (staging) {
    step = "check the staging MySQL LTS version";
    assert.match(docker(["exec", "-T", "mysql", "mysql", "--version"]), /\bVer 8\.4\./);
  }
  step = "check public SPA and gateway authorization";
  const page = await fetch(new URL("/login", origin), { signal: AbortSignal.timeout(10_000) });
  assert.equal(page.status, 200);
  assert.ok((await page.text()).includes('id="root"'));
  const identity = await fetch(new URL("/api/v1", origin), { signal: AbortSignal.timeout(10_000) });
  assert.equal(identity.status, 200);
  assert.equal((await identity.json()).data.service, "api");
  const privateRoute = await fetch(new URL("/api/v1/complaints", origin), { signal: AbortSignal.timeout(10_000) });
  assert.equal(privateRoute.status, 401);
  step = "check all six database connections from the API container";
  const ready = JSON.parse(docker(["exec", "-T", "api", "node", "-e",
    "fetch('http://127.0.0.1:4000/ready').then(r=>r.json()).then(r=>console.log(JSON.stringify(r))).catch(()=>process.exit(1))"]));
  assert.equal(ready.status, "ready");
  assert.equal(Object.keys(ready.databases).length, 6);
  assert.ok(Object.values(ready.databases).every(value => value === true));
  for (const [service, port, path, method] of [
    ["ai-classifier", 8001, "/v1/classify", "POST"], ["rag", 8002, "/v1/documents", "GET"]
  ]) {
    step = `check ${service} rejects unauthenticated internal calls`;
    const code = `import urllib.request, urllib.error
try:
    urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:${port}${path}', method='${method}'), timeout=5)
    raise AssertionError('Unauthenticated call accepted')
except urllib.error.HTTPError as error:
    assert error.code == 401
print('protected')`;
    assert.equal(docker(["exec", "-T", service, "python", "-c", code]), "protected");
  }
  console.log(`${staging ? "Staging rehearsal" : "Docker"} smoke checks passed: five healthy services, loopback-only web, six ready databases, SPA routing, public API authorization, and internal service protection${staging ? ", with MySQL 8.4 LTS" : ""}.`);
  console.log("Provider readiness, role workflows, uploads/restart persistence, and PDF downloads require the documented demo walkthrough.");
} catch {
  // Do not print child-process output or resolved configuration containing secrets.
  console.error(`Docker smoke check failed at: ${step}. Check Docker status and the deployment guide.`);
  process.exitCode = 1;
}
