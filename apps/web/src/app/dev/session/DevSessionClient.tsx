"use client";

import { useEffect } from "react";
import { startDevSession } from "@/lib/dev-session";

export function DevSessionClient() {
  useEffect(() => {
    startDevSession();
    window.location.replace("/");
  }, []);
  return <p>Starting a local dev-only session.</p>;
}
