# Development Environment Setup

## Status

The local development environment is verified through Phase 18, including all six database connections. On a new machine, complete the steps below with private credentials. See the Phase 18 security test report for dependency findings and deployment constraints.

## Prerequisites

- Node.js 24 and npm 11 (already detected).
- Standard Windows Python 3.12.10 is installed. The existing `py` launcher does not currently discover it, so the project virtual environments are the reliable entry points.
- MySQL Server 8.0 (installed and migrations applied).
- MySQL Workbench (installed).
- Docker Desktop 4.100.0 is installed for the Phase 19 local demo, with Linux Engine 29.9.3 and Compose 5.7.1 verified. The native development workflow does not require Docker. See [Docker demo setup](docker-deployment.md).

## 1. Install standard Python

Python 3.12.10 was installed from python.org using Windows Package Manager. Verify the service environments directly:

```powershell
services\ai-classifier\.venv\Scripts\python.exe --version
services\rag\.venv\Scripts\python.exe --version
```

## 2. Create a least-privilege MySQL application account

`[MANUAL ACTION REQUIRED]`

Do not place the MySQL administrator password in this repository. Create a dedicated development account in Workbench only after reviewing the exact user and grant statements. It needs application privileges on the six development databases but no global administration privileges.

Until this account exists, the API readiness check will report unavailable database connections.

## 3. Configure local environments

```powershell
Copy-Item apps\api\.env.example apps\api\.env
Copy-Item apps\web\.env.example apps\web\.env
Copy-Item services\ai-classifier\.env.example services\ai-classifier\.env
Copy-Item services\rag\.env.example services\rag\.env
```

In `apps/api/.env`, replace the MySQL credentials and both JWT placeholders. Use two different random JWT secrets containing at least 32 characters. Never paste those secrets into chat or commit any `.env` file.

For AI and RAG, configure Gemini keys and model names in the respective private Python service environments. Never overwrite an existing configured `.env` with an example; the copy commands above are for first-time setup only.

## 4. Install and verify TypeScript applications

From the repository root:

```powershell
npm install
npm run typecheck
npm run build
```

Start in separate terminals:

```powershell
npm run dev:api
```

The API development watcher includes `apps/api/.env`. Saving that file restarts the development API to load new settings. After changing credentials, verify `/ready` rather than `/health`: liveness alone does not check database access. An already-running watcher started before this change must be restarted once.

```powershell
npm run dev:web
```

Verify:

- `http://localhost:4000/health` — API process liveness.
- `http://localhost:4000/ready` — all six database connections.
- `http://localhost:5173` — web shell.

## 5. Install and verify Python services

For each service, use standard Python 3.12 to create its own `.venv`, then follow the commands in that service's README.

Verify:

- `http://localhost:8001/health`
- `http://localhost:8001/ready`
- `http://localhost:8002/health`
- `http://localhost:8002/ready`

The Python readiness endpoints report `configuration_required` until both Gemini settings and internal service authentication are configured.

### Internal service credentials (Phase 18)

After installing npm dependencies and creating the three server `.env` files, run from the repository root:

```powershell
npm run setup:service-auth
```

This generates separate random credentials for classification and RAG without printing their values. It pairs API `AI_CLASSIFIER_SERVICE_TOKEN` with classifier `INTERNAL_SERVICE_TOKEN`, and API `RAG_SERVICE_TOKEN` with RAG `INTERNAL_SERVICE_TOKEN`. Existing matching values are preserved; conflicting values stop the script before writing. Credentials must remain in the ignored server `.env` files, never in frontend configuration.

Restart the API and both Python services after setup. Verify both Python `/ready` responses include `service_auth_configured: true`, then check **Administrator → System services**. Missing optional service configuration does not prevent core complaint submission. This step requires no SQL migration. It has already been completed on this development machine.

## 6. Secret protection

Before committing:

```powershell
git status --short
git check-ignore -v apps/api/.env
git check-ignore -v apps/web/.env
git check-ignore -v services/ai-classifier/.env
git check-ignore -v services/rag/.env
```

Real `.env` files must be ignored. `.env.example` files remain tracked and contain placeholders only.

