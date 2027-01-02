"use client";

import { useEffect } from "react";

/** Marks the open schedule drawer so schedules.css can style it without editing Drawer. */
export function useScheduleDrawerChrome(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const panel = document.querySelector<HTMLElement>(".psd");
    panel?.classList.add("scheddrawer");
    return () => panel?.classList.remove("scheddrawer");
  }, [open]);
}
