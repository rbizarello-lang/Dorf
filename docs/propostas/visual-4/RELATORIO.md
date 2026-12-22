# Visual 4, leva 1: relatório

Quatro agentes Sonnet fizeram nuvens, luz das fachadas, serras e falésias; o Opus juntou, refez as serras e as falésias e escreveu a reconstrução da imagem e as distâncias de detalhe. Só aparência: nenhuma regra, save ou pontuação muda.

| Mudança | Onde | Volta com |
|---|---|---|
| **Reconstrução temporal (TAAU) na Alta em tela grande:** cena, oclusão e traço em até 1440p, imagem final nos pixels da tela. No Auto, a resolução dinâmica tira da cena (até metade do lado) antes de encolher o quadro | `taau.ts`, `post.ts`, `upscale.ts` | `#taau=0` |
| **Detalhe cheio até 1,6× mais longe** (árvores, enfeites, flores, gente), só na placa que aguenta o Ultra | `World.farDetail` | `#longe=base` |
| **Nuvens** em geometria esculpida | `clouds.ts`, `cloudLayout.ts` | `#nuvens=base` |
| **Contraluz das fachadas** e **vidro escuro de dia** | `materials.ts` | `#fachada=base`, `#vidro=base` |
| **Serras** esculpidas, com neve em língua e mata na chapada | `relief.ts` | `#serra=base` |
| **Falésia** com relva que pende, terra e estratos, por pixel | `materials.ts`, `tileBuilder.ts` | `#falesia=base` |

Pranchas (antes e depois, vista de jogo, semente 11, 45 peças): `temas-1.jpg`, `temas-2.jpg`, `temas-3.jpg`. Reconstrução: `reconstrucao.jpg`.

## Medidas (por software, WebGL2)

- **Nitidez da reconstrução** (variância do laplaciano na ilha, Holanda, 800×480; duas rodadas, porque o mundo se mexe entre as fotos): cena cheia 1.058 e 892; a 2/3 do lado, ou 44% dos pixels, com o TAAU 836 e 738 (79% e 83%); a mesma cena esticada pelo navegador 303 e 287 (29% e 32%). O `TAAUNode` do three dava 21% do TRAA na escala 1, por isso a conta é própria. Com a câmera andando não vi rastro.
- **Triângulos com o detalhe cheio** (45 peças, vista de jogo): Holanda 205 → 446 mil, Nova Inglaterra 268 → 616 mil, Egito 197 → 287 mil; +8 a +17 draw calls. Só na placa forte.
- **Programas:** trocar a escala não compila nenhum (caso `taau-webgl` do smoke).

## O que ainda não foi medido

Nenhum tempo de quadro em GPU real. O ganho em 4K é esperado pela conta de pixels, não medido. Falta a sessão na RTX 3060.

## Limites conhecidos

- Só uma ou duas nuvens entram na vista de jogo, a sombra no chão não coincide com elas e elas quase somem à noite.
- As paredes da falésia no lado sem sol continuam mais escuras, com corte seco na quina da peça. Pesa mais na Nova Inglaterra e nos Alpes, cuja rocha é azulada.
- Numa janela pequena, com a cena a metade do lado, detalhes de um pixel viram grade de pontos; em 1600×960 é bem mais fraco. Olhar em 4K com a resolução dinâmica no piso.

# Leva 2

Três agentes Sonnet fizeram o chão da vila, a paleta e a pilha; o Opus juntou, olhou os nove temas e refez o entorno do Brasil, do Egito e da Provença. Só aparência.

| Mudança | Onde | Volta com |
|---|---|---|
| **Chão da vila** com quintais, trechos calçados e caminhos de terra, por pixel | `materials.ts` (`U.vilaChao`) | `#vilachao=base` |
| **Entorno separado da ilha** (`Theme.surroundColors`): vale de serra verde no Brasil, deserto claro e rosado no Egito, garrigue sálvia na Provença; prado do Brasil mais verde; a várzea do Nilo, que era terra negra, fica verde, e a lavoura leva metade da cor (`floodplain.field`) | temas, `world.ts` | `#paleta=base` |
| **Telhados** mais claros no Oriente; acerto menor no Inverno e na Nova Inglaterra | temas, `lib.ts`, `kits/marcos.ts` | `#paleta=base` |
| **Pilha do canto** em placas empilhadas | `preview.ts` | `#pilha=base` |
| **Face sem sol da falésia** mais quente de dia | `materials.ts` (`U.wallWarm`) | `#quina=base` |
| **Traço** mais leve e na cor do objeto na vista de jogo | `post.ts` (`INK_SOFT`) | `#tinta=base` |

Pranchas (leva 1 à esquerda, leva 2 à direita, vista de jogo, semente 11, 45 peças): `temas-4.jpg`, `temas-5.jpg`, `temas-6.jpg`; `pilhas.jpg` (leva 1 em cima); `vila-de-perto.jpg` (Egito e Brasil). Hora dourada (Brasil e Egito) e noite (Brasil) também olhadas.

- **Custo** (smoke por software): 61 peças na Alta, 158 draw calls e 297 mil triângulos (antes 160 e 297 mil); 300 peças, 183 draw calls e 1,40 milhão (igual). Nenhum programa de shader a mais. O chão da vila custa umas sete leituras de ruído por pixel, só dentro da vila; o tempo, só a placa mede.
- **Descartado:** a chapada cinza do primeiro Brasil (ficava suja) e a de terra vermelha (sumia com as falésias e os telhados); a Provença em lavanda (tirava o destaque dos campos) e em calcário (colava na vila).
- **Fraco ainda:** Inverno e Nova Inglaterra mudaram pouco; as hortas da vila quase não se leem com a ilha inteira na tela.

# Leva 3

22/12/2026. O Roger adiou as medidas na placa; a leva segue sem elas. Três agentes Sonnet fizeram o entorno, a noite e as vilas; o Opus escolheu os pontos, juntou, olhou e regulou os números do entorno. Só aparência.

| Mudança | Onde | Volta com |
|---|---|---|
| **Entorno seco pintado** (`Theme.surroundLook`): dunas no Egito, colinas no Brasil e na Provença, estratos rosados na Capadócia, campo com folhas na Nova Inglaterra, bancos de névoa nos Alpes. O claro e escuro vem da direção do sol | `materials.ts` (`makeVoidMaterial`), `world.ts` | `#campo=base` |
| **Entorno mais barato**: só o visual do tema em uso é calculado (`If` sobre uniforme) | `materials.ts` | sem chave (a imagem é a mesma) |
| **Moldura da noite**: a cordilheira e as nuvens ficam mais escuras que a ilha, o pé das montanhas perde o halo claro, a pilha escurece uns 30% | `materials.ts`, `world.ts`, `clouds.ts`, `preview.ts` | `#noite=base` |
| **Chão das vilas** do Inverno e da Nova Inglaterra, hortas em canteiros | `materials.ts` (`Theme.villageGround`) | `#vilachao=base` |

Pranchas (antes à esquerda, depois à direita, semente 11, 45 peças): `temas-7.jpg` (hora dourada), `temas-8.jpg` (noite), `vila-de-perto-2.jpg`.

**Leituras de textura por pixel no entorno**, que ocupa metade da tela (contadas no GLSL gerado, sem a sombra; o "antes" deduzido do mesmo código):

| Entorno | Antes | Depois |
|---|---|---|
| mar | 28 | 18 |
| areia e chapada | 28 | 5 |
| pergaminho | 28 | 10 |

**Claridade à noite** (L* médio, montanha antes → depois; ilha fora das luzes): Egito 40 → 27 (ilha 31), Oriente 40 → 31 (31), Brasil 34 → 25 (29), Inverno 47 → 38 (43), Alpes 39 → 30 (32), Provença 43 → 29 (32), Nova Inglaterra 40 → 30 (31), Capadócia 44 → 32 (34).

**Chão das vilas**

- `Theme.villageGround` (dado): no Inverno, chão pisado azulado, ruas e caminhos mais fundos, neve fofa nos quintais e terra e palha junto às casas (a neve do material sai dos lugares pisados); na Nova Inglaterra, gramado oliva queimado, caminhos de terra clara e folhas de outono junto às casas. "Junto às casas" é a sombra de contato do mapa do chão.
- Hortas em canteiros retangulares, com a leira que alarga com a distância. O quintal segue a estação seca (`U.seasonGround`) e a relva da falésia respeita `floodplain.field`.
- Tudo do chão da vila segue atrás de `#vilachao=base`. Custo: uma leitura de textura a mais por pixel, só no ramo da vila; nenhum triângulo.
- **Fraco ainda:** no zoom da ilha inteira as hortas continuam discretas (entre as casas e a sombra delas sobra pouco chão); de noite as folhas perdem força de propósito. Sem medida em GPU real.

**Descartado:** a primeira versão do entorno, com manchas de cor fortes, lia como água no Brasil e na Provença e alaranjava a Nova Inglaterra. O relevo pela luz ficou no lugar das manchas.

**Armadilha:** nó TSL calculado pela primeira vez dentro de um `If` deixou o entorno preto, e um `toVar()` sem uso é descartado. O que os ramos dividem nasce por atribuição a uma `property`.
