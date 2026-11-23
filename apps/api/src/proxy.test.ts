import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("reverse proxy login rate limits", () => {
  it.each([0, 1])("uses the configured trusted hop count (%s)", async (hops) => {
    vi.resetModules();
    vi.stubEnv("TRUST_PROXY_HOPS", String(hops));
    const { createApp } = await import("./app.js");
    const app = createApp();
    // With the proxy enabled, nginx supplies the right-most address; a preceding
    // spoofed address must not let a caller bypass the same client's limit.
    for (let index = 0; index < 10; index++) {
      const response = await request(app).post("/api/v1/auth/login")
        .set("X-Forwarded-For", `198.51.100.${index + 1}, 192.0.2.1`).send({});
      expect(response.status).toBe(400);
    }
    const blocked = await request(app).post("/api/v1/auth/login")
      .set("X-Forwarded-For", "198.51.100.50, 192.0.2.1").send({});
    expect(blocked.status).toBe(429);
    const otherClient = await request(app).post("/api/v1/auth/login")
      .set("X-Forwarded-For", "192.0.2.2").send({});
    expect(otherClient.status).toBe(hops === 1 ? 400 : 429);
  }, 20_000);
});
