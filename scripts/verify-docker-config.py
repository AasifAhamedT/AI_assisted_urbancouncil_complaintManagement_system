"""Static security checks only; not a substitute for docker compose build/up.

Run with the existing RAG virtual environment (PyYAML is installed there).
"""
from pathlib import Path

import yaml

root = Path(__file__).resolve().parents[1]
config = yaml.safe_load((root / "infra/compose.yaml").read_text(encoding="utf-8"))
services = config["services"]
assert set(services) == {"web", "api", "mysql", "ai-classifier", "rag", "bootstrap-admin"}
for name, service in services.items():
    assert not service.get("privileged"), f"Privileged container: {name}"
    assert service.get("network_mode") != "host", f"Host networking: {name}"
    assert not service.get("container_name"), "Fixed names would prevent project isolation"
    assert "ports" not in service or name == "web", f"Private service published: {name}"
    if name != "bootstrap-admin":
        assert "healthcheck" in service, f"Missing healthcheck: {name}"
    for volume in service.get("volumes", []):
        assert volume.split(":")[0] in config["volumes"], "Unexpected host bind mount"
assert services["web"]["ports"] == ["127.0.0.1:${WEB_PORT:-8080}:8080"]
assert config["networks"]["database"]["internal"] is True
for name in ["web", "ai-classifier", "rag"]:
    assert "database" not in services[name]["networks"], f"Unexpected database access: {name}"
assert set(services["api"]["depends_on"]) == {"mysql"}, "Optional AI must not gate core startup"
assert services["api"]["depends_on"]["mysql"]["condition"] == "service_healthy"
assert services["api"]["environment"]["TRUST_PROXY_HOPS"] == "1"
assert "MYSQL_ROOT_PASSWORD" not in services["api"]["environment"]
assert "ADMIN_BOOTSTRAP_PASSWORD" not in services["api"]["environment"]
assert services["bootstrap-admin"]["profiles"] == ["tools"]
rag_command = services["rag"]["command"]
assert rag_command[rag_command.index("--workers") + 1] == "1"
assert "chroma" not in services, "Do not expose a standalone Chroma server"
nginx = (root / "infra/docker/nginx.conf").read_text(encoding="utf-8")
assert "proxy_set_header X-Forwarded-For $remote_addr;" in nginx
assert "$proxy_add_x_forwarded_for" not in nginx
assert "proxy_read_timeout 190s;" in nginx
assert "try_files $uri $uri/ /index.html;" in nginx
web_build = (root / "infra/docker/web.Dockerfile").read_text(encoding="utf-8")
assert "ENV VITE_API_BASE_URL=${PUBLIC_ORIGIN}\n" in web_build, "Client paths already include /api/v1"
assert "**/.env*" in (root / ".dockerignore").read_text(encoding="utf-8")
for service in services.values():
    if "build" in service:
        path = root / service["build"]["dockerfile"]
        assert path.is_file(), f"Missing Dockerfile: {path.name}"
print("Static Compose isolation, startup, storage, proxy, and build-reference checks passed.")
print("Docker image builds, initialization, and runtime checks still require Docker Engine.")
