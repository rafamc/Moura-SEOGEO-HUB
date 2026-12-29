-- Memória do vigia sobre o Moura Conector. Só acrescenta dois campos, não apaga nada.
-- watched_at: primeira comparação feita pelo vigia (ela só registra, sem mandar e-mail).
-- stopped_notified_at: quando avisou "Conector parado", para não repetir todo dia.
ALTER TABLE public.site_connectors
  ADD COLUMN IF NOT EXISTS watched_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS stopped_notified_at TIMESTAMPTZ;
