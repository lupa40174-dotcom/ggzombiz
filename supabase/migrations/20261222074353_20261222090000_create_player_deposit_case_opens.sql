/*
# Таблица отметок открытия бонусных кейсов «За пополнение»

1. Новые таблицы
- `player_deposit_case_opens` — хранит время последнего открытия каждого бонусного кейса игроком:
  - `player_id` (uuid, внешний ключ на players, каскадное удаление)
  - `case_key` (text — ключ кейса, например deposit-100)
  - `opened_at` (timestamptz — время последнего открытия)
  - первичный ключ: (player_id, case_key)

2. Назначение
- Бонусные кейсы «За пополнение» открываются не за голду, а при условии пополнения
  за последние 24 часа. Эта таблица ограничивает частоту: один кейс — раз в 24 часа.
  Запись ведёт сервер (edge function), клиент таблицу не трогает.

3. Безопасность
- RLS включен. Политик для anon/authenticated нет: доступ через серверную роль.
- GRANT: только service_role (SELECT, INSERT, UPDATE) — edge function читает и пишет.
*/

CREATE TABLE IF NOT EXISTS player_deposit_case_opens (
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  case_key text NOT NULL,
  opened_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, case_key)
);

ALTER TABLE player_deposit_case_opens ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON player_deposit_case_opens TO service_role;
