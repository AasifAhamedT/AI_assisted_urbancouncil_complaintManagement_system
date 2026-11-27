# Verified ER diagrams

Prepared 2026-11-23 for the local academic project. The diagrams describe the implemented MySQL schema through migration 010: **six databases, 29 tables (23 domain tables and six migration ledgers), 236 columns and 15 foreign keys**.

- [Download the nine-page PDF](../../../output/pdf/sucms-er-diagrams.pdf) - vector diagrams on A3 portrait/landscape sheets, suitable for zooming and printing.
- [Open the printable HTML](er-diagrams.html) - self-contained, with no external image requests.
- [Read the schema reference](schema-reference.md) - all columns, types, nullability, key markers, indexes and foreign-key deletion/update rules.
- [Verification results](verification.json) and [structure-only metadata snapshot](schema.json).

## Diagram sheets

| PDF page | Diagram | Scope |
| --- | --- | --- |
| 1 | [Database overview](00-overview.svg) | Complete table inventory and selected logical references/data flows |
| 2 | [Auth](01-auth.svg) | Roles, users, hashed refresh-token records and replacement-token self-reference |
| 3 | [Department](02-department.svg) | Departments, categories, routing and unique department-account mapping |
| 4 | [Complaint records](03-complaint-core.svg) | Complaints, attachments, actions, status history and information requests |
| 5 | [AI review](04-complaint-decisions.svg) | Original recommendations and separate human review records |
| 6 | [Routing and reassignment](04b-complaint-routing.svg) | Assignment history and the separate reassignment lifecycle |
| 7 | [Notification](05-notification.svg) | Recipient notifications, preferences, deduplication and failure audit |
| 8 | [GIS](06-gis.svg) | Complaint locations and provisioned geographical areas |
| 9 | [Reporting](07-reporting.svg) | Provisioned derived snapshot/cache tables |

The `complaints` table repeats on three sheets for readability; it is one physical table. Each database has its own `schema_migrations` table. Graphviz DOT sources beside each SVG are editable and generated from the same snapshot.

## How to read the diagrams

`PK` means primary key, `UQ` a single-column unique key, `FK` a database-enforced foreign key, `EXT` an external logical reference, `GEN` a generated column and `?` a nullable column. MySQL represents BOOLEAN columns as `tinyint(1)` in metadata. Not every UUID column is a foreign key.

On detailed sheets, each arrow goes from the referenced parent table to the child table. The label names the child's FK column, followed by **parent : child** cardinality. For example, `1 : 0..*` means each child references exactly one parent while a parent may have zero or more children. A nullable parent FK gives `0..1`; a unique child FK gives at most one child. These are physical constraints, not a promise that every parent already has children.

Only same-database relationships are drawn as solid SQL foreign keys. Overview dashed arrows are selected logical references or service data flows, not SQL foreign keys, enforced cardinalities or permission to write another owner's tables. Their direction follows source entity to reference holder, except the labelled reporting aggregation flow. Audit references are marked EXT on the detailed sheets even when omitted from the overview.

| External reference kind | Logical target / interpretation |
| --- | --- |
| User, Citizen, reviewer, actor and account IDs | `auth_db.users.id`; role and access checks are application responsibilities |
| Department IDs | `department_db.departments.id` |
| Category IDs | `department_db.categories.id` |
| Notification/location complaint IDs | `complaint_db.complaints.id` |
| Notification failure aggregate ID | Event-dependent owning aggregate; not necessarily one fixed table |
| Reporting scope ID | Scope-dependent identifier, such as a department; nullable for applicable global scopes |

One Department Account per department is enforced by the unique `department_account_mappings.department_id`; the user ID is also unique. Inactive rows still participate in these unique constraints. The generated nullable `pending_complaint_id` is unique only when populated, allowing historical reassignment requests while preventing two pending requests for the same complaint.

Geographical fields use SRID 4326. Council boundaries/procedures/mappings remain `[NEEDS CONFIRMATION]`. Reporting snapshot/cache and geographical-area tables are provisioned schema; their presence does not claim those optional stores are populated or used by every live workflow. RAG source manifests, uploaded files and embedded Chroma vectors are outside MySQL and are not invented as SQL tables here.

## Verification and regeneration

The exporter queried only `information_schema` through the existing local Docker API container's configured application connection. It did not read complaint/user records, print credentials, run migrations or modify database objects. The snapshot contains schema metadata and migration-file SHA256 hashes only.

The renderer checks migration hashes, exact table and column inventories, foreign-key endpoints, all diagram coverage, the later migration columns and the unique department-account constraint. All 29 tables, 236 columns and 15 foreign keys matched migrations 000-010; there were no cross-database foreign keys. All nine PDF pages were rendered to PNG and visually inspected. This verifies this schema snapshot, not every deployment or every business rule.

From the repository root, with the local Docker stack running:

```powershell
node scripts/export-er-schema.mjs
```

Rendering uses tooling installed only in ignored `storage/` and an isolated headless Edge profile. It does not add application dependencies or change the user's browser session:

```powershell
npm install --prefix storage/er-tools --no-audit --no-fund @viz-js/viz@3.31.0
npm install --prefix storage/phase19/browser-tool --no-audit --no-fund playwright
node scripts/render-er-diagrams.mjs
```

The exporter is a read-only database operation but replaces the documentation snapshot. Rendering replaces the generated DOT/SVG/HTML/reference/PDF outputs. After schema changes, review and update the sheet groupings, expected relationships and explanatory text before regenerating. The focused migration inventory parser supports the current scripts; extend it deliberately if future SQL syntax changes. No SQL action is needed to view these diagrams.
