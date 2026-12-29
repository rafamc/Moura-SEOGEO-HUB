-- Retenção dos dados do Google (promessa da seção 5 de /privacidade):
-- quando o cliente desconectou e quando as métricas foram apagadas.
-- Como dois campos personalizados no "post" do site. Não apaga nada.
ALTER TABLE public.sites
  ADD COLUMN IF NOT EXISTS google_disconnected_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS google_data_purged_at TIMESTAMPTZ;
