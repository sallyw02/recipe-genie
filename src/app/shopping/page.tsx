import Link from "next/link";
import { Suspense } from "react";
import { DeleteListButton } from "@/components/delete-list-button";
import { PlanPreview } from "@/components/plan-preview";
import { getListCovering, getPlannedShopping, getToday, listShoppingLists } from "@/lib/data";
import { addDays, formatRange, isISODate, nextWeekStart, startOfWeek } from "@/lib/dates";

export default function ShoppingPage({ searchParams }: PageProps<"/shopping">) {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="page-title">Shopping</h1>
        <p className="text-sm text-muted">Pick the days you&apos;re shopping for and everything you planned is added up.</p>
      </div>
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

  const [{ items: all, meals }, lists, saved] = await Promise.all([
    getPlannedShopping(start, end),
    listShoppingLists(),
    getListCovering(start, end),
  ]);
  const thisWeek = startOfWeek(today);
  const presets = [
    { label: "This week", start: thisWeek, end: addDays(thisWeek, 6) },
    { label: "Next week", start: next, end: addDays(next, 6) },
    { label: "Next 2 weeks", start: next, end: addDays(next, 13) },
  ];

  return (
    <>
      <section data-tour="saved-lists" className="space-y-3">
        <h2 className="text-lg font-semibold">Saved lists</h2>
        {lists.length === 0 ? (
          <p className="text-sm text-muted">No saved lists yet. Build one from your meal plan below, or add a recipe&apos;s ingredients from its page.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lists.map((l) => (
              <li key={l.id} className="card relative flex items-start gap-2 p-4 hover:shadow-md">
                <Link href={`/shopping/${l.id}`} className="block min-w-0 flex-1">
                  <p className="truncate font-medium">{l.name}</p>
                  <p className="text-xs text-muted">
                    {l.checked_count} of {l.item_count} items checked
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full bg-good" style={{ width: `${l.item_count ? (l.checked_count / l.item_count) * 100 : 0}%` }} />
                  </div>
                </Link>
                <DeleteListButton listId={l.id} name={l.name} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section data-tour="list-builder" className="card space-y-4 p-4">
        <h2 className="text-lg font-semibold">Build a list from your meal plan</h2>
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

        <div className="space-y-3 border-t border-line pt-4">
          <h3 className="font-semibold">{formatRange(start, end)}</h3>
          {saved && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-accent-50 p-4 text-sm">
              <p>
                You already saved <span className="font-semibold">{saved.name}</span> for these days.
              </p>
              <Link href={`/shopping/${saved.id}`} className="btn btn-primary">Open it</Link>
            </div>
          )}
          {all.length === 0 ? (
            <div className="space-y-4 py-6 text-center">
              <p className="text-sm text-muted">Nothing planned with recipes for these days. Plan some meals first, then come back for the list.</p>
              <Link href={`/plan?week=${start}`} className="btn btn-primary">Open the planner</Link>
            </div>
          ) : (
            <PlanPreview
              key={`${start}-${end}`}
              items={all}
              start={start}
              end={end}
              alreadySaved={saved !== null}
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
