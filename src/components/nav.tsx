"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/recipes", label: "Recipes" },
  { href: "/plan", label: "Planner" },
  { href: "/shopping", label: "Shopping" },
];

type Active = (href: string) => boolean;

function useActive(): Active {
  const pathname = usePathname();
  return (href) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
}

export function NavLinks() {
  return <Links active={useActive()} />;
}

export function Links({ active = () => false }: { active?: Active }) {
  return (
    <nav className="flex min-w-0 justify-center-safe self-stretch overflow-x-auto sm:gap-1">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`flex items-center whitespace-nowrap border-b-2 px-1.5 text-[13px] font-medium sm:px-3 sm:text-sm transition ${
            active(l.href) ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

export function ProfileLink() {
  return <ProfileButton active={useActive()("/profile")} />;
}

export function ProfileButton({ active = false }: { active?: boolean }) {
  return (
    <Link
      href="/profile"
      aria-label="Profile"
      className={`grid h-9 w-9 place-items-center rounded-full border transition ${
        active ? "border-accent bg-accent text-accent-ink" : "border-line text-ink hover:border-ink"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
      </svg>
    </Link>
  );
}
