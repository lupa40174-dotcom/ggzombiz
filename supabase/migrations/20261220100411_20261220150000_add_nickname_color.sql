/*
# Add nickname color customization

1. Modified Tables
- `players.nickname_color`: optional nickname color key. Supported values are
  `green`, `yellow`, `blue`, `red`, `purple`, `gray`, `rainbow`; NULL means the
  default (white) nickname.

2. Application Behavior
- The nickname color is written by the game Edge Function in the same
  `update-profile` route that saves the avatar, frame and emoji.
- The game server validates subscription activity before saving a color:
  static colors require an active GGZOMBIX PLUS subscription or higher, and
  `rainbow` requires an active GGZOMBIX PREMIUM subscription or higher.
- NULL (white/default) is always allowed.

3. Security
- The column is only writable through the game Edge Function with a valid
  player token; the database CHECK rejects unsupported color keys even if a
  malformed request reaches the database.
- No balances, rank points, bans or authentication fields are changed.

4. Important Notes
- Existing players receive NULL and keep the default white nickname.
*/

ALTER TABLE players
  ADD COLUMN IF NOT EXISTS nickname_color text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'players_nickname_color_check'
      AND conrelid = 'public.players'::regclass
  ) THEN
    ALTER TABLE players
      ADD CONSTRAINT players_nickname_color_check
      CHECK (nickname_color IS NULL OR nickname_color IN ('green', 'yellow', 'blue', 'red', 'purple', 'gray', 'rainbow'));
  END IF;
END $$;
