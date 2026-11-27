# Architecture diagrams - open as images

The 13 architecture diagrams are provided as ready-made images and a printable PDF. You do not need to convert the source code to view them.

- [Open/download the 13-page PDF](../../../output/pdf/sucms-architecture-diagrams.pdf).
- [Open all diagrams in the browser](../rendered/architecture-diagrams.html).
- [Separate ER diagrams and schema reference](../../database/er/README.md).

PNG is convenient for inserting into a project report or slide deck. SVG preserves sharp lines when zooming or resizing. The original `.puml` files remain editable sources.

| Diagram | Image | Vector image | Editable code |
| --- | --- | --- | --- |
| Smart Urban Council Complaint Management System - Context | [PNG](../rendered/01-system-context.png) | [SVG](../rendered/01-system-context.svg) | [Source](01-system-context.puml) |
| Component Architecture | [PNG](../rendered/02-component-diagram.png) | [SVG](../rendered/02-component-diagram.svg) | [Source](02-component-diagram.puml) |
| Phase 19 Verified Local Demo Topology | [PNG](../rendered/03-deployment-diagram.png) | [SVG](../rendered/03-deployment-diagram.svg) | [Source](03-deployment-diagram.puml) |
| Primary Use Cases | [PNG](../rendered/04-use-case-diagram.png) | [SVG](../rendered/04-use-case-diagram.svg) | [Source](04-use-case-diagram.puml) |
| Implemented Complaint Submission and Follow-up | [PNG](../rendered/05-complaint-activity.png) | [SVG](../rendered/05-complaint-activity.svg) | [Source](05-complaint-activity.puml) |
| Implemented Complaint Submission Sequence | [PNG](../rendered/06-complaint-sequence.png) | [SVG](../rendered/06-complaint-sequence.svg) | [Source](06-complaint-sequence.puml) |
| Logical Database Ownership | [PNG](../rendered/07-database-ownership.png) | [SVG](../rendered/07-database-ownership.svg) | [Source](07-database-ownership.puml) |
| AI Classification and Required Human Review | [PNG](../rendered/08-ai-classification-workflow.png) | [SVG](../rendered/08-ai-classification-workflow.svg) | [Source](08-ai-classification-workflow.puml) |
| RAG Architecture - Ingestion and Query | [PNG](../rendered/09-rag-architecture.png) | [SVG](../rendered/09-rag-architecture.svg) | [Source](09-rag-architecture.puml) |
| GIS Data Flow and Authorization | [PNG](../rendered/10-gis-data-flow.png) | [SVG](../rendered/10-gis-data-flow.svg) | [Source](10-gis-data-flow.puml) |
| Authentication and Resource Authorization Flow | [PNG](../rendered/11-auth-authorization-flow.png) | [SVG](../rendered/11-auth-authorization-flow.svg) | [Source](11-auth-authorization-flow.puml) |
| Controlled Complaint Status Workflow | [PNG](../rendered/12-status-workflow.png) | [SVG](../rendered/12-status-workflow.svg) | [Source](12-status-workflow.puml) |
| Reassignment Approval Sequence | [PNG](../rendered/13-reassignment-sequence.png) | [SVG](../rendered/13-reassignment-sequence.svg) | [Source](13-reassignment-sequence.puml) |

## Meaning and limits

These diagrams describe the inspected implementation as of 2026-11-23, with explicitly marked planned use cases. Separate action-note and information-request response workflows have schema tables but no current API/UI workflow; they are shown in yellow in the use-case diagram. Ordinary complaint status reasons and history are implemented and are a different feature.

Classification is scheduled in-process after the complaint's `201` response. It is not a durable job queue. Administrator review is required; Gemini does not automatically approve or assign a department. Optional map saving and attachments use separate requests. RAG owns its source files/manifest and embeds Chroma; no standalone Chroma server is deployed. Reporting tables are provisioned for future derived persistence; live reports aggregate through service interfaces. Only the local web port is published.

Council procedures, responsibilities, mappings and authorized content remain `[NEEDS CONFIRMATION]`. Architecture images are not evidence of official approval or production deployment. See the [verification report](../../testing/architecture-diagram-verification-report.md) for checks and the source files inspected.

## Regenerate locally

The renderer uses Java, official PlantUML **1.2026.10**, and isolated headless Edge. It uses PlantUML's local [Smetana engine](https://plantuml.com/smetana02), so no online diagram-rendering service or separate Graphviz installation is required. The [official command-line documentation](https://plantuml.com/command-line) describes PlantUML options.

The downloaded jar is kept in ignored `storage/architecture-tools/plantuml-1.2026.10.jar`. It is from the [official release](https://github.com/plantuml/plantuml/releases/tag/v1.2026.10) and its SHA256 is checked by the script before execution:

```text
e9bc9e6b2eb715e8c0c929f3dcb5fc1923be13f37599b09c293c66d354e88686
```

On this computer the prerequisites are already available. From the repository root:

```powershell
node scripts/render-architecture-diagrams.mjs
```

For another machine, place the verified official jar at the path above, install Java and Edge, and install the browser helper with `npm install --prefix storage/phase19/browser-tool --no-audit --no-fund playwright`. If Java is not on PATH, set `ARCHITECTURE_JAVA` to its executable. These are documentation tools only; no application dependencies or private environments are changed.

The command replaces the generated PNG/SVG/HTML/PDF and verification manifest. The existing source files are not overwritten by the renderer. Review and visually check regenerated artifacts after edits; a successful render does not prove the architecture is accurate. No migration or application restart is needed.
