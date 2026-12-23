/*
# Fix variable mismatch in record_case_opening

The previous version selected into an undeclared variable (v_best_count instead of
v_best), which failed at runtime. This re-creates the function with the correct
variable name. Behavior is otherwise unchanged.
*/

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

  SELECT key INTO v_best FROM jsonb_each_text(v_counts) AS t(key, value)
  ORDER BY value::int DESC, key ASC
  LIMIT 1;

  UPDATE player_stats
  SET case_open_counts = v_counts,
      favorite_case_key = v_best,
      updated_at = now()
  WHERE player_id = p_player_id;
END;
$$;
