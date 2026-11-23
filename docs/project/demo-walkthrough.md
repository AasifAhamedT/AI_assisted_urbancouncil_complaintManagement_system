# Local demo walkthrough

Use synthetic academic examples only. This walkthrough is a presentation checklist, not a claim that Council procedures are confirmed. It creates records if you perform the optional new-complaint steps; audit history remains in the demo database.

## Before presenting

1. Start Docker Desktop and run `npm run docker:up` from the repository root.
2. Run `npm run docker:verify`; confirm all five services are healthy with `npm run docker:status`.
3. Open http://localhost:8080/login. Keep private credentials out of screen sharing.
4. Prepare separate browser profiles for Administrator, Citizen, Department A and Department B, or sign out between roles. Do not reuse one logged-in session to represent different actors.
5. Check Administrator → System services. Internet/provider availability affects live AI and map tiles; use the recorded test evidence if a provider is unavailable.

The current Docker fixture has one synthetic complaint reassigned to Department B. The original Citizen sees it, Department A sees zero complaints, and Department B sees one. Private fixture login values are in ignored `storage/phase19/demo-state.json`; these are local testing accounts, not public default credentials.

## Suggested presentation order

| Step | Role and action | Explain or verify |
| --- | --- | --- |
| 1 | Administrator: show Council setup | Departments, categories and mappings are configurable. Each department has a distinct account; one account cannot access another department's complaints. |
| 2 | Citizen: open My complaints and the synthetic complaint | The Citizen can track their own complaint, evidence and status history. Optionally submit a new clearly labelled example with a supported file and location. |
| 3 | Administrator: show AI review | Gemini provides an advisory category from the active allow-list. The backend determines routing, and the original recommendation remains distinct from the reviewed decision. |
| 4 | Assigned Department: open the complaint | Only its current assignments appear. Use an allowed next status and a meaningful reason if demonstrating a new status change. |
| 5 | Other Department: open its complaint list | The reassigned fixture is absent from Department A and present in Department B. Backend API tests additionally verify direct-URL and file access denial. |
| 6 | Administrator: show reassignment history | A request and an approved reassignment are separate from complaint processing status. Demonstrate existing history, or use a new complaint for a fresh request. |
| 7 | Citizen/Department: show notifications and map | Notifications are recipient-scoped; GIS data follows the same complaint access rules. |
| 8 | Administrator then Citizen: show knowledge documents and chatbot | Use the synthetic authorized document. Ask a supported question and inspect its citation, then an unsupported question to demonstrate abstention. Do not present test content as Council policy. |
| 9 | Administrator and Department: show Reports | Administrator can view overall results; a Department receives its own scope. Apply filters, then download both CSV and PDF. Exports reflect the loaded report and its scope. |

## After presenting

Sign out of the demo accounts. Run `npm run docker:stop` if the demo is finished. Keep the named volumes and private settings so data remains available next time. Do not run fixture-creation scripts repeatedly or delete audit records to make a presentation look clean.

For verified results and known limitations, see the [handover](handover.md) and [Phase 19 report](../testing/phase-19-deployment-test-report.md).
