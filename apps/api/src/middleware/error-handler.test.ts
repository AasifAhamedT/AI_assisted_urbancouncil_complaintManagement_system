import express from "express";
import request from "supertest";
import { expect, it, vi } from "vitest";
import { errorHandler } from "./error-handler.js";
import { requestId } from "./request-id.js";

it("omits sensitive exception contents from responses and application logs", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const app = express();
    app.use(requestId);
    app.get("/failure", () => { throw new Error("private complaint text and password sentinel"); });
    app.use(errorHandler);
    const response = await request(app).get("/failure").set("x-request-id", "failure-test");
    expect(response.status).toBe(500);
    expect(response.body.error.requestId).toBe("failure-test");
    expect(JSON.stringify([response.body, log.mock.calls])).not.toContain("sentinel");
    expect(log).toHaveBeenCalledWith("Unhandled request error.", expect.objectContaining({ errorType: "Error" }));
  } finally { log.mockRestore(); }
});
