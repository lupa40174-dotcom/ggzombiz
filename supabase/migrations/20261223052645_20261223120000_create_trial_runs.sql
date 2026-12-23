/*
# Create Palace trial runs

1. New Tables
- `trial_runs` stores one active or completed Palace of Trials run per player.
- `player_id` identifies the owner and is unique while the latest run is retained.
- `stake` stores the server-validated starting gold amount.
- `level` stores the current floor from 1 through 5.
- `multiplier` stores the current floor coefficient.
- `safe_door` stores the server-selected safe door index for the current floor.
- `status` is `active`, `won`, or `lost`.
- `payout` stores the final reward paid after floor 5.
- `created_at`, `updated_at`, and `finished_at` record the run lifecycle.

2. Atomic server mutations
- `start_trial_run` checks the player's balance, prevents a second active run, deducts the stake, and chooses the first safe door atomically.
- `pick_trial_door` checks the active run, resolves the selected door, randomizes the next floor's safe door, and pays the final multiplier atomically.

3. Security
- RLS is enabled on `trial_runs` with no browser policies.
- Only `service_role` can access the table and execute the server-side functions.
- Client-supplied balance, multiplier, level, and safe-door values are never trusted.

4. Important notes
- The first five floors use coefficients 1.10, 1.20, 1.30, 1.45, and 1.60.
- Each floor has exactly two safe doors and one losing door.
*/

CREATE TABLE IF NOT EXISTS trial_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL UNIQUE REFERENCES players(id) ON DELETE CASCADE,
  stake numeric(12,2) NOT NULL CHECK (stake > 0),
  level integer NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 5),
  multiplier numeric(6,2) NOT NULL DEFAULT 1.10 CHECK (multiplier > 0),
  safe_door smallint NOT NULL CHECK (safe_door BETWEEN 0 AND 2),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'won', 'lost')),
  payout numeric(12,2) NOT NULL DEFAULT 0 CHECK (payout >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE INDEX IF NOT EXISTS trial_runs_player_status_idx ON trial_runs (player_id, status);

ALTER TABLE trial_runs ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON trial_runs TO service_role;

CREATE OR REPLACE FUNCTION start_trial_run(p_player_id uuid, p_stake numeric)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_player players%ROWTYPE;
  v_run trial_runs%ROWTYPE;
BEGIN
  IF p_player_id IS NULL OR p_stake IS NULL OR p_stake < 1 OR p_stake > 100000 OR round(p_stake, 2) <> p_stake THEN
    RAISE EXCEPTION 'Некорректная ставка.';
  END IF;

  SELECT * INTO v_player FROM players WHERE id = p_player_id FOR UPDATE;
  IF v_player.id IS NULL THEN
    RAISE EXCEPTION 'Игрок не найден.';
  END IF;

  IF EXISTS (SELECT 1 FROM trial_runs WHERE player_id = p_player_id AND status = 'active') THEN
    RAISE EXCEPTION 'Сначала завершите текущий забег.';
  END IF;

  IF v_player.gold < p_stake THEN
    RAISE EXCEPTION 'Недостаточно голды для ставки.';
  END IF;

  UPDATE players SET gold = gold - p_stake WHERE id = p_player_id;

  INSERT INTO trial_runs (player_id, stake, level, multiplier, safe_door, status, payout)
  VALUES (p_player_id, p_stake, 1, 1.10, floor(random() * 3)::smallint, 'active', 0)
  RETURNING * INTO v_run;

  RETURN to_jsonb(v_run);
END;
$$;

CREATE OR REPLACE FUNCTION pick_trial_door(p_player_id uuid, p_door smallint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_run trial_runs%ROWTYPE;
  v_next_multiplier numeric(6,2);
  v_payout numeric(12,2);
BEGIN
  IF p_player_id IS NULL OR p_door IS NULL OR p_door NOT BETWEEN 0 AND 2 THEN
    RAISE EXCEPTION 'Некорректная дверь.';
  END IF;

  SELECT * INTO v_run FROM trial_runs WHERE player_id = p_player_id AND status = 'active' FOR UPDATE;
  IF v_run.id IS NULL THEN
    RAISE EXCEPTION 'Активный забег не найден.';
  END IF;

  IF p_door <> v_run.safe_door THEN
    UPDATE trial_runs
    SET status = 'lost', updated_at = now(), finished_at = now()
    WHERE id = v_run.id
    RETURNING * INTO v_run;
    RETURN to_jsonb(v_run);
  END IF;

  IF v_run.level = 5 THEN
    v_payout := round(v_run.stake * v_run.multiplier, 2);
    UPDATE players SET gold = gold + v_payout WHERE id = p_player_id;
    UPDATE trial_runs
    SET status = 'won', payout = v_payout, updated_at = now(), finished_at = now()
    WHERE id = v_run.id
    RETURNING * INTO v_run;
    RETURN to_jsonb(v_run);
  END IF;

  v_next_multiplier := CASE v_run.level + 1
    WHEN 2 THEN 1.20
    WHEN 3 THEN 1.30
    WHEN 4 THEN 1.45
    WHEN 5 THEN 1.60
  END;

  UPDATE trial_runs
  SET level = level + 1,
      multiplier = v_next_multiplier,
      safe_door = floor(random() * 3)::smallint,
      updated_at = now()
  WHERE id = v_run.id
  RETURNING * INTO v_run;

  RETURN to_jsonb(v_run);
END;
$$;

REVOKE EXECUTE ON FUNCTION start_trial_run(uuid, numeric) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION pick_trial_door(uuid, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION start_trial_run(uuid, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION pick_trial_door(uuid, smallint) TO service_role;