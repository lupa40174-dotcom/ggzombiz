/*
# Add profile nickname emoji

1. Purpose
- Add an optional cosmetic emoji selection that appears next to a player's nickname.
- Keep the existing nickname text validation unchanged; the emoji is stored separately.

2. Modified Tables
- `players.nickname_emoji`: nullable text key for the selected profile emoji.
- Allowed values are the nine bundled asset keys: `star`, `crown`, `cat`, `duck`, `diamond`, `devil`, `sword`, `trophy`, and `planet`.
- NULL means that the player has no emoji selected.

3. Data Safety
- Existing players keep their current nickname and receive NULL for the new field.
- No balances, inventory, rank progress, authentication data, or existing profile images are changed.
- The field stores only an allowlisted asset key, never uploaded image data.

4. Security
- The current token-authenticated game Edge Function remains the write path for this field.
- A database check constraint rejects unsupported emoji keys if malformed data reaches the database.
- No new public table, RLS policy, or permission grant is introduced because this is a column on the existing `players` table.

5. Important Notes
- The frontend maps the stored key to bundled transparent PNG assets.
- Removing an emoji sends NULL and restores the normal nickname display.
*/

ALTER TABLE players
  ADD COLUMN IF NOT EXISTS nickname_emoji text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'players_nickname_emoji_check'
      AND conrelid = 'public.players'::regclass
  ) THEN
    ALTER TABLE players
      ADD CONSTRAINT players_nickname_emoji_check
      CHECK (
        nickname_emoji IS NULL OR nickname_emoji IN (
          'star', 'crown', 'cat', 'duck', 'diamond', 'devil', 'sword', 'trophy', 'planet'
        )
      );
  END IF;
END $$;