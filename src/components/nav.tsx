"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/recipes", label: "Recipes" },
  { href: "/plan", label: "Planner" },
  { href: "/shopping", label: "Shopping" },
  { href: "/profile", label: "Profile" },
];

export function NavLinks() {
  const pathname = usePathname();
  return <Links active={(href) => (href === "/" ? pathname === "/" : pathname.startsWith(href))} />;
}

export function Links({ active = () => false }: { active?: (href: string) => boolean }) {
  return (
    <nav className="flex gap-1 overflow-x-auto">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${
            active(l.href) ? "bg-accent-soft text-accent" : "text-muted hover:bg-surface-2 hover:text-ink"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
