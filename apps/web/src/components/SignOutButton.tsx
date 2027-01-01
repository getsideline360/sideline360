"use client";

import { clearDevSession } from "@/lib/dev-session";
import { getBrowserAuth } from "@/lib/supabase/browser";

export function SignOutButton({ className }: { className?: string }) {
  return (
    <button
      className={className ?? "btn-ghost"}
      type="button"
      onClick={() => {
        clearDevSession();
        void getBrowserAuth()
          .signOut()
          .finally(() => {
            window.location.assign("/sign-in");
          });
      }}
    >
      Sign out
    </button>
  );
}
