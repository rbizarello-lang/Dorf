# Dez níveis da vila

Pedido do Roger em 28/12/2026: "Mais níveis: sugiro 10". Lido como os níveis da vila, que eram quatro (0, 500, 1.500 e 3.000 pontos).

## O problema dos quatro níveis

O último nível chegava por volta da jogada 70, na metade de uma partida do Clássico. Dali até o fim a barra do placar ficava parada e a vila não mudava mais.

## A curva

As quatro eras ficam nas pontuações de sempre (níveis 1, 3, 5 e 7). Entram três níveis entre elas e três depois da última.

| Nível | Pontos | Jogada (mediana) | Partidas que chegam | O que a vila ganha |
|---|---|---|---|---|
| 1 | 0 | começo | 100% | a primeira era |
| 2 | 200 | 8 | 100% | até metade dos tipos de casa já com a forma da era II; a obra do próximo Centro na praça |
| 3 | 500 | 17 | 100% | **era II**: Centro novo, casas, carta, +3 peças, marco, +1 ajuda, passeio e foto |
| 4 | 900 | 26 | 100% | a feira na praça; casas a caminho da era III (Holanda e Inverno); a obra do próximo Centro |
| 5 | 1.500 | 39 | 100% | **era III** |
| 6 | 2.200 | 54 | 100% | árvores e flores na praça; casas a caminho da era IV (Holanda, Inverno, Alpes e Provença); a obra do próximo Centro |
| 7 | 3.000 | 71 | 98% | **era IV** e, na peça de vila seguinte, a maravilha |
| 8 | 4.000 | 86 | 95% | a luz de rua na praça, que acende à noite |
| 9 | 5.500 | 114 | 82% | a feira grande, com as mercadorias do lugar |
| 10 | 7.000 | 140 | 48% | as bandeiras do tema e as bandeirolas, com o passeio da câmera e a foto |

A coluna das jogadas e a das partidas são do laboratório de regras (`npm run regras`), Clássico, tema Holanda, jogador `economia` (o mais forte dos três), 80 partidas. Nas outras medidas, em porcentagem das partidas que chegam aos níveis 7, 8, 9 e 10:

| Partidas | 7 | 8 | 9 | 10 |
|---|---|---|---|---|
| Clássico, Holanda, joga a melhor da vez (`guloso`) | 69 | 56 | 38 | 10 |
| Clássico, Holanda, `pontos` | 96 | 94 | 78 | 49 |
| Clássico, Egito, `economia` | 97 | 95 | 85 | 57 |
| Clássico, Oriente, `economia` | 100 | 98 | 93 | 65 |
| Clássico, Provença, `economia` | 97 | 93 | 75 | 50 |
| Desafio do dia | 97 | 92 | 77 | 53 |
| Estrada Real | 100 | 100 | 88 | 73 |
| Relevo | 100 | 98 | 93 | 78 |
| Terra contínua | 97 | 93 | 67 | 40 |
| Exploradores | 100 | 100 | 98 | 88 |

A Partida rápida (30 peças) acaba no nível 4. No Entrepostos a vila sobe pelos mesmos pontos, com o aviso, o Centro e a praça, mas o placar e os cartões de marco falam da viagem, que é contada pelas entregas.

## Quantas casas mudam

Tipos de casa cuja geometria muda ao chegar a cada nível, medidos em `tests/niveis.ts`. Quando um tipo só muda entre duas eras, ele muda na virada da era. O cartão do nível fala em "casas renovadas" só onde alguma muda.

| Tema | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|
| Holanda Dourada | 3 | 3 | 1 | 2 | 2 | 3 |
| Egito do Nilo | 2 | 3 | 0 | 1 | 0 | 0 |
| Terraços do Oriente | 3 | 3 | 0 | 1 | 0 | 0 |
| Brasil Dourado | 3 | 3 | 0 | 1 | 0 | 0 |
| Inverno Nórdico | 2 | 3 | 1 | 2 | 1 | 1 |
| Alpes | 2 | 2 | 0 | 1 | 1 | 2 |
| Provença | 3 | 3 | 0 | 1 | 2 | 2 |
| Nova Inglaterra | 2 | 3 | 0 | 1 | 0 | 0 |
| Capadócia | 2 | 2 | 0 | 0 | 0 | 0 |

## O que não muda

- **O placar, a pilha e as partidas salvas.** O nível sai só da pontuação (`Board.level`, `Rules.levelScores`), nada vai no save e `SAVE_VERSION` segue 16. Peças, cartas, marco e maravilha continuam nas eras.
- **As ajudas do "Onde encaixa".** Continuam uma por missão e uma por era. Uma por nível daria seis a mais por partida, e o pedido de 26/12 era facilitar menos.
- **A implantação das vilas.** Nenhuma casa muda de lugar nem de frente. A praça são decorações a mais na peça inicial, postas depois de tudo (`src/render/plaza.ts`), e `tests/niveis.ts` confere que o resto da peça sai igual.

## Os níveis dariam peças?

Medido com `levelTiles: 1` (+1 peça em cada um dos seis níveis novos), semente a semente contra a base: o placar sobe 11,2% ± 1,4 (`guloso`), 7,8% ± 0,7 (`pontos`) e 7,1% ± 1,0 (`economia`), e a partida passa de 152 para 163 peças no `economia`. Pediria `SAVE_VERSION` novo, o que derruba as partidas em andamento e deixa os recordes antigos mais fáceis de bater. Fica em 0; a regra já está escrita e testada (`Rules.levelTiles`) se o Roger quiser ligar, e faltaria só o aviso da jogada contar essa peça (`placeNotes.ts`).

## Na tela

- O placar diz "Nível 4 · Vila do porto", e a barra enche até o próximo nível.
- Cada nível tem cartão com o que trouxe. O passeio de 9 s com a foto fica nas eras e no nível 10; nos outros a câmera não sai do lugar, e a praça muda com poeira e uma onda dourada mais fraca.
- O Almanaque mostra o maior nível de cada paisagem. O registro antigo, que só tinha a era, vale o nível que a abre.

## Os nomes

Os quatro nomes de antes seguem nos níveis das eras (em negrito). Os outros seis de cada tema são novos.

| Tema | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Holanda Dourada | **Aldeia de pôlder** | Aldeia do dique | **Vila mercante** | Vila do porto | **Cidade das guildas** | Cidade dos canais | **Século de Ouro** | Cidade das tulipas | Cidade dos armazéns | Veneza do Norte |
| Egito do Nilo | **Pré-dinástico** | Primeiras Dinastias | **Antigo Império** | Nomos do Nilo | **Médio Império** | Celeiros do Faium | **Novo Império** | Cidade dos templos | Cidade dos obeliscos | Tebas das cem portas |
| Terraços do Oriente | **Mura** | Aldeia dos arrozais | **Vila de mercado** | Vila dos artesãos | **Vila de posta** | Vila do templo | **Cidade de castelo** | Cidade das pontes | Cidade das lanternas | Grande Edo |
| Brasil Dourado | **Pouso** | Capela | **Arraial** | Freguesia | **Vila Rica** | Vila dos sobrados | **Cidade** | Cidade das ladeiras | Cidade das igrejas | Imperial Cidade |
| Inverno Nórdico | **Sítio** | Casario | **Vilarejo** | Aldeia do fiorde | **Entreposto** | Porto mercante | **Burgo** | Burgo do bispo | Burgo do rei | Capital do Norte |
| Alpes | **Alpe de verão** | Aldeia dos pastores | **Vila do vale** | Vila dos guias | **Estação alpina** | Estação dos hotéis | **Grande hotel** | Estação de inverno | Cidade da montanha | Capital do alpinismo |
| Provença | **Mas** | Lugarejo | **Aldeia** | Aldeia do campanário | **Burgo do mercado** | Burgo das oliveiras | **Cidade das fontes** | Cidade dos plátanos | Cidade das feiras | Capital da Provença |
| Nova Inglaterra | **Clareira** | Colônia | **Povoado** | Povoado da capela | **Vila da praça** | Vila do correio | **Cidade do moinho** | Cidade da estação | Cidade do colégio | Cidade na colina |
| Capadócia | **Celas de eremitas** | Refúgio escavado | **Aldeia de tufo** | Aldeia dos vinhedos | **Vila dos pombais** | Vila dos mosteiros | **Cidade das igrejas** | Cidade subterrânea | Cidade dos afrescos | Metrópole bizantina |

## Como conferir

`window.__nivel(n, idade?, zoom?)` mostra a vila no nível `n` (1 a 10) sem mexer na partida. O teste é `npm test -- niveis`, e o oráculo do nível está em `tests/logic.ts`.
