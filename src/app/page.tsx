import Link from "next/link";
import { Suspense } from "react";
import { MEAL_SLOTS } from "@/lib/constants";
import { getDashboard, getToday } from "@/lib/data";
import { addDays, daysBetween, formatDay, nextWeekStart } from "@/lib/dates";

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
  const { counts, upcoming } = await getDashboard(today, end);
  const next = nextWeekStart(today);
  const slotOrder = MEAL_SLOTS.map((s) => s.value as string);

  return (
    <div className="space-y-8">
      <section className="grid gap-4 md:grid-cols-3">
        <QuickLink href="/recipes/new" title="Save a recipe" body="Import from a website, paste a caption, or type it in." />
        <QuickLink href="/plan" title="Plan the week" body="Drop recipes onto days in the calendar." />
        <QuickLink
          href={`/shopping?start=${next}&end=${addDays(next, 6)}`}
          title="Shop for next week"
          body="Everything you planned for next week, added up by aisle."
          primary
        />
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Next 7 days</h2>
          <p className="text-xs text-muted">
            {counts.recipes} recipes saved · {counts.lists} shopping lists
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {daysBetween(today, end).map((d) => {
            const meals = upcoming
              .filter((m) => m.date === d)
              .sort((a, b) => slotOrder.indexOf(a.slot) - slotOrder.indexOf(b.slot));
            return (
              <div key={d} className={`card p-3 ${d === today ? "ring-2 ring-accent" : ""}`}>
                <p className="text-xs font-semibold text-muted">{d === today ? "Today" : formatDay(d)}</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {meals.length === 0 && <li className="text-xs text-muted">Nothing planned</li>}
                  {meals.map((m) => (
                    <li key={m.id} className="truncate">
                      {m.recipe_id ? (
                        <Link href={`/recipes/${m.recipe_id}`} className="hover:text-accent">{m.title}</Link>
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

function QuickLink({ href, title, body, primary }: { href: string; title: string; body: string; primary?: boolean }) {
  return (
    <Link
      href={href}
      className={`rounded-xl border p-5 transition hover:shadow-md ${primary ? "border-transparent bg-accent text-accent-ink" : "border-line bg-surface"}`}
    >
      <p className="font-semibold">{title} →</p>
      <p className={`mt-1 text-sm ${primary ? "opacity-90" : "text-muted"}`}>{body}</p>
    </Link>
  );
}
