"use client";

import { clearDevSession } from "@/lib/dev-session";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export function SignOutButton() {
  return (
    <button
      className="btn-ghost"
      type="button"
      onClick={() => {
        clearDevSession();
        void createBrowserSupabase()
          .auth.signOut()
          .finally(() => {
            window.location.assign("/sign-in");
          });
      }}
    >
      Sign out
    </button>
  );
}
