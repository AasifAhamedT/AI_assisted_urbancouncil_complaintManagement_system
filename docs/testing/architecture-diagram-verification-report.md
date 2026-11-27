# Architecture diagram rendering and review

Prepared: 2026-11-23; final visual verification: 2026-11-24 (Asia/Colombo). Scope: render and inspect the 13 existing architecture sources, correcting descriptions that no longer match the implementation. Application code, database data and runtime configuration were not changed.

## Artifacts

- [Thirteen-page architecture PDF](../../output/pdf/sucms-architecture-diagrams.pdf).
- [Diagram index](../architecture/diagrams/README.md) with PNG, SVG and editable PlantUML links for every diagram.
- Self-contained printable HTML and source-hash verification manifest in `docs/architecture/rendered/`.
- `scripts/render-architecture-diagrams.mjs` for repeatable local rendering.

The renderer uses the official PlantUML 1.2026.10 jar with its release SHA256 checked before execution, local Smetana, and headless Edge for the printable HTML/PDF. Diagram contents are not submitted to an online rendering service. The jar/browser tooling stays in ignored storage; application dependencies are unchanged.

## Source corrections

| Finding in old diagram | Updated representation / evidence |
| --- | --- |
| Complaint sequence waited for AI before returning success | `complaint.controller.ts` returns 201 after creation, queues notifications and schedules classification with `setImmediate`; diagrams 05/06 now reflect that boundary |
| Location was depicted as part of the create request | `NewComplaintPage.tsx` saves it through a later GIS PUT; attachment upload is also separate |
| Classification showed an automatic approval path | `classification.service.ts` / repository preserve review-required state; Administrator review validates version and active routing, appends a review and applies final assignment |
| RAG file ownership assigned to Express | `knowledge.service.ts` forwards validated bytes; Python `service.py` and repository own source/version persistence |
| Reporting appeared to directly use persisted snapshots | `reporting.service.ts` reads through the Complaint reporting interface and Department service; schema is provisioned for future derived persistence |
| Registration grouped all roles together | Citizen registration is separate from authentication; privileged accounts are provisioned |
| Action-note and information-response use cases appeared implemented | Complaint routes/controller and frontend expose no separate workflows for these tables; both are clearly labelled planned/schema-only |
| GIS sequence used an unsupported cloud declaration | Replaced with a supported sequence participant and scoped note |

The status transition edges are compared automatically with `complaint-transition-policy.ts`. This checks the transition graph, while role/reason rules are explained separately. Source corrections do not implement missing features or constitute a fresh API/security test.

## Completed verification

- All 13 sources rendered successfully to 13 SVGs and 13 PNGs; all source SHA256 values match the manifest.
- The centralized complaint status transition graph matched the diagram exactly.
- The final PDF contains 13 pages, each with its expected header and page number.
- All 13 final PDF pages were rendered with Poppler and visually inspected. Diagrams preserve their proportions, fit inside page boundaries and have readable labels; dense sequence diagrams can be zoomed as vectors.
- Fixed inline SVG sizing that initially left some diagrams too small on the PDF page.
- Renderer JavaScript syntax and Git whitespace checks passed. Application tests were not rerun because this task changed documentation and rendering tools only.

## Verification boundary

All 13 numbered sources must render successfully; syntax/error images cause failure. The renderer writes both SVG and PNG, checks PNG signatures, verifies the status graph and records source SHA256 values. The PDF is assembled with one diagram per page and preserves SVG proportions. Visual review covers legibility, cropping and diagram boundaries; validation of every possible runtime behavior is outside this documentation task.

Local follow-up publication is not implied by the earlier Phase 20 GitHub commit. Council adoption, procedures, boundaries and content remain `[NEEDS CONFIRMATION]`. Security, backup/restore and production limitations in the Phase 18/19 reports still apply.
