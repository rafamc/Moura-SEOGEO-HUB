-- ============================================================================
-- 0003_seed_pilots.sql
-- Idempotent seed for the 3 production pilot cases:
--   1. rafaelmoura.net     (portfolio_senior)
--   2. alinefrancis.com.br (clinica_especialista)
--   3. calibratec.net.br   (b2b_servicos_produtos)
-- ============================================================================

INSERT INTO public.sites (
  slug,
  name,
  domain,
  site_type,
  business_vertical,
  wp_rest_url,
  brand_regex,
  ga4_measurement_id,
  ga4_property_id,
  gsc_site_url,
  commercial_alarm_text,
  ga4_checklist,
  cadence_days
)
VALUES
  (
    'rafaelmoura.net',
    'Rafael Moura Digital',
    'https://rafaelmoura.net',
    'proprio',
    'portfolio_senior',
    'https://rafaelmoura.net/wp-json/wp/v2',
    'rafael\s*moura|moura\s*digital',
    'G-8HJYSW6PN6',
    '274386446',
    'https://rafaelmoura.net/',
    'Verificar preço em /manutencao-wordpress/ (R$ 297 no ar vs. R$ 650/1.180/1.600 vigentes) e confirmar disparo do GA4 na home.',
    '[
      {"key":"clique_whatsapp_key_event","label":"clique_whatsapp marcado como evento-chave no GA4","checked":false,"note":"Validar em GA4 → Administrador → Eventos principais."},
      {"key":"robot_hostname_filter","label":"Filtro de robôs e hostname ativo no GA4","checked":false,"note":"Evita inflar eventos com bots ou ambiente local."},
      {"key":"ga4_gtm_home_firing","label":"GA4 / GTM disparando na home para visitantes deslogados","checked":false,"note":"Auditoria inicial detectou apenas Burst Statistics na home."},
      {"key":"manual_commercial_primary","label":"Painel Comercial segue como fonte primária de contatos","checked":true,"note":"Regra da Ficha SITE."}
    ]'::jsonb,
    'ter,qui'
  ),
  (
    'alinefrancis.com.br',
    'Aline Francis — Terapia & Especialista',
    'https://alinefrancis.com.br',
    'cliente',
    'clinica_especialista',
    'https://alinefrancis.com.br/wp-json/wp/v2',
    'aline\s*francis',
    NULL,
    NULL,
    'https://alinefrancis.com.br/',
    NULL,
    '[
      {"key":"clique_whatsapp_key_event","label":"Evento de contato/agendamento marcado como evento-chave no GA4","checked":false},
      {"key":"robot_hostname_filter","label":"Filtro de robôs e hostname ativo no GA4","checked":false}
    ]'::jsonb,
    'qua'
  ),
  (
    'calibratec.net.br',
    'Calibratec — Calibração & Serviços Técnicos B2B',
    'https://calibratec.net.br',
    'cliente',
    'b2b_servicos_produtos',
    'https://calibratec.net.br/wp-json/wp/v2',
    'calibratec',
    NULL,
    NULL,
    'https://calibratec.net.br/',
    NULL,
    '[
      {"key":"clique_whatsapp_key_event","label":"Evento de pedido de cotação/WhatsApp marcado como evento-chave no GA4","checked":false},
      {"key":"robot_hostname_filter","label":"Filtro de robôs e hostname ativo no GA4","checked":false}
    ]'::jsonb,
    'qua'
  )
ON CONFLICT (slug) DO UPDATE
SET business_vertical = EXCLUDED.business_vertical,
    name = EXCLUDED.name,
    domain = EXCLUDED.domain,
    updated_at = NOW();

-- Historical milestones for rafaelmoura.net (idempotent by site_id + event_date + title)
INSERT INTO public.site_annotations (site_id, event_date, category, title, description, impact_note)
SELECT s.id, v.event_date, v.category, v.title, v.description, v.impact_note
FROM public.sites s
CROSS JOIN (
  VALUES
    ('2026-08-19', 'coleta', 'Bloqueio AIOS sobre Burst e purge LiteSpeed', 'Firewall AIOS bloqueou rotas admin-ajax do Burst e purge do LiteSpeed.', 'Queda artificial de hits: validar ruído de coleta antes de concluir queda de conteúdo.'),
    ('2026-10-26', 'layout', 'Troca do Hero da Home', 'Alteração proposital de copy/layout do hero no ar para medir impacto em conversão.', 'Comparar clique_whatsapp antes e depois de 26/10.'),
    ('2026-11-16', 'seo', '54 regras 301 aplicadas (/slug/ → /blog/slug/)', 'Redirecionamentos 301 aplicados no .htaccess com teste 54/54 (1 salto → 200).', 'Série histórica deve normalizar URLs antigas via url_aliases.'),
    ('2026-12-20', 'migracao', 'Previsão de lançamento do site novo', 'Substituição do tema Salient/WPBakery pelo novo site Elementor/PixelPierNYC.', 'Garantir as 54 regras 301 ativas no mesmo dia e limpar cache LiteSpeed.')
) AS v(event_date, category, title, description, impact_note)
WHERE s.slug = 'rafaelmoura.net'
  AND NOT EXISTS (
    SELECT 1 FROM public.site_annotations a
    WHERE a.site_id = s.id AND a.event_date = v.event_date AND a.title = v.title
  );

-- Explicit non-merged redirect alias for rafaelmoura.net
INSERT INTO public.url_aliases (site_id, old_path, new_path, merge_metrics, note)
SELECT s.id, '/lancei-site-agora-importancia-manutencao/', '/blog/importancia-manutencao-site-planos-cuidado/', FALSE,
       'Intenção distinta no GSC ("como vender manutenção de site") — manter separado.'
FROM public.sites s
WHERE s.slug = 'rafaelmoura.net'
ON CONFLICT (site_id, old_path) DO NOTHING;
