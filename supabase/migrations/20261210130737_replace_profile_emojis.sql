/*
# Replace profile emoji set

1. Purpose
- Replace the original nine profile emoji choices with the five newly supplied pixel-art emoji images.
- Keep the existing nickname emoji field and its separate cosmetic storage model.

2. Modified Tables
- `players.nickname_emoji`: continue storing one optional allowlisted key.
- Allowed values remain stable UI keys: `star`, `crown`, `cat`, `duck`, and `diamond`.
- Existing selections that refer to removed emoji are cleared to NULL so they cannot point to an unavailable image.

3. Data Safety
- No accounts, nicknames, balances, inventory, ranks, tickets, or authentication data are changed.
- Only removed cosmetic selections are reset.

4. Security
- Replace the database check constraint so unsupported emoji keys remain rejected at the database boundary.
- No new tables, policies, or permissions are introduced.

5. Important Notes
- The frontend maps these stable keys to the five bundled transparent PNG assets.
- NULL means that the player has no emoji selected.
*/

ALTER TABLE players
  DROP CONSTRAINT IF EXISTS players_nickname_emoji_check;

UPDATE players
SET nickname_emoji = NULL
WHERE nickname_emoji IS NOT NULL
  AND nickname_emoji NOT IN ('star', 'crown', 'cat', 'duck', 'diamond');

ALTER TABLE players
  ADD CONSTRAINT players_nickname_emoji_check
  CHECK (
    nickname_emoji IS NULL OR nickname_emoji IN ('star', 'crown', 'cat', 'duck', 'diamond')
  );