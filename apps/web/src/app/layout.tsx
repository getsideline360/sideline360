import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { MODE_COOKIE, modeFromUserChoice } from "@/lib/mode";
import "./globals.css";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export const metadata: Metadata = {
  title: "Sideline360",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const mode = modeFromUserChoice(cookieStore.get(MODE_COOKIE)?.value);
  return (
    <html lang="en" data-theme={mode}>
      <body>{children}</body>
    </html>
  );
}
