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

# Leva 3: chão das vilas no Inverno e na Nova Inglaterra

- `Theme.villageGround` (dado): no Inverno, chão pisado azulado, ruas e caminhos mais fundos, neve fofa nos quintais e terra e palha junto às casas (a neve do material sai dos lugares pisados); na Nova Inglaterra, gramado oliva queimado, caminhos de terra clara e folhas de outono junto às casas. "Junto às casas" é a sombra de contato do mapa do chão.
- Hortas em canteiros retangulares, com a leira que alarga com a distância. O quintal segue a estação seca (`U.seasonGround`) e a relva da falésia respeita `floodplain.field`.
- Tudo do chão da vila segue atrás de `#vilachao=base`. Custo: uma leitura de textura a mais por pixel, só no ramo da vila; nenhum triângulo.
- **Fraco ainda:** no zoom da ilha inteira as hortas continuam discretas (entre as casas e a sombra delas sobra pouco chão); de noite as folhas perdem força de propósito. Sem medida em GPU real.
