# Plantação do Oriente: arrozal e chá (04/12/2026)

Pedido do Roger (04/12/2026, ao ver a prancha da Muralha): "o que me incomodou foi a plantação do tema Oriente". A lavoura do Oriente era a da `main` (comporta #137 e campo grande #155), sem regressão, mas não tinha sido polida depois de 01/12. A chave `?arrozal=base` (ou `#arrozal=base`) volta ao desenho de antes, para capturas com o mesmo build.

## O que estava fraco e o que mudou

| Antes | Causa | Agora |
|---|---|---|
| A água dos arrozais alagados só aparecia junto da comporta | a lâmina ficava plana na cota 0 e o piso drapeado pelas Encostas subia por cima dela | a lâmina é feita dos mesmos triângulos do piso (`PaddyBuf.layTri`) e levantada pelo mesmo `drape` (`PaddyBuf.settle`): cobre o patamar inteiro até a taipa, sem a renda de espuma do raso (`PADDY_DEEP`, `PADDY_SHORE`) |
| Taipa como meio-fio cinza | cor da terra clareada | taipa de terra com crista de capim; também fecha a faixa nas bordas que não são curva de nível (`PADDY_RIM`), num dorso de duas faces |
| Chá em pés facetados soltos | `crop:tea` era um octaedro por planta | sebe contínua (`row:tea`, `kits/arrozal.ts`): trechos esculpidos esticados até o passo fixo `TEA_ROW_STEP`, com a normal sem a componente ao longo da fileira, para a emenda não marcar; cor e altura por talhão |
| Arroz verde ralo | `CAMPO_SPREAD` 1,3 | arroz verde mais junto e um pouco menor; arroz maduro denso sobre chão de restolho |
| Arroz maduro sobre areia nua | sem colheita nem secagem | a faixa da frente do patamar fica colhida, com o varal de secagem (`hazakake`, esculpido: pernas em tesoura e a cortina de feixes) |
| Nada vivo no arrozal | — | `Theme.terraces.paddy`: quem planta curvado na lâmina (`folk:plant`, idler `plant`), a garça parada (`wade:heron`, idler `watch`) e, no maduro, quem trabalha ao lado do varal |

## Sem pedestal (04/12/2026, segundo pedido do Roger)

Ao ver as pranchas, o Roger pediu para tirar "a forma (hexagonal, retangular, quadrado) base onde a plantação está": "ela deixa o visual feio e irreal". Era o patamar em curva de nível (`Theme.terraces.contour`), que só o Oriente ainda usa (o café em terraços do Brasil saiu no estudo de vegetação, e Egito, Provença e os outros plantam rente ao chão): a parcela subia 6 mm a 2 cm sobre o prado e cada faixa subia mais 1,5 cm (`TERRACE_H` × `rise`), com paredão de terra na frente e talude dos lados, então cada talhão lia como uma laje recortada em cima do chão.

Agora, fora do `?arrozal=base`: a parcela fica rente ao chão (`h` de 2,5 mm, com degraus de 0,8 mm só contra o z-fighting), as faixas ficam no mesmo plano (`tH` = 0), a divisa entre elas é uma taipa baixa de terra de duas faces em rampa, com o capim na crista (nada de paredão), e o miolo vai a 95% da parcela (era 88%): entre um talhão e o do lado sobra só a faixa de uma taipa, e a lavoura lê como um campo dividido, não como poças soltas na terra. O passo do arroz cresceu um pouco para pagar o miolo maior. Pranchas `p-sem-pedestal-perto.jpg` e `p-sem-pedestal-jogo.jpg` (antes = a `main`).

## Campo grande alagado (04/12/2026, terceiro pedido do Roger)

Com a prancha dos nove temas à vista, o Roger escreveu: "o oriente é, de fato, o único que manteve o estilo anterior. É o problema a ser ajustado. Os demais estão bons." A crítica de design (agente Fable, a pedido dele) apontou a borda escura e dura dos talhões, os lóbulos azuis com corredores de prado entre eles, o azul chapado que lia como piscina e três tratamentos diferentes na mesma peça (faixas, sebes sobre terra nua, canteiros cercados), e recomendou o campo grande dos outros temas com a água e as taipas no material do chão.

Feito assim: o Oriente perde os patamares (`Theme.terraces` foi para `Theme.arrozalBefore`) e planta no campo grande, como os outros oito. A peça de arroz de lâmina marca o chão pelo alfa da cor (`PADDY_A`, `groundMesh.ts`), e o material do chão (`U.paddyField`, `Theme.paddyFields`) desenha nela, só dentro das células da lavoura (pelos pesos do vértice: o miolo das células leva 0,6 de plantação e o resto do setor, 1), a água verde-petróleo com rugosidade baixa e normal lisa, um tom por talhão, e as taipas finas numa grade do mundo girada e ondulada pelo ruído, com talhões de comprimento próprio em cada faixa: os talhões se emendam de peça em peça, sem geometria nova. As mudas se abrem 1,25× e ficam a 85% (`PADDY_OPEN`, `PADDY_SEEDLING`) para a água aparecer entre elas. A vida do arrozal passa para `paddyFields.life`: quem planta e a garça no alagado, e um varal de secagem por peça de arroz maduro (vários liam como cerca). O chão do arroz de lâmina ficou um tom mais fundo (`soil`), para a beira do campo não clarear.

`?arrozal=base` volta ao arrozal da `main` e `?arrozal=patamar`, aos patamares polidos deste PR (rentes ao chão, talhões colados). Prancha `p-campo-alagado.jpg` (antes = a `main`).

## Custo

`?stress=300&quality=high&seed=42&theme=oriental&webgl`, contra `&arrozal=base` (mesmo build):

| | draw calls | triângulos | instâncias | chão |
|---|---|---|---|---|
| antes | 129 | 1.325.580 | 31.909 | 494 mil |
| depois | 130 | 1.435.277 (+8,3%) | 33.725 | 538 mil |
| sem pedestal | 130 | 1.437.183 (+8,3%) | 34.346 | 570 mil |
| campo grande alagado | 132 | 1.425 mil (+7,4%) | 45.429 | n/d |

(Nesta medida o chão de antes saiu 536 mil, e não 494 mil: o contador de chão do `__stats` varia com o quadro da medida; os triângulos totais batem.) O chão sobe pela lâmina e pelas taipas; o arroz sobe pela densidade; o chá cai (uma sebe por trecho no lugar das duas metades `crop:tea` e `crop:tea~`). As sebes de chá não fazem sombra, como as outras plantações (`castsShadow`); o varal faz.

## Pranchas

`p-jogo.jpg`, `p-arrozal.jpg`, `p-cha.jpg`, `p-maduro.jpg` e `p-varal.jpg`, nesta pasta e em `/mnt/project-files/oriente-plantacao/` (semente 7, 60 peças, Alta, WebGL2 por software): vista de jogo, arrozal alagado, chá, arroz maduro e o varal (semente 3).

## Pendente

- Conferir em GPU real (o SwiftShader não mostra o brilho da água como a placa).
