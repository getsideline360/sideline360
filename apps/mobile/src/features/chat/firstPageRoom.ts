/**
 * The room that is the Chat tab's first page just now, if one is (118b). A notification for that team opens in it, so the same
 * room is never mounted twice, each copy with its own draft and read mark.
 */
let shown: { teamId: string; open: (postId: string) => void } | null = null;

/** Says which team's room is the first page; the returned function takes it back. */
export function showFirstPageRoom(teamId: string, open: (postId: string) => void): () => void {
  const mine = { teamId, open };
  shown = mine;
  return () => {
    if (shown === mine) shown = null;
  };
}

/** Opens the post on the first page when that is its team's room; false: the caller opens a room of its own. */
export function openOnFirstPage(teamId: string, postId: string): boolean {
  if (shown?.teamId !== teamId) return false;
  shown.open(postId);
  return true;
}
