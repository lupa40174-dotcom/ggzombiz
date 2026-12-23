/*
# Подписка на тариф (GGZOMBIX PLUS) для игроков

1. Суть изменений (простыми словами)
- Игрок может купить тариф на 30 дней за голду: покупка списывает голду
  и активирует/продлевает подписку. Хранится у игрока, а не в памяти.
- Добавляются две колонки в `players`: какой тариф активен и до какого
  момента он действует. Дата окончания в будущем = подписка активна.

2. Изменённые таблицы
- `players`
  - `subscription_tier` (text, NULL): ключ активного тарифа — 'plus_silver' | 'plus_gold' | 'plus_platinum'. NULL = подписки нет.
  - `subscription_until` (timestamptz, NULL): момент окончания действия подписки.

3. Безопасность
- RLS уже включён на `players`; новых политик не требуется — чтение/запись
  этих колонок идут только через edge-функцию `game` с service_role.
- Гранты не меняются: anon/authenticated сохраняют текущие привилегии,
  новые колонки не открываются для записи клиентам.

4. Примечания
- Идемпотентность: колонки добавляются только если их нет (DO $$ блок).
- CHECK-ограничение на ключ тарифа защищает от мусорных значений.
- Покупка тарифа не даёт XP и не пишется в player_spending (по аналогии
  с покупкой PLUS-статуса в существующем обработчике).
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'players' AND column_name = 'subscription_tier'
  ) THEN
    ALTER TABLE players ADD COLUMN subscription_tier text;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'players' AND column_name = 'subscription_until'
  ) THEN
    ALTER TABLE players ADD COLUMN subscription_until timestamptz;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'players_subscription_tier_check'
  ) THEN
    ALTER TABLE players ADD CONSTRAINT players_subscription_tier_check
      CHECK (subscription_tier IN ('plus_silver', 'plus_gold', 'plus_platinum'));
  END IF;
END $$;
