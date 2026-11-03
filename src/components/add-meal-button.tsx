"use client";

import { useCallback, useRef, useState } from "react";
import type { RecipeOption } from "@/lib/data";
import { formatDay } from "@/lib/dates";
import { AddMealForm } from "./add-meal-form";
import { Genie } from "./genie";

export function AddMealButton({ recipes, date, slot, label }: { recipes: RecipeOption[]; date: string; slot: string; label: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  // The form only mounts while the dialog is open, so a week view doesn't render 28 pickers.
  const [open, setOpen] = useState(false);
  const close = useCallback(() => ref.current?.close(), []);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
        className="w-full rounded-xl border-2 border-dashed border-line py-1 text-xs font-bold text-muted opacity-70 transition hover:border-blush hover:bg-accent-soft hover:text-accent hover:opacity-100"
        aria-label={`Add ${label} on ${date}`}
      >
        +
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === ref.current && close()}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl border-2 border-line bg-surface p-5 text-ink backdrop:bg-[#69585f]/40 backdrop:backdrop-blur-sm"
      >
        {open && (
          <>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Genie mood="happy" prop="spoon" className="h-10 w-10" />
                <h2 className="font-display font-semibold">{label} · {formatDay(date, { weekday: "long", day: "numeric", month: "short" })}</h2>
              </div>
              <button type="button" onClick={close} className="text-muted hover:text-ink" aria-label="Close">✕</button>
            </div>
            <AddMealForm recipes={recipes} date={date} slot={slot} showDate={false} onDone={close} />
          </>
        )}
      </dialog>
    </>
  );
}
