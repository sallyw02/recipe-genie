"use client";

import { useOptimistic, useRef, useState, startTransition } from "react";
import { addItemToList, alwaysHaveItem, removeItem, setItemChecked, setItemKeep, updateItem } from "@/lib/actions";
import { AISLES, formatQuantity } from "@/lib/ingredients";
import type { ShoppingItem } from "@/lib/data";
import { isFoldedStaple, matchStaple, stockedIndex, type Staple, type StapleIndex } from "@/lib/staples";
import { Genie } from "./genie";
import { PencilIcon, TrashIcon } from "./icons";

// Identifies the list either by id (owner) or by share token (friends).
type Target = { listId: number } | { token: string };

function targetFields(target: Target) {
  return "token" in target ? { token: target.token } : { list_id: String(target.listId) };
}

function TargetInputs({ target }: { target: Target }) {
  return Object.entries(targetFields(target)).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);
}

export function ShoppingListView({
  items,
  staples,
  target,
  by,
}: {
  items: ShoppingItem[];
  staples: Staple[];
  target: Target;
  by?: string;
}) {
  const [optimistic, setOptimistic] = useOptimistic(items, (state, { id, checked }: { id: number; checked: boolean }) =>
    state.map((i) => (i.id === id ? { ...i, checked } : i)),
  );
  const addRef = useRef<HTMLFormElement>(null);
  const isOwner = "listId" in target;
  // Edit and delete buttons stay hidden until asked for, to keep the list easy to scan while shopping.
  const [editMode, setEditMode] = useState(false);

  function toggle(item: ShoppingItem) {
    const fd = new FormData();
    Object.entries(targetFields(target)).forEach(([k, v]) => fd.set(k, v));
    fd.set("item_id", String(item.id));
    fd.set("checked", String(!item.checked));
    startTransition(async () => {
      setOptimistic({ id: item.id, checked: !item.checked });
      await setItemChecked(fd);
    });
  }

  const stocked = stockedIndex(staples);
  const folded = optimistic.filter((i) => isFoldedStaple(i, stocked));
  const main = optimistic.filter((i) => !isFoldedStaple(i, stocked));
  const remaining = main.filter((i) => !i.checked).length;
  const aisles = AISLES.map((a) => ({ aisle: a, items: main.filter((i) => i.aisle === a) })).filter((g) => g.items.length);

  return (
    <div className="space-y-5">
      <form
        ref={addRef}
        action={async (fd) => {
          await addItemToList(fd);
          addRef.current?.reset();
        }}
        className="flex gap-2"
      >
        <TargetInputs target={target} />
        {by && <input type="hidden" name="by" value={by} />}
        <input name="text" required placeholder="Add an item, e.g. 2 lemons or 500g chicken" className="input" />
        <button className="btn btn-primary shrink-0">Add</button>
      </form>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-muted">
          <Genie
            mood={main.length > 0 && remaining === 0 ? "excited" : "happy"}
            prop={main.length > 0 && remaining === 0 ? "none" : "list"}
            className="h-10 w-10"
          />
          <p aria-live="polite">
            {main.length === 0 ? "Nothing on this list yet." : remaining === 0 ? "All done, nicely shopped!" : `${remaining} of ${main.length} left to get`}
          </p>
        </div>
        {main.length > 0 && (
          <button
            type="button"
            onClick={() => setEditMode(!editMode)}
            className={`btn btn-sm ${editMode ? "btn-primary" : ""}`}
            aria-pressed={editMode}
          >
            {editMode ? "Done editing" : (
              <>
                <PencilIcon /> Edit list
              </>
            )}
          </button>
        )}
      </div>

      <div className="columns-1 gap-4 md:columns-2">
        {aisles.map(({ aisle, items: group }) => (
          <section key={aisle} className="card mb-4 break-inside-avoid p-3">
            <h2 className="mb-2 inline-block rounded-full bg-sand-soft px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-muted">{aisle}</h2>
            <ul className="divide-y divide-line">
              {group.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  target={target}
                  onToggle={() => toggle(item)}
                  editMode={editMode}
                  canMarkStaple={isOwner && !matchStaple(item.name, stocked)}
                  isKeptStaple={item.keep && matchStaple(item.name, stocked) !== null}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>

      {folded.length > 0 && (
        <details className="card p-3">
          <summary className="cursor-pointer text-sm">
            <span className="font-medium">Probably have already ({folded.length})</span>
            <span className="text-muted">: {folded.map((i) => i.name).join(", ")}</span>
          </summary>
          <p className="mt-2 text-xs text-muted">
            {isOwner ? "Staples from your Profile, and things you said you have." : "Things the list owner already has at home."} Tap
            “Need it” to put one back on this list.
          </p>
          <ul className="mt-2 divide-y divide-line">
            {folded.map((item) => (
              <li key={item.id} className="flex items-center gap-3 py-2 text-sm">
                <div className="flex-1">
                  <span className="font-medium">{item.name}</span>
                  <CoveredBy name={item.name} stocked={stocked} have={item.have} />
                  {item.quantity !== null && <span className="ml-2 text-muted">{formatQuantity(item.quantity, item.unit)}</span>}
                  {item.sources.length > 0 && <p className="text-xs text-muted">{item.sources.join(", ")}</p>}
                </div>
                <form action={setItemKeep}>
                  <TargetInputs target={target} />
                  <input type="hidden" name="item_id" value={item.id} />
                  <input type="hidden" name="keep" value="true" />
                  <button className="btn btn-sm">Need it</button>
                </form>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function ItemRow({
  item,
  target,
  onToggle,
  editMode,
  canMarkStaple,
  isKeptStaple,
}: {
  item: ShoppingItem;
  target: Target;
  onToggle: () => void;
  editMode: boolean;
  canMarkStaple: boolean;
  isKeptStaple: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const amount = formatQuantity(item.quantity, item.unit);

  if (editing && editMode) {
    return (
      <li className="space-y-2 py-2">
        <form
          action={async (fd) => {
            await updateItem(fd);
            setEditing(false);
          }}
          className="flex gap-2"
        >
          <TargetInputs target={target} />
          <input type="hidden" name="item_id" value={item.id} />
          <input
            name="text"
            defaultValue={[amount, item.name].filter(Boolean).join(" ")}
            className="input py-1"
            aria-label={`Edit ${item.name}`}
            autoFocus
            required
            onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
          />
          <button className="btn btn-primary btn-sm shrink-0">Save</button>
          <button type="button" className="btn btn-sm shrink-0" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          {item.sources.length > 0 && <span>For {item.sources.join(", ")}</span>}
          {canMarkStaple && (
            <form action={alwaysHaveItem}>
              <TargetInputs target={target} />
              <input type="hidden" name="item_id" value={item.id} />
              <button className="underline hover:text-ink">I always have this (add to Profile staples)</button>
            </form>
          )}
          {isKeptStaple && (
            <form action={setItemKeep}>
              <TargetInputs target={target} />
              <input type="hidden" name="item_id" value={item.id} />
              <input type="hidden" name="keep" value="false" />
              <button className="underline hover:text-ink">Don&apos;t need it after all (fold back into staples)</button>
            </form>
          )}
        </div>
      </li>
    );
  }

  return (
    <li className="flex items-start gap-3 py-2">
      <input
        type="checkbox"
        checked={item.checked}
        onChange={onToggle}
        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]"
        aria-label={`Got ${item.name}`}
      />
      <div className={`flex-1 text-sm ${item.checked ? "text-muted line-through" : ""}`}>
        <span className="font-medium">{item.name}</span>
        {amount && <span className="ml-2 text-accent">{amount}</span>}
        {item.sources.length > 0 && <p className="text-xs text-muted">{item.sources.join(", ")}</p>}
      </div>
      {editMode && (
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="rounded p-1.5 text-ink hover:bg-surface-2"
            aria-label={`Edit ${item.name}`}
            title="Edit"
          >
            <PencilIcon />
          </button>
          <form action={removeItem} className="flex">
            <TargetInputs target={target} />
            <input type="hidden" name="item_id" value={item.id} />
            <button className="rounded p-1.5 text-danger hover:bg-surface-2" aria-label={`Delete ${item.name}`} title="Delete">
              <TrashIcon />
            </button>
          </form>
        </div>
      )}
    </li>
  );
}

// "(have light soy sauce)" when a more specific staple covers a general ingredient.
function CoveredBy({ name, stocked, have }: { name: string; stocked: StapleIndex; have: boolean }) {
  const staple = matchStaple(name, stocked);
  if (have && !staple) return <span className="ml-1 text-xs text-muted">(have it this time)</span>;
  if (!staple || staple === name) return null;
  return <span className="ml-1 text-xs text-muted">(have {staple})</span>;
}
