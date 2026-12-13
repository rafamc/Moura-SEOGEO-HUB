-- ============================================================================
-- 0001_initial_schema.sql
-- Moura SEO/GEO Hub — PostgreSQL / Supabase Production Schema
-- Multi-tenant by site_id with business_vertical and idempotent audit UPSERT
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Identity & Access (Supabase Auth + Profiles + Site Membership)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'client' CHECK (role IN ('admin', 'client')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  domain TEXT NOT NULL,
  site_type TEXT NOT NULL DEFAULT 'cliente' CHECK (site_type IN ('proprio', 'cliente')),
  business_vertical TEXT NOT NULL DEFAULT 'b2b_servicos_produtos'
    CHECK (business_vertical IN ('portfolio_senior', 'clinica_especialista', 'b2b_servicos_produtos')),
  vertical_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  wp_rest_url TEXT,
  brand_regex TEXT NOT NULL DEFAULT '',
  ga4_measurement_id TEXT,
  ga4_property_id TEXT,
  gsc_site_url TEXT,
  looker_embed_url TEXT,
  commercial_alarm_text TEXT,
  ga4_checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  cadence_days TEXT NOT NULL DEFAULT 'ter,qui',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.site_members (
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  access_level TEXT NOT NULL DEFAULT 'viewer' CHECK (access_level IN ('viewer', 'editor')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (site_id, user_id)
);

-- ----------------------------------------------------------------------------
-- 2. Encrypted Google OAuth 2.0 Connections (Server-only, NO client RLS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.google_oauth_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID UNIQUE NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  connected_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  google_email TEXT NOT NULL,
  encrypted_refresh_token TEXT NOT NULL,
  scopes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  status TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'revoked', 'error')),
  last_error TEXT,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. Editorial Architecture, Content Inventory & Governance
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.silos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('trafego', 'autoridade')),
  hub_url TEXT,
  schema_rule TEXT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (site_id, slug)
);

CREATE TABLE IF NOT EXISTS public.posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  wp_id INTEGER,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  published_at TEXT NOT NULL,
  silo_id UUID REFERENCES public.silos(id) ON DELETE SET NULL,
  wp_categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  wp_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  out_of_vocab BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'published',
  synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (site_id, slug)
);

CREATE TABLE IF NOT EXISTS public.editorial_pautas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  silo_id UUID REFERENCES public.silos(id) ON DELETE SET NULL,
  target_query TEXT,
  status TEXT NOT NULL DEFAULT 'ideia' CHECK (status IN ('ideia', 'planejada', 'em_producao', 'publicada')),
  scheduled_date TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.site_annotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  event_date TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('coleta', 'layout', 'seo', 'migracao', 'comercial', 'conteudo')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  impact_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.url_aliases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  old_path TEXT NOT NULL,
  new_path TEXT NOT NULL,
  merge_metrics BOOLEAN NOT NULL DEFAULT TRUE,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (site_id, old_path)
);

CREATE TABLE IF NOT EXISTS public.target_queries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  query TEXT NOT NULL,
  silo_id UUID REFERENCES public.silos(id) ON DELETE SET NULL,
  target_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (site_id, query)
);

CREATE TABLE IF NOT EXISTS public.whatsapp_objections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  objection TEXT NOT NULL,
  silo_id UUID REFERENCES public.silos(id) ON DELETE SET NULL,
  frequency INTEGER NOT NULL DEFAULT 1,
  pauta_idea TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.controlled_taxonomy (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('category', 'tag')),
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  silo_id UUID REFERENCES public.silos(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (site_id, type, slug)
);

-- ----------------------------------------------------------------------------
-- 4. SEO & GEO Audit Engine (with Idempotent UNIQUE(site_id, stable_id))
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'site_core' CHECK (mode IN ('sitemap_crawl', 'site_core', 'single_url')),
  urls_scanned INTEGER NOT NULL DEFAULT 0,
  score_seo INTEGER,
  score_geo INTEGER,
  score_conversao INTEGER,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  stable_id TEXT NOT NULL,
  area TEXT NOT NULL DEFAULT 'seo' CHECK (area IN ('seo', 'geo', 'conversao')),
  vertical_rule_key TEXT,
  severity TEXT NOT NULL CHECK (severity IN ('critico', 'alto', 'medio', 'baixo')),
  category TEXT NOT NULL,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  details TEXT NOT NULL,
  recommendation TEXT,
  status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'em_correcao', 'resolvida')),
  source TEXT NOT NULL DEFAULT 'live',
  last_run_id UUID REFERENCES public.audit_runs(id) ON DELETE SET NULL,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (site_id, stable_id)
);

-- ----------------------------------------------------------------------------
-- 5. Integration Onboarding Tasks
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.integration_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  task_key TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('GA4', 'Search Console', 'Google Cloud', 'Looker Studio', 'WordPress')),
  severity TEXT NOT NULL CHECK (severity IN ('critico', 'alto', 'medio')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  recommended_action TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'em_correcao', 'resolvida')),
  auto_verified BOOLEAN NOT NULL DEFAULT FALSE,
  last_checked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (site_id, task_key)
);

-- ----------------------------------------------------------------------------
-- 6. Strict 10 Ficha SITE Metrics (GSC + GA4)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gsc_daily_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  metric_date TEXT NOT NULL,
  clicks INTEGER NOT NULL DEFAULT 0,
  impressions INTEGER NOT NULL DEFAULT 0,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.gsc_page_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  period_label TEXT NOT NULL DEFAULT 'current',
  period_start TEXT,
  period_end TEXT,
  page_path TEXT NOT NULL,
  clicks INTEGER NOT NULL DEFAULT 0,
  impressions INTEGER NOT NULL DEFAULT 0,
  ctr DOUBLE PRECISION NOT NULL DEFAULT 0,
  position DOUBLE PRECISION NOT NULL DEFAULT 0,
  is_first_impression BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.gsc_query_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  period_label TEXT NOT NULL DEFAULT 'current',
  query TEXT NOT NULL,
  clicks INTEGER NOT NULL DEFAULT 0,
  impressions INTEGER NOT NULL DEFAULT 0,
  ctr DOUBLE PRECISION NOT NULL DEFAULT 0,
  position DOUBLE PRECISION NOT NULL DEFAULT 0,
  is_brand BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.gsc_search_appearance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  period_label TEXT NOT NULL DEFAULT 'current',
  appearance_type TEXT NOT NULL,
  clicks INTEGER NOT NULL DEFAULT 0,
  impressions INTEGER NOT NULL DEFAULT 0,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.ga4_contact_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  period_label TEXT NOT NULL DEFAULT 'current',
  event_date TEXT NOT NULL,
  event_name TEXT NOT NULL,
  landing_page TEXT NOT NULL,
  event_count INTEGER NOT NULL DEFAULT 0,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.ga4_ai_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  period_label TEXT NOT NULL DEFAULT 'current',
  source_name TEXT NOT NULL,
  sessions INTEGER NOT NULL DEFAULT 0,
  contact_events INTEGER NOT NULL DEFAULT 0,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.import_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL,
  filename TEXT NOT NULL,
  rows_imported INTEGER NOT NULL DEFAULT 0,
  period_label TEXT NOT NULL DEFAULT 'current',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. Internal Agency Operations (Admin-Only via RLS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.outbound_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  segment_channel TEXT NOT NULL,
  identified_pain TEXT NOT NULL,
  diagnostic_url TEXT,
  diagnostic_markdown TEXT,
  status TEXT NOT NULL DEFAULT 'Mapeado'
    CHECK (status IN ('Mapeado', 'Diagnóstico Enviado', 'Em Negociação', 'Fechado', 'Pausado')),
  next_step TEXT,
  next_step_date TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.claude_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  achado_id TEXT NOT NULL UNIQUE,
  veredito TEXT NOT NULL CHECK (veredito IN ('util', 'ja_sabia', 'ruido', 'falso')),
  nota TEXT NOT NULL DEFAULT '',
  source_generated_at TEXT,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.claude_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID REFERENCES public.sites(id) ON DELETE SET NULL,
  dominio TEXT NOT NULL,
  acao TEXT NOT NULL,
  action_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'em_andamento', 'concluida')),
  dedupe_key TEXT NOT NULL UNIQUE,
  source_generated_at TEXT,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.claude_bridge_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  direction TEXT NOT NULL CHECK (direction IN ('export', 'import')),
  filename TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  summary_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 8. Helpful Indexes & Auth Profile Sync Trigger
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_posts_site_id ON public.posts(site_id);
CREATE INDEX IF NOT EXISTS idx_audit_findings_site_status ON public.audit_findings(site_id, status);
CREATE INDEX IF NOT EXISTS idx_gsc_daily_site_demo ON public.gsc_daily_metrics(site_id, is_demo, metric_date);
CREATE INDEX IF NOT EXISTS idx_gsc_page_site_period ON public.gsc_page_metrics(site_id, period_label, is_demo);
CREATE INDEX IF NOT EXISTS idx_gsc_query_site_period ON public.gsc_query_metrics(site_id, period_label, is_demo);
CREATE INDEX IF NOT EXISTS idx_ga4_contact_site_period ON public.ga4_contact_events(site_id, period_label, is_demo);
CREATE INDEX IF NOT EXISTS idx_ga4_ai_site_period ON public.ga4_ai_sessions(site_id, period_label, is_demo);
CREATE INDEX IF NOT EXISTS idx_site_members_user ON public.site_members(user_id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(COALESCE(NEW.email, ''), '@', 1)),
    CASE
      WHEN LOWER(COALESCE(NEW.email, '')) IN ('ola@rafaelmoura.net', 'rafaelmoura@gmail.com') THEN 'admin'
      ELSE 'client'
    END
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- ============================================================================
-- 0002_rls_policies.sql
-- Moura SEO/GEO Hub — Row Level Security (Admin vs. Client isolation)
-- ============================================================================

-- Helper functions (SECURITY DEFINER avoids recursive RLS lookup on profiles)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_site_access(target_site_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.site_members
      WHERE site_id = target_site_id AND user_id = auth.uid()
    );
$$;

-- Enable RLS across ALL public tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.google_oauth_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.silos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_pautas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_annotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.url_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.target_queries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_objections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.controlled_taxonomy ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gsc_daily_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gsc_page_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gsc_query_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gsc_search_appearance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ga4_contact_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ga4_ai_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbound_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claude_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claude_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claude_bridge_imports ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 1. Profiles & Site Members
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "profiles_update_admin_only" ON public.profiles;
CREATE POLICY "profiles_update_admin_only" ON public.profiles
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "site_members_select_own_or_admin" ON public.site_members;
CREATE POLICY "site_members_select_own_or_admin" ON public.site_members
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "site_members_write_admin_only" ON public.site_members;
CREATE POLICY "site_members_write_admin_only" ON public.site_members
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 2. Sites (Client reads only assigned site_id; Admin manages all)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "sites_select_member_or_admin" ON public.sites;
CREATE POLICY "sites_select_member_or_admin" ON public.sites
  FOR SELECT USING (public.has_site_access(id));

DROP POLICY IF EXISTS "sites_write_admin_only" ON public.sites;
CREATE POLICY "sites_write_admin_only" ON public.sites
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 3. Google OAuth Connections (NO direct authenticated/anon policies!)
--    Accessed EXCLUSIVELY via server routes using SUPABASE_SERVICE_ROLE_KEY
--    after validating public.has_site_access(site_id).
-- ----------------------------------------------------------------------------
-- Intentionally zero policies on public.google_oauth_connections.

-- ----------------------------------------------------------------------------
-- 4. Client-Readable Site Data (Metrics, Audits, Annotations, Silos, Posts, Tasks)
--    SELECT: admin OR member of site_id
--    WRITE:  admin only
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'silos',
    'posts',
    'editorial_pautas',
    'site_annotations',
    'url_aliases',
    'target_queries',
    'whatsapp_objections',
    'controlled_taxonomy',
    'audit_runs',
    'audit_findings',
    'integration_tasks',
    'gsc_daily_metrics',
    'gsc_page_metrics',
    'gsc_query_metrics',
    'gsc_search_appearance',
    'ga4_contact_events',
    'ga4_ai_sessions',
    'import_logs'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "%s_select_access" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%s_select_access" ON public.%I FOR SELECT USING (public.has_site_access(site_id));',
      tbl, tbl
    );
    EXECUTE format('DROP POLICY IF EXISTS "%s_write_admin" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%s_write_admin" ON public.%I FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());',
      tbl, tbl
    );
  END LOOP;
END
$$;

-- ----------------------------------------------------------------------------
-- 5. Internal Agency Tables (Strict Admin-Only: Outbound & Claude Bridge)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'outbound_leads',
    'claude_evaluations',
    'claude_actions',
    'claude_bridge_imports'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "%s_admin_only" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%s_admin_only" ON public.%I FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());',
      tbl, tbl
    );
  END LOOP;
END
$$;


-- ============================================================================
-- 0003_seed_pilots.sql
-- Idempotent seed for the 3 production pilot cases:
--   1. rafaelmoura.net     (portfolio_senior)
--   2. alinefrancis.com.br (clinica_especialista)
--   3. calibratec.net.br   (b2b_servicos_produtos)
-- ============================================================================

INSERT INTO public.sites (
  slug,
  name,
  domain,
  site_type,
  business_vertical,
  wp_rest_url,
  brand_regex,
  ga4_measurement_id,
  ga4_property_id,
  gsc_site_url,
  commercial_alarm_text,
  ga4_checklist,
  cadence_days
)
VALUES
  (
    'rafaelmoura.net',
    'Rafael Moura Digital',
    'https://rafaelmoura.net',
    'proprio',
    'portfolio_senior',
    'https://rafaelmoura.net/wp-json/wp/v2',
    'rafael\s*moura|moura\s*digital',
    'G-8HJYSW6PN6',
    '274386446',
    'https://rafaelmoura.net/',
    'Verificar preço em /manutencao-wordpress/ (R$ 297 no ar vs. R$ 650/1.180/1.600 vigentes) e confirmar disparo do GA4 na home.',
    '[
      {"key":"clique_whatsapp_key_event","label":"clique_whatsapp marcado como evento-chave no GA4","checked":false,"note":"Validar em GA4 → Administrador → Eventos principais."},
      {"key":"robot_hostname_filter","label":"Filtro de robôs e hostname ativo no GA4","checked":false,"note":"Evita inflar eventos com bots ou ambiente local."},
      {"key":"ga4_gtm_home_firing","label":"GA4 / GTM disparando na home para visitantes deslogados","checked":false,"note":"Auditoria inicial detectou apenas Burst Statistics na home."},
      {"key":"manual_commercial_primary","label":"Painel Comercial segue como fonte primária de contatos","checked":true,"note":"Regra da Ficha SITE."}
    ]'::jsonb,
    'ter,qui'
  ),
  (
    'alinefrancis.com.br',
    'Aline Francis — Terapia & Especialista',
    'https://alinefrancis.com.br',
    'cliente',
    'clinica_especialista',
    'https://alinefrancis.com.br/wp-json/wp/v2',
    'aline\s*francis',
    NULL,
    NULL,
    'https://alinefrancis.com.br/',
    NULL,
    '[
      {"key":"clique_whatsapp_key_event","label":"Evento de contato/agendamento marcado como evento-chave no GA4","checked":false},
      {"key":"robot_hostname_filter","label":"Filtro de robôs e hostname ativo no GA4","checked":false}
    ]'::jsonb,
    'qua'
  ),
  (
    'calibratec.net.br',
    'Calibratec — Calibração & Serviços Técnicos B2B',
    'https://calibratec.net.br',
    'cliente',
    'b2b_servicos_produtos',
    'https://calibratec.net.br/wp-json/wp/v2',
    'calibratec',
    NULL,
    NULL,
    'https://calibratec.net.br/',
    NULL,
    '[
      {"key":"clique_whatsapp_key_event","label":"Evento de pedido de cotação/WhatsApp marcado como evento-chave no GA4","checked":false},
      {"key":"robot_hostname_filter","label":"Filtro de robôs e hostname ativo no GA4","checked":false}
    ]'::jsonb,
    'qua'
  )
ON CONFLICT (slug) DO UPDATE
SET business_vertical = EXCLUDED.business_vertical,
    name = EXCLUDED.name,
    domain = EXCLUDED.domain,
    updated_at = NOW();

-- Historical milestones for rafaelmoura.net (idempotent by site_id + event_date + title)
INSERT INTO public.site_annotations (site_id, event_date, category, title, description, impact_note)
SELECT s.id, v.event_date, v.category, v.title, v.description, v.impact_note
FROM public.sites s
CROSS JOIN (
  VALUES
    ('2026-08-19', 'coleta', 'Bloqueio AIOS sobre Burst e purge LiteSpeed', 'Firewall AIOS bloqueou rotas admin-ajax do Burst e purge do LiteSpeed.', 'Queda artificial de hits: validar ruído de coleta antes de concluir queda de conteúdo.'),
    ('2026-10-26', 'layout', 'Troca do Hero da Home', 'Alteração proposital de copy/layout do hero no ar para medir impacto em conversão.', 'Comparar clique_whatsapp antes e depois de 26/10.'),
    ('2026-11-16', 'seo', '54 regras 301 aplicadas (/slug/ → /blog/slug/)', 'Redirecionamentos 301 aplicados no .htaccess com teste 54/54 (1 salto → 200).', 'Série histórica deve normalizar URLs antigas via url_aliases.'),
    ('2026-12-20', 'migracao', 'Previsão de lançamento do site novo', 'Substituição do tema Salient/WPBakery pelo novo site Elementor/PixelPierNYC.', 'Garantir as 54 regras 301 ativas no mesmo dia e limpar cache LiteSpeed.')
) AS v(event_date, category, title, description, impact_note)
WHERE s.slug = 'rafaelmoura.net'
  AND NOT EXISTS (
    SELECT 1 FROM public.site_annotations a
    WHERE a.site_id = s.id AND a.event_date = v.event_date AND a.title = v.title
  );

-- Explicit non-merged redirect alias for rafaelmoura.net
INSERT INTO public.url_aliases (site_id, old_path, new_path, merge_metrics, note)
SELECT s.id, '/lancei-site-agora-importancia-manutencao/', '/blog/importancia-manutencao-site-planos-cuidado/', FALSE,
       'Intenção distinta no GSC ("como vender manutenção de site") — manter separado.'
FROM public.sites s
WHERE s.slug = 'rafaelmoura.net'
ON CONFLICT (site_id, old_path) DO NOTHING;
