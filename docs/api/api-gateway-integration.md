# API Gateway and Service Integration

## Public boundary

The React application calls only the versioned Express API at `/api/v1`. MySQL, Gemini, ChromaDB, the AI Classification Service, and the RAG Service are never called directly by the browser.

`GET /api/v1` returns the gateway identity and active API version. `GET /health` reports process liveness. `GET /ready` reports only the six required MySQL connections; optional AI or RAG unavailability does not make core complaint management unready.

## Request pipeline

Public requests pass through this sequence:

1. Security and CORS headers.
2. A validated or generated `X-Request-ID`.
3. JSON or route-specific binary body limits.
4. Route-specific schema validation.
5. Access-token authentication.
6. Role authorization.
7. Resource-level Citizen ownership or Department scoping.
8. Thin controller and domain service.
9. Consistent response or structured error handling.

## Error contract

Errors returned by the gateway use:

```json
{
  "error": {
    "code": "STABLE_MACHINE_CODE",
    "message": "Safe client-facing message.",
    "requestId": "correlation-id",
    "details": []
  }
}
```

`details` appears only for safe validation information. Database credentials, provider keys, stack traces, internal URLs, tokens, and private service errors are not returned.

Common status meanings:

- `400` invalid request or schema.
- `401` missing, invalid, expired, or revoked authentication.
- `403` authenticated actor lacks the required role.
- `404` route or scoped resource unavailable; this avoids cross-owner disclosure.
- `409` duplicate, stale version, or invalid state transition.
- `413` configured body-size limit exceeded.
- `415` attachment media mismatch.
- `500` unexpected gateway failure with a safe message.

## Internal service health contract

The gateway calls each Python service's `GET /ready` endpoint with `Accept: application/json` and the gateway `X-Request-ID`. The response contract is:

```json
{
  "status": "ready | configuration_required",
  "service": "ai-classifier | rag",
  "provider_configured": false,
  "service_auth_configured": false
}
```

The gateway validates the status, exact service identity, and both configuration flags. Calls use `INTEGRATION_TIMEOUT_MS` (default 2000 ms). Timeouts, connection failures, invalid JSON/contracts, and non-success HTTP responses are converted to bounded status objects without leaking raw errors.

## Administrator integration status

`GET /api/v1/system/integrations`

Header:

```text
Authorization: Bearer <administrator-access-token>
```

Expected: `200 OK` with one item per internal Python service. Overall states:

- `ready`: all providers configured and services ready.
- `configuration_required`: both services are reachable but at least one provider or internal service credential is not configured.
- `degraded`: at least one service is unreachable or returns an invalid contract.

Citizen and Department Account tokens receive `403`; unauthenticated requests receive `401`. This status route does not expose internal base URLs or provider credentials.

## Local Docker reverse proxy (Phase 19)

The Docker web container serves the SPA and forwards `/api/` to the private API on port 4000. It overwrites `X-Forwarded-For`, `X-Forwarded-Proto`, and `X-Forwarded-Host` and clears `Forwarded`. The API's `TRUST_PROXY_HOPS` setting defaults to `0` for native operation and is explicitly `1` in Compose. This preserves per-client login limits behind the one trusted proxy. Do not publish the API port while trusting a proxy hop. No user authorization rules change. Container API routing and role isolation passed runtime checks; direct API regression tests cover forwarded-address rate limiting. The web build receives the public origin only, because request paths already include `/api/v1`.

## Internal feature authentication (Phase 18)

Every Python HTTP path except `/health` and `/ready`, including `/docs` and `/openapi.json`, requires `X-Internal-Service-Token`. The Express adapters send separate classification/RAG credentials from server environment variables. Python authenticates before parsing request bodies or invoking providers. Missing or incorrect credentials return `401 SERVICE_AUTH_REQUIRED`; an unconfigured service returns `503 SERVICE_AUTH_NOT_CONFIGURED`, with a structured error and request ID.

Run `npm run setup:service-auth` as described in the environment setup guide. Keep Python ports private. This credential authenticates the gateway, not a Citizen or Department; the public API still enforces user roles, ownership, and Department isolation before forwarding requests. Browser requests must never include this credential or call Python directly.

## Phase boundaries

Phase 9 establishes the communication and security boundary only. Gemini classification behavior remains Phase 12, while document ingestion and chatbot behavior remain Phase 16. The frontend must not call future Python feature endpoints directly.
