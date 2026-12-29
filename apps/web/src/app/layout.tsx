import type { Metadata } from "next";
import { Anton, Inter } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { MODE_COOKIE, modeFromUserChoice } from "@/lib/mode";
import { ToastProvider } from "@/ui/Toast";
import "./globals.css";

const display = Anton({ weight: "400", subsets: ["latin"], variable: "--font-display-loaded" });
const ui = Inter({ subsets: ["latin"], variable: "--font-ui-loaded" });

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export const metadata: Metadata = {
  title: "Sideline360",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const mode = modeFromUserChoice(cookieStore.get(MODE_COOKIE)?.value);
  return (
    <html lang="en" data-theme={mode} className={`${display.variable} ${ui.variable}`}>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
