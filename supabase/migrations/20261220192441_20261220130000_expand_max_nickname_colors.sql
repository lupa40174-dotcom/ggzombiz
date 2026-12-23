/*
# Expand MAX-tier nickname color variants (14 new keys)

1. Modified Tables
- `players.nickname_color`: extends the allowed values with 14 new MAX-only keys:
  frost, toxic, void, blood, gold, neon, shadow, electric, crystal, ghost, sand, rose, emerald, aurora.
  These variants are reserved for an active GGZOMBIX MAX subscription and are
  enforced by the game Edge Function, not by this CHECK (same as rainbow/fire/cosmic).

2. Application Behavior
- The game server only accepts the new keys from players whose subscription tier
  is plus_platinum and whose subscription has not expired.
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
  CHECK (nickname_color IS NULL OR nickname_color IN (
    'green', 'yellow', 'blue', 'red', 'purple', 'gray', 'rainbow',
    'fire', 'cosmic',
    'frost', 'toxic', 'void',
    'blood', 'gold', 'neon', 'shadow', 'electric', 'crystal', 'ghost',
    'sand', 'rose', 'emerald', 'aurora'
  ));
