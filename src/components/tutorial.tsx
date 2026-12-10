"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { markTutorialSeen } from "@/lib/actions";
import { isPublicPath } from "@/lib/auth";
import { TUTORIAL_STEPS, type TutorialExample } from "@/lib/tutorial";
import { PencilIcon, TrashIcon } from "./icons";

interface Tour {
  start: () => void;
  autoStart: () => void;
}

const TourContext = createContext<Tour>({ start: () => {}, autoStart: () => {} });

// Lives in the root layout, so the card stays open while the tour moves between pages.
export function TutorialProvider({ children }: { children: ReactNode }) {
  const [step, setStep] = useState<number | null>(null);
  const router = useRouter();

  // Reads the address only on click: usePathname here would make every page wait on the request.
  const go = useCallback(
    (i: number) => {
      setStep(i);
      if (TUTORIAL_STEPS[i].path !== window.location.pathname) router.push(TUTORIAL_STEPS[i].path);
    },
    [router],
  );
  const start = useCallback(() => go(0), [go]);

  // Opens the tour by itself at most once per visit, so coming back to Home mid-tour can't restart it.
  const autoStarted = useRef(false);
  const autoStart = useCallback(() => {
    if (autoStarted.current) return;
    autoStarted.current = true;
    start();
    markTutorialSeen().catch(() => {});
  }, [start]);

  return (
    <TourContext.Provider value={{ start, autoStart }}>
      {children}
      {step !== null && <TourCard step={step} go={go} close={() => setStep(null)} />}
    </TourContext.Provider>
  );
}

// The grey question mark beside the profile button. Hidden on the login and sign-up pages.
export function HelpButton() {
  const { start } = useContext(TourContext);
  if (isPublicPath(usePathname())) return null;
  return (
    <button
      type="button"
      onClick={start}
      aria-label="Open the tutorial"
      title="Tutorial"
      className="grid h-7 w-7 place-items-center rounded-full bg-line text-sm font-semibold text-muted transition hover:bg-muted hover:text-bg"
    >
      ?
    </button>
  );
}

// Rendered by the Home page for an account that hasn't seen the tour yet.
export function TutorialAutoStart() {
  const { autoStart } = useContext(TourContext);
  useEffect(autoStart, [autoStart]);
  return null;
}

function TourCard({ step, go, close }: { step: number; go: (i: number) => void; close: () => void }) {
  const s = TUTORIAL_STEPS[step];
  const last = step === TUTORIAL_STEPS.length - 1;
  const pathname = usePathname();
  const heading = useRef<HTMLHeadingElement>(null);

  // Moves focus to each new step, so keyboard and screen reader users hear it.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [step]);

  // Outlines the step's element once its page has loaded it.
  useEffect(() => {
    if (pathname !== s.path) return;
    let el: Element | null = null;
    let tries = 0;
    const timer = setInterval(() => {
      el = document.querySelector(`[data-tour="${s.target}"]`);
      if (el || ++tries > 30) clearInterval(timer);
      if (el) {
        el.setAttribute("data-tour-active", "");
        // A section taller than half the screen is shown from its top, where its heading is.
        const tall = el.getBoundingClientRect().height > window.innerHeight / 2;
        el.scrollIntoView({ block: tall ? "start" : "center", behavior: "smooth" });
      }
    }, 100);
    return () => {
      clearInterval(timer);
      el?.removeAttribute("data-tour-active");
    };
  }, [pathname, s.path, s.target]);

  useEffect(() => {
    // Escape in an open box, such as the add meal box, closes only that box.
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("dialog[open]") && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  return (
    <div
      role="dialog"
      aria-labelledby="tour-title"
      className="fixed inset-x-4 bottom-4 z-30 rounded-3xl border border-line bg-surface p-5 shadow-xl sm:left-auto sm:w-[24rem]"
    >
      <div className="flex items-center justify-between">
        <p className="eyebrow">
          Tutorial · {step + 1} of {TUTORIAL_STEPS.length}
        </p>
        <button type="button" onClick={close} className="text-muted hover:text-ink" aria-label="Close the tutorial">
          ✕
        </button>
      </div>
      <h2 id="tour-title" ref={heading} tabIndex={-1} className="mt-2 outline-none text-lg font-bold tracking-tight">{s.title}</h2>
      <p className="mt-1 text-sm text-muted">{s.body}</p>
      {s.example && (
        <div aria-hidden className="mt-3 rounded-2xl bg-surface-2 p-3 text-xs">
          <Example kind={s.example} />
        </div>
      )}
      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="flex gap-1" aria-hidden>
          {TUTORIAL_STEPS.map((_, i) => (
            <span key={i} className={`h-1.5 w-1.5 rounded-full ${i === step ? "bg-accent" : "bg-line"}`} />
          ))}
        </div>
        <div className="flex gap-2">
          {step > 0 && (
            <button type="button" onClick={() => go(step - 1)} className="btn btn-sm">
              Back
            </button>
          )}
          <button type="button" onClick={() => (last ? close() : go(step + 1))} className="btn btn-primary btn-sm">
            {last ? "Finish" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}

// Small made-up pictures of each feature, so the tour works for an empty account.
function Example({ kind }: { kind: TutorialExample }) {
  if (kind === "planner") {
    return (
      <div className="space-y-1.5">
        <p className="font-semibold">Mon</p>
        <ExampleSlot label="Lunch" meal="Tomato soup" />
        <ExampleSlot label="Dinner" meal="Garlic noodles" />
        <ExampleSlot label="Snack / Baking" />
      </div>
    );
  }
  if (kind === "builder") {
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
  }
  if (kind === "saved-list") {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold">Next week</span>
          <span className="btn btn-sm">Clear checked</span>
        </div>
        {[
          { name: "Tomatoes · 6", checked: true },
          { name: "Garlic · 4 cloves", checked: false },
        ].map((i) => (
          <div key={i.name} className="flex items-center gap-2 rounded-lg bg-surface px-2 py-1.5">
            <span className={`h-3.5 w-3.5 rounded border border-line ${i.checked ? "bg-good" : ""}`} />
            <span className={`flex-1 ${i.checked ? "text-muted line-through" : ""}`}>{i.name}</span>
            <span className="text-muted"><PencilIcon /></span>
            <span className="text-danger"><TrashIcon /></span>
          </div>
        ))}
      </div>
    );
  }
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

function ExampleSlot({ label, meal }: { label: string; meal?: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      {meal ? (
        <p className="rounded-md border-l-2 border-accent bg-surface px-2 py-1 font-medium">{meal}</p>
      ) : (
        <p className="rounded-md border border-dashed border-line py-0.5 text-center text-muted">+</p>
      )}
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
