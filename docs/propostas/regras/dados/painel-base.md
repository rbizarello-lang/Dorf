# Painel de equilíbrio do repositório (base)

`npm run balance -- 80`, na `main` em `eff5f64`.

80 partidas por célula, sementes 1 a 80, sem peças especiais. A carta da era é sempre a primeira das duas. Zen fica de fora (não acaba).
Travadas = partidas com pelo menos um descarte. Era 0 é a primeira. "Demais" junta bônus do tema, cartas da era, estação e o extra do agrimensor.
Para comparar uma regra nova: rode de novo e veja a diferença em `.cache/balance.json`.

## Modos (tema Holanda Dourada)

| | Jogador | Média | Desvio | p10 | p50 | p90 | Peças | Era | Travadas |
|---|---|---|---|---|---|---|---|---|---|
| Clássico | guloso |   4.637 |   1.911 |   2.600 |   4.670 |   6.245 |      96 |    2,73 |     0,0% |
| Clássico | persegue missões |   6.112 |   2.947 |   3.213 |   5.860 |   8.121 |     116 |    2,94 |     0,0% |
| Clássico | busca rotas |   4.637 |   1.911 |   2.600 |   4.670 |   6.245 |      96 |    2,73 |     0,0% |
| Clássico | caça sítios |   3.939 |   1.727 |   2.421 |   3.050 |   6.546 |      78 |    2,50 |     0,0% |
| Desafio do dia | guloso |   5.077 |   2.335 |   2.400 |   5.051 |   7.732 |      97 |    2,74 |     0,0% |
| Desafio do dia | persegue missões |   6.417 |   2.837 |   3.263 |   5.989 |   9.335 |     116 |    2,93 |     0,0% |
| Desafio do dia | busca rotas |   5.077 |   2.335 |   2.400 |   5.051 |   7.732 |      97 |    2,74 |     0,0% |
| Desafio do dia | caça sítios |   4.375 |   2.035 |   2.390 |   3.460 |   7.301 |      83 |    2,56 |     0,0% |
| Exploradores | guloso |   6.340 |   2.213 |   4.117 |   6.037 |   8.809 |     116 |    2,99 |     0,0% |
| Exploradores | persegue missões |   7.901 |   3.539 |   5.178 |   7.455 |  10.006 |     140 |    2,99 |     0,0% |
| Exploradores | busca rotas |   6.340 |   2.213 |   4.117 |   6.037 |   8.809 |     116 |    2,99 |     0,0% |
| Exploradores | caça sítios |   3.940 |   1.584 |   2.650 |   3.366 |   5.633 |      67 |    2,45 |     0,0% |
| Entrepostos | guloso |     800 |     192 |     603 |     770 |   1.076 |      27 |    1,00 |     0,0% |
| Entrepostos | persegue missões |     800 |     192 |     603 |     770 |   1.076 |      27 |    1,00 |     0,0% |
| Entrepostos | busca rotas |     800 |     192 |     603 |     770 |   1.076 |      27 |    1,00 |     0,0% |
| Entrepostos | caça sítios |     800 |     192 |     603 |     770 |   1.076 |      27 |    1,00 |     0,0% |
| Estrada Real | guloso |   3.929 |   1.395 |   2.491 |   3.436 |   5.870 |      80 |    2,64 |     0,0% |
| Estrada Real | persegue missões |   4.951 |   1.909 |   2.635 |   4.995 |   7.311 |     102 |    2,78 |     0,0% |
| Estrada Real | busca rotas |   5.534 |   2.558 |   2.830 |   5.090 |   8.546 |      99 |    2,81 |     0,0% |
| Estrada Real | caça sítios |   3.617 |   1.328 |   2.309 |   3.080 |   5.425 |      75 |    2,50 |     0,0% |
| Partida rápida | guloso |     976 |      99 |     848 |     981 |   1.101 |      30 |    1,00 |     0,0% |
| Partida rápida | persegue missões |     976 |      99 |     848 |     981 |   1.101 |      30 |    1,00 |     0,0% |
| Partida rápida | busca rotas |     976 |      99 |     848 |     981 |   1.101 |      30 |    1,00 |     0,0% |
| Partida rápida | caça sítios |     976 |      99 |     848 |     981 |   1.101 |      30 |    1,00 |     0,0% |
| Relevo | guloso |   4.952 |   1.598 |   2.922 |   4.888 |   6.498 |      94 |    2,88 |     0,0% |
| Relevo | persegue missões |   6.589 |   3.418 |   3.658 |   5.919 |   9.890 |     111 |    2,96 |     0,0% |
| Relevo | busca rotas |   3.919 |   1.323 |   2.544 |   3.677 |   5.711 |      81 |    2,70 |     0,0% |
| Relevo | caça sítios |   3.818 |   1.479 |   2.545 |   3.417 |   5.030 |      80 |    2,68 |     0,0% |
| Terra contínua | guloso |   4.057 |   1.421 |   2.503 |   3.915 |   5.993 |      85 |    2,75 |     0,0% |
| Terra contínua | persegue missões |   3.949 |   1.505 |   2.260 |   3.630 |   6.020 |      92 |    2,63 |     0,0% |
| Terra contínua | busca rotas |   2.516 |     753 |   1.720 |   2.342 |   3.601 |      71 |    2,18 |     0,0% |
| Terra contínua | caça sítios |   2.529 |     760 |   1.806 |   2.366 |   3.467 |      71 |    2,18 |     0,0% |

### De onde vêm os pontos (média por partida)

| | Jogador | Missões | Bordas | Perfeitos | Interações | Influência | Sítios | Especiais | Maravilha | Rotas | Sobras | Cercados | Demais | Rotas/partida |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Clássico | guloso |     215 |   2.040 |   1.476 |      24 |      15 |     102 |       0 |     180 |       0 |       0 |     411 |     173 |    0,00 |
| Clássico | persegue missões |     378 |   2.602 |   1.822 |      57 |      46 |     128 |       0 |     244 |       0 |       0 |     595 |     240 |    0,00 |
| Clássico | busca rotas |     215 |   2.040 |   1.476 |      24 |      15 |     102 |       0 |     180 |       0 |       0 |     411 |     173 |    0,00 |
| Clássico | caça sítios |     158 |   1.771 |   1.209 |      25 |      24 |     208 |       0 |     116 |       0 |       0 |     286 |     142 |    0,00 |
| Desafio do dia | guloso |     211 |   2.096 |   1.731 |      27 |      16 |     104 |       0 |     206 |       0 |       0 |     477 |     209 |    0,00 |
| Desafio do dia | persegue missões |     373 |   2.603 |   2.029 |      64 |      45 |     131 |       0 |     251 |       0 |       0 |     651 |     271 |    0,00 |
| Desafio do dia | busca rotas |     211 |   2.096 |   1.731 |      27 |      16 |     104 |       0 |     206 |       0 |       0 |     477 |     209 |    0,00 |
| Desafio do dia | caça sítios |     166 |   1.836 |   1.430 |      28 |      25 |     208 |       0 |     146 |       0 |       0 |     358 |     178 |    0,00 |
| Exploradores | guloso |     240 |   2.671 |   1.947 |      30 |      18 |     288 |       0 |     274 |       0 |       0 |     609 |     265 |    0,00 |
| Exploradores | persegue missões |     445 |   3.246 |   2.287 |      68 |      55 |     319 |       0 |     296 |       0 |      43 |     811 |     332 |    0,00 |
| Exploradores | busca rotas |     240 |   2.671 |   1.947 |      30 |      18 |     288 |       0 |     274 |       0 |       0 |     609 |     265 |    0,00 |
| Exploradores | caça sítios |     172 |   1.457 |     957 |      24 |      20 |     448 |       0 |      94 |       0 |     436 |     206 |     125 |    0,00 |
| Entrepostos | guloso |       0 |     466 |     311 |       4 |       0 |       0 |       0 |       0 |       0 |       0 |      18 |       2 |    0,00 |
| Entrepostos | persegue missões |       0 |     466 |     311 |       4 |       0 |       0 |       0 |       0 |       0 |       0 |      18 |       2 |    0,00 |
| Entrepostos | busca rotas |       0 |     466 |     311 |       4 |       0 |       0 |       0 |       0 |       0 |       0 |      18 |       2 |    0,00 |
| Entrepostos | caça sítios |       0 |     466 |     311 |       4 |       0 |       0 |       0 |       0 |       0 |       0 |      18 |       2 |    0,00 |
| Estrada Real | guloso |     165 |   1.765 |   1.268 |      21 |      12 |      84 |       0 |     131 |      69 |       0 |     273 |     141 |    2,28 |
| Estrada Real | persegue missões |     309 |   2.114 |   1.472 |      44 |      30 |     103 |       0 |     191 |     113 |       0 |     363 |     211 |    3,41 |
| Estrada Real | busca rotas |     214 |   2.078 |   1.417 |      40 |      24 |      95 |       0 |     210 |     871 |       0 |     384 |     203 |   11,79 |
| Estrada Real | caça sítios |     142 |   1.613 |   1.105 |      24 |      18 |     209 |       0 |     113 |      57 |       0 |     204 |     133 |    1,96 |
| Partida rápida | guloso |       0 |     550 |     368 |       8 |       5 |       0 |       0 |       0 |       0 |       0 |      42 |       3 |    0,00 |
| Partida rápida | persegue missões |       0 |     550 |     368 |       8 |       5 |       0 |       0 |       0 |       0 |       0 |      42 |       3 |    0,00 |
| Partida rápida | busca rotas |       0 |     550 |     368 |       8 |       5 |       0 |       0 |       0 |       0 |       0 |      42 |       3 |    0,00 |
| Partida rápida | caça sítios |       0 |     550 |     368 |       8 |       5 |       0 |       0 |       0 |       0 |       0 |      42 |       3 |    0,00 |
| Relevo | guloso |     189 |   1.974 |   1.343 |      35 |      21 |     101 |       0 |       0 |       0 |       0 |     300 |     990 |    0,00 |
| Relevo | persegue missões |     340 |   2.544 |   1.700 |      64 |      48 |     119 |       0 |       0 |       0 |       0 |     472 |   1.302 |    0,00 |
| Relevo | busca rotas |     156 |   1.660 |   1.164 |      22 |      13 |      94 |       0 |       0 |       0 |       0 |     205 |     606 |    0,00 |
| Relevo | caça sítios |     137 |   1.601 |   1.073 |      24 |      18 |     213 |       0 |       0 |       0 |       0 |     177 |     575 |    0,00 |
| Terra contínua | guloso |     189 |   1.988 |     973 |      44 |      34 |      91 |       0 |       0 |       0 |       0 |      96 |     642 |    0,00 |
| Terra contínua | persegue missões |     318 |   2.389 |     718 |      56 |      36 |      99 |       0 |       0 |       0 |       0 |      42 |     291 |    0,00 |
| Terra contínua | busca rotas |     140 |   1.734 |     555 |      18 |      11 |      82 |       0 |       0 |       0 |       0 |      26 |     -51 |    0,00 |
| Terra contínua | caça sítios |     128 |   1.695 |     530 |      21 |      16 |     206 |       0 |       0 |       0 |       0 |      20 |     -86 |    0,00 |

Sítios achados (média) e, nos Exploradores, partidas que acharam todos:

- Exploradores, guloso: 6,36 sítios; todos os sítios em 0,0% das partidas; pontos de rota 0 (0,0% do placar).
- Exploradores, persegue missões: 6,95 sítios; todos os sítios em 6,3% das partidas; pontos de rota 0 (0,0% do placar).
- Exploradores, busca rotas: 6,36 sítios; todos os sítios em 0,0% das partidas; pontos de rota 0 (0,0% do placar).
- Exploradores, caça sítios: 9,76 sítios; todos os sítios em 81,3% das partidas; pontos de rota 0 (0,0% do placar).
- Estrada Real, guloso: 2,21 sítios; todos os sítios em 0,0% das partidas; pontos de rota 69 (1,8% do placar).
- Estrada Real, persegue missões: 2,61 sítios; todos os sítios em 0,0% das partidas; pontos de rota 113 (2,3% do placar).
- Estrada Real, busca rotas: 2,45 sítios; todos os sítios em 0,0% das partidas; pontos de rota 871 (15,7% do placar).
- Estrada Real, caça sítios: 5,33 sítios; todos os sítios em 53,8% das partidas; pontos de rota 57 (1,6% do placar).

## Temas (Clássico, jogador guloso)

| | Jogador | Média | Desvio | p10 | p50 | p90 | Peças | Era | Travadas |
|---|---|---|---|---|---|---|---|---|---|
| Holanda Dourada | guloso |   4.637 |   1.911 |   2.600 |   4.670 |   6.245 |      96 |    2,73 |     0,0% |
| Egito do Nilo | guloso |   4.628 |   1.895 |   2.529 |   4.684 |   6.505 |      95 |    2,69 |     0,0% |
| Terraços do Oriente | guloso |   5.300 |   2.088 |   2.957 |   5.207 |   6.917 |      98 |    2,86 |     0,0% |
| Brasil Dourado | guloso |   5.147 |   2.060 |   2.874 |   5.066 |   6.768 |      98 |    2,83 |     0,0% |
| Inverno Nórdico | guloso |   5.250 |   1.874 |   2.885 |   5.107 |   7.038 |     103 |    2,88 |     0,0% |
| Guanabara | guloso |   4.631 |   1.910 |   2.600 |   4.663 |   6.245 |      96 |    2,73 |     0,0% |
| Chamonix | guloso |   4.631 |   1.910 |   2.600 |   4.663 |   6.245 |      96 |    2,73 |     0,0% |
