# Phase 19 — Local demo deployment verification

Verified: 2026-11-22–2026-11-23 (Asia/Colombo). Owner preference: local project/demo.

**Status: complete for the local project/demo; residual limits documented below.** Docker Desktop 4.100.0, Linux Engine 29.9.3, and Compose 5.7.1 are installed. The site runs at http://localhost:8080/login. The original native database/site remain separate; no native data was migrated or deleted.

## Changes and fixes

- Added API, nginx/web, Python, and MySQL images; isolated Compose networks; healthchecks; persistent volumes; and loopback-only web access. API, MySQL, classifier, and RAG ports are private.
- Generated private Docker credentials in ignored `infra/.env`, copied existing provider settings with the explicit setup option, and bootstrapped the separate demo Administrator. Secrets were not printed or added to Git.
- Installed Docker using the official installer after checking its published SHA256 and Docker signature. WSL 2.6.3 and the Windows hypervisor were verified. No Windows restart was performed.
- Fixed Compose's observed builder/context mismatch by explicitly forwarding the current local Docker context. The npm wrapper locates the per-user Docker installation without requiring a new terminal and rejects remote contexts.
- Fixed MySQL initialization grants: the official image escaped the underscore in its initial schema grant, so a schema-specific revoke failed. The final script now normalizes privileges on the new Docker account and grants only SELECT/INSERT/UPDATE/DELETE on the six exact escaped schema names. Existing demo data was preserved during repair; the rebuilt image also passed fresh initialization.
- Fixed the web build's duplicated `/api/v1` prefix. The build now receives only the public origin because request paths already include the API prefix. Real browser logins passed afterward.
- Added one-hop API proxy trust for nginx, retaining native default zero, with two rate-limit/header-spoofing regression cases.
- Updated the Python image's package installer from pip 25.0.1 to pinned 26.2 after the runtime inventory audit identified fixable installer advisories.

## Verified evidence

| Check | Result |
| --- | --- |
| API automated tests | 100 passed in 28 files, including two proxy cases |
| Frontend automated tests | 13 passed in four files |
| TypeScript checks and native builds | Passed; existing non-fatal frontend chunk-size warning remains |
| Docker images and startup | All five built; five healthy services observed |
| Static deployment validation | Passed: private ports, networks, startup dependencies, storage, proxy headers, single RAG worker, web API base URL |
| Runtime smoke check | Passed: web/SPA, API authorization, all six databases, private ports, Python authentication denial |
| Fresh initialization regression | Passed in a separate RAM-backed MySQL container: all ten migration ledger entries, six DML grants, no broad grant or grant option |
| Synthetic end-to-end workflow | 63 checks passed: Citizen submission, attachment checksum, location, classification, human review, Department status update, reassignment, notifications, scoped reports, RAG ingestion/citation/abstention |
| Container recreation persistence | 35 checks passed after recreating all five containers with named volumes retained: users, complaint, attachment bytes, assignment, notification, GIS, report scope, source manifest and vector retrieval |
| Real browser checks | Administrator, Citizen, Department A, and Department B login passed; authorized complaint counts 1/0/1 for Citizen/A/B after reassignment |
| Reports and layout | CSV and PDF downloaded in Edge; desktop/mobile screenshots inspected; all three PDF pages rendered and visually checked; no clipping found |
| Browser service display | Classifier and RAG both displayed ready; no uncaught JavaScript errors |
| Runtime configuration | nginx configuration check and Python dependency consistency checks passed |
| Rebuilt Python package audit | Classifier: no known vulnerabilities reported. RAG: only ChromaDB, five entries covering four distinct advisory IDs; pip findings resolved after updating to 26.2 |
| Secret exclusion | Docker environment and synthetic fixture state remain ignored; build context excludes private environments/runtime data |

Synthetic fixtures are labelled demo data and do not establish official Council procedures, categories, mappings, or boundaries. These remain [NEEDS CONFIRMATION]. No new manual SQL is needed for this verified fresh Docker setup.

The 35 persistence checks passed again after the final Python image update on November 23. Repeated browser test logins first triggered the expected 429 login rate limit; the local demo API was restarted to clear its in-memory test counter, without changing security limits or persistent data, and the rerun passed.

Python business code did not change in this phase. Phase 18's native Python test evidence is historical; it was not rerun as a new Python unit suite in Phase 19. Container-level Python behavior was exercised through the synthetic API/RAG flows above. Counts describe distinct test runs and are not combined into a fabricated single suite.

## Reproduction and evidence files

- `npm run docker:verify`: read-only container smoke check.
- `postman/verify-phase-19.mjs`: initial synthetic workflow; `--persistence` verifies the existing fixture. Initial setup creates demo records and is not a cleanup/reset command.
- `postman/verify-phase-19-init.mjs`: disposable RAM-only database regression, without native/demo volumes.
- `postman/verify-phase-19-browser.mjs`: isolated headless Edge checks. Playwright is installed only under ignored `storage/phase19/browser-tool/`.
- Private local evidence: `storage/phase19/browser-results/` contains screenshots, CSV/PDF downloads, and `result.json`; `storage/phase19/*-runtime-requirements.txt` and `*-runtime-audit.json` contain resolved Python package inventories and audit output. Fixture credentials are in ignored `demo-state.json`; do not share that file.
- Docker installer progress and logs: ignored `storage/docker-setup/`. No installation repeat is needed.

## Residual findings and limits

- ChromaDB 1.5.9 still has four distinct upstream advisory IDs (five audit entries, including a duplicate): PYSEC-2026-311, PYSEC-2026-3814, PYSEC-2026-3815, and PYSEC-2026-3813. The audit lists no fixed version. RAG uses embedded Chroma; no Chroma HTTP server or Chroma port is exposed. This deployment restriction does not constitute an upstream fix.
- Post-update Python inventory/audit results were recorded after rebuilding both images; both also passed `pip check`. Package audits do not establish absence of all security defects; no full OS/image vulnerability scan was performed.
- Python application dependencies use bounded ranges and base images use tags, so this is not a completely locked reproducible release. Re-audit after rebuilding.
- Backup/restore strategy is documented; a restore drill has not been performed. Container recreation persistence is not a backup test.
- Public HTTPS, domain/hosting, production load sizing, monitored backups, and production operations are outside the owner's local demo scope. No official Council adoption or approval is claimed.

See the [Docker demo guide](../project/docker-deployment.md) for startup/shutdown, credential locations, migration behavior, and recovery constraints. Phase 20 documentation/GitHub handover remains separate work.
