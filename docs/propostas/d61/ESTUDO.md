# D61: o relevo de cada tema e a montanha dos Alpes

Pedido do Roger (03/12/2026): aprofundar o estudo do relevo; os temas podem variar nesse quesito, para preservar as características locais; o tema novo, Alpes, só faz sentido num ambiente de montanha, e a escolha entre construir a montanha com peças ou em volta do tabuleiro ficou para esta avaliação.

Resposta curta: **os dois, em camadas**. As montanhas grandes ficam em volta do tabuleiro (dentro dele tapariam o jogo) e o tabuleiro vira o vale em degraus. O mesmo mecanismo dá a cada tema o horizonte que é dele: fiorde no Inverno, picos de tinta na bruma no Oriente, colinas do deserto no Egito, serras de campo e rocha vermelha no Brasil. A Holanda fica sem serra nenhuma, de propósito.

Tudo é só aparência: regra, pontuação, save e replay não mudam. `?serras=0` tira a cordilheira, para comparar com o mesmo build.

## 1. De onde partimos

Medida em 12 partidas de 60 peças por tema, na `main` (`f9542ee`): desvio-padrão da altura do chão, faixa do 10º ao 90º percentil, parte plana, serras e morros por partida e a maior cota de uma serra de peça.

| tema | estilo | platôs | ondulado | dp da altura | p10 a p90 | plana | serras/60 | morros/60 | maior cota |
|---|---|---|---|---|---|---|---|---|---|
| Holanda | dique | 0 | 0,45 | 0,180 | 0,06 a 0,52 | 16% | 0 | 11,6 | 0,07 |
| Egito | falésia | 1 | 0 | 0,148 | 0,05 a 0,42 | 23% | 3,3 | 0 | 1,00 |
| Oriente | serra | 2 | 0 | 0,190 | 0,05 a 0,53 | 19% | 7,8 | 9,6 | 1,32 |
| Brasil | serra | 2 | 0 | 0,190 | 0,05 a 0,53 | 19% | 4,1 | 5,9 | 1,15 |
| Inverno | serra | 2 | 0 | 0,190 | 0,05 a 0,53 | 19% | 4,8 | 7,0 | 1,15 |
| Guanabara | serra | 0 | 0,45 | 0,180 | 0,06 a 0,52 | 16% | 4,8 | 6,2 | 1,03 |
| Chamonix | serra | 0 | 0,45 | 0,180 | 0,06 a 0,52 | 16% | 5,5 | 6,3 | 1,16 |

Dois achados:

1. **O relevo é quase o mesmo em todos os temas.** O campo de alturas da Holanda é igual ao de Chamonix (mesmo desvio, mesma faixa), e os três temas de platô são idênticos entre si. O que muda de um tema para o outro é só o enfeite (quantas serras de peça, de que cor).
2. **A maior coisa que o jogo sabe desenhar tem 1,3 de altura.** A peça tem raio 1 e a serra precisa caber nela, então a serra de Chamonix tem a altura de três casas empilhadas. Lê como rochedo, não como montanha. E Chamonix era, até aqui, o tema sem platô: o mais plano dos temas de serra, sobre um fundo de pergaminho.

## 2. Peças ou em volta do tabuleiro?

A câmera do jogo olha de cima, entre 32° (de perto) e 50° (zoom aberto). Nessa vista, uma coisa de altura `h` esconde `h / 0,62` de chão atrás dela.

| opção | o que dá | o que custa |
|---|---|---|
| **A. Montanha em peça** (serra maior, ou peça especial de montanha) | fica no meio do jogo, à mão | uma serra de altura 3 esconderia quase 5 casas atrás dela; com o raio da peça em 1, a serra que cabe tem ~0,9 e nunca vira montanha; quanto mais alta, pior para ler o encaixe das bordas |
| **B. Só em volta** | montanha de verdade (6 a 7 de altura, sete vezes a serra da peça) sem tapar nada | o tabuleiro continuaria plano: uma maquete pousada no pé da serra, sem relação com ela |
| **C. Em camadas** (escolhida) | os gigantes em volta, o vale em degraus dentro, e a serra da peça como o rochedo que sobra no alto | três mecanismos pequenos em vez de um |

A opção C é a que foi feita:

- **Em volta: a cordilheira** (`Theme.relief.range`). Maciços grandes numa grade que sai da semente, cada partida com a sua serra. Duas leis seguram o tamanho de cada um pela distância à peça mais próxima: o **pé** nunca entra no anel das casas vazias da fronteira, e o **cume** nunca passa da linha de quem olha de uma casa da fronteira na inclinação mais baixa do jogo. Nada do que se joga fica coberto nem escondido. O tabuleiro cresce e a serra recua: o maciço perto da peça nova encolhe devagar até sumir, o vale se abre.
- **A montanha tem andares pela cota do mundo**: mata no pé, pasto, rocha e neve. O maciço que encolhe perto do tabuleiro vira um morro de mata; o gigante do fundo fica com a neve; a linha da neve é a mesma em toda a serra. Como a lei da vista já obriga o que está perto a ser baixo, o perfil alpino sai sozinho: vale, pré-alpes de mata, rocha, gigantes nevados.
- **O pé sai da névoa.** Em vez de trocar o fundo de pergaminho por um chão verde (testado: o tabuleiro perdia contraste), os maciços saem de uma barra de névoa na cor do vazio. O vale ainda não explorado está debaixo da névoa, e ela se levanta onde se joga. É o "mar de nuvens" dos Alpes.
- **Dentro: o vale em degraus.** Os Alpes passam a ter os platôs da semente (`levels: 2`), que já existiam no Brasil, no Inverno e no Oriente: fundo do vale, ombros e alpes altos, com encosta entre eles e os rios caindo em cachoeira. E a serra da peça cresce com o platô (`relief.crest`): menor no fundo do vale, maior no alto.

A lei da vista vale para a inclinação da curva do zoom. Quem inclina a câmera além disso à mão (até 18°) olharia através dos maciços do lado de cá: esses baixam até a linha de vista real, e o que ficaria debaixo da câmera baixa até ficar 1,4 abaixo dela. Na vista normal isso nunca acontece.

Pranchas: `01-alpes-vista.jpg` (antes e depois, câmera baixa), `02-alpes-cima.jpg` (zoom aberto), `03-alpes-jogo.jpg` (vista de jogo), `04-alpes-horas.jpg` (hora dourada e noite), `05-alpes-inicio.jpg` (5 e 20 peças).

## 3. O relevo próprio de cada tema

O horizonte de cada lugar, com o que foi posto e por quê. As cotas são do mundo do jogo (a peça tem raio 1).

| tema | o lugar | o que o tema ganhou | dados |
|---|---|---|---|
| **Alpes** (Chamonix) | vale glaciar entre maciços de 4 mil metros; andares de mata, pasto, rocha e neve | cordilheira alta com os quatro andares, saindo da névoa; platôs com cachoeira; serra da peça maior no alto | altura 6,4, densidade 0,72, mata até 1,0, pasto até 1,55, neve de 2,15 |
| **Inverno Nórdico** | fiorde: paredões que saem direto do mar, neve quase até a água | maciços mais em pé (largura 0,85 da altura), rocha escura entrando na água sem praia, neve a partir de 1,1 | altura 5,2, densidade 0,6 |
| **Terraços do Oriente** | os picos das pinturas a tinta: pináculos estreitos, pé perdido na bruma | pináculos (largura 0,55 da altura), mata nas faces deitadas até o topo, e bruma no pé mesmo sobre o mar | altura 5,8, densidade 0,5 |
| **Egito do Nilo** | o vale estreito entre as colinas do deserto (o cume de Tebas tem forma de pirâmide) | colinas baixas e largas de arenito, sem mata nem neve, afundando na areia | altura 3,2, densidade 0,55, largura 1,5 |
| **Brasil Dourado** | as serras de Minas: campo até o alto, mata nas grotas, rocha vermelha nas faces em pé | serras médias e largas, mata só no pé, capim dourado até o cume | altura 3,6, densidade 0,65, largura 1,45 |
| **Holanda Dourada** | pôlder abaixo do mar: o horizonte é uma linha | **nada, de propósito.** O relevo da Holanda é o dique e o mar em volta; uma serra ali seria mentira | sem `range` |

Pranchas: `06-inverno.jpg`, `07-oriente.jpg`, `08-egito.jpg`, `09-brasil.jpg` (antes e depois) e `10-noite.jpg`.

Para os três temas novos, que estão no PR #176 e são de outra thread, fica a sugestão (não foi feita aqui):

- **Provença:** a crista de calcário branco dos Alpilles: baixa e comprida (altura ~3, largura 1,3), rocha clara, mata rala de garrigue só no pé, sem neve.
- **Nova Inglaterra no outono:** os Apalaches: morros redondos cobertos de mata até o topo (altura ~3, largura 1,6, `treeline` 99), na cor da folhagem de outono.
- **Capadócia:** o relevo é dela (chaminés de fada dentro das peças); em volta caberiam mesas baixas de tufo (altura ~2,2, largura 1,8, só rocha), mas a decisão é da thread do tema.

## 4. O que cada peça de código faz

- `src/core/ranges.ts` (puro): a grade dos maciços (função só da semente e do tema) e as duas leis. Recalcula tudo do conjunto de peças, nunca da ordem das jogadas.
- `src/core/massif.ts` (puro): o molde do maciço (um campo de alturas facetado com cume, ombros, cristas e grotas; 3 moldes) e o perfil dele que as leis leem (alcance do pé e coroa).
- `src/render/rangeLayer.ts`: o molde como geometria, 3 lotes instanciados e o tamanho que anda aos poucos (o recuo pelo tempo do mundo; o limite da câmera pelo tempo real).
- `makeRangeMaterial` em `src/render/materials.ts`: os andares pela cota do mundo, o pé no entorno do tema, a neve do inverno e a sombra das nuvens.
- `Theme.relief.range` e `Theme.relief.crest` em `src/themes/types.ts`: o tema só preenche dados (invariante 8).
- `tests/ranges.ts`: as duas leis conferidas por força bruta, com os vértices de verdade de cada maciço, contra todas as casas do tabuleiro e da fronteira, em 90 tabuleiros; a ordem das peças não muda a serra; uma peça a mais nunca faz um maciço crescer.
- `tests/range-layer.ts`: a camada desenha sempre a serra da semente e do tema de agora (também depois de outra partida ou de outro tema), recua pelo tempo do mundo e baixa com a câmera rasante.

### Revisão independente (04/12)

Um agente revisor leu o PR #179 antes do merge e o reprovou por um defeito real: ao começar outra partida ou trocar de tema, a camada guardava em cada casa da grade o maciço antigo (lugar, tamanho e molde) e lhe dava a escala calculada para o novo, o que podia pôr um pé dentro de uma casa ou um cume na frente da fronteira. Corrigido (a lista recomeça quando a semente ou as medidas do tema mudam) e coberto pelo teste novo. Na mesma passagem:

- **A lei da vista deixou de supor um cone.** Os ombros do molde ficam acima da reta do cume ao pé. Medido com os vértices de verdade: nos 90 tabuleiros do teste a lei antiga não chegou a ser furada (o ponto mais alto visto de uma casa ficava a 0,592 de tangente, contra o limite de 0,627 do jogo), mas a conta não o garantia para os maciços largos (Egito e Brasil poderiam chegar a 0,66). A lei nova usa a coroa do molde e fica em 0,574, abaixo dos 0,58 que ela promete.
- **O recuo da serra anda pelo tempo do mundo** (invariante 13: no vídeo, 1/60 por quadro; na foto, parado). Só o limite da câmera segue o tempo real.
- **Sem piscar na troca:** depois de uma troca instantânea o limite da câmera já vale no primeiro quadro.

O que não mudou: a serra de dentro das peças (`relief.ts`, que a Capadócia também usa) e o campo de alturas dos outros temas.

## 5. Custo

Captura por software (o FPS não vale; valem triângulos e chamadas), Alta, semente 7.

| tema | peças | triângulos antes | depois | diferença | draw calls |
|---|---|---|---|---|---|
| Alpes | 60 | 214 mil | 235 mil | +9,5% (cordilheira +7,3%, platôs +2,2%) | 81 para 85 |
| Alpes | 300 | 986 mil | 1 026 mil | +4,0% (cordilheira +2,5%) | 99 para 104 |
| Inverno | 60 | 243 mil | 257 mil | +5,6% | +3 |
| Oriente | 60 | 313 mil | 324 mil | +3,4% | +3 |
| Egito | 60 | 276 mil | 289 mil | +4,7% | +3 |
| Brasil | 60 | 320 mil | 336 mil | +4,8% | +3 |

A cordilheira cresce com o contorno do tabuleiro, não com a área: de 61 a 89 maciços de ~175 triângulos com 60 peças, 139 com 300 (24 mil triângulos). Com poucas peças é onde pesa mais em proporção (com 5 peças são 11 mil de 35 mil); com 300 fica em 2,5%. Na Baixa e na Média entra o molde leve (~60 triângulos). Os maciços não fazem sombra própria (cobririam o tabuleiro) e recebem a das nuvens.

O que só uma placa de verdade mede: o custo de preencher os pixels dos maciços com o zoom aberto. O material faz quatro leituras de ruído por pixel, menos que o chão.

## 6. O que fica em aberto

1. ~~Quais temas ficam com a serra.~~ **Decidido pelo Roger em 04/12/2026: os cinco** (Alpes, Inverno, Oriente, Egito e Brasil); a Holanda segue plana. Cada um é uma linha de dado no arquivo do tema.
2. **A linha `relief:` de `chamonix.ts` e de `oriental.ts`** também é mexida pela thread de vegetação (`slopeTrees`) e a de `chamonix.ts` pela de arquitetura (o redesenho dos Alpes): o conflito é juntar os campos.
3. **Platôs nos Alpes mudam o tabuleiro de quem já joga Chamonix** (só a aparência; partidas salvas abrem iguais nas regras).
4. **Vegetação por altitude dentro das peças** (bordo embaixo, abeto no meio, lariço no alto) é da thread de vegetação; o nível da casa já chega ao `buildTile` (`opts.levels.own`), então ela pode usar o mesmo dado que a serra usa.
5. **GPU real:** conferir a Alta e o Ultra no PC do Roger com o zoom aberto nos Alpes.
