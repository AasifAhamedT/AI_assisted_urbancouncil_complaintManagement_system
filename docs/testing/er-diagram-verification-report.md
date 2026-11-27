# ER diagram verification

Date: 2026-11-23 (Asia/Colombo). Scope: the implemented local Docker MySQL schema through migration 010, compared with repository migration definitions. No database records or objects were changed.

## Delivered artifacts

- [Nine-page PDF](../../output/pdf/sucms-er-diagrams.pdf), with vector graphics and A3 landscape/portrait pages.
- [Overview and eight detailed sheets](../database/er/README.md), editable DOT sources, SVGs and printable self-contained HTML.
- Complete column/index/relationship reference, structure-only JSON snapshot and machine-readable verification summary in `docs/database/er/`.
- Read-only metadata exporter and local renderer in `scripts/` with reproduction instructions.

## Checks performed

| Check | Observed result |
| --- | --- |
| Database inventory | Six databases; 29 tables including six migration ledgers |
| Column inventory | All 236 columns matched the current migration declarations and later ADD COLUMN statements |
| Foreign keys | All 15 parent/child column relationships matched migration SQL; zero cross-database foreign keys |
| Migration freshness | SHA256 verified for all eleven migration files 000-010 |
| Later schema changes | Unique department account constraint and approved destination, generated pending-request and deduplication columns included |
| Diagram coverage | Every table and foreign key represented; the complaint root repeats only for readability across three sheets |
| PDF inspection | Nine pages rendered using Poppler and visually inspected for readable text, labels, table boundaries and page layout |
| Final document checks | 72 relative links resolved; all column names found in PDF text; nine page headers/footers present; JavaScript syntax and Git whitespace checks passed |
| Data exposure | Export queries read information_schema metadata only; credentials are taken inside the existing API container and are not exported |

Cardinality follows column nullability and single-column uniqueness, not assumptions about required application events. The replacement-token self-reference is nullable and not unique on the referencing side. Department and category mapping uniqueness is shown explicitly. Cross-owner user/category/department/complaint IDs are marked EXT, never misrepresented as SQL foreign keys. Event aggregate/report scope identifiers remain polymorphic logical references.

The diagram includes provisioned reporting/geographical-area tables without claiming live population. Embedded Chroma, source manifests and uploaded files are explicitly outside the MySQL inventory. Actual Council rules and boundaries remain `[NEEDS CONFIRMATION]`.

The source checks verify names, FK endpoints and snapshot freshness, not every CHECK expression, SQL default or index definition against migration text. Types, nullability and index metadata shown come directly from the inspected database. This is not an application security retest, live-data audit or full formal schema equivalence proof. No application tests were rerun for documentation/tooling-only changes.

The separate 13 architecture PlantUML sources have also been rendered and visually reviewed; see the [architecture diagram verification report](architecture-diagram-verification-report.md). These diagram deliverables are local follow-up files; no GitHub publication is claimed by this report.
