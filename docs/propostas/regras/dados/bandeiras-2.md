# Bandeiras, segunda medida: tabelas de 26/12/2026

Laboratório `npm run regras` (`tests/regras-lab.ts`), regras v16, Clássico, tema Alpes (`chamonix`, que joga com as regras padrão). Δ pareado = média, semente a semente, da diferença contra a linha de base, ± erro padrão. O que se conclui está em [../BANDEIRAS-2.md](../BANDEIRAS-2.md).

Variações: `b3` = `{"flags":true}` (3 peças e 10 pontos por peça do grupo, a da primeira medida); `h1` = `b3` com `"flagPiece":true`; `h3` = `b3` com `"flagEras":true`; `t2` = o mesmo com 2 peças de prêmio (`"flagTiles":2`).

`não acaba` = partidas que bateram no teto de 400 jogadas do laboratório. `jogadas até` e `grupo` = jogadas entre fincar e fechar, e peças do grupo ao fechar. `juntadas` = bandeiras absorvidas por outra mais antiga. `peças band.` = peças que as bandeiras devolveram, por partida. Sementes 1 a 160; no `planejador`, 1 a 80.

## `guloso`

| variação | n | média | Δ% ± ep | peças p50 | p90 | > 300 jogadas | não acaba | cercos | missões cumpridas | peças/100 | bandeiras nascem | fechadas % | jogadas até | grupo | juntadas | peças band. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 160 | 4693 | 0,0 ± 0,0 | 97 | 137 | 0 | 0,0% | 14,0 | 2,4 | 48,9 | 0,0 | 0 | 0,0 | 0,0 | 0,0 | 0,0 |
| b3 | 160 | 4709 | 0,3 ± 0,2 | 97 | 139 | 0 | 0,0% | 14,1 | 2,4 | 49,0 | 1,0 | 4 | 40,3 | 10,8 | 0,0 | 0,1 |
| h1 | 160 | 5110 | 8,9 ± 1,5 | 102 | 152 | 0 | 0,0% | 15,6 | 2,9 | 51,9 | 5,2 | 6 | 35,6 | 4,6 | 0,1 | 1,0 |
| h1t2 | 160 | 5064 | 7,9 ± 1,4 | 102 | 149 | 0 | 0,0% | 15,4 | 2,9 | 51,6 | 5,2 | 6 | 35,1 | 4,6 | 0,1 | 0,6 |
| h3 | 160 | 4752 | 1,2 ± 0,4 | 97 | 142 | 0 | 0,0% | 14,2 | 2,5 | 49,4 | 3,4 | 4 | 42,6 | 8,9 | 0,0 | 0,4 |
| h3t2 | 160 | 4741 | 1,0 ± 0,3 | 97 | 142 | 0 | 0,0% | 14,2 | 2,5 | 49,3 | 3,4 | 4 | 42,6 | 8,9 | 0,0 | 0,3 |

## `pontos`

| variação | n | média | Δ% ± ep | peças p50 | p90 | > 300 jogadas | não acaba | cercos | missões cumpridas | peças/100 | bandeiras nascem | fechadas % | jogadas até | grupo | juntadas | peças band. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 160 | 6742 | 0,0 ± 0,0 | 126 | 177 | 0 | 0,0% | 19,7 | 4,8 | 62,2 | 0,0 | 0 | 0,0 | 0,0 | 0,0 | 0,0 |
| b3 | 160 | 6901 | 2,4 ± 0,7 | 129 | 179 | 0 | 0,0% | 20,0 | 4,8 | 62,8 | 1,4 | 30 | 30,6 | 11,0 | 0,0 | 1,2 |
| h1 | 160 | 7705 | 14,3 ± 2,3 | 140 | 195 | 0 | 0,0% | 22,7 | 4,7 | 65,9 | 7,1 | 43 | 25,1 | 5,4 | 0,1 | 9,1 |
| h1t2 | 160 | 7378 | 9,4 ± 2,3 | 134 | 191 | 0 | 0,0% | 21,4 | 4,6 | 64,5 | 6,8 | 42 | 24,2 | 5,4 | 0,1 | 5,8 |
| h3 | 160 | 7305 | 8,4 ± 1,8 | 140 | 186 | 0 | 0,0% | 21,1 | 4,8 | 64,4 | 4,0 | 42 | 30,5 | 9,2 | 0,0 | 5,0 |
| h3t2 | 160 | 7126 | 5,7 ± 1,7 | 134 | 183 | 0 | 0,0% | 20,3 | 4,8 | 63,5 | 4,0 | 41 | 29,2 | 9,1 | 0,0 | 3,2 |

## `economia`

| variação | n | média | Δ% ± ep | peças p50 | p90 | > 300 jogadas | não acaba | cercos | missões cumpridas | peças/100 | bandeiras nascem | fechadas % | jogadas até | grupo | juntadas | peças band. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 160 | 7452 | 0,0 ± 0,0 | 148 | 227 | 1 | 0,0% | 14,4 | 7,5 | 68,0 | 0,0 | 0 | 0,0 | 0,0 | 0,0 | 0,0 |
| b3 | 160 | 7696 | 3,3 ± 2,2 | 151 | 223 | 3 | 0,0% | 14,0 | 7,4 | 69,0 | 2,0 | 61 | 21,2 | 10,2 | 0,0 | 3,7 |
| h1 | 160 | 7922 | 6,3 ± 2,5 | 164 | 238 | 0 | 0,0% | 12,5 | 6,0 | 70,4 | 9,2 | 73 | 13,3 | 4,4 | 0,0 | 20,1 |
| h1t2 | 160 | 7319 | −1,8 ± 2,5 | 148 | 214 | 1 | 0,0% | 11,4 | 5,7 | 67,8 | 8,7 | 71 | 13,3 | 4,4 | 0,0 | 12,4 |
| h3 | 160 | 7844 | 5,3 ± 2,5 | 162 | 221 | 1 | 0,0% | 13,2 | 7,1 | 69,6 | 4,8 | 65 | 22,6 | 8,4 | 0,0 | 9,4 |
| h3t2 | 160 | 7646 | 2,6 ± 2,6 | 158 | 217 | 0 | 0,0% | 12,9 | 7,1 | 68,8 | 4,7 | 65 | 21,6 | 8,4 | 0,0 | 6,1 |

## `planejador`

| variação | n | média | Δ% ± ep | peças p50 | p90 | > 300 jogadas | não acaba | cercos | missões cumpridas | peças/100 | bandeiras nascem | fechadas % | jogadas até | grupo | juntadas | peças band. |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 80 | 9173 | 0,0 ± 0,0 | 180 | 260 | 3 | 0,0% | 19,3 | 9,8 | 73,8 | 0,0 | 0 | 0,0 | 0,0 | 0,0 | 0,0 |
| b3 | 80 | 10109 | 10,2 ± 3,6 | 202 | 312 | 10 | 1,2% | 20,4 | 10,7 | 76,1 | 2,8 | 60 | 34,5 | 11,2 | 0,0 | 5,1 |
| h1 | 80 | 10497 | 14,4 ± 4,2 | 216 | 311 | 9 | 0,0% | 17,9 | 8,1 | 77,3 | 13,4 | 80 | 11,7 | 4,2 | 0,0 | 32,1 |
| h1t2 | 80 | 9539 | 4,0 ± 3,7 | 182 | 293 | 6 | 0,0% | 16,1 | 8,0 | 74,9 | 12,1 | 78 | 11,8 | 4,3 | 0,0 | 18,9 |
| h3 | 80 | 9607 | 4,7 ± 3,9 | 186 | 273 | 3 | 0,0% | 17,3 | 9,1 | 74,8 | 5,3 | 71 | 27,3 | 8,4 | 0,0 | 11,3 |
| h3t2 | 80 | 9596 | 4,6 ± 4,1 | 188 | 265 | 4 | 1,2% | 18,5 | 9,3 | 74,7 | 5,5 | 67 | 24,9 | 8,8 | 0,0 | 7,3 |

## Separação entre jogadores (média do placar sobre a do `guloso`, nas mesmas sementes)

`Δ` = diferença contra a base, ± erro padrão (2.000 reamostragens das sementes). No `planejador`, as 80 sementes dele também no `guloso`.

| variação | pontos | Δ | economia | Δ | planejador | Δ |
|---|---|---|---|---|---|---|
| base | 1,44 |  | 1,59 |  | 2,03 |  |
| b3 | 1,47 | 0,03 ± 0,01 | 1,63 | 0,05 ± 0,03 | 2,22 | 0,19 ± 0,07 |
| h1 | 1,51 | 0,07 ± 0,04 | 1,55 | −0,04 ± 0,04 | 2,17 | 0,14 ± 0,08 |
| h1t2 | 1,46 | 0,02 ± 0,03 | 1,45 | −0,14 ± 0,05 | 1,99 | −0,04 ± 0,07 |
| h3 | 1,54 | 0,10 ± 0,03 | 1,65 | 0,06 ± 0,04 | 2,08 | 0,05 ± 0,08 |
| h3t2 | 1,50 | 0,07 ± 0,02 | 1,61 | 0,02 ± 0,04 | 2,08 | 0,06 ± 0,08 |
