// Runs an isolated local staging rehearsal with separate settings and Docker resources.
import { dockerExecutable } from "./docker-path.mjs";
import { execFileSync, spawn } from "node:child_process";
import { dirname, delimiter, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const docker = dockerExecutable();
const environment = { ...process.env, COMPOSE_BAKE: "false",
  PATH: docker === "docker" ? process.env.PATH : `${dirname(docker)}${delimiter}${process.env.PATH || ""}` };

try {
  const context = execFileSync(docker, ["context", "show"], { env: environment, encoding: "utf8", timeout: 10_000 }).trim();
  const endpoint = execFileSync(docker, ["context", "inspect", context, "--format", "{{.Endpoints.docker.Host}}"],
    { env: environment, encoding: "utf8", timeout: 10_000 }).trim();
  if (!/^(npipe|unix):\/\//.test(endpoint)) throw new Error("Use a local Docker context for the staging rehearsal.");
  const child = spawn(docker, ["--context", context, "compose", "--env-file", "infra/.env.staging",
    "-p", "sucms-staging", "-f", "infra/compose.yaml", "-f", "infra/compose.staging.yaml", ...process.argv.slice(2)],
  { cwd: root, env: environment, stdio: "inherit", shell: false });
  child.on("error", () => { console.error("Could not start staging Compose. Check Docker Desktop."); process.exitCode = 1; });
  child.on("exit", code => { process.exitCode = code ?? 1; });
} catch (error) {
  console.error(error instanceof Error ? error.message : "Docker context is unavailable.");
  process.exitCode = 1;
}
