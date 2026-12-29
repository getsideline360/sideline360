import type { ChildSummary } from "@sm/contracts";

/** The name a child goes by in a key or switcher: the display name, or "First Last" when another child has the same one. */
export function chipNames(kids: readonly ChildSummary[]): Map<string, string> {
  const shown = (k: ChildSummary) => k.preferredName ?? k.firstName;
  const seen = new Map<string, number>();
  for (const k of kids) seen.set(shown(k), (seen.get(shown(k)) ?? 0) + 1);
  return new Map(
    kids.map((k) => [
      k.id,
      (seen.get(shown(k)) ?? 0) > 1 ? `${k.firstName} ${k.lastName}` : shown(k),
    ]),
  );
}
