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
