-- Relatório mensal ao cliente: quem recebe, o que já saiu e quando você foi avisado.
-- Só cria tabelas novas; não altera nem apaga nada.
CREATE TABLE IF NOT EXISTS public.report_recipients (
  site_id UUID PRIMARY KEY REFERENCES public.sites(id) ON DELETE CASCADE,
  emails TEXT[] NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Uma linha por site e mês: é o que impede o mesmo relatório de sair duas vezes.
CREATE TABLE IF NOT EXISTS public.report_sends (
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  recipients TEXT[] NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (site_id, month)
);

CREATE TABLE IF NOT EXISTS public.report_notices (
  month TEXT PRIMARY KEY,
  notified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Sem policy de propósito: só o servidor (service role) lê e grava.
ALTER TABLE public.report_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_sends ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_notices ENABLE ROW LEVEL SECURITY;
