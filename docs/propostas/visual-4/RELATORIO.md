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

# Leva 4: bichos e marcos

22/12/2026. Só cor, sem mudar forma, tamanho, quantidade nem sorteio. Volta com `?bichos=base` ou `#bichos=base`.

- **Cores nos temas** (as antigas em `Theme.coresBefore`): cada bicho se afasta em claro ou escuro do chão em que vive; pilone caiado (`markTints`), igrejas de tufo claro com capuz escuro, chaminé de fada, borie e hazakake mais escuros. Cores fixas de gato, íbis, lago das carpas e abadia nos kits.
- **Clareado à distância** (material `figure`): a cor não bastava nos claros (zebu 8,4 → 10, ovelha na própria luz do prado). O que é claro ganha luz entre 9 e 18 de distância; de perto, à noite e na neve, nada muda. Sem leitura de textura, draw call ou atributo novo. Vale também para velas e roupas claras, que usam o mesmo material.

**Medida** (média de |ΔL*| com e sem o item, nos pixels mudados dentro da caixa projetada, mediana das instâncias; semente 11, 45 peças, 1280x720, dia, WebGL2 por software). Alvo: 14 para bicho, 16 para marco e segredo. Os itens têm de 5 a 40 pixels: uma repetição varia uns 2 pontos (os bichos param em outro lugar).

| Tema | Item | Antes | Depois |
|---|---|---|---|
| Holanda | ovelha | 10,6 | 18,0 |
| Holanda | vaca | 12,0 | 15,2 |
| Holanda | cavalo | 9,7 | 17,2 |
| Holanda | pato | 6,1 | 23,5 |
| Egito | burro | 12,1 | 15,0 |
| Egito | boi | 15,4 | 15,4 |
| Egito | pilone | 12,3 | 16,0 |
| Egito | gato (segredo) | 14,0 | 23,0 |
| Egito | íbis (segredo) | 10,2 | 9,9 |
| Oriente | búfalo do pasto | 16,9 | 24,1 |
| Oriente | búfalo do campo | 10,5 | 14,8 |
| Oriente | garça do arrozal | 10,7 | 17,3 |
| Oriente | hazakake | 5,7 | 18,0 |
| Oriente | lago das carpas | 12,1 | 27,8 |
| Brasil | zebu | 8,4 | 12,6 |
| Brasil | ema | 13,9 | 14,4 |
| Brasil | tamanduá | 12,7 | 18,7 |
| Brasil | ermida | 15,7 | 15,5 |
| Inverno | rena | 13,9 | 15,0 |
| Inverno | troll | 17,4 | 16,9 |
| Alpes | vaca | 15,5 | 17,5 |
| Alpes | cabrito-montês | 12,6 | 13,8 |
| Alpes | pato | 8,4 | 15,1 |
| Alpes | marmota | 22,6 | 22,2 |
| Provença | ovelha | 10,2 | 14,0 |
| Provença | cabra | 10,8 | 16,4 |
| Provença | borie | 5,5 | 14,8 |
| Provença | pombal | 15,4 | 15,5 |
| Provença | abadia (segredo) | 9,5 | 13,1 |
| Nova Inglaterra | vaca | 12,9 | 18,6 |
| Capadócia | cabra | 12,6 | 16,0 |
| Capadócia | burro | 12,6 | 15,2 |
| Capadócia | igreja de tufo | 13,9 | 18,1 |
| Capadócia | chaminé de fada | 10,3 | 15,9 |

**Abaixo do alvo:** íbis do Egito (cerca de 10: o kit é quase todo poça e papiro) e as árvores anciãs (sicômoro, oliveira e plátano, cerca de 12: copa sobre mata, não mexidas). Cabrito-montês, ermida, pombal, abadia, nilômetro e pilone ficam no limite. Esfinge, pirâmide, cairn e a garça da margem do Oriente não apareceram nesse tabuleiro e não foram medidos (cores deles sem mudança).

Sem medida em GPU real nem rodada de WebGPU.

Prancha: `bichos-e-marcos.jpg` (Brasil e Provença, recorte da vista de jogo, antes à esquerda). Brasil e Provença foram medidos na versão final. Os outros são da primeira versão, com o clareado mais forte (0,95, hoje 0,7) e a chaminé de fada mais escura: os bichos claros e a chaminé ficam um pouco abaixo do número da tabela. O clareado baixou porque ovelha e zebu liam como pontos brancos fortes.

**No mesmo PR:**

- **Pé das montanhas** (`paintedFoot`, `RANGE.footFar`, `RANGE.ring`): o pé dos maciços usa a cor média do entorno pintado e volta ao fundo na mesma distância que ele. Antes ficava um anel claro em volta de cada montanha. Volta com `#campo=base`. Prancha: `pe-das-montanhas.jpg`.
- **Conserto:** a variação fina do gelo e do arrozal (`fine` e `grain` no material do chão) nascia dentro do ramo das tulipas e lia zero nos outros temas.
- A relva da falésia da várzea do Egito (leva 3, `floodplain.field`) não tem chave própria.

# Leva 5: Inverno Nórdico visto de longe

22/12/2026. Só cor e luz do tema: forma, sorteio, regras e saves iguais. Volta com `?neve=base` ou `#neve=base` (`Theme.neveBefore`, `restoreSnow`).

**O que estava errado, medido na vista de jogo** (semente 11, 45 peças, de dia, L\* na tela): a neve saía cinza (72), o chão da vila mais escuro (58) e os telhados entre 42 e 51, todos no mesmo azul (b\* de -8 a -10). O véu branco de 36 a 55% sobre cada telhado apagava a cor da telha.

| Trecho | Antes | Agora |
|---|---|---|
| neve do prado | 72 | 80 |
| chão da vila | 58 | 65 |
| gelo do lago | 56 | 63 |
| pixels estourados (os três canais acima de 250, no recorte central da captura) | 0,16% | 0,33% |

**O que mudou:**

- **Luz** (`diorama`): sol de 1,15 para 1,7 e luz do céu de 0,85 para 1. A primeira versão usava 1,95 e a revisão achou uma margem de frente para o sol estourada (semente 4, 40 peças); com 1,7 ela guarda a textura. À noite o véu e o `NIGHT_DEEP` não mudam.
- **Neve do telhado contida** (`Theme.roofSnow`, `roofSnowOn`): de 6 a 30%, diferente de casa para casa. Nenhuma leitura de textura nova. Só o Inverno a liga; o inverno das estações dos outros temas fica como era.
- **Telhados:** telha avermelhada, telha de barro e turfa cor de palha, no lugar dos grisalhos da leva 2.
- **Chão da vila** mais claro, para a casa ser o elemento escuro sobre ele.

**Tentado e descartado:** neve em placas de borda dura no telhado. De perto lia como camuflagem, e de longe como ruído.

**Fica com a outra frente:** montanhas e pesca no gelo. A turfa continua verde-oliva escura do lado da sombra. Sem medida em GPU real nem imagem em WebGPU.

Prancha: `inverno.jpg` (antes à esquerda: de dia, de perto e na hora dourada).

# Leva 6: Capadócia e Oriente

23/12/2026. Cor, luz e o material do pé das montanhas: forma, sorteio, regras e saves iguais. Volta com `?tom=base` ou `#tom=base` (`Theme.tomBefore`, `restoreTones`).

**Capadócia.** Casa, chão da vila, falésia e deserto eram o mesmo rosa-bege. Agora o tufo é creme com uma ou outra casa rosada, o chão da vila fica um degrau abaixo, a estepe é dourada, a vinha tem solo vermelho e folha verde, a falésia tem faixas e o entorno é um rosa claro contra o qual a ilha se recorta. Medida na vista de jogo (semente 11, 45 peças, de dia, L\* na tela; primeira versão, antes de o tufo ficar um pouco mais quente):

| Superfície | Antes | Agora |
|---|---|---|
| casas | 61,4 | 67,3 |
| chão da vila | 62,3 | 57,2 |
| entorno junto à ilha | 59,6 | 64,5 |
| borda da ilha | 52,9 | 52,2 |

Tentado e descartado: entorno mais escuro que a ilha (virava marrom-vinho de fim de tarde).

**Oriente.** As montanhas saíam do mar com um disco branco de borda recortada, o véu do pé. Com `relief.range.shore`, a linha d'água volta à cor do mar, com rocha molhada, um fio de espuma e uma bruma rala acima. Sem malha nem leitura de textura nova; ao luar fica como era. As telhas cinza passam a variar do prateado ao fuligem, com uma casa ou outra de tábua ou casca de cedro nas ruas de trás. Tentado e descartado: mais telhados castanhos, que tiravam a cor dominante da vila.

**Conserto no caminho** (PR 307): a poça da chuva apagava as faixas das tulipas, a água do arrozal e o gelo escuro; ver a invariante 9.

**Ainda não está bom:** de longe a vila da Capadócia segue miúda, porque as casas são pequenas e arredondadas (é forma, de outra frente); a vinha só se lê bem de perto. Sem medida em GPU real nem imagem em WebGPU.

Prancha: `oriente-capadocia.jpg` (antes à esquerda).

# Leva 7: entorno da Provença e do Brasil

23/12/2026. Só cores do entorno: a ilha, a forma, o sorteio, as regras e os saves ficam iguais. Volta com `?tom=base`.

**Provença.** O entorno de sálvia fria lia como fundo de mar em volta da ilha. Agora é o planalto de calcário claro, com bruma de lavanda ao longe e tufos de sálvia de perto.

**Brasil.** O oliva fechado pesava em volta da ilha. Agora é o mar de morros, mais claro e verde, com a neblina parada nos vales (`surroundLook.byHeight`), e as serras acompanham.

**A grade das casas vazias** saía do `voidFill` misturado à cor da hora: com o chão mais claro ela sumia, e a primeira tentativa (só baixar o `voidFill`) resolvia o dia e perdia o pôr do sol e a noite, como a revisão mediu. Agora os dois temas têm um traço próprio (`surroundGrid`): escuro de dia, mais escuro com o sol baixo e claro ao luar. E o entorno deles escurece um pouco mais à noite (`surroundLook.night`), para a ilha seguir à frente.

Tentado e descartado: na Provença, bege quente sem lavanda (igual ao da Nova Inglaterra) e oliva claro (o mesmo peso do Brasil antigo); no Brasil, neblina mais forte (manchas brancas que leem como neve).

Sem medida em GPU real nem imagem em WebGPU.

Prancha: `provenca-brasil.jpg` (antes à esquerda: os dois temas de dia e a Provença à noite).

# Leva 8: entorno do Egito e da Nova Inglaterra

23/12/2026. Só cores do entorno, como na leva 7: a ilha, a forma, o sorteio, as regras e os saves ficam iguais. Volta com `?tom=base`.

**Egito.** O deserto marrom-rosado tinha quase o mesmo claro da ilha dourada, e a grade das casas vazias não aparecia de dia. Agora é areia pálida, com traço próprio (`surroundGrid`).

**Nova Inglaterra.** O bege em volta era o mesmo da Provença e do Egito e apagava as copas. Agora é a névoa fria da manhã de outubro, contra a qual o amarelo e o vermelho se destacam. À noite ele escurece mais (`surroundLook.night`), porque a primeira versão ficava mais clara que a de antes atrás da ilha.

Tentado e descartado: no Egito, areia terracota (peso maior que o da ilha) e areia dourada (a mesma cor do prado); na Nova Inglaterra, verde-sálvia claro (lembra o Brasil) e malva (lembra a Capadócia).

Sem medida em GPU real nem imagem em WebGPU.

Prancha: `egito-nova-inglaterra.jpg` (antes à esquerda: os dois temas de dia e a Nova Inglaterra à noite).

# Leva 9: só dia e noite, com a luz das outras horas na passagem

23/12/2026, pedido do Roger: "dia e noite bastam; amanhecer, entardecer, etc, se tornam apenas transições entre dia e noite". Só aparência: regras e saves iguais.

**O botão** (`L` ou ☀) alterna Dia e Noite. A luz leva 24 s: do dia ela passa pela hora dourada (aos 7 s) e pelo entardecer (aos 16 s) até a noite; da noite, pelo amanhecer (aos 12 s) até o dia. A aurora fica de fora do caminho, porque é quase igual ao amanhecer. Apertar de novo no meio leva direto ao outro lado, em 8 s. O filme da partida oferece os mesmos dois.

**Preferência guardada** numa hora que saiu vira a mais perto: amanhecer, aurora e dourada abrem de dia; entardecer abre de noite. O jogo abre já na hora guardada, sem a passagem. `?time=` segue aceitando as seis, para as capturas e a mesa de ajuste.

**A vila** vive as horas do caminho (`World.hour`): tarde e entardecer na ida, manhã na volta. Como 24 s não bastam para a volta com lanternas nem para a saída para o trabalho, ela segue 45 s no entardecer já de noite e 90 s na manhã já de dia. A música acompanha. Os bichos do fim da tarde (veado, alce, raposa, lobo-guará, camelo) apareceriam só por pouco mais de um minuto a cada anoitecer; a leva seguinte os espalha pelo dia e pela noite.

**Foto e gravação.** Com a foto pausada (Espaço) a luz para junto, para dar tempo de escolher o instante do entardecer; `L` nessa hora troca de vez. A gravação que começa no meio da passagem guarda onde ela estava (`Script.passageAge`).

**A luz do amanhecer, da aurora e do pôr do sol** foi refeita antes do pedido e serve agora à passagem. Volta com `?poente=base`. Elas saíam cinza e lavadas porque tinham metade da luz direta do dia e a bruma e a névoa inteiras; o dia e a hora dourada já haviam ganhado a contraluz forte, elas não. Medido na Holanda:

| Hora | Sol na luz e na sombra | Sol em `U.sunDir` (luz de pintor, −14°) | Força do sol |
|---|---|---|---|
| amanhecer | 13° → 26° | −1° → 12° | 1,82 → 3,83 |
| aurora | 8° → 24° | −6° → 10° | 1,97 → 4,14 |
| pôr do sol | 18° → 25° | 4° → 11° | 2,40 → 5,77 |

Agora é contraluz lateral como no dia, do lado oposto de manhã, com céu mais frio, bruma a 40 ou 45% e névoa a 40 a 60%. O azimute é o mesmo em todo tema, de propósito.

**Testes:** `ritmo` cobra a ordem das horas, a passagem sem salto e o tempo que a vila tem em cada uma; `themes` cobra `U.sunDir` acima de 9° e luz direta forte nas três horas.

Sem malha, textura ou passada nova. Sem medida em GPU real nem imagem em WebGPU. Fica como dívida: a luz direta e a sombra não levam os 14° da luz de pintor, e a água e a bruma levam.

Pranchas: `passagem.jpg` (dia, dourada, entardecer, noite, amanhecer e dia, na Holanda) e `poente.jpg` (antes à esquerda).

# Leva 10: bichos da tarde, canteiros da vila, barranco da rampa e tulipas à noite

## Bichos do fim da tarde também de dia ou de noite

23/12/2026. Com só Dia e Noite no botão, quem saía só na `tarde` quase não seria visto, e os detalhes vivos vêm primeiro (diretriz do Roger de 01/12). Só aparência: o sorteio e o lugar de cada bicho não mudam.

- Veado (Nova Inglaterra, Alpes, Oriente), alce (Inverno, Nova Inglaterra) e camelo (Capadócia): sempre à vista.
- Raposa (Alpes, Inverno) e lobo-guará (Brasil), que são da noite: do fim da tarde até o amanhecer. `Theme.fauna[].time` passa a aceitar uma lista de fases.
- A raposa-do-ártico ganha a cor "azul" (cinzenta) e um castanho mais escuro, porque duas das três cores sumiam na neve.

`tests/themes.ts` reprova bicho de fauna que só saia na `tarde`.

## Canteiros da vila (achado 3 da auditoria de 22/12)

De perto, as hortas eram retângulos retos em terra quase preta e verde aceso, como remendos pintados no chão (`materials.ts`, `village`). O canteiro agora tem beira torta, cantos redondos, tamanho próprio e tom perto do quintal. Vale para os temas com horta (`villageGround.beds`). Nenhuma leitura de textura a mais: a beira usa ruídos que o ramo já lia.

## Barranco ao lado da rampa da estrada

No Brasil, "buracos escuros" ao lado da estrada que sobe. Não eram buracos: o corte do terreno descia 0,3 em 0,13 de largura, menos de duas divisões da malha do chão, e ficava a prumo e em dentes, com o lado da sombra quase preto. O corte agora se abre na proporção da altura (`CUT_SLOPE` em `tileBuilder.ts`), em todo tema com estrada em rampa, e acaba antes do canto da peça (`CUT_REACH`), para a emenda com as outras vizinhas continuar exata; `tests/ramp-seam.ts` cobra as duas coisas. Sobra uma linha clara fina na emenda entre as peças. Em peça com rio ao lado da rampa, um pouco mais de beira fica abaixo da linha d'água (coberta pela lâmina).

## Tulipas claras à noite (achado 8 da auditoria de 22/12)

As faixas brancas, rosas e amarelas devolviam a lua e brilhavam no meio da ilha. À noite a pétala do chão desce conforme o claro dela; as escuras quase não mudam, e o dia fica igual.

## Grade de hexágonos só perto da ilha (achado N3 da auditoria de 23/12)

Na Capadócia, na Nova Inglaterra e nos Alpes (entorno de pergaminho) a grade cobria todo o entorno, como um ladrilho por cima da paisagem. Agora ela some logo depois da casa vizinha à ilha (`U.grade`), onde ainda mostra o lugar da próxima peça. Os Alpes ganham `surroundGrid`, porque lá as casas livres se perdiam na névoa clara. No Relevo e na Terra a casa livre é uma mancha sem contorno, então a grade vai até a borda de fora dela. Nos Entrepostos não dá mais para contar as casas até um cais distante pela grade, como já era nos temas de mar; o marco e o rótulo continuam. O Roger escolheu a opção "só na casa ao lado" em 23/12/2026. `?grade=base` volta à grade inteira. Prancha: `grade-em-volta.jpg` (hoje, até duas casas, só na casa ao lado).

Canteiros, barranco e tulipas não têm chave de volta: corrigem defeitos do desenho que já tem a sua (`?vilachao=base`, `?tulipas=base`). Sem malha, textura ou passada nova. Sem medida em GPU real nem imagem em WebGPU.

Prancha: `canteiros-e-barranco.jpg` (antes à esquerda).

# Conserto da passagem: a cena acendia de novo antes da noite

23/12/2026, defeito do PR 316, notado na revisão do PR 315. Do entardecer para a noite a direção da luz vai de um lado ao outro do céu passando pelo alto, e ali a mesma força clareia muito mais o chão: aos 19 s a ilha clareava de novo antes de escurecer (de 11% a 26% de luz a mais no chão, conforme o tema; até 10% na volta para o dia). Agora a força da luz direta (`Sky.key`) desce nesse trecho (`stepSky` em `skyDriver.ts`; as nuvens e a bruma, que leem `sunI`, não mudam), para o chão receber sempre entre o que recebe nas duas horas em volta. As horas paradas não mudam. Holanda, claro médio da ilha em 0,65, 0,8, 0,9 e 1 do caminho: 100, 112, 98 e 87 antes; 100, 100, 92 e 86 depois. `tests/passagem.ts` cobra isso nos nove temas, no computador e no celular.

# Conserto do chão: degraus retos e lascas em pé perto da água

23/12/2026. Na Nova Inglaterra e na Capadócia, onde as colinas são mais altas, o chão tinha paredes retas e escuras no meio do prado, lascas em pé na beira e peças de estrada em forma de bacia. Nos outros temas o mesmo defeito existia, menor. Quatro causas, todas em `tileBuilder.ts` e `materials.ts`:

- **Água que não estava lá.** O campo de água de uma peça com rio valia 0,3 em toda borda seca, mesmo com o rio do outro lado. A margem do relevo suave lia esse número como distância e prendia a terra embaixo, nas duas peças da divisa. A margem agora lê a distância de verdade (`waterField().reach`, usada por `waterReach`).
- **Corte seco.** A água da vizinha só contava até meia peça da borda, e dali para dentro a terra saltava de volta à cota da colina. No miolo não há mais corte; na divisa ele fica perto de 0,86 (`NB_BANK_SEAM`), para as três peças de um canto lerem as mesmas águas.
- **Borda aberta em pé.** Sem vizinha, a beira ficava na cota da colina e o miolo, preso pela margem ou pela via, ficava embaixo. A borda aberta agora segue o miolo e volta à curva da divisa perto do canto que uma vizinha já prende (`held`, `OPEN_RIM`).
- **Encosta pintada de lateral.** Todo quadrado da malha com mais de uns 26 graus começava a perder a relva e virava uma chapa escura e lisa. O corte agora fica entre uns 52 e 73 graus (`U.topSlope`; `?barranco=base` volta).

Junto: o barranco curto que segura um rio rente à divisa vale agora dos dois lados (`nbScarp`), então a exceção que `tests/water-seams.ts` abria para ele saiu, e a serra desce uns centímetros quando a barra dela alcança o meio de uma casa.

`tests/water-seams.ts` ganhou a terceira conferência: a inclinação do chão nas peças de terra e junto da borda aberta das peças com rio ou via, em 36 partidas dos nove temas. A mais íngreme caiu de 5,02 para 1,27 (o teto é 1,35). Montar uma peça ficou uns 4% mais caro na CPU (medida com ruído, 1.836 peças); nenhum triângulo a mais na malha do chão.

Ficou: um retalho liso na margem do lago, onde o barranco é quase a prumo. Sem medida em GPU real nem imagem em WebGPU. Prancha: `chao-sem-degraus.jpg` (antes à esquerda).

# Leva 11: noite das copas e lagos (23/12/2026)

Pontos que a olhada nos nove temas deixou para esta leva.

- **Copas à noite.** Pareciam ter um contorno preto pesado, mas o traço não era a causa: com ele a 25% a imagem quase não mudava. O luar da copa (`MOON_LEAF`) era igual em toda face virada para cima, então, na vista do alto, cada árvore virava um polígono liso, e o bordo amarelo da Nova Inglaterra acendia mais que as janelas. Agora o luar vem do lado da lua, cada face da copa tem o seu tom, e a folha clara desce quanto mais clara for (a conta das tulipas da leva 10). O verde fundo quase não desce, para a mata não voltar a fechar em preto (#315). `?luar=base` volta.
- **Lagos e rios de longe.** As manchas brancas eram o brilho do sol nas ondas, não espuma. De perto ele fica como estava; na vista de jogo cai para um décimo do cheio (era pouco menos da metade). `?cintilo=base` volta.
- **Barra branca na beira do lago.** Defeito antigo do Clássico: a peça baixa desenhava a espuma da queda mesmo com a casa de cima vazia. Agora a espuma vem com a vizinha; `tests/falls.ts` cobra isso. Conserto, sem chave.
- **Pintura do topo no Relevo e na Terra:** a mistura entre peças usa o mesmo corte de inclinação do #323 (`U.topSlope`).

Conferido por software (WebGL2), semente 23, 48 peças, Alta: Provença, Nova Inglaterra, Inverno e Egito à noite; Provença, Holanda e Nova Inglaterra de dia. Triângulos e draw calls não sobem. Na olhada, o íbis lê bem contra a margem; o que falta nele é tamanho, assunto da forma. Falta a medida na RTX 3060. Prancha: `noite-das-copas-e-lagos.jpg`.

# Leva 12: estradas inteiras e noite do Oriente (24/12/2026)

A thread do tabuleiro vivo achou fendas em pente na coroa do dique da Holanda. A causa não era só do dique.

- **Dique da Holanda.** Nas peças de morro a estrada de tijolo sumia debaixo da grama. O tijolo ficava 0,0005 acima da coroa, e o `drape` das Encostas dá a cada triângulo uma folga própria, de até 0,016: a coroa larga subia mais que o tijolo. As fendas vinham de outra parte: a seção era feita de caixas soltas, uma por trecho da curva, que abriam em leque do lado de fora. Agora a seção corre numa faixa só, sobe inteira (`solid` no `drape`) e termina na linha da divisa, para casar com a da vizinha. No cruzamento a pracinha alcança os três ramos, sem cacos de grama no meio.
- **Estradas de terra** (Provença, Nova Inglaterra, Capadócia e Inverno). O mesmo defeito escondia os dois sulcos em pedaços. O leito das vias sobe agora com uma folga só (o grupo `bedSpans` do `drape`), e fora do cruzamento os sulcos fazem parte do leito, em faixas lado a lado. No cruzamento eles passam por cima dos três ramos, e o largo do meio é feito de anéis, para acompanhar o morro. As pedras do Brasil, as lajes do Oriente e os seixos do Egito subiram um fio para ficar acima do leito.
- **Divisas.** O piso leva uma marca própria (`PAVED`, peso 0,001 só de vila), então a costura de cor não o dissolve mais na grama entre uma peça e outra. A primeira versão usava a marca das ruas (0,99): no Relevo e na Terra o campo de terreno lia a estrada como chão de vila e a escurecia. A revisão independente achou.
- **Oriente à noite.** O disco cinza em volta das montanhas do mar era o pé da serra, que só de dia se misturava à água.

É conserto, então não tem chave de volta. `tests/roads.ts` cobra a estrada visível em 252 peças dos nove temas, com cruzamentos em morros diferentes; no código de antes ele falha. Custo: de 0 a 5% mais triângulos no chão das peças de estrada (2,4% na Holanda), nada nas outras, e nenhuma draw call a mais. No cruzamento, que é raro (umas cinco em cada mil peças), são de 160 a 1.100 triângulos a mais por peça.

Conferido por software (WebGL2): os nove temas de perto, cruzamento e fim de linha na Holanda, cruzamento na Provença, o Relevo na Provença e na Holanda, a Terra contínua na Nova Inglaterra, Holanda e Oriente à noite. Falta a medida na RTX 3060. Prancha: `estradas.jpg`.

# Leva 13: montanhas sem borda, vila da Nova Inglaterra e morros do Brasil (24/12/2026)

- **Pé das montanhas em volta (areia, chapada e pergaminho).** Cada maciço tinha uma barra clara recortada em volta: o pé usava a cor média do lugar, e o chão ali tem manchas e ondulações. O pé agora lê a mesma conta do chão no mesmo ponto (`lookMul`, que saiu do material do vazio) e recebe a luz do chão deitado (`RANGE.flatFoot`). A montanha nasce da névoa ou da areia. Vale para os seis temas de entorno seco; os de mar não mudam. `?campo=base` volta.
- **Brasil.** Os morros em volta liam como papel dobrado perto da câmera: a encosta usa agora quase só a curva do campo (`range.soft`), com capões de mata no pasto (`range.copses`) e o verde um tom mais fechado.
- **Vila da Nova Inglaterra.** De longe os telhados eram uma mancha cinza só, e o chão um confete de ocre e ferrugem; de perto essas manchas liam como camuflagem. Os telhados agora são de cedro, cedro grisalho, tábua pintada de pardo-espanhol e ardósia. As folhas caídas viraram folhas soltas (`villageGround.leaves`), uma a uma de perto e uma média rala de longe.

`?tom=base` devolve o Brasil e a Nova Inglaterra de antes. A lista de cores tem o mesmo tamanho, então nenhuma casa muda de sorteio.

- **Sorteio por posição no WebGPU.** A revisão independente achou que o `hash` do three recebe um número sem sinal: com a célula negativa, no WebGPU metade do mapa ficaria com um sorteio só. Era assim nas hortas, no calçamento e nos talhões do arrozal, desde antes, e seria nas folhas novas. Todos passam agora por `signed()`. É dedução pela especificação do WGSL e simulação: o WebGPU por software cai neste contêiner. O desenho de hortas e talhões muda de lugar.

Custo: nenhum triângulo e nenhuma draw call a mais. Por pixel, o pé das montanhas lê três texturas a mais nos temas secos, o arvoredo uma no Brasil, e as folhas só contas na Nova Inglaterra.

Conferido por software (WebGL2), semente 31, 55 peças, Alta: os seis temas secos, o Inverno e o Oriente de dia; Nova Inglaterra, Capadócia, Brasil e Egito à noite; a vila de perto. Nos Alpes e na Provença resta um contorno leve no pé, o do traço de tinta. Falta a medida na RTX 3060. Prancha: `montanhas-e-vila.jpg` (antes à esquerda).

# Leva 14: vila da Capadócia legível de dia (24/12/2026)

- **O que estava fraco.** Com a ilha inteira na tela, as casas de tufo creme ficavam sobre um chão cinza-claro com quintais verde-oliva, tudo no mesmo claro: a vila lia como pedras soltas.
- **O que mudou.** Entre as ruas o chão é de barro cozido (`villageGround`), mais escuro e quente que as casas; as ruas são de tufo pisado, um pouco mais claras que o barro. Os terraços das casas de cantaria passam a telha de barro vermelho, a cor que se vê de longe, e um dos tons das casas escavadas clareia um pouco. As hortas em canteiro saem do chão deste tema (`beds: false`): sobre o barro elas liam como remendo. Só aparência: nenhuma casa muda de sorteio, de forma ou de lugar.
- **Escolha.** Seis variantes comparadas na mesma vista. Barro com palha contrastada lia como confete; barro escuro demais apagava a ilha contra o deserto.
- **Exceção à regra da vila clara.** Nos outros temas o chão da vila é a mancha mais clara da ilha. Aqui o claro é da casa: o barro tem L* 64, como o prado, e as paredes, 87. `tests/legibility.ts` registra a exceção e cobra a folga entre parede e chão; ele também passa a medir o chão de entre as ruas (`villageGround.base`), que é o que encosta na casa.
- **Cores seguras para daltônicos.** A cor própria do chão da vila cobria a cor da legenda (no Inverno já era assim). Com a opção ligada ela sai e o quintal, que era verde, fica na cor da vila. A tinta da estação no chão (Brasil e Holanda) também sai com ela. O teste cobra os três nos nove temas; a captura é só da Capadócia.
- **Conferido.** De dia e à noite na vista de jogo, de perto, no Relevo, na Terra contínua e com as cores seguras, em WebGL2 por software; nada medido na RTX 3060, mas não há objeto nem leitura de textura a mais. `?tom=base` volta às cores de antes da leva 6.

Prancha: `capadocia-vila.jpg` (antes à esquerda).

# Leva 15: vila dos Alpes e pé das montanhas à noite (24/12/2026)

- **Vila dos Alpes.** De longe ela era uma mancha cinza: metade dos telhados, as ruas, o chão e a falésia tinham quase o mesmo tom. Os chalés passam todos a telhado de madeira (62% das casas); as lajes de pedra ficam na casa engadina e na casa do lado italiano, um tom abaixo do chão. Entre as casas, saibro claro e quintal verde de pasto (`villageGround`). A lista de cores tem o mesmo tamanho: nenhuma casa muda de sorteio. `?tom=base` volta.
- **Montanhas à noite na areia e na chapada (Egito, Brasil e Provença).** Cada morro tinha no pé um recorte mais escuro que o chão. `nightFrame` punha a mesma cor média no pé perto e longe do tabuleiro, e o chão de longe é quase todo a cor do fundo; o pé agora faz a mesma passagem do chão (`RANGE.footFar`). Diferença medida no Egito: de 10 a 12 níveis em 255 antes, sem borda visível depois. É conserto, sem chave.
- **Cores seguras no Egito.** A várzea do Nilo cobria o prado junto ao rio com verde-escuro, a cor que na legenda é a da mata. Com a opção ligada ela sai; `tests/legibility.ts` cobra.

Conferido por software (WebGL2), semente 31: Alpes de dia, à noite e de perto; Egito, Brasil, Provença e Capadócia à noite; Egito com as cores seguras. Nenhum triângulo, draw call ou leitura de textura a mais. Falta a medida na RTX 3060. Prancha: `alpes-e-noite.jpg` (antes à esquerda).

# Leva 16: lavouras com fileiras e nuvens claras (24/12/2026)

- **Lavoura.** Na vista de jogo, a plantação do Egito, do Brasil, da Nova Inglaterra, dos Alpes e da Capadócia era uma mancha borrada: só a Holanda e a Provença, com faixas, liam como campo. O chão passa a ter as fileiras (`Theme.fieldRows`): leira clara, sulco escuro e um eito de outro tom a cada quatro, no mesmo rumo das plantas daquela peça, então cada peça vira um retalho com a sua direção. A distância através das fileiras vai no alfa da cor do chão, que estava livre nesses temas: nenhum triângulo, atributo ou draw call a mais, e uma leitura a mais do ruído que o material já usa. De perto, o sulco substitui a pincelada que girava com o ruído e lia como veio de madeira.
- **Divisa do talhão.** Do lado da lavoura, a passagem de cor para a peça vizinha ficou mais curta: um talhão encosta no outro em vez de se borrar.
- **Cor de três culturas.** Linho cinza de fumaça passa a verde com a flor azul; algodão rosa, a branco; abóbora, a um laranja mais baixo.
- **Nuvens.** Com o sol atrás, elas ficavam mais escuras que o entorno e azuis (Alpes, Nova Inglaterra, Capadócia, Inverno). A nuvem agora deixa passar parte do sol e o lado de sombra fica claro, puxado para a cor do sol; à noite ficam mais ralas. É conserto, sem chave; `?nuvens=base` continua sendo a volumétrica antiga.

`?tom=base` volta a lavoura e as três culturas. `tests/ground-mesh.ts` confere o rumo por um oráculo próprio: procura, entre 180 rumos, o que alinha as plantas, e compara com o do chão.

Conferido por software (WebGL2), semente 77: os cinco temas de dia, Egito, Holanda e Nova Inglaterra à noite, Brasil no Relevo, Egito na Terra contínua, Egito, Brasil e Nova Inglaterra de perto, Inverno e Holanda pelas nuvens, `?lavoura=base`, `?tom=base` e cores seguras no Egito. O passo do sulco é fixo (0,15): de perto, a planta segue o rumo da leira, mas nem sempre cai em cima dela. Falta a medida na RTX 3060. Prancha: `lavouras-e-nuvens.jpg` (antes à esquerda).

# Leva 17: as estações da Holanda (24/12/2026)

A Holanda é o tema padrão e o único em que as quatro estações passam com neve no fim (a cada 20 jogadas). Vista com a ilha inteira na tela:

- **Inverno.** A neve saía amarela e lia como areia. A causa era a luz: o sol de âmbar do tema (e a tabela de cor quente) pintava o branco. A estação passa a poder ter a sua luz (`SeasonLook.light`): sol claro, um pouco mais forte, e 40% da tabela quente. A pilha usa o mesmo sol. O campo de bulbos, que era uma laje bege, ganha neve soprada em manchas sobre a palha (`fieldDrift`).
- **Outono.** Três árvores em dez puxavam 30% para o ocre: de longe era igual ao verão. Agora álamos, tílias e olmos ficam dourados, o prado amarela um pouco e o sol esquenta.
- **Primavera.** Folha e prado de verde novo.

A luz das duas estações vizinhas se mistura pelo peso de cada uma (`mixSeasonLight`): a primeira versão escolhia a mais próxima e saltava num quadro no meio da troca do outono para o inverno. O verão e a noite do verão não mudam. As tulipas seguem floridas da primavera ao outono, como antes. `?tom=base` volta. Nenhum triângulo nem draw call a mais; uma leitura de ruído a mais no chão, só dentro do ramo do campo em repouso.

Conferido por software (WebGL2), semente 5, 70 peças: as quatro estações de dia, o inverno na hora dourada, à noite e de perto. Falta a medida na RTX 3060. Prancha: `estacoes-da-holanda.jpg` (antes à esquerda).

# Leva 18: o Relevo na vista de jogo (24/12/2026)

As levas anteriores foram julgadas no Clássico. Os nove temas no Relevo (semente 9, 60 peças) mostraram três defeitos:

- **Lagoa fechada estourada em branco (Inverno).** A casa vazia cercada de peças é uma lagoa quase parada: a normal fica igual em toda ela e, no ângulo do reflexo, o sol inteiro cabia ali. O brilho cai 88% dentro do poço (`glintGain`). Vale em todo tema de mar e em todo modo.
- **Vazio fechado com cara de concreto (temas secos).** A sombra de contato soma os lados e o fundo inteiro ficava cinza. O `wellMap` passa a marcar o poço também no entorno seco, e ele e a laje usam uma sombra mais leve (`wellFoot`), com menos alívio que na lagoa, para o vazio guardar o fundo, e nenhum à noite. `?arte=base` volta.
- **Encosta quase preta (Nova Inglaterra).** O chão da mata era pardo escuro e, na sombra da encosta, virava azul-marinho. Agora é o tapete de folhas do bordo. `?tom=base` volta.

Nenhum triângulo nem draw call a mais. A laje das casas vazias lê uma textura a mais (o `wellMap`, que já existia). Conferido por software (WebGL2), de dia nos nove temas e à noite no Egito e na Nova Inglaterra. Falta a medida na RTX 3060. Prancha: `relevo.jpg` (antes à esquerda).

# Leva 19: o chão das casas vazias, de perto (25/12/2026)

Os nove temas de perto (semente 17, 60 peças, `zoom=5&focus=4`) mostraram um defeito comum: as casas vazias em volta da ilha liam como piso de concreto rejuntado. Três causas, isoladas uma a uma:

- **A sombra de contato era um cinza.** Ela multiplicava os três canais pelo mesmo número e, com o alcance de quase uma casa, tirava a cor do vazio inteiro. `footTint` deixa o canal mais forte cair menos que os outros; no seco a sombra também alivia 42%. O cinza frio fica de fora (saturado, a névoa da Nova Inglaterra lia como água rasa).
- **A laje e o traço eram medidos para a vista de jogo.** De perto o preenchimento cobria o chão e o traço virava rejunte. Com a câmera em cima (`nearK`) o preenchimento em repouso cai 60% (em volta do fantasma a laje segue cheia; as manchas do Relevo e da Terra não mudam) e o traço fica com um terço da largura, só de dia: à noite é ele que mostra a casa.
- **O entorno pintado não tinha forma pequena.** As manchas têm umas quatro unidades de largura e não cabem na tela de perto. Entra uma oitava menor, com a mesma luz e as cores do tema (`tint` e `tint2` do `surroundLook`): capim na Provença, terra no Brasil, folhas na Nova Inglaterra, névoa nos Alpes. No pergaminho, a aquarela do lugar chega ao pé da ilha.

`?vazio=base` volta. Com a ilha inteira na tela (60 peças) a mudança é pequena: sombra um pouco mais clara e com cor no pé da ilha. **No começo da partida** a câmera já abre perto (8,8 de distância com 6 peças), então a versão de perto é a que se vê ali: traço fino e laje rala, com as casas livres ainda legíveis. Nenhum triângulo nem draw call a mais; de perto, no entorno seco, duas leituras de ruído a mais por pixel, dentro de um ramo.

Conferido por software (WebGL2): os nove temas de perto de dia, Egito e Brasil na vista de jogo, Nova Inglaterra à noite, Brasil no Relevo. Falta a medida na RTX 3060, de perto e na abertura da partida: de perto sobrava menos de 1 ms. Prancha: `casas-vazias.jpg` (antes à esquerda).

# Leva 20: a água de perto e a peça da pilha (25/12/2026)

Os nove temas na Terra contínua (semente 9, 60 peças), com a ilha inteira e de perto. Três defeitos:

- **Peça da pilha cortada.** No Relevo e na Terra a encosta sai da casa, e a peça da vez passava da borda direita do canvas da pilha, cortada a prumo. `pileSpread` mede a largura dela no giro em que mais se abre e `pileScale` a encolhe só o que falta. A peça dos outros modos não muda. `tests/pile-fit.ts` confere contra a projeção de uma câmera do three, giro a giro.
- **Sol na água em manchas brancas.** De perto a crista inteira da onda estourava num branco de beira dura, como retalho de papel. O brilho do sol ganha um joelho (tende a um teto em vez de crescer sem fim) e o ruído fino da própria água, que a espuma já lia, o quebra em cintilas de perto. `?cintilo=base` volta. Vale em todo modo.
- **Nascente como prato branco.** Dois discos cheios viraram 26 bolhas miúdas, mais cerradas no olho d'água (sorteio próprio, sem mexer no resto da peça).

Nenhuma leitura de textura nem draw call a mais; a nascente troca 26 triângulos por 182. Conferido por software (WebGL2): Capadócia, Alpes, Provença, Holanda e Inverno de perto de dia, Provença à noite, Alpes com a ilha inteira. Falta a RTX 3060. Prancha: `agua-de-perto.jpg` (antes à esquerda).

# Leva 21: entorno de perto e achados da terceira auditoria (25/12/2026)

- **Entorno de perto.** As folhas em volta da Nova Inglaterra eram manchas soltas e viraram montes de folhas miúdas; a névoa dos Alpes era um cinza liso e ganhou novelos com azul nos vãos; nos temas de mar a sombra do pé da ilha sujava a praia, que clareia, e a espuma se recorta. Só com a câmera perto (`nearK`): duas leituras de textura a mais por pixel do entorno na Nova Inglaterra e quatro nos Alpes. `?vazio=base` volta.
- **Copa em lascas na Nova Inglaterra.** A árvore grande amarela não era o bordo: era o olmo do largo (`Theme.squareTree`), desenhado ao dobro, com a folha crescendo junto. A espécie nova `oldelm` tem folha miúda e rente (`TuftOpts.blunt`) e o alto alaranjado. O bordo da mata e as árvores do Centro usam a mesma folha; o olmo comum não muda.
- **Trigo dos Alpes.** A cevada, em lâminas altas, lia como capim escuro. Entra `spelt`, espiga baixa (0,068 contra 0,112) e dourada, só nos Alpes, no mesmo passo da cevada (o resto da peça sai igual).
- **Balão da Capadócia.** Grande na tela e mais perto que o ponto olhado, ele encolhe e desliza para o lado em 1,1 s e volta depois (`balloonClear.ts`, com histerese, `tests/balloon.ts`). O envelope ficou redondo, com costura fina e sombra embaixo: 480 para cerca de 1.310 triângulos em cada um dos três a cinco balões.
- **Laje cinza sob o Centro.** Sai a placa da Holanda (eras 1 a 3), o terraço do Egito fica do tamanho das paredes e o piso quadrado da Capadócia some. Os outros seis temas não tinham placa.
- **Grade dos Alpes** mais perto do tom da névoa. **Pólen e poeira** menores e de borda difusa: de perto liam como lâmpadas acesas de dia. Só no ar de todo dia do tema; o clima tocável (sol, areia) fica como era.

Fica de fora: a espelta contra a luz ainda sai marrom de perto (é o traço de contorno em peça fina); o cais do Inverno na era 2 lê como plataforma, mas é cais. Conferido por software em WebGL2; falta a RTX 3060. Prancha: `auditoria-25-12.jpg` (antes à esquerda).

# Leva 22: escala na vila, estrada do Egito e pombal da Provença (25/12/2026)

- **Serra só fora da vila** (`Theme.relief.peaksOutOfTown`, Alpes, Inverno e Provença): na peça com vila a montanha ficava menor que a igreja ao lado e lia como brinquedo. Ali ela não nasce mais; no prado e na mata continua. Não gasta sorteio, e a peça sem vila, o morro e a peça de vila sem serra saem idênticos (`tests/tile-relief.ts`). A primeira versão punha um morro no lugar: ele dobrava os morros nas vilas e trancava a rua dos rebanhos em festa. As três opções levadas ao Roger: `/mnt/project-files/visual-4/serras-opcoes.jpg`.
- **A cordada dos Alpes** (segredo): saía sobretudo da serra de dentro da vila, e sem ela cairia de 39 para 12 em 60 partidas. Agora a serra vizinha solta a subida também quando a vila só chega à quina da borda (`villageBy`): 45 de 60 partidas, 124 trilhas contra 63.
- **Rebanho em festa da Provença** (`tests/town-fete.ts`): o limite da fila completa desceu de 50% para 40%. Em cinco grupos de cinco sementes, de longe, a base dá de 45% a 85% (média 65%) e esta leva de 46% a 75% (média 60%): a diferença cabe no ruído, e a base também reprovaria num dos grupos.
- **Estrada de areia do Egito**: era uma faixa lisa de borda dura. Agora tem miolo batido, areia solta na beira que chega à cor e ao peso do chão, pegadas em duas filas e o largo do cruzamento com a mesma beira. Na borda aberta ela só esmaece um pouco: a primeira versão sumia antes da borda e escondia de quem joga que a borda é de estrada. A seção na divisa é fixa, então a emenda não muda. No cruzamento, ramos e largo se cobrem: com um recorte de beira para cada um a mistura saía em lascas, e agora a cor e a altura saem de um campo só (saltos de cor de 434 para 167 em 24 cruzamentos, `tests/roads.ts`). Triângulos com as Encostas: reta 1.386 para 1.455, ponta 1.204 para 1.346, cruzamento 2.626 para 3.411 (raro); a ilha inteira do Egito, +1,4%.
- **Pombal da Provença** (marco da vila): lia como caixa lisa. Base em talude, cunhais, grades de voo na frente e no fundo, frestas nas quatro faces e telhado entre paredes em degraus. De perto 2.050 para 2.514 triângulos; de longe, 188 para 260.
- **Passagem entre dia e noite**: conferida em 11 pontos, nos dois sentidos, na Holanda, nos Alpes e no Egito. O claro médio anda sem salto e sem quadro lavado; o trecho mais rápido é o fim do entardecer.

Prancha: `serra-estrada-pombal.jpg`. Conferido por software em WebGL2; falta a medida na RTX 3060. Fica de fora o dia que corre sozinho (ciclo lento opcional), que é escolha do Roger.

Sobras para depois: espelta marrom contra a luz de perto; cais do Inverno na era 2 lê como plataforma; entalhe na borda da peça no Relevo do Brasil; sombras em riscas no pé dos penhascos dos Alpes na Terra; barra branca reta da queda no rio na Terra; mureta da vila no caminho da cordada (suspeita da revisão, não vista em captura).

# Leva 23: copas de outono, encosta em sombra e lavoura contínua (25/12/2026)

Três pontos da lista que o Roger mandou trazer do canal "dorf":

- **Copas da Nova Inglaterra de longe.** A massa de longe (nível 2) não tem a marca da folhagem e ficava lisa, de um amarelo só. `Theme.leafClumps` dá a ela tufos com vão quente e escuro e a base mais fechada, por três senos no material das copas; o olmo, a bétula e o bordo passam a ir do ouro queimado à ferrugem, com um verde que ainda não virou. `?tom=base` volta.
- **Encosta em sombra no Relevo e na Terra.** A face íngreme de costas para o sol só recebia o céu azul, e a rocha fria fechava em azul-marinho. `slopeFill` devolve metade da própria cor, mais quente nas mais em pé; não age na neve, na areia, na parede da beira nem à noite. `?arte=base` volta.
- **Lavoura contínua.** Os polígonos escuros eram o remendo de cada célula, um leque de triângulos grandes que a encosta levantava um a um. No campo grande fica só o chão do setor, com as fileiras (`CHAO_CAMPO`); as plantas não mudam. O arrozal continua igual e o gelo guarda o desenho dele. A costura de cor (`seamAt`) passa a olhar as duas bordas mais próximas do canto: com vizinha de um lado só ela acabava numa reta. `?arte=base` volta nas duas.

O chão das peças com lavoura cai a um terço dos triângulos (Capadócia: 894 para 144 numa peça cheia). O tom levemente diferente de célula para célula, dentro do mesmo campo, deixa de existir. As plantas descem até 1 centésimo, para o chão do setor. `tests/chao-lavoura.ts` confere que não sobra triângulo de célula, que as plantas são as mesmas e que o arrozal e o lago de gelo saem idênticos.

Conferido por software (WebGL2): Nova Inglaterra no Clássico, no Relevo, na Terra, de perto e à noite; lavoura de perto na Capadócia, no Brasil e na Provença; vista de jogo na Capadócia, na Holanda, no Oriente, nos Alpes, no Egito e no Inverno; Relevo no Brasil, nos Alpes e no Inverno. Falta a RTX 3060. As facetas do paredão do Relevo ainda têm beira reta. Prancha: `copas-encosta-lavoura.jpg` (antes à esquerda).

# O dia que passa sozinho (26/12/2026)

Decisão do Roger no cartão de 26/12: ligado por padrão, e tocar em Dia ou Noite fixa a hora. Prancha: `dia-que-passa.jpg` (dia, hora dourada, entardecer e noite na Holanda).

- **Ritmo.** Seis minutos de dia e quatro de noite (`DAY_SPAN`), contados do começo de uma passagem ao da outra. A passagem do ciclo dura 72 s, o triplo da do botão (`DAY_SLOW`), pelas mesmas horas (`PASSAGE_STOPS`): a hora dourada e o entardecer deixam de ser só um clarão entre dois toques, e os bichos da tarde aparecem de verdade.
- **Botão.** Automático, a outra hora fixa, a de antes fixa, automático: todo toque muda algo à vista (`nextHour`). O ícone do automático é um sol com duas setas. `retalhos.hourMode` = `fixed` guarda a escolha; a hora em que a partida estava continua em `retalhos.time`, e recarregar volta nela. Quem tinha tocado no botão antes desta versão recebe o ciclo também, a partir da hora guardada.
- **Onde ele não anda.** Foto (a passagem lenta também espera: a hora dourada fica enquanto se enquadra), exportação de vídeo, `?time=`, sessões de teste e a mesa de ajuste. Na gravação ao vivo ele anda, e o vídeo repete a passagem lenta.
- **Aviso.** Uma vez só, na primeira troca que acontece sozinha.
- **Trocar de tema no meio da passagem** continua do mesmo ponto; antes a luz saltava para a hora final.
- **Custo.** O mesmo da passagem de antes por quadro. A economia de quadros continua valendo na passagem lenta.
- **Comparar.** `?ciclo=20` encurta cada metade para 20 s; `?ciclo=0` para.

# Leva 24: chão do Relevo, traço da lavoura e volume das nuvens (26/12/2026)

- **Chão do Relevo e da Terra contínua.** Riscos vermelhos, chapas roxas e verdes e cunhas laranja no meio do chão. O campo de terreno somava à cor do vértice a diferença entre as cores dos dois terrenos; onde o vértice já trazia a passagem, a soma saía da faixa e abria uma chapa saturada. Agora a cor é a do terreno que venceu (`landed`, em `makeGroundMaterial`), com o tom do vértice preso a 12%. A lavoura não entra mais na peça que não planta, e a cor dela é a da cultura da peça, não a padrão do tema: onde duas lavouras se encontram, ou uma lavoura e a vila, a divisa segue a borda da peça.
- **Veio de madeira na lavoura** (sobretudo Provença e Inverno). O traço de pincel e o sulco giravam as coordenadas do mundo por um ângulo que mudava de lugar para lugar, e o desenho apertava quanto mais longe do centro do mapa. Agora o rumo é um só e o traço ondula de leve. O mesmo número de leituras de textura.
- **Nuvens do entorno.** Eram bolhas lisas de um tom só, e a que se recolhia virava um disco leitoso por cima das montanhas. Ganham calombos esculpidos, sombra nos vincos e menos luz somada (o lado de luz e o de sombra estouravam no mesmo branco); a que se recolhe perde a beira primeiro e guarda o miolo. De 720 para 1.620 triângulos por nuvem: 14.400 a mais no céu inteiro (4% das 61 peças do smoke, 1% de um mapa de 300), com a mesma draw call. Na Baixa a malha deixa de ser montada. O miolo ficou mais fechado (0,97 no lugar de até 0,95 com a força da nuvem inteira); nos temas secos ele continua ralo. `?nuvens=base` continua sendo as volumétricas antigas.
- `tests/chao-lavoura.ts` passa a conferir também a peça na encosta (achado leve da revisão da leva 23).

Conferido por software (WebGL2), antes e depois. No build final: Alpes, Inverno, Capadócia e Nova Inglaterra no Relevo; Inverno, Nova Inglaterra e Egito de longe; Provença de perto; Inverno no Ultra. Antes do último acerto (nuvens mais leves, junção da main): os nove temas no Relevo e na Terra, em dois tabuleiros; Holanda e Brasil no fim do zoom; Nova Inglaterra à noite. Falta a RTX 3060. Prancha: `relevo-lavoura-nuvens.jpg` (antes à esquerda).

Sobras: cunhas claras de beira reta entre a lavoura e a vila no Relevo; o paredão liso do platô isolado; pedrinhas marrons no chão da vila do Inverno; discos claros no pé de algumas árvores.

# Leva 25: brilho das tulipas (26/12/2026)

Pedido do Roger, jogando na página: "O brilho das tulipas é excessivo".

- **Causa.** O brilho de seda das plantações (`silk`, a onda de vento no trigo) somava até 4,5 vezes a cor da planta, e valia também para as pétalas. Com a câmera contra o sol, as faixas branca e amarela estouravam e o brilho do pós fazia halo em volta. Com o sol por trás, quase não aparecia, por isso as capturas de sempre não mostraram.
- **Conserto.** A pétala fica com 10% da seda (`petals`, `PETAL_SILK`); a folha da tulipa e as outras plantações continuam como estavam. A cor do chão debaixo das tulipas desce em claro (72%) e em cor (86%): igual à flor, a faixa lia como tinta acesa. A lavanda da Provença não muda.
- `?tom=base` volta às pétalas e ao chão de antes (`U.tulipMatte`). Sem triângulo nem leitura de textura a mais.

Conferido por software (WebGL2), no Ultra com a Maquete: de dia em quatro ângulos, na hora dourada, no entardecer, à noite, de longe e na primavera. Contra o sol, com a seda como está, Provença, Egito e Brasil não estouram. Falta a RTX 3060. Prancha: `tulipas-brilho.jpg` (antes à esquerda).

# Leva 26: o brilho das outras lavouras contra o sol (26/12/2026)

Olhada nos nove temas como o Roger joga (Ultra com a Maquete), com a câmera contra o sol, onde se escondia o brilho das tulipas.

- **Achado.** O trigo dos Alpes virava uma mancha amarela com halo, pior do que as tulipas; o papiro do Egito, o trigo da Capadócia e o capim da Nova Inglaterra acendiam demais. A nota da leva 25, que dava o Egito como bom, valia para outro ângulo.
- **Causa.** A mesma: a seda (`silk` 4,5) somava à planta várias vezes a própria cor, sem limite.
- **Conserto.** A soma passa por um joelho, `g / (1 + 1,2 × g)` (`U.silkKnee`). O pico para em cerca de 0,7 vez a cor da planta. A onda de vento continua visível, com cerca de metade do contraste de antes. O pouco de seda que sobrou nas tulipas também passa por ele (de 0,45 para 0,29 no pico) e quase não se nota.
- `?tom=base` volta à soma sem teto. Sem triângulo nem leitura de textura a mais.

Conferido por software (WebGL2), no Ultra com a Maquete: de dia contra o sol nos nove temas antes da mudança e em oito depois (o Brasil, só na hora dourada), hora dourada em três, à noite, na neve e com o sol por trás nos Alpes. O passeio na rua foi conferido só pela conta. Falta a RTX 3060. Prancha: `lavoura-brilho.jpg` (antes à esquerda).

# Leva 27: as encostas do Relevo sem cacos (26/12/2026)

Sobra anotada desde a leva 24: no Relevo e na Terra, a encosta forte mostrava chapas claras de beira reta, em todos os temas.

- **Causa 1.** O chão decidia rocha, terreno e luz pela inclinação de cada triângulo. Na encosta de 45 a 70 graus, um triângulo passava do limite e o vizinho não, e a rocha abria em cacos. Agora vale a inclinação da normal suave do mapa de alturas, onde o triângulo acompanha o mapa.
- **Causa 2.** O mapa do chão descartava triângulo com mais de 60 graus. Nas dobras mais fortes sobravam furos ovais, sem terreno nem normal, que a primeira correção deixou à vista. No encaixe fluido o limite passou a ~75 graus (`STEEPEST`, `GroundMap.steep`). Os outros modos seguem com 60.
- `?arte=base` volta à inclinação do triângulo (causa 1); o mapa sem furos fica. Sem triângulo, draw call nem leitura de textura a mais.

Conferido por software (WebGL2), antes e depois: os nove temas no Relevo (Holanda no Ultra com a Maquete, Provença na hora dourada, Capadócia à noite, os outros de dia na Alta), mais duas partidas de Relevo, e a Terra contínua na Capadócia e na Provença. Teste novo em `tests/fluidroute.ts`. Falta a RTX 3060. Prancha: `relevo-encostas.jpg`.

**Sobras:** divisa vertical reta entre setores de terreno diferente numa encosta única (Alpes, terceira linha da prancha); facetas nas falésias de prado e vila, que são parede de propósito. A mudança tem um custo: os paredões da Capadócia, que liam como degraus de tufo por causa das facetas, ficaram lisos e um pouco mais cinzentos; as faixas de rocha por altura continuam, suaves.

# Leva 28: a divisa entre dois terrenos na encosta do Relevo (26/12/2026)

Sobra da leva 27: na encosta forte do Relevo e da Terra, dois terrenos vizinhos se cortavam numa reta (mata contra vila, nos Alpes).

- **Causa.** A saia perde peso até o pé, e a troca de cor do campo contínuo depende desse peso. No pé, e onde o campo não trocou o terreno, valia a cor do vértice, que é a da borda de cada peça, e as saias de duas peças se encontram numa reta.
- **Agora.** Na encosta (de ~26 a ~44 graus em diante) a cor puxa 85% para a do terreno que o campo escolheu, que só depende da posição. A rocha leva a mesma cor.
- Lavoura, estrada, trilho, areia, degraus e a peça da pilha ficam como estavam.
- Junto muda: o sopé das mesas do Egito, em peça de mata, passa de areia para o verde da mata, e a rua da vila na encosta forte perde parte do contraste (já era translúcida ali), mas segue legível.
- **Tentado e retirado:** a média do mapa do chão no lugar da cor do terreno. As revisões independentes acharam três defeitos dela: um borrão claro numa encosta do Brasil, manchas rosadas num milharal ao lado da vila e a cor da água na margem dos lagos. A cor do terreno não tem nenhum dos três e não lê textura.
- `?arte=base` volta à divisa reta. Custo: umas contas por pixel, nenhuma leitura de textura, triângulo ou draw call a mais. O chão dos outros modos é outro material e não muda.

Conferido por software (WebGL2), antes e depois: os nove temas no Relevo (Holanda e Alpes à noite no Ultra com a Maquete), a Terra no Brasil e na Provença e as vistas dos três defeitos. É só shader, sem teste em Node. Falta a RTX 3060. Prancha: `relevo-divisas.jpg`.

**Sobras:** a divisa reta entre duas lavouras na encosta (Capadócia); manchas escuras chapadas na encosta de mata, já antigas.

# Leva 29: quatro pontos do Roger com imagens (26/12/2026)

Pedidos dele: "ao dar zoom no mapa, é adicionado um embaçamento exagerado"; "arbusto de má qualidade"; "possível remover as quebras de peças / riscos separando, tornando o fluxo de água perfeitamente contínuo?"; "casas de tamanho muito desproporcional, não?".

- **Embaçamento de perto.** A Maquete desfocava tudo fora de uma faixa estreita, também com a câmera encostada. De perto (distância 15 a 6) a faixa nítida cresce e o raio do desfoque cai à metade (`MACRO_CLOSE`). De longe nada muda. Vale na Alta e no Ultra; o Cinema usa outra profundidade de campo e fica como era. `?foco=base` volta.
- **Arbusto de frutas.** Era um icosaedro liso com octaedros vermelhos. Agora é uma moita de folhas com cachos de três frutas na casca (`berryClusters`), a mesma do tema na Holanda e no Inverno. No Egito e no Brasil a moita do tema é aberta (varas secas, roseta) e não segura cacho, então ali vale a redonda (`fruitBush`).
- **Água.** A causa dos riscos: o sentido da correnteza saltava na emenda, e a renda da espuma, que anda com ela, saía cortada em linha reta. Agora ele é o mesmo dos dois lados. O polígono de margem solto no meio da água era o canto onde três peças de rio se encontram; ele fica debaixo d'água (nesta leva, só com a Paisagem viva ligada; ver a Leva 30). O caminho do cavalo da barca, que às vezes passava por esse canto, vai pela outra margem. `?rio=base` volta.
- **Tamanho.** A construção baixa entre as tulipas é o stolp, a casa de fazenda holandesa de telhado em pirâmide, e era baixa demais ao lado delas. Ficou maior, e o moinho da lavoura passou de 1,1 para 1,5. O chão livre em volta do stolp cresceu junto, para nenhuma tulipa ficar dentro da parede; o mesmo defeito, já antigo, saiu dos celeiros dos Alpes, da Provença e da Capadócia (`tests/celeiro-fruta.ts`).

Teste novo: `tests/agua-continua.ts` (correnteza na divisa, canto de três rios, caminho de sirga). Sem draw call novo, a não ser o da moita redonda no Egito e no Brasil.

Conferido por software (WebGL2), antes e depois, na Alta com a Maquete: Holanda de dia, na hora dourada e à noite; Oriente, Brasil, Egito e Inverno de dia; uma partida de Relevo. Falta a RTX 3060. Prancha: `pontos-do-roger.jpg`.

**Sobras:** o canto de três rios continua com a ilhota no Relevo, na Terra e em todo modo com a Paisagem viva desligada (feito na Leva 30). No passeio, a moita de frutas do Egito e do Brasil fica com a folha do mapa, maior que a das outras moitas. Entre dois platôs do Clássico a queda d'água continua sendo uma linha, de propósito.

# Leva 30: encontro de três rios em todos os modos e borda da lavoura na encosta (27/12/2026)

- **Encontro de três rios.** A Leva 29 dizia que a ilhota de margem tinha sumido no Clássico. Não era verdade para quem joga com a Paisagem viva desligada, que é o padrão fora do Zen e da Terra: o canto alagado viajava junto com as bocas que ela alarga. Agora vale em todo modo. No Relevo e na Terra, só com as Encostas ligadas (o padrão) e entre peças da mesma altura. Onde a água desce de uma para a outra, o canto fica: as lajes da corredeira se apoiam nele, e sem ele acabavam soltas na água. Sem a Paisagem viva as bocas de uma peça assentada continuam como na hora em que ela pousou; só o canto acompanha a terceira peça (`TileContext.widthsNow`). As ilhotas do meio dos lagos são de propósito e ficam. `?rio=base` volta.
- **Borda da lavoura na encosta (Relevo e Terra).** A regra que impede a lavoura de entrar na peça vizinha cortava a cor numa reta, contra o prado, a mata ou outra cultura. A cor agora passa de uma para a outra, pela média do mapa do chão, igual nos dois lados, e as fileiras somem no fim da passagem. Vale só na borda: no meio do talhão a média apagaria as faixas da lavanda e das tulipas. Entre dois talhões ela só abre onde a cultura muda. Estrada, vila e pé molhado ficam de fora. A leitura sobe um pouco a ladeira (`CROP_UPHILL`), para não trazer a cor da água. As manchas alaranjadas no pé dessas encostas saíram junto. `?arte=base` volta.

Testes: `tests/agua-continua.ts` cobra o canto com e sem a Paisagem viva, no Clássico e no Relevo, com alturas iguais e diferentes; casos novos `canto-alagado-sem-viva` e `canto-alagado-sem-viva-rapido` no teste de cena.

Custo: nenhum triângulo ou draw call novo; no material do Relevo e da Terra, oito leituras de textura a mais por pixel do chão. Falta medir na RTX 3060.

Conferido por software (WebGL2), antes e depois: os nove temas no Relevo de dia, Holanda e Provença à noite com a Maquete, Alpes e Brasil na Terra. Prancha: `rios-e-lavoura.jpg`.

**Sobras:** no Relevo e na Terra a ilhota continua onde há corredeira; levar as lajes até o canto pede mexer na corredeira (`tileBuilder.ts`). Na Capadócia ainda se vê uma linha fraca no pé da encosta, junto da margem; as plantas continuam parando na borda da peça, só o chão passa.

# Leva 31: sobras do Relevo e pontos fracos de perto (27/12/2026)

Os nove temas foram olhados de novo de perto (Alta com Maquete, semente 31, 55 peças), de dia e à noite. Prancha: `corredeira-moitas-pes.jpg`.

- **Corredeira** (`tileBuilder.ts`, `fx.ts`): onde o rio desce de nível no Relevo e na Terra, a laje reta com uma faixa branca atrás lia como barragem de concreto. Agora são pedras soltas em arco, com vãos, e línguas de espuma rio abaixo, já sobre a água da vizinha. O 2 somado à semente em `fdat` diz ao material que é corredeira; a cachoeira segue com o desenho dela.
- **Café e papiro** (`kits/moitas.ts`): de perto o cafeeiro era uma bola de 20 faces e o penacho do papiro, um disco. O cafeeiro virou uma massa com folhas saindo dela, folha por folha; o papiro, um penacho de sete raios. A versão leve de longe mudou só de cor e largura, para a troca não aparecer (`tests/crop-far.ts`).
- **Pé das árvores** (`tileBuilder.ts`): cada árvore levava um polígono escuro de 5 lados com borda dura, visível em toda árvore solta. Agora ele esmaece até a cor e o terreno do chão que está ali, em todos os modos (a Terra já fazia algo parecido).
- **Tulipa contra o sol** (`PETAL_THROUGH`, `materials.ts`): depois da leva 25, a face da pétala à sombra ficava escura, e a tulipa branca lia como pedra cinza sobre o tapete claro. A luz que atravessa a pétala devolve a cor, sem o brilho que o Roger recusou. `?tom=base` volta.

Conferido e deixado como está: as "riscas" nos penhascos dos Alpes na Terra são sombras de troncos na encosta; o pé da encosta da Capadócia não apareceu com defeito nas sementes 5 e 9 do Relevo.

**Custo** (`buffers-de-vertice`, 61 peças): 424 mil triângulos, 98% do teto (perto de 420 mil depois dos jardins do #384); o a mais desta leva vem das folhas do café, do papiro e do pé das árvores; draw calls, programas e montagens de material iguais. Pacote: 3.359 KB e 1.154 comprimido (tetos em 3370 e 1156).

**Testes:** `tests/pe-de-arvore.ts` (a beira do pé de árvore contra a malha do topo interpolada; a corredeira sem laje, com pedras e espuma marcada). `tests/chao-lavoura.ts` usava `T.River`, que não existe: a peça com rio não era testada. Com o rio de verdade o sorteio muda, e a folga na encosta passou de 1 para 1,25 centésimo (a `main` falha nos mesmos 3 pontos quando o rio entra no teste). O mesmo nome inexistente saiu de `tests/epoca.ts`. `tests/foundations.ts` mede o decalque sem o morro, que sobe depois e o cobre: um pé de árvore debaixo do sopé contava como decalque em pé.

**Sobras:** a ilhota no canto de três rios continua onde há corredeira; as plantas param na borda da peça.

# Leva 32: quatro pontos do Roger jogando (28/12/2026)

Pedidos dele: "tulipas maiores que pessoas"; "árvore com objeto circular não identificado"; "troca de estação deve ser gradual"; "pessoas caminhando sobre as águas". Prancha: `pontos-28-12.jpg`.

- **Tulipas** (`kits/holanda.ts`): a planta tinha 0,076 de altura, e o aldeão, 0,068. Agora tem 0,040, abaixo da cintura, com sete flores menores no lugar das de antes. A versão de longe tem os mesmos 18 triângulos em três copos largos, para o campo continuar cheio na vista de jogo. No passeio ela já nasce no tamanho certo e saiu de `NEAR_PLANT`.
- **O disco na árvore** (`kits/ancias.ts`): era o banco em volta da tília da vila, um segredo da mata da Holanda. Era um anel maciço, atravessado pelas raízes. Agora é um banco de tábuas sobre pés, com um lado aberto, e as raízes ficam por dentro.
- **Estação gradual** (`seasonDrift`, `core/seasons.ts`): a paisagem passa de uma estação para a outra ao longo de dez jogadas, e fica dez na estação cheia. A regra não mudou: o bônus vira na mesma jogada, no meio da passagem, e os saves são os mesmos. Desfazer também caminha para trás aos poucos; no Relevo e na Terra, onde ele refaz o mapa inteiro, volta de uma vez o décimo daquela jogada. Parada no meio do caminho, a neve em véu lavava o mapa inteiro; agora ela pega em manchas que crescem e se juntam (`seasonSnow`, `materials.ts`). As tulipas se recolhem uma a uma, também ao longo da passagem. `?fusao=0` volta à troca de uma vez.
- **Fila de lanternas** (`ronda.ts`): era o segredo da noite da Holanda, do Oriente, da Provença, da Capadócia e da Nova Inglaterra. Ela saía em linha reta do ponto que a câmera olhava, sem ver água, casa nem morro. Agora procura um caminho a pé por terra firme, na mesma grade dos aldeões, e anda na altura do chão. Sem caminho, ninguém sai; se uma jogada ou a virada de era fecha o caminho com ela na rua, ela se apaga. O Inverno não tem esse segredo.

**Testes:** `tests/ronda.ts` (450 pedidos em cinco temas, 55 deles no meio da água: todo ponto do caminho em terra) e casos novos em `tests/ritmo.ts`.

Conferido por software (WebGL2): tulipas de perto, de médio e de longe; a passagem na Holanda de dia, à noite e de perto no Ultra com a Maquete, nos Alpes, no Brasil e na Capadócia; a fila em quatro temas. Falta a RTX 3060.

**Sobras:** a luz das lanternas da fila é fraca na Provença; o trigo (0,106) também é mais alto que as pessoas.

# Leva 33: trigo, lavanda, fogo e o que mais lia como papel (29/12/2026)

Pedidos do Roger: "Trigo, o fogo e a lavanda. A lavanda está mal definida, parece um bloco verde único, não tem detalhe e delicadeza. O fogo do farol é apenas uma bola laranja" e "Identificar outros pontos visuais como esse. Coloque um agente Sonnet para criticar a vegetação e outro para criticar os detalhes visuais das construções". Os dois críticos olharam 117 imagens de perto dos nove temas; cada achado foi conferido nas imagens antes de mexer. Prancha: `leva-33.jpg`.

**O que ele apontou**

- **Lavanda** (`lavenderRowGeometry`, `kits/provenca.ts`): eram três seixos facetados por touceira. Agora são folhas finas cinza-sálvia e 21 espigas soltas, cada uma no seu rumo. As faixas de lavanda e de tulipa também deixavam sem planta um V no miolo da peça, perto de um terço do chão já pintado; agora vão até onde a cor chega.
- **Trigo, cevada e espelta** (`earGeometry`, `lib.ts`): eram lâminas de 0,11 a 0,14, até o dobro do aldeão (0,068), e escuras. Agora têm colmo, espiga abaulada e aristas, entre 0,057 e 0,086. Linho, arroz, milho, cana e a meda de milho baixaram junto.
- **Fogo** (`flameGeometry`, `kits/luzes.ts`; `flameMaterial`, `materials.ts`): a chama das torres eram gotas maciças de uma cor. Agora são línguas tortas que ondulam devagar, amarelas no miolo, laranja e vermelhas na beirada, de dia e de noite. A fogueira da praça usa a mesma forma e só aparece à noite, como antes; tochas e braseiros de rua ganharam a versão parada, em três cores.

**O que os críticos acharam e entrou**

- Vegetação: meda de milho feita de colmos soltos (lia como boneca de vestido); vinha em taça com folhas; palmeiras com folíolos separados; roseta do Brasil rente ao chão (era uma palmeirinha); capim da Nova Inglaterra trocado de samambaia para touceira, e samambaia do Oriente com lâmina inteira; moitas até um terço menores, com folha mais miúda; meda de feno abaulada com mechas.
- Construções: pás do moinho holandês em grade, com a lona recolhida antes da ponta; seixos no telhado do chalé; pedras da casa alpina na cor da parede; uma janela de cada lado na casa alta da Provença; lenheiro com quatro esteios.
- Lanterna do vigia (e da fila de lanternas) um terço maior.

**O que mudou por tabela**

- As plantas que faltavam no miolo da faixa dão lugar a mais celeiros nas peças de lavanda e de tulipa (de 1.267 para 1.380 no teste). O celeiro de reserva, que só conferia o meio, agora não sai com uma ponta na água (`livingBuild.ts`).
- As moitas soltas da vila ficaram no tamanho antigo: menores, abriam passagem estreita e os rebanhos da Provença andavam amontoados (de 0,3% para 3,8% dos pares).
- As versões de longe dos cereais, da lavanda, da vinha e da meda foram refeitas para a troca de nível não aparecer (`tests/crop-far.ts`).

**Testes e medidas:** a suíte inteira rodou uma vez e acusou oito testes (forma de longe, tetos de triângulos da tocha e do feno, celeiro, rebanhos, palmeira); foram consertados e refeitos. Dois testes mudaram. Em `tests/epoca.ts`, a chama das torres é um lote próprio e sai da comparação. Em `tests/town.ts`, a espera antes de medir se o rebanho dorme quieto passou de 45 para 60 s: numa partida o último dos vinte bichos chegava ao lugar depois dos 45 s e ficava parado, e a chegada contava como inquietação. A fila dos Alpes foi medida em 25 partidas nas duas versões: completa em 52% da marcha antes e 66% depois. Smoke, WebGL2 por software: 61 peças, 412 mil triângulos (95% do teto); 300 peças na Alta, 1,72 milhão (96%); na Baixa, 1,04 milhão (91%). O pacote cresce 5,7 KB (2,3 comprimidos) e o teto subiu junto. Falta medir na RTX 3060.

**Sobras, para a próxima leva:** portão da cidade da Holanda achatado; casas escavadas da Capadócia lisas por trás; paradas e estações menores que as casas; pedras da ilhota do farol brancas e facetadas; árvore do cerrado em discos; álamo da Capadócia em bolinhas.


# Leva 34: portão, casas escavadas e paradas (30/12/2026)

O que os dois críticos da leva 33 apontaram nas construções e tinha ficado para depois. Prancha: `leva-34.jpg`.

- **Portão da cidade, Holanda** (`stadspoortGeometry`, `kits/portais.ts`): eram caixas empilhadas com um vão reto. Agora é uma stadspoort, com arco pleno de aduelas, duas torres oitavadas de telhado em agulha, empena de degraus dos dois lados, janelas que acendem, escudo, folhas do portão abertas e a torrinha do relógio. O lugar é o mesmo; o vão tem 0,173 entre as folhas (era 0,19) e a altura passou de 0,33 para 0,40. Custo: 160 para 1.324 triângulos, um por peça de estrada com vila, sem versão de longe.
- **Casas escavadas, Capadócia** (`onRock`, `kits/escavadas.ts`): a rocha era lisa dos lados e atrás, e quase metade das casas mostra as costas na vista de jogo. Agora tem janelas que acendem, com o arco cego em volta, a porta do depósito e os buracos de pombo. As celas da primeira era levam menos vãos e nenhuma pintura. As janelas ficam também na casa de longe, para a luz não sumir no zoom aberto.
- **Paradas da estrada e do trilho** (`STOP_SCALE`, `STOP_GATE`, `besideGate`, `tileBuilder.ts`): a cobertura ficava a 0,066 do chão, abaixo da cabeça do aldeão (0,068). Agora saem em escala 1,4, a mesma da estação especial, e andam pela beira da via até deixar livre o portal da vila, também onde o trilho tirou o portal, para a peça não mudar com a chegada do trem. Em 500 peças com parada e estrada ao lado da vila, as que entravam mais de 0,03 no pilar caíram de 52 para 0. A reserva ficou comprida como ela: a sobra encostada em casas fica como era, e essas peças têm perto de 4% menos casas (8% na Holanda e na Provença, de lotes estreitos). São números de uma amostra sorteada; nas peças que o jogo gera, perto de 5% do mapa, a Holanda perde quase 10%. No portal da Capadócia, mais largo, 10 de 598 paradas ainda encostam no pilar (eram 148 de 600).
- **Chama das torres na virada de era** (`flameMaterial`): acompanha o esticão da faixa dourada, que cobria a base dela por um instante (achado da revisão da leva 33).
- **Altura de quem anda no dique** (`Town.local`, `town.ts`): a conta que desfaz o encaixe fluido errava até 0,023 com quatro passos, e quem subia o barranco mudava de altura quando a peça era refeita. O defeito é antigo (a leva 33 já falhava em `tests/town.ts` com a semente 6); a mudança das casas só o trouxe à semente do teste. Agora são oito passos ali.

**Sobras:** a divisa entre um prado em encosta e a peça vizinha muda de cor numa linha reta (Provença, semente 31, Clássico, ao lado da peça -1,2): a cor de base casa, mas o tom da encosta (`slopeTone`) e a luz da face não. Fica para a próxima leva.

# Leva 35: chá, varal, prado da seca e beira da lavoura (30/12/2026)

Pontos fracos achados ao olhar os nove temas de perto depois da leva 34, na linha do pedido do Roger de 29/12 ("identificar outros pontos visuais como esse"). Prancha: `leva-35.jpg`.

- **Chá do Oriente** (`teaRowGeometry`, `kits/arrozal.ts`): de perto a fileira era uma cápsula lisa. Agora é uma sebe de contorno irregular coberta de folhas largas deitadas, com uma camada de brotos claros por cima. No campo grande, cor e medida saem da parcela, não de cada trecho, e a fileira segue inteira. De longe a forma é a de antes. Custo: de 56 para 134 triângulos por trecho, só de perto. No Oriente com 60 peças (Alta), o quadro inteiro vai de 1,81 para 1,88 milhão com `__goto(0,0,6)` (+4%) e de 0,94 para 1,01 milhão com `__goto(0,0,14)` (+8%).
- **Varal de arroz** (`hazakakeGeometry`): era uma cortina marrom, lida como tábua. Agora são sete feixes de palha separados na vara.
- **Prado do Brasil** (`seasonLook.ground`, `brasil.ts`): amarelo de gema na seca e verde ácido nas chuvas. As quatro estações foram para tons de capim e de palha.
- **Beira da lavoura** (`worn`, `materials.ts`; `cover` em RG8, `groundMap.ts`): a pintura das fileiras ia cheia até a divisa e desenhava a reta do hexágono, da lavanda contra o prado. O mapa do chão passa a guardar o peso da plantação no segundo canal da cobertura, e a pintura acaba gasta onde o chão em volta não é lavoura. Entre dois campos e na costa do mar nada muda; na margem do rio ela também se gasta, e no canteiro solto, de uma ou duas bordas, a pintura some quase toda e ficam as flores sobre a terra. Sem textura nova; cerca de 1 MB a mais na memória e 1,3 na placa.
- **Encosta** (`slopeTone`): aquece menos, e a divisa entre um prado em encosta e o vizinho aparece menos (sobra da leva 34).

Achados da quarta auditoria (30/12), na mesma leva. De perto a pedra do Egito vai de 520 a 746 triângulos e as igrejas ganham uns 130 (Holanda) e 256 (Nova Inglaterra); as outras trocas quase não somam:

- **Pedras do Egito** (`mesaGeometry`, `kits/egito.ts`): anéis que saíam e recuavam liam como lajes empilhadas. Cada bloco é agora uma pele contínua, com contrafortes, ravina, ombros e topo gasto, no material de normais suaves (`reliefSoft`); o estrato é só cor.
- **Olmo da Nova Inglaterra**: escala de 2,1 para 1,6 e folha mais miúda. Cobria três casas e mostrava triângulos na copa.
- **Casas vazias dos Alpes** (`makeVoidMaterial`): a cor do lugar chega até o pé da ilha, sem o halo branco nas casas que encostam nela. A grade de hexágonos foi conferida e já cumpre a decisão do Roger (só na casa ao lado).
- **Fundos das igrejas** da Holanda (`kerk`) e da Nova Inglaterra (`meetinghouse`): a parede de trás era cega. Ganhou uma janela alta entre contrafortes (Holanda) e duas com venezianas (Nova Inglaterra), só na versão de perto, pelo caminho do ateliê (`scripts/blender/marcos.py`, conferido contra o Blender com `node scripts/marcos.mjs confere`).
- **Base das casas em encosta** (`tileBuilder.ts`): levava um terço da cor da parede, e a casa de tijolo parecia pousada num caixote marrom. Leva um décimo, e o pé escurece na terra.
- **Varal de roupa** (`kits/vila.ts`): panos curvos de duas faces, um deles em forma de camisa, no lugar das placas.
- **Estradas**: a do Egito ganha `roadLook` (sulcos e beira, junto com as pegadas); a da Nova Inglaterra, leito mais claro e sulco mais escuro.

**Lições:** folha estreita em pé lê como espinho de cacto; folha larga deitada lê como sebe. A cor da peça vizinha não serve para saber se há lavoura do outro lado: duas peças de lavanda diferem o bastante para abrir uma faixa entre elas.

**Sobras:** as empenas de fundo dos marcos dos outros sete temas não foram revistas (feito na leva 36); um trecho curto da reta ainda aparece onde a vizinha tem lavoura só no canto; na falésia do Brasil o claro muda numa reta entre duas faces.

# Leva 36: fundos e lados dos marcos (30/12/2026)

Sobra da leva 35, com o sinal do coordenador. Os 17 marcos foram fotografados de trás e pelos dois lados. Dez já estavam resolvidos (`kerk`, `stellingmolen`, `meetinghouse`, `bizantina`, `bulbo`, `campanile`, `gojunoto`, `jinja`, `pigeonnier`, `schoolhouse`); sete tinham parede lisa. Prancha: `leva-36.jpg`.

- **Igreja de madeira do Inverno** (`stave`): abside do coro com telhado próprio sob o beiral, entre duas janelas.
- **Capela da Provença** (`romanica`): três frestas na abside e um óculo na empena.
- **Igreja escavada da Capadócia** (`kilise`): três celas e um pombal, com os furos dos ninhos num painel mais claro.
- **Templo do Egito** (`pilone`): pilastras e faixa nos lados do pátio, e frestas nas torres. **Capela** (`capela`): estela de topo redondo na parede do fundo, contrafortes e barra no muro.
- **Matriz e ermida do Brasil** (`nave`): cunhais, cimalha e óculo na empena do fundo, na cor da portada; duas janelas na base da torre da ermida.

Só a versão de perto muda, pelo caminho do ateliê (`scripts/blender/marcos.py` e `paisagens.py`, iguais ao porte por `node scripts/marcos.mjs confere`). Altura, raio e silhueta de longe iguais. Custo por marco, de perto: +124 a +352 triângulos (`matriz` 5.846 para 5.970; `kilise` 2.324 para 2.676), num objeto que aparece poucas vezes por partida, e +1,3 KB no pacote (3.388,7 de 3.400). Nenhuma draw call nova.

**Sobras:** a fila de lanternas da Provença, conferida na semente 5, passa por dentro da mata e quase não se vê; o defeito é o caminho, não só a luz.

# Leva 37: fila de lanternas e praça da vila (30/12/2026)

As duas sobras que faltavam (levas 32 e 35), com o sinal do coordenador, e o que apareceu nas mesmas capturas. Prancha: `leva-37.jpg`.

- **Fila de lanternas** (`ronda.ts`): a busca só olhava se o chão era firme, então na Provença a fila passava por dentro da mata. Agora ela escolhe o trecho mais à vista: fora da mata e sem copa entre a fila e a câmera, com as pontas aparadas onde a mata começa. Em 450 pedidos (nos cinco temas que têm a fila), os pontos na mata caíram de 23% para 1% e as filas escondidas, de 19 para 0. Cada lanterna ganha uma poça de luz no chão, inclinada com a encosta. A busca tenta uma saída por quadro, no lugar de dez num quadro só.
- **Praça do Centro** (`tileBuilder.ts`): a terra batida tinha o peso comum da vila, e o desenho de quintais e canteiros do chão passava por cima dela; a rua que chegava à praça parecia cortada em reta, porque do outro lado havia grama. A praça ganhou o peso das ruas (0,99), a beira deixou de ser um círculo de compasso e a rua entra nela, tomando a cor dela aos poucos. No Inverno ela é mais clara que a rua pisada: na mesma cor, o largo inteiro lia como poça.
- **Chão junto das casas** (`materials.ts`): a mancha de terra e palha tinha beira dura e, sobre a grama dos Alpes, lia de perto como camuflagem. Agora se mistura aos poucos. A folha caída da Nova Inglaterra fica como estava.
- **Borda da lavoura**: um ajuste por planta foi testado e desfeito. Nas vistas de jogo não mudava nada visível, porque a leva 35 já tinha resolvido, e custava uma leitura de textura por vértice.

Custo: até 36 triângulos a mais na peça do Centro, nenhuma draw call nova, uma busca espalhada em mais quadros. Pacote em 3.392,9 KB (teto 3.400).

**Sobras:** visto do alto, o desenho dos quintais ainda muda de tom na divisa entre algumas peças de vila.

# Leva 38: o que a medida na RTX 3060 apontou (31/12/2026)

A medida de 30/12 na RTX 3060 do Roger (4K, WebGPU, Chrome 159, driver 621.01, 300 peças) mostrou o Oriente mais pesado com a sebe de chá da leva 35 (de 15,38 para 17,15 ms na Alta e de 26,01 para 29,75 ms no Ultra, com a Maquete, a 6,5 de distância) e a Provença e a Capadócia mais pesadas com as levas 33 e 34. As duas causas são de lavoura:

- **Chá no mapa inteiro.** A sebe tem chave própria (`row:tea`) e não entrava na lista das plantas recortadas pelo quadro (`viewLots.ts`): os 134 triângulos de cada trecho iam à placa em todas as peças, mesmo fora da tela. Agora entra. A cor da pincelada, que o material sorteia pela vaga, vai com a planta, para não trocar com a câmera andando.
- **Trigo e lavanda.** Contando lote por lote as versões `34dee877` e a atual, quase todo o aumento vem dos cereais (15 para 63 triângulos por pé) e da lavanda (60 para 187). A mais de 13 de distância eles passam para uma forma do meio (28 e 83), com as mesmas espigas, a mesma cobertura e a mesma cor. De perto fica a forma cheia.

Triângulos do quadro, 300 peças, Alta, Maquete, semente 42, detalhe até longe (`nativa=1`), por software:

| Tema | Distância | Antes | Depois |
|---|---|---|---|
| Oriente | 18 | 4,31 mi | 3,02 mi (−30%) |
| Oriente | 6,5 | 4,37 mi | 2,71 mi (−38%) |
| Provença | 18 | 2,83 mi | 2,33 mi (−18%) |
| Capadócia | 18 | 2,30 mi | 2,08 mi (−10%) |

Na Provença e na Capadócia, a 6,5 nada muda: ali a placa tinha medido +1,2 e +1,3 ms na Alta, e de perto a forma cheia aparece. Conferido em 4K, a 13,6 (logo depois da troca), lado a lado com a versão publicada, em recortes a 100% (`leva-38.jpg`, publicada à esquerda): sem diferença visível. O tempo na placa ainda precisa ser medido.

**Tentado e desfeito:** as plantas do fundo do quadro na forma de longe, em todos os temas, poupavam mais uns 20% a 30%, mas em 4K a sebe do chá afinava e o capim engrossava.

# Leva 39: trigal, abadia e árvores antigas (31/12/2026)

Três pedidos do Roger, com imagem, na Provença: "pinheiro bastante pobre em detalhes, destoa da vegetação atual"; "Trigo? penso que deveria ser mais denso. Plantações de trigo são bem densas"; "construção pobre e resquicio de lavanda antiga". Ele também disse que as pessoas andando e a lavanda "ficaram excelentes": nada nelas mudou. Prancha: `leva-39.jpg` (publicado à esquerda).

- **Trigal** (`tileBuilder.ts`, `CropLayout.dense`; trigo, cevada e espelta: Provença, Capadócia, Egito, Alpes, Nova Inglaterra e Inverno). As clareiras não eram falta de plantas: o contorno arredondado das células abria um buraco onde três se encontram, a beira descartava mais da metade dos pés e o talhão parava longe da divisa. Agora a seara usa o contorno de cantos vivos e segue até perto da divisa, cada pé ganhou folhas de baixo que fecham o vão, e o chão sob ela escureceu. O amarelo também estourava na luz: a espiga baixou de 2,9 para 2,5 de claro. Quintais, poços, galpões, praça e margens abrem a roda deles no trigo. As casas e as árvores ficam onde estavam: o laço antigo segue gastando os sorteios da peça e as plantas saem de um gerador à parte.
- **Abadia de Sénanque** (`kits/abadia.ts`): paredes de cantaria, telhado de lajes, contrafortes, claustro com arcos, campanário e empena com janelas. A lavanda ao lado era um rolo embutido no kit; agora é a da lavoura, plantada pela peça (`bed`, em `core/eggs.ts`).
- **Cipreste do aprisco**: era um cone de seis lados dentro do desenho do prédio, por isso ficou de fora quando a mata foi refeita. `plantada` (`kits/arvore.ts`) põe a árvore da mata dentro de uma construção; de perto ela ganha as folhas miúdas.

**Varredura dos nove temas** (plantas antigas dentro de construções): aprisco e abadia (Provença), parada do correio (Provença), viaduto e túnel (Alpes), casa do açúcar (Nova Inglaterra), paradas de época (plátano) e portais (hera). Todas trocadas. Os segredos com construção, as paradas de fim de linha e os celeiros também passaram a receber, de perto, o acabamento das casas (telha, pedra, tábua).

**Custo**, triângulos do quadro em 4K, 300 peças, semente 42, Alta, Maquete, por software (não é tempo de placa):

| Tema | A 18, antes | A 18, depois | A 6,5, antes | A 6,5, depois |
|---|---|---|---|---|
| Provença | 2,64 mi | 2,73 mi (+4%) | 3,79 mi | 4,09 mi (+8%) |
| Capadócia | 3,21 mi | 3,31 mi (+3%) | 3,26 mi | 3,54 mi (+9%) |
| Egito | 2,10 mi | 2,24 mi (+7%) | 2,96 mi | 3,23 mi (+9%) |
| Alpes | 2,53 mi | 2,75 mi (+9%) | 3,49 mi | 4,00 mi (+15%) |

Só os Alpes de perto passam dos 10% (o campo de espelta domina o quadro); é o preço do campo cheio que o Roger pediu, já com a forma do meio mais leve (de 28 para 25) e as linhas 20% mais abertas. Smoke: 61 peças em 391 mil triângulos (teto 432 mil), 300 na Alta em 1,63 milhão (teto 1,69), nenhum programa de shader novo. O pacote cresce uns 7 KB (2,6 comprimido); com o cachorro do #427 vai a 3.418,7 (1.184,7) e o teto, a 3.425 (1.187).

CPU: montar uma peça dos Alpes com cinco bordas de lavoura foi de cerca de 2 para 8 ms (Node, por software); a primeira versão da seara levava de 11 a 12, porque o último talhão conferia a peça inteira ponto a ponto.

Efeito colateral, só de aparência: o celeiro da Paisagem viva procura onde há planta por perto, e com o campo cheio alguns mudaram de lugar (42 em 990 peças) ou apareceram onde não cabiam (56).

`tests/seara.ts` mede o maior vão do campo, as construções livres do trigo e o canteiro da abadia. `tests/chao-lavoura.ts` teve a folga na encosta de 1,25 para 1,45 centésimo: medindo todas as plantas, e não 15% delas, a tulipa da Holanda já chegava a 1,39 na versão publicada.

**Sobras da varredura**, lisas e não refeitas: mirante, relíquia e tesouro (`site:lookout`, `site:relic`, `site:treasure`), chaminés da Capadócia, e plantas miúdas do vaso do poço e das ruínas. Alguns feixes e cestos dos detalhes vivos ficam encostados no trigo.

# Leva 40: o que a varredura achou liso (31/12/2026)

As sobras da leva 39, que vêm do pedido do Roger de 29/12 ("Identificar outros pontos visuais como esse"). Prancha: `leva-40.jpg` (publicado à esquerda).

- **Chaminés e mosteiro da Capadócia** (`kits/capadocia.ts`). Saíam cinza ao lado de casas de tufo claro por causa do material: o `relief` não tem a luz de volta das paredes (`facade`) que as casas têm, e o lado da sombra perdia a cor. Passaram ao material dos esculpidos. A forma também mudou: flanco côncavo, sulcos da chuva, chapéu de basalto torto e as camadas de tufo (rosa, creme, cinza vulcânica) pintadas por fiada (`strata`). O mosteiro ganhou celas escavadas nos fundos, que eram lisos. O talude do pé tem contorno em lóbulos e entra no chão, em vez de acabar em disco. As chaminezinhas do prado (`ground:chamine`) seguem o mesmo desenho, com o tufo mais claro.
- **Mirante** (`site:lookout`, `kits/epoca/sitios.ts`): era uma mesa de quatro pernas com um cone em cima. Agora tem sapatas de pedra, travas em X em três andares, escada de mão, piso de tábuas, guarda-corpo, telhado com a barriga do beiral e lanterna. Subiu de 0,34 para 0,40, porque sumia entre as casas dos Alpes.
- **Relicário** (`site:relic`): a arca dourada em forma de casa, com pedras engastadas, sobre um pedestal torneado, dois degraus gastos e quatro lamparinas.
- **Baú** (`site:treasure`) dos seis temas que não têm tesouro próprio: o cofre de cintas de ferro da Capadócia (`cofre`, agora partilhado), com a terra revolvida, a pá, o saco de moedas e a taça.
- **Em volta do sítio**: o achado na mata ficava escondido sob as copas; agora há uma clareira de 0,3 em volta (`SITE_GLADE`). A terra batida tem contorno gasto e chega à cor do chão de baixo, em vez de um disco claro que lia como prato.
- **Em terra firme**: na peça com muita água, o sítio ia para o último setor da lista, e o baú ficava boiando na lagoa (20 de 52 peças da amostra; agora 1, com cinco bordas de água, onde não sobra terra do tamanho dele). Vale a parte mais seca da peça e, entre as secas, a que fica fora da mata, onde as copas o escondiam.
- As colunas gregas de reserva saíram do código: a ruína é sempre a do lugar.

`tests/sitios.ts` confere, nos nove temas, tamanho, pé, teto de triângulos e material dos quatro sítios, e, na Capadócia, a silhueta de longe contra a de perto e as camadas sem corte na diagonal.

**Custo.** Capadócia, 300 peças, Alta, Maquete, semente 42, 960×600: 3,216 para 3,231 milhões de triângulos a 18 (+0,5%) e 2,091 para 2,119 a 6,5 (+1,4%); draw calls iguais (228 e 158). Triângulos por kit, antes e depois: chaminés 1.026 para 1.642 de perto e 498 para 630 de longe; mosteiro 2.290 para 2.803 de perto; mirante 1.496, relicário 1.980 e baú por volta de 1.100, cada um no máximo uma ou duas vezes por partida. Nenhum material ou programa de shader novo. O pacote cresce 6,0 KB (2,6 comprimido).

# Leva 41: o cafezal do Brasil (31/12/2026)

Pedido do Roger de 31/12: "cafezal pode melhorar", sem imagem. Lido como o visual da lavoura de café, com a lavanda nova, que ele achou excelente, como régua. Prancha: `leva-41.jpg` (publicado à esquerda).

O que estava pobre: cada pé era a mesma bola facetada; os pés soltos, com o passo quase igual à distância entre fileiras, não deixavam ler as ruas; o chão tomava metade do verde da cultura e saía oliva; cerejas e flores eram triângulos avulsos.

- **O pé** (`kits/moitas.ts`): uma saia de folhas em volta de uma massa escura, com brotos claros no alto, em três formas (302, 128 e 50 triângulos na florada). As cerejas descem os ramos em fio, vermelhas com algumas amarelas; na florada, cachos brancos do alto à saia. O material passou ao de normais suaves, o da sebe do chá: a copa recebe a luz como um volume, em vez de piscar faceta por faceta. Em troca, o cafeeiro não balança mais com o vento.
- **As ruas** (`CropLayout.lanes`, `tileBuilder.ts`): a malha das fileiras é a da peça, não a de cada talhão, e cai entre as leiras que o chão já pintava (`fieldRows`). Os pés quase se encostam na fileira e a rua fica livre. São cerca de metade dos pés, maiores. Os sorteios da peça são gastos como antes: casas, árvores e bichos ficam no mesmo lugar (conferido em 100 peças com café, em cinco arranjos).
- **O chão** é a terra roxa do tema, sem o verde da cultura.
- **De longe a fileira fica inteira**: o café saiu da metade fina das plantas (`~`), que some no zoom aberto e abriria um buraco a cada pé.
- **Achado no caminho** (`viewLots.ts`): com mais de três quartos do lote na tela, a forma do meio era ignorada e o campo ia à placa com a planta cheia. Vale também para o trigo, a tulipa e a lavanda, que ficam mais leves quando o campo todo está à vista.

**Custo.** Brasil, 300 peças, Alta, Maquete, semente 42, 960×600, por software: 2,358 para 2,393 milhões de triângulos a 18 (+1,5%) e 3,463 para 3,496 a 6,5 (+1,0%); draw calls 180 para 178 e 302 para 300. No zoom aberto, onde o pé de longe não se esconde mais pela metade, o revisor mediu +6,1% a 24 e +5,7% a 33. Na Paisagem viva o cafezal só cresce em altura: a cópia que as outras culturas ganham ficaria escondida dentro da copa. No mapa de 50 peças com os maiores cafezais, a 7, caiu de 631 para 600 mil e de 1.392 para 1.263 mil (antes da última mudança na forma do meio, de 10 triângulos por pé). Em 4K a menos de 9 de distância entra o pé cheio, 180 triângulos a mais que o do meio: essa vista não foi medida. O pacote cresce 2,1 KB (0,8 comprimido).

`tests/seara.ts` acha o rumo das fileiras pelas próprias plantas e confere o alinhamento e as falhas; `tests/view-lots.ts`, a forma do meio com o campo inteiro à vista. Conferido também de noite, contra o sol, no Relevo, na Terra contínua e na Baixa.

**Sobra vista na prancha**, já na versão publicada: uma lasca clara de chão em pé ao lado da ferrovia do Brasil (semente 5).
