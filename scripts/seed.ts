// Loads sample recipes and a two-week meal plan into one account, for trying the app out.
// Usage: npm run seed -- you@example.com
// Refuses to run if that account has recipes already; pass --force to add anyway.
import postgres from "postgres";
import { parseIngredientBlock } from "../src/lib/ingredients";
import { addDays, startOfWeek, todayISO } from "../src/lib/dates";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  process.exit(1);
}
const email = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
if (!email) {
  console.error("Say which account gets the samples: npm run seed -- you@example.com");
  process.exit(1);
}
const sql = postgres(url, { prepare: false, max: 1 });
const TOMATO_EGG_INGREDIENTS = "2 tomatoes\n4 eggs\n1 green onion\n1 tsp sugar\nSalt to taste\n2 tbsp vegetable oil";
const TOMATO_EGG_STEPS =
  "Beat the eggs and scramble until just set, then set aside.\nCut the tomatoes into wedges and stir-fry until soft. Add the sugar and salt.\nReturn the eggs to the pan and top with sliced green onion.";

const recipes = [
  {
    title: "Garlic Butter Salmon", cuisine: "American", category: "main", tags: "weeknight, quick", servings: 2,
    prep: 5, cook: 15, source_type: "instagram",
    image: "https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=800",
    ingredients: "2 salmon fillets\n3 tbsp butter\n4 cloves garlic, minced\n1 lemon\n1 tbsp parsley, chopped\nSalt and pepper to taste",
    steps: "Pat salmon dry and season.\nMelt butter with garlic.\nSear salmon 4 minutes per side, basting.\nFinish with lemon and parsley.",
  },
  {
    title: "Tomato & Egg Stir-fry", cuisine: "Chinese", category: "main", tags: "weeknight, vegetarian", servings: 2,
    prep: 5, cook: 10, source_type: "rednote",
    image: "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=800",
    ingredients: TOMATO_EGG_INGREDIENTS,
    steps: TOMATO_EGG_STEPS,
  },
  {
    title: "Banana Bread", cuisine: "American", category: "baking", tags: "make ahead, breakfast", servings: 10,
    prep: 15, cook: 60, source_type: "web",
    image: "https://images.unsplash.com/photo-1606101273945-e9eba91c0dc4?w=800",
    ingredients: "3 ripe bananas\n1/3 cup melted butter\n3/4 cup sugar\n1 large egg\n1 tsp vanilla\n1 tsp baking soda\n1/4 tsp salt\n1 1/2 cups all-purpose flour",
    steps: "Heat oven to 175°C.\nMash bananas and mix in butter.\nStir in sugar, egg and vanilla.\nAdd baking soda, salt, then flour.\nBake 55-65 minutes.",
  },
  {
    title: "Chicken Tikka Masala", cuisine: "Indian", category: "main", tags: "meal prep, spicy", servings: 4,
    prep: 20, cook: 40, source_type: "web",
    image: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800",
    ingredients: "600g chicken thighs\n1 cup plain yogurt\n2 tbsp garam masala\n1 onion, diced\n4 cloves garlic\n1 tbsp ginger, grated\n1 (14 oz) can crushed tomatoes\n1/2 cup heavy cream\n2 tbsp butter\n1 tsp salt\n2 cups basmati rice",
    steps: "Marinate chicken in yogurt and half the garam masala.\nGrill or broil chicken until charred.\nCook onion, garlic and ginger in butter.\nAdd tomatoes and remaining spice; simmer 15 minutes.\nStir in cream and chicken. Serve with rice.",
  },
  {
    title: "Greek Salad", cuisine: "Greek", category: "soup-salad", tags: "vegetarian, quick", servings: 4,
    prep: 15, cook: 0, source_type: "manual",
    image: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=800",
    ingredients: "4 tomatoes\n1 cucumber\n1/2 red onion\n200g feta cheese\n1/2 cup kalamata olives\n3 tbsp olive oil\n1 tbsp red wine vinegar\n1 tsp dried oregano",
    steps: "Chop vegetables.\nTop with feta and olives.\nDress with oil, vinegar and oregano.",
  },
  {
    title: "Overnight Oats", cuisine: "", category: "breakfast", tags: "make ahead, quick", servings: 1,
    prep: 5, cook: 0, source_type: "instagram", image: "",
    ingredients: "1/2 cup rolled oats\n1/2 cup milk\n1/4 cup Greek yogurt\n1 tbsp chia seeds\n1 tsp honey\n1/2 cup blueberries",
    steps: "Mix everything except berries in a jar.\nRefrigerate overnight.\nTop with blueberries.",
  },
  {
    title: "Brown Butter Chocolate Chip Cookies", cuisine: "American", category: "dessert", tags: "baking, crowd pleaser", servings: 24,
    prep: 20, cook: 12, source_type: "pdf",
    image: "https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=800",
    ingredients: "1 cup butter\n1 cup brown sugar\n1/2 cup sugar\n2 large eggs\n2 tsp vanilla\n2 1/4 cups all-purpose flour\n1 tsp baking soda\n1 tsp salt\n300g dark chocolate, chopped",
    steps: "Brown the butter and cool.\nBeat in sugars, eggs and vanilla.\nFold in dry ingredients and chocolate.\nChill 1 hour, then bake at 180°C for 11-12 minutes.",
  },
  {
    title: "Spicy Sesame Noodles", cuisine: "Chinese", category: "main", tags: "weeknight, spicy, vegetarian", servings: 2,
    prep: 10, cook: 10, source_type: "rednote",
    image: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=800",
    ingredients: "200g noodles\n2 tbsp sesame paste\n2 tbsp soy sauce\n1 tbsp chili oil\n1 tbsp rice vinegar\n1 tsp sugar\n2 cloves garlic\n2 green onions",
    steps: "Cook noodles.\nWhisk sauce ingredients.\nToss and top with green onions.",
  },
];

async function main() {
  const [user] = await sql<{ id: string }[]>`SELECT id FROM auth.users WHERE email = ${email!.toLowerCase()}`;
  if (!user) {
    console.error(`No account for ${email}. Sign up in the app first.`);
    await sql.end();
    process.exit(1);
  }
  const userId = user.id;

  const [{ n: existing }] = await sql<{ n: number }[]>`SELECT COUNT(*)::int AS n FROM recipes WHERE user_id = ${userId}`;
  if (existing && !process.argv.includes("--force")) {
    console.log(`That account already has ${existing} recipes; pass --force to add the samples anyway.`);
    await sql.end();
    process.exit(0);
  }

  await sql.begin(async (tx) => {
    const ids: Record<string, number> = {};
    for (const r of recipes) {
      const [{ id }] = await tx<{ id: number }[]>`
        INSERT INTO recipes (user_id, title, cuisine, category, tags, servings, prep_minutes, cook_minutes, source_type, image_url, instructions)
        VALUES (${userId}, ${r.title}, ${r.cuisine}, ${r.category}, ${r.tags}, ${r.servings}, ${r.prep}, ${r.cook}, ${r.source_type}, ${r.image}, ${r.steps})
        RETURNING id`;
      ids[r.title] = id;
      for (const [i, p] of parseIngredientBlock(r.ingredients).entries()) {
        await tx`INSERT INTO recipe_ingredients (recipe_id, position, raw, quantity, unit, name, note)
                 VALUES (${id}, ${i}, ${p.raw}, ${p.quantity}, ${p.unit}, ${p.name}, ${p.note})`;
      }
    }
    await tx`UPDATE recipes SET favorite = 1 WHERE id IN (${ids["Garlic Butter Salmon"]}, ${ids["Banana Bread"]})`;

    const thisWeek = startOfWeek(todayISO());
    const plan: [number, string, string | null, string | null, number | null][] = [
      [0, "dinner", "Garlic Butter Salmon", null, 2],
      [1, "dinner", "Tomato & Egg Stir-fry", null, 2],
      [2, "dinner", "Spicy Sesame Noodles", null, 2],
      [3, "dinner", null, "Dinner out", null],
      [5, "snack", "Banana Bread", null, 10],
    ];
    const nextPlan: typeof plan = [
      [0, "breakfast", "Overnight Oats", null, 2],
      [1, "breakfast", "Overnight Oats", null, 2],
      [2, "breakfast", "Overnight Oats", null, 2],
      [0, "dinner", "Chicken Tikka Masala", null, 4],
      [1, "lunch", "Chicken Tikka Masala", null, 2],
      [1, "dinner", "Greek Salad", null, 2],
      [2, "dinner", "Garlic Butter Salmon", null, 2],
      [3, "dinner", "Tomato & Egg Stir-fry", null, 2],
      [4, "dinner", null, "Friday takeout", null],
      [5, "snack", "Brown Butter Chocolate Chip Cookies", null, 24],
      [6, "dinner", "Spicy Sesame Noodles", null, 4],
    ];
    const insertMeal = (date: string, slot: string, title: string | null, custom: string | null, servings: number | null) =>
      tx`INSERT INTO meal_plan (user_id, date, slot, recipe_id, custom_title, servings)
         VALUES (${userId}, ${date}, ${slot}, ${title ? ids[title] : null}, ${custom}, ${servings})`;
    for (const [offset, slot, title, custom, servings] of plan) await insertMeal(addDays(thisWeek, offset), slot, title, custom, servings);
    for (const [offset, slot, title, custom, servings] of nextPlan) await insertMeal(addDays(thisWeek, 7 + offset), slot, title, custom, servings);
  });

  await sql.end();
  console.log(`Added ${recipes.length} sample recipes and a two-week meal plan to ${email}.`);
}

main();
