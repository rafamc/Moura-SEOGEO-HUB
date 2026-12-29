-- Posição média diária do Search Console (usada no "antes e depois" dos marcos).
-- Aceita NULL: os dias gravados antes desta coluna ficam sem posição até o próximo sync.
ALTER TABLE public.gsc_daily_metrics
  ADD COLUMN IF NOT EXISTS position NUMERIC;
