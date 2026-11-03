import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CopyLink } from "@/components/copy-link";
import { ShoppingListView } from "@/components/shopping-list";
import { clearChecked, deleteList, renameList, resetShareLink } from "@/lib/actions";
import { getShoppingList } from "@/lib/data";
import { formatRange } from "@/lib/dates";

export default function ShoppingListPage({ params }: PageProps<"/shopping/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading list…</p>}>
      <ListView params={params} />
    </Suspense>
  );
}

async function ListView({ params }: Pick<PageProps<"/shopping/[id]">, "params">) {
  const { id } = await params;
  const list = await getShoppingList(Number(id));
  if (!list) notFound();

  return (
    <div className="space-y-6">
      <Link href="/shopping" className="text-sm text-muted hover:text-ink">← Shopping</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <form action={renameList} className="flex items-center gap-2">
            <input type="hidden" name="list_id" value={list.id} />
            <input
              name="name"
              defaultValue={list.name}
              className="-ml-2 w-full min-w-[20rem] rounded-lg border border-transparent bg-transparent px-2 py-1 text-2xl font-semibold hover:border-line focus:border-accent focus:outline-none"
              aria-label="List name"
            />
          </form>
          {list.start_date && list.end_date && <p className="text-sm text-muted">Meals planned {formatRange(list.start_date, list.end_date)}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyLink path={`/share/${list.share_token}`} />
          <form action={resetShareLink}>
            <input type="hidden" name="list_id" value={list.id} />
            <button className="btn" title="Old links stop working">New link</button>
          </form>
          <form action={clearChecked}>
            <input type="hidden" name="list_id" value={list.id} />
            <button className="btn">Clear checked</button>
          </form>
          <form action={deleteList}>
            <input type="hidden" name="list_id" value={list.id} />
            <button className="btn text-accent">Delete</button>
          </form>
        </div>
      </div>
      <ShoppingListView items={list.items} staples={list.staples} target={{ listId: list.id }} />
    </div>
  );
}
