/*
# Ступенчатые тарифы и отмена подписки

1. Назначение
- Покупка тарифа теперь считается повышением уровня: PLUS -> PREMIUM -> MAX.
- Сервер хранит базовые цены 500, 900 и 1300 голды, а при повышении списывает
  только разницу между новым и уже купленным уровнем.
- После MAX покупка недоступна, а игрок может отменить активную подписку.

2. Изменения базы данных
- Новых таблиц и колонок нет: используются существующие `players.subscription_tier`
  и `players.subscription_until`.
- Добавлены две служебные функции: атомарная покупка повышения и отмена подписки.

3. Безопасность
- Функции доступны только `service_role`, который используется серверной game-функцией.
- Клиент не передаёт цену: функция сама определяет тариф, разницу цен, срок и баланс.
- Списание выполняется внутри одного UPDATE с проверкой достаточного баланса,
  поэтому параллельные запросы не могут перезаписать баланс устаревшим значением.
- Отмена не возвращает голду и очищает только данные подписки игрока.

4. Идемпотентность
- Функции создаются через CREATE OR REPLACE и повторный запуск миграции безопасен.
- Явный REVOKE закрывает RPC для anon и authenticated.
*/

CREATE OR REPLACE FUNCTION purchase_player_tariff(p_player_id uuid, p_tariff_key text)
RETURNS TABLE (success boolean, reason text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_tier text;
  v_current_until timestamptz;
  v_current_price numeric := 0;
  v_target_price numeric;
  v_target_rank integer;
  v_current_rank integer := -1;
  v_price numeric;
  v_base_time timestamptz;
  v_updated_id uuid;
BEGIN
  IF p_tariff_key = 'plus_silver' THEN
    v_target_price := 500;
    v_target_rank := 0;
  ELSIF p_tariff_key = 'plus_gold' THEN
    v_target_price := 900;
    v_target_rank := 1;
  ELSIF p_tariff_key = 'plus_platinum' THEN
    v_target_price := 1300;
    v_target_rank := 2;
  ELSE
    RETURN QUERY SELECT false, 'invalid_tariff';
    RETURN;
  END IF;

  SELECT subscription_tier, subscription_until
  INTO v_current_tier, v_current_until
  FROM players
  WHERE id = p_player_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'player_not_found';
    RETURN;
  END IF;

  IF v_current_until IS NOT NULL AND v_current_until > now() THEN
    IF v_current_tier = 'plus_silver' THEN
      v_current_price := 500;
      v_current_rank := 0;
    ELSIF v_current_tier = 'plus_gold' THEN
      v_current_price := 900;
      v_current_rank := 1;
    ELSIF v_current_tier = 'plus_platinum' THEN
      v_current_price := 1300;
      v_current_rank := 2;
    END IF;
  END IF;

  IF v_target_rank <= v_current_rank THEN
    RETURN QUERY SELECT false, 'not_an_upgrade';
    RETURN;
  END IF;

  v_price := v_target_price - v_current_price;
  v_base_time := CASE
    WHEN v_current_until IS NOT NULL AND v_current_until > now() THEN v_current_until
    ELSE now()
  END;

  UPDATE players
  SET gold = gold - v_price,
      subscription_tier = p_tariff_key,
      subscription_until = v_base_time + interval '30 days'
  WHERE id = p_player_id
    AND gold >= v_price
  RETURNING id INTO v_updated_id;

  IF v_updated_id IS NULL THEN
    RETURN QUERY SELECT false, 'insufficient_gold';
    RETURN;
  END IF;

  RETURN QUERY SELECT true, 'purchased';
END;
$$;

REVOKE EXECUTE ON FUNCTION purchase_player_tariff(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION purchase_player_tariff(uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION cancel_player_tariff(p_player_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated_id uuid;
BEGIN
  UPDATE players
  SET subscription_tier = NULL,
      subscription_until = NULL
  WHERE id = p_player_id
    AND subscription_tier IS NOT NULL
  RETURNING id INTO v_updated_id;

  RETURN v_updated_id IS NOT NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION cancel_player_tariff(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION cancel_player_tariff(uuid) TO service_role;
