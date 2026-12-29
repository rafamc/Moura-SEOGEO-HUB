-- Visitas de robôs de IA (GPTBot, ClaudeBot...), somadas por hora.
-- Só cria uma tabela nova. Não guarda IP: ele serve para conferir o robô e é descartado.
CREATE TABLE IF NOT EXISTS public.ai_bot_visits (
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  hour TIMESTAMPTZ NOT NULL,
  bot TEXT NOT NULL,
  path TEXT NOT NULL,
  status SMALLINT NOT NULL,
  -- log = CSV da hospedagem; conector = plugin Moura Conector.
  source TEXT NOT NULL CHECK (source IN ('log', 'conector')),
  -- sim = o IP está na lista oficial da empresa; nao = não está; sem_lista = não deu para conferir.
  verified TEXT NOT NULL CHECK (verified IN ('sim', 'nao', 'sem_lista')),
  hits INTEGER NOT NULL CHECK (hits > 0),
  last_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (site_id, hour, bot, path, status, source, verified)
);

ALTER TABLE public.ai_bot_visits ENABLE ROW LEVEL SECURITY;

-- Só admin lê. Quem grava é o servidor (service role), que não passa pelo RLS.
DROP POLICY IF EXISTS ai_bot_visits_admin_select ON public.ai_bot_visits;
CREATE POLICY ai_bot_visits_admin_select ON public.ai_bot_visits
  FOR SELECT TO authenticated USING (public.is_admin());
