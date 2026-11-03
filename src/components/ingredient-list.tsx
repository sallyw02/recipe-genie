"use client";

import { useState } from "react";
import { formatQuantity } from "@/lib/ingredients";

interface Item {
  id: number;
  raw: string;
  quantity: number | null;
  unit: string | null;
  name: string;
  note: string | null;
}

export function IngredientList({ items, servings }: { items: Item[]; servings: number | null }) {
  const [target, setTarget] = useState(servings ?? 0);
  const factor = servings && target ? target / servings : 1;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Ingredients</h2>
        {servings ? (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted">Serves</span>
            <button type="button" className="btn btn-sm" onClick={() => setTarget(Math.max(1, target - 1))} aria-label="Fewer servings">−</button>
            <span className="w-6 text-center font-semibold">{target}</span>
            <button type="button" className="btn btn-sm" onClick={() => setTarget(target + 1)} aria-label="More servings">+</button>
          </div>
        ) : null}
      </div>
      <ul className="space-y-1.5 text-sm">
        {items.map((i) =>
          i.raw.startsWith("##") ? (
            <li key={i.id} className="pt-2 text-xs font-semibold uppercase tracking-wide text-muted">{i.raw.replace(/^#+\s*/, "")}</li>
          ) : (
            <li key={i.id} className="flex gap-3">
              <span className="w-20 shrink-0 text-right font-medium text-accent">
                {formatQuantity(i.quantity === null ? null : i.quantity * factor, i.unit)}
              </span>
              <span>
                {i.name}
                {i.note && <span className="text-muted">, {i.note}</span>}
              </span>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
