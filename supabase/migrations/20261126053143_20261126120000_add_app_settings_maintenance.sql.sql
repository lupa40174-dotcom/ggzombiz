/*
# Add app settings table with maintenance mode flag

1. New Tables
- `app_settings`
  - `key` (text, primary key) — setting name, e.g. "maintenance"
  - `value` (jsonb, not null) — arbitrary setting payload, e.g. {"enabled": true}
  - `updated_at` (timestamptz) — last change time

2. Security
- Enable RLS on `app_settings`.
- Allow anon + authenticated to READ only (clients need to know the mode is on; no-auth style app).
- No write policies: only edge functions with service_role can change settings.

3. Data
- Seed the "maintenance" setting with {"enabled": false} so the flag always exists.
*/

CREATE TABLE IF NOT EXISTS app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "app_settings_public_read" ON app_settings;
CREATE POLICY "app_settings_public_read"
ON app_settings FOR SELECT
TO anon, authenticated
USING (true);

GRANT SELECT ON app_settings TO anon, authenticated;
GRANT ALL ON app_settings TO service_role;

INSERT INTO app_settings (key, value)
VALUES ('maintenance', '{"enabled": false}'::jsonb)
ON CONFLICT (key) DO NOTHING;
