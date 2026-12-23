/*
# Add MAX-tier nickname color variants (fire, cosmic)

1. Modified Tables
- `players.nickname_color`: extends the allowed values with `fire` and `cosmic`.
  These variants are reserved for an active GGZOMBIX MAX subscription and are
  enforced by the game Edge Function, not by this CHECK (same as rainbow).

2. Application Behavior
- The game server only accepts `fire` and `cosmic` from players whose
  subscription tier is plus_platinum and whose subscription has not expired.
- Other values and NULL (white/default) behave exactly as before.

3. Security
- The column remains writable only through the game Edge Function with a valid
  player token; the CHECK still rejects any unsupported key.

4. Important Notes
- No existing rows are modified.
*/

ALTER TABLE players DROP CONSTRAINT IF EXISTS players_nickname_color_check;

ALTER TABLE players
  ADD CONSTRAINT players_nickname_color_check
  CHECK (nickname_color IS NULL OR nickname_color IN ('green', 'yellow', 'blue', 'red', 'purple', 'gray', 'rainbow', 'fire', 'cosmic'));
