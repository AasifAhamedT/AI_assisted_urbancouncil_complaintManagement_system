import { describe, expect, it } from "vitest";

import { TokenService } from "./token.service.js";
import { SignJWT } from "jose";
import { env } from "../../config/env.js";

describe("TokenService", () => {
  it("rejects refresh tokens at the access boundary and tampered tokens", async () => {
    const service = new TokenService();
    const refresh = await service.createRefreshToken({ userId: "test", tokenVersion: 0, ipAddress: null, userAgent: null });
    await expect(service.verifyAccessToken(refresh.rawToken)).rejects.toMatchObject({ code: "INVALID_ACCESS_TOKEN" });
    await expect(service.verifyRefreshToken(`${refresh.rawToken}tampered`)).rejects.toMatchObject({ code: "INVALID_REFRESH_TOKEN" });
  });
  it.each(["expired", "no-expiry", "wrong-algorithm", "wrong-audience"])("rejects %s signed access tokens", async kind => {
    let jwt = new SignJWT({ type: "access", email: "citizen@example.invalid", role: "CITIZEN", tokenVersion: 0 })
      .setProtectedHeader({ alg: kind === "wrong-algorithm" ? "HS384" : "HS256" })
      .setIssuer("sucms-api").setAudience(kind === "wrong-audience" ? "elsewhere" : "sucms-web")
      .setSubject("test").setJti("test").setIssuedAt();
    if (kind !== "no-expiry") jwt = jwt.setExpirationTime(kind === "expired" ? "-1s" : "5m");
    const token = await jwt.sign(new TextEncoder().encode(env.JWT_ACCESS_SECRET));
    await expect(new TokenService().verifyAccessToken(token)).rejects.toMatchObject({ code: "INVALID_ACCESS_TOKEN" });
  });
  it("signs and verifies an access token", async () => {
    const service = new TokenService();
    const token = await service.createAccessToken({
      userId: "50000000-0000-4000-8000-000000000001",
      email: "citizen@example.com",
      role: "CITIZEN",
      tokenVersion: 0
    });

    await expect(service.verifyAccessToken(token)).resolves.toMatchObject({
      sub: "50000000-0000-4000-8000-000000000001",
      email: "citizen@example.com",
      role: "CITIZEN",
      tokenVersion: 0
    });
  });

  it("creates verifiable refresh tokens and constant-time hashes", async () => {
    const service = new TokenService();
    const refresh = await service.createRefreshToken({
      userId: "50000000-0000-4000-8000-000000000001",
      tokenVersion: 0,
      ipAddress: "127.0.0.1",
      userAgent: "test"
    });

    await expect(service.verifyRefreshToken(refresh.rawToken)).resolves.toMatchObject({
      sub: refresh.record.userId,
      tokenId: refresh.record.id,
      familyId: refresh.record.familyId,
      tokenVersion: 0
    });
    expect(service.tokenHashesMatch(refresh.rawToken, refresh.record.tokenHash)).toBe(true);
    expect(service.tokenHashesMatch(`${refresh.rawToken}tampered`, refresh.record.tokenHash)).toBe(false);
  });
});

