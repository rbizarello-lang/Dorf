# Casas de jardim

Pedido do Roger (26/12/2026): "Inserir jardins em algumas casas especiais, com agua, plantas especificas", com a foto de um jardim chinês
(lago com carpas, ponte de granito em arco, corredor coberto em zigue-zague, rocha em pé, bonsais), e "pesquisar referências visuais da
série Shogum".

## O que entrou

Uma casa de jardim por paisagem, no meio de algumas peças de vila, no lugar do marco que a peça teria.

| Tema | Casa | Água | Plantas |
|---|---|---|---|
| Oriente | casa `shoin` de madeira e papel, corredor coberto e pavilhão | lago com carpas, cascata, ponte de pedra | pinheiros podados, bordo, bambu, azaleias, íris, nenúfar |
| Holanda | casa de campo de tijolo e ardósia, casa de chá | espelho d'água com repuxo e cisne | tulipas em parterre de buxo, teixos, laranjeiras em caixa |
| Egito | casa de adobe caiado com pórtico e captador de vento | tanque em T com tilápias e patos | lótus, papiro, tamareira, árvores de sombra, parreira |
| Brasil | solar assobradado de telha canal | tanque de pedra-sabão com chafariz de carranca | jabuticabeira, bananeira, helicônia, buganvília |
| Inverno | casa longa de turfa e tábua | poça quente cercada de pedra | angélica, zimbro |
| Alpes | chalé de balcão florido | cocho de tronco e tanque no cruzamento | gerânio, dália e repolho em canteiro de buxo |
| Provença | bastide rosada | tanque comprido com carranca | lavanda, oliveira em vaso, glicínia, cipreste |
| Nova Inglaterra | casa georgiana de tábua branca | lago com ponte, píer e barco | taboa, nenúfar, hortênsia, áster, abóbora |
| Capadócia | casa de tufo com loggia | fonte de quatro lóbulos e canais em cruz | rosa, lírio, romãzeira, cipreste, parreira |

## Referências

- **Xógum (2024)**, só como inspiração, sem imagem da série no jogo: paleta contida de tons de terra, dourado e madeira
  ([PetaPixel](https://petapixel.com/2024/09/17/inside-shoguns-emmy-award-winning-cinematography/),
  [ASC](https://theasc.com/articles/shōgun-a-stranger-in-a-strange-land)); portas de papel abertas para o jardim e braseiros à noite (ASC);
  jardim do palácio montado em estúdio, com o sol em manchas ([VFX Voice](https://vfxvoice.com/bridging-the-gap-between-accuracy-and-authenticity-for-shogun/)).
- **Ninomaru, castelo de Nijō**: lago com ilhas, pontes de laje, cascata em dois degraus
  ([Bowdoin](https://learn.bowdoin.edu/japanese-gardens/GardensPage/nijo_castle/nijo_castle.html)).
- Os outros temas: a obra ou o lugar que serviu de modelo está no comentário do alto de cada arquivo de `src/render/kits/jardins/`
  (Het Loo e o Vecht, o jardim de Nebamun e as casas de Amarna, os chafarizes de Ouro Preto, a Snorralaug, o Bauerngarten, as bastides de Aix,
  as casas georgianas da Nova Inglaterra, Çanlı Kilise e Selime).

## Decisões

- **Só aparência.** A peça com jardim sai das bordas e da semente (`src/core/gardens.ts`): nada muda no replay, na pontuação nem no save, e a
  peça da pilha já mostra o jardim. O marco de era, os sítios e o miolo da vila ficam com o lugar deles.
- **Poucas.** Cerca de 3 em 60 peças (média de 2,8 em 60 ilhas de 61 peças): só peça com duas bordas de vila ou mais e sem rio, via nem lavoura.
- **As casas da mesma peça ficam menos e mais baixas**, para a de jardim ser a maior e o lago aparecer.
- **A água é a do jogo**, com carpas que nadam, reflexo e cáusticas. No tanque o reflexo das luzes vale 20% do dos rios: ele fica colado às
  janelas e à noite a água saía branca (`PaddyBuf.fan`, `pond`).
- **O peixe ganhou forma de peixe** (corpo em fuso, cauda em V, nadadeiras, mancha clara no dorso). É o mesmo lote dos cardumes dos rios.
- **Onde passa uma obra** (muralha do Oriente, viaduto dos Alpes) a peça volta a ser uma vila comum.
- `?jardim=base` volta à vila de antes.

## Medidas (sem placa de vídeo)

Smoke da CI, WebGL2 por software, Holanda, `main` (402861c) contra este PR:

| Cena | Triângulos | Draw calls | Memória JS |
|---|---|---|---|
| 61 peças, Alta | 383.724 → 406.276 (+5,9%) | 185 → 188 | 92 → 97 MB |
| 300 peças, Alta | 1.621.472 → 1.695.064 (+4,5%) | 188 → 191 | 131 → 131 MB |
| 300 peças, Baixa | 972.545 → 1.005.990 (+3,4%) | 99 → 101 | 116 → 116 MB |

- Cada jardim: de 7.154 a 7.498 triângulos de perto e de 2.984 a 3.439 de longe.
- Pacote: 3.202 → 3.291 KB (1.093 → 1.126 comprimido). Os tetos subiram, com o porquê em `scripts/smoke.mjs`.
- Gente e rebanhos (`tests/town.ts`): o jardim barra o caminho como um disco. Em 40 sorteios da Nova Inglaterra, 5 passaram de algum limite
  do teste com os jardins e 9 sem eles; no Brasil, 1 e 0 em 18. É o acaso de sempre do elenco, não o jardim: o teste passou a usar outro sorteio.

## Refino das plantas (27/12/2026)

Pedido do Roger: "Refinar arbustos e vegetação em geral nas casas com jardins". Imagens de perto, antes e depois, no PR.

- **Lote próprio.** As plantas do jardim saíram do kit da casa para o lote `verde:jardim` (`kits/jardins/folhagem.ts`), com o material das
  copas perenes e três níveis (perto, vista de jogo e longe), que o `CloseTrees` empresta como empresta as árvores.
- **Desenho por planta.** Podada: a massa é lisa e a casca de folhas miúdas, repartidas pela área, faz a borda (buxo, teixo, cipreste, sebe).
  Solta: arbusto em tufos (`tuft`, o mesmo dos arbustos do tabuleiro e da rua), feto com folíolos, touceira de fitas, roseta, trepadeira.
  Flores com pétalas: tulipa em taça, íris, umbela, espiga, bola de hortênsia, flor aberta de cinco pétalas.
- **Quase sem balanço.** `vol.y` = 5/3 marca a planta de jardim: o vento move 12% do que move uma árvore (`crownSway`).
- **Replantio dos nove temas**, com forração, fetos, capins e flores do lugar entre as plantas que já havia.
- **Construções da interação.** Moinho, engenho, toras, apiário, cercado e quem trabalha neles pisavam na beira do jardim (até 10 cm no
  engenho do Brasil). Na peça com jardim ficam a 0,755 do caminho até a borda, e não a 0,64; os
  moinhos de vento, que têm o rabicho para trás, a 0,715, e o da Holanda sai em 1,27 (e não 1,5) para não passar da borda
  (`tests/jardins.ts` cobra os dois lados).

| Medida (WebGL2 por software, Holanda) | Com o #381 | Com o refino |
|---|---|---|
| 61 peças, Alta, triângulos | 406.276 | 420.170 (+3,4%) |
| 300 peças, Alta, triângulos | 1.695.064 | 1.728.746 (+2,0%) |
| 300 peças, Baixa, triângulos | 1.005.990 | 1.022.060 (+1,6%) |
| 300 peças, Alta, draw calls | 191 | 193 |
| Pacote | 3.291 KB | 3.312 KB |

Plantas de um jardim: de 9 a 18 mil triângulos de perto (só os lotes mais próximos da câmera), de 3 a 6,5 mil na vista de jogo e até 3,2 mil
de longe. A casa caiu de cerca de 7.300 para 3.900 a 6.200. As medidas de 300 peças são de antes do último corte de folhas.

**Memória.** A CI acusou 103 MB de memória JS com 61 peças (teto 102) e 123 MB com 300 na Baixa (teto 121): os três níveis das plantas ficam prontos desde a abertura e cada lote em uso guardava uma segunda cópia da forma. As formas do jardim passaram por `weldKit` (`lib.ts`): um buffer só e os vértices repetidos juntados por um índice, com a mesma forma, número a número (`tests/jardins.ts`). No contêiner, no mesmo smoke, antes e depois: 97 → 93, 134 → 130 (300 na Alta) e 114 → 111 MB (300 na Baixa). Nenhum teto de memória subiu.

## O que não foi conferido

- A RTX 3060 e o celular.
- De dentro do passeio na rua, o jardim é o do tabuleiro: ainda não tem o acabamento das casas da rua.
- A névoa baixa do amanhecer no Oriente, ideia tirada da série, ficou de fora.

## Densidade das vilas com jardim (27/12/2026)

Medida pedida na avaliação do Astra: 60 ilhas de 61 peças por tema (Zen, jogada automática, as mesmas sementes), montadas com e sem os jardins.

| Tema | Casas por ilha | Diferença | Altura média das casas | Marcos por ilha |
|---|---:|---:|---:|---:|
| Holanda | 121,4 → 115,2 | −5,1% | −1,8% | 8,7 → 7,5 |
| Egito | 142,3 → 136,7 | −3,9% | −2,6% | 6,8 → 5,9 |
| Oriente | 145,6 → 137,2 | −5,8% | −2,4% | 7,0 → 6,1 |
| Brasil | 145,6 → 136,6 | −6,2% | −2,3% | 6,3 → 5,7 |
| Inverno | 150,8 → 141,8 | −5,9% | −2,2% | 6,4 → 5,7 |
| Alpes | 137,4 → 130,2 | −5,3% | −2,5% | 6,8 → 5,9 |
| Provença | 121,7 → 114,0 | −6,3% | −1,5% | 6,8 → 5,9 |
| Nova Inglaterra | 147,1 → 138,8 | −5,6% | −2,3% | 8,1 → 7,0 |
| Capadócia | 150,3 → 140,8 | −6,3% | −2,0% | 6,4 → 5,7 |

As casas de jardim (2,8 por ilha) não entram na coluna das casas. O marco do miolo das vilas grandes fica quase igual (2,22 → 2,17 por ilha), porque a regra dele escolhe outra peça da vila; o que sai é o marco comum, cerca de um por ilha. A perda se concentra nas peças com jardim.

## Mais raros, na proporção e no tom da vila (28/12/2026)

Pedidos do Roger: "casa com jardim menor proprocionalmente do que as demais" e "casas com jardim aparecem com muita frequencia, destoam demais
das demais; diminuir o numero e tornar mais condizentes com o visual do todo".

- **A casa.** O solar esculpido tinha metade da escala das casas vizinhas, nos nove temas, porque casa, água e plantas dividiam o disco do
  jardim. Saiu. No lugar entrou uma casa comum do tema (`Jardim.casa`: tipo, escala e fachada), entre a comum e a dominante, com o mesmo kit, a
  mesma cor sorteada, a mesma era e o mesmo detalhe de perto das outras. A coluna "Casa" da primeira tabela é histórico.
- **O chão.** As cores do jardim vão pouco mais da metade do caminho até as do quintal da vila (`GARDEN_BLEND`), e a beira é irregular e se
  desfaz no chão da peça, no lugar do disco recortado.
- **O número.** `SHARE` foi de 0,3 para 0,1: de 2,8 para 0,9 jardim por ilha de 61 peças (60 ilhas). Uma ilha pequena pode não ter nenhum.
- **Densidade**, medida como acima: as casas por ilha caem de 0,9% (Holanda) a 1,9% (Oriente), e não mais de 4% a 6%; a altura média, de 0,3% a
  0,7%; os marcos, 0,2 a 0,5 por ilha.
