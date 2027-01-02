# Brasil Dourado: o adro da matriz e a feira ocasional

Proposta do Astra (alternativa B como padrão, C ocasional), integrada sobre a `main` b8bd4ca (#430). É só aparência: pontuação e save não mudam.

![Antes e depois: o largo diante da matriz, a feira e a noite](antes-depois.jpg)

## Como conferir

`#webgl&theme=brasil&quality=high&time=day&segue=0&auto=70&zoom=3.6` mais:

- `&seed=53&at=-3,5&yaw=-2.09` e `&seed=37&at=4,-2&yaw=3.14`: as casas da frente saem e as duas bancas ficam dos lados do adro, fora dele (alternativa C);
- `&seed=38&at=-2,2&yaw=-3.14`: o adro sem feira (alternativa B);
- `&seed=11&at=-1,4&yaw=2.09`: a vila do pacote;
- `&seed=19&at=-2,2&yaw=-1.05`: o caso do Astra. A matriz olhava para a ermida da peça vizinha; agora sai por uma borda sem igreja na frente.

## Regra

`Theme.churchyard` vale no miolo da vila com marco, sem jardim nem fileira. As casas nascem como sempre; as que estreitam a faixa entre a borda de entrada e a porta recuam e giram para os lados, sem dar as costas para o largo. Procura-se primeiro a faixa mais larga (0,28 de cada lado do eixo) e por fim a de 0,11. Se alguma casa não couber, a peça fica como era. As ruas das outras bordas da vila também ficam livres. A feira pede vila de seis peças e o primeiro degrau de detalhe vivo, passa em metade dos sorteios, e só sai quando as duas bancas cabem.

Os números de agora estão na seção de acabamento, no fim.

## O que mudou em relação ao protótipo (para a auditoria do Astra)

1. **O adro cabe em mais vilas.** No protótipo ele entrava em cerca de um miolo em quatro, pouco para ser o padrão. Agora entra em quase metade: a casa pode atravessar para o outro lado da rua ou ocupar um canto de prado da peça, há faixas de 0,15 e 0,11, e a folga é o crescimento real da casa naquele ponto, não 15% para todas.
2. **Nada encosta na igreja.** O protótipo media a frente dela por um retângulo mais estreito que o círculo reservado de sempre, e um beiral podia entrar nele. O teste `village-mark` acusou.
3. **Bancas sem repetição.** O quintal já sorteava uma banca; com a feira, ela sai e ficam só as duas.
4. **Chance da feira de 0,33 para 0,5**, porque parte das que saem no sorteio não cabe.
5. A fumaça, a porta e o lugar reservado acompanham a casa que recua. Ela não passa por cima de chafariz, árvore, ponte nem das outras ruas da vila, e a porta fica livre; lenha, pedra e flor que ficariam embaixo saem.

## Conferido

`tests/churchyard.ts`, na época em nove partidas (hoje doze inteiras e três só de um miolo): mesmas casas, cores e tamanhos; marco no lugar; casa recuada dentro da peça, fora da lavoura e da água, longe das outras, mesmo com o crescimento inteiro da Paisagem viva, com a porta livre, voltada para o largo e sem rua nem objeto embaixo; fumaça no mesmo ponto de cada casa; chegada livre de beirais, plantas, bancas e lampiões; as peças fora do miolo idênticas, salvo as bancas e o que existe por causa delas; remontar dá a mesma peça; o chão é o mesmo com e sem a feira. As mesmas conferências passaram, à parte, em 152 partidas de outras sementes.

Custo por software (Alta, 1000 × 600), na semente 6, com a feira: 156 chamadas nas duas, 1.359.141 para 1.355.795 triângulos. Montar um miolo passa de 4,7 para 10,4 ms em média, no Node (pior caso medido, 31 ms); só no momento em que a peça é montada.

Pacote: 3.429.980 bytes, 1.189.897 comprimidos (tetos de 3.430 e 1.190 KB). Para caber, saiu o CSS de três molduras que nenhum tema usa; o corte é idêntico ao do #432. Junto com a Capadócia e a Provença, precisa do #432.

## De fora

Medida na RTX 3060. Mover a casa da peça vizinha que fica na continuação da chegada.

## Acabamento: a entrada sem igreja na frente e o lugar das bancas

![Antes e depois: a semente 19 e duas feiras](acabamento-2027.jpg)

**Entrada.** No miolo, entre as bordas de vila desimpedidas, a matriz prefere uma cuja vizinha não ergue igreja (`TileContext.churchAt` → `BuildOpts.churchAt`). Se o adro não couber na preferida, tenta as outras sem igreja (`openEntry`); se não couber em nenhuma, fica a preferida, sem adro. Se todas têm igreja, vale a escolha de antes. A resposta da vizinha sai de uma montagem dela sem `churchAt` (sem recursão), com o miolo, as interações das bordas e a largura da água dela (função do tabuleiro final, sem save; sem as interações e a largura a resposta invertia em poucas vizinhas), e vai na assinatura de decoração (`vsigOf`, junto do marco do miolo), que refaz o chão: assim a peça muda também quando o marco da vizinha troca de peça longe dela, e o desfazer volta.

**Bancas.** Em qualquer peça do Brasil, a pegada inteira do kit (torta por causa do caixote) fica fora das ruas e da estrada desenhadas, da faixa do adro (de 0,15 do meio até a divisa, mais comprida que o trecho que as casas liberam), das casas crescidas, do marco e do tablado do marco da era; nem entra na água ou na beira rebaixada dela. Com a feira sorteada, o adro procura primeiro guardar o lugar das duas ao lado da faixa, mesmo que fique mais estreito, e as casas desviam. As bancas ficam compridas ao longo da ladeira. A banca de quintal ou de pracinha que pisaria rua, estrada, adro, água, casa ou marco vai para o ponto livre mais perto, em espiral; só se não houver, sai. Os sorteios continuam gastos na mesma ordem e o lugar sorteado fica reservado: o que muda além da banca é quem vendia nela e, em poucas peças, o enfeite que desviou do lugar novo. A praça do Centro já procura lugar livre de rua e casa; o disco de terra batida dela é praça, não rua.

**Rua em lascas.** A rua é um decalque que o `drape` divide uma vez e levanta, triângulo por triângulo, pelo maior desvio do chão. Nos patamares da vila, vizinhos saíam em cotas diferentes: lascas soltas até 26 mm, em leque. Nas ruas do miolo com adro o triângulo agora é recortado pelos do chão e cada pedaço sai rente ao plano do seu (`Buf.lay`). O degrau do patamar continua lá e sombreia a rua onde ela o desce.

Em 60 partidas de 70 peças (144 miolos com marco), `main` → agora:

| | antes | depois |
|---|---|---|
| matriz de frente para igreja vizinha | 25 | 0 |
| miolos com adro | 65 | 106 |
| miolos com feira | 18 | 21 |
| montar um miolo, no Node: média / p95 / pior (ms) | 9 / 16 / 23 | 18 / 33 / 47 |

O custo vem das entradas tentadas e do adro procurado com o lugar das bancas. Cada tentativa de entrada para assim que o adro não cabe. Os tempos são o melhor de cinco em cada miolo.

Bancas fora do miolo nas mesmas partidas: 960 na `main`; 281 ficaram onde estavam, 632 mudaram de lugar e 47 saíram. Com elas, há 79 vendedores a menos (102 saíram, 23 passaram para trás da banca no lugar novo), e em 35 peças algum outro enfeite mudou.

Na semente 19, em (-2, 2), nada fica entre a porta e a borda. Na continuação reta até o meio da vizinha (-3, 3) há uma casa e um lampião, sem igreja.

Rua do miolo com adro, fora das fundações: antes do recorte, em dez partidas do teste, solta a mais de 6 mm do chão em 1495 de 32033 amostras; agora, nas partidas do teste, em nenhuma de 187704, e o chão não passa 2 mm acima dela.

Em 360 partidas de 70 peças (875 miolos, 14625 bancas, nos degraus da peça, 0 e 3): nenhuma banca sobre rua, estrada, adro, água, casa ou marco; nenhuma matriz de frente para igreja com entrada livre; e a resposta sobre a igreja igual à da vizinha montada em 3666 de 3666 bordas.

Pacote: 3.388.274 bytes, 1.189.546 comprimidos (tetos de 3.430 e 1.190 KB). Para abrir folga, saiu a malha do domo de granito da Guanabara (`graniteGeometry`), que nenhum tema do catálogo usava.

Conferir: `npm test -- churchyard` (oráculo próprio: semente 19, bancas fora de rua, estrada, água, adro, casa e marco, igreja vizinha igual à montada, matriz de frente e rua colada no chão). De fora: as ruas das outras peças e dos outros temas continuam levantadas pelo `drape` e podem abrir lascas em patamar; o recorte multiplica por quatro ou cinco os triângulos da rua onde vale, e estendê-lo a tudo pede medida nos orçamentos do smoke.

## Bancas rápidas e recuperadas

Dois passos. O primeiro só acelera a busca (saída idêntica à da `main` 797f88b3: o mesmo hash de todos os campos do `buildTile` em 33.816 montagens do Brasil e 8.972 dos outros temas, nos degraus 0 e 3 e em `detail` 1 e 0,4). O segundo devolve as bancas e os vendedores que o #438 tirou sem querer.

**Onde ia o tempo.** Na `main`, 67% em `openEntry`; `drape` 32%, quase todo no recorte da rua (`Buf.lay`, arrays por triângulo); `churchyard` 29%; coletor de lixo 11%. O primeiro passo acertou o `drape` e parte da busca, e o pico continuou longe do alvo. Nos dez miolos mais caros que sobraram (200 montagens de cada), 46% era `churchyard`: cada um testava de 12 mil a 33 mil lugares de casa, quase sempre em buscas que falham numa entrada antes de tentar a seguinte (até cinco por peça). Dentro dele, a ordenação dos candidatos custava 13% do total, e cada teste alocava um lote com uma função própria.

O que o segundo passo de velocidade mudou, só em `churchyard.ts` e `villageAccess.ts`, com a mesma saída: candidatos em vetores fixos, ordenados por baldes de custo; um lote de rascunho em vez de um por teste (`Roof` virou classe); seno e cosseno uma vez por giro; lote colado no marco recusado antes de calcular o beiral; e o obstáculo que barrou um lugar é o primeiro conferido no seguinte. A troca de entrada continua montando a peça até o adro a cada sondagem (cerca de 1,5 ms cada): o custo estava na busca, não nisso.

**Tempos** no Node, mediana de cinco rodadas intercaladas na mesma máquina de 4 núcleos (com outro trabalho rodando, carga de 5), em ms (média / p95 / pior). "Fria" é a primeira montagem de cada peça; "melhor" é a menor de cinco. A referência mede a `main` (797f88b3) em 18 de média e 47 de pico; "normalizado" multiplica o melhor de cinco pelos fatores que levam a `main` desta máquina a esses números (0,88 na média e no p95, 0,75 no pior).

| miolo (144) | #438 (`main`) | 1º passo e bancas | agora |
|---|---|---|---|
| fria | 29,6 / 62,4 / 95,3 | 13,4 / 26,6 / 44,6 | 10,9 / 21,8 / 33,9 |
| melhor de cinco | 20,5 / 37,1 / 63,1 | 10,7 / 20,5 / 35,6 | 8,4 / 15,7 / 23,3 |
| melhor de cinco, normalizado | 18,0 / 32,6 / 47,0 | 9,4 / 18,0 / 26,5 | 7,4 / 13,8 / 17,4 |
| fria, normalizada pela fria da `main` (0,61 e 0,49) | 18,0 / 37,9 / 47,0 | 8,1 / 16,2 / 22,0 | 6,6 / 13,3 / 16,7 |

| fora do miolo, peça com banca | #438 | 1º passo e bancas | agora |
|---|---|---|---|
| melhor de cinco | 5,0 / 11,4 / 33,0 | 4,7 / 10,8 / 20,9 | 4,7 / 10,7 / 22,4 |

**O critério fecha no normalizado** (média até 9, pior abaixo de 20), com duas ressalvas. Bruto, nesta máquina, o pior é 23,3. E o pior normalizado passou de 20 em uma das cinco rodadas (24; nas outras, de 15 a 18,5). Se os 18/47 da referência forem comparados com a montagem fria daqui usando os fatores do melhor de cinco, a fria não fecha (9,6 de média, 25 de pico).

**Coletor de lixo.** Nos dez miolos mais caros, o coletor leva 6% do tempo e a maior pausa foi de 6 ms: o pior caso é trabalho da busca, não pausa. Os máximos soltos de uma série de 200 montagens (até o dobro da mediana) variam com a carga da máquina.

**Bancas e vendedores**, fora do miolo:

| | antes do #438 | #438 | agora |
|---|---|---|---|
| 60 partidas: bancas / vendedores | 960 / 385 | 913 / 306 | 960 / 371 |
| 360 partidas: bancas / vendedores | 5337 / 2135 | 5108 / 1767 | 5331 / 2069 |

- **Por que saíam:** quase sempre a espiral de 120 passos não achava ponto livre perto do sorteado; em alguns casos o lugar novo de uma banca que andou tomava o de outra. O vendedor saía junto com a banca, ou porque o ponto a 1,38 vez o dela deixou de estar livre.
- **Como voltam:** no fim da camada de detalhe, numa espiral pela peça toda com oito giros, em vila ou prado, inteiras dentro da peça e sem chão rebaixado embaixo. Desviam da pegada de cada coisa da peça, como está e no último degrau de detalhe (uma montagem de referência, só nas peças que precisam): a geometria do kit até o topo do toldo (`Lib.kitBox`), com mureta, cerca, arbusto, varal, toras, moinho e mirante, e a copa da árvore só onde ela desce até essa altura. Casa, marco, capim e flor ficam de fora desta conta (casa e marco têm a deles). Nada que a `main` desenhava muda de lugar ou sai (conferido em 360 partidas) e quem volta não anda quando a vila cresce. O vendedor procura em volta da banca.
- **A correção da pegada:** antes, tudo o que não era casa, marco ou árvore contava como um lote de 0,02 × 0,012, e havia banca reachada dentro do moinho (semente 921), do mirante (1012), das toras (1052) ou atravessada pelo varal (923). Em 360 partidas, nenhuma banca reachada cruza a malha de outra coisa, salvo copa de árvore acima do toldo. Com a pegada certa, cabem 4 bancas e 71 vendedores a menos que sem ela.
- **O que falta em 360 partidas:** 6 bancas a menos que antes do #438 (4 delas por causa da pegada) e, nos vendedores, 66 a menos: só cabiam dentro de alguma coisa, como um chafariz, um arbusto ou uma copa baixa.
- **No miolo** nada muda: são as 498 bancas da `main` em 360 partidas (494 antes do #438).

Nenhuma banca fica sobre rua, estrada, adro, água, casa ou marco. Com a pegada de cada tipo, a montagem das 593 peças de fora com banca em 60 partidas não ficou mais cara (média / p95 / pior, melhor de cinco, uma rodada: 4,5 / 10,0 / 20,3 ms antes e 4,3 / 9,8 / 19,7 ms com ela, porque a pegada agora é feita uma vez por enfeite).

Pacote: 1.184.364 bytes comprimidos depois de juntar a `main` do #440 (ela tem 1.184.120, com a segunda compressão). Sem ela, 1.189.345 com a correção da pegada. Antes dela, 1.189.189 bytes comprimidos (no primeiro passo, 1.189.201; antes dele, 1.189.546; gzip 6 do `dist/index.html`). O primeiro passo tirou do catálogo o que nenhum tema usava (árvore `atlantic`, barco `sailboat`, cultura `potato`, maravilha `castle`, `art.lagoon`), e o `vite.config.ts` passou a embutir constantes entre módulos (`inlineConst`) e a não levar o remendo de `modulepreload`, que um arquivo único não usa. O código do segundo custava 420 bytes, pagos no empacotamento: `Math.random` ganhou apelido que o chama na hora (como as outras funções de `Math`, em `matematica-plugin.mjs`) e o recuo das linhas dos textos em crase sai junto, como o do `index.html`.

Conferir: `npm test -- churchyard details` (vendedor e banca presentes em cada peça de fora, em lugar válido; cada camada de detalhe só acrescenta; a busca do adro presa por uma contagem de lugares conferidos). Os tempos saem de montar com `buildTile` os miolos com marco de 60 partidas de 70 peças, com as opções do `TileContext`, depois de aquecer o Node em seis outras partidas.

![Antes e depois: a semente 19 e uma banca recuperada, com o vendedor](bancas-recuperadas.jpg)
