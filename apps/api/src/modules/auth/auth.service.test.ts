import { describe, expect, it, vi } from "vitest";
import { AppError } from "../../common/app-error.js";
import { AuthService } from "./auth.service.js";
import type { AuthRepository } from "./auth.repository.js";
import type { AuthUser } from "./auth.types.js";
import { PasswordService } from "./password.service.js";
import { TokenService } from "./token.service.js";

const user: AuthUser = { id: "10000000-0000-4000-8000-000000000001", email: "citizen@example.invalid", passwordHash: "unused", displayName: "Citizen", phoneNumber: null, status: "ACTIVE", tokenVersion: 0, role: "CITIZEN", createdAt: new Date(), updatedAt: new Date() };
const context = { ipAddress: null, userAgent: null };
describe("authentication revocation", () => {
  it.each([
    { tokenVersion: 1 }, { role: "DEPARTMENT" as const }, { email: "changed@example.invalid" },
    { status: "INACTIVE" as const }, { status: "LOCKED" as const }
  ])("rejects access after account change %j", async change => {
    const tokens = new TokenService();
    const token = await tokens.createAccessToken({ userId: user.id, email: user.email, role: user.role, tokenVersion: 0 });
    const repository = { findUserById: vi.fn().mockResolvedValue({ ...user, ...change }) } as unknown as AuthRepository;
    await expect(new AuthService(repository).authenticateAccessToken(token)).rejects.toBeInstanceOf(AppError);
  });

  it.each(["already-revoked", "concurrent-replay"])("revokes the whole refresh family on %s", async scenario => {
    const tokens = new TokenService();
    const refresh = await tokens.createRefreshToken({ userId: user.id, tokenVersion: 0, ...context });
    const revoke = vi.fn();
    const rotate = vi.fn().mockRejectedValue(new AppError(401, "REFRESH_TOKEN_REUSED", "Reused"));
    const repository = {
      findRefreshTokenById: vi.fn().mockResolvedValue({ ...refresh.record, revokedAt: scenario === "already-revoked" ? new Date() : null }),
      findUserById: vi.fn().mockResolvedValue(user), markTokenFamilyAsReused: revoke, rotateRefreshToken: rotate
    } as unknown as AuthRepository;
    await expect(new AuthService(repository, new PasswordService(), tokens).refresh(refresh.rawToken, context)).rejects.toMatchObject({ code: "REFRESH_TOKEN_REUSED" });
    expect(revoke).toHaveBeenCalledWith(refresh.record.familyId);
    if (scenario === "already-revoked") expect(rotate).not.toHaveBeenCalled();
  });
});
