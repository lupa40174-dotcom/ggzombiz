/*
# Expand profile frame options

1. Modified Tables
- `players.profile_frame`: extend the allowed frame keys from the original three choices to five choices: bronze, silver, gold, elite_gold, and diamond.

2. Application Behavior
- Existing selected frames remain unchanged.
- The new elite gold and diamond frames can be selected immediately; no rank requirement is stored in the database.
- NULL continues to mean that no frame is selected.

3. Security
- The existing database check remains in place and still rejects arbitrary frame keys.
- No row-level security policies, grants, balances, rank points, bans, or authentication data are changed.

4. Important Notes
- No player rows are deleted or rewritten.
- This migration only expands the allowlist so the game server can persist the five supported frame choices.
*/

ALTER TABLE players
  DROP CONSTRAINT IF EXISTS players_profile_frame_check;

ALTER TABLE players
  ADD CONSTRAINT players_profile_frame_check
  CHECK (profile_frame IS NULL OR profile_frame IN ('bronze', 'silver', 'gold', 'elite_gold', 'diamond'));
