# Obras no tempo (29/12/2026)

Pedido do Roger: a peça que chega dispara a construção do que traz, em alguns segundos, "não mais que 20 ou 30"; as plantações são feitas por
trabalhadores; e o estudo cobre tudo no tabuleiro que supõe tempo. O estudo, com o inventário e as levas, está no documento do projeto:
https://claude.ai/artifact/XL4bdb4Q2bCyX7SpfkEYM4

Decisão dele, no mesmo dia: fazer a **leva 1, a obra de cada peça** (casas, pontes, lavoura plantada e mudas, com som). As levas 2 (estradas,
trilhos, água) e 3 (colheita, vila reformada) esperam o sim dele.

## A leva 1 (ligada por padrão; `?obra=base` volta à peça pronta)

Como funciona e as armadilhas: `docs/SISTEMAS.md`, "Obras no tempo". O que se decidiu no caminho:

- A peça é gravada no mapa no pouso, já na forma final, e a obra só reescreve as matrizes das instâncias. Manter a peça viva por 20 s custaria um
  draw call por kit.
- Prazo de 26 s contado do pouso (a maior obra medida tem 26,8 s). Com mais de três obras abertas, todas aceleram.
- O filme da partida (uma peça a cada 0,1 a 0,6 s), a partida carregada, o desfazer e "menos movimento" mostram a peça pronta.
- A prévia na mão continua pronta, para quem joga saber o que está pondo; ela se recolhe durante a queda.
- Pacote: 12,6 KB, 4,5 comprimidos.

Achado durante a conferência: a casa emprestada ao lote de perto (`streetHouses`) terminava a obra sem parte da parede na Alta. O `Growth`
escreve nela pelo `closeTouched` das árvores, que só ia à placa na rodada seguinte delas; agora o `flushPools` o envia também.
