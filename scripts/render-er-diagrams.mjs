// Local, metadata-only ER documentation. Tooling lives outside application dependencies.
// npm install --prefix storage/er-tools --no-audit --no-fund @viz-js/viz@3.31.0
// npm install --prefix storage/phase19/browser-tool --no-audit --no-fund playwright
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { instance } from "../storage/er-tools/node_modules/@viz-js/viz/dist/viz.js";
import { chromium } from "../storage/phase19/browser-tool/node_modules/playwright/index.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "docs/database/er");
const data = JSON.parse(await readFile(resolve(out, "schema.json"), "utf8"));
const tables = [...new Set(data.columns.map(c => `${c.TABLE_SCHEMA}.${c.TABLE_NAME}`))];
const migrationTables = new Set();
const migrationColumns = new Set();
const migrationForeignKeys = new Set();
for (const migration of data.migrations) {
  const bytes = await readFile(resolve(root, "database/migrations", migration.file));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), migration.sha256, "Re-export after migration changes");
  const sql = bytes.toString();
  const schema = sql.match(/USE\s+(\w+)/i)?.[1];
  for (const match of sql.matchAll(/CREATE TABLE IF NOT EXISTS\s+(\w+)/gi)) migrationTables.add(`${schema}.${match[1]}`);
  for (const table of sql.matchAll(/CREATE TABLE IF NOT EXISTS\s+(\w+)\s*\(([\s\S]*?)\) ENGINE/gi)) {
    for (const column of table[2].matchAll(/^\s+(\w+)\s+(?:CHAR|VARCHAR|DATETIME|BOOLEAN|INT|BIGINT|TEXT|JSON|DECIMAL|POINT|MULTIPOLYGON)\b/gmi)) migrationColumns.add(`${schema}.${table[1]}.${column[1]}`);
    for (const relation of table[2].matchAll(/FOREIGN KEY\s*\((\w+)\)\s*REFERENCES\s+(\w+)\((\w+)\)/gi)) migrationForeignKeys.add(`${schema}.${table[1]}.${relation[1]}->${schema}.${relation[2]}.${relation[3]}`);
  }
  for (const column of sql.matchAll(/ALTER TABLE\s+(\w+)\s+ADD COLUMN\s+(\w+)/gi)) migrationColumns.add(`${schema}.${column[1]}.${column[2]}`);
}
assert.deepEqual([...migrationTables].sort(), [...tables].sort(), "Metadata and migration table inventory differ");
assert.deepEqual([...migrationColumns].sort(), data.columns.map(c=>`${c.TABLE_SCHEMA}.${c.TABLE_NAME}.${c.COLUMN_NAME}`).sort(), "Metadata and migration column inventory differ");
assert.deepEqual([...migrationForeignKeys].sort(), data.foreignKeys.map(f=>`${f.TABLE_SCHEMA}.${f.TABLE_NAME}.${f.COLUMN_NAME}->${f.REFERENCED_TABLE_SCHEMA}.${f.REFERENCED_TABLE_NAME}.${f.REFERENCED_COLUMN_NAME}`).sort(), "Metadata and migration foreign keys differ");
assert.equal(data.foreignKeys.length, 15);
assert.ok(data.foreignKeys.every(f => f.TABLE_SCHEMA === f.REFERENCED_TABLE_SCHEMA));
for (const [table, column] of [["reassignment_requests","approved_department_id"],["reassignment_requests","pending_complaint_id"],["notifications","deduplication_key"]]) {
  assert.ok(data.columns.some(c => c.TABLE_NAME === table && c.COLUMN_NAME === column), `Missing later migration column ${column}`);
}
assert.ok(data.indexes.some(i => i.INDEX_NAME === "uq_department_account_department" && i.NON_UNIQUE === 0));
const esc = s => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const cols = key => data.columns.filter(c => `${c.TABLE_SCHEMA}.${c.TABLE_NAME}` === key);
const indexes = key => data.indexes.filter(i => `${i.TABLE_SCHEMA}.${i.TABLE_NAME}` === key);
const fk = key => data.foreignKeys.filter(f => `${f.TABLE_SCHEMA}.${f.TABLE_NAME}` === key);
const isUnique = (key, name) => indexes(key).some(i => i.COLUMN_NAME === name && i.NON_UNIQUE === 0 && indexes(key).filter(j => j.INDEX_NAME === i.INDEX_NAME).length === 1);
function tags(key, col) {
  const result = [];
  if (indexes(key).some(i => i.INDEX_NAME === "PRIMARY" && i.COLUMN_NAME === col.COLUMN_NAME)) result.push("PK");
  else if (isUnique(key, col.COLUMN_NAME)) result.push("UQ");
  if (fk(key).some(f => f.COLUMN_NAME === col.COLUMN_NAME)) result.push("FK");
  if (/^External /i.test(col.COLUMN_COMMENT)) result.push("EXT");
  if (col.GENERATION_EXPRESSION) result.push("GEN");
  return result.join(", ");
}
function node(key) {
  const name = key.split(".")[1];
  return `"${key}" [label=<<TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="5" COLOR="#a8bab8">
  <TR><TD COLSPAN="3" BGCOLOR="#123e39"><FONT COLOR="white"><B>${name}</B></FONT></TD></TR>
  ${cols(key).map((c,i) => `<TR><TD ALIGN="LEFT" BGCOLOR="${i%2 ? "#f0f5f4" : "white"}"><FONT COLOR="#15665b">${tags(key,c) || " "}</FONT></TD><TD PORT="${c.COLUMN_NAME}" ALIGN="LEFT" BGCOLOR="${i%2 ? "#f0f5f4" : "white"}">${esc(c.COLUMN_NAME)}</TD><TD ALIGN="LEFT" BGCOLOR="${i%2 ? "#f0f5f4" : "white"}"><FONT COLOR="#526465">${esc(c.COLUMN_TYPE)}${c.IS_NULLABLE === "YES" ? " ?" : ""}</FONT></TD></TR>`).join("\n")}
  </TABLE>>];`;
}
const viz = await instance();
const pages = [];
const base = `graph [bgcolor="transparent",rankdir=LR,nodesep=0.45,ranksep=1.0,pad=0.25,outputorder=edgesfirst]; node [shape=plain,fontname="Arial",fontsize=11]; edge [fontname="Arial",fontsize=10,color="#5d7570",arrowsize=0.7];`;
async function savePage(name,title,description,dot) {
  const svg = viz.renderString(dot, {format:"svg",engine:"dot"});
  await writeFile(resolve(out, name+".dot"), dot+"\n");
  await writeFile(resolve(out, name+".svg"), svg);
  const box = svg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
  pages.push({name,title,description,svg:svg.slice(svg.indexOf("<svg")),width:box[2],height:box[3]});
}
const descriptions = {
 auth_db:"Identity and token rotation. The nullable replacement-token FK is a self-reference; its reverse side is not unique.",
 department_db:"One account mapping per department and one routing row per category are enforced by unique keys. User references remain external.",
 complaint_db:"Complaint ownership and processing history. All foreign keys remain inside complaint_db; user, category and department identifiers are external.",
 notification_db:"Recipient-scoped notification records and delivery-failure audit. No database foreign keys are defined here.",
 gis_db:"One location per complaint via a unique external complaint identifier. POINT and MULTIPOLYGON use SRID 4326; no database foreign keys.",
 reporting_db:"Derived snapshot/cache schema, not the source of complaint truth. These tables are provisioned; live reports do not imply these stores are populated."
};
let overview = `digraph overview { ${base} graph [ranksep=1.2];\n`;
for (const schema of data.schemas) overview += `"${schema}" [label=<<TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="8" COLOR="#a8bab8"><TR><TD BGCOLOR="#123e39"><FONT COLOR="white"><B>${schema}</B></FONT></TD></TR>${tables.filter(t=>t.startsWith(schema+".")).map(t=>`<TR><TD ALIGN="LEFT">${t.split(".")[1]}</TD></TR>`).join("")}</TABLE>>];\n`;
for (const [a,b,label] of [["auth_db","department_db","account / audit user IDs"],["auth_db","complaint_db","citizen / actor IDs"],["department_db","complaint_db","category / department IDs"],["complaint_db","gis_db","complaint IDs"],["complaint_db","notification_db","optional complaint IDs"],["auth_db","notification_db","recipient / preference IDs"],["complaint_db","reporting_db","service-based aggregation"]]) overview += `"${a}" -> "${b}" [style=dashed,label="${label}",color="#798b88"];\n`;
await savePage("00-overview","Database ownership overview","29 tables across six logical databases. Dashed arrows are selected logical references/data flows, not SQL foreign keys or direct cross-owner write permissions.",overview+"}");
const groups = [
 ["01-auth","auth_db",tables.filter(t=>t.startsWith("auth_db."))],
 ["02-department","department_db",tables.filter(t=>t.startsWith("department_db."))],
 ["03-complaint-core","complaint_db",["complaints","complaint_attachments","complaint_status_history","complaint_actions","information_requests","schema_migrations"].map(t=>"complaint_db."+t)],
 ["04-complaint-decisions","complaint_db",["complaints","ai_recommendations","classification_reviews"].map(t=>"complaint_db."+t)],
 ["04b-complaint-routing","complaint_db",["complaints","assignment_history","reassignment_requests"].map(t=>"complaint_db."+t)],
 ["05-notification","notification_db",tables.filter(t=>t.startsWith("notification_db."))],
 ["06-gis","gis_db",tables.filter(t=>t.startsWith("gis_db."))],
 ["07-reporting","reporting_db",tables.filter(t=>t.startsWith("reporting_db."))]
];
const drawn = new Set(); const drawnFks = new Set();
for (const [name,schema,keys] of groups) {
  let dot = `digraph er { ${base}\n`;
  if (["notification_db","gis_db","reporting_db"].includes(schema)) dot += 'graph [pack=true,packmode="array_u2"];\n';
  for (const key of keys) {dot += node(key)+"\n"; drawn.add(key);}
  for (const key of keys) for (const f of fk(key)) {
    const parent = `${f.REFERENCED_TABLE_SCHEMA}.${f.REFERENCED_TABLE_NAME}`;
    if (!keys.includes(parent)) continue;
    const nullable = cols(key).find(c=>c.COLUMN_NAME === f.COLUMN_NAME).IS_NULLABLE === "YES";
    const maximum = isUnique(key,f.COLUMN_NAME) ? "0..1" : "0..*";
    dot += `"${parent}":e -> "${key}":${parent === key ? "e" : "w"} [label="${f.COLUMN_NAME}\\n${nullable ? "0..1" : "1"} : ${maximum}",tooltip="${f.CONSTRAINT_NAME}: ${f.COLUMN_NAME}; ON DELETE ${f.DELETE_RULE}"];\n`;
    drawnFks.add(f.TABLE_SCHEMA+"."+f.CONSTRAINT_NAME);
  }
  await savePage(name,schema+(name.includes("core") ? " | Complaint records" : name.includes("decisions") ? " | AI review" : name.includes("routing") ? " | Routing and reassignment" : ""), descriptions[schema]+(name.includes("decisions") || name.includes("routing") ? " The complaints table repeats as a reference; reassignment remains a separate lifecycle." : ""),dot+"}");
}
assert.equal(drawn.size,tables.length);
assert.equal(drawnFks.size,data.foreignKeys.length);
let dictionary = "# ER schema reference\n\nGenerated from local Docker schema metadata, checked against migrations 000-010. No domain rows or secret values are included.\n\nPK = primary key; UQ = single-column unique key; FK = enforced SQL foreign key; EXT = external logical identifier (not an FK); GEN = generated column. Nullable fields are marked YES. MySQL reports BOOLEAN as tinyint(1).\n\n";
for (const key of tables) {
 dictionary += `## ${key}\n\n| Column | SQL type | Nullable | Keys / reference | Notes |\n| --- | --- | --- | --- | --- |\n`;
 for (const c of cols(key)) dictionary += `| ${c.COLUMN_NAME} | ${c.COLUMN_TYPE} | ${c.IS_NULLABLE} | ${tags(key,c)} | ${(c.COLUMN_COMMENT || c.GENERATION_EXPRESSION || "").replaceAll("|","\\|").replaceAll("\n"," ")} |\n`;
 const names = [...new Set(indexes(key).map(i=>i.INDEX_NAME))];
 dictionary += "\nIndexes: "+names.map(n=>`${n} (${indexes(key).filter(i=>i.INDEX_NAME===n).map(i=>i.COLUMN_NAME).join(", ")})`).join("; ")+".\n\n";
 for (const f of fk(key)) dictionary += `- ${f.CONSTRAINT_NAME}: ${f.COLUMN_NAME} -> ${f.REFERENCED_TABLE_SCHEMA}.${f.REFERENCED_TABLE_NAME}.${f.REFERENCED_COLUMN_NAME}; DELETE ${f.DELETE_RULE}; UPDATE ${f.UPDATE_RULE}.\n`;
 dictionary += "\n";
}
await writeFile(resolve(out,"schema-reference.md"),dictionary);
// A3 portrait/landscape pages: SVG stays vector-based in the browser-generated PDF.
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Smart Urban Council - ER diagrams</title><style>
@page {size:A3 landscape;margin:0} @page portrait {size:A3 portrait;margin:0} *{box-sizing:border-box} body{margin:0;background:#e8eeed;font-family:Arial,sans-serif;color:#173c37}.page{width:420mm;height:297mm;padding:12mm 15mm;page-break-after:always;display:flex;flex-direction:column;background:white}.page.portrait{page:portrait;width:297mm;height:420mm}.page:last-child{page-break-after:auto} .eyebrow{font-size:10pt;letter-spacing:1.2px;color:#357267}h1{font-size:23pt;margin:3mm 0}p{font-size:11pt;line-height:1.4;margin:0 0 3mm;max-width:370mm}.diagram{flex:1;min-height:0;position:relative}.diagram svg{position:absolute;inset:0;width:100%;height:100%;max-width:100%;max-height:100%}footer{border-top:1px solid #b7c7c3;margin-top:3mm;padding-top:3mm;font-size:9pt;display:flex;justify-content:space-between}.legend{font-size:10pt;color:#526561} @media screen{.page{margin:20px auto;box-shadow:0 3px 20px #aabbb7}}
</style>${pages.map((p,i)=>`<section class="page ${p.height > p.width * 1.1 ? "portrait" : ""}"><div class="eyebrow">SMART URBAN COUNCIL / DATABASE DESIGN</div><h1>${esc(p.title)}</h1><p>${esc(p.description)}</p><p class="legend">${i ? "PK primary key | UQ unique | FK foreign key | EXT external reference | GEN generated | ? nullable. Arrows: parent to child. Edge label: FK field, then parent : child cardinality." : "Complete table inventory, including one migration ledger per database. Detailed sheets follow. RAG manifests, files and Chroma vectors are outside MySQL."}</p><div class="diagram">${p.svg}</div><footer><span>Academic prototype | Schema metadata verified against migrations 000-010 | 2026-11-23</span><span>${i+1} / ${pages.length}</span></footer></section>`).join("")}</html>`;
await writeFile(resolve(out,"er-diagrams.html"),html);
await mkdir(resolve(root,"output/pdf"),{recursive:true});
const browser = await chromium.launch({channel:"msedge",headless:true});
try {
 const page = await browser.newPage();
 await page.goto(pathToFileURL(resolve(out,"er-diagrams.html")).href);
 await page.pdf({path:resolve(root,"output/pdf/sucms-er-diagrams.pdf"),preferCSSPageSize:true,printBackground:true});
} finally {await browser.close();}
await writeFile(resolve(out,"verification.json"),JSON.stringify({tables:drawn.size,columns:data.columns.length,foreignKeys:drawnFks.size,crossDatabaseForeignKeys:0,migrationHashesVerified:true,migrationTableInventoryMatched:true,migrationColumnInventoryMatched:true,migrationForeignKeysMatched:true,diagramPages:pages.length,diagramDimensions:pages.map(({name,width,height})=>({name,width,height}))},null,2)+"\n");
console.log(JSON.stringify({tables:drawn.size,columns:data.columns.length,foreignKeys:drawnFks.size,pages:pages.length,output:"output/pdf/sucms-er-diagrams.pdf"}));
