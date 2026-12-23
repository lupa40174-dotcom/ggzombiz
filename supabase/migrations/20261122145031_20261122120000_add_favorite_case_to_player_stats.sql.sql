/*
# Add favorite case tracking (per-case counters) to player profiles

1. Modified Tables
- `player_stats`: adds
  - `case_open_counts jsonb NOT NULL DEFAULT '{}'` — per-case opening counters,
    e.g. {"bomzh": 12, "velikiy": 3}. Only keys that were opened are present.
  - `favorite_case_key text` — the key of the most-opened case (ties go to the
    first key by name). Null while nothing was opened.

2. Functions
- `record_case_opening(p_player_id uuid, p_case_key text, p_times integer)`: locks the
  stats row, bumps the counter for p_case_key and recomputes favorite_case_key.
  Callable only by the service role (the game edge function).

3. Security
- No new grants for anon/authenticated: player_stats stays read-only for them.
- Inputs are validated server-side (times 1..1000, key length <= 64).
*/

ALTER TABLE player_stats ADD COLUMN IF NOT EXISTS case_open_counts jsonb NOT NULL DEFAULT '{}';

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
  v_best_count integer;
BEGIN
  IF p_times IS NULL OR p_times < 1 OR p_times > 1000 THEN
    RAISE EXCEPTION 'Invalid times';
  END IF;
  IF p_case_key IS NULL OR p_case_key = '' OR char_length(p_case_key) > 64 THEN
    RAISE EXCEPTION 'Invalid case key';
  END IF;

  INSERT INTO player_stats (player_id, total_deposited) VALUES (p_player_id, 0)
  ON CONFLICT (player_id) DO NOTHING;

  SELECT case_open_counts INTO v_counts
  FROM player_stats WHERE player_id = p_player_id
  FOR UPDATE;

  v_counts := jsonb_set(COALESCE(v_counts, '{}'::jsonb), ARRAY[p_case_key],
    to_jsonb(COALESCE((v_counts ->> p_case_key)::int, 0) + p_times));

  SELECT key INTO v_best_count FROM jsonb_each_text(v_counts) AS t(key, value)
  ORDER BY value::int DESC, key ASC
  LIMIT 1;

  UPDATE player_stats
  SET case_open_counts = v_counts,
      favorite_case_key = v_best_count,
      updated_at = now()
  WHERE player_id = p_player_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION record_case_opening(uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION record_case_opening(uuid, text, integer) TO service_role;
