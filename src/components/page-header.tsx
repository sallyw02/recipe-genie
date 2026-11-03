import type { ReactNode } from "react";
import { Genie, type GenieMood, type GenieProp } from "./genie";

export function PageHeader({
  title,
  subtitle,
  mood = "happy",
  prop = "none",
  tone = "peach",
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  mood?: GenieMood;
  prop?: GenieProp;
  tone?: "peach" | "mint" | "blush" | "sand";
  actions?: ReactNode;
}) {
  const tones = {
    peach: "bg-peach-soft",
    mint: "bg-mint-soft",
    blush: "bg-accent-soft",
    sand: "bg-sand-soft",
  };
  return (
    <div className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-line px-5 py-4 ${tones[tone]}`}>
      <div className="flex min-w-0 items-center gap-4">
        <Genie mood={mood} prop={prop} className="h-16 w-16 sm:h-20 sm:w-20" float />
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold text-balance sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-0.5 text-sm text-muted text-pretty">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
