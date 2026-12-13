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
