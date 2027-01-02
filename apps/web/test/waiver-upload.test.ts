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

  it("follows WAIVER_UPLOAD_ENABLED and uses only the existing upload route", async () => {
    const { WAIVER_UPLOAD_ENABLED, uploadWaiverPdf } = await import("../src/lib/waiver-upload");
    const orgId = "11111111-1111-4111-8111-111111111111";
    const bytes = new ArrayBuffer(8);

    if (WAIVER_UPLOAD_ENABLED) {
      uploadWaiver.mockResolvedValue({ fileId: "22222222-2222-4222-8222-222222222222" });
      await expect(uploadWaiverPdf(orgId, "concussion.pdf", bytes)).resolves.toEqual({
        fileId: "22222222-2222-4222-8222-222222222222",
      });
      expect(uploadWaiver).toHaveBeenCalledWith(orgId, "concussion.pdf", bytes);
      return;
    }

    expect(WAIVER_UPLOAD_ENABLED).toBe(false);
    await expect(uploadWaiverPdf(orgId, "concussion.pdf", bytes)).rejects.toThrow(
      "waiver-upload-disabled",
    );
    expect(uploadWaiver).not.toHaveBeenCalled();
  });
});
