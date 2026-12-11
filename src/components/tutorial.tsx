"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { markTutorialSeen } from "@/lib/actions";
import { isPublicPath } from "@/lib/auth";
import { TUTORIAL_SLIDES, type TutorialExample } from "@/lib/tutorial";
import { PencilIcon, TrashIcon } from "./icons";

interface Tutorial {
  open: () => void;
  autoOpen: () => void;
}

const TutorialContext = createContext<Tutorial>({ open: () => {}, autoOpen: () => {} });

// Lives in the root layout, so the help button and the Home page can both open the slideshow.
export function TutorialProvider({ children }: { children: ReactNode }) {
  const [slide, setSlide] = useState<number | null>(null);
  const open = useCallback(() => setSlide(0), []);

  // Opens by itself at most once per visit, even if Home renders again before "seen" is saved.
  const autoOpened = useRef(false);
  const autoOpen = useCallback(() => {
    if (autoOpened.current) return;
    autoOpened.current = true;
    open();
    markTutorialSeen().catch(() => {});
  }, [open]);

  return (
    <TutorialContext.Provider value={{ open, autoOpen }}>
      {children}
      {slide !== null && <Slideshow slide={slide} go={setSlide} close={() => setSlide(null)} />}
    </TutorialContext.Provider>
  );
}

// The grey question mark beside the profile button. Hidden on the login and sign-up pages.
export function HelpButton() {
  const { open } = useContext(TutorialContext);
  if (isPublicPath(usePathname())) return null;
  return (
    <button
      type="button"
      onClick={open}
      aria-label="Open the tutorial"
      title="Tutorial"
      className="grid h-7 w-7 place-items-center rounded-full bg-line text-sm font-semibold text-muted transition hover:bg-muted hover:text-bg"
    >
      ?
    </button>
  );
}

// Rendered by the Home page for an account that hasn't seen the tutorial yet.
export function TutorialAutoStart() {
  const { autoOpen } = useContext(TutorialContext);
  useEffect(autoOpen, [autoOpen]);
  return null;
}

// A modal dialog: the page behind it can't be clicked until it is closed.
function Slideshow({ slide, go, close }: { slide: number; go: (i: number) => void; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const s = TUTORIAL_SLIDES[slide];
  const last = slide === TUTORIAL_SLIDES.length - 1;

  // No close() on cleanup: its close event would fire after React's dev-mode remount and shut it again.
  // Unmounting removes the dialog, which ends the modal anyway.
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="tutorial-title"
      // Escape closes the dialog itself; this keeps the state in step.
      onClose={close}
      onClick={(e) => e.target === ref.current && close()}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-3xl border border-line bg-surface p-6 text-ink shadow-xl backdrop:bg-black/40"
    >
      <div className="flex items-center justify-between">
        <p className="eyebrow">
          Tutorial · {slide + 1} of {TUTORIAL_SLIDES.length}
        </p>
        <button type="button" onClick={close} className="text-muted hover:text-ink" aria-label="Close the tutorial">
          ✕
        </button>
      </div>
      <div aria-hidden className="mt-4 rounded-2xl bg-surface-2 p-4 text-xs">
        <Example kind={s.example} />
      </div>
      <h2 id="tutorial-title" className="mt-4 text-xl font-bold tracking-tight">{s.title}</h2>
      <p className="mt-1 text-sm text-muted">{s.body}</p>
      <div className="mt-5 flex items-center justify-between gap-2">
        <div className="flex gap-1" aria-hidden>
          {TUTORIAL_SLIDES.map((_, i) => (
            <span key={i} className={`h-1.5 w-1.5 rounded-full ${i === slide ? "bg-accent" : "bg-line"}`} />
          ))}
        </div>
        <div className="flex gap-2">
          {slide > 0 && (
            <button type="button" onClick={() => go(slide - 1)} className="btn btn-sm">
              Back
            </button>
          )}
          <button type="button" onClick={() => (last ? close() : go(slide + 1))} className="btn btn-primary btn-sm">
            {last ? "Finish" : "Next"}
          </button>
        </div>
      </div>
    </dialog>
  );
}

// Small made-up pictures of each feature, so every account sees the same thing.
function Example({ kind }: { kind: TutorialExample }) {
  switch (kind) {
    case "week":
      return (
        <div className="grid grid-cols-7 gap-1 text-center">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
            <div key={d} className={`rounded-md p-1 ${i === 2 ? "bg-accent-50 text-accent" : "bg-surface"}`}>
              <p className="font-semibold">{d}</p>
              <p className={`mt-1 h-1.5 rounded-full ${i === 0 || i === 2 || i === 4 ? "bg-accent" : "bg-line"}`} />
            </div>
          ))}
        </div>
      );
    case "add-meal":
      return (
        <div className="space-y-2">
          <div className="rounded-lg bg-surface p-2">
            <p className="font-semibold">Garlic noodles</p>
            <p className="mt-1 whitespace-pre-line text-muted">{"200 g noodles\n4 cloves garlic"}</p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <ExampleSlot label="Dinner" meal="Garlic noodles" />
            <span className="btn btn-primary btn-sm shrink-0">Create the shopping list →</span>
          </div>
        </div>
      );
    case "builder":
      return (
        <div className="space-y-2">
          <div className="flex gap-1">
            <span className="chip">This week</span>
            <span className="chip chip-active">Next week</span>
          </div>
          <ExampleAisle name="Produce" items={["Garlic · 4 cloves", "Tomatoes · 6"]} />
          <ExampleAisle name="Pantry" items={["Noodles · 200 g"]} />
          <span className="btn btn-primary btn-sm">Save as shopping list</span>
        </div>
      );
    case "saved-list":
      return (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold">Next week</span>
            <span className="btn btn-sm">Clear checked</span>
          </div>
          {[
            { name: "Tomatoes · 6", checked: true },
            { name: "Garlic · 4 cloves", checked: false },
          ].map((item) => (
            <div key={item.name} className="flex items-center gap-2 rounded-lg bg-surface px-2 py-1.5">
              <span className={`h-3.5 w-3.5 rounded border border-line ${item.checked ? "bg-good" : ""}`} />
              <span className={`flex-1 ${item.checked ? "text-muted line-through" : ""}`}>{item.name}</span>
              <span className="text-muted"><PencilIcon /></span>
              <span className="text-danger"><TrashIcon /></span>
            </div>
          ))}
        </div>
      );
    case "save-recipe":
      return (
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 rounded-lg bg-surface p-2">
            <p className="font-semibold">Save a recipe</p>
            <p className="mt-0.5 text-muted">From a link, copied text, or typed in.</p>
          </div>
          <span className="btn btn-primary btn-sm shrink-0">+ Add recipe</span>
        </div>
      );
    case "add-recipe":
      return (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-surface p-2">
            <p className="font-semibold text-accent">Import</p>
            <p className="mt-0.5 text-muted">Paste a link or copied text, then Fill in recipe.</p>
          </div>
          <div className="rounded-lg bg-surface p-2">
            <p className="font-semibold">Create</p>
            <p className="mt-0.5 text-muted">Type it into a blank form.</p>
          </div>
        </div>
      );
  }
}

function ExampleSlot({ label, meal }: { label: string; meal: string }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="truncate rounded-md border-l-2 border-accent bg-surface px-2 py-1 font-medium">{meal}</p>
    </div>
  );
}

function ExampleAisle({ name, items }: { name: string; items: string[] }) {
  return (
    <div>
      <p className="font-semibold text-muted">{name}</p>
      {items.map((i) => (
        <p key={i}>{i}</p>
      ))}
    </div>
  );
}
