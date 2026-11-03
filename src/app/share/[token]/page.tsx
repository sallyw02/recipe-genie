import { notFound } from "next/navigation";
import { Suspense } from "react";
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
      <div>
        <p className="text-xs uppercase tracking-wide text-muted">Shared shopping list</p>
        <h1 className="text-2xl font-semibold">{list.name}</h1>
        <p className="text-sm text-muted">Tick things off as you shop. Everyone with this link sees the same list.</p>
      </div>
      <ShoppingListView items={list.items} staples={list.staples} target={{ token }} by="a friend" />
    </div>
  );
}
