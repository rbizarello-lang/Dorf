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

## Custo

`?stress=300&quality=high&seed=42&theme=oriental&webgl`, contra `&arrozal=base` (mesmo build):

| | draw calls | triângulos | instâncias | chão |
|---|---|---|---|---|
| antes | 129 | 1.325.580 | 31.909 | 494 mil |
| depois | 130 | 1.435.277 (+8,3%) | 33.725 | 538 mil |

O chão sobe pela lâmina e pelas taipas; o arroz sobe pela densidade; o chá cai (uma sebe por trecho no lugar das duas metades `crop:tea` e `crop:tea~`). As sebes de chá não fazem sombra, como as outras plantações (`castsShadow`); o varal faz.

## Pranchas

`p-jogo.jpg`, `p-arrozal.jpg`, `p-cha.jpg`, `p-maduro.jpg` e `p-varal.jpg`, nesta pasta e em `/mnt/project-files/oriente-plantacao/` (semente 7, 60 peças, Alta, WebGL2 por software): vista de jogo, arrozal alagado, chá, arroz maduro e o varal (semente 3).

## Pendente

- Conferir em GPU real (o SwiftShader não mostra o brilho da água como a placa).
