import { registrationApi } from "./registration-api";
import { WAIVER_UPLOAD_ENABLED } from "./waiver-upload-flag";

export { WAIVER_UPLOAD_ENABLED };

export async function uploadWaiverPdf(
  orgId: string,
  fileName: string,
  bytes: ArrayBuffer,
): Promise<{ fileId: string }> {
  if (!WAIVER_UPLOAD_ENABLED) {
    throw new Error("waiver-upload-disabled");
  }
  return registrationApi.uploadWaiver(orgId, fileName, bytes);
}
