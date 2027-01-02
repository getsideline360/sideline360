import { registrationApi } from "./registration-api";

/**
 * Browser PDF upload stays off until the API CORS allow-list includes `x-file-name`.
 * Flip this one flag to restore the existing upload route. No other upload path is used.
 */
export const WAIVER_UPLOAD_ENABLED = false;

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
