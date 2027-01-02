import { beforeEach, describe, expect, it, vi } from "vitest";

const uploadWaiver = vi.fn();

vi.mock("../src/lib/registration-api", () => ({
  registrationApi: {
    uploadWaiver: (...args: unknown[]) => uploadWaiver(...args),
  },
}));

describe("waiver upload flag", () => {
  beforeEach(() => {
    uploadWaiver.mockReset();
  });

  it("keeps browser PDF upload disabled", async () => {
    const { WAIVER_UPLOAD_ENABLED, uploadWaiverPdf } = await import("../src/lib/waiver-upload");
    expect(WAIVER_UPLOAD_ENABLED).toBe(false);
    await expect(
      uploadWaiverPdf("11111111-1111-4111-8111-111111111111", "concussion.pdf", new ArrayBuffer(8)),
    ).rejects.toThrow("waiver-upload-disabled");
    expect(uploadWaiver).not.toHaveBeenCalled();
  });
});
