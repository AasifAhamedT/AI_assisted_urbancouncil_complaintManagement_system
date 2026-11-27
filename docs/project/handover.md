# Project handover

Prepared 2026-11-23 (Asia/Colombo) for the owner's local academic project/demo. This is not a public production deployment or official Council adoption.

## Start here on this computer

1. Open Docker Desktop and wait for the engine to start.
2. Open PowerShell in `E:\UC_complaint_Management_System`.
3. Run `npm run docker:up`, then `npm run docker:verify`.
4. Open http://localhost:8080/login.
5. Sign in as `admin@example.test`. The password is the `ADMIN_BOOTSTRAP_PASSWORD` value in private `infra/.env`.

The Administrator already exists. Do not rerun bootstrap to sign in. Changing a bootstrap value in `.env` does not change an existing account's stored password. Use the same browser origin consistently.

`npm run docker:status` shows the five services. `npm run docker:stop` stops them while preserving data. Do not delete Docker volumes or use a reset to fix a login or startup problem.

The native development site at port 5173 and Docker site at port 8080 have separate databases, accounts, attachments, and RAG documents. A native account is not automatically a Docker account.

## What is delivered

| Area | Delivered behavior | Evidence |
| --- | --- | --- |
| Authentication | Citizen registration, role checks, login/refresh/logout, hashed credentials | [Security review](../testing/phase-18-security-test-report.md) |
| Council configuration | Configurable departments, categories, routing, one account per department | [Department isolation](../testing/department-account-isolation-test-report.md) |
| Complaints | Submission, validated evidence upload, tracking, history and controlled status changes | [Complaint verification](../testing/phase-8-complaint-management-test-report.md) |
| Department privacy | Backend queries scope complaints, attachments, maps and reports to the authenticated department | [Security review](../testing/phase-18-security-test-report.md) |
| GIS | Complaint locations, maps, bounds and nearby search with access controls | [GIS verification](../testing/phase-11-gis-test-report.md) |
| AI and routing | Gemini recommends an allowed category; backend mappings determine assignment; human review preserves the original recommendation | [Classification verification](../testing/phase-12-ai-classification-test-report.md) |
| Reassignment | Separate request/approval lifecycle, assignment history, old/new department access changes | [Reassignment verification](../testing/phase-14-reassignment-test-report.md) |
| Notifications | Recipient-scoped in-app history, read state, preferences and event delivery | [Notification verification](../testing/phase-15-notification-test-report.md) |
| Knowledge assistant | Administrator document governance, grounded Citizen answers, current citations and abstention | [RAG verification](../testing/phase-16-rag-test-report.md) |
| Reports | Scoped filters, analytics, CSV and PDF exports | [Reporting verification](../testing/phase-17-reporting-test-report.md) |
| Local deployment | Five healthy containers, private service ports, six databases, persistent volumes | [Docker verification](../testing/phase-19-deployment-test-report.md) |

The shared-types folder remains a placeholder, not an additional implemented service. The optional custom-ML experiment was skipped because no suitable labelled dataset is available.

## Demonstrate and operate

- Follow the [demo walkthrough](demo-walkthrough.md) for the presentation.
- Follow the [Docker guide](docker-deployment.md) for a new-machine installation, private settings, startup, migration boundaries and backup strategy.
- Use the [native setup guide](environment-setup.md) only when developing outside Docker.
- API methods, authentication, request formats and negative cases are linked from the [root README](../../README.md).
- For GitHub, follow the [publication checklist](github-handover.md).

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| Site does not open | Start Docker Desktop, run `npm run docker:status`, then `npm run docker:up`. Use port 8080 for this demo. |
| Login returns 401 | Confirm the site/database and account; read the Docker password privately from `infra/.env`. Native credentials may be different. |
| Login returns 429 | Stop retrying and wait for the 15-minute rate-limit window to expire. Do not disable the limiter. |
| Department sees no complaints | Confirm the complaint's current assignment. After reassignment, the former department should lose access. |
| A foreign complaint returns 404 | This may be the intended ownership/isolation response; do not broaden permissions to make it visible. |
| Duplicate account/configuration returns 409 | Check for the existing record. One Department Account per department is enforced. |
| Attachment returns 415 or `ATTACHMENT_TYPE_MISMATCH` | Choose a real supported file; filename extension, Content-Type and bytes must agree. Renaming an unsupported file is insufficient. |
| AI/RAG says `configuration_required` | Check private provider/model settings and Administrator → System services. Recreate the affected containers with `docker:up` after changing Docker settings. Core complaint submission remains available. |
| A newly built image does not apply SQL | Initialization SQL runs only on a fresh volume. Existing databases need a reviewed explicit migration; never delete a volume as a workaround. |

Logs and private evidence may contain sensitive configuration or identifiers. Review them locally before sharing. Never publish `.env`, tokens, uploaded documents, database dumps or `storage/`.

## Remaining limits and decisions

- Four distinct ChromaDB advisories remain; embedded-only deployment avoids exposing its HTTP server but does not fix the upstream package. See the Phase 19 report.
- A backup/restore strategy exists; an actual restore drill and production load testing remain unperformed. Container recreation persistence was verified separately.
- Python dependencies use bounded ranges, and base-image tags may change. Full OS/image scanning and a fully locked release remain future work.
- The [complete ER diagrams](../database/er/README.md) and [13 architecture diagrams](../architecture/diagrams/README.md) are available as ready-made images/PDFs. Their follow-up files are local until separately published.
- Separate action-note and information-request response workflows remain schema-only; they have no current API/UI workflow. The architecture use-case sheet now marks these planned features explicitly. Status reasons/history remain implemented.
- Council procedures, boundaries, responsibilities and routing mappings are `[NEEDS CONFIRMATION]`.
- Repository license selection is `[NEEDS CONFIRMATION]`. No license was invented or applied.
- Public hosting/TLS and production operations are outside the selected local demo scope.
- Phase 19 and the Phase 20 handover are published on GitHub `main`; [handover commit 445b960](https://github.com/AasifAhamedT/AI_assisted_urbancouncil_complaintManagement_system/commit/445b960e13120d34ae99f757769ba743626e4934) was verified against the remote on 2026-11-23. See the publication checklist for future updates.
