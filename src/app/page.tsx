import Link from "next/link";
import { Suspense } from "react";
import { MEAL_SLOTS } from "@/lib/constants";
import { getDashboard, getToday } from "@/lib/data";
import { addDays, daysBetween, formatDay, formatRange, nextWeekStart } from "@/lib/dates";

export default function Home() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const today = await getToday();
  const end = addDays(today, 6);
  const next = nextWeekStart(today);
  const nextEnd = addDays(next, 6);
  const { counts, nextWeekPlanned, nextWeekList, upcoming } = await getDashboard(today, end, next, nextEnd);
  const banner = nextWeekList
    ? {
        href: `/shopping/${nextWeekList.id}`,
        title: "Your list for next week",
        body: "Check items off at the store, or add and remove items.",
        action: "Open the list",
      }
    : nextWeekPlanned
    ? {
        href: `/shopping?start=${next}&end=${nextEnd}`,
        title: "Shop for next week",
        body: "Everything you planned for next week, added up by aisle.",
        action: "Build the list",
      }
    : {
        href: `/plan?week=${next}`,
        title: "Plan next week",
        body: "Drop recipes onto days, then turn them into one shopping list.",
        action: "Open the planner",
      };
  const slotOrder = MEAL_SLOTS.map((s) => s.value as string);

  return (
    <div className="space-y-12">
      <section className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Link
          href={banner.href}
          className="group relative isolate overflow-hidden rounded-3xl bg-accent p-7 text-accent-ink sm:p-10"
        >
          <span aria-hidden className="absolute -right-16 -top-20 -z-10 h-64 w-64 rounded-full bg-accent-ink/10 transition duration-500 group-hover:scale-110" />
          <span aria-hidden className="absolute -bottom-24 right-24 -z-10 h-48 w-48 rounded-full bg-accent-ink/10 transition duration-500 group-hover:-translate-y-3" />
          <p className="text-xs font-semibold uppercase tracking-wider opacity-80">{formatRange(next, nextEnd)}</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">{banner.title}</h1>
          <p className="mt-3 max-w-sm text-sm opacity-90 sm:text-base">{banner.body}</p>
          <span className="mt-8 inline-flex items-center gap-2 rounded-full bg-accent-ink px-5 py-2.5 text-sm font-semibold text-accent transition group-hover:gap-3">
            {banner.action} <span aria-hidden>→</span>
          </span>
        </Link>
        <QuickLink href="/recipes/new" title="Save a recipe" body="Fill it in from a website link or copied text, or type it in." />
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">Coming up</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight">Next 7 days</h2>
          </div>
          <div className="flex gap-2 text-xs">
            <Link href="/recipes" className="rounded-full bg-accent-50 px-3 py-1.5 font-medium text-accent hover:bg-accent-soft">
              {counts.recipes} recipes saved
            </Link>
            <Link href="/shopping" className="rounded-full bg-surface-2 px-3 py-1.5 font-medium text-muted hover:text-ink">
              {counts.lists} shopping lists
            </Link>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {daysBetween(today, end).map((d) => {
            const meals = upcoming
              .filter((m) => m.date === d)
              .sort((a, b) => slotOrder.indexOf(a.slot) - slotOrder.indexOf(b.slot));
            const isToday = d === today;
            return (
              <div
                key={d}
                className={`rounded-2xl border p-3.5 ${isToday ? "border-accent-200 bg-accent-50" : "border-line bg-surface"}`}
              >
                <p className={`text-xs font-semibold ${isToday ? "text-accent" : "text-muted"}`}>
                  {isToday ? "Today" : formatDay(d)}
                </p>
                <ul className="mt-2.5 space-y-1.5 text-sm">
                  {meals.length === 0 && <li className="text-xs text-muted">Nothing planned</li>}
                  {meals.map((m) => (
                    <li key={m.id} className="truncate">
                      {m.recipe_id ? (
                        <Link href={`/recipes/${m.recipe_id}`} className="font-medium hover:text-accent">{m.title}</Link>
                      ) : (
                        <span className="text-muted">{m.title}</span>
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

function QuickLink({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <Link href={href} className="card group flex items-center justify-between gap-4 p-6 transition hover:border-ink">
      <div>
        <p className="text-lg font-bold tracking-tight">{title}</p>
        <p className="mt-1 text-sm text-muted">{body}</p>
      </div>
      <span
        aria-hidden
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-50 text-accent transition group-hover:bg-accent group-hover:text-accent-ink"
      >
        →
      </span>
    </Link>
  );
}
