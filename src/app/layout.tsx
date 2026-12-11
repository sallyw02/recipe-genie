import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { Links, NavLinks, ProfileButton, ProfileLink } from "@/components/nav";
import { HelpButton, TutorialProvider } from "@/components/tutorial";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Recipe Genie",
  description: "Save recipes, plan meals, and build shopping lists.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <TutorialProvider>
          <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
            <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4">
              <Link href="/" aria-label="Recipe Genie home" className="group justify-self-start py-2.5">
                <Logo className="h-9 w-9 transition group-hover:-rotate-6" />
              </Link>
              <Suspense fallback={<Links />}>
                <NavLinks />
              </Suspense>
              <div className="flex items-center gap-2 justify-self-end">
                <Suspense>
                  <HelpButton />
                </Suspense>
                <Suspense fallback={<ProfileButton />}>
                  <ProfileLink />
                </Suspense>
              </div>
            </div>
          </header>
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        </TutorialProvider>
      </body>
    </html>
  );
}
