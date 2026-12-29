-- Página de entrada das visitas vindas de IAs (tela "Visitas de IA").
-- Pode rodar mais de uma vez. O sync funciona antes e depois de rodar.
ALTER TABLE public.ga4_ai_sessions
  ADD COLUMN IF NOT EXISTS landing_page TEXT;
