# Visual, rodada 2, onda V, segunda rodada: o cenário cresce com o mapa

01/12/2026 · base `main` em `155fc43` · continua a [onda V](ONDA-V.md).

Pedido do Roger depois de ver a onda V: "O caminho é esse. Aprovo e peço que se aprofunde nos detalhes. Podemos pensar no triplo ou mais em elementos, que vão aparecendo e deixando o cenário mais complexo conforme o mapa cresce". Esta rodada faz as duas coisas: triplica os tipos de detalhe por tema e faz cada peça ganhar detalhes aos poucos, conforme o mapa fecha em volta dela. Tudo segue sendo dado do tema (`Theme.details`), só aparência: sem `SAVE_VERSION`, sem pontos, sem replay.

## Como o cenário cresce

Cada peça tem uma **camada** de 0 a 3 (`src/core/settled.ts`): quantas das 18 casas a até 2 passos dela estão ocupadas. Com menos de 9 a peça é fronteira (camada 0); 9, 13 e 16 abrem as camadas 1, 2 e 3. A conta depende só do conjunto de peças no mapa, nunca da ordem das jogadas; só sobe; e a própria casa não entra, então o fantasma, a peça caindo e a peça assentada mostram a mesma coisa.

Cada camada **acrescenta** ao que a de baixo pôs: nada some e nada muda de lugar. A peça da fronteira nasce como na onda V; quando o mapa cresce em volta, ela ganha o que a camada nova traz, no quadro seguinte ao da jogada.

| Camada | O que entra |
| --- | --- |
| 0, fronteira | um enfeite em parte das casas, uma banca na pracinha, lavrador, espantalho, rebanho com pastor, lavadeira (a onda V) |
| 1 | mais enfeites de quintal e os primeiros na beira da estrada, da lavoura, do pasto, da mata e da margem; a segunda banca e o **vendedor** atrás do balcão; **galinhas** ciscando; flores à porta; arbustos ao pé das casas; tufos de flor no pasto |
| 2 | enfeites de praça; o **cão** sentado à porta; o **pescador** de vara na margem; o **lenhador** ao pé de uma árvore; a **fogueira** do pastor; árvores de quintal; a **cerca de divisa** entre a vila ou a lavoura e o terreno ao lado; **bandeirolas** na pracinha; a colheita em fileira na beira da parcela |
| 3, miolo | o segundo lavrador, outra divisa cercada, outro fio de bandeirolas e mais uma rodada de tudo |

Primeira tentativa, descartada: a camada pela distância até a casa vazia mais próxima. No mapa de verdade (braços e baías, não um disco) quase nada saía da fronteira: com 300 peças, nenhuma chegava à camada 3. A regra da vizinhança espalha bem:

| Peças no mapa | Camada 0 | Camada 1 | Camada 2 | Camada 3 |
| --- | --- | --- | --- | --- |
| 46 | 12 | 19 | 15 | 0 |
| 141 | 21 | 40 | 58 | 22 |
| 301 | 34 | 74 | 107 | 86 |

## O que entrou

- **De 10 para até 32 tipos de detalhe por tema** (Brasil 32, Oriente 31, Egito e Chamonix 29, Guanabara 27, Inverno 24), e de 2 detalhes por peça na fronteira para 16 a 19 no miolo (média da amostra do teste, flores inclusive).
- **Nove kits de enfeite novos** em código (`src/render/kits/vila.ts`): vasos, cestos, sacos, feixes de colheita, tina, marco de pedra, cercado de quintal, bandeirolas e o lance de cerca de divisa. Com os 11 da onda V são 20, e cada tema escolhe de 21 a 25 combinações de enfeite e lugar (`scatter`), em sete lugares: quintal, praça, beira da estrada, lavoura, pasto, mata e margem.
- **Gente e bicho novos:** vendedor, pescador (balança a vara e dá um puxão de tempos em tempos), lenhador, galinhas e cão. Somem de longe e à noite, como os aldeões.
- **Verde e cor que leem de longe:** arbustos e árvores pequenas da mata do tema ao lado das casas, flores à porta e no pasto, cerca de divisa e bandeirolas. São quase todos cópias de kits que o tema já tinha, sem lote novo.
- **Os enfeites parados não custam mais draw call por tipo.** Antes cada tipo de enfeite era um lote por região; agora todos os enfeites parados de uma região vão numa malha só (`src/render/propLayer.ts`), com os vértices já no lugar, e a malha some de longe junto com as árvores leves. É o que deixa triplicar os tipos sem estourar o orçamento.
- **Modelos do catálogo entram pela mesma porta.** Combinado com a thread dos acervos: um enfeite pode ser `modelo:<id>` (lampião, balde, fonte, banco...), posto pelo mesmo mecanismo de lugar e camada. Conferi com três modelos; quem liga isso no jogo é a chave `?modelos`, e o preenchimento por tema fica com aquela thread.
- **Ganchos:** `?camadas=0..3` força a camada de todas as peças (capturas da mesma ilha em cada camada) e `window.__tiers()` conta as peças por camada. A Baixa para na camada 1 e a Média na 2.

![A mesma vila do Brasil nas camadas 0, 1, 2 e 3](14-ondaV2-camadas.jpg)

*Prancha 14. A mesma vila do Brasil com a camada forçada (`?camadas=0..3`): da fronteira ao miolo entram os arbustos e as árvores de quintal, os barris, as cercas, as flores.*

![A mesma vila com 46 e com 141 peças, no Brasil e em Chamonix](15-ondaV2-cresce.jpg)

*Prancha 15. Sem forçar nada: a mesma vila com 46 e com 141 peças no mapa. A diferença aqui é pequena, porque a vila do meio já estava na camada 2 com 46 peças; quem mais muda é a borda antiga do mapa.*

![Bancas e vendedor no Oriente, pescador na Guanabara, vilas do Inverno e do Egito no miolo](16-ondaV2-gente.jpg)

*Prancha 16. De perto, na camada 3: a feira do Oriente com o vendedor, o pescador na margem da Guanabara ao lado da cerca e dos cestos, e as vilas do Inverno e do Egito.*

![Egito, Oriente, Inverno e Guanabara na camada 3](17-ondaV2-temas.jpg)

*Prancha 17. Os outros temas na camada 3, no zoom de jogo de perto.*

## Como conferi

- **`tests/details.ts`** reescrito: a camada contra um oráculo escrito no teste (nunca cai, só muda ao alcance da jogada, não depende da ordem); 12 desenhos de peça × 160 sementes × 7 temas × 4 camadas: o chão e a decoração de antes não mudam, cada camada é prefixo exato da seguinte, nada se empilha, cada coisa só na peça que a pede e só a partir da camada dela, tudo aparece na amostra, o tema sem `details` não ganha nada, e os 20 kits montam com até 260 triângulos.
- **`npm run check`** passa (typecheck, 27 testes, build). **`npm run smoke`**: os casos WebGL2 passam e o caso do orçamento (Holanda, 61 peças) fica em 146 draw calls (teto 160) e 53 programas de shader (teto 61); os casos WebGPU caem neste contêiner com `WebGPU Device Lost`, como na `main`, e ficam para a CI.
- **`npm run scene`**: a cena montada jogada a jogada é igual à reconstrução integral nos 20 casos (a malha de enfeites entra na assinatura da cena). Depois do último ajuste da malha repeti os 6 casos de temas com detalhes, e passaram.
- **Orçamento** (300 peças, Alta, WebGL2, `scripts/stress.mjs`):

| Vista, 300 peças, Alta | Draw calls | Triângulos |
| --- | --- | --- |
| Brasil, ilha inteira (enquadramento padrão), `main` | 123 | 1416 mil |
| Brasil, ilha inteira, com as duas rodadas da onda V | 124 (+0,8%) | 1440 mil (+1,7%) |
| Brasil, de perto (`zoom=10`), `main` | 132 | 2146 mil |
| Brasil, de perto, com as duas rodadas | 143 (+8,3%) | 2359 mil (+9,9%) |
| Chamonix, de perto, `main` | 105 | 1361 mil |
| Chamonix, de perto, só a camada 0 (a onda V de antes) | 109 (+3,8%) | 1417 mil (+4,1%) |
| Chamonix, de perto, com as duas rodadas | 119 (+13,3%) | 1568 mil (+15,2%) |

A base é a `main` sem nenhum detalhe vivo (o PR ainda não entrou), então a tabela soma a onda V e esta rodada. Com a ilha inteira na tela os enfeites e a gente parada estão escondidos e o custo é quase nulo. De perto, com o mapa de 300 peças todo dentro do quadro (o pior caso), Chamonix passa da regra dos ~10%: fica registrado aqui e no commit, porque o pedido foi justamente triplicar os elementos. Três cortes já estão dentro desses números: os enfeites parados numa malha por bloco de 12×12 casas (antes da malha, cada tipo seria um draw call: mais de 20 por tema), sem as faces viradas para baixo (1 em cada 6 triângulos), e fazendo sombra só com a câmera bem perto. O que mais pesa são os enfeites em código (uns 110 triângulos cada, 3 por peça na camada 2); o verde de quintal e as flores, que são o que mais aparece, custam pouco (uns 60 triângulos por peça).

## Ressalvas

- **De longe a diferença é discreta.** Com a ilha inteira na tela o que se nota são as manchas de verde e de flor entre as casas e as cercas; o grosso dos enfeites é detalhe de perto, e a malha deles some no zoom aberto. As bandeirolas ainda leem mal mesmo de perto (o fio é fino demais para a escala) e pedem outro desenho. A escala do jogo manda: uma pessoa tem 1/4 da altura de uma casa.
- **A Holanda segue sem `details`** (tema com o Astra). Quando ele liberar, basta preencher o campo no tema.
- **Tudo conferido por software.** Falta olhar numa GPU de verdade o balanço do pescador e o soluço de refazer as vizinhas quando a camada sobe (2 peças por quadro, só a decoração).
- **Os sítios de lavoura do Brasil** (#153) entraram na `main` hoje e convivem com os detalhes (os testes dos dois passam), mas não olhei peça a peça se um enfeite cai em cima de um sítio.

## Próximo

Preencher os modelos do catálogo por tema (`applyModelos`, thread dos acervos), a roda-d'água girando, os `details` da Holanda e, se o Roger quiser mais presença de longe, peças maiores de cenário por camada (pomar cercado, horta comunitária, feira de dia de mercado).
