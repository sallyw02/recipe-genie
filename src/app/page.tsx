import Link from "next/link";
import { Suspense } from "react";
import { Genie, type GenieProp } from "@/components/genie";
import { MEAL_SLOTS } from "@/lib/constants";
import { getDashboard, getToday } from "@/lib/data";
import { addDays, daysBetween, formatDay, nextWeekStart } from "@/lib/dates";

export default function Home() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Summoning your week…</p>}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const today = await getToday();
  const end = addDays(today, 6);
  const { counts, upcoming } = await getDashboard(today, end);
  const next = nextWeekStart(today);
  const slotOrder = MEAL_SLOTS.map((s) => s.value as string);
  const plannedCount = upcoming.length;

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-[2rem] border-2 border-line bg-peach-soft px-6 py-8 sm:px-10">
        <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-blush/30" aria-hidden />
        <div className="pointer-events-none absolute -bottom-14 right-40 h-32 w-32 rounded-full bg-mint/50" aria-hidden />
        <div className="relative flex flex-col items-center gap-6 sm:flex-row sm:items-center">
          <Genie mood="excited" className="h-32 w-32 sm:h-40 sm:w-40" float title="Recipe Genie waving hello" />
          <div className="text-center sm:text-left">
            <p className="text-xs font-extrabold uppercase tracking-widest text-accent">Your kitchen genie</p>
            <h1 className="mt-1 font-display text-3xl font-semibold text-balance sm:text-4xl">
              Your wish is my recipe!
            </h1>
            <p className="mt-2 max-w-md text-sm text-muted text-pretty">
              Tell me what you&apos;re craving, and I&apos;ll help you save it, plan it, and shop for it.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
              <Stat value={counts.recipes} label="recipes saved" />
              <Stat value={plannedCount} label="meals this week" />
              <Stat value={counts.lists} label="shopping lists" />
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <QuickLink
          href="/recipes/new"
          title="Save a recipe"
          body="Import from a website, paste a caption, or type it in."
          prop="spoon"
          tone="mint"
        />
        <QuickLink href="/plan" title="Plan the week" body="Drop recipes onto days in the calendar." prop="calendar" tone="sand" />
        <QuickLink
          href={`/shopping?start=${next}&end=${addDays(next, 6)}`}
          title="Shop for next week"
          body="Everything you planned for next week, added up by aisle."
          prop="list"
          tone="blush"
        />
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-semibold">The next 7 days</h2>
          <Link href="/plan" className="text-sm font-bold text-accent hover:underline">
            Open planner →
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {daysBetween(today, end).map((d) => {
            const isToday = d === today;
            const meals = upcoming
              .filter((m) => m.date === d)
              .sort((a, b) => slotOrder.indexOf(a.slot) - slotOrder.indexOf(b.slot));
            return (
              <div
                key={d}
                className={`card flex flex-col p-3 ${isToday ? "border-blush bg-accent-soft" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className={`text-xs font-extrabold uppercase tracking-wide ${isToday ? "text-accent" : "text-muted"}`}>
                    {isToday ? "Today" : formatDay(d)}
                  </p>
                  {isToday && <span className="h-2 w-2 rounded-full bg-blush" aria-hidden />}
                </div>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {meals.length === 0 && <li className="text-xs italic text-muted">Free as a breeze</li>}
                  {meals.map((m) => (
                    <li key={m.id} className="truncate rounded-xl bg-surface px-2 py-1 font-semibold">
                      {m.recipe_id ? (
                        <Link href={`/recipes/${m.recipe_id}`} className="hover:text-accent">{m.title}</Link>
                      ) : (
                        <span className="font-medium text-muted">{m.title}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 rounded-full border-2 border-line bg-surface px-3 py-1 text-xs font-bold text-muted">
      <span className="font-display text-base font-semibold text-ink">{value}</span>
      {label}
    </span>
  );
}

function QuickLink({
  href,
  title,
  body,
  prop,
  tone,
}: {
  href: string;
  title: string;
  body: string;
  prop: GenieProp;
  tone: "mint" | "sand" | "blush";
}) {
  const tones = {
    mint: "bg-mint-soft hover:border-mint-deep",
    sand: "bg-sand-soft hover:border-sand",
    blush: "bg-accent-soft hover:border-blush",
  };
  return (
    <Link
      href={href}
      className={`group flex items-center gap-4 rounded-3xl border-2 border-line p-5 transition hover:-translate-y-1 ${tones[tone]}`}
    >
      <Genie mood="happy" prop={prop} className="h-16 w-16 transition group-hover:rotate-6" />
      <div className="min-w-0">
        <p className="font-display text-lg font-semibold">
          {title} <span className="inline-block transition group-hover:translate-x-1">→</span>
        </p>
        <p className="mt-0.5 text-sm text-muted">{body}</p>
      </div>
    </Link>
  );
}
