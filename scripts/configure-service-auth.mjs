// Local-only setup: generate independent gateway credentials without displaying them.
import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";
import { parse } from "dotenv";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const apiPath = resolve(root, "apps/api/.env");
let apiText = await readFile(apiPath, "utf8");
const apiValues = parse(apiText);
const pending = [];
const setValue = (text, key, value) => {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, "m");
  return pattern.test(text) ? text.replace(pattern, () => line) : `${text.trimEnd()}\n${line}\n`;
};
for (const [service, key] of [["ai-classifier", "AI_CLASSIFIER_SERVICE_TOKEN"], ["rag", "RAG_SERVICE_TOKEN"]]) {
  const path = resolve(root, `services/${service}/.env`);
  const content = await readFile(path, "utf8");
  const serviceValue = parse(content).INTERNAL_SERVICE_TOKEN;
  const apiValue = apiValues[key];
  if (apiValue && serviceValue && apiValue !== serviceValue) {
    throw new Error(`Existing ${service} service credentials differ; align them locally before rerunning.`);
  }
  const value = apiValue || serviceValue || randomBytes(32).toString("hex");
  if (!/^[a-zA-Z0-9_-]{32,}$/.test(value)) throw new Error(`Invalid ${service} service credential format.`);
  apiText = setValue(apiText, key, value);
  pending.push([path, setValue(content, "INTERNAL_SERVICE_TOKEN", value)]);
}
// Validate every pair before writing. Existing provider/database settings are preserved.
for (const [path, content] of pending) await writeFile(path, content, { mode: 0o600 });
await writeFile(apiPath, apiText, { mode: 0o600 });
console.log("Internal service credentials configured. Restart the API, classifier and RAG services.");
