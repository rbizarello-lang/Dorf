# Obras no tempo (29/12/2026)

Pedido do Roger: a peça que chega dispara a construção do que traz, em alguns segundos, "não mais que 20 ou 30"; as plantações são feitas por
trabalhadores; e o estudo cobre tudo no tabuleiro que supõe tempo. O estudo, com o inventário e as levas, está no documento do projeto:
https://claude.ai/artifact/XL4bdb4Q2bCyX7SpfkEYM4

Decisão dele, no mesmo dia: fazer a **leva 1, a obra de cada peça** (casas, pontes, lavoura plantada e mudas, com som). Em 29/12, à noite,
ele mandou o projeto andar ("Vamos fazer o projeto andar"): segue a leva 2 (estradas, trilhos, água) e depois a 3 (colheita, vila reformada). Cada
uma passa pelo sim dele antes de ir à página.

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

## A leva 2 (`?obra=leva1` volta à anterior)

Estradas, trilhos e água. Como funciona e as armadilhas: `docs/SISTEMAS.md`, "Leva 2: a via e a água". O que se decidiu no caminho:

- A estrada começa como trilha, e não do nada: a peça precisa ser lida no instante do pouso, e quem joga tem de ver por onde a via sai.
- A turma entra pela vizinha e anda com a frente da obra. A maior via medida leva 18,6 s; a água, uns 6 s.
- Barco, carroça e trem esperam a via. Uma linha com peça em obra para o trem na peça anterior.

## A leva 3 (`?obra=leva2` volta à anterior)

Colheita, vila reformada e o que a paisagem ganha depois. Como funciona: `docs/SISTEMAS.md`, "Leva 3: a peça que já estava pronta". O que se decidiu:

- A colheita é um evento do outono, e não um estado: guardar que lavoura está ceifada pediria save novo e deixaria o mapa pelado por vinte jogadas.
  Corte, feixes, recolhimento e replantio cabem em uns 50 s.
- A reforma guarda a casa velha até a vez dela, porque trocar tudo e depois erguer deixaria a vila sem casas por meio minuto.
- Por software, 41 peças na Alta (Holanda, Provença, Egito), com a câmera já perto quando a vila sobe de nível, contra `?obra=leva2`: durante a
  reforma, até 29 s, de 6% a 8% mais triângulos de perto (8% a 11% no quadro que refaz a sombra) e de 7% a 8% de longe (9% a 13% com a sombra); de
  10 a 22 draw calls a mais. Fora da reforma, nada. É o preço de as duas vilas, a velha e a nova, dividirem o mapa.
- Do estudo ficam para depois a igreja em etapas, a derrubada com serraria e a escavação dos sítios.
