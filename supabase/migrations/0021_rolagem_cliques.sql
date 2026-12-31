-- Rolagem e cliques por página (Moura Conector 1.3), somados por dia.
-- Só cria uma tabela e duas funções novas. Não guarda IP, hora nem código de visitante.
CREATE TABLE IF NOT EXISTS public.page_reading (
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  path TEXT NOT NULL,
  device TEXT NOT NULL CHECK (device IN ('celular', 'computador')),
  -- visitas, rolagem, r25... A lista fica em src/lib/leitura.ts.
  metric TEXT NOT NULL,
  total INTEGER NOT NULL CHECK (total > 0),
  PRIMARY KEY (site_id, day, path, device, metric)
);

ALTER TABLE public.page_reading ENABLE ROW LEVEL SECURITY;

-- Só admin lê. Quem grava é o servidor (service role), que não passa pelo RLS.
DROP POLICY IF EXISTS page_reading_admin_select ON public.page_reading;
CREATE POLICY page_reading_admin_select ON public.page_reading
  FOR SELECT TO authenticated USING (public.is_admin());

-- Enviar o mesmo dia de novo não soma: fica o maior total.
CREATE OR REPLACE FUNCTION public.gravar_leitura(p_site UUID, p_linhas JSONB)
RETURNS VOID LANGUAGE sql SET search_path = '' AS $$
  INSERT INTO public.page_reading AS atual (site_id, day, path, device, metric, total)
  SELECT p_site, l.day, l.path, l.device, l.metric, max(l.total)
  FROM jsonb_to_recordset(p_linhas) AS l(day DATE, path TEXT, device TEXT, metric TEXT, total INTEGER)
  GROUP BY l.day, l.path, l.device, l.metric
  ON CONFLICT (site_id, day, path, device, metric)
  DO UPDATE SET total = GREATEST(atual.total, EXCLUDED.total);
$$;
REVOKE ALL ON FUNCTION public.gravar_leitura(UUID, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gravar_leitura(UUID, JSONB) TO service_role;

-- Totais por página e aparelho. Dia estranho fica fora da soma e aparece em "fora":
-- 100 visitas ou mais e 5 vezes o normal da página (com 7 dias ou mais de histórico),
-- ou mais cliques e rolagens do que visitas. Roda com a permissão de quem chama: vale o RLS.
CREATE OR REPLACE FUNCTION public.resumo_leitura(p_site UUID, p_de DATE)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH base AS (
    SELECT day, path, device, metric, total FROM public.page_reading WHERE site_id = p_site AND day >= p_de
  ), dias AS (
    SELECT path, device, day, coalesce(max(total) FILTER (WHERE metric = 'visitas'), 0) AS visitas, max(total) AS maior
    FROM base GROUP BY path, device, day
  ), normal AS (
    SELECT path, device, count(*) AS n, percentile_cont(0.5) WITHIN GROUP (ORDER BY visitas) AS mediana
    FROM dias GROUP BY path, device
  ), fora AS (
    SELECT d.path, d.device, d.day FROM dias d JOIN normal n USING (path, device)
    WHERE (n.n >= 7 AND d.visitas >= 100 AND d.visitas > 5 * n.mediana) OR d.maior > d.visitas + 20
  ), somas AS (
    SELECT b.path, b.device, b.metric, sum(b.total) AS total FROM base b
    WHERE NOT EXISTS (SELECT 1 FROM fora f WHERE f.path = b.path AND f.device = b.device AND f.day = b.day)
    GROUP BY b.path, b.device, b.metric
  )
  SELECT jsonb_build_object(
    'ultimo', (SELECT max(day) FROM base),
    'linhas', coalesce((SELECT jsonb_agg(to_jsonb(s)) FROM somas s), '[]'::jsonb),
    'fora', coalesce((SELECT jsonb_agg(to_jsonb(f)) FROM fora f), '[]'::jsonb)
  );
$$;
REVOKE ALL ON FUNCTION public.resumo_leitura(UUID, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resumo_leitura(UUID, DATE) TO authenticated, service_role;
