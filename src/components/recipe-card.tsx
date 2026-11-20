import Link from "next/link";
import { ExternalLinkIcon } from "@/components/icons";
import { categoryLabel, sourceLink } from "@/lib/constants";
import type { RecipeSummary } from "@/lib/data";
import { emojiList } from "@/lib/emoji";

// The photo first, then the recipe's emoji, then the title's first letter for recipes saved before emoji.
export function RecipeImage({ src, title, emoji = "", className = "" }: { src: string | null; title: string; emoji?: string; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- images come from arbitrary recipe sites
    return <img src={src} alt="" className={`object-cover ${className}`} referrerPolicy="no-referrer" />;
  }
  const list = emojiList(emoji);
  if (list.length) {
    const size = list.length <= 2 ? "text-6xl" : list.length === 3 ? "text-5xl" : "text-4xl";
    return (
      <div className={`flex flex-wrap place-content-center items-center gap-1 bg-accent-soft px-3 leading-none ${size} ${className}`} aria-hidden>
        {list.map((e) => <span key={e}>{e}</span>)}
      </div>
    );
  }
  return (
    <div className={`grid place-items-center bg-accent-soft text-4xl font-bold text-accent ${className}`} aria-hidden>
      {title.slice(0, 1).toUpperCase()}
    </div>
  );
}

export function RecipeCard({ recipe }: { recipe: RecipeSummary }) {
  const time = (recipe.prep_minutes ?? 0) + (recipe.cook_minutes ?? 0);
  const link = sourceLink(recipe.source_url);
  // The title link stretches over the whole card, so the source link can sit on top without nesting links.
  return (
    <div className="card group relative flex flex-col has-[h3_a:focus-visible]:outline-2 has-[h3_a:focus-visible]:outline-accent overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-accent-200 hover:shadow-[0_12px_30px_-12px_rgb(242_92_84/0.35)]">
      <div className="overflow-hidden">
        <RecipeImage src={recipe.image_url} title={recipe.title} emoji={recipe.emoji} className="aspect-[4/3] w-full transition duration-500 group-hover:scale-105" />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold leading-snug tracking-tight group-hover:text-accent">
            <Link href={`/recipes/${recipe.id}`} className="outline-none after:absolute after:inset-0">{recipe.title}</Link>
          </h3>
          {recipe.favorite ? <span className="text-accent" title="Favorite">★</span> : null}
        </div>
        <p className="text-xs text-muted">
          {[recipe.cuisine, categoryLabel(recipe.category), time ? `${time} min` : null, `${recipe.ingredient_count} ingredients`]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {link && (
          <div className="mt-auto flex items-end justify-end gap-2">
            <a
              href={link}
              target="_blank"
              rel="noreferrer"
              className="relative z-10 inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-muted underline-offset-2 hover:text-accent hover:underline"
            >
              Original <ExternalLinkIcon size={12} />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
