-- Registro de leads: quem procurou o site e em que etapa está.
-- Só cria tabelas e funções novas. Não altera nem apaga nada que já existe.

-- Liga/desliga por site, conforme o plano do cliente. Sem linha aqui = desligado.
CREATE TABLE IF NOT EXISTS public.lead_settings (
  site_id UUID PRIMARY KEY REFERENCES public.sites(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  -- minimo: só nome, contato, etapa, origem e datas (padrão, e o único aceitável em site de saúde).
  mode TEXT NOT NULL DEFAULT 'minimo' CHECK (mode IN ('minimo', 'completo')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  -- Código sorteado no WordPress: reenviar o mesmo lead não duplica. Vazio no registro manual.
  external_id UUID,
  source TEXT NOT NULL CHECK (source IN ('formulario', 'whatsapp', 'telefone', 'indicacao', 'outro')),
  stage TEXT NOT NULL DEFAULT 'contato' CHECK (stage IN ('contato', 'proposta', 'fechou', 'perdeu')),
  name TEXT CHECK (char_length(name) <= 200),
  phone TEXT CHECK (char_length(phone) <= 60),
  email TEXT CHECK (char_length(email) <= 254),
  company TEXT CHECK (char_length(company) <= 200),
  message TEXT CHECK (char_length(message) <= 4000),
  note TEXT CHECK (char_length(note) <= 1000),
  page_path TEXT CHECK (char_length(page_path) <= 300),
  -- O formulário foi preenchido, mas o e-mail do site não saiu.
  mail_failed BOOLEAN NOT NULL DEFAULT FALSE,
  arrived_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Preenchido = os dados pessoais já foram apagados; a linha só serve para contar.
  anonymized_at TIMESTAMPTZ,
  UNIQUE (site_id, external_id),
  CHECK (anonymized_at IS NOT NULL OR (name IS NOT NULL AND (phone IS NOT NULL OR email IS NOT NULL)))
);
CREATE INDEX IF NOT EXISTS leads_site_arrived_idx ON public.leads (site_id, arrived_at DESC);

CREATE TABLE IF NOT EXISTS public.lead_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  stage TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lead_events_lead_idx ON public.lead_events (lead_id, at);

-- Prova de que a limpeza dos 12 meses rodou. Uma linha só, sem dado pessoal.
CREATE TABLE IF NOT EXISTS public.lead_cleanup (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  last_run_at TIMESTAMPTZ NOT NULL,
  last_count INTEGER NOT NULL
);

ALTER TABLE public.lead_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_cleanup ENABLE ROW LEVEL SECURITY;

-- Só admin vê e edita. O Conector grava pelo servidor (service role), que não passa pelo RLS.
DROP POLICY IF EXISTS lead_settings_admin ON public.lead_settings;
CREATE POLICY lead_settings_admin ON public.lead_settings
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS leads_admin ON public.leads;
CREATE POLICY leads_admin ON public.leads
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS lead_events_admin_select ON public.lead_events;
CREATE POLICY lead_events_admin_select ON public.lead_events
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS lead_cleanup_admin_select ON public.lead_cleanup;
CREATE POLICY lead_cleanup_admin_select ON public.lead_cleanup
  FOR SELECT TO authenticated USING (public.is_admin());

-- Última trava do modo mínimo: mesmo que o texto chegue até aqui, ele não é gravado.
CREATE OR REPLACE FUNCTION public.proteger_lead()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  -- FOR SHARE: se o modo estiver mudando neste instante, espera e lê o modo já trocado.
  PERFORM 1 FROM public.lead_settings s WHERE s.site_id = NEW.site_id AND s.mode = 'completo' FOR SHARE;
  IF NOT FOUND THEN
    NEW.company := NULL;
    NEW.message := NULL;
    NEW.note := NULL;
    NEW.page_path := NULL;
  END IF;
  -- A limpeza da troca de modo não é movimento do contato: a contagem dos 12 meses segue de onde estava.
  IF TG_OP = 'UPDATE' AND current_setting('leads.troca_de_modo', TRUE) = 'sim' THEN
    NEW.updated_at := OLD.updated_at;
  ELSE
    NEW.updated_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS leads_proteger ON public.leads;
CREATE TRIGGER leads_proteger BEFORE INSERT OR UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.proteger_lead();

-- Site no modo mínimo: apaga o que só o completo guarda. Vai na mesma gravação do modo: ou muda tudo, ou nada.
CREATE OR REPLACE FUNCTION public.aplicar_modo_minimo()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM set_config('leads.troca_de_modo', 'sim', TRUE);
  UPDATE public.leads
  SET company = NULL, message = NULL, note = NULL, page_path = NULL
  WHERE site_id = NEW.site_id
    AND (company IS NOT NULL OR message IS NOT NULL OR note IS NOT NULL OR page_path IS NOT NULL);
  PERFORM set_config('leads.troca_de_modo', '', TRUE);
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS lead_settings_modo_minimo ON public.lead_settings;
CREATE TRIGGER lead_settings_modo_minimo AFTER INSERT OR UPDATE ON public.lead_settings
  FOR EACH ROW WHEN (NEW.mode = 'minimo') EXECUTE FUNCTION public.aplicar_modo_minimo();

-- Histórico das etapas, sempre escrito pelo banco.
CREATE OR REPLACE FUNCTION public.anotar_etapa_lead()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.lead_events (lead_id, stage, at) VALUES (NEW.id, NEW.stage, NEW.arrived_at);
  ELSIF NEW.stage IS DISTINCT FROM OLD.stage THEN
    INSERT INTO public.lead_events (lead_id, stage) VALUES (NEW.id, NEW.stage);
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS leads_anotar_etapa ON public.leads;
CREATE TRIGGER leads_anotar_etapa AFTER INSERT OR UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.anotar_etapa_lead();

REVOKE ALL ON FUNCTION public.proteger_lead() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.aplicar_modo_minimo() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.anotar_etapa_lead() FROM PUBLIC, anon, authenticated;

-- LGPD: 12 meses sem movimento, saem os dados pessoais. Ficam origem, etapa e datas.
CREATE OR REPLACE FUNCTION public.limpar_leads_antigos()
RETURNS INTEGER LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  limpos INTEGER;
BEGIN
  UPDATE public.leads
  SET name = NULL, phone = NULL, email = NULL, company = NULL, message = NULL, note = NULL,
      page_path = NULL, anonymized_at = NOW()
  WHERE anonymized_at IS NULL AND updated_at < NOW() - INTERVAL '12 months';
  GET DIAGNOSTICS limpos = ROW_COUNT;
  -- Na mesma transação: se a limpeza falhar, a data não avança.
  INSERT INTO public.lead_cleanup (id, last_run_at, last_count) VALUES (TRUE, NOW(), limpos)
  ON CONFLICT (id) DO UPDATE SET last_run_at = EXCLUDED.last_run_at, last_count = EXCLUDED.last_count;
  RETURN limpos;
END;
$$;
REVOKE ALL ON FUNCTION public.limpar_leads_antigos() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.limpar_leads_antigos() TO service_role;
