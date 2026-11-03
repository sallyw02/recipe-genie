import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { Genie } from "@/components/genie";
import { Links, NavLinks } from "@/components/nav";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
});

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Recipe Genie",
  description: "Save recipes, plan meals, and build shopping lists.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fffaf3" },
    { media: "(prefers-color-scheme: dark)", color: "#221b1e" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${nunito.variable} ${fredoka.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="sticky top-0 z-20 border-b-2 border-line bg-bg/85 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
            <Link href="/" className="group flex items-center gap-2">
              <Genie mood="wink" className="h-10 w-10 transition group-hover:-rotate-6" />
              <span className="hidden font-display text-xl font-semibold leading-none sm:inline">
                Recipe <span className="text-accent">Genie</span>
              </span>
            </Link>
            <Suspense fallback={<Links />}>
              <NavLinks />
            </Suspense>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">{children}</main>
        <footer className="mx-auto flex w-full max-w-6xl items-center justify-center gap-2 px-4 pb-8 pt-4 text-xs text-muted">
          <Genie mood="happy" prop="heart" className="h-6 w-6" />
          <span>Cooked up with a sprinkle of magic</span>
        </footer>
      </body>
    </html>
  );
}
