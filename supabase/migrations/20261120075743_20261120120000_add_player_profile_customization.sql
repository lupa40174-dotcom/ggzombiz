/*
# Add persistent player profile photo and rank frames

1. Modified Tables
- `players.avatar_data`: optional validated image data URL for the player's profile photo. It is limited in size so profile updates cannot create unbounded database rows.
- `players.profile_frame`: optional selected frame key. Supported values are `bronze`, `silver`, and `gold`; NULL means no frame is selected.

2. Application Behavior
- Profile photos and selected frames are written by the game Edge Function after validating the player's token, image type, size, and rank eligibility.
- Bronze frame is available from BRONZE I, silver from SILVER I, and gold from GOLD I.
- Removing a photo or frame is supported by sending NULL values through the same server route.

3. Security
- The custom-token game server remains the only intended write path for these profile fields.
- Database checks reject unsupported frame keys and oversized image data even if a malformed request reaches the database.
- Existing public player reads remain unchanged because leaderboard profiles are intentionally public.

4. Important Notes
- Existing players receive NULL values and keep all existing game data.
- The photo is stored as a compact data URL so the current token-based game can persist it without introducing a separate public file bucket.
- No balances, rank points, bans, or authentication fields are changed by this migration.
*/

ALTER TABLE players
  ADD COLUMN IF NOT EXISTS avatar_data text;

ALTER TABLE players
  ADD COLUMN IF NOT EXISTS profile_frame text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'players_avatar_data_size_check'
      AND conrelid = 'public.players'::regclass
  ) THEN
    ALTER TABLE players
      ADD CONSTRAINT players_avatar_data_size_check
      CHECK (avatar_data IS NULL OR char_length(avatar_data) <= 700000);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'players_profile_frame_check'
      AND conrelid = 'public.players'::regclass
  ) THEN
    ALTER TABLE players
      ADD CONSTRAINT players_profile_frame_check
      CHECK (profile_frame IS NULL OR profile_frame IN ('bronze', 'silver', 'gold'));
  END IF;
END $$;
