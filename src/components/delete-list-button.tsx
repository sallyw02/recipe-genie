"use client";

import { useState } from "react";
import { deleteList } from "@/lib/actions";
import { TrashIcon } from "./icons";

// Two-step delete, since a deleted list can't be brought back.
export function DeleteListButton({ listId, name }: { listId: number; name: string }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="rounded p-1.5 text-danger hover:bg-surface-2"
        aria-label={`Delete ${name}`}
        title="Delete list"
      >
        <TrashIcon />
      </button>
    );
  }

  return (
    <form action={deleteList} className="flex items-center gap-1 text-xs">
      <input type="hidden" name="list_id" value={listId} />
      <span className="text-muted">Delete?</span>
      <button className="rounded bg-danger px-2 py-1 font-medium text-white">Yes</button>
      <button type="button" onClick={() => setConfirming(false)} className="rounded px-2 py-1 hover:bg-surface-2">
        No
      </button>
    </form>
  );
}
