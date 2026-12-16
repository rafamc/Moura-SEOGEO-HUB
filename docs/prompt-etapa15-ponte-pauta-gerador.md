Etapa 15: ponte pauta → Gerador multicanal (corrigir os atritos A1–A3 do piloto Aline).
Contexto: piloto da Etapa 14 em docs/etapa14-piloto-aline-atritos.md. Pauta de teste da Aline:
aed15d1e-ba80-49a9-9d69-8255c0fb0a85 (silo Transformação, 22/12).
Objetivo:
1. Botão "Gerar peças" em cada linha de pauta (e da Caixa de ideias) que preenche o Gerador com
   título, silo e consulta-alvo da pauta e rola até ele (A1). Com entrada em help-content.ts + HelpTooltip.
2. Silo do Gerador: começar vazio ("Selecionar silo...") e inferir pelo tema ao digitar, sem
   sobrescrever escolha manual (A2, B3). Rafael escreve a regra de inferência (5–10 linhas).
3. Slug/URL do Blog seguindo a estrutura real do site (Aline: posts na raiz, sem /blog/);
   URL de referência vazia não aparece no texto (A3).
Fora de escopo: salvar peças no banco (A4) e reescrever templates por silo (M1–M5) — ficam p/ Etapa 16.
Testar na Aline (fa770846-5145-431e-a22a-efb3624a8224) usando a pauta de teste.
Regras: typecheck e print antes do OK; não publicar nada nos WordPress dos clientes.
