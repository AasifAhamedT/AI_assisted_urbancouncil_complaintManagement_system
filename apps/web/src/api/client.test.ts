import { AxiosError } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "./types";

const mocks = vi.hoisted(() => ({ request: vi.fn(), post: vi.fn(), session: null as Session | null }));
vi.mock("axios", async importOriginal => {
  const actual = await importOriginal<typeof import("axios")>();
  return { ...actual, default: { create: () => ({ request: mocks.request }), post: mocks.post } };
});
vi.mock("../env", () => ({ webEnv: { apiBaseUrl: "http://localhost:4000" } }));
vi.mock("../auth/session-store", () => ({ sessionStore: {
  get: () => mocks.session,
  set: (value: Session) => { mocks.session = value; },
  clear: () => { mocks.session = null; }
} }));
import { apiRequest } from "./client";

const original = { user: { id: "citizen-a" }, tokens: { accessToken: "old-access", refreshToken: "old-refresh" } } as Session;
const httpError = (status: number) => new AxiosError("test", "ERR_BAD_RESPONSE", undefined, undefined, {
  status, data: { error: { code: `HTTP_${status}`, message: "Request failed" } }, statusText: "", headers: {}, config: {} as never
});
beforeEach(() => { vi.clearAllMocks(); mocks.request.mockReset(); mocks.post.mockReset(); mocks.session = original; });

describe("session refresh failure handling", () => {
  it("preserves a successfully refreshed session when retry returns forbidden", async () => {
    mocks.request.mockRejectedValueOnce(httpError(401)).mockRejectedValueOnce(httpError(403));
    mocks.post.mockResolvedValue({ data: { data: { tokens: { accessToken: "new-access" } } } });
    await expect(apiRequest({ url: "/api/v1/reports/overview" })).rejects.toMatchObject({ status: 403 });
    expect(mocks.session?.tokens.accessToken).toBe("new-access");
  });
  it("does not resurrect a signed-out session or replace a different user's session", async () => {
    for (const replacement of [null, { ...original, user: { ...original.user, id: "citizen-b" } }]) {
      mocks.session = original;
      mocks.request.mockRejectedValueOnce(httpError(401));
      mocks.post.mockImplementationOnce(async () => {
        mocks.session = replacement;
        return { data: { data: { tokens: { accessToken: "new-access" } } } };
      });
      await expect(apiRequest({ url: "/api/v1/complaints" })).rejects.toMatchObject({ status: 401 });
      expect(mocks.session).toBe(replacement);
    }
  });
  it("keeps the current session on a refresh network outage", async () => {
    mocks.request.mockRejectedValueOnce(httpError(401));
    mocks.post.mockRejectedValueOnce(new AxiosError("Network error", "ERR_NETWORK"));
    await expect(apiRequest({ url: "/api/v1/complaints" })).rejects.toMatchObject({ status: 0 });
    expect(mocks.session).toBe(original);
  });
  it("clears a session when its refresh token is rejected", async () => {
    mocks.request.mockRejectedValueOnce(httpError(401));
    mocks.post.mockRejectedValueOnce(httpError(401));
    await expect(apiRequest({ url: "/api/v1/complaints" })).rejects.toMatchObject({ code: "SESSION_EXPIRED" });
    expect(mocks.session).toBeNull();
  });
});
