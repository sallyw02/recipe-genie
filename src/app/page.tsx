import Link from "next/link";
import { Suspense } from "react";
import { MEAL_SLOTS } from "@/lib/constants";
import { TutorialAutoStart } from "@/components/tutorial";
import { getDashboard, getToday, isTutorialPending } from "@/lib/data";
import { addDays, daysBetween, formatDay, startOfWeek } from "@/lib/dates";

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
  const { counts, planned, upcoming } = await getDashboard(today, end, startOfWeek(today));
  const tutorialPending = await isTutorialPending();
  const meals = (n: number) => `${n} ${n === 1 ? "meal" : "meals"}`;
  const slotOrder = MEAL_SLOTS.map((s) => s.value as string);

  return (
    <div className="space-y-12">
      {tutorialPending && <TutorialAutoStart />}
      <section className="grid gap-3 lg:grid-cols-[1.6fr_1fr] lg:gap-4">
        <h1 className="sr-only">Home</h1>
        <PlanCard
          status={[
            `This week: ${meals(planned.thisWeek)}`,
            `Next week: ${meals(planned.nextWeek)}`,
            planned.later > 0 ? `Later: ${meals(planned.later)}` : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        />
        <Link
          href="/recipes/new"
          data-tour="save-recipe"
          className="group flex items-center justify-between gap-4 rounded-3xl border border-line bg-surface px-5 py-4 transition hover:border-ink"
        >
          <div>
            <h2 className="text-lg font-bold tracking-tight">Save a recipe</h2>
            <p className="mt-0.5 text-sm text-muted">Fill it in from a website link or copied text, or type it in.</p>
          </div>
          <span
            aria-hidden
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-50 text-accent transition group-hover:bg-accent group-hover:text-accent-ink"
          >
            →
          </span>
        </Link>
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

// The Plan card is always the highlighted one. It isn't tied to one week: the Planner opens on
// this week, and its "Create the shopping list" button turns any week into a list.
function PlanCard({ status }: { status: string }) {
  return (
    <Link href="/plan" data-tour="plan-card" className="group relative isolate flex flex-col overflow-hidden rounded-3xl bg-accent p-6 text-accent-ink">
      <span aria-hidden className="absolute -right-16 -top-20 -z-10 h-56 w-56 rounded-full bg-accent-ink/10 transition duration-500 group-hover:scale-110" />
      <h2 className="text-3xl font-bold tracking-tight">Plan your meals</h2>
      <p className="mt-1 text-sm font-semibold">{status}</p>
      <p className="mb-4 mt-1 text-sm opacity-90">Drop recipes onto days, then make a shopping list from any week.</p>
      <span className="mt-auto inline-flex w-fit items-center gap-2 rounded-full bg-accent-ink px-4 py-2 text-sm font-semibold text-accent transition group-hover:gap-3">
        Open the planner <span aria-hidden>→</span>
      </span>
    </Link>
  );
}
