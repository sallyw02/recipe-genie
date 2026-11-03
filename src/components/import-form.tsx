"use client";

import { useActionState } from "react";
import { importRecipeFromUrl, type FormState } from "@/lib/actions";

export function ImportForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(importRecipeFromUrl, {});
  return (
    <form action={action} className="card space-y-3 p-4">
      <div>
        <h2 className="font-semibold">Import from a recipe website</h2>
        <p className="text-xs text-muted">
          Works with most food blogs and recipe sites, for free. Instagram and RedNote usually block this, so paste
          their caption into the quick-fill box below instead.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input name="url" type="url" required placeholder="https://www.example.com/best-banana-bread" className="input" />
        <button className="btn btn-primary shrink-0" disabled={pending}>
          {pending ? "Importing…" : "Import"}
        </button>
      </div>
      {state.error && <p className="text-sm text-accent">{state.error}</p>}
    </form>
  );
}
