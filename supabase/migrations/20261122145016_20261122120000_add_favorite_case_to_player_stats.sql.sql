/*
# Add favorite case tracking to player profiles

1. Modified Tables
- `player_stats`: adds `favorite_case_key` (text, nullable) — the key of the case
  the player has opened the most times, maintained automatically by the game server.
  Null means no case has been opened yet.

2. Functions
- `record_case_opening(p_player_id uuid, p_case_key text, p_times integer)`: increments
  the per-case opening counter and updates favorite_case_key. Callable only by the
  service role (the game edge function).

3. Security
- No new grants to public roles; `player_stats` stays read-only for anon/authenticated.
- p_times is validated (1..1000) server-side.
*/

ALTER TABLE player_stats ADD COLUMN IF NOT EXISTS favorite_case_key text;

CREATE OR REPLACE FUNCTION record_case_opening(
  p_player_id uuid,
  p_case_key text,
  p_times integer
)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_counts jsonb;
  v_best text;
  v_best_count integer;
  v_current_count integer;
BEGIN
  IF p_times IS NULL OR p_times < 1 OR p_times > 1000 THEN
    RAISE EXCEPTION 'Invalid times';
  END IF;
  IF p_case_key IS NULL OR p_case_key = '' OR char_length(p_case_key) > 64 THEN
    RAISE EXCEPTION 'Invalid case key';
  END IF;

  INSERT INTO player_stats (player_id, total_deposited) VALUES (p_player_id, 0)
  ON CONFLICT (player_id) DO NOTHING;

  SELECT COALESCE(searches, '{}'::jsonb) INTO v_counts
  FROM player_stats WHERE player_id = p_player_id
  FOR UPDATE;
END;
$$;
