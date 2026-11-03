"use client";

import { startTransition, useEffect, useState } from "react";
import {
  alwaysHaveFromPreview,
  coverFromPreview,
  createListFromPlan,
  undoPreviewChange,
  type PreviewChange,
} from "@/lib/actions";
import { AISLES, type AggregatedItem } from "@/lib/ingredients";
import { matchStaple, nearStaple, stockedIndex, type Staple } from "@/lib/staples";

// One step in the preview's undo history.
type Step = { label: string } & ({ kind: "have"; name: string } | { kind: "saved"; change: PreviewChange });

// The aggregated list for a date range, before it's saved. "Have it" leaves an item off
// this one list; "Always have" makes it a staple so it's left off every list.
export function PlanPreview({
  items,
  staples,
  start,
  end,
  summary,
}: {
  items: AggregatedItem[];
  staples: Staple[];
  start: string;
  end: string;
  summary: string;
}) {
  const [have, setHave] = useState<Set<string>>(new Set());
  const [asking, setAsking] = useState<string | null>(null);
  const [history, setHistory] = useState<Step[]>([]);
  const index = stockedIndex(staples);
  const last = history[history.length - 1];

  const record = (step: Step) => setHistory((h) => [...h, step]);

  function undoLast() {
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    if (last.kind === "have") {
      setHave((prev) => {
        const next = new Set(prev);
        next.delete(last.name);
        return next;
      });
    } else {
      startTransition(() => undoPreviewChange(last.change));
    }
  }

  // Cmd+Z / Ctrl+Z undoes the latest change, unless you're typing in a field.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select");
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "z" && !typing && last) {
        e.preventDefault();
        undoLast();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function saveChange(label: string, call: () => Promise<PreviewChange | null>) {
    startTransition(async () => {
      const change = await call();
      if (change) record({ kind: "saved", change, label });
    });
  }

  const covered = items.filter((i) => matchStaple(i.name, index));
  const skipped = items.filter((i) => have.has(i.name) && !matchStaple(i.name, index));
  const toBuy = items.filter((i) => !have.has(i.name) && !matchStaple(i.name, index));
  const grouped = AISLES.map((a) => ({ aisle: a, items: toBuy.filter((i) => i.aisle === a) })).filter((g) => g.items.length);

  const haveIt = (name: string, label = `Marked ${name} as “have it”`) => {
    setHave(new Set(have).add(name));
    record({ kind: "have", name, label });
  };
  const undo = (name: string) => {
    const next = new Set(have);
    next.delete(name);
    setHave(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {summary} · {toBuy.length} items to buy
          {covered.length + skipped.length > 0 && ` · ${covered.length + skipped.length} you already have`}
        </p>
        <form action={createListFromPlan}>
          <input type="hidden" name="start" value={start} />
          <input type="hidden" name="end" value={end} />
          {skipped.map((i) => (
            <input key={i.key} type="hidden" name="have" value={i.name} />
          ))}
          <button className="btn btn-primary">Save as shopping list</button>
        </form>
      </div>

      <p className="text-xs text-muted">
        Already have something? “Have it” leaves it off this list only. “Always have” adds it to your Profile staples.
      </p>

      <div className="columns-1 gap-4 md:columns-2 lg:columns-3">
        {grouped.map(({ aisle, items: group }) => (
          <div key={aisle} className="mb-4 break-inside-avoid">
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{aisle}</h3>
            <ul className="text-sm">
              {group.map((i) => {
                const near = nearStaple(i.name, index);
                return (
                  <li key={i.key} className="border-b border-line py-1.5">
                    <div className="flex justify-between gap-3">
                      <span className="min-w-0">
                        {i.name}
                        <span className="block text-xs text-muted">{i.sources.join(", ")}</span>
                      </span>
                      <span className="shrink-0 font-medium text-accent">{i.display}</span>
                    </div>
                    {asking === i.name && near ? (
                      <div className="mt-1.5 rounded-lg bg-surface-2 p-2 text-xs">
                        <p className="mb-1.5">
                          Does your <b>{near}</b> cover <b>{i.name}</b>?
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => {
                              saveChange(`Your ${near} now covers ${i.name}`, () => coverFromPreview(near, i.name));
                              setAsking(null);
                            }}
                          >
                            Always
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              haveIt(i.name);
                              setAsking(null);
                            }}
                          >
                            Just this time
                          </button>
                          <button type="button" className="btn btn-sm" onClick={() => setAsking(null)}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-1 flex gap-1.5">
                        <button
                          type="button"
                          className="rounded-full border border-line px-2 py-0.5 text-[11px] font-medium hover:bg-surface-2"
                          onClick={() => (near ? setAsking(i.name) : haveIt(i.name))}
                        >
                          Have it
                        </button>
                        <button
                          type="button"
                          className="rounded-full px-2 py-0.5 text-[11px] text-muted hover:bg-surface-2 hover:text-ink"
                          onClick={() => saveChange(`Added ${i.name} to staples`, () => alwaysHaveFromPreview(i.name))}
                        >
                          Always have
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {covered.length + skipped.length > 0 && (
        <details className="rounded-lg border border-line p-3 text-sm">
          <summary className="cursor-pointer">
            <span className="font-medium">Already have ({covered.length + skipped.length})</span>
            <span className="text-muted">: {[...skipped, ...covered].map((i) => i.name).join(", ")}</span>
          </summary>
          <p className="mt-2 text-xs text-muted">These go in the folded section of the saved list, where “Need it” brings one back.</p>
          <ul className="mt-2 divide-y divide-line">
            {skipped.map((i) => (
              <li key={i.key} className="flex items-center justify-between gap-3 py-1.5">
                <span>
                  {i.name} <span className="text-xs text-muted">(this list only)</span>
                </span>
                <button type="button" className="btn btn-sm" onClick={() => undo(i.name)}>
                  Undo
                </button>
              </li>
            ))}
            {covered.map((i) => {
              const staple = matchStaple(i.name, index);
              return (
                <li key={i.key} className="py-1.5">
                  {i.name} <span className="text-xs text-muted">(staple{staple !== i.name ? `: ${staple}` : ""})</span>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {last && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-md items-center gap-3 rounded-xl bg-ink px-4 py-3 text-sm text-bg shadow-lg"
        >
          <span className="min-w-0 flex-1 truncate">{last.label}</span>
          <button type="button" onClick={undoLast} className="shrink-0 font-semibold text-accent-soft underline">
            Undo
          </button>
          <button
            type="button"
            onClick={() => setHistory([])}
            className="shrink-0 opacity-70 hover:opacity-100"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
