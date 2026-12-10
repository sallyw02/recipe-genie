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
  const { counts, nextWeekMeals, nextWeekPlanned, nextWeekList, upcoming } = await getDashboard(today, end, next, nextEnd);
  // The cards keep their order. The highlight marks the next step: Plan until next week has a
  // meal with a recipe, then Shop.
  const shopNext = nextWeekPlanned || nextWeekList !== null;
  const range = formatRange(next, nextEnd);
  const slotOrder = MEAL_SLOTS.map((s) => s.value as string);

  return (
    <div className="space-y-12">
      <section className="grid gap-4 lg:grid-cols-3">
        <h1 className="sr-only">Home</h1>
        <StepCard
          href={`/plan?week=${next}`}
          title="Plan"
          status={nextWeekMeals === 0 ? "Next week: nothing planned yet" : `Next week: ${nextWeekMeals} ${nextWeekMeals === 1 ? "meal" : "meals"} planned`}
          body="Drop recipes onto days. Use the arrows to plan further ahead."
          action="Open the planner"
          highlight={!shopNext}
          eyebrow={range}
        />
        <StepCard
          href={nextWeekList ? `/shopping/${nextWeekList.id}` : `/shopping?start=${next}&end=${nextEnd}`}
          title="Shop"
          status={nextWeekList ? "Next week's list is saved" : nextWeekPlanned ? "Ready to build from your plan" : "Plan some meals first"}
          body={nextWeekList ? "Check items off, or add and remove items." : "Everything you planned, added up by aisle."}
          action={nextWeekList ? "Open the list" : "Build the list"}
          highlight={shopNext}
          eyebrow={range}
        />
        <StepCard
          href="/recipes/new"
          title="Save a recipe"
          body="Fill it in from a website link or copied text, or type it in."
          action="Add a recipe"
          eyebrow={`${counts.recipes} ${counts.recipes === 1 ? "recipe" : "recipes"} saved`}
        />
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

function StepCard({
  href,
  title,
  status,
  body,
  action,
  highlight = false,
  eyebrow,
}: {
  href: string;
  title: string;
  status?: string;
  body: string;
  action: string;
  highlight?: boolean;
  eyebrow: string;
}) {
  return (
    <Link
      href={href}
      className={`group relative isolate flex flex-col overflow-hidden rounded-3xl p-6 transition sm:p-7 ${
        highlight ? "bg-accent text-accent-ink" : "border border-line bg-surface hover:border-ink"
      }`}
    >
      {highlight && (
        <span aria-hidden className="absolute -right-16 -top-20 -z-10 h-56 w-56 rounded-full bg-accent-ink/10 transition duration-500 group-hover:scale-110" />
      )}
      <p className={`text-xs font-semibold uppercase tracking-wider ${highlight ? "opacity-80" : "text-muted"}`}>
        {eyebrow}
      </p>
      <h2 className="mt-2 text-3xl font-bold tracking-tight">{title}</h2>
      {status && <p className={`mt-2 text-sm font-semibold ${highlight ? "" : "text-accent"}`}>{status}</p>}
      <p className={`mt-1 text-sm ${highlight ? "opacity-90" : "text-muted"}`}>{body}</p>
      <span
        className={`mt-6 inline-flex w-fit items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition group-hover:gap-3 ${
          highlight ? "bg-accent-ink text-accent" : "bg-accent-50 text-accent"
        }`}
      >
        {action} <span aria-hidden>→</span>
      </span>
    </Link>
  );
}
