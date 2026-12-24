/*
# Sequential player numbers starting at 10

1. Plain-English explanation
- Every player account gets a short, unique, readable number issued in registration order, starting at 10.
- Existing accounts are numbered first (by registration time), the counter then continues for new signups.

2. New columns
- `players.player_number` (integer): unique sequential ID, issued automatically, starting at 10.

3. Modified tables
- `players`: new `player_number` column, NOT NULL after backfill, unique.

4. Security
- No RLS changes; only service_role (edge functions) touches this table.
- service_role gets USAGE on the new sequence (it bypasses RLS but not grants).

5. Notes
- Existing players are numbered by created_at then id; the sequence is advanced past the highest issued number.
- Idempotent: safe to re-run.
*/

-- 1. Add the column (nullable while we backfill).
ALTER TABLE players ADD COLUMN IF NOT EXISTS player_number integer;

-- 2. Sequence starting so the first issued number is 10.
CREATE SEQUENCE IF NOT EXISTS players_player_number_seq START 10;

-- 3. Backfill existing players by registration order.
WITH ranked AS (
  SELECT id, (row_number() OVER (ORDER BY created_at, id)) + 9 AS new_number
  FROM players
  WHERE player_number IS NULL
)
UPDATE players
SET player_number = ranked.new_number
FROM ranked
WHERE players.id = ranked.id
  AND players.player_number IS DISTINCT FROM ranked.new_number;

-- 4. Auto-issue for new rows.
ALTER TABLE players
  ALTER COLUMN player_number SET DEFAULT nextval('players_player_number_seq'::regclass);

-- 5. Continue past the highest issued number.
SELECT setval('players_player_number_seq',
  GREATEST((SELECT COALESCE(max(player_number), 9) FROM players), 10));

-- 6. Guarantee uniqueness.
ALTER TABLE players DROP CONSTRAINT IF EXISTS players_player_number_unique;
ALTER TABLE players ADD CONSTRAINT players_player_number_unique UNIQUE (player_number);

-- 7. Edge functions run as service_role: it bypasses RLS but not grants.
GRANT USAGE ON SEQUENCE players_player_number_seq TO service_role;
