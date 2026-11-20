-- The food emoji shown on a recipe card when it has no photo, stored as one space-separated string.
-- Recipes saved before this keep an empty value until they are next saved.

ALTER TABLE recipes ADD COLUMN emoji TEXT NOT NULL DEFAULT '';
