import Link from "next/link";
import { Suspense } from "react";
import { AddMealButton } from "@/components/add-meal-button";
import { copyWeek, removeMeal } from "@/lib/actions";
import { MEAL_SLOTS } from "@/lib/constants";
import { getPlan, getToday, listRecipeOptions } from "@/lib/data";
import { addDays, formatDay, formatRange, isISODate, startOfWeek, weekDays } from "@/lib/dates";

export default function PlanPage({ searchParams }: PageProps<"/plan">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading planner…</p>}>
      <Planner searchParams={searchParams} />
    </Suspense>
  );
}

async function Planner({ searchParams }: Pick<PageProps<"/plan">, "searchParams">) {
  const { week } = await searchParams;
  const recipes = await listRecipeOptions();
  const today = await getToday();
  const start = startOfWeek(typeof week === "string" && isISODate(week) ? week : today);
  const days = weekDays(start);
  const end = days[6];
  const meals = await getPlan(start, end);
  const thisWeek = startOfWeek(today);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Meal planner</h1>
          <p className="text-sm text-muted">{formatRange(start, end)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/plan?week=${addDays(start, -7)}`} className="btn" aria-label="Previous week">←</Link>
          {start !== thisWeek && <Link href="/plan" className="btn">This week</Link>}
          <Link href={`/plan?week=${addDays(start, 7)}`} className="btn" aria-label="Next week">→</Link>
          <form action={copyWeek}>
            <input type="hidden" name="from" value={addDays(start, -7)} />
            <input type="hidden" name="to" value={start} />
            <button className="btn" title="Copy every meal from the previous week into this one">Copy last week</button>
          </form>
          <Link href={`/shopping?start=${start}&end=${end}`} className="btn btn-primary">
            Create the shopping list <span aria-hidden>→</span>
          </Link>
        </div>
      </div>

      {recipes.length === 0 && (
        <p className="rounded-lg bg-accent-soft p-3 text-sm text-accent">
          Add a few <Link href="/recipes/new" className="underline">recipes</Link> first, or type free-text meals like “Eat out”.
        </p>
      )}

      <div className="grid gap-3 md:grid-cols-7">
        {days.map((d) => (
          <section key={d} className={`flex flex-col gap-3 rounded-2xl border p-3 ${d === today ? "border-accent-200 bg-accent-50" : "border-line bg-surface"}`}>
            <h2 className="flex items-baseline justify-between text-sm font-semibold">
              {formatDay(d, { weekday: "short" })}
              <span className={`text-xs font-normal ${d === today ? "text-accent" : "text-muted"}`}>{formatDay(d, { day: "numeric", month: "short" })}</span>
            </h2>
            {MEAL_SLOTS.map((slot) => {
              const here = meals.filter((m) => m.date === d && m.slot === slot.value);
              return (
                <div key={slot.value} className="space-y-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{slot.label}</p>
                  {here.map((m) => (
                    <div
                      key={m.id}
                      className={`group relative rounded-lg px-2 py-1.5 text-xs [@media(hover:none)]:pr-8 ${m.recipe_id ? "border-l-2 border-accent bg-surface shadow-sm" : "bg-surface-2"}`}
                    >
                      {m.recipe_id ? (
                        <Link href={`/recipes/${m.recipe_id}`} className="font-medium hover:text-accent">{m.title}</Link>
                      ) : (
                        <span className="italic text-muted">{m.title}</span>
                      )}
                      {m.servings && m.recipe_servings && m.servings !== m.recipe_servings ? (
                        <span className="text-muted"> ×{m.servings}</span>
                      ) : null}
                      {/* Phones have no hover, so touch screens always show the remove button. */}
                      <form
                        action={removeMeal}
                        className="absolute right-1 top-1 hidden group-focus-within:block group-hover:block [@media(hover:none)]:top-0 [@media(hover:none)]:right-0 [@media(hover:none)]:block"
                      >
                        <input type="hidden" name="id" value={m.id} />
                        <button
                          className="text-muted hover:text-accent [@media(hover:none)]:px-2 [@media(hover:none)]:py-1.5"
                          aria-label={`Remove ${m.title}`}
                        >
                          ✕
                        </button>
                      </form>
                    </div>
                  ))}
                  <AddMealButton recipes={recipes} date={d} slot={slot.value} label={slot.label} />
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
