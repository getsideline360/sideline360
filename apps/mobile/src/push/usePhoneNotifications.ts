import { useCallback, useEffect, useState } from "react";
import { isGuardianNoticesOn } from "./registration";

/**
 * "Notifications on this phone": this phone's stored state, read on mount. `on` is undefined until it has been read;
 * `set` is for the switch that changes it (Account), `reload` for a page that only shows it (Family).
 */
export function usePhoneNotifications() {
  const [on, set] = useState<boolean | undefined>(undefined);
  const reload = useCallback(() => isGuardianNoticesOn().then(set), []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { on, set, reload };
}
