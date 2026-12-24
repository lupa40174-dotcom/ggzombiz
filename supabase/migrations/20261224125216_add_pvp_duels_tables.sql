/*
# PvP-дуэли: таблицы матчей и участников

1. Новые таблицы
   - `pvp_duels`
     - `id` (uuid, primary key) — идентификатор матча.
     - `case_key` (text, not null) — кейс, который оба игрока открывают в матче.
     - `stake` (numeric, not null) — равная ставка каждого игрока (голда).
     - `status` (text, not null, default 'waiting') — 'waiting' (ожидание второго игрока/подтверждений), 'finished' (завершён).
     - `winner_id` (uuid, nullable) — победитель; NULL = ничья (ставки возвращены).
     - `pot` (numeric, not null, default 0) — банк матча на момент завершения.
     - `created_at`, `finished_at` (timestamptz).
   - `pvp_duel_participants`
     - `id` (uuid, primary key)
     - `duel_id` (uuid, not null, FK → pvp_duels ON DELETE CASCADE)
     - `player_id` (uuid, not null) — id игрока из players
     - `slot` (int, not null) — 1 или 2
     - `confirmed` (boolean, not null, default false) — подтвердил ли игрок ставку
     - `drop_value` (numeric, nullable) — стоимость выпавшего предмета
     - `drop_json` (jsonb, nullable) — серилизованное описание выпавшего предмета
     - `paid` (boolean, not null, default false) — списана ли ставка
     - `refunded` (boolean, not null, default false) — возвращена ли ставка при ничьей
     - `created_at` (timestamptz)
     - UNIQUE (duel_id, slot)
     - UNIQUE (duel_id, player_id)
2. Индексы
   - `pvp_duels (status, case_key, stake)` для поиска соперника по кейсу и ставке.
   - `pvp_duel_participants (player_id)` для истории и проверки участия.
3. Безопасность
   - RLS включён на обеих таблицах, доступ игрокам через таблицы НЕ выдаётся:
     все операции выполняет сервер игры под service_role (обход RLS).
   - Гранты: только service_role (SELECT, INSERT, UPDATE на обе таблицы).
   - Клиент получает состояние матча только через edge-функцию game.
4. Примечания
   - Никаких анонимных политик: таблицы не暴露ятся через Data API.
   - Статусы: 'waiting' — лобби, 'finished' — матч завершён.
   - drop_json хранит { name, value, rarity, reward_type } для отображения в UI.
*/

CREATE TABLE IF NOT EXISTS public.pvp_duels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_key text NOT NULL,
  stake numeric NOT NULL CHECK (stake > 0),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'finished')),
  winner_id uuid,
  pot numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.pvp_duel_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  duel_id uuid NOT NULL REFERENCES public.pvp_duels(id) ON DELETE CASCADE,
  player_id uuid NOT NULL,
  slot int NOT NULL CHECK (slot IN (1, 2)),
  confirmed boolean NOT NULL DEFAULT false,
  drop_value numeric,
  drop_json jsonb,
  paid boolean NOT NULL DEFAULT false,
  refunded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (duel_id, slot),
  UNIQUE (duel_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_pvp_duels_matchmaking
  ON public.pvp_duels (status, case_key, stake);

CREATE INDEX IF NOT EXISTS idx_pvp_duel_participants_player
  ON public.pvp_duel_participants (player_id);

ALTER TABLE public.pvp_duels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pvp_duel_participants ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.pvp_duels TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.pvp_duel_participants TO service_role;