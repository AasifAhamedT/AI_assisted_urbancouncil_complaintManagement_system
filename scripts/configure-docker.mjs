// Generates isolated demo credentials; never changes native service environments.
import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const target = resolve(root, "infra/.env");
const args = process.argv.slice(2);
if (args.some(arg => arg !== "--copy-provider-settings")) {
  throw new Error("Only --copy-provider-settings is supported.");
}
try {
  await readFile(target);
  console.log("infra/.env already exists; no credentials changed. Edit it locally if needed.");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  const values = parse(await readFile(resolve(root, "infra/.env.example")));
  for (const key of ["MYSQL_ROOT_PASSWORD", "MYSQL_PASSWORD", "JWT_ACCESS_SECRET",
    "JWT_REFRESH_SECRET", "AI_CLASSIFIER_SERVICE_TOKEN", "RAG_SERVICE_TOKEN"]) {
    values[key] = randomBytes(32).toString("hex");
  }
  // Explicit classes satisfy the existing administrator password policy.
  values.ADMIN_BOOTSTRAP_PASSWORD = `Demo-Aa9-${randomBytes(24).toString("hex")}`;
  if (args.includes("--copy-provider-settings")) {
    for (const [service, keyMap] of [
      ["ai-classifier", { GEMINI_API_KEY: "CLASSIFIER_GEMINI_API_KEY", GEMINI_CLASSIFICATION_MODEL: "GEMINI_CLASSIFICATION_MODEL" }],
      ["rag", { GEMINI_API_KEY: "RAG_GEMINI_API_KEY", GEMINI_GENERATION_MODEL: "GEMINI_GENERATION_MODEL", GEMINI_EMBEDDING_MODEL: "GEMINI_EMBEDDING_MODEL" }]
    ]) {
      const source = parse(await readFile(resolve(root, `services/${service}/.env`)));
      for (const [from, to] of Object.entries(keyMap)) {
        const value = source[from] || "";
        if (value.startsWith("change-me")) continue;
        // Avoid newlines/interpolation/quoting ambiguity in the Compose env file.
        if (!/^[A-Za-z0-9_./:-]*$/.test(value)) throw new Error(`Unsupported ${from} format; configure Docker manually.`);
        values[to] = value;
      }
    }
  }
  const content = "# Private isolated Docker demo settings. Never commit or share.\n"
    + Object.entries(values).map(([key, value]) => `${key}=${value}`).join("\n") + "\n";
  await writeFile(target, content, { flag: "wx", mode: 0o600 });
  console.log("Created private infra/.env. Demo credentials are saved there; no values displayed.");
  console.log("The native MySQL database and native application credentials were not changed.");
}
