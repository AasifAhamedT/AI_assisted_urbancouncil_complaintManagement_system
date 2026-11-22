# Phase 18 — Testing and security review

Completed: 2026-11-22 (Asia/Colombo). Scope: the local development application, existing development records, automated regression tests, dependency review, and synthetic provider checks. This is not a penetration-test certification or production approval.

## Verified results

| Check | Observed result |
| --- | --- |
| API automated tests | 98 passed in 27 files |
| Frontend automated tests | 13 passed in 4 files |
| Classification service tests | 12 passed |
| RAG service tests | 18 passed |
| Total automated tests | **141 passed** |
| TypeScript type checks and production builds | Passed |
| Python Ruff, strict mypy, and pip dependency consistency | Passed for both services |
| Phase 18 live API/database checks | **250 assertions passed** |
| Phase 17 report reconciliation | Nine report results checked against nine existing complaints and two Department accounts |
| Synthetic classification | Three prompts accepted; two expected category matches; injection prompt remained within allowed categories |
| Synthetic RAG | Supported answer with current citations; unsupported question abstained with no citations |
| Browser | Administrator sign-in and System services page; both services reachable and Ready |

The production frontend build retains a non-fatal warning about its approximately 571 kB main bundle. Performance/load evaluation is not included in these results.

## Fixes and regression coverage

| Finding | Implemented change |
| --- | --- |
| Python feature endpoints trusted network location alone | Separate server-only credentials; constant-time comparison before body parsing; protection also covers documentation endpoints. Only health/readiness are public. |
| Gateway rejected the expanded Python readiness response | Strict contract now includes `service_auth_configured`; either missing provider configuration or missing service authentication prevents Ready. Regression cases and browser status verified. |
| In-flight refresh could restore a logged-out or replaced session | Frontend checks session identity before applying a refresh result. |
| Retried API errors could clear a valid session | Refresh failure handling is separated from retried request handling; network refresh failures retain the unchanged session. |
| Concurrent refresh reuse could bypass family revocation handling | Repository-level reuse detection also revokes the refresh family. |
| JWT verification relied on broader library defaults | Verification restricts HS256 and requires expiration, issued-at, subject, and token identifier claims. |
| MIME lookup accepted inherited object properties | Attachment and knowledge upload validation require own supported MIME entries. |
| Filename validation differed across operating systems | Reject slash, backslash, and control characters consistently. |
| Parser errors could lack request IDs; unexpected errors could leak details into logs | Request ID middleware precedes parsing; safe size errors and restricted unexpected-error metadata. |
| Compressed DOCX could expand excessively | Reject packages exceeding 2,000 entries or 50 MB declared uncompressed size before extraction. |
| Stale or concurrently deactivated RAG chunks could affect answers | Filter against the active current manifest before generation; recheck cited documents after generation. |
| Chroma could select an implicit embedding function | Embedded collection explicitly disables default embedding; supplied Gemini vectors remain authoritative. Real embedded storage lifecycle tested. |
| Installed pytest version had an advisory | Updated both development environments to pytest 9.2.0 and constrained development requirements to at least 9.0.3. |

Relevant implementation is in `apps/api/src`, `apps/web/src/api/client.ts`, both Python service `app` and `tests` directories, and `scripts/configure-service-auth.mjs`. No migration or destructive database operation was required. Existing private credentials were preserved; separate internal service credentials were generated locally without being displayed.

## Live authorization and data checks

`postman/verify-phase-18.mjs` performs read-only checks using existing local records and short-lived in-memory tokens. It does not change passwords, complaints, mappings, or document versions. Checks cover:

- All six database connections and both optional integrations ready.
- Citizen ownership and Department-scoped complaints, maps, reports, notifications, and metadata.
- Foreign Department complaint detail, history, attachment list, attachment download, and location denied with scoped `404` responses.
- Citizen denial from administration, reports, knowledge management, and reassignment operations; unauthenticated requests denied.
- Report department filters, selectors, and distributions remain scoped to the authenticated Department.
- Malformed query rejection and SQL-like search treated as literal data.
- Internal service missing/wrong credentials denied; authenticated requests reach feature validation or return authorized metadata.
- Stored password/refresh hash formats, unique Department account mappings, migration-ledger presence, owner references, and absence of cross-database foreign keys.

`postman/verify-phase-17.mjs` additionally reconciled operational report metrics and reassignment durations for day/week/month groupings over the existing 2026-01-01 through 2026-11-16 fixture period. Authorization results apply to the tested routes and dataset, not an exhaustive proof of every possible deployment configuration.

## Provider checks and privacy

`postman/verify-phase-18-ai.mjs` makes live calls to the configured Gemini provider. Before any provider call, it verifies that every active RAG document byte-for-byte matches one of the repository's synthetic Phase 16 fixtures using SHA-256. Unexpected document IDs, versions, or content abort the run. No complaint records are sent by this script, and no domain data is changed.

The run used three synthetic classification prompts and two RAG questions. The supported RAG answer identified the synthetic Room B-17 / Wednesday information; the unsupported private-phone question abstained. These samples are smoke tests, not a labelled accuracy evaluation, calibration result, or comprehensive prompt-injection assessment.

An initial unguarded provider-test invocation was blocked by automatic approval review because active documents might contain private content. The content guard above was added, the sole active source was verified as synthetic, and the guarded invocation was approved and passed.

A scoped secret check compared ten configured sensitive values against 266 Git-tracked files without displaying the values. No matches were found. This does not inspect all Git history or replace a general-purpose secret scanner. Real `.env` files remain ignored.

## Dependency findings and residual risk

On 2026-11-22, both full and production-only npm audits reported **zero findings**. An earlier November 18 scan had reported picomatch-related findings; the registry no longer reported them on November 22 with the same JavaScript dependency tree. No JavaScript dependency patch is claimed for that change in audit output.

The classifier Python environment reported zero known findings after the pytest update. The RAG Python audit reported **five entries representing four distinct ChromaDB advisories**, with no fixed versions listed for installed `chromadb 1.5.9`:

| Advisory | Reported affected surface |
| --- | --- |
| [CVE-2026-45829 / GHSA-f4j7-r4q5-qw2c](https://github.com/advisories/GHSA-f4j7-r4q5-qw2c) | Server model repository / remote-code execution |
| [CVE-2026-45833 / GHSA-36p7-vc44-83pf](https://github.com/advisories/GHSA-36p7-vc44-83pf) | Collection update / remote-code execution |
| [CVE-2026-45831 / GHSA-xph7-9rjv-w5fr](https://github.com/advisories/GHSA-xph7-9rjv-w5fr) | Server RBAC / tenant scoping |
| [CVE-2026-45830 / GHSA-2wm9-hf6c-p5cr](https://github.com/advisories/GHSA-2wm9-hf6c-p5cr) | Cross-tenant access |

Current application code uses embedded `chromadb.PersistentClient`, a fixed collection, application-supplied embeddings, and no Chroma HTTP server. It exposes no caller-controlled model repository or embedding configuration and does not rely on Chroma server RBAC. Those are architectural exposure reductions, **not patches to the vulnerable package**. Do not expose a Chroma server during Phase 19. Re-audit before deployment, update when a suitable fix is available, and reassess any change to Chroma topology. Local editable service packages are not on PyPI and are skipped by the package audit; their code is reviewed separately.

Other deployment limits remain:

- Browser bearer sessions use sessionStorage; XSS prevention and production CSP remain important.
- In-memory rate limiting and RAG file-manifest state assume the current single-process topology; scaling needs shared coordination.
- Upload signatures and bounded document extraction are not antivirus scanning or parser sandboxing.
- TLS, deployment secrets, backup/restore drills, retention rules, load testing, and production network controls remain deployment work.
- Official Council boundaries, procedures, responsibilities, and policies remain `[NEEDS CONFIRMATION]`.

## Reproduction

From the repository root, after dependency installation:

```powershell
npm run typecheck
npm test
npm run build
npm audit
npm audit --omit=dev
```

In each Python service directory, using that service's virtual environment:

```powershell
.\.venv\Scripts\ruff.exe check app tests
.\.venv\Scripts\mypy.exe app
.\.venv\Scripts\pytest.exe -q
.\.venv\Scripts\python.exe -m pip check
```

With the API and both Python services running, the six local databases configured, and existing role/complaint fixtures present:

```powershell
node postman/verify-phase-18.mjs
node postman/verify-phase-17.mjs
```

The following optional command sends synthetic inputs and verified synthetic RAG context to the configured provider and may incur provider usage:

```powershell
node postman/verify-phase-18-ai.mjs
```

The Phase 18 scripts depend on local private environment configuration and the built API. They fail rather than silently create missing fixtures. Browser evidence: [service readiness screenshot](phase-18-services-ready.png).

Phase 18 is complete with the residual findings above recorded. Phase 19 Docker/deployment remains separate work; this report does not declare the application production-ready.
