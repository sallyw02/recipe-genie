import Link from "next/link";
import { categoryLabel } from "@/lib/constants";
import { splitTags, type RecipeSummary } from "@/lib/data";

export function RecipeImage({ src, title, className = "" }: { src: string | null; title: string; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- images come from arbitrary recipe sites
    return <img src={src} alt="" className={`object-cover ${className}`} referrerPolicy="no-referrer" />;
  }
  return (
    <div className={`grid place-items-center bg-accent-soft text-4xl font-bold text-accent ${className}`} aria-hidden>
      {title.slice(0, 1).toUpperCase()}
    </div>
  );
}

export function RecipeCard({ recipe }: { recipe: RecipeSummary }) {
  const time = (recipe.prep_minutes ?? 0) + (recipe.cook_minutes ?? 0);
  return (
    <Link href={`/recipes/${recipe.id}`} className="card group flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-accent-200 hover:shadow-[0_12px_30px_-12px_rgb(242_92_84/0.35)]">
      <div className="overflow-hidden">
        <RecipeImage src={recipe.image_url} title={recipe.title} className="aspect-[4/3] w-full transition duration-500 group-hover:scale-105" />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold leading-snug tracking-tight group-hover:text-accent">{recipe.title}</h3>
          {recipe.favorite ? <span className="text-accent" title="Favorite">★</span> : null}
        </div>
        <p className="text-xs text-muted">
          {[recipe.cuisine, categoryLabel(recipe.category), time ? `${time} min` : null, `${recipe.ingredient_count} ingredients`]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {recipe.tags && (
          <div className="mt-auto flex flex-wrap gap-1">
            {splitTags(recipe.tags).slice(0, 3).map((t) => (
              <span key={t} className="rounded-full bg-accent-50 px-2.5 py-0.5 text-[11px] font-medium text-accent">
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}
