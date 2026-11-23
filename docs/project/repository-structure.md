# Repository Structure

## Monorepo model

The repository keeps the web client, public API, Python AI services, database assets, documentation, and local Docker deployment configuration in one versioned workspace. npm workspaces manage the TypeScript applications. Python services keep independent virtual environments and dependency manifests because they have different runtime dependencies.

## Folder ownership

### `apps/web`

The React/Vite client contains pages, reusable components, hooks, API clients, actor-aware routes, types, and frontend tests. It must not contain database access or provider secrets.

### `apps/api`

The only public application API contains authentication, department, complaint, notification, GIS, reporting, AI-adapter, and RAG-adapter modules. Backend authorization is enforced here even when the frontend hides an action.

### `services/ai-classifier`

The FastAPI service for structured category recommendations. It accepts a backend-provided allow-list and never assigns departments.

### `services/rag`

The FastAPI service for authorized document ingestion, embeddings, retrieval, grounded generation, citations, and abstention.

### `packages/shared-types`

A placeholder for future framework-neutral TypeScript contracts truly shared between the web application and API. Domain logic must not be placed here merely to avoid choosing an owner.

### `database`

Versioned MySQL migration scripts and read-only verification queries. Database credentials, dumps containing real data, and ad-hoc destructive scripts must not be committed.

### `docs`

Requirements, architecture, database design, decisions, test evidence, and operating guidance. Documentation must distinguish proposed behavior from verified implementation.

### `infra`

Contains the Phase 19 Compose stack, Dockerfiles, nginx configuration, fresh-database grants, and a safe environment template. Only the ignored `infra/.env` contains local private Docker settings; it must never be committed or included in build contexts. See the Docker deployment guide for verification status.

### `postman`

Contains the versioned `Smart Urban Council API Tests` collection, safe environment template, synthetic fixtures and phase verification scripts. Native and Docker scripts target different environments; read each script's documented prerequisites before running it.

## Dependency direction

```text
apps/web -> apps/api -> owned backend modules/databases
                      -> services/ai-classifier
                      -> services/rag

services/rag -> ChromaDB and Gemini
services/ai-classifier -> Gemini
```

The frontend does not call MySQL, ChromaDB, or Gemini directly. Python services do not query private complaint tables.

