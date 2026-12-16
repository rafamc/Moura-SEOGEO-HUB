-- Saúde dos conectores: sucesso/erro separados por conector (GA4 e Search Console).
-- Idempotente: pode rodar mais de uma vez sem quebrar.
ALTER TABLE public.google_oauth_connections
  ADD COLUMN IF NOT EXISTS ga4_last_ok_at  timestamptz,
  ADD COLUMN IF NOT EXISTS ga4_last_error  text,
  ADD COLUMN IF NOT EXISTS gsc_last_ok_at  timestamptz,
  ADD COLUMN IF NOT EXISTS gsc_last_error  text;

-- Ponto de partida: quem já sincronizou herda o last_synced_at atual.
UPDATE public.google_oauth_connections
SET ga4_last_ok_at = COALESCE(ga4_last_ok_at, last_synced_at),
    gsc_last_ok_at = COALESCE(gsc_last_ok_at, last_synced_at)
WHERE last_synced_at IS NOT NULL;
