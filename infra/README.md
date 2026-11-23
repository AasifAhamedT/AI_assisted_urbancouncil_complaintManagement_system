# Infrastructure

Phase 19 contains a local-only Docker demo stack. Follow [the deployment guide](../docs/project/docker-deployment.md).

- `compose.yaml`: web, API, MySQL, classifier, RAG, and an opt-in administrator bootstrap task.
- `docker/`: build definitions, nginx proxy, and fresh-database runtime grants.
- `.env.example`: safe configuration reference. `npm run docker:setup` generates the ignored private `.env` without displaying credentials.

The native database/site remain separate. Only the web container is published, on `127.0.0.1:8080` by default. No standalone Chroma server is used. Docker Engine is required to build and verify the containers; static checks alone do not establish runtime readiness.

