-- Cuisine is now picked from a fixed list, CUISINES in src/lib/constants.ts.
-- Typed-in values that match a listed cuisine take its spelling, and anything else becomes Other.

WITH listed(name) AS (
  VALUES ('American'), ('Chinese'), ('French'), ('Greek'), ('Indian'), ('Italian'), ('Japanese'), ('Korean'),
    ('Mediterranean'), ('Mexican'), ('Middle Eastern'), ('Spanish'), ('Thai'), ('Vietnamese'), ('Other')
)
UPDATE recipes r
SET cuisine = COALESCE(
  (SELECT name FROM listed WHERE LOWER(name) = LOWER(TRIM(r.cuisine))),
  CASE WHEN TRIM(r.cuisine) = '' THEN '' ELSE 'Other' END
)
WHERE r.cuisine IS DISTINCT FROM COALESCE(
  (SELECT name FROM listed WHERE LOWER(name) = LOWER(TRIM(r.cuisine))),
  CASE WHEN TRIM(r.cuisine) = '' THEN '' ELSE 'Other' END
);
