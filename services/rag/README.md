# RAG Service

FastAPI authorized-document retrieval service for Phase 16. It validates and extracts PDF, DOCX, and UTF-8 text documents, creates Gemini embeddings, stores active chunks in ChromaDB, generates grounded answers, validates citations, and abstains when support is insufficient.

The service does not connect to any complaint database. The Express gateway is the authenticated public boundary: Citizens query approved content, while only Administrators manage document versions and activation state.

```powershell
cd services\rag
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -e ".[dev]"
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8002
```

Before starting the service, configure `GEMINI_API_KEY`, `GEMINI_GENERATION_MODEL`, and `GEMINI_EMBEDDING_MODEL` in the private `.env`. Runtime vectors and authorized document files are excluded from Git.

Before starting, run `npm run setup:service-auth` from the repository root after creating all three server `.env` files and installing npm dependencies. This pairs this service's `INTERNAL_SERVICE_TOKEN` with the API's `RAG_SERVICE_TOKEN`. Restart both after configuration. Every path except `/health` and `/ready` requires the server-only `X-Internal-Service-Token` header. Keep this port private and send browser traffic through Express.

ChromaDB is embedded; do not expose a Chroma HTTP server. The collection uses explicitly supplied embeddings. See the [Phase 18 review](../../docs/testing/phase-18-security-test-report.md) for unresolved upstream package advisories and deployment constraints.

Quality checks:

```powershell
.\.venv\Scripts\ruff.exe check app tests
.\.venv\Scripts\mypy.exe app
.\.venv\Scripts\pytest.exe -q
```

