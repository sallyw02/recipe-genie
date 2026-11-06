import { Suspense } from "react";
import { addStaples, logOut, removeStaple, removeStapleCover, setStapleLow } from "@/lib/actions";
import { getAccountEmail, getStaples } from "@/lib/data";
import { AISLES, classifyAisle } from "@/lib/ingredients";
import { SUGGESTED_STAPLES } from "@/lib/staples";

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Profile</h1>
        <p className="text-sm text-muted">
          Staples are things you always keep at home. They fold into a “Probably have already” section at the bottom of
          shopping lists instead of cluttering them.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Staples />
      </Suspense>
      <Suspense>
        <Account />
      </Suspense>
    </div>
  );
}

async function Account() {
  const email = await getAccountEmail();
  return (
    <section className="card flex items-center justify-between gap-3 p-4">
      <p className="min-w-0 truncate text-sm text-muted">Logged in as <span className="font-medium text-ink">{email}</span></p>
      <form action={logOut}>
        <button className="btn shrink-0">Log out</button>
      </form>
    </section>
  );
}

async function Staples() {
  const staples = await getStaples();
  const have = new Set(staples.map((s) => s.name));
  const suggestions = SUGGESTED_STAPLES.filter((s) => !have.has(s));
  const low = staples.filter((s) => s.low);
  const groups = AISLES.map((a) => ({ aisle: a, items: staples.filter((s) => classifyAisle(s.name) === a) })).filter(
    (g) => g.items.length,
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="space-y-4">
        <form action={addStaples} className="card space-y-2 p-4">
          <label className="label" htmlFor="names">Add staples</label>
          <div className="flex gap-2">
            <input id="names" name="names" required className="input" placeholder="e.g. light soy sauce, dark soy sauce, olive oil" />
            <button className="btn btn-primary shrink-0">Add</button>
          </div>
          <p className="text-xs text-muted">
            Separate several with commas. A specific staple covers a general ingredient: with “light soy sauce” here,
            recipes that just say “soy sauce” are covered, but “dark soy sauce” still goes on the list until you add it.
            When something is a close match, like “sea salt” for your “salt”, the shopping page asks once and
            remembers your answer under “also covers”.
          </p>
        </form>

        {low.length > 0 && (
          <p className="rounded-lg bg-accent-soft p-3 text-sm text-accent">
            Running low: {low.map((s) => s.name).join(", ")}. These go on your next shopping list and switch back to
            stocked when you tick them off.
          </p>
        )}

        {staples.length === 0 ? (
          <div className="card p-8 text-center text-sm text-muted">
            No staples yet. Add your own, or tap suggestions on the right.
          </div>
        ) : (
          <div className="columns-1 gap-4 md:columns-2">
            {groups.map(({ aisle, items }) => (
              <section key={aisle} className="card mb-4 break-inside-avoid p-3">
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{aisle}</h2>
                <ul className="divide-y divide-line">
                  {items.map((s) => (
                    <li key={s.id} className="flex items-start gap-2 py-1.5 text-sm">
                      <div className="min-w-0 flex-1">
                        <span className="font-medium">{s.name}</span>
                        {s.covers.length > 0 && (
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-muted">
                            <span>also covers</span>
                            {s.covers.map((c) => (
                              <form key={c} action={removeStapleCover} className="inline-flex">
                                <input type="hidden" name="staple_id" value={s.id} />
                                <input type="hidden" name="cover" value={c} />
                                <button
                                  className="rounded-full bg-surface-2 px-1.5 py-0.5 hover:text-danger"
                                  title={`Stop treating ${c} as covered by ${s.name}`}
                                >
                                  {c} ×
                                </button>
                              </form>
                            ))}
                          </div>
                        )}
                      </div>
                      <form action={setStapleLow}>
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="low" value={String(!s.low)} />
                        <button
                          className={`rounded-full px-2 py-0.5 text-xs ${s.low ? "bg-accent-soft font-medium text-accent" : "bg-good-soft text-good"}`}
                          title={s.low ? "Mark as stocked" : "Mark as running low"}
                        >
                          {s.low ? "Running low" : "Stocked"}
                        </button>
                      </form>
                      <form action={removeStaple}>
                        <input type="hidden" name="id" value={s.id} />
                        <button className="px-1 text-xs text-muted hover:text-danger" aria-label={`Remove ${s.name}`}>
                          ✕
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </section>

      {suggestions.length > 0 && (
        <aside className="card h-fit space-y-3 p-4">
          <h2 className="font-semibold">Suggestions</h2>
          <p className="text-xs text-muted">Tap to add.</p>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <form key={s} action={addStaples}>
                <input type="hidden" name="names" value={s} />
                <button className="chip">+ {s}</button>
              </form>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}
