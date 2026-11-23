import { existsSync } from "node:fs";
import { resolve } from "node:path";

export function dockerExecutable() {
  if (process.platform !== "win32") return "docker";
  return [
    resolve(process.env.LOCALAPPDATA || "", "Programs/DockerDesktop/resources/bin/docker.exe"),
    resolve(process.env.ProgramFiles || "C:/Program Files", "Docker/Docker/resources/bin/docker.exe")
  ].find(path => existsSync(path)) || "docker";
}
