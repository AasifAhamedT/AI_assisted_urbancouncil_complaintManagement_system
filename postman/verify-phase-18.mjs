// Read-only HTTP/database security verification against existing local accounts.
// Build the API first. Test-issued short-lived access tokens stay in memory only.
import assert from "node:assert/strict";
import { databasePools, closeDatabasePools } from "../apps/api/dist/config/databases.js";
import { env } from "../apps/api/dist/config/env.js";
import { TokenService } from "../apps/api/dist/modules/auth/token.service.js";

const base = `http://127.0.0.1:${env.API_PORT}`;
let checks = 0;
const check = (condition, label) => { assert.ok(condition, label); checks++; };
const request = async (path, token, expected = 200, init = {}) => {
  const response = await fetch(`${base}${path}`, {
    ...init, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers },
    signal: AbortSignal.timeout(15000)
  });
  check(response.status === expected, `Unexpected HTTP status for security check (${expected} expected, ${response.status} received)`);
  const body = await response.json();
  check(Boolean(response.headers.get("x-request-id")), "Missing request ID");
  if (expected >= 400) check(Boolean(body.error?.code && body.error?.requestId), "Unstructured error");
  return body;
};

try {
  const ready = await request("/ready");
  check(Object.values(ready.databases).every(Boolean), "All databases must be ready");
  const [users] = await databasePools.auth.query(
    "SELECT u.id AS userId, u.email, u.token_version AS tokenVersion, r.code AS role FROM users u JOIN roles r ON r.id=u.role_id WHERE u.status='ACTIVE'"
  );
  const [complaints] = await databasePools.complaint.query(
    "SELECT id, citizen_user_id AS citizenId, assigned_department_id AS departmentId FROM complaints"
  );
  const [mappings] = await databasePools.department.query(
    "SELECT m.user_id AS userId, m.department_id AS departmentId FROM department_account_mappings m JOIN departments d ON d.id=m.department_id WHERE m.is_active=TRUE AND d.is_active=TRUE"
  );
  const departments = users.filter(u => u.role === "DEPARTMENT" && mappings.some(m => m.userId === u.userId));
  const citizens = users.filter(u => u.role === "CITIZEN");
  const administrator = users.find(u => u.role === "ADMINISTRATOR");
  check(Boolean(administrator) && departments.length >= 2 && citizens.length >= 1 && complaints.length >= 1, "Existing Administrator, two Departments, Citizen and complaint data are required");
  const tokens = new TokenService();
  for (const principal of [administrator, ...departments, ...citizens]) {
    const token = await tokens.createAccessToken(principal);
    const departmentId = mappings.find(m => m.userId === principal.userId)?.departmentId;
    const allowed = complaints.filter(c => principal.role === "ADMINISTRATOR" ||
      (principal.role === "CITIZEN" ? c.citizenId === principal.userId : c.departmentId === departmentId));
    const allowedIds = new Set(allowed.map(c => c.id));
    const list = (await request("/api/v1/complaints?pageSize=100", token)).data;
    check(list.total === allowed.length, "Complaint count escaped scope");
    check(list.items.every(c => allowedIds.has(c.id)), "Complaint list escaped scope");
    const map = (await request("/api/v1/gis/markers", token)).data.markers;
    check(map.every(c => allowedIds.has(c.complaintId)), "Map escaped scope");
    const notifications = (await request("/api/v1/notifications?pageSize=100", token)).data;
    check(notifications.items.every(n => n.recipientUserId === principal.userId), "Notification list escaped recipient scope");

    if (principal.role === "CITIZEN") {
      await request("/api/v1/reports/overview", token, 403);
      await request("/api/v1/admin/departments", token, 403);
      await request("/api/v1/knowledge/documents", token, 403);
      await request("/api/v1/reassignments", token, 403);
    } else {
      const report = (await request("/api/v1/reports/overview?from=2026-01-01&to=2026-12-31", token)).data.report;
      if (principal.role === "DEPARTMENT") {
        check(report.scope.departmentId === departmentId, "Department report scope mismatch");
        check(report.byDepartment.every(d => d.id === departmentId), "Report leaked another department");
        check(report.filterOptions.departments.length === 0, "Department selector exposed");
        await request(`/api/v1/reports/overview?departmentId=${departmentId}`, token, 400);
        await request("/api/v1/admin/departments", token, 403);
        await request("/api/v1/knowledge/documents", token, 403);
      }
    }
    const other = complaints.find(c => !allowedIds.has(c.id));
    if (other) {
      for (const suffix of ["", "/history", "/attachments", "/attachments/00000000-0000-4000-8000-000000000000/content"]) {
        await request(`/api/v1/complaints/${other.id}${suffix}`, token, 404);
      }
      await request(`/api/v1/gis/complaints/${other.id}/location`, token, 404);
    }
    const searched = (await request(`/api/v1/complaints?search=${encodeURIComponent("' OR 1=1 --")}`, token)).data;
    check(searched.total === 0, "Search text must remain a bound SQL value");
  }
  const adminToken = await tokens.createAccessToken(administrator);
  const integrations = (await request("/api/v1/system/integrations", adminToken)).data;
  check(integrations.status === "ready", "Gateway readiness contract did not accept internal services");
  await request("/api/v1/knowledge/documents", adminToken); // exercises authenticated RAG gateway adapter
  await request("/api/v1/complaints?sortBy=title%3BDROP", adminToken, 400);
  await request("/api/v1/reports/overview?from=2026-02-30", adminToken, 400);
  await request("/api/v1/complaints", undefined, 401);
  await request("/api/v1/auth/me", "invalid-token", 401);

  for (const [url, serviceToken, path, method] of [
    [env.AI_CLASSIFIER_BASE_URL, env.AI_CLASSIFIER_SERVICE_TOKEN, "/v1/classify", "POST"],
    [env.RAG_BASE_URL, env.RAG_SERVICE_TOKEN, "/v1/documents", "GET"]
  ]) {
    const readiness = await fetch(`${url}/ready`, { signal: AbortSignal.timeout(5000) });
    const state = await readiness.json();
    check(state.status === "ready" && state.service_auth_configured === true, "Internal service is not ready with authentication");
    for (const supplied of [undefined, "wrong-service-token"]) {
      const response = await fetch(`${url}${path}`, {
        method, headers: supplied ? { "x-internal-service-token": supplied } : {}, signal: AbortSignal.timeout(5000)
      });
      check(response.status === 401, "Internal endpoint accepted an unauthorized caller");
    }
    const response = await fetch(`${url}${path}`, {
      method, headers: { "x-internal-service-token": serviceToken, "content-type": "application/json" },
      ...(method === "POST" ? { body: "{}" } : {}), signal: AbortSignal.timeout(10000)
    });
    check(response.status === (method === "POST" ? 422 : 200), "Valid gateway credential was not accepted");
  }
  const [hashes] = await databasePools.auth.query(
    "SELECT COUNT(*) AS invalid FROM users WHERE password_hash NOT LIKE '$argon2id$%'"
  );
  check(Number(hashes[0].invalid) === 0, "Non-Argon2id password record found");
  const [refreshes] = await databasePools.auth.query(
    "SELECT COUNT(*) AS invalid FROM refresh_tokens WHERE token_hash NOT REGEXP '^[0-9a-f]{64}$'"
  );
  check(Number(refreshes[0].invalid) === 0, "Refresh token hash format is invalid");
  check(new Set(mappings.map(m => m.departmentId)).size === mappings.length, "Multiple active accounts map to a department");
  const userIds = new Set(users.map(u => u.userId));
  // Check all owners, including inactive accounts, without cross-database SQL joins.
  const [allUsers] = await databasePools.auth.query("SELECT id FROM users");
  const allIds = new Set(allUsers.map(u => u.id));
  check(complaints.every(c => allIds.has(c.citizenId)), "Orphan complaint owner");
  check(departments.every(u => userIds.has(u.userId)), "Department account missing");
  for (const pool of Object.values(databasePools)) {
    const [foreignKeys] = await pool.query(
      "SELECT COUNT(*) AS invalid FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND referenced_table_schema IS NOT NULL AND referenced_table_schema<>table_schema"
    );
    check(Number(foreignKeys[0].invalid) === 0, "Cross-owner database foreign key found");
    const [migrations] = await pool.query("SELECT version FROM schema_migrations");
    check(migrations.length > 0, "Database migration ledger missing");
  }
} finally {
  await closeDatabasePools();
}
console.log(JSON.stringify({ status: "passed", checks }));
