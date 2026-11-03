import Link from "next/link";
import { Suspense } from "react";
import { DeleteListButton } from "@/components/delete-list-button";
import { Genie } from "@/components/genie";
import { PageHeader } from "@/components/page-header";
import { PlanPreview } from "@/components/plan-preview";
import { getPlannedShopping, getToday, listShoppingLists } from "@/lib/data";
import { addDays, formatRange, isISODate, nextWeekStart, startOfWeek } from "@/lib/dates";

export default function ShoppingPage({ searchParams }: PageProps<"/shopping">) {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Shopping"
        subtitle="Pick the days you're shopping for and I'll add up everything you planned."
        prop="list"
        tone="blush"
      />
      <Suspense fallback={<p className="text-sm text-muted">Adding up ingredients…</p>}>
        <Shopping searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Shopping({ searchParams }: Pick<PageProps<"/shopping">, "searchParams">) {
  const sp = await searchParams;
  const today = await getToday();
  const next = nextWeekStart(today);
  const start = typeof sp.start === "string" && isISODate(sp.start) ? sp.start : next;
  const endParam = typeof sp.end === "string" && isISODate(sp.end) ? sp.end : addDays(start, 6);
  const end = endParam < start ? start : endParam;

  const [{ items: all, meals, staples }, lists] = await Promise.all([getPlannedShopping(start, end), listShoppingLists()]);
  const thisWeek = startOfWeek(today);
  const presets = [
    { label: "This week", start: thisWeek, end: addDays(thisWeek, 6) },
    { label: "Next week", start: next, end: addDays(next, 6) },
    { label: "Next 2 weeks", start: next, end: addDays(next, 13) },
  ];

  return (
    <>
      <section className="space-y-3">
        <h2 className="section-title">Saved lists</h2>
        {lists.length === 0 ? (
          <div className="card flex items-center gap-3 p-4">
            <Genie mood="sleepy" className="h-12 w-12" />
            <p className="text-sm text-muted">No saved lists yet. Build one from your meal plan below, or add a recipe&apos;s ingredients from its page.</p>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lists.map((l) => (
              <li key={l.id} className="card relative flex items-start gap-2 p-4 transition hover:-translate-y-0.5 hover:border-blush">
                <Link href={`/shopping/${l.id}`} className="block min-w-0 flex-1">
                  <p className="truncate font-display font-semibold">{l.name}</p>
                  <p className="text-xs text-muted">
                    {l.checked_count} of {l.item_count} items checked
                  </p>
                  <div className="mt-2.5 h-2.5 overflow-hidden rounded-full border-2 border-line bg-surface-2">
                    <div className="h-full rounded-full bg-mint-deep" style={{ width: `${l.item_count ? (l.checked_count / l.item_count) * 100 : 0}%` }} />
                  </div>
                </Link>
                <DeleteListButton listId={l.id} name={l.name} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="section-title">Build a list from your meal plan</h2>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <Link
                key={p.label}
                href={`/shopping?start=${p.start}&end=${p.end}`}
                className={`chip ${p.start === start && p.end === end ? "chip-active" : ""}`}
              >
                {p.label}
              </Link>
            ))}
          </div>
          <form className="flex flex-wrap items-end gap-2" action="/shopping">
            <label className="text-xs text-muted">
              From
              <input type="date" name="start" defaultValue={start} className="input mt-1" />
            </label>
            <label className="text-xs text-muted">
              To
              <input type="date" name="end" defaultValue={end} className="input mt-1" />
            </label>
            <button className="btn">Update</button>
          </form>
        </div>

        <div className="space-y-3 border-t-2 border-dashed border-line pt-4">
          <h3 className="font-display font-semibold">{formatRange(start, end)}</h3>
          {all.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted">
              <Genie mood="sleepy" prop="calendar" className="h-20 w-20" float />
              <p>
                Nothing planned with recipes for these days.{" "}
                <Link href={`/plan?week=${start}`} className="font-bold text-accent underline">Open the planner</Link>
              </p>
            </div>
          ) : (
            <PlanPreview
              key={`${start}-${end}`}
              items={all}
              staples={staples}
              start={start}
              end={end}
              summary={[
                `${meals.total} planned meals`,
                meals.total > meals.with_recipe ? `${meals.total - meals.with_recipe} free-text meals have no ingredients` : "",
              ].filter(Boolean).join(" · ")}
            />
          )}
        </div>
      </section>

    </>
  );
}
