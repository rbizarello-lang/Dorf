# Clássico, Holanda: cinco jogadores

Sementes 1 a 80 (planejador: 1 a 40). `npm run regras -- --jogador=<id> --ate=80`.

| Variação | Modo | Tema | Jogador | n | Média | p10 | p50 | p90 | Peças p50 | Peças p90 | Não acaba | Pts/peça | Era final | Perfeitos | Interações | Cercos | Sítios | Objetivo |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | classico | holanda | aleatorio | 80 | 775 | 606 | 771 | 971 | 59 | 64 | 0% | 13,2 | 0,95 | 1,0 | 44,3 | 0,0 | 0,0 | 0% |
| base | classico | holanda | guloso | 80 | 4.667 | 2.416 | 4.994 | 6.611 | 103 | 129 | 0% | 46,4 | 2,69 | 74,2 | 4,8 | 14,1 | 0,0 | 0% |
| base | classico | holanda | pontos | 80 | 5.913 | 3.296 | 5.387 | 8.538 | 109 | 156 | 0% | 50,6 | 2,95 | 71,7 | 62,2 | 14,3 | 0,0 | 0% |
| base | classico | holanda | economia | 80 | 7.517 | 4.474 | 6.919 | 12.102 | 138 | 220 | 0% | 49,9 | 2,95 | 84,0 | 87,3 | 17,0 | 0,0 | 0% |
| base | classico | holanda | planejador | 40 | 10.793 | 5.725 | 9.481 | 18.486 | 183 | 336 | 3% | 53,5 | 3,00 | 119,9 | 109,2 | 32,8 | 0,0 | 0% |

Peças ganhas por origem (média por partida) e a cada 100 jogadas:

| Variação | Modo | Tema | Jogador | missoes | cercos | eras | sitios | maravilha | especiais | mar | manchas | rotas | outros | total | por 100 jogadas |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | classico | holanda | aleatorio | 4,0 | 0,0 | 2,9 | 1,6 | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | 8,4 | 14,4 |
| base | classico | holanda | guloso | 14,8 | 18,0 | 8,1 | 2,8 | 3,5 | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | 47,1 | 48,5 |
| base | classico | holanda | pontos | 29,6 | 17,6 | 8,9 | 3,3 | 5,2 | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | 64,5 | 56,3 |
| base | classico | holanda | economia | 56,8 | 22,1 | 8,9 | 4,6 | 5,5 | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | 97,8 | 66,2 |
| base | classico | holanda | planejador | 85,4 | 44,4 | 9,0 | 4,9 | 6,0 | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | 149,6 | 75,2 |

Pontos por origem (% do placar):

| Variação | Modo | Tema | Jogador | bordas | perfeitos | interacoes | influencia | missoes | cercados | sitios | maravilha | agua | degraus | terra | rotas | sobras | demais |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | classico | holanda | aleatorio | 31,6 | 2,6 | 28,6 | 11,5 | 4,8 | 0,0 | 8,0 | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | 12,9 |
| base | classico | holanda | guloso | 43,8 | 31,8 | 0,5 | 0,3 | 4,4 | 9,1 | 2,1 | 3,7 | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | 4,3 |
| base | classico | holanda | pontos | 35,7 | 24,2 | 5,3 | 5,1 | 6,2 | 7,3 | 2,8 | 4,4 | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | 9,1 |
| base | classico | holanda | economia | 35,2 | 22,3 | 5,8 | 5,8 | 9,0 | 6,8 | 2,3 | 3,6 | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | 9,2 |
| base | classico | holanda | planejador | 35,0 | 22,2 | 5,1 | 5,2 | 9,6 | 9,1 | 1,9 | 2,8 | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | 9,1 |

Missões por tipo: nascem por partida, % cumpridas, % falhadas, % abertas no fim, jogadas até cumprir, peças por missão cumprida:

| Variação | Modo | Tema | Jogador | grupo | exata | fechar | perfeitos | interacao |
|---|---|---|---|---|---|---|---|---|
| base | classico | holanda | aleatorio | 2,1 · 0% · 0% · 100% · 0,0 j · 0,0 p | 0,6 · 0% · 0% · 100% · 0,0 j · 0,0 p | 0,7 · 28% · 0% · 72% · 19,2 j · 6,0 p | 0,7 · 2% · 0% · 98% · 25,0 j · 5,0 p | 0,7 · 83% · 0% · 17% · 19,9 j · 5,0 p |
| base | classico | holanda | guloso | 2,9 · 39% · 0% · 61% · 25,8 j · 6,1 p | 0,7 · 40% · 2% · 59% · 26,0 j · 7,0 p | 1,1 · 7% · 0% · 93% · 43,2 j · 6,0 p | 0,9 · 100% · 0% · 0% · 6,1 j · 5,0 p | 0,9 · 6% · 0% · 94% · 66,0 j · 5,0 p |
| base | classico | holanda | pontos | 4,1 · 33% · 0% · 67% · 25,1 j · 6,1 p | 1,0 · 36% · 1% · 63% · 26,7 j · 7,0 p | 1,4 · 57% · 0% · 43% · 20,9 j · 6,0 p | 1,3 · 99% · 0% · 1% · 6,8 j · 5,0 p | 1,1 · 95% · 0% · 5% · 21,1 j · 5,0 p |
| base | classico | holanda | economia | 6,0 · 52% · 0% · 48% · 21,3 j · 6,1 p | 1,5 · 44% · 0% · 56% · 21,7 j · 7,0 p | 2,0 · 83% · 0% · 17% · 9,4 j · 6,0 p | 2,1 · 100% · 0% · 0% · 6,1 j · 5,0 p | 1,8 · 100% · 0% · 0% · 5,4 j · 5,0 p |
| base | classico | holanda | planejador | 7,5 · 61% · 0% · 39% · 23,2 j · 6,3 p | 2,1 · 55% · 1% · 44% · 20,6 j · 7,0 p | 3,0 · 93% · 0% · 7% · 10,1 j · 6,0 p | 2,5 · 100% · 0% · 0% · 5,5 j · 5,0 p | 2,1 · 100% · 0% · 0% · 5,1 j · 5,0 p |

Decisão (jogadores que avaliam tudo): casas válidas por jogada, pontos da melhor, distância da melhor à 2ª casa e à casa mediana; jogada em que cada era abre (p50) e a maravilha:

| Variação | Modo | Tema | Jogador | Casas | Melhor | Melhor − 2ª | Melhor − mediana | Era 2 | Era 3 | Era 4 | Maravilha pronta | % partidas com maravilha |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | classico | holanda | aleatorio | n/d | n/d | n/d | n/d | 41 | n/d | n/d | n/d | 0% |
| base | classico | holanda | guloso | n/d | n/d | n/d | n/d | 16 | 40 | 67 | 77 | 58% |
| base | classico | holanda | pontos | 28,2 | 51,7 | 10,1 | 37,6 | 15 | 36 | 66 | 75 | 86% |
| base | classico | holanda | economia | 33,5 | 53,5 | 9,6 | 39,1 | 16 | 37 | 68 | 77 | 91% |
| base | classico | holanda | planejador | 40,4 | 58,9 | 11,7 | 44,7 | 15 | 36 | 65 | 76 | 100% |

Encaixe perfeito por número de vizinhas: % das jogadas com N vizinhas e, delas, % perfeitas. Missões ativas: % das jogadas com 0 a 4:

| Variação | Modo | Tema | Jogador | 1 viz. | 2 viz. | 3 viz. | 4 viz. | 5 viz. | 6 viz. | % jogadas perfeitas | 0 | 1 | 2 | 3 | 4+ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | classico | holanda | aleatorio | 63% · 0% | 22% · 6% | 9% · 4% | 4% · 1% | 2% · 0% | 0% · 0% | 2% | 3% | 6% | 6% | 10% | 75% |
| base | classico | holanda | guloso | 17% · 0% | 59% · 99% | 18% · 92% | 4% · 56% | 3% · 10% | 1% · 4% | 76% | 2% | 4% | 5% | 12% | 78% |
| base | classico | holanda | pontos | 4% · 0% | 57% · 86% | 30% · 42% | 7% · 11% | 1% · 1% | 0% · 0% | 63% | 2% | 4% | 5% | 17% | 72% |
| base | classico | holanda | economia | 5% · 0% | 54% · 81% | 30% · 41% | 9% · 11% | 2% · 1% | 1% · 0% | 57% | 2% | 4% | 7% | 21% | 66% |
| base | classico | holanda | planejador | 5% · 0% | 51% · 85% | 34% · 47% | 8% · 12% | 2% · 5% | 1% · 1% | 60% | 1% | 4% | 6% | 22% | 67% |

Missões de grupo pelo que pedem a mais (n · % cumpridas · jogadas até cumprir · peças do prêmio):

| Variação | Modo | Tema | Jogador | +3 a +4 | +5 a +6 | +7 a +8 | +9 a +11 | fechar | perfeitos | interação |
|---|---|---|---|---|---|---|---|---|---|---|
| base | classico | holanda | aleatorio | 62 · 0% · n/d j · 5,5 p | 61 · 0% · n/d j · 6,2 p | 52 · 0% · n/d j · 6,3 p | 22 · 0% · n/d j · 6,5 p | 56 · 29% · 19,2 j · 6,0 p | 55 · 2% · 25,0 j · 5,0 p | 48 · 90% · 20,1 j · 5,0 p |
| base | classico | holanda | guloso | 98 · 52% · 21,2 j · 5,9 p | 90 · 33% · 27,9 j · 6,3 p | 63 · 35% · 29,7 j · 6,5 p | 29 · 28% · 37,0 j · 7,0 p | 83 · 7% · 43,2 j · 6,0 p | 70 · 100% · 6,1 j · 5,0 p | 71 · 6% · 66,0 j · 5,0 p |
| base | classico | holanda | pontos | 124 · 48% · 20,3 j · 5,8 p | 124 · 35% · 24,2 j · 6,3 p | 102 · 22% · 31,5 j · 6,5 p | 42 · 29% · 43,9 j · 7,1 p | 105 · 60% · 21,1 j · 6,0 p | 104 · 100% · 6,8 j · 5,0 p | 87 · 97% · 21,1 j · 5,0 p |
| base | classico | holanda | economia | 167 · 63% · 15,5 j · 5,9 p | 187 · 55% · 25,3 j · 6,3 p | 161 · 43% · 23,7 j · 6,5 p | 61 · 34% · 23,9 j · 6,9 p | 152 · 86% · 9,4 j · 6,0 p | 165 · 100% · 6,1 j · 5,0 p | 138 · 100% · 5,5 j · 5,0 p |
| base | classico | holanda | planejador | 105 · 66% · 14,9 j · 5,9 p | 105 · 66% · 26,0 j · 6,5 p | 109 · 53% · 24,4 j · 6,5 p | 53 · 58% · 29,1 j · 7,1 p | 118 · 94% · 10,1 j · 6,0 p | 97 · 100% · 5,5 j · 5,0 p | 85 · 100% · 5,1 j · 5,0 p |

Por classe de peça (% das jogadas · pontos por jogada · % colocadas com 1 vizinha só) e missões de grupo por terreno (n · % cumpridas, com 25+ jogadas pela frente):

| Variação | Modo | Tema | Jogador | só terra | com rio | com trilho | floresta | plantação | vila | rio | trilho |
|---|---|---|---|---|---|---|---|---|---|---|---|
