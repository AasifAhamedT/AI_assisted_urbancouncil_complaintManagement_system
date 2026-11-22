import { describe, expect, it } from "vitest";
import { AttachmentStorageService } from "./attachment-storage.service.js";

const input = { complaintId: "example", originalFilename: "photo.png", mediaType: "image/png", content: Buffer.from("not a PNG") };
describe("attachment validation before filesystem writes", () => {
  it.each(["../photo.png", "..\\photo.png", "photo\r\n.png", "photo\0.png"])("rejects unsafe filename %j", async originalFilename => {
    await expect(new AttachmentStorageService().store({ ...input, originalFilename })).rejects.toMatchObject({ code: "INVALID_ATTACHMENT_FILENAME" });
  });
  it.each(["toString", "constructor", "__proto__", "text/html"])("rejects unsupported media type %s", async mediaType => {
    await expect(new AttachmentStorageService().store({ ...input, mediaType })).rejects.toMatchObject({ statusCode: 415 });
  });
  it("rejects a forged file signature and empty content", async () => {
    const service = new AttachmentStorageService();
    await expect(service.store(input)).rejects.toMatchObject({ code: "ATTACHMENT_TYPE_MISMATCH" });
    await expect(service.store({ ...input, content: Buffer.alloc(0) })).rejects.toMatchObject({ code: "EMPTY_ATTACHMENT" });
    expect(() => service.read("../../outside-storage")).toThrow(expect.objectContaining({ code: "INVALID_STORAGE_KEY" }));
  });
});
