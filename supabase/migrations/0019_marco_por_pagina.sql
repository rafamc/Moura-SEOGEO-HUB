-- Página ligada ao marco ("antes e depois" por página). NULL = marco do site inteiro.
-- Como um campo personalizado opcional no post. Só acrescenta uma coluna, não apaga nada.
ALTER TABLE public.site_annotations
  ADD COLUMN IF NOT EXISTS page_path TEXT;
