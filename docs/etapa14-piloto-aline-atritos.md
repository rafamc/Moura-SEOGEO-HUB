# Etapa 14 — Piloto Aline: 1 pauta ponta a ponta (16/12/2026)

Site: alinefrancis.com.br (`fa770846-5145-431e-a22a-efb3624a8224`) · Hub local (localhost:3001).
Nada foi publicado no WordPress. A pauta ficou só no banco do Hub.

## O que foi feito
1. **Silos & Pautas → Nova pauta**
   - Título: "Por que mudar dói: como atravessar as fases de uma transformação pessoal"
   - Silo: Transformação · Data: 22/12/2026 (Ter) · Consulta-alvo: "fases da mudança pessoal"
   - Gravada: id `aed15d1e-ba80-49a9-9d69-8255c0fb0a85`, status `planejada`.
2. **Gerador multicanal** (tema redigitado, silo Transformação, CTA "Agendar uma conversa inicial")
   - Gerou Blog SEO+GEO (480 palavras), LinkedIn Nativo e Carrossel (7 slides).
   - CTA (WhatsApp da Aline) e paleta (#7A9E7E / #407946 / #2A2520 + Cormorant Garamond) aplicados certo.

## Atritos — o que trava (prioridade alta)
| # | Atrito | Onde |
|---|---|---|
| A1 | **Não existe ponte pauta → Gerador.** A linha da pauta não tem botão "Gerar peças"; é preciso redigitar o tema e escolher o silo de novo. O caminho inverso (Gerador → "Salvar em Ideias") existe. | `conteudo/page.tsx` (linha da pauta) + `MultichannelGenerator` (`initialTema` só vem de `?tema=`) |
| A2 | **Silo do Gerador não acompanha o tema digitado.** Fica em "Ansiedade" (1º da lista) mesmo com "transformação" no tema. Fácil gerar no silo errado sem perceber. | `MultichannelGenerator.tsx` (inferência só roda no sync de query params) |
| A3 | **Slug sugerido com `/blog/` mas os posts reais da Aline estão na raiz** (`/recomecar-apos-separacao/`). Também a "URL de referência" vazia vira `` `/blog/` `` no texto. | template do Blog no Gerador |
| A4 | **Peças geradas não ficam salvas nem ligadas à pauta.** Só "Copiar Markdown"; recarregou a página, perdeu. Consulta-alvo e notas da pauta não chegam ao Gerador. | Gerador / tabela de pautas |

## Atritos — o que incomoda (média)
| # | Atrito |
|---|---|
| M1 | Texto é o template da vertical **clínica genérica**, não do silo: fala de sono/apetite/sintomas, quando o silo Transformação (descrição: "mudança de padrões, recomeços") e os 4 posts dele são sobre **separação e recomeço**. |
| M2 | Título longo inserido literalmente em todo lugar: LinkedIn abre com `Muita gente pesquisa "Por que mudar dói: …"`; FAQ 1 = `O que mais pesa na decisão sobre "<título inteiro>"?` com resposta sobre frequência de sessões/reembolso (fora do tema); headline do slide 1 tem 72 caracteres. |
| M3 | LinkedIn repete "Se fizer sentido para você" duas linhas seguidas (frase-ponte + texto do CTA). |
| M4 | Link interno só para o hub do silo; não sugere os **posts irmãos** do silo (os 4 de Transformação estão no inventário). |
| M5 | Slug sugerido = título inteiro (sem cortar stopwords): `por-que-mudar-doi-como-atravessar-as-fases-de-uma-transformacao-pessoal`. |
| M6 | Hub `/category/blog/transformacao/` — conferir se a categoria no WP é filha de "blog" (posts usam categoria "Transformação"). |

## Atritos — detalhes (baixa)
| # | Atrito |
|---|---|
| B1 | Ao clicar "Adicionar", o formulário fecha e por ~1–2 s a aba mostra "Nenhuma pauta agendada" até recarregar. Sem aviso de "salvo". |
| B2 | Placeholders do formulário de pauta são da vertical agência ("Quanto custa manter um site WordPress…", "manutencao wp", "tabela de preços") mesmo na Aline. O Gerador já usa placeholder por vertical. |
| B3 | Antes de escolher silo, o Gerador já mostra "Hub: /category/blog/ansiedade/". |
| B4 | Header fixo translúcido sobrepõe o título da seção ao rolar ("Silos e CTAs deste site" atrás do breadcrumb). |
| B5 | Botões "Nova pauta" e "Gerar Estrutura" aparecem como `generic` na árvore de acessibilidade (div clicável?) e o submit "Adicionar" não tem nome acessível. |

## O que funcionou bem
- Silos reatribuídos da Etapa 13 aparecem certos (Transformação · 4).
- Regra "com data = tarefa" funcionou: a pauta caiu direto na aba Pautas.
- CTA e paleta por site saíram corretos nas 3 peças; checklist ético (sem promessa de cura, CVV 188) presente.
