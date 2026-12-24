# Hub — plano do redesign "Noite" no código

Situação: ~1.600 cores em hex escritas direto nos componentes (maioria `text-[#...]` e `bg-[#...]`).

## Etapas (uma por chat)
1. **Tokenizar sem mudar o visual**: trocar hex por nomes (`text-[#F4F7F6]` → `text-on-surface`), com os valores de hoje.
2. **Virar a chave**: novos valores em `globals.css` + Funnel Display e Onest em `layout.tsx`.
3. **Acabamento, tela a tela**: rótulos, raios e a palavra em Fraunces itálico, com print de cada uma.

## Mapa de cores
| Hoje | Token | Novo | Usos |
|---|---|---|---|
| #F4F7F6 | on-surface | #FBF7F1 | 553 |
| #F0A868 | accent-text / warning | #FF8A65 / #F2B07B (separar por sentido) | 245 |
| #D77E36 | accent / critical | #FF8A65 (botão: gradiente #E76296→#FF8A65) | 235 |
| #A8B5B3 | on-surface-variant | #B9B3D1 | 156 |
| #0F1B1F | surface | #14112B | 121 |
| #3E7788 | outline | #6B5FA8 (proposta) | 78 |
| #7FB8C9 | positive | #A9B8F5 | 77 |
| #234048 | primary | #231D45 | 66 |
| #F6BA85 | accent-text-hover | #FFB094 (proposta) | 45 |
| #0B1417 | surface-deep | #110E24 | 40 |
| #141A1C | on-accent | #14112B | 18 |

Fora da tabela: #E06C5F e #F4B3AA (tons avermelhados, conferir o sentido), `rgba()` de âmbar e teal, e cores dentro de gráficos/SVG.

## Prompt da etapa 1
```
Etapa 1 do redesign "Noite" (docs/stitch/plano-redesign-noite.md): troque os hex escritos em src/ pelos tokens do @theme em src/app/globals.css, mantendo os valores atuais (o visual não pode mudar). Crie os tokens que faltarem com os nomes do mapa. Onde #F0A868 significar atenção use `warning`; onde for só destaque use `accent-text`. Rode npx tsc --noEmit, mostre antes e depois de 2 telas e não faça commit sem meu OK.
```
