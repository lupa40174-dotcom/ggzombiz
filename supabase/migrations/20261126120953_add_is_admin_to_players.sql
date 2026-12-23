/*
# Add administrator flag to players

1. Modified Tables
- `public.players`
- Adds `is_admin`, a boolean that marks whether a player may use administrator tools and bypass the maintenance screen.
- Existing players receive `false` so no account gains administrator access automatically.
- New players default to `false`.

2. Security
- This is an internal server-read flag. The browser cannot use it to grant itself access because all administrator actions remain checked by the server function.
- No new public table or browser access is added.

3. Data Safety
- The change is additive and preserves all existing player records and values.
*/

ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;
