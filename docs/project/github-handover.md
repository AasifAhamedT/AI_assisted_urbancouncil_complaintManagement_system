# GitHub publication checklist

Prepared 2026-11-23. The configured remote is `https://github.com/AasifAhamedT/AI_assisted_urbancouncil_complaintManagement_system.git`. This is verified from local Git configuration only; repository access, visibility and remote branch state have not been checked in this handover.

The local branch is `main`. At the final inspection, local commit `3496326` contained Phase 19 Docker infrastructure and API configuration; it appeared while this documentation task was running and was preserved. Phase 20 handover changes remain uncommitted. This handover task has not committed or pushed anything, and it has not verified whether that existing commit is on GitHub.

## Prepared review scope

- Phase 19: Dockerfiles/Compose/nginx, restricted initialization grants, safe setup scripts, one-hop proxy configuration and regression tests, local workflow/browser verification scripts, deployment documentation.
- Phase 20: handover, demo walkthrough, publication checklist, refreshed README/repository status and requirement evidence links.
- Runtime data, provider keys, generated passwords and local test credentials must stay outside Git. No license or repository visibility change is included.

## Before publication — manual GitHub action

1. Confirm this is the intended repository and decide the appropriate visibility. Do not change visibility incidentally.
2. Review `git status --short` and the complete diff, including new files. Include only intended source/configuration examples/documentation.
3. Confirm actual environment files and `storage/` are ignored. Check for accidentally tracked secrets as well as untracked files; ignore rules do not remove files already tracked.
4. Review the [Phase 19 evidence](../testing/phase-19-deployment-test-report.md) and residual findings. Do not claim a clean security audit or production readiness.
5. Fetch the remote and inspect divergence before choosing a branch/commit strategy. A branch such as `codex/local-demo-handover` keeps review separate from the main branch. Never force-push or overwrite remote work as a shortcut.
6. Commit the reviewed file set, push the selected branch, and prepare a pull request if that is the owner's chosen workflow. Do not stage private files with broad commands without review.
7. Verify the remote commit and README after publication. Record the actual commit/PR URL in the phase status only after success.

These steps describe publication; they have not been executed as part of this local documentation task. Explicit publication direction is still needed before uploading the prepared changes.

## Suggested pull request description

The project now runs as an isolated local Docker demo at port 8080. Five services use private internal networks and persistent storage, while the web container alone publishes a loopback port. The deployment fixes MySQL initialization grants and the frontend API base URL, and documents setup, demo operation and remaining limitations.

Validation: 100 API tests and 13 frontend tests; TypeScript checks/builds; five healthy containers; fresh initialization with ten migration records and six restricted grants; 63 synthetic workflow checks; 35 persistence checks; browser role isolation and CSV/PDF downloads. ChromaDB advisories, a backup/restore drill, complete ER/rendered diagram work and public production deployment remain documented limitations.
