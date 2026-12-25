# Bandeiras: medidas de 25/12/2026

Laboratório `npm run regras` (`tests/regras-lab.ts`), regras v16, Clássico, tema Alpes (`chamonix`, que joga com as regras padrão). Δ pareado = média, semente a semente, da diferença contra a linha de base, ± erro padrão. As colunas e o que se conclui delas estão em [../BANDEIRAS.md](../BANDEIRAS.md).

Variações: `b3` = 3 peças e 10 pontos por peça do grupo; `b5` = 5 peças e 10 pontos; `p20` = nenhuma peça e 20 pontos por peça do grupo; `b3m2` = `b3` com a missão de grupo pagando 1 peça a menos (`questTilesBase` 2).

`não acaba` = partidas que bateram no teto de 400 jogadas do laboratório. `jogadas até` e `grupo` = jogadas entre fincar e fechar, e peças do grupo ao fechar. `juntadas` = bandeiras absorvidas por outra mais antiga. `peças band.` = peças que as bandeiras devolveram, por partida.

## `guloso` (160 sementes)

| variação | n | média | Δ% ± ep | peças p50 | p90 | não acaba | cercos | perf/jog | inter/jog | peças/100 | bandeiras nascem | fechadas % | jogadas até | grupo | juntadas | peças band. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 160 | 4693 | 0,0 ± 0,0 | 97 | 137 | 0,0% | 14,0 | 0,76 | 0,05 | 48,9 | 0,0 | 0 | 0 | 0 | 0,0 | 0,0 |
| b3 | 160 | 4709 | 0,3 ± 0,2 | 97 | 139 | 0,0% | 14,1 | 0,76 | 0,05 | 49,0 | 1,0 | 4 | 40,3 | 10,8 | 0,0 | 0,1 |
| b5 | 160 | 4713 | 0,4 ± 0,2 | 97 | 139 | 0,0% | 14,1 | 0,76 | 0,05 | 49,1 | 1,0 | 4 | 40,3 | 10,8 | 0,0 | 0,2 |
| p20 | 160 | 4702 | 0,2 ± 0,1 | 97 | 137 | 0,0% | 14,0 | 0,76 | 0,05 | 48,9 | 1,0 | 4 | 40,3 | 10,8 | 0,0 | 0,0 |
| b3m2 | 160 | 4572 | −2,6 ± 0,5 | 95 | 134 | 0,0% | 13,6 | 0,76 | 0,05 | 47,7 | 1,0 | 3 | 40,6 | 11,0 | 0,0 | 0,1 |

## `pontos` (160 sementes)

| variação | n | média | Δ% ± ep | peças p50 | p90 | não acaba | cercos | perf/jog | inter/jog | peças/100 | bandeiras nascem | fechadas % | jogadas até | grupo | juntadas | peças band. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 160 | 6742 | 0,0 ± 0,0 | 127 | 177 | 0,0% | 19,7 | 0,65 | 0,46 | 62,2 | 0,0 | 0 | 0 | 0 | 0,0 | 0,0 |
| b3 | 160 | 6901 | 2,4 ± 0,7 | 129 | 179 | 0,0% | 20,0 | 0,65 | 0,47 | 62,8 | 1,4 | 30 | 30,6 | 11,0 | 0,0 | 1,2 |
| b5 | 160 | 6986 | 3,6 ± 0,9 | 131 | 183 | 0,0% | 20,3 | 0,65 | 0,47 | 63,3 | 1,4 | 31 | 32,4 | 10,9 | 0,0 | 2,1 |
| p20 | 160 | 6817 | 1,1 ± 0,6 | 127 | 176 | 0,0% | 19,4 | 0,65 | 0,46 | 62,1 | 1,4 | 30 | 30,3 | 10,8 | 0,0 | 0,0 |
| b3m2 | 160 | 6712 | −0,4 ± 0,7 | 126 | 175 | 0,0% | 19,3 | 0,65 | 0,47 | 61,8 | 1,3 | 30 | 30,7 | 11,0 | 0,0 | 1,2 |

## `economia` (160 sementes)

| variação | n | média | Δ% ± ep | peças p50 | p90 | não acaba | cercos | perf/jog | inter/jog | peças/100 | bandeiras nascem | fechadas % | jogadas até | grupo | juntadas | peças band. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 160 | 7452 | 0,0 ± 0,0 | 148 | 227 | 0,0% | 14,4 | 0,52 | 0,72 | 68,0 | 0,0 | 0 | 0 | 0 | 0,0 | 0,0 |
| b3 | 160 | 7696 | 3,3 ± 2,2 | 151 | 223 | 0,0% | 14,0 | 0,51 | 0,76 | 69,0 | 2,0 | 61 | 21,2 | 10,2 | 0,0 | 3,7 |
| b5 | 160 | 7998 | 7,3 ± 2,5 | 152 | 249 | 0,0% | 14,9 | 0,51 | 0,76 | 70,2 | 2,2 | 61 | 22,8 | 10,1 | 0,0 | 6,6 |
| p20 | 160 | 7500 | 0,6 ± 2,2 | 145 | 213 | 0,0% | 12,9 | 0,51 | 0,75 | 67,6 | 2,1 | 61 | 21,1 | 10,5 | 0,0 | 0,0 |
| b3m2 | 160 | 7312 | −1,9 ± 2,2 | 145 | 215 | 0,0% | 13,2 | 0,51 | 0,76 | 67,4 | 1,9 | 58 | 22,7 | 10,1 | 0,0 | 3,3 |

## `planejador` (40 sementes)

| variação | n | média | Δ% ± ep | peças p50 | p90 | não acaba | cercos | perf/jog | inter/jog | peças/100 | bandeiras nascem | fechadas % | jogadas até | grupo | juntadas | peças band. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 40 | 9172 | 0,0 ± 0,0 | 179 | 258 | 0,0% | 20,1 | 0,48 | 0,84 | 73,5 | 0,0 | 0 | 0 | 0 | 0,0 | 0,0 |
| b3 | 40 | 9994 | 9,0 ± 4,9 | 207 | 302 | 0,0% | 21,2 | 0,47 | 0,87 | 75,5 | 2,5 | 64 | 36,4 | 11,5 | 0,0 | 4,9 |
| b5 | 40 | 9726 | 6,0 ± 4,7 | 189 | 303 | 2,5% | 19,9 | 0,47 | 0,86 | 75,4 | 2,4 | 57 | 32,7 | 11,1 | 0,0 | 6,9 |

## Partidas longas

| Jogador | Variação | Maior partida (jogadas) | Com mais de 300 jogadas |
|---|---|---:|---:|
| economia | base | 332 | 1 de 160 |
| economia | b3 | 362 | 3 de 160 |
| economia | b5 | 379 | 7 de 160 |
| planejador | base | 378 | 1 de 40 |
| planejador | b3 | 366 | 5 de 40 |
| planejador | b5 | 400 (teto, semente 26) | 5 de 40 |
