"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId } from "react";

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
      className={`block h-9 w-9 rounded-full transition hover:-translate-y-0.5 ${active ? "ring-2 ring-accent ring-offset-2 ring-offset-bg" : ""}`}
    >
      <Avatar className="h-full w-full" />
    </Link>
  );
}

// Line-drawn face with a top bun, peeking up from the bottom of a tinted circle.
function Avatar({ className = "" }: { className?: string }) {
  const clip = useId();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <clipPath id={clip}>
        <circle cx="32" cy="32" r="30" />
      </clipPath>
      <circle cx="32" cy="32" r="30" fill="var(--accent-50)" />
      <g clipPath={`url(#${clip})`} stroke="var(--ink)" strokeWidth="3" strokeLinecap="round">
        <circle cx="32" cy="42" r="22" fill="var(--bg)" />
        <path d="M10 42 Q10 20 32 20 Q54 20 54 42 Q48 30 32 30 Q16 30 10 42Z" fill="var(--ink)" />
        <circle cx="32" cy="15" r="6" fill="var(--ink)" />
        <path d="M29 52 Q32 55 35 52" fill="none" />
      </g>
      <circle cx="25" cy="44" r="2.4" fill="var(--ink)" />
      <circle cx="39" cy="44" r="2.4" fill="var(--ink)" />
      <circle cx="20" cy="50" r="3.5" fill="var(--accent)" opacity="0.55" />
      <circle cx="44" cy="50" r="3.5" fill="var(--accent)" opacity="0.55" />
      <circle cx="32" cy="32" r="30" fill="none" stroke="var(--ink)" strokeWidth="2.5" />
    </svg>
  );
}
