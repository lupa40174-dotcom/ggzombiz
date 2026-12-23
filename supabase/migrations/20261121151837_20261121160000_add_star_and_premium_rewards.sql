/*
# Add star and Premium reward balances

1. Modified Tables
- `players`
  - Add `stars` (integer, default 0): the player's separate Telegram Stars balance.
- `loot_items`
  - Add `reward_type` (text, default `gold`): identifies normal gold items versus star and Telegram Premium rewards.
- `deal_tickets`
  - Extend `currency` to support `stars` for star withdrawal requests.

2. Reward Rules
- Star rewards are credited to `players.stars` and are not stored as sellable gold items.
- Telegram Premium rewards remain in `loot_items` with `reward_type = 'premium'` and are not sold as gold.
- Existing rows keep their current behavior as gold rewards.

3. Security
- Existing RLS remains enabled on all affected tables.
- Existing service-role grants remain the only write path used by the game Edge Function.
- No public write access is added.

4. Important Notes
- Existing player gold, inventory, and tickets are preserved.
- The new columns are additive and safe for existing records.
*/

ALTER TABLE players
  ADD COLUMN IF NOT EXISTS stars integer NOT NULL DEFAULT 0;

ALTER TABLE players
  DROP CONSTRAINT IF EXISTS players_stars_check;

ALTER TABLE players
  ADD CONSTRAINT players_stars_check CHECK (stars >= 0);

ALTER TABLE loot_items
  ADD COLUMN IF NOT EXISTS reward_type text NOT NULL DEFAULT 'gold';

ALTER TABLE loot_items
  DROP CONSTRAINT IF EXISTS loot_items_reward_type_check;

ALTER TABLE loot_items
  ADD CONSTRAINT loot_items_reward_type_check CHECK (reward_type IN ('gold', 'stars', 'premium'));

ALTER TABLE deal_tickets
  DROP CONSTRAINT IF EXISTS deal_tickets_currency_check;

ALTER TABLE deal_tickets
  ADD CONSTRAINT deal_tickets_currency_check CHECK (currency IN ('gold', 'rub', 'stars'));
