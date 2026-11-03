import Link from "next/link";
import { categoryLabel } from "@/lib/constants";
import { splitTags, type RecipeSummary } from "@/lib/data";

const PLACEHOLDER_TONES = ["bg-mint", "bg-peach", "bg-blush/70", "bg-sand"];

export function RecipeImage({ src, title, className = "" }: { src: string | null; title: string; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- images come from arbitrary recipe sites
    return <img src={src} alt="" className={`object-cover ${className}`} referrerPolicy="no-referrer" />;
  }
  const tone = PLACEHOLDER_TONES[(title.charCodeAt(0) || 0) % PLACEHOLDER_TONES.length];
  return (
    <div className={`grid place-items-center ${tone} ${className}`} aria-hidden>
      <span className="grid h-16 w-16 place-items-center rounded-full border-2 border-taupe/30 bg-surface/70 font-display text-3xl font-semibold text-taupe">
        {title.slice(0, 1).toUpperCase()}
      </span>
    </div>
  );
}

export function RecipeCard({ recipe }: { recipe: RecipeSummary }) {
  const time = (recipe.prep_minutes ?? 0) + (recipe.cook_minutes ?? 0);
  return (
    <Link
      href={`/recipes/${recipe.id}`}
      className="card group flex flex-col overflow-hidden transition hover:-translate-y-1 hover:border-blush"
    >
      <div className="relative">
        <RecipeImage
          src={recipe.image_url}
          title={recipe.title}
          className="aspect-[4/3] w-full transition duration-300 group-hover:scale-[1.03]"
        />
        {recipe.favorite ? (
          <span
            className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full border-2 border-line bg-surface text-sm text-accent"
            title="Favorite"
          >
            ♥<span className="sr-only">Favorite</span>
          </span>
        ) : null}
        {time ? (
          <span className="absolute bottom-2 left-2 rounded-full bg-surface/90 px-2 py-0.5 text-[11px] font-extrabold text-ink">
            {time} min
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
        <h3 className="font-display text-base font-semibold leading-snug group-hover:text-accent">{recipe.title}</h3>
        <p className="text-xs text-muted">
          {[recipe.cuisine, categoryLabel(recipe.category), `${recipe.ingredient_count} ingredients`]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {recipe.tags && (
          <div className="mt-auto flex flex-wrap gap-1 pt-1">
            {splitTags(recipe.tags).slice(0, 3).map((t) => (
              <span key={t} className="tag">
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}
