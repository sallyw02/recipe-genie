import Link from "next/link";
import { Suspense } from "react";
import { GenieEmpty } from "@/components/genie";
import { PageHeader } from "@/components/page-header";
import { RecipeCard } from "@/components/recipe-card";
import { CATEGORIES } from "@/lib/constants";
import { listFacets, listRecipes, type RecipeFilters } from "@/lib/data";

type Search = Record<string, string | string[] | undefined>;

export default function RecipesPage({ searchParams }: PageProps<"/recipes">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Recipe book"
        subtitle="Everything you've saved, from your own notes to Instagram finds."
        prop="spoon"
        tone="mint"
        actions={
          <Link href="/recipes/new" className="btn btn-primary">
            + Add recipe
          </Link>
        }
      />
      <Suspense fallback={<p className="text-sm text-muted">Flipping through your recipes…</p>}>
        <RecipeLibrary searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

function hrefWith(current: Search, key: string, value: string): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(current)) {
    const s = first(v);
    if (s && k !== key) params.set(k, s);
  }
  if (value) params.set(key, value);
  const qs = params.toString();
  return qs ? `/recipes?${qs}` : "/recipes";
}

async function RecipeLibrary({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const filters: RecipeFilters = {
    q: first(sp.q),
    cuisine: first(sp.cuisine),
    category: first(sp.category),
    tag: first(sp.tag),
    favorites: first(sp.favorites) === "1",
  };
  const [recipes, facets] = await Promise.all([listRecipes(filters), listFacets()]);
  const anyFilter = Object.values(filters).some(Boolean);

  return (
    <div className="space-y-4">
      <form className="flex flex-wrap gap-2" action="/recipes">
        <input name="q" defaultValue={filters.q} placeholder="Search titles, ingredients, tags…" className="input min-w-48 max-w-sm flex-1" aria-label="Search recipes" />
        <select name="cuisine" defaultValue={filters.cuisine} className="input w-auto">
          <option value="">All cuisines</option>
          {facets.cuisines.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {filters.category && <input type="hidden" name="category" value={filters.category} />}
        {filters.tag && <input type="hidden" name="tag" value={filters.tag} />}
        <button className="btn">Search</button>
        {anyFilter && (
          <Link href="/recipes" className="btn">
            Clear
          </Link>
        )}
      </form>

      <div className="flex flex-wrap gap-1.5">
        <Link href={hrefWith(sp, "category", "")} className={`chip ${!filters.category ? "chip-active" : ""}`}>
          All
        </Link>
        {CATEGORIES.map((c) => (
          <Link
            key={c.value}
            href={hrefWith(sp, "category", filters.category === c.value ? "" : c.value)}
            className={`chip ${filters.category === c.value ? "chip-active" : ""}`}
          >
            {c.label}
          </Link>
        ))}
        <Link
          href={hrefWith(sp, "favorites", filters.favorites ? "" : "1")}
          className={`chip ${filters.favorites ? "chip-active" : ""}`}
        >
          ♥ Favorites
        </Link>
      </div>

      {facets.tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-bold text-muted">Tags:</span>
          {facets.tags.map((t) => (
            <Link
              key={t}
              href={hrefWith(sp, "tag", filters.tag === t ? "" : t)}
              className={`rounded-full px-2.5 py-0.5 font-bold transition ${filters.tag === t ? "bg-blush text-[#3e2a30]" : "bg-mint-soft text-good hover:bg-mint"}`}
            >
              #{t}
            </Link>
          ))}
        </div>
      )}

      {recipes.length === 0 ? (
        <GenieEmpty
          title={anyFilter ? "Hmm, I couldn't find a match." : "Your recipe book is empty!"}
          mood={anyFilter ? "wink" : "sleepy"}
          action={
            !anyFilter ? (
              <Link href="/recipes/new" className="btn btn-primary">
                Add your first recipe
              </Link>
            ) : (
              <Link href="/recipes" className="btn">
                Clear filters
              </Link>
            )
          }
        >
          {anyFilter ? "Try clearing a filter." : "Add one by hand, paste a caption, or import from a recipe website."}
        </GenieEmpty>
      ) : (
        <>
          <p className="text-xs font-bold text-muted">{recipes.length} recipes</p>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {recipes.map((r) => (
              <RecipeCard key={r.id} recipe={r} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
