# Sombras distantes (etapa 3, 02/01/2027)

Pedido: eliminar o desenho de sombra que não faz diferença, começando por árvores e jardins, sem reduzir vegetação nem alcance, frequência ou resolução das sombras. Teto do aceite (Holanda, 301 peças, Alta, semente 42, zoom 46): 213 chamadas e 1.690.000 triângulos. A base já cumpria (193 e 1.636.491).

**Resultado: o ganho é pequeno, −0,9% dos triângulos do quadro (−3% do passe de sombra), com as mesmas chamadas. Árvores e arbustos, que são mais da metade do passe, não mudaram.**

## O que vai no passe de sombra (base)

Medido no navegador (SwiftShader, WebGL2, 960×600), interceptando cada desenho da câmera do sol. "Fora": instâncias fora do volume da luz. "< texel": parte dos triângulos menor que um ponto do mapa.

Mapa inteiro (zoom 46): 66 chamadas, 492 mil triângulos, nenhuma instância fora do volume.

| Lote | Instâncias | Triângulos por forma | Na sombra | < texel |
|---|---|---|---|---|
| tree:puff | 1.573 | 42 | 66.066 | 32% |
| tree:alder | 2.263 | 26 | 58.838 | 28% |
| tree:pollard | 542 | 106 | 57.452 | 55% |
| tree:oak | 1.172 | 32 | 37.504 | 18% |
| bush | 659 | 40 | 26.360 | 80% |
| roof:0 | 190 | 97 | 18.430 | 48% |
| verde:jardim | 7 | 2.118 | 14.826 | 98% |
| wall:0 | 190 | 74 | 14.060 | 27% |
| demais (58 chamadas) | | | ~199 mil | |

De perto (zoom 7): 115 chamadas, 1,39 milhão. Casas da rua 299 mil (16 chamadas), enfeites (`prop`) 199 mil, árvores de longe ~270 mil (cerca de metade das instâncias fora do volume), árvores de perto e do meio ~230 mil.

Nenhum lote desenha a sombra do mesmo objeto duas vezes: a árvore emprestada ao anel de perto fica com escala zero no lote de origem.

## O que mudou

1. **Tampos.** O passe de sombra desenha as costas das faces. Face a menos de ~8° da horizontal, virada para cima, dá a frente a qualquer sol ou lua do jogo padrão (o mais baixo fica a 24°): a placa já a descartava. `shadeFirst` a deixa fora do trecho, sem mudar o corte das outras. Vale nas casas, na rua, nos marcos, nos jardins e em `gate|barn|shed|well|mureta|station`.
2. **`verde:jardim` de perto** passou pelo mesmo corte das outras formas dele (16.649 → 11.583). Este é um corte por área, não é sem perda: quem confere é a silhueta.

A primeira versão aplicava o item 1 a toda forma com corte, e a noite mostrou o erro: a pá do moinho gira, o tampo vira de costas e a sombra dela sumia de uma viga. Por isso a lista é de formas que ficam em pé.

## O que ficou de fora, e por quê

- **Árvores e arbustos.** De longe já têm 26 a 106 triângulos. O corte por área abriria buraco na copa (toda face de uma massa convexa é parte única da silhueta). Sem perda só sairiam as faces enterradas em outra massa: medido na Holanda, 0 a 8 triângulos por forma de longe (~12 mil no mapa inteiro, 0,7% do quadro). Pede ou uma análise na carga ou componentes ligados em código, e o pacote não tinha folga.
- **Instâncias fora do volume (de perto).** Cerca de metade das árvores. O lote é um desenho instanciado só; tirá-las pede reordenar instâncias (a cor e a fase do vento saem do índice) ou um lote à parte só para a sombra.
- **Enfeites de perto (199 mil)** e **chão**: não são árvores nem jardins; o chão não projeta sombra.
- **Lotes sem sombra visível:** nenhum foi desligado. Os de triângulos menores que um texel (arbusto, `verde:jardim`) ainda marcam o mapa.

## Medida

`node scripts/smoke.mjs`, Holanda, 301 peças, Alta, WebGL2, quadro que refaz a sombra.

| | Antes | Depois |
|---|---|---|
| Chamadas com / sem sombra | 193 / 127 | 193 / 127 |
| Triângulos com sombra | 1.636.333 | 1.621.903 |
| Triângulos sem sombra | 1.144.039 | 1.144.513 |
| De perto, chamadas com / sem | 282 / 164 | 284 / 165 |
| De perto, triângulos com sombra | 3.789.280 | 3.740.440 |
| De perto, triângulos sem sombra | 2.379.941 | 2.380.301 |
| 61 peças (`buffers-de-vertice`), triângulos com / sem | 397.099 / 278.522 | 395.518 / 279.796 |

As medidas de perto e a de 61 peças oscilam com a vida (chamadas e figuras mudam entre rodadas). O teto de triângulos de 300 peças na Alta desceu de 1.690.000 para 1.675.000. Nada foi medido em placa de vídeo real, e o tempo de quadro não foi medido.

## Imagem

Relógio e sorteio fixos; a base contra ela mesma dá 0 pixel diferente. Prancha: `sombras-etapa3.jpg`.

| Vista | Pixels diferentes | Acima de 12 níveis | Maior diferença |
|---|---|---|---|
| Holanda, zoom 46 | 0,255% | 0,0036% | 41 |
| Holanda, zoom 7 | 0,036% | 0 | 11 |
| Brasil, zoom 6 | 0,023% | 0,0005% | 22 |
| Provença, zoom 6 | 0,014% | 0 | 4 |
| Holanda, entardecer | 0,068% | 0 | 8 |
| Holanda, noite | 0,029% | 0 | 11 |

Em Holanda (zoom 46 e noite) e Brasil, comparamos também com `?sombra=base` dos dois lados (sombra inteira): a mesma diferença aparece (1.453, 158 e 128 pixels, contra 1.470, 168 e 130), e nenhum pixel acima de 12 fica fora dela. Ela vem da vista principal, não da sombra: o índice é o mesmo nos dois passes, os tampos foram para o fim dele, e duas faces no mesmo plano passam a se resolver na outra ordem. As sete vistas do `npm run compare` saem com 0% acima do limiar.

## Testes

`tests/sombra-contorno.ts`: silhueta de 1.929 formas (agora com as de perto), nenhum tampo no trecho das formas em pé, pá e roda conservam os tampos, sol de sombra a 9° ou mais em todo tema e hora, teto de triângulos de sombra por tema. Árvores não têm trecho de sombra, então não há silhueta delas a conferir. Mutações reprovadas: sem a regra do tampo, `KEEP` 0,7, tampo até 72°, regra também no que gira, sol 4° mais baixo.

`tests/street-houses.ts` media 94% da área no trecho da sombra; agora conta os tampos que saíram como cobertos, porque a placa já os descartava.

Fica um limite: `?luz=base` e `?poente=base` baixam o sol da sombra a 8°, no limite; ali um tampo muito inclinado poderia marcar a sombra e não marca.
