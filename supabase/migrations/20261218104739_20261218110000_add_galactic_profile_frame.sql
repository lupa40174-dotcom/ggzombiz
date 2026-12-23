/*
# Add the galactic profile frame

1. Modified Tables
- `players`: the `profile_frame` CHECK constraint now also accepts
  `galactic`, while keeping every previously supported frame key and NULL.
- Existing player selections remain unchanged.
2. Security
- No RLS, policy or grant changes. This only widens the allowed value list.
3. Notes
- The existing constraint is removed by its known name before the replacement
  is added, making the migration safe to apply once on the current database.
*/

ALTER TABLE players DROP CONSTRAINT IF EXISTS players_profile_frame_check;

ALTER TABLE players ADD CONSTRAINT players_profile_frame_check
CHECK (profile_frame IS NULL OR profile_frame IN ('bronze','silver','gold','elite_gold','diamond','platinum','titanium','ruby','malachite','galactic'));
