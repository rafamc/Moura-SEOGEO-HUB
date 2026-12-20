-- Etapa post types por site: o Hub passa a sincronizar também páginas e CPTs (ex.: "servico").
-- Idempotente: pode rodar mais de uma vez sem quebrar.

-- Quais post types do WordPress cada site sincroniza (padrão: só "post", como era antes).
ALTER TABLE public.sites
  ADD COLUMN IF NOT EXISTS sync_post_types JSONB NOT NULL DEFAULT '["post"]'::jsonb;

-- De qual post type veio cada item. Tudo que já existe é "post".
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS post_type TEXT NOT NULL DEFAULT 'post';

CREATE INDEX IF NOT EXISTS posts_site_post_type_idx
  ON public.posts (site_id, post_type);
