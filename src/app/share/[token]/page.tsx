import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Genie } from "@/components/genie";
import { ShoppingListView } from "@/components/shopping-list";
import { getSharedList } from "@/lib/data";

export default function SharedListPage({ params }: PageProps<"/share/[token]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading list…</p>}>
      <Shared params={params} />
    </Suspense>
  );
}

async function Shared({ params }: Pick<PageProps<"/share/[token]">, "params">) {
  const { token } = await params;
  const list = await getSharedList(token);
  if (!list) notFound();
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center gap-4 rounded-3xl border-2 border-line bg-accent-soft px-5 py-4">
        <Genie mood="wink" prop="list" className="h-16 w-16 shrink-0" float />
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">Shared shopping list</p>
          <h1 className="font-display text-2xl font-semibold text-balance">{list.name}</h1>
          <p className="text-sm text-muted">Tick things off as you shop. Everyone with this link sees the same list.</p>
        </div>
      </div>
      <ShoppingListView items={list.items} staples={list.staples} target={{ token }} by="a friend" />
    </div>
  );
}
