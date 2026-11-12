-- Cuisine is now picked from a fixed list, CUISINES in src/lib/constants.ts.
-- Typed-in values that match a listed cuisine take its spelling, and anything else becomes Other.

WITH listed(name) AS (
  VALUES ('American'), ('Chinese'), ('French'), ('Greek'), ('Indian'), ('Italian'), ('Japanese'), ('Korean'),
    ('Mediterranean'), ('Mexican'), ('Middle Eastern'), ('Spanish'), ('Thai'), ('Vietnamese'), ('Other')
),
mapped AS (
  SELECT r.id, CASE
    WHEN TRIM(r.cuisine) = '' THEN ''
    ELSE COALESCE((SELECT name FROM listed WHERE LOWER(name) = LOWER(TRIM(r.cuisine))), 'Other')
  END AS cuisine
  FROM recipes r
)
UPDATE recipes r
SET cuisine = mapped.cuisine
FROM mapped
WHERE r.id = mapped.id AND r.cuisine <> mapped.cuisine;
