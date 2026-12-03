# Rodada 3 — Holanda viva e legível (item 7)

A Holanda ganha a camada de detalhes que faltava: mercados com vendedores, varais, jardins, vasos, carga e redes nos canais, lavadeiras, pescadores, galinhas, cães, rebanhos e pastores. O miolo assentado recebe mais detalhes que a fronteira. O chão urbano claro se separa do pôlder; telhados em famílias de terracota e ardósia quente dão unidade à vila.

Base `21ccbd4`, após o PR #160; branch `codex/r3-holanda`. Produto alterado apenas em `src/themes/holanda.ts`; `tests/legibility.ts` retira a exceção da Holanda. São reutilizados os kits existentes. As casas do `lib.ts` e os demais arquivos do Claude ficam com a divisão combinada. Merge pelo Roger.

## Contraste e detalhes

- Vila: L* **80**, contra **63** do prado (exigência: pelo menos 72 e diferença de 8).
- Unidade de matiz dos telhados: **0,99**, acima do mínimo de 0,75.
- Menor contraste de telhado contra o chão: ΔE **38**; nenhum abaixo de 15. Paredes: 24% abaixo de ΔE 12, dentro do teto de 25%; algumas fachadas claras continuam precisando da sombra de contato.
- O teste de detalhes encontra **27 tipos** e médias de **1,1 → 5,5 → 9,8 → 13,3** detalhes por peça, conforme as quatro camadas de ocupação. Confere determinismo, posição e crescimento.

O montador atual não fornece `fieldSpots` às faixas de tulipas: por isso lavrador, espantalho e enfeites de borda de lavoura não aparecem nelas. A configuração evita esses campos sem efeito e concentra a atividade na vila, pasto e margem; sacos e cestos ficam junto às rotas e canais. Ativar também trabalhadores dentro das tulipas depende de ajuste em `tileBuilder.ts`, reservado ao Claude. Esta limitação permanece explícita, sem afrouxar o teste para escondê-la.

## Capturas em GPU física

Chrome 158.0.8127.38, Windows/ANGLE D3D11, **RTX 3060**, 1280 × 800, Alta. Semente 11 e 45 jogadas; `timescale=0.01`. Consultas e contadores completos em `antes-holanda.json` e `depois-holanda.json`. A água, a noite e o micro-relevo são os da base, pois têm PRs independentes.

| Vista | Antes | Depois |
|---|---|---|
| Panorama | ![](antes-holanda-panorama.jpg) | ![](depois-holanda-panorama.jpg) |
| Vila e quintais | ![](antes-holanda-vila.jpg) | ![](depois-holanda-vila.jpg) |
| Canal | ![](antes-holanda-canal.jpg) | ![](depois-holanda-canal.jpg) |
| Noite | ![](antes-holanda-noite.jpg) | ![](depois-holanda-noite.jpg) |
| Valores, sem cor | ![](antes-holanda-valor.jpg) | ![](depois-holanda-valor.jpg) |
| WebGL2 | ![](antes-holanda-webgl.jpg) | ![](depois-holanda-webgl.jpg) |

## Orçamento e testes

`stress=300`, semente 42, 301 peças contando a inicial, mesma câmera, quadros com `shadowDraws=0`:

| Qualidade e vista | Triângulos antes → depois | Variação | Draw calls antes → depois |
|---|---:|---:|---:|
| Alta, panorama | 1.240.054 → 1.249.891 | +0,79% | 120 → 117 |
| Alta, zoom 9 | 1.970.096 → 2.141.002 | +8,67% | 124 → 131 |
| Ultra, panorama | 1.309.609 → 1.317.837 | +0,63% | 117 → 120 |
| Ultra, zoom 9 | 2.100.210 → 2.270.655 | +8,12% | 121 → 133 |

O custo ficou abaixo de +10% nos quatro enquadramentos medidos. Os outros temas não mudam. Instâncias: 31.983 → 32.835 na Alta e 35.897 → 36.791 no Ultra. Dados nos JSONs de custo; pequenos desvios de draw calls e triângulos vêm também de pássaros e efeitos móveis. FPS e CPU não são um benchmark isolado.

`npm run check` passou: typecheck, knip, 27 grupos de testes, 600 partidas e build. O smoke em GPU física passou nos 21 casos, incluindo os dois backends e orçamento; saída em `smoke.txt`. As capturas foram inspecionadas e não registraram erros de JavaScript ou shader.

Reprodução: após o build, `node docs/propostas/r3-holanda/capturar.mjs dist/index.html <pasta> depois holanda`. Para custo, grupo `custo`, `THEMES=holanda` e `QUALITY=high` ou `ultra`. `CHROMIUM_PATH` escolhe o Chrome; o script recusa software, usa porta livre e encerra o navegador. `gpu-real.mjs` adapta o smoke a D3D11; `testes-windows.mjs` adapta o spawn de npx ao Windows sem omitir testes (carregar por `NODE_OPTIONS=--import=file:///.../arquivo.mjs`).
