"use client";

import { useEffect } from "react";
import { getBrowserAuth } from "@/lib/supabase/browser";

/** Lets the browser client read a magic-link session from the URL. */
export default function AuthCallbackPage() {
  useEffect(() => {
    void getBrowserAuth()
      .getSession()
      .finally(() => {
        window.location.replace("/");
      });
  }, []);
  return <p>Finishing sign-in.</p>;
}
