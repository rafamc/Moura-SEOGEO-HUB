-- Moura Conector: a lista de plugins e temas que cada site WordPress envia ao Hub.
-- Só cria tabelas novas. Não altera nem apaga nada que já existe.

-- A chave de cada site. Guarda só o hash, como as senhas no wp_users:
-- nem quem abrir o banco consegue ler a chave original.
CREATE TABLE IF NOT EXISTS public.site_connectors (
  site_id UUID PRIMARY KEY REFERENCES public.sites(id) ON DELETE CASCADE,
  key_hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  last_received_at TIMESTAMPTZ,
  connector_version TEXT
);

-- A última lista recebida. Uma linha por site: cada envio substitui o anterior.
CREATE TABLE IF NOT EXISTS public.site_inventory (
  site_id UUID PRIMARY KEY REFERENCES public.sites(id) ON DELETE CASCADE,
  received_at TIMESTAMPTZ NOT NULL,
  wp_version TEXT,
  items JSONB NOT NULL
);

-- Respostas da base de falhas (WPVulnerability), como um transient do WordPress.
-- Vale para todos os sites: não guarda qual site usa qual plugin.
CREATE TABLE IF NOT EXISTS public.vuln_cache (
  kind TEXT NOT NULL CHECK (kind IN ('plugin', 'theme')),
  slug TEXT NOT NULL,
  in_database BOOLEAN NOT NULL,
  vulnerabilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  etag TEXT,
  checked_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (kind, slug)
);

ALTER TABLE public.site_connectors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vuln_cache ENABLE ROW LEVEL SECURITY;

-- Só admin lê. Quem grava é o servidor (service role), que não passa pelo RLS.
DROP POLICY IF EXISTS site_connectors_admin_select ON public.site_connectors;
CREATE POLICY site_connectors_admin_select ON public.site_connectors
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS site_inventory_admin_select ON public.site_inventory;
CREATE POLICY site_inventory_admin_select ON public.site_inventory
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS vuln_cache_admin_select ON public.vuln_cache;
CREATE POLICY vuln_cache_admin_select ON public.vuln_cache
  FOR SELECT TO authenticated USING (public.is_admin());
