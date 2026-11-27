# Phase 19 — Local Docker demo and staging rehearsal

The owner selected **run locally for a project/demo** on 2026-11-22. No hosting purchase, public deployment, or live-data migration is part of this setup.

## Isolated staging rehearsal

An isolated local staging rehearsal was added and verified on 2026-11-27. It uses the `sucms-staging` Compose project, `infra/.env.staging`, port `127.0.0.1:9080`, independent named volumes, and a digest-pinned MySQL 8.4 LTS image. It does not reuse or upgrade the demo database volume. Fresh initialization ran all ten migrations and the restricted application grants successfully.

```powershell
npm run staging:setup
npm run staging:config
npm run staging:up
npm run staging:admin
npm run staging:verify
```

Open **http://localhost:9080/login**. The synthetic Administrator email is `staging-admin@example.test`; its generated password is the private `ADMIN_BOOTSTRAP_PASSWORD` value in ignored `infra/.env.staging`. Do not share or commit that file. Use only synthetic records in this environment.

The staging smoke check passed with five healthy services, six ready database connections, loopback-only web publication, SPA/API routing, unauthenticated denial, internal-service authentication and MySQL 8.4. The same revision also passed 100 API tests, 15 frontend tests and all TypeScript checks. This is a local release rehearsal, not the required hosted HTTPS staging environment. A real host, domain, TLS edge, production secret manager, monitored backups, restore drill and load/outage tests remain release work.

## What Docker changes

Docker packages each service with its runtime. Compose starts the related services and their private networks together. The browser opens the web container; nginx serves the built React app and forwards `/api/` to Express. Express alone connects to the six databases and calls the Python services. RAG keeps Chroma embedded in its own process.

The Docker database starts separately from the existing Windows MySQL database. Existing native users, complaints, attachments, documents, and vectors are not copied. The native site at port 5173 and Docker site at port 8080 have separate browser sessions and credentials.

| Component | Container port | Host access | Persistent state |
| --- | --- | --- | --- |
| Web/nginx | 8080 | `127.0.0.1:8080` only | Built frontend image |
| Express API | 4000 | Private | `complaint-attachments` volume |
| MySQL 8.0 | 3306 | Private database network | `mysql-data` volume, six schemas |
| Classifier | 8001 | Private | No persistent application state |
| RAG | 8002 | Private | `rag-data` volume: sources, manifest, embedded vectors |

Compose project name is `sucms-demo`, so Docker prefixes managed resources accordingly. API startup waits for MySQL initialization and readiness; optional AI services do not gate core API startup. The web waits for API readiness. Python healthchecks measure process liveness; provider configuration is shown separately by Administrator → System services. This follows [Compose dependency health conditions](https://docs.docker.com/compose/how-tos/startup-order/).

The staging override changes only the database build to MySQL 8.4 and uses the explicit `sucms-staging` project name. Its service topology and private-network rules remain the same as the demo.

## Current verification boundary

Docker Desktop **4.100.0 is now installed**, and Linux Engine **29.9.3** and Compose **5.7.1** respond successfully. The owner authorized agent-managed installation. The resumable helper completed the official download, verified its published checksum and valid Docker signature, installed for the current user, and launched Docker without restarting Windows. WSL 2.6.3 and an active Windows hypervisor were verified. Installation logs remain in ignored `storage/docker-setup/`; no second installer is needed on this machine.

All five application services have been built and verified on this machine. Fresh database initialization, role isolation, synthetic AI/RAG workflows, container recreation persistence, browser login, and CSV/PDF downloads passed. See the [deployment test report](../testing/phase-19-deployment-test-report.md) for evidence and remaining limits. The installation helper itself stops after installation/launch; the project containers were built and tested separately.

## 1. Install and start Docker Desktop — manual action

Already completed on this machine. These instructions are for another machine or a future reinstall.

Follow the official [Windows installation guide](https://docs.docker.com/desktop/setup/install/windows-install/). Use Linux containers and the WSL 2 backend where supported; complete any requested Windows setup or restart. Open Docker Desktop and wait for its engine to be running. There is no need to uninstall or stop native MySQL.

In a new PowerShell terminal:

```powershell
cd E:\UC_complaint_Management_System
docker version
docker compose version
```

Both client and server should be available. If only the client appears, start Docker Desktop and wait for the engine. Do not proceed with `up` while the engine is unavailable.

## 2. Prepare private settings

This machine's `infra/.env` has already been generated, including copies of the existing local Gemini settings. Values were not displayed, and the original application environments were not changed.

On a new machine, after `npm install`, run either:

```powershell
npm run docker:setup
```

Or, if both native service `.env` files are already configured and you want to reuse those provider settings locally:

```powershell
npm run docker:setup -- --copy-provider-settings
```

The generator creates independent random database, JWT, internal-service, and demo-admin credentials in ignored `infra/.env`. It refuses to overwrite an existing file. Keep this file private. To use AI with an existing Docker environment, edit the five Gemini fields there locally; never put provider keys in `VITE_` settings. Rerunning setup does not update an existing file.

Default administrator email is `admin@example.test`. The generated password is the `ADMIN_BOOTSTRAP_PASSWORD` value in **infra/.env**, and the display name is `ADMIN_BOOTSTRAP_NAME`. You may edit these before the first bootstrap. Editing them later does not change the stored account. The native site's previous credentials will not work in the empty Docker database.

Default browser origin is `http://localhost:8080`. If changing the port, update both `WEB_PORT` and `PUBLIC_ORIGIN`, then apply the Compose configuration. The bundled frontend uses the browser's origin and nginx proxies `/api/`. `PUBLIC_ORIGIN` configures the API's allowed browser origin. Keep it free of a trailing slash. The demo stack binds to loopback and requires a separate HTTPS edge for public access.

## 3. Validate, build, and start — manual action after installation

```powershell
npm run docker:config
npm run docker:up
npm run docker:status
```

`docker:config` validates quietly so resolved secrets are not printed. The first `up` downloads base images and dependencies, builds services, initializes the new database, and waits up to 300 seconds for healthchecks. A timeout does not delete data; inspect status/logs and wait or fix the reported issue. Do not run plain `docker compose config` in shared output: it can display interpolated credentials.

The npm Docker commands use `scripts/docker-compose.mjs`, which finds the per-user Windows executable even in a terminal opened before installation, explicitly propagates the current Docker context, and rejects remote contexts for this local demo. This avoids the observed builder/context mismatch without changing global Docker settings.

Useful commands:

```powershell
docker compose --env-file infra/.env -f infra/compose.yaml logs --tail 80 mysql api web
docker compose --env-file infra/.env -f infra/compose.yaml logs --tail 80 ai-classifier rag
```

Review logs privately before sharing. On successful startup, open **http://localhost:8080/login**.

## 4. Create the demo Administrator once

Already completed on this machine. Sign in using `admin@example.test` and the private `ADMIN_BOOTSTRAP_PASSWORD` in `infra/.env`; do not bootstrap again to log in.

After the API image is built and MySQL is healthy:

```powershell
npm run docker:admin
```

This runs the existing account service against Docker's MySQL, hashes the configured password, and creates the Administrator. It is not run on every startup. If the email already exists, the command reports a conflict and does not reset the account's password. Sign in with the email/password from `infra/.env`, then configure Departments, categories, routing, and Department Accounts through the existing Administrator UI. Citizens can register through the normal registration page.

Do not use native bootstrap commands for the Docker database: they target the native `.env` configuration. Native credentials and demo credentials are deliberately separate.

## Database initialization and upgrades

The MySQL image contains migrations `000`–`010` and a final `999_application_grants.sql`. The [official MySQL image](https://hub.docker.com/_/mysql) runs initialization scripts in filename order **only for a fresh data directory**. `000` creates the six schemas; the remaining migrations create tables, indexes, roles, and migration ledgers. No real complaint data is bundled. The final grant script replaces the new Docker account's initial broad `auth_db` privileges with SELECT/INSERT/UPDATE/DELETE on the six schemas. Schema changes require the separate database administrator identity.

The application receives no root password. Database health requires a TCP connection as the application account and the `010_notification_delivery_guards` ledger marker. API readiness checks all six connections. Do not treat schema scripts as a migration runner for existing volumes: rebuilding an image does not apply new SQL to existing data.

Future migration process: stop application writers, back up the existing database, review the numbered SQL and target schema, apply explicitly using the database administrator, verify each owner's migration ledger, then restart and run smoke tests. Do not delete a data volume to fix a failed migration. If first initialization fails, inspect logs and schema state before planning recovery; obtain explicit approval before discarding any volume.

## 5. Verify the demo

```powershell
npm run docker:verify
```

The read-only smoke script checks five healthy containers, only the loopback web port published, SPA fallback, API routing, unauthenticated complaint denial, six database connections, and Python authentication denial. It sends no provider requests and makes no domain writes. Failures are reported without dumping credentials. This check passed against the running containers.

The following workflows have also passed with clearly labelled synthetic demo data. Repeat them when making relevant changes:

1. Sign in as the demo Administrator and check System services. If Gemini is unconfigured, `configuration_required` is expected; core complaints should still work.
2. Create two different Departments and Department Accounts, configure categories and mappings, register a demo Citizen, and submit a synthetic complaint with an attachment and location.
3. Verify the Citizen sees their own complaint and the assigned Department sees it; the other Department must not see or access it. Exercise a status update, notification, and reassignment workflow.
4. Upload a synthetic authorized document and check grounded chatbot citations. The Docker RAG corpus starts empty even if native RAG already has documents.
5. Verify filtered reports and download CSV/PDF.
6. Stop and restart using the commands below; verify the same users, complaint, attachment, document, and RAG data still exist. Repeat this after container recreation before marking persistence verified.

Repeatable agent checks are in `postman/verify-phase-19.mjs` (63 initial checks; creates demo data once) and its `--persistence` mode (35 checks against the saved fixture). They use private state in ignored `storage/phase19/demo-state.json`; do not delete this file to rerun initial setup. Provider checks send only synthetic complaint/document text to the configured Gemini service. All five containers were recreated with their named volumes, and persistence checks passed afterward.

`postman/verify-phase-19-init.mjs` checks initialization in a separate RAM-backed MySQL container without mounting native or demo data. `postman/verify-phase-19-browser.mjs` checks Administrator/Citizen/two Department logins, report downloads, mobile layout, and service readiness using an isolated headless Edge profile. The browser helper requires `npm install --prefix storage/phase19/browser-tool --no-audit --no-fund playwright`. Its local screenshots, CSV, PDF, and result summary are under ignored `storage/phase19/browser-results/`. All three exported PDF pages were visually inspected.

## Stop, restart, and protect demo data

```powershell
npm run docker:stop
npm run docker:up
```

Stopping preserves named volumes. Never use `down --volumes`, volume pruning, or a database reset to solve routine startup errors; these can destroy demo data. No destructive cleanup is included in npm scripts.

Before a backup, stop the web/API/Python writers and keep MySQL available for a consistent logical dump. Back up all six databases plus attachments and the complete RAG data directory (manifest, authorized source versions, and vectors together). Store backups privately outside Git, with the relevant configuration securely recoverable. Restore into a separate Compose project/volumes and verify ownership, attachments, citations, and report totals before trusting the backup. Backup/restore is a documented operating strategy here; no drill has yet been performed.

## Security and hosting limits

- The owner chose a local demo, so no hosting provider or paid tier is selected. This avoids unnecessary hosting cost. Internet access is still required for image/package downloads, Gemini, and map tiles; provider usage may incur charges.
- Secrets are runtime environment values, never image build arguments. Docker administrators can inspect container environments; local access to Docker and `infra/.env` must be restricted.
- Build context is allow-listed and excludes `.env`, native runtime data, dependencies, and Git history. Runtime application containers use non-root users. MySQL uses its official image startup behavior.
- nginx overwrites forwarding headers, and the private API trusts exactly one proxy hop. Native API defaults to zero. Do not expose the API port while enabling this setting or add extra proxies without revisiting the trust policy. See [Express proxy guidance](https://expressjs.com/en/guide/behind-proxies/).
- RAG stays single-worker with embedded Chroma. Phase 18's upstream ChromaDB advisories remain unresolved; no Chroma HTTP server is deployed.
- npm builds use the lockfile. Python dependencies currently use approved bounded ranges, and base-image tags can change. Resolved Python package inventories and audits are saved privately in `storage/phase19/`; re-audit after rebuilding. This is not a fully locked release artifact. No full operating-system image vulnerability scan or backup/restore drill has been performed.
- Public deployment remains separate work: TLS, domain, host firewall, resource sizing, database transport, secret rotation, monitored backups, dependency updates, and load testing require a target environment and explicit scope.

## Static verification without Docker

```powershell
services/rag/.venv/Scripts/python.exe scripts/verify-docker-config.py
npm test
npm run typecheck
npm run build
```

The Python check uses PyYAML available in the existing RAG environment. It checks topology, port exposure, startup dependencies, storage references, and proxy settings; it does not run a Docker engine or verify image syntax/availability.
