/** A same-origin path to return to after the Light/Dark form. Anything else falls back to `/`. */
export function sameOriginReturnUrl(referer: string | null, requestUrl: string): URL {
  const fallback = new URL("/", requestUrl);
  if (!referer) return fallback;
  try {
    const target = new URL(referer);
    const here = new URL(requestUrl);
    if (target.origin !== here.origin) return fallback;
    const rebuilt = new URL(`${target.pathname}${target.search}`, here.origin);
    if (rebuilt.origin !== here.origin) return fallback;
    if (!isSingleSlashPath(rebuilt.pathname)) return fallback;
    let decoded = rebuilt.pathname;
    try {
      decoded = decodeURIComponent(rebuilt.pathname);
    } catch {
      return fallback;
    }
    if (!isSingleSlashPath(decoded)) return fallback;
    return rebuilt;
  } catch {
    return fallback;
  }
}

/** A path that stays on this site starts with exactly one slash. */
function isSingleSlashPath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\");
}
