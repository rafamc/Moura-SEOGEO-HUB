-- Etapa verticais: libera "midia_editorial" e "diretorio_marketplace" em sites.business_vertical.
-- Idempotente: pode rodar mais de uma vez sem quebrar.
ALTER TABLE public.sites DROP CONSTRAINT IF EXISTS sites_business_vertical_check;
ALTER TABLE public.sites
  ADD CONSTRAINT sites_business_vertical_check
  CHECK (business_vertical IN (
    'portfolio_senior',
    'clinica_especialista',
    'b2b_servicos_produtos',
    'midia_editorial',
    'diretorio_marketplace'
  ));
