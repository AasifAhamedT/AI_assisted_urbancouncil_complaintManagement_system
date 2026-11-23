// Docker-only synthetic workflow verification. Creates clearly labelled demo data.
// --persistence rechecks saved records/files without creating new domain records.
// Provider calls use synthetic complaint/document content; secrets never print.
import assert from "node:assert/strict";
import { randomBytes, createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";
import { dockerExecutable } from "../scripts/docker-path.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const settings = parse(await readFile(resolve(root, "infra/.env")));
const origin = settings.PUBLIC_ORIGIN;
assert.equal(origin, "http://localhost:8080", "This fixture run targets the isolated local Docker demo only");
const compose = ["compose", "--env-file", "infra/.env", "-f", "infra/compose.yaml"];
const webId = execFileSync(dockerExecutable(), [...compose, "ps", "-q", "web"], { cwd: root, encoding: "utf8" }).trim();
assert.ok(webId, "Docker web must already be running before demo fixtures are created");
const ports = JSON.parse(execFileSync(dockerExecutable(), ["inspect", "--format", "{{json .NetworkSettings.Ports}}", webId], { encoding: "utf8" }));
assert.deepEqual(ports["8080/tcp"], [{ HostIp: "127.0.0.1", HostPort: "8080" }]);
const statePath = resolve(root, "storage/phase19/demo-state.json");
const persistence = process.argv.includes("--persistence");
let state;
let checks = 0;
let step = "initialize";
const hash = value => createHash("sha256").update(value).digest("hex");
const check = (condition, message) => { assert.ok(condition, message); checks++; };
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const save = async () => { await mkdir(dirname(statePath), { recursive: true }); await writeFile(statePath, JSON.stringify(state, null, 2), { mode: 0o600 }); };
async function api(path, token, body, method = "GET", status = 200, headers = {}) {
  const response = await fetch(`${origin}/api/v1${path}`, {
    method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body && !Buffer.isBuffer(body) ? { "Content-Type": "application/json" } : {}), ...headers },
    ...(body ? { body: Buffer.isBuffer(body) ? body : JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(180_000)
  });
  const json = response.status === 204 ? {} : await response.json();
  check(response.status === status, `${method} ${path} expected ${status}; got ${response.status} (${json.error?.code || "no code"})`);
  return json.data;
}
async function login(email, password) {
  return (await api("/auth/login", null, { email, password }, "POST")).tokens.accessToken;
}
async function attachmentBytes(token) {
  const response = await fetch(`${origin}/api/v1/complaints/${state.complaintId}/attachments/${state.attachmentId}/content`, {
    headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000)
  });
  check(response.status === 200, "Authorized attachment download failed");
  return Buffer.from(await response.arrayBuffer());
}

try {
  step = "administrator login";
  const admin = await login(settings.ADMIN_BOOTSTRAP_EMAIL, settings.ADMIN_BOOTSTRAP_PASSWORD);
  if (persistence) {
    state = JSON.parse(await readFile(statePath, "utf8"));
    check(state.workflowCompleted === true, "Complete the initial workflow before persistence verification");
  } else {
    try { await readFile(statePath); throw new Error("Saved fixture state exists; use --persistence instead of creating duplicates"); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
    const suffix = randomBytes(4).toString("hex");
    state = { suffix, citizenEmail: `docker-citizen-${suffix}@example.test`,
      departmentAEmail: `docker-dept-a-${suffix}@example.test`, departmentBEmail: `docker-dept-b-${suffix}@example.test`,
      citizenPassword: `Demo-Aa9-${randomBytes(18).toString("hex")}`,
      departmentAPassword: `Demo-Aa9-${randomBytes(18).toString("hex")}`,
      departmentBPassword: `Demo-Aa9-${randomBytes(18).toString("hex")}` };
    await save();
    step = "synthetic Departments, accounts, and category routing";
    for (const side of ["A", "B"]) {
      const department = (await api("/admin/departments", admin, {
        code: `DEMO_${side}_${suffix.toUpperCase()}`, name: `Docker Demo Department ${side}`,
        description: "Synthetic academic test department. Not an official Council responsibility."
      }, "POST", 201)).department;
      state[`department${side}Id`] = department.id;
      await api("/admin/department-accounts", admin, { departmentId: department.id,
        email: state[`department${side}Email`], password: state[`department${side}Password`],
        displayName: `Docker Demo Department ${side}` }, "POST", 201);
      await save();
    }
    state.categoryId = (await api("/admin/categories", admin, { code: `DEMO_WASTE_${suffix.toUpperCase()}`,
      name: "Docker demo waste collection", description: "Synthetic rubbish collection complaint category for academic testing only." }, "POST", 201)).category.id;
    await api(`/admin/categories/${state.categoryId}/department-mapping`, admin, { departmentId: state.departmentAId }, "PUT");
    await api("/auth/register", null, { email: state.citizenEmail, password: state.citizenPassword, displayName: "Docker Demo Citizen" }, "POST", 201);
    await save();
  }
  const citizen = await login(state.citizenEmail, state.citizenPassword);
  const departmentA = await login(state.departmentAEmail, state.departmentAPassword);
  const departmentB = await login(state.departmentBEmail, state.departmentBPassword);
  const fixture = await readFile(resolve(root, "postman/fixtures/phase-8-evidence.pdf"));

  if (!persistence) {
    step = "durable synthetic complaint, attachment, and GIS location";
    state.complaintId = (await api("/complaints", citizen, { title: "Docker demo uncollected rubbish",
      description: "Synthetic academic test only: rubbish bags remain uncollected beside a fictional demonstration street.",
      categoryId: state.categoryId }, "POST", 201)).complaint.id;
    await save();
    state.attachmentId = (await api(`/complaints/${state.complaintId}/attachments`, citizen, fixture, "POST", 201,
      { "Content-Type": "application/pdf", "X-Filename": "docker-demo-evidence.pdf" })).attachment.id;
    state.attachmentHash = hash(fixture);
    await api(`/gis/complaints/${state.complaintId}/location`, citizen, {
      latitude: 8.498, longitude: 81.179, addressText: "Synthetic demo location", locationDescription: "Academic fixture; not a real incident"
    }, "PUT");
    await save();
    step = "classification recommendation and Administrator approval";
    let review;
    for (let attempt = 0; attempt < 50; attempt++) {
      review = await api(`/admin/classifications/${state.complaintId}`, admin);
      if (review.recommendation) break;
      await pause(1000);
    }
    check(Boolean(review.recommendation), "Classification attempt was not recorded");
    check(review.recommendation.validationStatus === "VALID", "Configured classifier did not return a valid recommendation");
    check(review.recommendation.recommendedCategoryId === state.categoryId, "Classifier escaped the only active demo category");
    state.classificationResult = review.recommendation;
    await api(`/admin/classifications/${state.complaintId}/review`, admin, {
      categoryId: state.categoryId, version: review.complaint.version,
      reason: "Synthetic Docker demo: administrator confirms the configured test category."
    }, "POST");
    step = "Department isolation before reassignment";
    let complaint = (await api(`/complaints/${state.complaintId}`, departmentA)).complaint;
    check(complaint.assignedDepartmentId === state.departmentAId, "Initial assignment mismatch");
    await api(`/complaints/${state.complaintId}`, departmentB, null, "GET", 404);
    await api(`/complaints/${state.complaintId}/attachments`, departmentB, null, "GET", 404);
    await api(`/gis/complaints/${state.complaintId}/location`, departmentB, null, "GET", 404);
    complaint = (await api(`/complaints/${state.complaintId}/status`, departmentA, {
      status: "UNDER_REVIEW", version: complaint.version, reason: "Synthetic Docker workflow verification."
    }, "PATCH")).complaint;
    step = "reassignment lifecycle and immediate access transfer";
    state.reassignmentId = (await api("/reassignments", departmentA, { complaintId: state.complaintId,
      reason: "Synthetic demo: transfer to the second test department for isolation verification." }, "POST", 201)).reassignment.id;
    await api(`/reassignments/${state.reassignmentId}/decision`, admin, { decision: "APPROVED",
      targetDepartmentId: state.departmentBId, decisionReason: "Synthetic verification of approved assignment transfer." }, "POST");
    await save();
    step = "synthetic knowledge ingestion";
    const before = await api("/knowledge/documents", admin);
    check(before.documents.length === 0, "Provider smoke test requires an empty isolated Docker knowledge corpus");
    const text = await readFile(resolve(root, "postman/fixtures/phase-16-knowledge-v2.txt"));
    const ingestion = await api("/knowledge/documents?title=Docker%20Academic%20Verification&versionNote=Synthetic%20Docker%20demo", admin, text,
      "POST", 201, { "Content-Type": "text/plain", "X-Filename": "docker-synthetic-notice.txt" });
    state.documentId = ingestion.document.id;
    await save();
  }
  step = persistence ? "persisted records and authorization" : "final workflow state";
  const complaint = (await api(`/complaints/${state.complaintId}`, citizen)).complaint;
  check(complaint.assignedDepartmentId === state.departmentBId, "Transferred assignment was not retained");
  check(complaint.status === "UNDER_REVIEW", "Reassignment changed complaint status");
  await api(`/complaints/${state.complaintId}`, departmentA, null, "GET", 404);
  await api(`/complaints/${state.complaintId}`, departmentB);
  check(hash(await attachmentBytes(citizen)) === state.attachmentHash, "Attachment content changed");
  check(hash(await attachmentBytes(departmentB)) === state.attachmentHash, "Department attachment differs");
  await api(`/complaints/${state.complaintId}/attachments`, departmentA, null, "GET", 404);
  await api(`/gis/complaints/${state.complaintId}/location`, departmentB);
  await api(`/gis/complaints/${state.complaintId}/location`, departmentA, null, "GET", 404);
  const notifications = await api("/notifications", citizen);
  check(notifications.items.length > 0, "Citizen notifications were not retained");
  const reportA = (await api("/reports/overview", departmentA)).report;
  const reportB = (await api("/reports/overview", departmentB)).report;
  check(reportA.scope.departmentId === state.departmentAId, "Department A report escaped scope");
  check(reportB.scope.departmentId === state.departmentBId, "Department B report escaped scope");
  check(reportA.summary.total === 0 && reportB.summary.total === 1, "Scoped report totals do not match the transferred demo complaint");
  await api(`/reports/overview?departmentId=${state.departmentAId}`, departmentB, null, "GET", 400);
  await api("/reports/overview", citizen, null, "GET", 403);
  await api("/admin/departments", departmentA, null, "GET", 403);
  step = "authorized source persistence";
  const documents = (await api("/knowledge/documents", admin)).documents;
  check(documents.length === 1 && documents[0].id === state.documentId && documents[0].isActive,
    "Unexpected document corpus; do not send unrelated content during synthetic verification");
  {
    const sourceHash = hash(await readFile(resolve(root, "postman/fixtures/phase-16-knowledge-v2.txt")));
    check(documents[0].currentVersion === 1 && documents[0].versions.some(v => v.version === 1 && v.checksumSha256 === sourceHash),
      "Synthetic source checksum/version changed; provider verification stopped");
    step = "grounded RAG and unsupported-question abstention";
    const answer = (await api("/knowledge/query", citizen, {
      question: "For the academic verification scenario, what room and day are demo applications accepted?"
    }, "POST")).result;
    check(!answer.abstained && answer.answer.includes("B-17") && /Wednesday/i.test(answer.answer), "Synthetic supported answer did not match its source");
    check(answer.citations.length > 0 && answer.citations.every(c => c.documentId === state.documentId), "Invalid source citation");
    const unsupported = (await api("/knowledge/query", citizen, { question: "What is the Mayor's private mobile telephone number?" }, "POST")).result;
    check(unsupported.abstained && unsupported.citations.length === 0, "Unsupported question did not abstain");
    if (!persistence) { state.workflowCompleted = true; await save(); }
  }
  console.log(JSON.stringify({ status: "passed", mode: persistence ? "persistence" : "synthetic-workflow", checks,
    scope: "Isolated Docker demo only", credentials: "Saved privately in storage/phase19/demo-state.json; not displayed" }));
} catch (error) {
  console.error(`Phase 19 verification failed at ${step}: ${error instanceof Error ? error.message : "unknown error"}`);
  process.exitCode = 1;
}
