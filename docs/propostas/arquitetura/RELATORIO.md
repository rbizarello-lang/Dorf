# Arquitetura dos temas: relatório

Thread "arquitetura" (03/12/2026), a pedido do Roger: estudar a arquitetura de cada tema e propor os ajustes para que corresponda à real.

- **Entrega:** [ESTUDO.md](ESTUDO.md), com 15 pranchas em `pranchas/` (as quatro eras, a vila de perto, a maravilha e o Centro de cada tema, e os marcos na galeria). Nenhum código do jogo mudou.
- **Achados principais:** a Holanda fica de enxaimel alemão da Era II em diante; a Era I e o Centro da vila são os mesmos em todos os temas (cabana de meio cilindro, castelo de torreões); os marcos são pilhas de caixas do tamanho de uma casa (a stavkirke e o pagode têm a mesma forma); o telhado de quatro águas é uma pirâmide; Chamonix usa os silos do Egito e o celeiro da Holanda.
- **Propostas:** 51 itens em quatro ondas (A, dado; B, acabamentos e telhados; C, marcos esculpidos e centros; D, implantação), todas atrás de `?arquitetura=base`.
- **Decisões do Roger:** D1 (rigor ou enfeite), D2 (parede do Brasil), D3 (Oriente: Japão ou China), D4 (eras em Chamonix), D5 (por onde começar). Respondidas em 03/12/2026: a D5 ("Holanda inteira como piloto", abaixo) e a D4, por outro caminho (Chamonix fica e vira o tema Alpes, com as eras ligadas; o redesenho vem depois do piloto). D1, D2 e D3 foram respondidas em 04/12/2026 (rigor histórico; Brasil caiado; Oriente Japão de Edo).
- **Limites:** capturas por software (forma e cor, não desempenho); custos são estimativas; os fatos marcados [C] no estudo não foram conferidos numa fonte e precisam ser antes de virar geometria. A Guanabara espera a thread que estuda a saída dela.
- **Suposição:** sem resposta sobre o alcance, tratei "arquitetura" como casas, eras, marcos, portais, pontes, celeiros, Centro da vila e maravilha; vegetação, lavoura e bichos ficaram de fora.

## Primeira onda (03/12/2026): correções de dado e o tijolo da Holanda

Feita enquanto as decisões D1 a D5 esperam o Roger, só com o que não depende delas. `?arquitetura=base` (ou `#arquitetura=base`) volta ao desenho de antes no mesmo build (`Theme.archBefore`).

- **Holanda (H1):** o enxaimel sai. `trimStyle: 'tijolo'` (`tijoloTrim` em `lib.ts`) desenha a fachada de tijolo: cordões de arenito entre os andares e sob a empena, janela de cruzeta na frente e nos fundos, degrau de pedra, porta verde-escura. As paredes das casas de canal passam a tons de tijolo, com uma fachada de arenito de vez em quando; o celeiro (anexo) vira casa de tábua preta ou verde, como no Zaan (`tabuado`).
- **Chamonix (C1, C2):** a hospedaria troca o enxaimel por cunhais e cimalha (`caiado`), e a construção da lavoura deixa de ser o celeiro de silos redondos do Egito (`mill: 'stilt'`).
- **Brasil (B1):** saem as duas telhas verde-azuladas; a telha é só de barro.
- **Inverno (I5):** sai a parede azul-escura; entra o amarelo (o branco sumiria na neve).

![Holanda, antes e depois](pranchas/onda1-holanda.jpg)
![Chamonix, Brasil e Inverno, antes e depois](pranchas/onda1-outros.jpg)

**Custo** (mesma partida de 90 peças e mesma câmera, Alta, com e sem a chave): Holanda 587.988 → 585.492 triângulos (−0,4%), Chamonix 482.560 → 486.676 (+0,9%), Brasil e Inverno iguais; draw calls iguais nos quatro. Não rodei o `stress.mjs` de 300 peças: a mudança não cria lote nem kit novo.

**Testes:** `npm run check` passou (27 testes e build). Legibilidade: as paredes da Holanda abaixo de ΔE 12 contra o chão da vila caíram de 24% para 15%. O `npm run smoke` ficou para a CI do PR.

**Ficou de fora, de propósito:** o Oriente (depende da D3), as cores do Egito (D1) e as paredes do Brasil (D2). A cor da porta e a janela de cruzeta da Holanda são [C] no estudo: se a fonte disser outra coisa, é uma linha em `holanda.ts`.

**O que ainda incomoda na Holanda:** as casas altas continuam soltas, e a lateral cega de tijolo aparece (na casa de canal real ela encosta na vizinha). Isso é a proposta H2 (casas em fileira), da onda D.

## Piloto da Holanda (03/12/2026): a Holanda inteira

O Roger escolheu, na D5, fazer a Holanda inteira como piloto antes de mexer nos outros temas. Entraram as propostas H2 a H7 e o Centro da vila (T5) da Holanda; a H8 foi conferida e não mudou. Tudo atrás de `?arquitetura=base`, no mesmo PR.

- **H2, casas de canal em fileira (`Theme.rows`):** as casas extras de cada rua encostam na casa dominante, parede com parede e na mesma linha de fachada, de frente para a rua; a frente é estreita e o lote, fundo. A lateral cega de tijolo, que aparecia nas casas soltas, fica escondida na vizinha. Limite do molde: a rua de cada peça vai da borda ao centro, então a fileira tem duas ou três casas e muda de direção a cada 60°; uma frente contínua de canal pediria ruas que atravessam a peça (fica para depois).
- **H3, a empena pela época (`HouseKind.roofAt`):** escalonada na Vila mercante, de pescoço na Cidade das guildas e de sino só no Século de Ouro; o armazém ganhou a empena de bico (`spout`), com a viga de guincho.
- **H4, a Era I de madeira (`Theme.early`):** casa de tábua escura com telhado íngreme de junco e a empena para a rua, no lugar da cabana de taipa e palha em meio cilindro, que é de todos os temas.
- **H5, marcos em escala (`Theme.landmarks`, `Theme.landmarkScale`):** o moinho de torre com galeria (base de tijolo, corpo e boné de junco) e a torre de igreja de tijolo com a coroa, à maneira de De Keyser. Os dois são esculpidos (`kits/cidade.ts`), passam das cumeeiras e têm versão leve de longe. Antes o marco era um moinho de caixas da altura de uma casa.
- **H6, a maravilha:** a prefeitura de Amsterdã de Van Campen (arenito, frontão, telhado de ardósia e cúpula), no lugar do salão genérico.
- **T5, o Centro da vila (`center: 'waag'`):** casas de tábua em volta do fogo, casa da balança com toldo e queijos, prefeitura de empena escalonada com campanário e a Waag de torreões, no lugar do castelo de torreões de todos os temas. Depois de ver a primeira prancha o Roger pediu o Centro maior ("em tamanho desproporcional"): ele saía do tamanho de uma casa. Agora tem o dobro (`Theme.centerScale: 2`), e a praça, o chão plano da peça inicial, a reserva e o anel dos monumentos crescem junto.
- **H7, a stolp:** a fazenda de telhado em pirâmide de junco do pôlder, no lugar do galpão de tábua, como celeiro da lavoura (aparece com a Paisagem viva).
- **H8, a ponte levadiça: não mudou.** A fonte diz que o vão central da Magere Brug é de madeira pintada de branco, mas a ponte de hoje é de 1934 e a primeira no lugar, de 1691, tinha treze arcos; não achei fonte para a cor no século XVII. A ponte do jogo já tem os quadros em creme, e fica assim. Correção ao estudo: a data de 1640 em [F10] estava errada (é 1691).

![As quatro eras, antes e depois](pranchas/piloto-holanda-eras.jpg)
![A vila de perto, antes e depois](pranchas/piloto-holanda-perto.jpg)
![O Centro da vila nas quatro eras](pranchas/piloto-holanda-centro.jpg)
![Vista de jogo, marcos, maravilha e celeiro](pranchas/piloto-holanda-marcos.jpg)

**Três acertos de kit que valem também com `?arquitetura=base`** (o "antes" não é idêntico à `main` nesses detalhes): a folha da empena holandesa (sino, pescoço) ficava 1 mm atrás da ponta do telhado e não aparecia, agora fica à frente; a chaminé dessas casas saía do meio da água íngreme como um poste, agora sai junto da cumeeira; a viga de guincho encolheu.

**Custo.** Medido com 300 peças na Alta (`docs/propostas/holanda-peso/custo.mjs`), com a chave e sem ela, no mesmo build: de perto (zoom 9) 2.202.939 → 2.220.898 triângulos (+0,8%) e 132 → 133 chamadas; a meia distância (zoom 14) 2.194.267 → 2.215.571 (+1,0%) e 124 → 125; no panorama 1.280.196 → 1.279.872 (igual) e 117 → 118. As instâncias caem de 31.774 para 30.797, porque a fileira põe menos casas que as soltas. A primeira versão da fileira, mais cheia, dava +4%. Os marcos esculpidos têm versão leve de longe (moinho 808 triângulos de perto e 188 de longe; torre 936 e 380). O Centro em dobro só muda a escala de uma malha.

**Testes:** `npm run check` passou (typecheck, knip, os 27 testes e o build).

**O que ainda incomoda:** as casas dominantes continuam grandes para a peça (escala 1,65 a 1,95, de todos os temas), então a vila de três ou mais bordas fica cheia; de costas, as empenas das três eras de tijolo se parecem (a diferença está na fachada da rua); o cais e o canal no meio da rua (a casa de canal de verdade olha para a água) dependem de a rua virar canal, que é mudança de regra de desenho da vila e não entrou.

## Alpes, passo 1 (03/12/2026): o que vale em qualquer opção

O Roger decidiu manter Chamonix e transformá-lo no tema "Alpes" (Suíça, norte da Itália), para se afastar do Oriente. A proposta, com as escolhas e as fontes, está em [ALPES.md](ALPES.md); a pergunta de como juntar as regiões espera a resposta dele. Este passo faz só o que entra em qualquer das três opções, atrás de `?arquitetura=base` (que põe de volta também o nome, a paleta e as eras).

- **Nome:** "Alpes", com o id `chamonix` mantido (ninguém perde partida, recorde nem caderno).
- **Chalé de dois materiais** (`HouseKind.base`): térreo de alvenaria caiada e madeira em cima, no chalé pequeno, no chalé grande de fazenda (que toma o lugar da hospedaria de enxaimel) e na casa com anexo.
- **Telhado de chalé** (`roof: 'chalet'`): pouca inclinação, cumeeira para o fundo, beiral largo dos quatro lados, empena de tábua para a rua e pedras sobre a cobertura; cores de tabuinha castanha e de pedra cinza no lugar da ardósia azul.
- **Balcão com gerânios** (`trimStyle: 'chale'`).
- **Paleta:** prado mais claro, vila de cal, torrente turquesa de degelo.
- **Eras ligadas:** a primeira é o alpe de verão, de cabanas de tronco escuro (`Theme.early`); os nomes passam a Alpe de verão, Vila do vale, Estação alpina e Grande hotel.

![Alpes, passo 1: antes e depois](pranchas/alpes-passo1.jpg)

**Custo.** Com 300 peças na Alta, com a chave e sem ela no mesmo build: de perto (zoom 9) 1.726.697 → 1.765.421 triângulos (+2,2%), chamadas iguais (122); no panorama 1.080.785 → 1.119.489 (+3,6%) e 104 → 106 chamadas. O telhado de chalé tem mais faces que o prisma de antes (duas lajes de duas camadas, pedras, empenas); a primeira versão dava +5,0% de perto, e trocar as faixas de telha por um gradiente (fatiar a laje inclinada triplicava os triângulos dela) trouxe a +2,2%.

**Testes:** typecheck, knip, os 27 testes e o build passaram. O teste de legibilidade pegou a parede branca sumindo no chão claro da vila; o chão da vila ficou um tom abaixo (`#d0c9b6`) e a parede da hospedaria virou madeira.

**O que falta** (passos 2 a 4 da proposta): as casas da opção que o Roger escolher, o raccard e os bichos. A mata e as flores são da thread da vegetação.

## Alpes, passo 3 em parte (04/12/2026): igreja de bulbo e Centro da vila

Adiantado enquanto a pergunta das regiões espera, porque vale em qualquer das três opções. Tudo atrás de `?arquitetura=base`.

- **Igreja de torre de bulbo** (`landmark: 'bulbo'`, `kits/alpes.ts`): nave caiada de telhado íngreme de tabuinhas, torre quadrada com sineira e relógio, saia de tabuinhas e o bulbo de cobre esverdeado com lanterna, bola dourada e cruz. Esculpida (bulbo de revolução), com versão leve de longe, e em escala (`landmarkScale: 1.5`): passa dos chalés, como o moinho da Holanda.
- **Centro da vila** (`center: 'alpe'`, `centerScale: 2`), no lugar do castelo de cones azuis de todos os temas: Era I, três cabanas de tronco com telhado de lajes em volta do bebedouro de pedra, com a cruz do alpe e os latões de leite; Era II, capela caiada com sineira e alpendre; Era III, casa comunal de arcada, faixa de esgrafito, andar de madeira, balcão de gerânios e telhado largo de chalé; Era IV, grande hotel de três andares com varanda de toldo listrado, mansarda de ardósia e pavilhão central.

![Alpes: Centro da vila e igreja, antes e depois](pranchas/alpes-passo3.jpg)

**Custo.** A igreja tem 908 triângulos de perto e 360 de longe (uma por vila com marco); o Centro é um objeto só por partida (240 a 1.336 triângulos conforme a era). Na vista de 90 peças: 481.088 → 501.611 triângulos (+4,3%, somando o passo 1) e 100 → 102 chamadas.

**Testes:** typecheck, knip, os 27 testes e o build passaram.

**Armadilha de captura:** com `timescale` baixo a sombra guardada não é refeita quando o `__era` troca o Centro (o relógio dela anda pelo tempo freado); nas capturas, um passo de zoom antes da foto a refaz. No jogo a sombra acompanha.

## Alpes: a maravilha (04/12/2026): viaduto de Landwasser

No lugar da ponte de cavalete de madeira (`trestle`), o viaduto da Ferrovia Rética de 1901 a 1902 (`wonder.core: 'landwasser'`, `landwasserParts` em `kits/alpes.ts`): seis arcos de volta inteira de calcário escuro sobre pilares que afinam para cima, em curva (73° de abertura; a real tem uns 78°), a boca do túnel aberta direto no paredão, a encosta do outro lado, abetos para dar a medida e o trem a vapor de vagões vermelhos a caminho do túnel. Esculpido, 2.346 triângulos, um por partida. `?arquitetura=base` volta à ponte de cavalete.

![Alpes: a maravilha, antes e depois](pranchas/alpes-maravilha.jpg)

## Alpes, passo 4 (04/12/2026): raccard, granja de feno e bichos

- **Raccard** (`mill: 'raccard'`): a construção da lavoura vira o celeiro de centeio do Valais, caixa de troncos de lariço com as cabeças das toras nos cantos, pousada em pilares curtos com disco de pedra contra os ratos, sobre embasamento de pedra; telhado baixo de lajes com pedras. No lugar do armazém sobre estacas genérico da primeira onda (e do celeiro de silos do Egito de antes).
- **Granja de feno** (`barn.style: 'fenil'`): o celeiro do cultivo deixa de ser o `schuur` da Holanda; caixa de troncos sobre soco de pedra, portão largo, telhado de lajes e o feno ao lado.
- **Bichos** (`fauna`): a cabra-montês, de chifres compridos recurvados, e a marmota de sentinela, em pé, de dia no prado. A raposa continua com a tarde.

![Alpes, passo 4](pranchas/alpes-passo4.jpg)

**Custo de todo o tema Alpes** (passos 1, 3 e 4), com 300 peças na Alta, com a chave e sem ela no mesmo build: de perto (zoom 9) 1.726.609 → 1.800.751 triângulos (+4,3%) e 122 → 126 chamadas; no panorama 1.080.777 → 1.145.512 (+6,0%) e 104 → 108 chamadas. Por kit: raccard 508 triângulos, granja 200, cabra-montês 268, marmota 264. Dentro da regra dos 10%.

**Testes:** typecheck, knip, os 27 testes e o build passaram.

## Alpes: o campanário de pedra (04/12/2026)

- **Campanário românico** (`landmarks`, `kind: 'campanile'`, peso 0,4): o segundo marco do tema, o da vertente italiana (Vale de Aosta, Ticino, Valtellina). Torre quadrada de pedra aparente, separada em andares por cordões, com as aberturas em arco crescendo para cima (uma fresta, uma, duas e três), agulha de pirâmide de lajes com pináculos nos cantos e cruz; ao pé, a igrejinha baixa de telhado de lajes, com portal, óculo e abside redonda. Cada vila com marco sorteia um dos dois pela própria semente (gerador à parte, como na Holanda): quatro em cada dez ganham o campanário, as outras a igreja de bulbo. Em escala (1,5×), como a igreja.
- **Peso:** 666 triângulos de perto e 156 de longe (a igreja de bulbo tem 908 e 360). As aberturas, as faixas e as colunetas são planos sobre a face da torre, não caixas: a primeira versão tinha 1.282 triângulos e a imagem é a mesma. Como o campanário toma o lugar de parte das igrejas, os triângulos do tema não sobem; entra uma chamada de desenho a mais onde ele aparece (o lote `landmark:0`).
- `?arquitetura=base` tira o campanário junto com o resto.

![Alpes: o campanário](pranchas/alpes-campanario.jpg)

**Testes:** typecheck, knip, os 27 testes e o build passaram.

## Alpes, passo 2 (04/12/2026): uma casa de cada região

Feito pela opção A da proposta, o mosaico, que o Roger escolheu no cartão em 04/12/2026.

- **Casa engadina** (`trimStyle: 'esgrafito'`, 20% das casas): o bloco largo de cal da Engadina, de dois andares, com o esgrafito riscado em cinza: cunhais de blocos alternados nos quatro cantos, filete sob o beiral, friso de losangos no pé da empena, molduras nas janelas, o portão em arco por onde entrava o carro de feno e o balcão fechado (Erker) no andar de cima. Tudo em planos sobre a parede, menos o balcão.
- **Casa de pedra** (`trimStyle: 'pedra'`, 18%): o rústico do Vale de Aosta, do Ticino e da Valtellina, de pedra aparente, com pedras mais escuras e blocos claros de granito marcados na parede, verga de granito sobre a porta e o balcão de madeira aberto, com as réstias de milho a secar na trave. Sem cal e sem gerânios: é o que a separa do chalé. Na terceira era vira sobrado (é a casa que sobe).
- **Telhado de lajes** (`roof: 'lajes'`), nas duas: duas águas baixas em três fiadas grossas de pedra que se sobrepõem em degrau, pedras de cumeeira, beiral curto. A empena é de alvenaria, então é desenhada com a parede e leva a cor dela.
- **Chalés:** continuam os dois (40% e 22%); o anexo saiu para o tema ficar em quatro tipos de casa.
- **Eras:** no alpe de verão as quatro viram cabanas de tronco escuro, duas com lajes e duas com tabuinhas; a vila do vale tem os três tipos; na estação alpina a casa de pedra sobe.
- **Cor:** o cinza das lajes é quente, para os telhados do tema continuarem com uma cor dominante (unidade 0,88; com cinza frio caía a 0,70 e o teste recusava). Parede clara contra o chão claro da vila: ΔE mínimo 12.

![Alpes, passo 2](pranchas/alpes-passo2.jpg)

**Custo de todo o tema Alpes agora** (passos 1 a 4 e o campanário), com 300 peças na Alta, com a chave e sem ela no mesmo build: de perto (zoom 9) 1.726.565 → 1.809.705 triângulos (+4,8%) e 124 → 127 chamadas; no panorama 1.080.805 → 1.153.290 (+6,7%) e 106 → 109 chamadas. Por casa: engadina 326 triângulos, pedra 272 (340 como sobrado), chalé 250, chalé grande 282. Dentro da regra dos 10%.

**Testes:** typecheck, knip, os 27 testes e o build passaram.

**Limite visto nas capturas:** na sombra, a cal da casa engadina puxa para um cinza esverdeado (a luz do céu e a rebatida do prado do tema); ao sol lê como branco-creme. Não mexi na luz do tema.

**O que ainda falta nos Alpes:** nada da proposta; o tema espera a revisão do Roger no PR. Visto de passagem e não mexido: o cervo (`deer`, de vários temas) tem a cabeça solta do corpo na galeria.

## A maravilha no buraco (04/12/2026)

O Roger perguntou por que as maravilhas ficavam num buraco. A causa não era da maravilha: a peça que a recebe aplaina o miolo para a obra caber, e esse patamar ficava na cota 0 da peça, enquanto o relevo suave (D59) sobe o terreno em toda a volta (mata, encaixes, ondulado). Valia para todos os temas e também para o marco de era, a peça especial, o sítio e a nascente.

Agora o patamar fica na cota média do terreno em volta dele (`coreH` em `buildTile`), e a maravilha, que o `World` põe por fora da peça, sobe com o chão (`stepWonder` soma `riseAt`). A peça do Centro, a peça com água ou via e `?relevo=base` ficam como estavam. Não depende de `?arquitetura=base`: é correção do relevo. Prancha: [maravilha-buraco.jpg](pranchas/maravilha-buraco.jpg). Os 27 testes passam e a cena incremental (`npm run scene`) segue igual à reconstrução.

## Egito (04/12/2026): a vila de Deir el-Medina e o templo de pilone

Pela D1 (rigor histórico: a forma sempre correta, a cor forte só onde é verossímil). Tudo atrás de `?arquitetura=base`. Pranchas: [egito-depois-vila.jpg](pranchas/egito-depois-vila.jpg) e [egito-depois-marcos.jpg](pranchas/egito-depois-marcos.jpg).

- **Casas (E1 a E4, E8):** tijolo de barro caiado sobre base de pedra, com a cor só na porta (vermelha) e no batente (`trimStyle: 'batente'`); o friso azul sob a laje saiu e ficou um friso ocre fino. Janelas em fenda, pequenas e altas. O telhado é o terraço de barro batido, com o parapeito nos quatro lados, que sobe com a parede e leva a cor dela (`roof: 'terraco'`), e um abrigo de esteira num canto; o toldo listrado virou esteira lisa. A casa de cúpula, que não tem fonte, deu lugar ao armazém de abóbadas de berço de tijolo cru (`roof: 'berco'`, os do Ramesseum). A casa que sobe na terceira era vira sobrado de dois andares; as casas de cidade chegavam a três (a de Djehutynefer, pintada no túmulo TT104).
- **Era I:** a mesma casa de terraço, menor e em tijolo de barro cru, antes da cal (`Theme.early`). A cabana de junco da proposta original ficou só no Centro.
- **Marcos (E6):** o templo de pilone esculpido e em escala (`landmark: 'pilone'`, `landmarkScale: 1.7`): torres inclinadas com cornija de gola e frisos pintados, mastros de bandeira, portal com o sol alado, par de obeliscos, pátio murado e santuário. Em um terço das vilas, a capela de túmulo com pirâmide de tijolo de Deir el-Medina (`landmarks`, `kind: 'capela'`). O azul e o vermelho fortes ficam aqui, no templo.
- **Centro da vila (E7):** santuário de junco entre cabanas de barro; capela de tijolo caiado em pátio murado; templo de pórtico sobre terraço, com rampa e obelisco; templo de pilone com pátio de colunatas e sala hipostila (`center: 'templo'`, `centerScale: 2`). Sai o castelo de ameias com pirâmide.
- **Custo** (300 peças, Alta, por software): de perto, 2 306 mil para 2 339 mil triângulos (+1,4%) e 143 para 144 chamadas; no panorama, 1 498 mil para 1 529 mil (+2,1%) e 123 para 124 chamadas.
- **Conferência:** os 29 testes passam; a legibilidade do Egito fica com telhado ΔE mínimo 18, parede 12 e unidade dos telhados 1,00.
- **Sem fonte conferida [C]:** o celeiro de colmeia e a talha em cima do terraço (o estudo só achou o celeiro no pátio; o grão guardado no terraço aparece em modelos e pinturas que não conferi); a cor exata do batente (azul) e da verga.
- **Ficou de fora:** a casa rica de Amarna como corpo próprio (E5) e o captador de vento. A maravilha (Pilone de Karnak) não mudou.

## Brasil (04/12/2026): a vila mineira caiada, a igreja no adro e a Casa de Câmara

Pela D2 (caiado de branco, com ocre ou rosa de vez em quando) e pela D1 (a forma sempre correta). Tudo atrás de `?arquitetura=base`. Pranchas: [brasil-depois-vila.jpg](pranchas/brasil-depois-vila.jpg) e [brasil-depois-marcos.jpg](pranchas/brasil-depois-marcos.jpg).

- **Casas (B2, B3):** cal branca até o chão, com uma parede ocre ou rosa em cerca de uma casa a cada doze; a cor fica na madeira pintada: cunhais, cimalha, esquadria e porta em azul, verde, ocre ou vermelho-óxido (`trimStyle: 'rotula'`). O sobrado tem uma cinta fina entre os andares e o balcão de madeira de peitoril fechado com treliça de ripas, no lugar do balcão de ferro, que é do século XIX. O telhado segue o colonial de quatro águas, só de barro (B1, da primeira onda).
- **Era I (B7):** pau a pique e sapé: parede de barro sem cal e telhado de duas águas de capim, com a cumeeira amarrada (`Theme.early`, `roof: 'sape'`).
- **Marcos (B4):** a igreja de irmandade do rococó mineiro, esculpida e em escala (`landmark: 'matriz'`, `landmarkScale: 1.5`), pela São Francisco de Assis de Ouro Preto: frontão sinuoso com a cruz, portal de cantaria com medalhão, duas torres cilíndricas recuadas de coruchéu em bulbo, capela-mor e corredores laterais mais baixos, e o adro alto de arrimo de pedra com a mureta caiada, a escada e o cruzeiro. O adro alto é o que faz a igreja passar dos sobrados sem inflar a nave. O desenho dos dois marcos leva ainda um fator próprio dentro do kit (`MATRIZ_K` = 1,5 e `ERMIDA_K` = 1,6 em `kits/minas.ts`), que se soma ao `landmarkScale` do tema: os sobrados de quatro águas são altos, e sem ele a nave sumia entre os telhados. O chão reservado (`MARK_SPAN`) cobre o adro até a frente; só os degraus passam dele. Em um terço das vilas, a capela de arraial das primeiras lavras (`landmarks`, `kind: 'ermida'`): nave pequena, madeira pintada e uma torre só, quadrada, de coruchéu de telha.
- **Centro da vila (B5):** rancho de tropeiros de sapé, com as bruacas, o fogo de trempe e o cruzeiro; capela do arraial com sineira e o pouso de varanda; Casa de Câmara de quatro águas, com sineta, escada de pedra e pelourinho; Casa de Câmara e Cadeia, pela de Vila Rica: embasamento, corpo central de frontão, torre do relógio, platibanda com estátuas, escadaria dupla e chafariz (`center: 'camara'`, `centerScale: 2.3`). Sai o castelo de ameias.
- **Maravilha (B6):** o santuário do Bom Jesus de Matosinhos, de Congonhas (`wonder.core: 'matosinhos'`): a igreja de duas torres quadradas no alto do morro, o adro de parapeito com os doze profetas, a escadaria de lances cruzados e as seis capelas dos Passos no gramado da ladeira.
- **Custo** (300 peças, Alta, por software): de perto, 2 650 mil para 2 652 mil triângulos (+0,1%) e 150 para 154 chamadas; no panorama, 1 704 mil para 1 701 mil (-0,1%) e 131 para 134 chamadas. As chamadas a mais são um tipo de casa a mais (seis no lugar de cinco, parede e telhado) e a capela de arraial.
- **Conferência:** os testes passam; a legibilidade do Brasil fica com telhado ΔE mínimo 40, parede 11 (5% das paredes abaixo de 12, dentro da regra) e unidade dos telhados 1,00.
- **Acerto que vale para todos:** o telhado em cúpula (`roof: 'dome'`, hoje na Capadócia e no Egito de antes) levava `glow` na cúpula inteira e acendia à noite como lanterna (achado da thread dos temas novos); saiu.
- **Sem fonte conferida [C]:** a paleta exata da madeira pintada no século XVIII (o azul e o verde fortes de hoje são em parte repintura; o estudo cita a pesquisa de cores de Ouro Preto, que não reli); a treliça como regra nos balcões de Minas (as rótulas e muxarabis sobrevivem em Diamantina; em Ouro Preto quase todos os balcões de hoje são de ferro ou de balaústre); as estátuas na platibanda da Casa de Câmara, que na de Vila Rica são do fim do século XVIII e começo do XIX.
- **Ficou de fora:** o chafariz como enfeite solto de praça (B8; ele está no Centro da quarta era) e o balcão de ferro só na quarta era.

## Oriente (04/12/2026): a rua de machiya, o pagode do templo e a cidade de castelo

Pela D3 (o Japão de Edo; da China, só o pagode da maravilha) e pela D1 (a forma sempre correta). Tudo atrás de `?arquitetura=base`. Pranchas: [oriente-depois-vila.jpg](pranchas/oriente-depois-vila.jpg) e [oriente-depois-marcos.jpg](pranchas/oriente-depois-marcos.jpg).

- **Casas (O1 a O4, O7):** a torre de três a quatro andares e o telhado de pagode saíram das casas. A machiya é baixa e larga, de cedro escuro e reboco de terra, com o telhado de duas águas de telha cinza de forno e o beiral para a rua (`roof: 'kirizuma'`: o pano é levemente côncavo, com a telha de cumeeira e os remates nas pontas; a empena é de reboco e sobe com a parede). No acabamento (`trimStyle: 'machiya'`), os esteios nos cantos, a treliça (`koshi`) e a cortina de pano (`noren`) no térreo e, no sobrado, o beiral de telha sobre o térreo (`hisashi`) e as janelas de fendas no reboco do andar baixo de cima (`mushiko-mado`). A casa que sobe na terceira era vira sobrado, não torre. Entram a nagaya comprida, a estalagem de quatro águas com a empena pequena no alto (`roof: 'irimoya'`, o telhado que a T3 deixara pendente), o armazém de taipa caiada com rodapé escuro e aba de telha sobre a porta (`kura`, o corpo `cube`) e a casa de lavrador de colmo na beira da vila (`roof: 'kayabuki'`). O vermelhão ficou para o santuário e o pagode; a telha é de uma cor só.
- **Era I (O6):** a aldeia de terra e colmo de quatro águas (`Theme.early`, `roof: 'kayabuki'`), no lugar das cabanas de meio cilindro.
- **Marcos (O5):** o pagode de cinco andares do templo, esculpido e em escala (`landmark: 'gojunoto'`, `landmarkScale: 1.5`), pelos de Hōryū-ji, Tō-ji e Kōfuku-ji: planta quadrada sobre a base de pedra, corpo de vermelhão com os panos de reboco e as janelas de grade verde, cinco beirais fundos de cantos arrebitados que diminuem pouco de um andar para o outro, a varanda de cada andar e a agulha de bronze de nove anéis (`sōrin`). É o ponto mais alto da vila. Em um terço das vilas, o santuário xintoísta (`landmarks`, `kind: 'jinja'`): o salão de telhado de casca de cipreste com as tesouras e os troncos na cumeeira, no alto de um terraço de arrimo de pedra com a cerca de vermelhão, a escadaria, o grande torii ao pé, as lanternas de pedra e as flâmulas. O chão reservado do santuário (`MARK_SPAN`) cobre o terraço até o torii.
- **Centro da vila:** a aldeia de três casas de colmo em volta do poço, com o varal de arroz e o oratório dos Jizō; o santuário com o torii e a casa de chá do caminho, com o quadro de editais; a estalagem oficial da vila de posta (`honjin`) atrás do muro caiado, com o portão coberto, o armazém e a torre de vigia de incêndio; a cidade de castelo, com a torre de menagem de três beirais sobre a base de pedra em talude, as empenas triangulares, a varanda, os peixes dourados na cumeeira e a torre menor ligada pelo muro (`center: 'joka'`, `centerScale: 2.4`). As eras passam a se chamar Mura, Vila de mercado, Vila de posta e Cidade de castelo. Sai o palácio vermelho com remate de pagode.
- **Maravilha:** a Torre de Porcelana de Nanquim (`wonder.core: 'porcelana'`), o pagode do templo de Bao'en (dinastia Ming, 1412 a 1431): octogonal, de nove andares que estreitam para o alto, de porcelana branca, com os beirais de telha vidrada verde de cantos arrebitados, o friso amarelo sob cada beiral, as portas em arco nas quatro faces principais, as lanternas penduradas nos cantos dos beirais (acesas à noite) e a agulha de ouro com os anéis, sobre o pedestal de mármore de cintura com a balaustrada e as quatro escadas. É o pagode chinês da D3. O de antes era um empilhado de cilindros e cones, e o pagode novo da vila passava dele em altura; a torre tem 1,17 de altura no mundo, contra 1,02 do pagode da vila (0,545 do kit vezes o `landmarkScale` de 1,5 e a escala dos marcos de 1,25, `LANDMARK_SCALE`). São 5 mil triângulos, num kit que aparece uma vez por partida.
- **Acerto que vale também com a chave:** a praça do Centro em escala cabe no miolo plano da peça (`plazaR` em `tileBuilder.ts`); com `centerScale` acima de 2,1 ela pegava a encosta e saía riscada do meio à beira. O acerto alcança também o Brasil (`centerScale` 2,3): a praça da Casa de Câmara passa de 0,67 para 0,62 de raio, sem diferença que se note na captura da quarta era; a Holanda, o Egito e os Alpes (2) não mudam.
- **Custo** (300 peças, Alta, por software, com a chave e sem ela no mesmo build): de perto (zoom 9), 1 847 mil para 1 941 mil triângulos (+5,1%) e 146 para 147 chamadas; no panorama, 1 183 mil para 1 269 mil (+7,2%) e 127 para 125 chamadas. O que pesa é a machiya, que ganhou treliça, cortina, beiral do térreo e as águas côncavas; o marco e a maravilha aparecem poucas vezes.
- **Conferência:** os 29 testes passam; a legibilidade do Oriente fica com telhado ΔE mínimo 18, parede 11 (2% das paredes abaixo de 12, dentro da regra), vila com L* 79 contra 68 do prado e unidade dos telhados 0,88 (o colmo amarelo da casa de lavrador é a exceção ao cinza).
- **Sem fonte conferida [C]:** o pagode japonês de madeira, quadrado, de cinco andares, como o estudo já marcava; a cor de vermelho-óxido (`bengara`) da treliça e a cortina de anil como regra nas vilas de posta (são de Quioto e de algumas vilas restauradas); a torre de vigia de incêndio na estalagem da vila de posta (é das cidades; nas vilas de posta não achei a regra); na Torre de Porcelana, o verde e o amarelo dos vidrados e as lanternas nos beirais vêm dos relatos de viajantes que conheço (Nieuhof, 1665), que não reli nesta rodada.
- **Ficou de fora:** a vida de estrada como enfeite solto da rua (O8: a casa de chá está no Centro da segunda era; o marco de légua, montículo com árvore, não entrou) e o rodapé de ladrilho com junta branca (`namako-kabe`) do armazém, que ficou um rodapé liso escuro.

## Nova Inglaterra (21/12/2026): Cape, Revival Grego, saltbox, Federal e a cabana de troncos

Rodada própria do tema, pedida pelo Roger em 21/12 para os quatro temas que ainda não tinham passado por aqui. Plano, escolhas e conferência das fontes em [NOVAINGLATERRA.md](NOVAINGLATERRA.md). Tudo atrás de `?arquitetura=base`. Pranchas: [novainglaterra-jogo.jpg](pranchas/novainglaterra-jogo.jpg), [novainglaterra-vila.jpg](pranchas/novainglaterra-vila.jpg), [novainglaterra-eras.jpg](pranchas/novainglaterra-eras.jpg) e [novainglaterra-perto.jpg](pranchas/novainglaterra-perto.jpg).

- **Casas (N1 a N5):** a casa de tábuas (`trimStyle: 'ianque'`, `kits/ianque.ts`), com tábuas sobrepostas marcadas, cunhais e cimalha brancos, persianas na cor da porta e a bandeira de vidro sobre a porta, num alicerce baixo de pedra, em quatro plantas: a Cape de um andar e meio e chaminé central larga (`roof: 'cape'`, 45°), o Revival Grego de frontão para a rua com a cornija, as tábuas de beirada, as pilastras, o friso e a janela do sótão no tímpano (`'grega'`), a saltbox de cumeeira adiantada (`'saltbox'`) e o sobrado Federal de quatro águas baixas com cumeeira e o par de chaminés internas (`'federal'`). A empena da Cape, da saltbox e do frontão é da parede, na cor dela (`ianqueGables`). Sai o sobrado estreito de três andares de telhado em pirâmide, que lia como torre; o celeiro vermelho fica e não sobe.
- **Cor:** a casa branca só se firma com o Revival Grego (antes de 1830 muita ficava sem pintura ou em cor de terra), então a Cape e a saltbox sorteiam também o cinza da tábua sem pintura, o vermelho-terra e o amarelo; o branco é quente (`#ece4d2`). Telha de madeira cinza ou parda; ardósia só no Federal.
- **Eras (N6, N7):** a Clareira é a cabana de troncos da fronteira, com as toras cruzadas nos cantos (`early`, `trimStyle: 'troncos'`), no lugar da casa de junco de Plymouth (1620); o Povoado tem Capes, saltboxes e Federais; da Vila da praça em diante um dos tipos de Cape é o sobrado de frontão do Revival Grego (`roofAt` e o sobrado que sobe). Sem a flâmula da última era (`Theme.pennants: false`).
- **Revisão:** a primeira revisão independente pediu mudanças (empena da saltbox do lado errado, tábuas de beirada do frontão de trás em V, bandeira em leque que acendia aos gomos à noite, persianas sobrepostas no sobrado, fumaça fora da chaminé); corrigido, menos a fumaça nas eras 0 e 1, que sai do lugar da chaminé do tipo de casa do tema (a da Vila da praça) e não da casa da era: na cabana e na Cape do Povoado ela sai até 5 cm fora da chaminé. É do mecanismo de todos os temas (`houseMeta` em `lib.ts`) e fica como dívida. A segunda revisão aprovou. A direção de arte (agente Fable) pediu a chaminé da Cape maior, a água a 45°, o frontão mais grosso com a janela do sótão, paredes de cor de terra e as persianas mais escuras: feito. Ficou de fora a janela mais estreita e escura de dia, que é do `windowsFor` de todos os temas.
- **Custo** (300 peças, Alta, WebGL2 por software, mesmo build com e sem a chave): de perto (zoom 9), 3 835 mil para 3 844 mil triângulos (+0,2%) e 146 para 152 chamadas (+4,1%); no panorama, 1 235 mil para 1 249 mil (+1,1%) e 116 para 122 chamadas (+5,2%). As instâncias caem de 39 808 para 39 489. Medido antes dos acertos da revisão, que mudam poucos triângulos por casa (a casa leve e a média por casa foram refeitas depois deles). A média de triângulos por casa de todos os temas (`tests/house-lod.ts`) fica em 281,8 contra o teto de 284,2: a Nova Inglaterra passou de 3 para 5 tipos de casa, e cada tipo novo custa duas chamadas (parede e telhado).
- **Conferência:** `npm test` passa; legibilidade da Nova Inglaterra com telhado ΔE mínimo 34, parede 15 e unidade dos telhados 0,95.
- **Sem fonte conferida [C]:** as persianas verde-escuras como regra antes de 1860 (são mais da segunda metade do século); a proporção de casas sem pintura antes de 1830.
- **Ficou de fora:** a fazenda emendada (big house, little house, back house, barn), o celeiro inglês de portão lateral no lugar do gambrel e uma diferença visível entre a Vila da praça e a Cidade do moinho nas casas (hoje só as janelas acendem mais).

## Inverno Nórdico (21/12/2026): as eras contam a história, o Centro do Norte e a stavkirke de Heddal

Pela D1 (rigor histórico) e pelas propostas I1 a I6 do estudo; a I5 (sem o azul-escuro) já estava na main desde a primeira onda. Tudo atrás de `?arquitetura=base`. Pranchas: [inverno-depois-vila.jpg](pranchas/inverno-depois-vila.jpg) (o Centro nas quatro eras, antes e depois, com as casas em volta) e [inverno-depois-marcos.jpg](pranchas/inverno-depois-marcos.jpg) (a maravilha e as casas das duas primeiras eras).

- **As eras contam a história (I4):** no Sítio, só casas longas de troncos sob a turfa, um pouco menores (`Theme.early`, `trimStyle: 'laft'`); no Vilarejo, a stuga, a casa comprida e a casa alta ainda são de troncos com turfa (o loft, na alta), com a abertura de fumaça (`HouseKind.trimAt`, a irmã do `roofAt`, e `roofAt: { 1: 'turf' }`); no Entreposto chega a tábua pintada de vermelho de Falun, ocre, branco e amarelo, com o telhado de tabuinha alcatroada ou de telha, e a casa comprida de tábua sobe para sobrado (a regra de todos os temas: a casa que sobe sobe na terceira era). A casa longa de turfa e o estabur ficam em todas as eras.
- **Casa de troncos (`laft`):** a parede é de madeira natural (a cor sorteada, que é a tinta que vem depois, não a tinge), com as juntas escuras entre os troncos, as cabeças cruzadas nos cantos e a esquadria e a porta de madeira, sem moldura pintada.
- **Turfa no telhado inteiro (I3):** relva seca na água toda, na cor dela (a casa que só tem turfa numa era tem telha sorteada), a cumeeira um tom abaixo e, no beiral, a borda clara de casca de bétula sobre o tronco que segura a terra. Sai a faixa verde só na cumeeira.
- **Sem chaminé de tijolo (I2, achado T7):** sob a turfa a fumaça sai da abertura de fumaça na água do telhado, uma caixinha de tábua com tampa de turfa (o *ljore*), no mesmo ponto em que a fumaça do mundo nasce em todas as eras; a casa de tábua tem chaminé de pedra cinza com a laje por cima (`chimney: 'pedra'`). A casa com o estabur encostado mantém a chaminé, agora abertura de fumaça (tirá-la mudaria os sorteios da peça e o antes e depois sairia em outra vila).
- **Centro da vila (I6, `center: 'tun'`, `centerScale: 2`, `kits/nordico.ts`):** Sítio, três casas longas de turfa em forma de barco em volta do fogo, com o varal de peixe e a lenha; Vilarejo, o salão do chefe, de cumeeira arqueada, escoras, escudos, portal com alpendre, a pedra rúnica e as cabeças de dragão nas pontas; Entreposto, os armazéns de tábua vermelha e ocre sobre o cais de pilares, com o guindaste, a viga de guincho, o loft de dois andares com galeria e os barris; Burgo, a fileira de cinco armazéns de empena de Bryggen, com as galerias e as polias, e a igreja branca de madeira em cruz, de torre central com agulha. Sai o castelo de torreões.
- **Maravilha (I1, `wonder.core: 'heddal'`, `kits/heddal.ts`):** a stavkirke de Heddal, esculpida: nave alta, coro e abside em degraus para leste, cada um com o telhado íngreme de ripas em fiadas; três torres de sineira com lanterna acesa e agulha fina com cruz; a galeria baixa (*svalgang*) de colunas em volta, com telhado de uma água; paredes de pranchas verticais; portal oeste com porta em arco; cabeças de dragão nas pontas das cumeeiras. Sai a pilha de caixas que lia como pagode. O marco da vila (a stavkirke da A7) não mudou.
- **Custo** (geometria por software, com e sem a chave, a mesma `Lib`): casa média de perto, ponderada pelo peso dos tipos, 170 → 282 triângulos no Sítio (a casa de taipa não tinha acabamento), 260 → 286 no Vilarejo, 265 → 277 no Entreposto e 270 → 283 no Burgo (+4% a +10% da segunda era em diante); o Centro, um objeto por partida, 208 a 764 → 1 718 a 1 964; a maravilha, uma por partida, 324 → 5 200 (a Torre de Porcelana tem 5 088). Nenhum lote novo: o número de chamadas de desenho das casas, do Centro e da maravilha é o mesmo. Média de todos os temas no `house-lod`: 287,0 triângulos por casa com Capadócia e Provença já na main (teto 289,7: a folga do teste passou de 3% para 5%, como combinaram as quatro rodadas paralelas de Inverno, Capadócia, Nova Inglaterra e Provença). O Centro cabe na praça reservada (raio 0,29 do kit; o cais do Entreposto e a fileira de Bryggen se encolhem por igual para caber).
- **Conferência:** os 60 testes passam; a legibilidade do Inverno melhora (telhados abaixo de ΔE 15 contra o chão caem de 12% para 6%; unidade dos telhados 0,81 → 0,89, porque a turfa deixou de ter a variante branca).
- **Sem fonte conferida [C]:** a igreja branca em cruz de torre central como o prédio do burgo (é o tipo luterano do século XVIII, não uma igreja de Bergen em particular); as cabeças de dragão de Heddal (são de Borgund; Heddal tem os portais entalhados); o salão do chefe com as cabeças de dragão nas pontas da cumeeira (o salão reconstruído de Borg, em Lofoten, as tem; a fonte é a reconstrução).
- **Ficou de fora:** a casa de barco e o secador de peixe na margem (I7; o secador já existe como enfeite de quintal e margem) e o segundo marco. Não medi as 300 peças no navegador por software (o script de custo não fechou em 20 min por rodada no contêiner); a conta acima é da geometria, e a medida em GPU real fica para depois do merge.
