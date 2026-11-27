# Production readiness

The Docker stack is for local verification at `http://localhost:8080`. Use a private staging deployment with synthetic records to qualify a release before accepting real complaints. Keep a separate environment, credentials, database, attachment store, and document index for each deployment.

## Local verification on 2026-11-27

- Fixed session renewal so a delayed unauthorized request cannot retry under a different login. Requests can reuse tokens already rotated by another request in the same session.
- Aligned document guide and document management request timeouts with the backend and proxy. The normal request timeout remains 15 seconds.
- Split large protected pages into on-demand bundles and added a recoverable error screen for failed page loads. The initial JavaScript bundle dropped from about 572 KB to 379 KB before compression, and the build size warning cleared.
- The Docker web build now uses same-origin API calls. The frontend applies a Content Security Policy, and maps use the published tile URL with an origin-only cross-site referrer.
- Passed 100 API, 15 frontend, 12 classifier, and 18 RAG automated tests. TypeScript checks, Python lint and type checks, dependency consistency, and builds passed.
- Passed Docker health and network checks for five services and six databases, the nginx configuration check, and fresh isolated MySQL initialization with ten migrations and scoped access grants.
- Passed 35 persistence, authorization, GIS, reporting, attachment, and guarded document retrieval checks. Browser tests passed for Citizen, Administrator, and two Department accounts, including mobile map interaction and CSV/PDF downloads. The map tile response was mocked to check interaction and browser policy without relying on the public tile service.
- A browser test accepted a simulated 16-second document response. A blocked route script showed a recovery screen and reloaded successfully when the script was available.
- Passed a small local smoke test of 60 requests at concurrency five against sign-in HTML, API discovery and gateway health. Use the staging environment to establish production capacity.
- The npm audit reported zero known findings. The original Python image inventories were checked with pip-audit. Docker Scout also detected findings in image system packages, bundled tooling, and Python dependencies.
- The web rescan dropped from one critical and two high findings to one high finding. Alpine installed the fixed zlib and libxml2 packages. The available musl package remained below the fixed version reported by the scanner.
- The API rescan dropped from 13 high findings to six after removing unused npm tooling and applying available Debian updates. The remaining API findings concern Debian base packages with no fix listed for that release.
- The rebuilt Python images passed dependency consistency checks and installed certifi 2026.11.20, urllib3 2.8.0, and setuptools 84.2.1. The rebuilt RAG image no longer includes msgpack. The rebuilt classifier passed a synthetic live Gemini request. ChromaDB 1.5.9 remains, with four distinct advisories and no fix version listed by the scans. See the [ChromaDB project issue](https://github.com/chroma-core/chroma/issues/7909) for upstream release status.
- The MySQL 8.0 image scan flagged high and critical findings in the bundled components. Moving to a supported MySQL release and testing the migration remains a production requirement.
- A separate local staging rehearsal successfully initialized all six schemas on MySQL 8.4 LTS, reached five healthy services and six ready database connections, and passed 100 API tests, 15 frontend tests and TypeScript checks. This validates fresh initialization only; restore/migration of an existing MySQL 8.0 dataset must still be tested in hosted staging.

## Before opening the service to the public

| Work | Evidence required for release |
| --- | --- |
| Choose a host and domain | A private staging environment at an HTTPS URL. Only the HTTPS edge is public. MySQL, Express, the classifier, and the document service stay private. Set `PUBLIC_ORIGIN` to the exact HTTPS origin. Configure trusted proxy hops and client IP forwarding for the chosen topology and verify that application rate limits identify clients correctly. |
| Prepare a repeatable release | Pin reviewed base image digests and lock resolved Python dependencies. Run automated tests and audit the actual release images in CI. Keep previous image digests, a rollback procedure, and a tested strategy for applying migrations to existing databases. MySQL initialization scripts only apply when creating a fresh database volume. |
| Validate a supported database | Fresh initialization on MySQL 8.4 LTS passed in the isolated local staging rehearsal. Restore or migrate an existing MySQL 8.0 backup into a separate hosted staging database, verify all six schemas and permissions, and rerun the core workflows before any live upgrade. [MySQL release and upgrade guidance](https://blogs.oracle.com/mysql/mysql-9-7-is-out-and-the-community-wins). |
| Resolve dependency findings | Review the remaining ChromaDB advisories against the embedded topology and track the approved mitigation. Use a verified patched version or an approved replacement before exposing an affected service. Keep ChromaDB embedded and inaccessible directly. If the finding cannot be accepted under the release policy, keep RAG off in the public release and verify the resulting user experience in staging. |
| Protect accounts, uploads, and data | Provision fresh secrets in a secret manager and use production-only accounts. Review administrator recovery, stronger authentication for privileged roles, upload scanning and parser isolation, session controls, and retention. Verify citizen ownership and department isolation with distinct accounts at the API and in browsers. |
| Test recovery and monitoring | Set recovery-point and recovery-time targets. Schedule encrypted backups of all six databases, attachment files, and the complete RAG store. Restore one backup into isolated staging and check authentication, complaint history, attachments, GIS, reports, and citations. Set alerts for failures, latency, storage, backup age, and provider outages without logging private complaint data. |
| Test real operating conditions | Agree expected traffic and latency targets. Run load and outage tests in staging, including uploads, PDF reports, provider timeouts, and complaint submission when AI is unavailable. Keep one RAG worker and account for the current single-process rate limiter until shared coordination has been implemented and tested. |
| Agree on Council procedures and data use | Confirm department mappings, boundaries, responsibilities, privacy and retention rules, and which documents can be indexed. Approve the data sent to Gemini, agree provider limits and fallback behavior, and confirm the map tile service suits expected demand. Document the person who owns incidents and approves the launch. These decisions are [NEEDS CONFIRMATION]. |

The base map uses standard OpenStreetMap tiles with visible attribution and an origin-only cross-site referrer. Confirm the intended traffic complies with the [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/) or choose a suitable tile service for staging and production.

## Local regression commands

From the repository root in PowerShell, with dependencies installed and Docker Desktop running:

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd audit
npm.cmd run docker:up
npm.cmd run docker:verify
node postman/verify-phase-19-init.mjs
```

For the prepared synthetic Docker fixtures, the [deployment test report](../testing/phase-19-deployment-test-report.md) lists the browser and persistence checks. These use the demo fixture accounts and the guarded persistence check may call Gemini with synthetic inputs. For Python test commands, see the [security test report](../testing/phase-18-security-test-report.md).

Open the service to the public after staging checks pass and the deployment owner approves the launch.
