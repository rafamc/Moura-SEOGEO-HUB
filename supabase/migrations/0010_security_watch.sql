-- Vigia diário da Segurança: memória por site (como um wp_options do agendamento).
-- Uma linha por site: quando rodou, desde quando está fora do ar e avisos ainda não enviados.
CREATE TABLE IF NOT EXISTS public.security_watch (
  site_id UUID PRIMARY KEY REFERENCES public.sites(id) ON DELETE CASCADE,
  last_run_at TIMESTAMPTZ,
  last_complete_at TIMESTAMPTZ,
  down_since TIMESTAMPTZ,
  last_error TEXT,
  pending_events JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.security_watch ENABLE ROW LEVEL SECURITY;

-- Só admin lê. Quem grava é o servidor (service role), que não passa pelo RLS.
DROP POLICY IF EXISTS security_watch_admin_select ON public.security_watch;
CREATE POLICY security_watch_admin_select ON public.security_watch
  FOR SELECT TO authenticated USING (public.is_admin());
