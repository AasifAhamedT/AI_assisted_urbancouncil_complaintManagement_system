# Infrastructure

Phase 19 contains a local Docker demo and a separate staging rehearsal. Follow [the deployment guide](../docs/project/docker-deployment.md).

- `compose.yaml`: web, API, MySQL, classifier, RAG, and an opt-in administrator bootstrap task.
- `compose.staging.yaml`: staging-only override that validates the application against MySQL 8.4 LTS.
- `docker/`: build definitions, nginx proxy, and fresh-database runtime grants.
- `.env.example`: safe configuration reference. `npm run docker:setup` generates the ignored private `.env` without displaying credentials.
- `staging.env.example`: safe staging reference. `npm run staging:setup` generates the ignored private `.env.staging`.

The native database/site remain separate. The demo publishes only `127.0.0.1:8080`; the staging rehearsal publishes only `127.0.0.1:9080`. They use different Compose projects, credentials and named volumes. No standalone Chroma server is used. Docker Engine is required to build and verify the containers; static checks alone do not establish runtime readiness.

