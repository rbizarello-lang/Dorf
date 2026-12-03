# Retalhos: plano de aprimoramento visual (rodada 2)

30/11/2026 · thread "Planejar melhorias visuais" · base `main` em `eff5f64` · documento vivo: https://claude.ai/artifact/HhHtvysfjzgG7DW3EuRbJs

## Resumo

A luz (PR #138) e o relevo (PR #141) resolveram o volume. O que falta para o visual estonteante agora é **limpeza da imagem e leitura dos terrenos**, não efeito novo.

Base desta rodada: `main` em `eff5f64`, 75 capturas na Alta (7 temas em 6 horas do dia, de perto e de longe), mais o build do PR #141. Tudo em SwiftShader e WebGL2, então brilho de água e custo real pedem conferência numa GPU.

Os cinco achados, em ordem de valor:

1. **A Alta sai menos nítida que a Média.** O antisserrilhado temporal tira cerca de 30% da nitidez da ilha, e o desfoque de miniatura estava invertido: borrava mais o lado distante do tabuleiro. Protótipo pronto nesta rodada.
2. **Duas correções prontas estão paradas sem PR.** As branches D56 (canais do Egito e lâmina branca nos lagos) e D57 (lajes das casas vazias) entram limpas na `main`. A D57 tira o maior ruído da tela nos temas de areia.
3. **Os terrenos não leem como massa.** No Brasil, o tema mais bonito, o chão da vila é claro (L\* 76) e os telhados têm uma cor só. Na Holanda e no Oriente o chão da vila tem o valor do prado e os telhados são confete. A lavoura vira mancha marrom em todos os temas.
4. **Com o relevo suave a vila fica plana e vazia.** Os pedestais somem, e o chão vira uma chapa cinza sem ruas, quintais nem praça.
5. **Três horas do dia são fracas.** Amanhecer e entardecer cobrem o mar inteiro de nuvem cinza; a noite nos temas de areia sai parda; à noite as lajes das casas vazias brilham mais que a ilha.

**O que decidir primeiro:** o PR #141 (relevo suave) entrou na `main` em 30/11 (`181b214`). Falta revisar os três em rascunho: #143 (D56), #144 (D57) e #146 (este plano e a nitidez). Quase todo o resto do plano parte deles.

## Diretriz de 01/12: detalhes vivos primeiro

O Roger pediu, em 01/12, que os detalhes sejam privilegiados: enfeites e movimento de pessoas, barcos, trens e animais enriquecem a experiência. Isso muda a ordem do plano. Depois da onda 1 (imagem limpa), a **onda V** abaixo passa na frente das ondas 3 a 5, e cada onda seguinte só fecha com um detalhe vivo junto.

O que o jogo já tem (`life.ts`): barcos, carroças e trens nas rotas, animais de pasto e a fauna do tema, cardumes, pescadores no cais, pássaros, moinhos, trabalhadores nas construções e carregadores nas estradas. O que falta é gente e enfeite **dentro da vila** e no campo, e mais movimento à vista no zoom de jogo.

| # | O quê | Por quê | Esforço |
| --- | --- | --- | --- |
| V.1 | Gente na vila: moradores que andam pelas ruas da própria peça, entre as casas, o poço e a pracinha | Hoje a vila só tem fumaça e janela acesa; ninguém mora nela | médio |
| V.2 | Enfeites de vila por tema: varal, bancas, barris, lenha, canteiro e cerca de quintal | A vila plana do relevo suave ficou vazia; junta com o item 3.1 | médio |
| V.3 | Mais movimento à vista: medir quantos barcos, carroças e trens aparecem com 45 peças no zoom de jogo e subir o piso | Rota curta quase nunca tem veículo | baixo |
| V.4 | Campo e pasto vivos: lavrador e espantalho na lavoura, rebanho que pasta junto, pastor | A lavoura e o prado são os terrenos mais parados | médio |
| V.5 | Beira d'água: lavadeiras, patos e garças na margem, roda-d'água girando | O rio é onde o olho já vai | baixo a médio |

**Estado em 01/12:** V.2, V.3, V.4 e a lavadeira e as aves do V.5 estão feitos ([relatório da onda V](ONDA-V.md), mecanismo `Theme.details`). O V.1 e os barcos estão com a thread da onda 2 (PR #151). Faltam a cerca de quintal, a roda-d'água girando e os `details` da Holanda (o tema está com o Astra). **02/12:** tudo isso está na `main` (#150 e #151); os `details` da Holanda são o item 7 da rodada 3, com o Astra.

**Segunda rodada da onda V (01/12):** o Roger aprovou o caminho e pediu "o triplo ou mais em elementos, que vão aparecendo e deixando o cenário mais complexo conforme o mapa cresce". Feito: cada peça tem uma camada de 0 a 3 pela vizinhança ocupada, e cada camada acrescenta detalhes (de 10 para até 32 tipos por tema; de 2 para 16 a 19 detalhes por peça entre a fronteira e o miolo), com os enfeites parados numa malha só por região. A cerca de quintal entrou. [Relatório](ONDA-V2.md).

Regras para o detalhe não virar ruído: cada um em pool instanciado (um draw call por kit, onde aparece), de perto inteiro e de longe só o movimento ou nada (a mesma faixa de distância das plantas finas), cores do tema, e o orçamento de sempre (no máximo cerca de 10% de triângulos e draw calls a mais, medido com 300 peças). Tudo pelo `dt` do mundo, para sair igual na foto e no vídeo.

## Diagnóstico

### 1. Nitidez: a Alta perde para a Média

Medi a nitidez da ilha (variância do laplaciano, Holanda, semente 11, 45 peças) ligando os efeitos de pós um a um com `?fx=`.

| Configuração da Alta | Ilha inteira | Alto da ilha | Leitura |
| --- | --- | --- | --- |
| Como está na `main` | 712 | 214 | referência |
| Sem o desfoque de miniatura | 810 | 458 | o desfoque custa 12% no todo e mais de 50% no alto |
| Com MSAA no lugar do TRAA | 1063 | 253 | o TRAA custa cerca de 30% |
| Protótipo desta rodada | 896 | 497 | recupera metade da perda, sem serrilhar |

Duas causas. A nitidez devolvida depois do TRAA (RCAS) estava fraca, em 0,4. E o desfoque de miniatura tinha a assimetria invertida: o comentário do código dizia que o lado distante do tabuleiro ficava com a faixa nítida larga, mas o `screenUV.y` cresce para baixo, então era o pé da tela que ficava com ela.

### 2. Valores: o que o Brasil tem e os outros não

Medi, nos dados de cada tema, a luminosidade (L\*) do chão de cada terreno e a cor dos telhados. "Unidade do matiz" vai de 0 (telhados de todas as cores) a 1 (uma cor só).

| Tema | Prado L\* | Mata L\* | Lavoura L\* | Vila L\* | Telhado L\* | Croma do telhado | Unidade do matiz |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Brasil | 72 | 48 | 49 | 76 | 49 | 45 | 0,88 |
| Guanabara | 71 | 45 | 49 | 65 | 61 | 33 | 0,79 |
| Egito | 77 | 57 | 60 | 67 | 50 | 25 | 0,77 |
| Chamonix | 63 | 43 | 65 | 71 | 35 | 8 | 0,79 |
| Oriente | 68 | 47 | 65 | 56 | 35 | 13 | 0,49 |
| Holanda | 63 | 53 | 46 | 64 | 50 | 31 | 0,31 |
| Inverno | 96 | 91 | 88 | 91 | 48 | 22 | 0,23 |

O Brasil é o único com as três coisas: chão de vila bem mais claro que o resto, telhado saturado e uma cor dominante. Na Holanda a vila (64) e o prado (63) têm o mesmo valor, e a captura em cinza (`?valor`) confirma: a vila não puxa o olho. No Oriente o chão da vila é o mais escuro de todos (56), com telhado escuro e sem croma por cima.

![Brasil com vila clara e telhado de uma cor, Holanda com vila e prado no mesmo valor, Oriente com vila e telhado escuros, e a Holanda em cinza](03-valores.jpg)

*Prancha 3. Em cima, o Brasil (a vila é a mancha mais clara) e a Holanda (vila e prado no mesmo valor). Embaixo, o Oriente (vila e telhado escuros) e a Holanda em cinza: a vila some na ilha.*

### 3. Lavoura: 3 a 5 parcelas soltas por borda

O `tileBuilder` sorteia de 3 a 5 polígonos pequenos (raio de 0,15 a 0,22) por borda de plantação. De perto são canteiros simpáticos; no zoom de jogo viram manchas marrons com pontos. O jogo se chama Retalhos e a lavoura é justamente o terreno que deveria ler como colcha: faixas contínuas, de cor chapada, com sebe entre elas. O PR #140 do Astra já faz isso para as tulipas da Holanda.

![Lavoura da Holanda e do Brasil, de longe e de perto, e o Brasil com 140 peças](06-lavoura.jpg)

*Prancha 6. A lavoura da Holanda no zoom de jogo e de perto (build do PR #141), a do Brasil de perto e o Brasil com 140 peças, onde o desenho já funciona.*

### 4. Vila: plana e vazia depois do relevo suave

Na `main` cada casa fica num pedestal de pedra sobre um morro em degraus. O PR #141 resolve isso: a vila fica quase plana e os pedestais somem. Sobra uma chapa cinza de cascalho com ruas claras, sem quintal, cerca, horta nem praça. São até 8 casas pequenas por peça de vila, cada uma com cerca de 25 pixels no zoom de jogo: o olho vê um amontoado, não uma vila.

Um detalhe de fidelidade: da Era III em diante todas as casas ganham moldura de enxaimel na cor do marco do tema. No Egito isso dá casas de adobe com vigas azuis de enxaimel.

![Vilas na main e no build do PR 141](04-vila.jpg)

*Prancha 4. A vila na `main` e no build do PR #141: os pedestais somem, e o chão da vila fica uma placa cinza lisa.*

### 5. Horas do dia

- **Amanhecer e entardecer:** a camada de nuvens cobre o mar inteiro e a ilha parece afundada em neblina cinza-rosada. São as duas piores horas do jogo.
- **Noite na areia (Egito, Brasil):** o entorno fica pardo, sem o azul de luar que a noite tem nos temas de mar.
- **Noite no mar e no papel:** as lajes das casas vazias são o elemento mais claro da tela. Em Chamonix viram uma grade branca. A D57 melhora pouco aqui.
- **Inverno de dia:** o brilho do sol no mar é um granulado que toma metade da tela. Pode ser efeito do render por software; só uma GPU real confirma.

![Holanda ao amanhecer, Guanabara ao entardecer, Egito e Chamonix à noite](05-horas.jpg)

*Prancha 5. Holanda ao amanhecer e Guanabara ao entardecer (a nuvem cobre a ilha), Egito e Chamonix à noite (as lajes vazias dominam o quadro).*

![Inverno de dia e na hora dourada, com o brilho do sol no mar](07-mar-inverno.jpg)

*Prancha 7. Inverno de dia e na hora dourada: o brilho do sol no mar estoura e disputa com a ilha.*

### 6. O que já está bom

A hora dourada no Brasil e na Guanabara, a noite do Inverno, a costa com espuma, a vila de Chamonix de perto, o Brasil com 140 peças. Não mexer.

## Plano priorizado

A ordem é valor visual por esforço, respeitando o que depende de quê. Nenhum item mexe em regra, pontuação ou save. Custo de GPU: zero ou desprezível em todos, salvo onde indicado.

### Onda 0: destravar o que já está pronto (só revisão)

| # | O quê | Por quê | Estado |
| --- | --- | --- | --- |
| 0.1 | PR #141, relevo suave | Tira os pedestais e os degraus da vila; é a base das ondas 2 e 3 | na `main` desde 30/11 (`181b214`) |
| 0.2 | PR #143, D56: canais do Egito e lâmina branca | Dois defeitos visíveis de perto, corrigidos desde 26/11 | na `main` desde 30/11 (`094a06c`) |
| 0.3 | PR #144, D57: lajes das casas vazias | Na areia e na chapada a grade clara some e a ilha domina a tela | na `main` desde 30/11 (`768e9b5`) |
| 0.4 | Três capturas numa GPU de verdade | Tudo aqui é render por software; falta confirmar nitidez, brilho do mar e custo | depende de você |

![Egito e Brasil de dia, na main e com D56 e D57 juntos](02-lajes-d57.jpg)

*Prancha 2. Egito e Brasil de dia: à esquerda a `main`, à direita a `main` com D56 e D57 (PRs #143 e #144). As lajes das casas vazias viram sombra suave sobre a areia.*

### Onda 1: imagem limpa (esforço baixo)

| # | O quê | Por quê | Estado |
| --- | --- | --- | --- |
| 1.1 | Nitidez da Alta e do Ultra: RCAS de 0,4 para 0,15 e desfoque de miniatura contido nas duas metades | Ilha 26% mais nítida; o alto da ilha 2,4 vezes | na `main` desde 01/12 (`bf016ae`) |
| 1.2 | Lajes das casas vazias em repouso só com contorno fino; o preenchimento aparece em volta do fantasma | À noite e no papel eram o elemento mais claro da tela | na `main` desde 02/12 (#150; `?lajes=base` volta) |
| 1.3 | Névoa rasteira do amanhecer e do entardecer em bancos soltos e quase nada sobre a ilha | As duas horas mais fracas do jogo. O que cobria o mar era a névoa rasteira, não as nuvens | na `main` desde 02/12 (#150; `?nevoa=base` volta) |
| 1.4 | Brilho do sol no mar com teto pela variação da normal no pixel | Granulado em meio mar no Inverno | na `main` desde 02/12 (#150; `?brilho=base` volta); o ajuste fino pelo ângulo e pela distância é o item 4 da rodada 3, com o Astra |

Medidas e pranchas da onda 1 em [ONDA-1.md](ONDA-1.md).

### Onda 2: cada terreno lê como massa

| # | O quê | Por quê | Esforço | Depende de |
| --- | --- | --- | --- | --- |
| 2.1 | Regra do Brasil nos dados dos temas: chão de vila com L\* de 72 ou mais e 8 acima do prado; telhados com uma cor dominante (unidade de matiz de 0,75 ou mais). Oriente, Guanabara e Inverno primeiro. Um teste em `tests/legibility.ts` cobra a regra | A vila passa a ser o foco de valor da ilha | baixo | nada (Holanda fica com o Astra) |
| 2.2 | Lavoura em retalhos: 2 ou 3 faixas contínuas que cobrem o setor, chão na cor chapada da cultura, sebe ou mureta entre elas | Hoje a lavoura é ruído marrom; é a assinatura do jogo | médio | PR #140, para generalizar o que o Astra fez nas tulipas |
| 2.3 | Mata como mancha escura: chão mais escuro sob a copa e copas mais juntas | No zoom de jogo mata e prado são o mesmo verde | médio | 0.1 |
| 2.4 | Normal suave no chão em todos os modos | O chão é facetado; nas encostas aparecem os triângulos | médio | 0.1 |

**Estado em 02/12:** 2.1 e 2.3 na `main` (#151); a Holanda segue fora da regra da 2.1 e é o item 7 da rodada 3, com o Astra. 2.2 virou o campo grande, na `main` (#155). 2.4 não foi feito.

### Onda 3: a vila como lugar

| # | O quê | Por quê | Esforço | Depende de |
| --- | --- | --- | --- | --- |
| 3.1 | Chão da vila desenhado: calçamento só nas ruas e na praça (o `?calcada` já existe), quintal verde atrás das casas, mureta baixa | Com o relevo suave a vila vira chapa cinza | médio a alto | 0.1 e 2.1 |
| 3.2 | Experimento atrás de parâmetro: uma casa por setor, 15% maior | Menos casas e maiores leem como vila, não como amontoado | baixo | 0.1 |
| 3.3 | Acabamento da Era III por tema: o Egito ganha faixa pintada no lugar do enxaimel | Fidelidade do tema | baixo a médio | nada |
| 3.4 | Sombra de beiral e de quina assada na cor dos kits | Volume nas casas também na Média e na Baixa; há um protótipo de outubro na branch `claude/project-thread-aez0su` | médio | nada |

**Estado em 02/12:** 3.1 na `main` (#151, quintais; `?vila=base` volta). 3.3 feito na rodada 3 (item 1, abaixo), para o Egito, o Inverno e o Oriente. 3.2 e 3.4 não foram feitos.

### Onda 4: horas do dia

| # | O quê | Por quê | Esforço |
| --- | --- | --- | --- |
| 4.1 | Gradação por hora com LUT (V9 do plano anterior): noite azul de luar também na areia | A noite do Egito e do Brasil sai parda | médio |
| 4.2 | Amanhecer com cor: sol baixo rosa e dourado, bruma a um terço | Hoje é cinza-azulado e sem contraste | baixo |

**Estado em 02/12:** 4.1 é parte do item 5 da rodada 3, com o Astra. 4.2 não foi feito.

### Onda 5: a jogada

| # | O quê | Por quê | Esforço |
| --- | --- | --- | --- |
| 5.1 | As bordas que encaixaram acendem por um instante, com o som afinado pelo número de encaixes (V11) | Falta o retorno de "isto encaixou" | médio |

**Estado em 02/12:** o brilho das bordas é o item 10 da rodada 3 (feito, abaixo). O som afinado pelo número de encaixes não foi feito.

Se for para escolher só três depois da onda 0: **2.1, 1.2 e 2.2**. São os que mais mudam a primeira impressão no zoom de jogo.

## Rodada 3 (02/12): a avaliação do Astra sobre a `main` `41e21f6`

O Astra avaliou a `main` `41e21f6` e propôs dez aprimoramentos. O Roger aprovou os dez e dividiu a execução pelos arquivos de cada um, para os dois não mexerem no mesmo lugar. A orientação do Astra está nos arquivos do projeto (`visual-3/ORIENTACAO-ASTRA.md`).

| # | O quê | Com quem | Estado |
| --- | --- | --- | --- |
| 9 | Enquadramento no celular: a ilha fica no meio da faixa livre entre os cartões, e a ilha comprida gira até 60° para caber | Claude | feito, PR da rodada 3 (sem parâmetro próprio: `?enquadra=0` desliga todo o enquadramento automático, D54 inclusive) |
| 1 | Identidade arquitetônica nas eras: a Era III de cada tema tem acabamento próprio (`HouseKind.trimStyle`): faixa pintada no Egito, tabuado no Inverno, treliça `koshi` no Oriente; o enxaimel fica na Holanda, no Brasil e em Chamonix | Claude | feito, PR da rodada 3 (`?gallery=casas&era=2` mostra) |
| 2 | Vilas em conjuntos: as casas extras ficam em fileira ao longo da rua, de frente para ela, e no encontro de ruas há um largo | Claude | feito, PR da rodada 3 (`?quadra=base` volta) |
| 10 | O que a jogada transformou: as bordas que encaixaram acendem por um instante, e as vizinhas que crescem com a Paisagem viva soltam um brilho | Claude | feito, PR da rodada 3 (`?realce=0` desliga) |
| 8 | Cenas cotidianas: os moradores param para conversar na praça e na rua, uns com saco, outros com cesto na cabeça ou de mãos livres | Claude | feito, PR da rodada 3 |
| 6 | Proporções: bicho com teto de altura perto das casas (a garça ia a 0,21, quase uma casa; agora 0,078) | Claude | feito, PR da rodada 3 |
| 3 | Chão de longe mais calmo: o micro-relevo e as cavidades somem pela distância e pelo tamanho no pixel | Astra | feito, PR #168 (na `main` em 03/12) |
| 4 | Brilho da água pelo ângulo e pela distância: bancos de água calma no mar, brilho do sol menor de longe e rasante, ondulação do rio pela correnteza | Astra | feito, PR #167 |
| 5 | Hierarquia da luz à noite (e a 4.1 acima): cada vidro com ocupação, força e tom próprios, sombra fria e focos quentes | Astra | feito, PR #170 |
| 7 | Acabamento da Holanda (`Theme.details`, vila e telhados na regra) | Astra, com um acréscimo do Claude | feito, PR #169; o PR #165 soma o lavrador, o espantalho e os cestos da colheita dentro do campo de tulipas (`TULIP_SPOT`) e `?chao=base` para a Holanda. O `trimStyle` de tijolo não foi feito |

Relatório e pranchas da parte do Claude em [visual-3](../visual-3/RELATORIO-CLAUDE.md). Os itens 3, 4, 5 e 7 foram feitos duas vezes (pelo Astra, em GPU real, e pelo Claude no PR #165, por software); em 03/12 o Roger pediu a comparação e ficou o do Astra nos quatro, com o que o #165 soma: a nitidez e a gente no campo de tulipas. [Comparação item a item e pranchas](../visual-3/RELATORIO.md).

## Protótipo desta rodada: nitidez da Alta

É o item 1.1 do plano, já feito em branch própria (`claude/project-thread-aq7ewb`) e em PR rascunho. São duas mudanças pequenas em `src/render/post.ts`, sem efeito novo e sem custo:

1. **Nitidez devolvida depois do antisserrilhado temporal.** O filtro que devolve a nitidez (RCAS) estava em 0,4 numa escala em que 0 é o máximo. Passou para 0,15.
2. **Desfoque de miniatura contido nas duas metades da tela.** O código queria a faixa nítida larga na metade de cima (o tabuleiro) e o desfoque forte só no pé. Como a coordenada vertical da tela cresce para baixo, saiu o contrário: o alto da ilha recebia o desfoque cheio. Agora as duas metades têm a faixa nítida de 40% da altura e o desfoque máximo a 60%.

O parâmetro `?nitidez=base` (ou `#nitidez=base` na prévia publicada) volta ao desenho de antes com o mesmo build, para comparar.

| Captura (Alta, zoom de jogo) | Nitidez da ilha, antes | Depois | Ganho | Alto da ilha, antes | Depois |
| --- | --- | --- | --- | --- | --- |
| Holanda, dia | 711 | 896 | +26% | 210 | 497 |
| Inverno, dia | 1220 | 1541 | +26% | 468 | 1358 |
| Chamonix, hora dourada | 454 | 578 | +28% | 177 | 435 |
| Brasil, dia | 630 | 775 | +23% | 196 | 446 |
| Oriental, noite | 564 | 614 | +9% | 138 | 221 |

A medida é a variância do laplaciano no recorte da ilha: quanto maior, mais detalhe fino a imagem guarda. "Alto da ilha" é a faixa de 80 pixels no topo desse recorte, a parte do tabuleiro mais longe da câmera. Draw calls e triângulos não mudam (89 e 175 mil na Holanda, antes e depois), porque só dois números do pós-processamento mudaram.

![Recorte da Holanda na Alta, antes e depois, em escala nativa](01-nitidez.jpg)

*Prancha 1. Recorte da Holanda na Alta em escala nativa: antes (`?nitidez=base`) e depois.*

**Ressalvas.** No Inverno, parte do ganho vem do brilho do sol no mar, que fica mais duro; isso é o item 1.4 do plano e precisa de olho numa GPU de verdade. Todas as capturas são de renderização por software em WebGL2, então o serrilhado em movimento (o motivo de existir o antisserrilhado temporal) não foi conferido: vale girar a câmera devagar na Holanda e no Brasil antes de aprovar. O desfoque de miniatura fica mais discreto; quem gostar do efeito forte de antes pode pedir um meio-termo, é um número só (`P.crisp`).

## O que não fazer e limites desta avaliação

**O que o plano deixa de fora, de propósito**

- **Holanda e as branches `astra/*`.** O Astra está trabalhando lá (tulipas, PR #140). Os itens 2.1 e 2.2 só tocam a Holanda depois que ele terminar.
- **Efeito novo de pós-processamento.** O problema medido é o contrário: os efeitos que já existem tiram nitidez e valor. Nenhuma onda soma passe novo.
- **Arquivos de arte.** Tudo continua gerado em código, como manda o projeto.
- **Mexer nas regras ou no save.** Nenhum item altera pontuação, replay nem `SAVE_VERSION`.
- **Chão da vila junto com outras mudanças.** O relevo suave (#141, já na `main`) tira os pedestais, mas deixa a vila como uma placa cinza lisa; o chão da vila (3.1) vem em PR próprio, para a comparação ficar limpa.

**Limites do que foi medido**

- **Sem GPU de verdade.** Tudo foi capturado no Chromium com renderização por software, em WebGL2. O WebGPU cai neste contêiner (também na `main`), então o caminho principal do jogo não foi visto. Cor, brilho do mar, cintilação e serrilhado em movimento só se confirmam no PC do Roger.
- **Imagem parada.** As capturas usam o mundo quase congelado. Nada aqui julga animação, vento, água em movimento nem o comportamento do antisserrilhado com a câmera girando.
- **Uma semente e 45 peças** na maior parte das capturas (140 peças no zoom aberto). Tabuleiros muito grandes ou muito pequenos podem mostrar outros problemas.
- **Modo foto, vídeo e Cinema não foram avaliados.** O Ultra também não: as capturas marcadas como Ultra saíram em Alta por um erro meu no parâmetro, e por isso não entram nas tabelas.
- **A tabela de paleta lê os dados dos temas**, não a imagem final: luz, névoa e gradação mudam o valor na tela. Ela serve para achar os temas suspeitos, e as pranchas em cinza confirmam.
- **Três capturas de GPU real** (Holanda de dia, Inverno de dia com o mar, Chamonix à noite, todas na Alta) resolveriam a maior parte dessas dúvidas.
