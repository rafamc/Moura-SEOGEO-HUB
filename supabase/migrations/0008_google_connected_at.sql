-- Data em que a conta Google foi conectada/reconectada (para avisar que o modo Teste expira em 7 dias).
-- Analogia WP: a "data de ativação da licença" do plugin, separada da "última vez que rodou".
-- Idempotente. SEM backfill de propósito: updated_at muda a cada sync e daria uma data falsa.
-- Conexões antigas ficam com NULL até a próxima (re)conexão.
ALTER TABLE public.google_oauth_connections
  ADD COLUMN IF NOT EXISTS connected_at timestamptz;
