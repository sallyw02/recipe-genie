-- Gives each person their own data. Sally agreed to lose the existing rows, which are sample data.
-- Deleting these four also removes ingredients, shopping items and staple pairings by cascade.

DELETE FROM meal_plan;
DELETE FROM shopping_lists;
DELETE FROM recipes;
DELETE FROM staples;

-- Other tables stay private through these four, which they reference.
ALTER TABLE recipes ADD COLUMN user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE meal_plan ADD COLUMN user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE shopping_lists ADD COLUMN user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE staples ADD COLUMN user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX recipes_user ON recipes(user_id);
CREATE INDEX shopping_lists_user ON shopping_lists(user_id);
DROP INDEX meal_plan_date;
CREATE INDEX meal_plan_user_date ON meal_plan(user_id, date);

-- Two people can both have "salt".
ALTER TABLE staples DROP CONSTRAINT staples_name_key;
ALTER TABLE staples ADD CONSTRAINT staples_user_name_key UNIQUE (user_id, name);
