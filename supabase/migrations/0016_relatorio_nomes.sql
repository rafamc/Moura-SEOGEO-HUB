-- Nome de cada pessoa que recebe o relatório ({"email": "Nome"}). Só acrescenta uma coluna.
ALTER TABLE public.report_recipients
  ADD COLUMN IF NOT EXISTS names JSONB NOT NULL DEFAULT '{}'::jsonb;
