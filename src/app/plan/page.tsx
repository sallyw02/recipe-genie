import Link from "next/link";
import { Suspense } from "react";
import { AddMealButton } from "@/components/add-meal-button";
import { copyWeek, removeMeal } from "@/lib/actions";
import { PageHeader } from "@/components/page-header";
import { MEAL_SLOTS, type MealSlot } from "@/lib/constants";
import { getPlan, getToday, listRecipeOptions } from "@/lib/data";
import { addDays, formatDay, formatRange, isISODate, startOfWeek, weekDays } from "@/lib/dates";

const SLOT_STYLES: Record<MealSlot, { chip: string; dot: string }> = {
  breakfast: { chip: "border-peach bg-peach-soft", dot: "border-taupe/40 bg-peach" },
  lunch: { chip: "border-mint bg-mint-soft", dot: "border-taupe/40 bg-mint" },
  dinner: { chip: "border-blush/60 bg-accent-soft", dot: "border-taupe/40 bg-blush" },
  snack: { chip: "border-sand bg-sand-soft", dot: "border-taupe/40 bg-sand" },
};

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
      <PageHeader
        title="Meal planner"
        subtitle={formatRange(start, end)}
        prop="calendar"
        tone="sand"
        actions={
          <>
            <Link href={`/plan?week=${addDays(start, -7)}`} className="btn" aria-label="Previous week">←</Link>
            {start !== thisWeek && <Link href="/plan" className="btn">This week</Link>}
            <Link href={`/plan?week=${addDays(start, 7)}`} className="btn" aria-label="Next week">→</Link>
            <form action={copyWeek}>
              <input type="hidden" name="from" value={addDays(start, -7)} />
              <input type="hidden" name="to" value={start} />
              <button className="btn" title="Copy every meal from the previous week into this one">Copy last week</button>
            </form>
            <Link href={`/shopping?start=${start}&end=${end}`} className="btn btn-primary">
              Shopping list for this week
            </Link>
          </>
        }
      />

      {recipes.length === 0 && (
        <p className="note">
          Add a few <Link href="/recipes/new" className="underline">recipes</Link> first, or type free-text meals like “Eat out”.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-muted" aria-hidden>
        {MEAL_SLOTS.map((slot) => (
          <span key={slot.value} className="inline-flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded-full border-2 ${SLOT_STYLES[slot.value].dot}`} />
            {slot.label}
          </span>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-7">
        {days.map((d) => (
          <section
            key={d}
            className={`card flex flex-col gap-3 p-2.5 ${d === today ? "border-blush bg-accent-soft/60" : ""}`}
          >
            <h2 className="flex items-center justify-between gap-1 border-b-2 border-dashed border-line pb-2">
              <span className="font-display text-base font-semibold">{formatDay(d, { weekday: "short" })}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                  d === today ? "bg-blush text-[#3e2a30]" : "bg-surface-2 text-muted"
                }`}
              >
                {d === today ? "Today" : formatDay(d, { day: "numeric", month: "short" })}
              </span>
            </h2>
            {MEAL_SLOTS.map((slot) => {
              const here = meals.filter((m) => m.date === d && m.slot === slot.value);
              return (
                <div key={slot.value} className="space-y-1">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">{slot.label}</p>
                  {here.map((m) => (
                    <div key={m.id} className={`group relative rounded-xl border-2 px-2 py-1.5 pr-5 text-xs ${SLOT_STYLES[m.slot as MealSlot]?.chip ?? "border-line bg-surface-2"}`}>
                      {m.recipe_id ? (
                        <Link href={`/recipes/${m.recipe_id}`} className="font-bold hover:text-accent">{m.title}</Link>
                      ) : (
                        <span className="italic text-muted">{m.title}</span>
                      )}
                      {m.servings && m.recipe_servings && m.servings !== m.recipe_servings ? (
                        <span className="text-muted"> ×{m.servings}</span>
                      ) : null}
                      <form action={removeMeal} className="absolute right-1 top-1 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100">
                        <input type="hidden" name="id" value={m.id} />
                        <button className="text-muted hover:text-accent" aria-label={`Remove ${m.title}`}>✕</button>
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
