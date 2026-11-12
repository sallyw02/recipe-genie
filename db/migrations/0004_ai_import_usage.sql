-- Counts how many recipes each person organizes with AI per day, so the daily limit holds.
-- The day is in UTC.

CREATE TABLE ai_import_usage (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);

ALTER TABLE ai_import_usage ENABLE ROW LEVEL SECURITY;
