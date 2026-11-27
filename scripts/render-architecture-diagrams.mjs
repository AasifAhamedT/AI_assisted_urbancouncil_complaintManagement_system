// Renders the numbered PlantUML sources locally; no online rendering service.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "../storage/phase19/browser-tool/node_modules/playwright/index.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = resolve(root,"docs/architecture/diagrams");
const output = resolve(root,"docs/architecture/rendered");
const jar = resolve(root,"storage/architecture-tools/plantuml-1.2026.10.jar");
const expectedHash = "e9bc9e6b2eb715e8c0c929f3dcb5fc1923be13f37599b09c293c66d354e88686";
assert.equal(createHash("sha256").update(await readFile(jar)).digest("hex"),expectedHash,"Official PlantUML checksum mismatch");
const java = process.env.ARCHITECTURE_JAVA || (existsSync("C:/Program Files/Java/jdk-24/bin/java.exe") ? "C:/Program Files/Java/jdk-24/bin/java.exe" : "java");
const sources = (await readdir(sourceDir)).filter(n=>/^\d{2}-.+\.puml$/.test(n)).sort();
assert.equal(sources.length,13,"Expected the 13 architecture sources");
await mkdir(output,{recursive:true});
const captions = [
 "The three actors and external providers. Council adoption, procedures and authorized content remain unconfirmed.",
 "A modular Express API owns six logical databases. Python integrations communicate by REST; Chroma stays embedded in RAG.",
 "The verified local Docker topology. Only web port 8080 is published on loopback; native MySQL remains separate.",
 "Implemented use cases and two explicitly planned schema-only workflows. Citizen registration does not create privileged accounts.",
 "Submission is saved and acknowledged before optional AI, map and attachment follow-up. In-process scheduling is not a durable queue.",
 "Creation, early 201 response and classification follow-up. Optional GIS requests are independent of classification ordering.",
 "Six database owners and service interfaces. Cross-database foreign keys and direct cross-owner writes are prohibited.",
 "Original AI recommendations require Administrator review. Backend mappings determine final department assignment.",
 "The RAG service owns source files, version metadata and embedded vectors. Active/current citations are revalidated before return.",
 "Location saving and retrieval use backend-derived complaint scope. A map failure does not roll back a saved complaint.",
 "Authentication, rate limiting and scoped authorization. Only refresh-token hashes are stored.",
 "Transitions matched to the centralized policy. Administrator transitions require reasons; closed complaints cannot reopen.",
 "A separate reassignment approval lifecycle preserves complaint status and changes department access after approval."
];
const theme = `skinparam defaultFontName Arial\nskinparam defaultFontSize 13\nskinparam backgroundColor white\nskinparam ArrowColor #285b54\nskinparam defaultTextAlignment center\nskinparam shadowing false\nskinparam roundcorner 8\nskinparam componentBackgroundColor #EDF6F3\nskinparam componentBorderColor #285B54\nskinparam databaseBackgroundColor #EDF6F3\nskinparam databaseBorderColor #285B54\nskinparam activityBackgroundColor #EDF6F3\nskinparam activityBorderColor #285B54\nskinparam noteBackgroundColor #FFF6DA\nskinparam noteBorderColor #B09B56\n`;
const pages=[];
for (const [i,name] of sources.entries()) {
  const source = await readFile(resolve(sourceDir,name),"utf8");
  assert.ok(!/!include(?:url)?\b/i.test(source),"External includes are not allowed in this local rendering bundle");
  let rendered;
  try { rendered = execFileSync(java,["-Djava.awt.headless=true","-DPLANTUML_SECURITY_PROFILE=SECURE","-jar",jar,"-Playout=smetana","-tsvg","-pipe"],{
    input:source.replace("@startuml","@startuml\n"+theme),encoding:"utf8",timeout:60_000,maxBuffer:10*1024*1024,windowsHide:true,stdio:["pipe","pipe","pipe"]
  }); } catch (error) { throw new Error(`PlantUML failed for ${name}: ${String(error.stderr || "renderer error").trim()}`); }
  assert.ok(rendered.includes("<svg") && !/Syntax Error|An error has occurred/i.test(rendered),`PlantUML failed: ${name}`);
  const svg=rendered.slice(rendered.indexOf("<svg")).replace('preserveAspectRatio="none"','preserveAspectRatio="xMidYMid meet"');
  const dims=svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  const stem=name.slice(0,-5);
  await writeFile(resolve(output,stem+".svg"),svg);
  const png = execFileSync(java,["-Djava.awt.headless=true","-DPLANTUML_SECURITY_PROFILE=SECURE","-jar",jar,"-Playout=smetana","-tpng","-pipe"],{
    input:source.replace("@startuml","@startuml\n"+theme+"skinparam dpi 150\n"),timeout:60_000,maxBuffer:20*1024*1024,windowsHide:true,stdio:["pipe","pipe","pipe"]
  });
  assert.equal(png.subarray(1,4).toString(),"PNG");
  await writeFile(resolve(output,stem+".png"),png);
  const title=source.match(/^title (.+)$/m)?.[1] || stem;
  pages.push({stem,title,caption:captions[i],svg,width:dims[2],height:dims[3],sha256:createHash("sha256").update(source).digest("hex")});
  console.log(`Rendered ${i+1}/13: ${stem}`);
}
// Match every transition in the current centralized status policy.
const policy=await readFile(resolve(root,"apps/api/src/modules/complaint/complaint-transition-policy.ts"),"utf8");
const expected=[];
for (const m of policy.matchAll(/^\s+(\w+): \[([^\]]*)\]/gm)) for(const target of m[2].matchAll(/"(\w+)"/g)) expected.push(`${m[1]}->${target[1]}`);
const workflow=await readFile(resolve(sourceDir,"12-status-workflow.puml"),"utf8");
const actual=[...workflow.matchAll(/^(\w+) --> (\w+)/gm)].map(m=>`${m[1]}->${m[2]}`);
assert.deepEqual(actual.sort(),expected.sort(),"Status diagram differs from implemented transition policy");
const esc=s=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><title>Smart Urban Council - Architecture diagrams</title><style>
@page{size:A3 landscape;margin:0}@page portrait{size:A3 portrait;margin:0}*{box-sizing:border-box}body{margin:0;background:#e8eeed;font-family:Arial,sans-serif;color:#173c37}.page{width:420mm;height:297mm;padding:12mm 15mm;break-after:page;display:flex;flex-direction:column;background:white}.portrait{page:portrait;width:297mm;height:420mm}.page:last-child{break-after:auto}.eyebrow{font-size:10pt;letter-spacing:1px}h1{font-size:21pt;margin:3mm 0}p{font-size:11pt;line-height:1.4;margin:0 0 4mm}.diagram{position:relative;flex:1;min-height:0}.diagram svg{position:absolute;inset:0;width:100%!important;height:100%!important;max-width:100%;max-height:100%}footer{border-top:1px solid #afc4bf;margin-top:3mm;padding-top:3mm;font-size:9pt;display:flex;justify-content:space-between}@media screen{.page{margin:20px auto;box-shadow:0 2px 15px #a0b6af}}
</style>${pages.map((p,i)=>`<section class="page ${p.height>p.width*1.1 ? "portrait" : ""}"><div class="eyebrow">SMART URBAN COUNCIL / ARCHITECTURE</div><h1>${String(i+1).padStart(2,"0")} / ${esc(p.title)}</h1><p>${esc(p.caption)}</p><div class="diagram">${p.svg}</div><footer><span>Academic prototype | Implementation-aligned diagrams | 2026-11-23</span><span>${i+1} / 13</span></footer></section>`).join("")}</html>`;
await writeFile(resolve(output,"architecture-diagrams.html"),html);
await mkdir(resolve(root,"output/pdf"),{recursive:true});
const browser=await chromium.launch({channel:"msedge",headless:true});
try {
  const page=await browser.newPage();
  await page.goto(pathToFileURL(resolve(output,"architecture-diagrams.html")).href);
  await page.pdf({path:resolve(root,"output/pdf/sucms-architecture-diagrams.pdf"),printBackground:true,preferCSSPageSize:true});
} finally {await browser.close();}
await writeFile(resolve(output,"verification.json"),JSON.stringify({renderer:"PlantUML 1.2026.10, local Smetana",jarSha256:expectedHash,diagramCount:pages.length,statusPolicyMatched:true,sources:pages.map(({stem,sha256,width,height})=>({file:stem+".puml",sha256,width,height}))},null,2)+"\n");
console.log("Saved 13 SVGs, 13 PNGs, printable HTML and architecture PDF.");
