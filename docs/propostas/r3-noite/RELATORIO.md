# Rodada 3 — janelas variadas e focos noturnos (item 5)

Chamonix deixa de ter todas as janelas brancas e acesas. Cada vidro recebe ocupação, intensidade e temperatura próprias: cerca de 28% ficam apagados, e os demais variam entre âmbar e creme, com acendimento gradual. As manchas de luz das praças e os marcos ganham destaque relativo; superfícies grandes com emissão parcial, como cúpulas, preservam a cor sem virar discos brancos.

O pós esfria os tons baixos da noite sem tingir os realces quentes. As dunas recebem mais cor do luar, reduzindo o sépia do Egito. A luz-base noturna que separa os terrenos permanece a mesma.

Base `21ccbd4`, após #160; branch `codex/r3-noite`. Produto: `src/render/materials.ts` e `src/render/post.ts`. Teste: `tests/vbuf.ts`. Nenhuma edição nos arquivos reservados ao Claude; merge pelo Roger.

## Estabilidade e custo

A variação usa o par de triângulos do vidro e o índice da instância, sem relógio aleatório por quadro. O sorteio ocorre no vértice para que erros de arredondamento na interpolação não causem cintilação. O teste confere **1.006 planos de janela**, nos sete temas e nas quatro eras, garantindo que um vidro não seja dividido entre dois grupos de iluminação.

Sem novas malhas, buffers de vértice, luzes ou passes de pós. Chamonix, `stress=300`, semente 42, Alta, animação pausada, 301 peças:

| Vista | Triângulos antes → depois | Draw calls antes → depois | Instâncias |
|---|---:|---:|---:|
| Panorama | 1.043.126 → 1.043.170 (+0,004%) | 104 → 106 | 64.016 → 64.016 |
| Zoom 9 | 1.753.815 → 1.753.839 (+0,001%) | 119 → 117 | 64.016 → 64.016 |

Dados em `antes-custo.json` e `depois-custo.json`, com `shadowDraws=0`. Diferenças residuais vêm de efeitos passageiros; o chão tem os mesmos 384.683 triângulos. Os outros temas também não ganham geometria. FPS/CPU não são benchmark isolado, pois houve outras validações na máquina.

## Antes/depois em GPU física

Chrome 158.0.8127.38, Windows/ANGLE D3D11, **RTX 3060**, 1280 × 800, Alta; semente 11, 45 jogadas, `timescale=0.01`. Consultas completas e registros em `antes-noite.json` e `depois-noite.json`.

| Vista | Antes | Depois |
|---|---|---|
| Chamonix, vila | ![](antes-chamonix-vila.jpg) | ![](depois-chamonix-vila.jpg) |
| Egito, panorama | ![](antes-egito-panorama.jpg) | ![](depois-egito-panorama.jpg) |
| Egito, vila | ![](antes-egito-vila.jpg) | ![](depois-egito-vila.jpg) |
| Holanda | ![](antes-holanda-noite.jpg) | ![](depois-holanda-noite.jpg) |
| Inverno | ![](antes-inverno-noite.jpg) | ![](depois-inverno-noite.jpg) |
| Chamonix, WebGL2 | ![](antes-chamonix-webgl.jpg) | ![](depois-chamonix-webgl.jpg) |

As formas das casas e as paletas dos demais itens são as da base. As janelas pequenas e os ornamentos que não usam os planos residenciais continuam com a iluminação própria; não se trata de luz física calculada para cada cômodo.

`npm run check` passou: typecheck, knip, 27 grupos de testes, 600 partidas e build. Os **21 casos do smoke em GPU física** passaram, incluindo os dois backends, buffers e a transição de dia para noite; saída em `smoke.txt`. Capturas inspecionadas, sem erros de JavaScript ou shader.

Após o build, reproduza com `node docs/propostas/r3-noite/capturar.mjs dist/index.html <pasta> depois noite`. Para custo, grupo `custo` e `THEMES=chamonix`. O script recusa software e usa uma porta livre. `CHROMIUM_PATH` permite escolher o Chrome. Os adaptadores `gpu-real.mjs` (smoke D3D11) e `testes-windows.mjs` (spawn de npx) são carregáveis por `NODE_OPTIONS=--import=file:///.../arquivo.mjs`; nenhum teste é omitido.
