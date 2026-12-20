-- Serviço aponta para o silo/pilar que o sustenta, SEM contar como post do silo.
-- Analogia WP: campo personalizado (ACF) "Silo de destino" no CPT, e não uma taxonomia.
-- Idempotente. posts.silo_id continua sendo só do blog; este campo é separado.
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS target_silo_id UUID REFERENCES public.silos(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS posts_target_silo_idx
  ON public.posts (target_silo_id);
