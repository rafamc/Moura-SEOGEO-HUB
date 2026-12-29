-- Checklist de medição e contatos: só as confirmações manuais de cada site.
-- Só cria uma tabela nova; não altera nem apaga nada.
-- item_key 'medicao_desde' guarda em confirmed_on a data a partir da qual a medição vale.
CREATE TABLE IF NOT EXISTS public.checklist_items (
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ok', 'na')),
  confirmed_on DATE NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (site_id, item_key)
);

-- Sem policy de propósito: só o servidor (service role) lê e grava.
ALTER TABLE public.checklist_items ENABLE ROW LEVEL SECURITY;
