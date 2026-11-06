-- Flags stay INTEGER 0/1 and dates stay ISO text, matching the types the app already uses.

CREATE TABLE recipes (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  source_type TEXT NOT NULL DEFAULT 'manual',
  source_url TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  cuisine TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '',
  servings INTEGER,
  prep_minutes INTEGER,
  cook_minutes INTEGER,
  instructions TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  favorite INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE recipe_ingredients (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  raw TEXT NOT NULL,
  quantity DOUBLE PRECISION,
  unit TEXT,
  name TEXT NOT NULL,
  note TEXT
);
CREATE INDEX recipe_ingredients_recipe ON recipe_ingredients(recipe_id, position);

CREATE TABLE meal_plan (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  date TEXT NOT NULL,
  slot TEXT NOT NULL,
  recipe_id INTEGER REFERENCES recipes(id) ON DELETE CASCADE,
  custom_title TEXT,
  servings DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX meal_plan_date ON meal_plan(date);

CREATE TABLE shopping_lists (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  start_date TEXT,
  end_date TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE shopping_items (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  list_id INTEGER NOT NULL REFERENCES shopping_lists(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  quantity DOUBLE PRECISION,
  unit TEXT,
  aisle TEXT NOT NULL,
  sources TEXT NOT NULL DEFAULT '[]',
  checked INTEGER NOT NULL DEFAULT 0,
  -- Set when a staple is needed on one particular list anyway.
  keep INTEGER NOT NULL DEFAULT 0,
  -- Set when you already have an item for this one list ("Have it").
  have INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX shopping_items_list ON shopping_items(list_id);

-- Ingredients always kept at home; they fold out of the way on shopping lists.
CREATE TABLE staples (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  low INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Other ingredient names a staple stands in for ("salt" also covers "sea salt").
CREATE TABLE staple_covers (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  staple_id INTEGER NOT NULL REFERENCES staples(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  UNIQUE (staple_id, name)
);
