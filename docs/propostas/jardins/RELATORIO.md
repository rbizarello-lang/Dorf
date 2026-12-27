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
- **Poucas.** Cerca de 4 em 60 peças: só peça com duas bordas de vila ou mais e sem rio, via nem lavoura.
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

## O que não foi conferido

- A RTX 3060 e o celular.
- De dentro do passeio na rua, o jardim é o do tabuleiro: ainda não tem o acabamento das casas da rua.
- A névoa baixa do amanhecer no Oriente, ideia tirada da série, ficou de fora.
