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
  it("does not refresh or replay a request after another account signs in", async () => {
    mocks.request.mockImplementationOnce(async () => {
      mocks.session = { ...original, user: { ...original.user, id: "citizen-b" } };
      throw httpError(401);
    });
    await expect(apiRequest({ method: "POST", url: "/api/v1/complaints" })).rejects.toMatchObject({ code: "SESSION_CHANGED" });
    expect(mocks.post).not.toHaveBeenCalled();
    expect(mocks.request).toHaveBeenCalledTimes(1);
  });

  it("reuses tokens that were already rotated when a delayed 401 arrives", async () => {
    let rejectDelayed!: (error: unknown) => void;
    mocks.request.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectDelayed = reject; }));
    mocks.request.mockRejectedValueOnce(httpError(401)).mockResolvedValue({ data: "ok" });
    mocks.post.mockResolvedValue({ data: { data: { tokens: { accessToken: "new-access" } } } });
    const delayed = apiRequest({ url: "/api/v1/complaints" });
    await expect(apiRequest({ url: "/api/v1/notifications" })).resolves.toBe("ok");
    rejectDelayed(httpError(401));
    await expect(delayed).resolves.toBe("ok");
    expect(mocks.post).toHaveBeenCalledTimes(1);
    expect(mocks.request).toHaveBeenLastCalledWith(expect.objectContaining({ headers: { Authorization: "Bearer new-access" } }));
  });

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
