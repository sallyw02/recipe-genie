"use client";

import { useEffect, useState } from "react";
import { createListFromPlan } from "@/lib/actions";
import { AISLES, type AggregatedItem } from "@/lib/ingredients";
import { isFolded, isStaple } from "@/lib/staples";

// One step in the preview's undo history.
type Step = { label: string; kind: "have" | "addBack"; name: string };

// The aggregated list for a date range, before it's saved. Pantry staples start folded
// at the bottom. "Have it" folds an item away and "Add back" brings one back, both for
// this list only.
export function PlanPreview({
  items,
  start,
  end,
  summary,
  alreadySaved = false,
}: {
  items: AggregatedItem[];
  start: string;
  end: string;
  summary: string;
  // A list for these dates exists, so saving again makes a second copy.
  alreadySaved?: boolean;
}) {
  const [have, setHave] = useState<Set<string>>(new Set());
  const [addedBack, setAddedBack] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<Step[]>([]);
  const last = history[history.length - 1];

  const without = (set: Set<string>, name: string) => {
    const next = new Set(set);
    next.delete(name);
    return next;
  };

  function undoLast() {
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    if (last.kind === "have") setHave((prev) => without(prev, last.name));
    else setAddedBack((prev) => without(prev, last.name));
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

  // The same rule as a saved list: "Have it" folds an item, and so does a staple you didn't add back.
  const foldsAway = (i: AggregatedItem) =>
    isFolded({ name: i.name, checked: false, have: have.has(i.name), keep: addedBack.has(i.name) });
  const foldedItems = items.filter(foldsAway);
  const toBuy = items.filter((i) => !foldsAway(i));
  const keptStaples = toBuy.filter((i) => isStaple(i.name));
  const folded = foldedItems.length;
  const grouped = AISLES.map((a) => ({ aisle: a, items: toBuy.filter((i) => i.aisle === a) })).filter((g) => g.items.length);

  const haveIt = (name: string) => {
    setHave(new Set(have).add(name));
    setHistory((h) => [...h, { kind: "have", name, label: `Marked ${name} as “have it”` }]);
  };
  const addBack = (name: string) => {
    if (have.has(name)) {
      // Same as undoing that "Have it".
      setHave(without(have, name));
      setHistory((h) => h.filter((s) => !(s.kind === "have" && s.name === name)));
    } else {
      setAddedBack(new Set(addedBack).add(name));
      setHistory((h) => [...h, { kind: "addBack", name, label: `Added ${name} back to this list` }]);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {summary} · {toBuy.length} items to buy
          {folded > 0 && ` · ${folded} you probably have`}
        </p>
        <form action={createListFromPlan}>
          <input type="hidden" name="start" value={start} />
          <input type="hidden" name="end" value={end} />
          {foldedItems
            .filter((i) => have.has(i.name))
            .map((i) => (
              <input key={i.key} type="hidden" name="have" value={i.name} />
            ))}
          {keptStaples.map((i) => (
            <input key={i.key} type="hidden" name="keep" value={i.name} />
          ))}
          <button className={alreadySaved ? "btn" : "btn btn-primary"}>{alreadySaved ? "Save another copy" : "Save as shopping list"}</button>
        </form>
      </div>

      <p className="text-xs text-muted">
        Already have something? “Have it” leaves it off this list only.
      </p>

      <div className="columns-1 gap-4 md:columns-2 lg:columns-3">
        {grouped.map(({ aisle, items: group }) => (
          <div key={aisle} className="mb-4 break-inside-avoid">
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{aisle}</h3>
            <ul className="text-sm">
              {group.map((i) => (
                <li key={i.key} className="border-b border-line py-1.5">
                  <div className="flex justify-between gap-3">
                    <span className="min-w-0">
                      {i.name}
                      <span className="block text-xs text-muted">{i.sources.join(", ")}</span>
                    </span>
                    <span className="shrink-0 font-medium text-accent">{i.display}</span>
                  </div>
                  <div className="mt-1 flex gap-1.5">
                    <button
                      type="button"
                      className="rounded-full border border-line px-2 py-0.5 text-[11px] font-medium hover:bg-surface-2"
                      onClick={() => haveIt(i.name)}
                    >
                      Have it
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {folded > 0 && (
        <details className="rounded-lg border border-line p-3 text-sm">
          <summary className="cursor-pointer">
            <span className="font-medium">Probably have already ({folded})</span>
            <span className="text-muted">: {foldedItems.map((i) => i.name).join(", ")}</span>
          </summary>
          <p className="mt-2 text-xs text-muted">
            Pantry staples most kitchens have, and things you marked “Have it”. “Add back” puts one back on this list.
          </p>
          <ul className="mt-2 divide-y divide-line">
            {foldedItems.map((i) => (
              <li key={i.key} className="flex items-center justify-between gap-3 py-1.5">
                <span className="min-w-0">
                  {i.name} <span className="text-xs text-muted">{have.has(i.name) ? "(have it this time)" : i.display}</span>
                  <span className="block text-xs text-muted">{i.sources.join(", ")}</span>
                </span>
                <button type="button" className="btn btn-sm shrink-0" onClick={() => addBack(i.name)}>
                  Add back
                </button>
              </li>
            ))}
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
