"use client";

import { useEffect } from "react";
import { isDevSessionAllowed, startDevSession } from "@/lib/dev-session";

/** Local-only session for screenshots. Production builds refuse this page. */
export default function DevSessionPage() {
  useEffect(() => {
    if (!isDevSessionAllowed()) {
      window.location.replace("/sign-in");
      return;
    }
    startDevSession();
    window.location.replace("/");
  }, []);
  return <p>Starting a local dev-only session.</p>;
}
