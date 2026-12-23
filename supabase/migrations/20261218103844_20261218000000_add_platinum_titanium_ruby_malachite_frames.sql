/*
# Add platinum, titanium, ruby and malachite profile frames

1. Modified Tables
- `players`: the `profile_frame` CHECK constraint now allows the new keys
  `platinum`, `titanium`, `ruby`, `malachite` in addition to the existing
  `bronze`, `silver`, `gold`, `elite_gold`, `diamond`. NULL is still allowed
  (no frame selected). Existing player values are untouched.
2. Security
- No RLS, policy or grant changes: only the CHECK on `profile_frame` widens.
3. Notes
- The old constraint is dropped by name lookup (`IF EXISTS`) before adding the
  new one, so this migration is idempotent and safe to re-run.
*/

ALTER TABLE players DROP CONSTRAINT IF EXISTS players_profile_frame_check;

ALTER TABLE players ADD CONSTRAINT players_profile_frame_check
CHECK (profile_frame IS NULL OR profile_frame IN ('bronze','silver','gold','elite_gold','diamond','platinum','titanium','ruby','malachite'));
