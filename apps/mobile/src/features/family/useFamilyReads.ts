import { useQueries } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { api } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { useRefreshOnFocus } from "@/api/refresh-on-focus";
import { retryTransient } from "@/features/common/errors";
import { useIsScreenFocused } from "@/features/common/useIsFocused";
import { registrationApi } from "@/features/registration/registrationApi";

/** Reads every query again when the screen comes back into view. The callback stays the same between renders. */
function useRefreshAll(reads: readonly { refetch: () => unknown }[]): void {
  const latest = useRef(reads);
  latest.current = reads;
  useRefreshOnFocus(
    useCallback(() => {
      for (const read of latest.current) void read.refetch();
    }, []),
  );
}

/** Each child's own read (guardians and invites), in the order of `ids`. One failing leaves the others. */
export function useChildReads(ids: readonly string[]) {
  const focused = useIsScreenFocused();
  const reads = useQueries({
    queries: ids.map((id) => ({
      queryKey: queryKeys.child(id),
      queryFn: () => api.getChild(id),
      retry: retryTransient,
      // Family stays mounted behind other tabs: a foreground reads only while Family is on screen (a 404 elsewhere would jump here).
      refetchOnWindowFocus: focused,
    })),
  });
  useRefreshAll(reads);
  return reads;
}

/** Each child's registrations (team, division, fee), as `useChildRegistrations` reads them, in the order of `ids`. */
export function useRegistrationReads(ids: readonly string[]) {
  const focused = useIsScreenFocused();
  const reads = useQueries({
    queries: ids.map((id) => ({
      queryKey: queryKeys.childRegistrations(id),
      queryFn: () => registrationApi.childRegistrations(id),
      retry: retryTransient,
      // Family stays mounted behind other tabs: a foreground reads only while Family is on screen (a 404 elsewhere would jump here).
      refetchOnWindowFocus: focused,
    })),
  });
  useRefreshAll(reads);
  return reads;
}
