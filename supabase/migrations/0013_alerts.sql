-- Alertas de queda, contato parado e conexão: quais estão abertos em cada site.
-- Um campo a mais na "linha do wp_options" que o vigia já usa. Não apaga nada.
ALTER TABLE public.security_watch
  ADD COLUMN IF NOT EXISTS alerts JSONB NOT NULL DEFAULT '{}'::jsonb;
