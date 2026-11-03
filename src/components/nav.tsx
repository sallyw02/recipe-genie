"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BasketIcon, BookIcon, CalendarIcon, HomeIcon, UserIcon } from "./icons";

const LINKS = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/recipes", label: "Recipes", Icon: BookIcon },
  { href: "/plan", label: "Planner", Icon: CalendarIcon },
  { href: "/shopping", label: "Shopping", Icon: BasketIcon },
  { href: "/profile", label: "Profile", Icon: UserIcon },
];

export function NavLinks() {
  const pathname = usePathname();
  return <Links active={(href) => (href === "/" ? pathname === "/" : pathname.startsWith(href))} />;
}

export function Links({ active = () => false }: { active?: (href: string) => boolean }) {
  return (
    <nav className="flex gap-1 overflow-x-auto rounded-full border-2 border-line bg-surface-2 p-1" aria-label="Main">
      {LINKS.map(({ href, label, Icon }) => {
        const isActive = active(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-bold transition ${
              isActive
                ? "bg-blush text-[#3e2a30] shadow-[0_2px_0_0_var(--blush-deep)]"
                : "text-muted hover:bg-surface hover:text-ink"
            }`}
          >
            <Icon />
            <span className={isActive ? "" : "hidden md:inline"}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
