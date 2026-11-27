// Read schema metadata only from the local Docker API's configured database.
// No domain rows or credential values are exported.
import { execFileSync } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { dockerExecutable } from "./docker-path.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const schemas = ["auth_db", "department_db", "complaint_db", "notification_db", "gis_db", "reporting_db"];
const query = `
const mysql = require('mysql2/promise');
(async () => {
 const db = await mysql.createConnection({host:process.env.MYSQL_HOST,user:process.env.MYSQL_USER,password:process.env.MYSQL_PASSWORD});
 const schemas = ${JSON.stringify(schemas)};
 const filter = schemas.map(() => '?').join(',');
 const result = {};
 const queries = {
  columns: 'SELECT TABLE_SCHEMA, TABLE_NAME, COLUMN_NAME, ORDINAL_POSITION, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, EXTRA, GENERATION_EXPRESSION, COLUMN_COMMENT FROM information_schema.COLUMNS WHERE TABLE_SCHEMA IN ('+filter+') ORDER BY TABLE_SCHEMA,TABLE_NAME,ORDINAL_POSITION',
  indexes: 'SELECT TABLE_SCHEMA,TABLE_NAME,INDEX_NAME,NON_UNIQUE,SEQ_IN_INDEX,COLUMN_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA IN ('+filter+') ORDER BY TABLE_SCHEMA,TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX',
  foreignKeys: 'SELECT k.TABLE_SCHEMA,k.TABLE_NAME,k.CONSTRAINT_NAME,k.COLUMN_NAME,k.REFERENCED_TABLE_SCHEMA,k.REFERENCED_TABLE_NAME,k.REFERENCED_COLUMN_NAME,r.DELETE_RULE,r.UPDATE_RULE FROM information_schema.KEY_COLUMN_USAGE k JOIN information_schema.REFERENTIAL_CONSTRAINTS r ON r.CONSTRAINT_SCHEMA=k.CONSTRAINT_SCHEMA AND r.CONSTRAINT_NAME=k.CONSTRAINT_NAME AND r.TABLE_NAME=k.TABLE_NAME WHERE k.TABLE_SCHEMA IN ('+filter+') AND k.REFERENCED_TABLE_NAME IS NOT NULL ORDER BY k.TABLE_SCHEMA,k.TABLE_NAME,k.CONSTRAINT_NAME,k.ORDINAL_POSITION'
 };
 for (const [key,sql] of Object.entries(queries)) result[key]=(await db.execute(sql,schemas))[0];
 await db.end(); console.log(JSON.stringify(result));
})().catch(() => {console.error('Schema metadata read failed; credentials omitted.');process.exit(1)});
`;
try {
  const docker = dockerExecutable();
  const context = execFileSync(docker, ["context", "show"], { encoding: "utf8" }).trim();
  const endpoint = execFileSync(docker, ["context", "inspect", context, "--format", "{{.Endpoints.docker.Host}}"], { encoding: "utf8" }).trim();
  if (!/^(npipe|unix):\/\//.test(endpoint)) throw new Error("Use a local Docker context.");
  const metadata = JSON.parse(execFileSync(docker, ["--context", context, "compose", "--env-file", "infra/.env", "-f", "infra/compose.yaml", "exec", "-T", "api", "node", "-e", query], {cwd:root,encoding:"utf8",timeout:30_000,stdio:["ignore","pipe","pipe"]}));
  const migrations = [];
  for (const name of (await readdir(resolve(root, "database/migrations"))).filter(name => name.endsWith(".sql")).sort()) {
    const content = await readFile(resolve(root, "database/migrations", name));
    migrations.push({file:name, sha256:createHash("sha256").update(content).digest("hex")});
  }
  if (metadata.foreignKeys.some(f => f.TABLE_SCHEMA !== f.REFERENCED_TABLE_SCHEMA)) throw new Error("Unexpected cross-owner foreign key.");
  await mkdir(resolve(root, "docs/database/er"), {recursive:true});
  await writeFile(resolve(root, "docs/database/er/schema.json"), JSON.stringify({source:"Local Docker information_schema; structure only",schemas,migrations,...metadata}, null, 2)+"\n");
  console.log(`Exported metadata: ${new Set(metadata.columns.map(c => c.TABLE_SCHEMA+'.'+c.TABLE_NAME)).size} tables, ${metadata.columns.length} columns, ${metadata.foreignKeys.length} foreign keys; no cross-database foreign keys.`);
} catch { console.error("ER metadata export failed. Check the local Docker stack. No domain data or credentials printed."); process.exitCode=1; }
