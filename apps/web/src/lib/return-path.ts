/** A same-origin path to return to after the Light/Dark form. Anything else falls back to `/`. */
export function sameOriginReturnUrl(referer: string | null, requestUrl: string): URL {
  const fallback = new URL("/", requestUrl);
  if (!referer) return fallback;
  try {
    const target = new URL(referer);
    const here = new URL(requestUrl);
    if (target.origin !== here.origin) return fallback;
    return new URL(`${target.pathname}${target.search}`, here.origin);
  } catch {
    return fallback;
  }
}
