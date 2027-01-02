/**
 * Browser PDF upload stays off until the API CORS allow-list includes `x-file-name`.
 * Flip this one flag to restore the existing upload route. No other upload path is used.
 */
export const WAIVER_UPLOAD_ENABLED = false;
