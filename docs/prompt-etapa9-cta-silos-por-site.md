Etapa 9: CTA e silos por site (Gerador multicanal deixa de ser fixo no rafaelmoura.net).

Contexto (achado da Etapa 8, teste em produção 16/12):
- src/components/MultichannelGenerator.tsx tem CTA_META fixo (WhatsApp do Rafael,
  rafaelmoura.net/diagnostico-de-site-gratis/, /contato/orcamento/) e fallback de silo
  "Criação de Sites" + hub "/como-posso-te-ajudar/". No escopo da Aline, a pauta sai
  com o CTA do Rafael.
- Aline (fa770846-5145-431e-a22a-efb3624a8224) tem 0 silos: silos só são criados no
  cadastro de site novo (src/app/api/sites/onboard/route.ts:228, a partir de
  verticalDef.defaultSilos em src/lib/verticals/). Não há tela para criar/editar silo depois.
- O Sincronizar WordPress marca todas as categorias da Aline como "fora do vocabulário",
  porque o vocabulário controlado é o do rafaelmoura.net.
- Já existe sites.vertical_config (JSONB) — candidato natural para guardar os CTAs.

Objetivo (nesta ordem, uma tela por vez com print):
1. Dados: CTAs por site em sites.vertical_config.ctas (rótulo, URL, frase). Sem migration
   nova se der; se precisar, migration pequena e idempotente. Valores iniciais:
   rafaelmoura.net = os 3 CTAs atuais; Aline e Calibratec = vazio até eu preencher.
2. Silos por site: tela simples (em Dados & Marcos ou Silos & Pautas) para criar/editar
   silo (nome, slug, papel tráfego/autoridade, hub_url, regra de schema) e botão
   "Criar silos padrão da vertical" para sites que ficaram sem silo (caso da Aline).
3. Vocabulário controlado do Sincronizar WordPress vindo dos silos do próprio site.
4. Gerador multicanal lê silos e CTAs do site ativo. Sem CTA cadastrado: aviso
   "Cadastre um CTA para este site" em vez de usar o do rafaelmoura.net. Nada de
   fallback com dados de outro site.
5. Testar no Hub com a Aline: criar silos padrão, cadastrar 1 CTA, gerar 1 pauta e
   salvar em Ideias. Conferir que rafaelmoura.net continua igual.

Regras: typecheck (npx tsc --noEmit) e print antes de pedir o OK do commit.
Não publicar nada no WordPress da Aline.
