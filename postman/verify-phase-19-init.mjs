// Fresh initialization regression in a temporary RAM-backed MySQL instance.
// No demo or native data volume is mounted. Credentials are generated in memory.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { dockerExecutable } from "../scripts/docker-path.mjs";

const name = `sucms-init-verification-${Date.now()}`;
const environment = { ...process.env, MYSQL_ROOT_PASSWORD: randomBytes(32).toString("hex"),
  MYSQL_PASSWORD: randomBytes(32).toString("hex"), MYSQL_USER: "sucms_app", MYSQL_DATABASE: "auth_db" };
const docker = args => execFileSync(dockerExecutable(), args, {
  env: environment, encoding: "utf8", timeout: 30_000, stdio: ["ignore", "pipe", "pipe"]
}).trim();
const schemas = ["auth_db", "complaint_db", "department_db", "notification_db", "gis_db", "reporting_db"];
const ledgerQuery = schemas.map(schema => `SELECT version FROM ${schema}.schema_migrations`).join(" UNION ALL ");
let created = false;
try {
  docker(["run", "-d", "--rm", "--name", name, "--network", "none", "--tmpfs", "/var/lib/mysql:rw,size=1g",
    "-e", "MYSQL_ROOT_PASSWORD", "-e", "MYSQL_PASSWORD", "-e", "MYSQL_USER", "-e", "MYSQL_DATABASE", "sucms-demo-mysql"]);
  created = true;
  let ledger;
  for (let attempt = 0; attempt < 90; attempt++) {
    try {
      ledger = docker(["exec", name, "sh", "-c", `MYSQL_PWD="$MYSQL_PASSWORD" mysql --protocol=TCP -h 127.0.0.1 -u sucms_app -N -B -e "${ledgerQuery}"`]);
      if (ledger.split(/\r?\n/).length === 10) break;
    } catch { /* Temporary entrypoint server is not available over TCP. */ }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  assert.equal(ledger?.split(/\r?\n/).length, 10, "Fresh database migration ledger incomplete");
  const grants = docker(["exec", name, "sh", "-c", 'MYSQL_PWD="$MYSQL_PASSWORD" mysql --protocol=TCP -h 127.0.0.1 -u sucms_app -N -B -e "SHOW GRANTS FOR CURRENT_USER"']);
  assert.equal(grants.split(/\r?\n/).filter(line => line.includes("GRANT SELECT, INSERT, UPDATE, DELETE ON")).length, 6);
  assert.ok(!grants.includes("ALL PRIVILEGES") && !grants.includes("WITH GRANT OPTION"));
  console.log("Fresh temporary MySQL initialization passed: all 10 migrations and six exact-name DML grants; no broad grants.");
} catch {
  console.error("Fresh temporary MySQL initialization failed. No native or demo volumes were modified.");
  process.exitCode = 1;
} finally {
  // This removes only the disposable container created above and its RAM-backed test database.
  if (created) docker(["stop", "--time", "15", name]);
}
