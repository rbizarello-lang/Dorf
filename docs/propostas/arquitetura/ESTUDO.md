# Arquitetura dos temas: estudo e propostas

Dezembro de 2026. Pedido do Roger: aprofundar o estudo da arquitetura de cada tema e propor os ajustes para que ela corresponda às características reais. Este documento é só o estudo: nenhuma linha de código do jogo mudou. As propostas estão priorizadas no fim, com as decisões que são do Roger.

## Resumo

O jogo acerta bem os **detalhes soltos** de cada lugar (empenas holandesas, torii, casario de esquadria colorida, pórtico de dragões, casa de tábua vermelha) e erra no que é **comum a todos os temas**, porque sai de um molde só. Os sete achados que mais pesam:

1. **Holanda de enxaimel.** Da Era II em diante toda casa holandesa ganha vigas e escoras diagonais de madeira aparente. Isso é a casa alemã. A casa de canal do século XVII é de tijolo, e o enxaimel aparente já tinha sumido das cidades holandesas nessa época. É o desvio mais visível do jogo.
2. **A mesma cabana na Era I.** Parede de barro bege e telhado de palha em meio cilindro, igual na Holanda, no Brasil, no Japão e na Noruega.
3. **O mesmo castelo no Centro da vila.** A sequência cabanas, salão, paço com torre e palácio com quatro torreões de cone é medieval europeia e aparece igual no Egito, no Brasil, na Guanabara e em Chamonix. Só o remate do topo muda.
4. **Marcos do tamanho de uma casa, e montados em caixas.** A stavkirke, o pagode, a igreja barroca, o moinho e o pilone são pilhas de caixas e pirâmides, mais baixos que um sobrado da Era III. A stavkirke e o pagode têm a mesma forma. É o "estilo Lego" que o Roger já recusou nos segredos.
5. **Casa solta e alta lê como torre.** O corpo `tall` (estreito e alto) faz sentido colado nas vizinhas, como a casa de canal. Solto, e ainda crescido pela Paisagem viva, vira torre: na Holanda e, pior, no Oriente, onde a casa de mercador real é baixa e larga.
6. **Telhados que não são do lugar.** O telhado de quatro águas do jogo é uma pirâmide sem cumeeira (Oriente, Guanabara, Chamonix). Quase metade das casas do Oriente usa beiral de pagode, que é telhado de templo. No Egito a laje é uma tampa escura com mureta só em dois lados.
7. **Empréstimos entre temas.** Chamonix usa o celeiro de silos redondos do Egito e o celeiro preto da Holanda, e a hospedaria é de enxaimel. O Egito tem casa de cúpula e faixa azul-lápis em toda casa, sem fonte que as sustente. O Brasil tem telha verde-azulada e balcão de ferro no século XVIII.

O que proponho, em quatro ondas (detalhe na seção "Plano em ondas"):

- **Onda A, correções de dado:** trocas de cor, de kit e de corpo que já existem no jogo. Sem custo de desempenho.
- **Onda B, acabamentos e telhados:** fachada de tijolo da Holanda, telhado de quatro águas com cumeeira, laje egípcia, chalé alpino, telhado de templo só no templo, Era I de cada tema.
- **Onda C, marcos esculpidos e em escala:** stavkirke, pagode, igreja mineira, igreja de bulbo, pilone, torre holandesa, e o Centro da vila de cada tema.
- **Onda D, implantação:** casas geminadas em fileira (Holanda, Oriente, Brasil) e a Guanabara, conforme a decisão da thread que estuda a saída dela.

Toda mudança entra atrás da chave `?arquitetura=base` (volta ao desenho de hoje), para o Roger comparar no mesmo build.

## Como o estudo foi feito

- **O que o jogo mostra:** capturas do build da `main` (`ddf3a61`), por tema, com a mesma partida (`seed=11`, 90 peças, Alta, Paisagem viva ligada, de dia), nas quatro eras da vila, mais o marco, o portal, o moinho, a ponte, a maravilha e o Centro da vila. Os marcos também foram capturados sozinhos na galeria (`?gallery=`). As pranchas estão em `pranchas/`: por tema, uma das eras (`<tema>-eras.jpg`) e uma da vila de perto, com a maravilha, o portal e a ponte (`<tema>-vila.jpg`). As capturas são por software (SwiftShader, WebGL2): servem para forma, cor e proporção, não para desempenho.
- **Como é a arquitetura real:** pesquisa por tema, partindo do que `docs/TEMAS.md` já registrava. Fato marcado com **[F]** foi lido numa fonte, listada no fim. Fato marcado com **[C]** é conhecimento geral que não consegui conferir numa página (a cota de leitura acabou no meio da pesquisa); deve ser conferido antes de virar geometria. É a mesma convenção do `docs/TEMAS.md`.
- **Limite:** não há foto de referência no repositório (o jogo não tem arquivos de arte) e não incluí imagens de terceiros. As referências são links.
- **Custo:** os números de custo são estimativas pelo tamanho dos kits; nada foi medido, porque nada foi implementado. Cada onda mede com `RUNS=300:high node scripts/stress.mjs` e fica abaixo dos 10% por tema.

## Como o jogo desenha a arquitetura hoje

Cinco peças do código decidem quase tudo o que se vê numa vila. Entendê-las explica por que os temas se parecem.

**1. A casa (`HouseKind`, `src/themes/types.ts`).** Cada tema lista de 3 a 6 tipos de casa: um corpo (`body`), um telhado (`roof`), cores de parede e de telhado, e um acabamento (`trim` e `trimStyle`). Os corpos são caixas de medida fixa: `cottage` (0,14 × 0,11 de altura), `long` (0,24 × 0,085), `cube`, `tall` (0,10 de frente por 0,20 de altura), `sobrado` (0,17 × 0,15), `terrace`, `annex`.

**2. O telhado (`RoofStyle`, `src/render/lib.ts`).** `gable` é um prisma de duas águas com o beiral para a rua. `hip` é uma **pirâmide** de quatro lados, sem cumeeira. `pagoda` são duas pirâmides empilhadas. `flat` é uma laje com mureta só na frente e atrás. `dome` é meia esfera. `thatch` é meio cilindro. As empenas holandesas (`stepgable`, `neck`, `bell`) e o `colonial` do Brasil são os únicos telhados desenhados para um tema.

**3. As eras (`housesAtEra`, `src/themes/progress.ts`).** A vila tem quatro eras, e a regra é a mesma em todo tema:
   - **Era I:** toda casa ganha parede de adobe `#e6d6b6`, fica 15% menor e sem acabamento, e casa alta vira casa baixa. Os telhados de duas e de quatro águas, as empenas holandesas e o colonial viram `thatch` (meio cilindro); laje, cúpula, pagode e turfa ficam como são.
   - **Era II:** o tema como está escrito, já com o acabamento nas casas que o declaram (`trim`).
   - **Era III:** o acabamento passa a todas as casas. O estilo padrão, quando o tema não diz outro, é o **enxaimel** (vigas e escoras diagonais). O tipo mais raro de casa "sobe": vira `tall` (enxaimel, koshi) ou `sobrado` (caiado, faixa, tabuado).
   - **Era IV:** as cores acendem e as casas ganham flâmula.
   - Guanabara e Chamonix têm `eraHouses: false`: as casas não mudam com a era.

**4. O marco da vila (`landmarkGeometry`).** Uma construção por tema, sorteada em 10% a 20% das peças de vila: moinho (Holanda), pilone (Egito), pagode (Oriente), igreja barroca (Brasil), stavkirke (Inverno), igreja (Chamonix); a Guanabara não tem. Todos são pilhas de caixas e pirâmides. A torre da igreja tem 0,46 de altura; uma casa `tall` com telhado e Paisagem viva chega a ~0,40.

**5. O Centro da vila (`centerGeometry`) e a maravilha (`wonderGeometry`).** O Centro cresce com a era: três cabanas redondas com fogueira, salão comprido com bandeiras, "paço" com torre quadrada, palácio com quatro torreões. Só o remate do palácio muda por tema (`Theme.center`: agulha, pirâmide, salão, pagode). A maravilha é uma por tema, construída em etapas.

### Sete achados que valem para vários temas

| # | Achado | Onde aparece | Onde está no código |
|---|---|---|---|
| T1 | O acabamento padrão é o enxaimel alemão | Holanda (Era II em diante), hospedaria de Chamonix (sempre) | `trimFor`, `RISE` em `progress.ts` |
| T2 | A Era I é a mesma cabana de meio cilindro | Holanda, Brasil, metade das casas do Oriente e do Inverno (o Egito mantém a laje) | `ADOBE` e `EARLY_THATCH` em `progress.ts` |
| T3 | Quatro águas é pirâmide, sem cumeeira | Oriente (50% das casas), Guanabara (46%), Chamonix (32%) | `hip` em `roofGeometry` |
| T4 | Marcos em caixas e do tamanho das casas | todos os que têm marco | `landmarkGeometry` |
| T5 | O Centro da vila é um castelo europeu | os sete temas (o Oriente é o que menos destoa) | `centerGeometry` |
| T6 | Casa `tall` solta lê como torre | Holanda, Oriente, Guanabara | corpo `tall`, `RISE`, Paisagem viva |
| T7 | Chaminé de tijolo igual em todo tema | casa longa viking do Inverno, Chamonix | `chimney: true` |

Corrigir esses sete no molde melhora todos os temas de uma vez, e é mais barato do que retocar tema a tema.

Os seis marcos de vila, sozinhos e de perto (galeria do jogo, sem a cor de instância). A stavkirke e o pagode são a mesma pilha; a igreja mineira é uma caixa com duas torres quadradas:

![Os marcos de perto](pranchas/marcos-de-perto.jpg)

---

## Holanda Dourada (Países Baixos, século XVII)

![Holanda, eras](pranchas/holanda-eras.jpg)
![Holanda, vila de perto, maravilha, portal e ponte](pranchas/holanda-vila.jpg)

### O que o jogo mostra

- **Era I:** cabanas de barro e palha em meio cilindro.
- **Era II em diante:** casas altas e estreitas com empena escalonada, de pescoço e de sino (a parte boa, do PR #169 do Astra), mas com **vigas e escoras diagonais de madeira clara em todas as fachadas**. As casas ficam soltas, cada uma uma torre.
- **Marco:** um moinho de torre octogonal, menor que as casas vizinhas. **Portal** de tijolo, da altura de uma porta. **Ponte** levadiça de contrapeso, escura.
- **Maravilha** (Paço Municipal): bloco creme de telhado de ardósia com uma lanterna pequena, mais baixo que as casas da Era III.
- **Centro da vila, Era IV:** castelo de quatro torreões de cone.

### Como era

- **Tijolo, não enxaimel.** Amsterdã foi cidade de madeira até o começo do século XVII; as fachadas de madeira são do século XVI e anteriores, e a casa de canal do século XVII tem fachada de tijolo **[F1][F2]**. O enxaimel de escoras diagonais é da Alemanha e do leste dos Países Baixos **[C]**.
- **A ordem das empenas.** Escalonada (*trapgevel*), c. 1600 a 1655; de bico (*tuitgevel*), 1620 a 1720, sobretudo em armazéns; de pescoço (*halsgevel*), 1640 a 1770; de sino (*klokgevel*), 1660 a 1790; a cornija reta vem depois **[F3]**.
- **O lote.** Frente de uns 5 m (18 pés de Amsterdã), até 26 pés nas casas ricas; casas coladas, fundas, com viga de içamento no sótão **[F4]**.
- **Detalhes [C]:** faixas claras de arenito cruzando o tijolo (*speklagen*), janela de cruzeta com veneziana na metade de baixo, degraus de pedra à porta (*stoep*).
- **O campo.** A fazenda da Holanda do Norte é a *stolp*: um telhado piramidal enorme de junco sobre casa, estábulo e celeiro (De Weere, 1560) **[F5]**. Na região do Zaan as casas são de madeira pintada, e ali nasceu o moinho de serrar (1592) **[F6]**.
- **Monumentos.** Prefeitura de Amsterdã (Van Campen, 1648 a 1665, arenito amarelado, frontão e cúpula) **[F7]**; Westerkerk (De Keyser, 1620 a 1631, torre de 87 m com a coroa imperial) **[F8]**; prefeitura de Delft (1618 a 1620, venezianas vermelhas) **[F9]**. Pontes móveis eram comuns por volta de 1600; a Magere Brug é de 1640 **[F10]**. A ponte levadiça pintada de branco é **[C]**.

### Onde diverge

| Elemento | No jogo | Real | Peso |
|---|---|---|---|
| Fachada da Era II em diante | enxaimel com escoras | tijolo liso, faixas de arenito | **alto** |
| Implantação | casas altas soltas | fileira contínua na beira do canal | **alto** |
| Era I | barro e palha em meio cilindro | madeira e junco, duas águas | médio |
| Empenas por época | todas juntas desde a Era II | escalonada, depois pescoço, depois sino | médio |
| Moinho e portal | menores que as casas | o moinho é mais alto que as casas **[C]** | médio |
| Maravilha | bloco baixo | o edifício que dominava a praça do Dam **[F7]** | médio |
| Ponte | quase preta | branca **[C]** | baixo |
| Centro da vila | castelo de torreões | prefeitura com torre ou a Waag | médio |

### Propostas

| Id | Proposta | Como | Custo | Prioridade |
|---|---|---|---|---|
| H1 | **Fachada de tijolo** no lugar do enxaimel: parede lisa, 2 ou 3 faixas claras, janelas de cruzeta, veneziana vermelha ou verde, viga de içamento | `trimStyle: 'tijolo'` novo em `lib.ts`; uma linha por casa em `holanda.ts` | menos triângulos que o enxaimel (sem diagonais) | **1** |
| H2 | **Casas de canal em fileira**, parede com parede, empena para a rua | as casas extras já saem em fileira (`rowSlots`); falta um campo de tema para colar as casas (`ROW_LANE` 0) e alinhar a profundidade | só implantação; o mesmo número de casas | **1** (Onda D) |
| H3 | **Empena pela era:** Era II escalonada, Era III entra a de pescoço, Era IV a de sino; armazém de empena de bico | `HouseKind.fromEra` (dado) lido em `housesAtEra` | nenhum | 2 |
| H4 | **Era I de madeira e junco:** casa de tábua escura, duas águas de junco com cumeeira | `Theme.early` (achado T2) | nenhum | 2 |
| H5 | **Marco em escala:** moinho 1,6× maior, esculpido; segundo marco, a torre de igreja de tijolo com coroa (De Keyser) | kit esculpido com versão leve de longe | ~2 a 4 mil triângulos por marco, 10 a 15 no mapa: +2% a +4% | 2 (Onda C) |
| H6 | **Maravilha como a prefeitura de Van Campen:** corpo largo de arenito, frontão, cúpula com cata-vento, 2× a altura das casas | `wonderGeometry` | uma por partida | 3 |
| H7 | *Stolp* no pôlder, como segunda forma de celeiro | kit novo em `kits/holanda.ts` | um lote a mais onde aparece | 3 |
| H8 | Ponte levadiça branca | cor em `holanda.ts`, depois de conferir a fonte | nenhum | 3 |

---

## Egito do Nilo (Novo Império, c. 1300 a.C.)

![Egito, eras](pranchas/egito-eras.jpg)
![Egito, vila de perto, maravilha, portal e ponte](pranchas/egito-vila.jpg)

### O que o jogo mostra

- Casas cúbicas de parede areia e creme, com **laje grossa marrom-escura ou verde-azulada** que lê como tampa; mureta só em dois lados.
- **Faixa azul-lápis sob o telhado e moldura azul em portas e janelas** (acabamento `faixa`, da rodada 3): em 6 de cada 10 casas na Era II e em todas da Era III em diante. Janelas grandes e alaranjadas.
- 12% das casas têm **cúpula**. 30% têm toldo listrado no terraço.
- **Marco:** pilone com dois obeliscos, escondido entre as palmeiras. **Maravilha:** Pilone de Karnak.
- **Centro da vila, Era IV:** castelo de ameias com uma pirâmide em cima.

### Como era

- **A casa de Deir el-Medina** (a vila dos artesãos dos túmulos reais): tijolo de barro sobre base de pedra, **exterior caiado de branco**, **porta de madeira pintada de vermelho**, com o nome do dono no batente; 4 a 5 cômodos em fila, escada para o terraço, janelas pequenas e altas, cozinha nos fundos coberta de ramos **[F11][F12][F13]**. A vila de Amarna tinha 72 casas iguais de 5 × 10 m **[F14]**.
- **A casa rica** (Amarna): cercada por muro, com salão central mais alto que os cômodos em volta, celeiros redondos no pátio **[F15]**.
- **O telhado** é terraço de barro sobre troncos de palmeira: a cor é a da parede. O captador de vento (*malqaf*) só é conhecido por pinturas **[F16]**.
- **Cúpula em casa:** não achei fonte. A abóbada de berço de tijolo existe em armazéns (os do Ramesseum) **[F17]**; o celeiro em forma de colmeia fica no pátio.
- **Azul:** não achei fonte para faixa azul em fachada de casa. A cor forte (azul egípcio, vermelho, amarelo) está em templos, colunas e interiores **[C]**.
- **Templo:** pilone de torres inclinadas com mastros de bandeira e cornija de gola, par de obeliscos na frente **[F18]**. A avenida entre Karnak e Luxor é de esfinges de cabeça de carneiro **[F19]**. Em Deir el-Medina, capelas pequenas e túmulos com pirâmide de tijolo **[F11]**.
- **Fora de época:** o pombal de barro é do período romano **[C]**. O shaduf (que o jogo já tem) é da 18ª dinastia: correto **[F20]**.

### Onde diverge

| Elemento | No jogo | Real | Peso |
|---|---|---|---|
| Parede | areia e creme | caiada de branco | **alto** |
| Faixa e molduras azuis | em 6 de cada 10 casas, depois em todas | sem fonte; cor fica no templo | **alto** |
| Porta | marrom-escura | vermelha | médio |
| Laje | tampa escura, mureta em 2 lados | terraço cor de barro, parapeito em volta | **alto** |
| Casa de cúpula | 12% das casas | sem fonte | **alto** |
| Janelas | grandes, alaranjadas | pequenas e altas | médio |
| Toldo listrado | 30% das casas | abrigo de ramos ou esteira, liso | baixo |
| Centro da vila | castelo de ameias | não existe castelo; o centro é o templo | **alto** |
| Marco | pequeno e escondido | o pilone domina a vila | médio |

### Propostas

| Id | Proposta | Como | Custo | Prioridade |
|---|---|---|---|---|
| E1 | **Casa caiada de porta vermelha**, sem azul: a faixa da Era III vira um friso ocre fino e o lintel pintado; o azul fica para o templo e o Centro | cores em `egito.ts`; `faixaTrim` aceita a faixa fina | nenhum | **1** |
| E2 | **Terraço de verdade:** laje da cor do barro, parapeito nos quatro lados, escada externa, abrigo de esteira num canto | `flat` com parapeito completo (parâmetro: a Guanabara também usa `flat`) | +8 a +12 triângulos por casa | **1** |
| E3 | **Sai a casa de cúpula**; entra a casa com celeiro de colmeia no pátio, ou o armazém de abóbada de berço | troca em `egito.ts`; telhado `vault` novo (o meio cilindro já existe) | nenhum | **1** |
| E4 | Janelas pequenas e altas, em fenda | parâmetro da janela por tema | nenhum | 2 |
| E5 | **Casa rica de Amarna** como a casa que "sobe" na Era III: muro baixo em volta, salão central mais alto | corpo novo `villa` | um tipo de casa (2 lotes) | 2 |
| E6 | **Pilone em escala**, com mastros e flâmulas, cornija de gola, obeliscos; segundo marco: capela com pirâmide de tijolo (Deir el-Medina) | kit esculpido | +2% a +3% | 2 (Onda C) |
| E7 | **Centro da vila sem castelo:** santuário de junco, capela de tijolo, templo com pátio, templo com pilone | `centerGeometry` por tema (achado T5) | um por partida | 2 (Onda C) |
| E8 | Toldo liso de esteira; captador de vento raro | cor e um kit pequeno | nenhum | 3 |

A faixa azul foi posta na rodada 3 (PR #161) para dar um acabamento próprio à Era III do Egito, e é bonita. Tirá-la é escolha entre rigor e enfeite: está nas decisões (D1).

---

## Terraços do Oriente (da China Song ao Japão de Edo)

![Oriente, eras](pranchas/oriental-eras.jpg)
![Oriente, vila de perto, maravilha, portal e ponte](pranchas/oriental-vila.jpg)

### O que o jogo mostra

- **Era I:** as mesmas cabanas de meio cilindro, com algumas pirâmides.
- **Era II em diante:** 45% das casas são **torres de 3 a 4 andares** (corpo `tall`) com telhado em pirâmide; 48% usam o telhado `pagoda` (duas pirâmides empilhadas). As faixas escuras de treliça (`koshi`) marcam os andares.
- **Marco:** pagode de três andares, mais baixo que as torres de moradia. **Maravilha:** pagode octogonal de nove andares, que na partida fica do tamanho de uma casa.
- **Portais** torii e paifang, **ponte** vermelha em arco, celeiro `kura`: bons.
- **Centro da vila, Era IV:** palácio vermelho com remate de pagode. É o Centro que menos destoa.

### Como era

- **A casa de mercador japonesa (*machiya*):** telhado de **duas águas** de telha, com o **beiral para a rua** e linha reta; um andar e meio a dois, o de cima baixo (*tsushi-nikai*) com janela de fendas no reboco (*mushiko-mado*); frente de 5,4 a 6 m e fundo comprido; treliça de madeira (*koshi*) quase sempre sem pintura **[F21][F22][F23]**.
- **A casa de lavrador (*minka*):** telhado alto de colmo, de quatro águas (*yosemune*) ou de quatro águas com empena (*irimoya*) **[F22][F24]**.
- **O beiral curvo em camadas** é de templo, pagode e castelo; não achei fonte que o ponha em casa comum.
- **O armazém (*kura*):** paredes grossas de reboco branco, base de ladrilho escuro com junta branca (*namako-kabe*) **[F25]**.
- **Pagodes:** o Pagode de Ferro de Kaifeng (1049) é octogonal, de tijolo, 13 andares; o octogonal é da tradição chinesa Song **[F26]**. O japonês é de madeira, quadrado, de três ou cinco andares **[C]**.
- **Portais:** torii vermelho ou de madeira nua **[F27]**; paifang chinês **[F28]**. A casa caiada de telha preta de Huizhou é Ming e Qing, não Song **[F29]**.
- **Estrada:** as vilas de pouso (Tsumago, Narai) com hospedaria, casa de chá e o marco de légua (*ichirizuka*, 1604) **[F30]**.

### Onde diverge

| Elemento | No jogo | Real | Peso |
|---|---|---|---|
| Casa de mercador | torre de 3 a 4 andares | baixa e larga, 1,5 a 2 andares | **alto** |
| Telhado de pagode em casa | 48% das casas | só em templo e pagode | **alto** |
| Quatro águas | pirâmide | cumeeira comprida, ou duas águas | **alto** |
| Era I | meio cilindro de palha | colmo alto de quatro águas | médio |
| Pagode da vila | 3 caixas, menor que as casas | o ponto mais alto da vila | médio |
| China e Japão juntos | paifang e pagode Song com torii e kura | épocas e países diferentes | decisão (D3) |

### Propostas

| Id | Proposta | Como | Custo | Prioridade |
|---|---|---|---|---|
| O1 | **Machiya baixa e larga:** corpo `sobrado`, duas águas com o beiral para a rua, a casa que sobe na Era III vira sobrado e não torre | troca de `body` e `roof` em `oriental.ts`; `RISE.koshi` passa a `sobrado` | nenhum (só dado) | **1** (Onda A) |
| O2 | **Telhado de templo só no templo:** as casas trocam `pagoda` por `irimoya` (quatro águas com empena pequena no alto) ou por colmo | telhado `irimoya` novo em `lib.ts` | parecido com o de hoje | **1** |
| O3 | Quatro águas com cumeeira (achado T3) | `hip` usa a geometria de cumeeira do `colonial` nos corpos compridos | nenhum | **1** |
| O4 | **Acabamento machiya:** beiral intermediário sobre o térreo (*hisashi*), janela de fendas em cima, treliça embaixo | `koshiSlats` | +10 a +16 triângulos por casa | 2 |
| O5 | **Pagode da vila esculpido:** madeira, quadrado, cinco andares de beiral largo e mastro no topo, 2× a altura das casas | kit esculpido com versão leve | +2% a +3% | 2 (Onda C) |
| O6 | Era I de colmo: minka de telhado alto | `Theme.early` | nenhum | 2 |
| O7 | *Kura* também na vila, como casa rara de reboco branco | um tipo de casa | 2 lotes | 3 |
| O8 | Vida de estrada: casa de chá e marco de légua (montículo com árvore) | `Theme.details` (enfeites de `rua`) | sem lote novo (malha de enfeites) | 3 |

---

## Brasil Dourado (Minas e Cerrado, séculos XVIII e XIX)

![Brasil, eras](pranchas/brasil-eras.jpg)
![Brasil, vila de perto, maravilha, portal e ponte](pranchas/brasil-vila.jpg)

### O que o jogo mostra

É o tema mais próximo do real. Sobrados e casas térreas de telha de barro em quatro águas com cumeeira (o telhado `colonial`, feito para o tema), cunhais e cimalhas coloridos, esquadrias fortes.

- Cerca de metade das casas tem a **parede inteira colorida** (amarelo, azul, salmão, verde): dois terços das térreas e um terço dos sobrados.
- Algumas telhas são **verde-azuladas** (`#6f8f7a`, `#6f9e8e`).
- O sobrado tem **balcão de ferro** escuro.
- **Marco:** igreja de caixa branca com duas torres quadradas de **cúpula dourada**, do tamanho de um sobrado. **Maravilha:** igreja de duas torres, pequena.
- **Era I:** as cabanas de meio cilindro. **Centro, Era IV:** castelo de torreões vermelhos.

### Como era

- **A casa mineira:** estrutura de madeira ("gaiola") com pau a pique ou adobe, **caiada de branco**; a cor fica nas **portas, janelas e cunhais** (verde, vermelho, azul); cunhal de pedra só nas casas ricas; beiral comprido com cachorros **[F31][F32][F33]**.
- **O balcão** é de madeira, com treliça (rótula e muxarabi); o ferro só toma o lugar da madeira ao longo do século XIX **[F32][F33]**.
- **Parede colorida no século XVIII:** não achei fonte. A telha é de barro, sempre vermelha.
- **Igrejas.** São Francisco de Assis de Ouro Preto (1766 a 1794): torres **cilíndricas** recuadas, frontão sinuoso **[F34]**. Bom Jesus de Matosinhos, em Congonhas: duas torres quadradas com coruchéu em forma de sino, adro em escadaria com os 12 profetas (1800 a 1805) e seis capelas dos Passos **[F35]**. As torres mineiras terminam em coruchéu de pedra ou de telha, não em cúpula dourada **[C]**.
- **Casa de Câmara e Cadeia** de Ouro Preto (1785): bloco de dois andares sobre pódio, torre do relógio no meio, chafariz na frente **[F36]**.

### Onde diverge

| Elemento | No jogo | Real | Peso |
|---|---|---|---|
| Parede colorida | cerca de metade das casas | caiada; cor só na esquadria | decisão (D2) |
| Telha verde-azulada | 1 em cada 5 ou 6 telhados | barro vermelho | médio |
| Balcão | ferro | madeira com treliça até o século XIX | médio |
| Igreja | caixa com cúpulas douradas | torres cilíndricas ou quadradas com coruchéu, frontão sinuoso | **alto** |
| Era I | meio cilindro | pau a pique com sapé em duas águas | médio |
| Centro da vila | castelo | Casa de Câmara e Cadeia | **alto** |
| Maravilha | igreja pequena | santuário no alto de uma escadaria | médio |

### Propostas

| Id | Proposta | Como | Custo | Prioridade |
|---|---|---|---|---|
| B1 | Telha só de barro: saem os dois verdes | cor em `brasil.ts` | nenhum | **1** (Onda A) |
| B2 | **Balcão de madeira com treliça** (verde ou azul); o de ferro só na Era IV | parâmetro em `caiadoTrim` | nenhum | **1** |
| B3 | **Parede caiada, cor na esquadria** (ver D2: tudo branco, ou branco com uma casa ocre ou rosa de vez em quando) | cor em `brasil.ts` | nenhum | **1**, depende da D2 |
| B4 | **Igreja mineira esculpida:** nave com frontão sinuoso, duas torres cilíndricas recuadas com coruchéu, 2× a altura do sobrado; na Era II, capela de uma torre só | kit esculpido com versão leve; a capela já estava pendente no `docs/TEMAS.md` | +2% a +4% | **1** (Onda C) |
| B5 | **Centro da vila: Casa de Câmara e Cadeia** (rancho de tropeiros, capela, casa de câmara, casa de câmara com torre do relógio e chafariz) | `centerGeometry` por tema | um por partida | 2 (Onda C) |
| B6 | **Maravilha com o adro:** escadaria em lances, os profetas nos patamares (o kit dos profetas já existe como segredo), capelas dos Passos na subida | `wonderGeometry` | um por partida | 2 |
| B7 | Era I de pau a pique e sapé, em duas águas | `Theme.early` | nenhum | 2 |
| B8 | Chafariz na praça | `Theme.details` (enfeite de `praca`) | sem lote novo | 3 |

---

## Inverno Nórdico (Escandinávia, da era viking ao século XIX)

![Inverno, eras](pranchas/inverno-eras.jpg)
![Inverno, vila de perto, maravilha, portal e ponte](pranchas/inverno-vila.jpg)

### O que o jogo mostra

Lê bem: casas de tábua vermelha e ocre com cantos e beirais brancos, casas longas de telhado de turfa, pórtico de dragões.

- O telhado de turfa é marrom-esverdeado com uma **faixa verde só na cumeeira**.
- As casas longas de turfa têm **chaminé de tijolo**.
- Uma das cores de parede é **azul-escuro** (`#2f4a5c`).
- **Marco:** a stavkirke é uma pilha escura de três caixas e três pirâmides, a mesma forma do pagode do Oriente, mais baixa que uma casa de dois andares. A **maravilha** (Grande Stavkirke) lê como pagode.
- **Centro da vila, Era IV:** castelo escuro de torreões redondos.

### Como era

O tema junta três épocas, e isso é bom: as eras da vila podem contá-las em ordem.

- **Casa longa viking** (séculos IX a XI): paredes curvas, em forma de barco, telhado de turfa ou colmo, lareira no meio do chão e **nenhuma chaminé**; a fumaça sai por uma abertura na cumeeira **[F37]**.
- **Telhado de turfa:** grama viva sobre camadas de casca de bétula, com um tronco no beiral para segurar a terra; inclinação baixa; comum até o fim do século XIX **[F38]**. É verde no telhado inteiro.
- **Vermelho de Falun:** tinta do século XVII em diante, com cantos e molduras brancos; o branco e o amarelo eram sinal de posse **[F39]**. Não achei fonte para azul-escuro.
- **Celeiro (*stabbur* e *loft*):** de troncos, sobre pilares, com galeria coberta no andar de cima **[F40]**. O jogo já usa `stabbur`.
- **Stavkirke:** Borgund (1180 a 1181), Heddal (c. 1200, a maior) **[F41][F42]**: telhados íngremes em degraus, cobertos de ripas, galeria baixa em volta, cabeças de dragão nas empenas, torre pequena no alto **[C]** nos detalhes.
- **Beira do mar [C]:** a casa de barco (*naust*) e o secador de bacalhau (*hjell*).

### Onde diverge

| Elemento | No jogo | Real | Peso |
|---|---|---|---|
| Stavkirke | pilha de caixas igual ao pagode, pequena | telhados em cascata, o maior edifício da vila | **alto** |
| Chaminé na casa longa | tijolo | abertura de fumaça na cumeeira | médio |
| Turfa | faixa verde na cumeeira | relva no telhado todo, tronco no beiral | médio |
| Parede azul-escura | uma das 5 a 7 cores | vermelho, ocre, branco, madeira | baixo |
| Épocas | misturadas desde a Era II | viking, medieval, tábua pintada | médio |
| Centro da vila | castelo de torreões | salão do chefe, depois igreja e casa paroquial | médio |

### Propostas

| Id | Proposta | Como | Custo | Prioridade |
|---|---|---|---|---|
| I1 | **Stavkirke esculpida:** três telhados íngremes em degraus, galeria, ripas, dragões nas empenas, torre com agulha; 2× a altura das casas. A maravilha (Heddal) é a versão de três torres | kit esculpido com versão leve | +2% a +3% | **1** (Onda C) |
| I2 | **Abertura de fumaça** nas casas de turfa, com a fumaça saindo dela; chaminé de pedra (não de tijolo) nas casas de tábua | `chimney: 'fumeiro' \| 'pedra'` (achado T7) | nenhum | **1** |
| I3 | **Turfa no telhado todo**, com borda de casca clara e tronco no beiral | `turf` em `roofGeometry` | +4 triângulos por casa | 2 |
| I4 | **As eras contam a história:** Era I, casas longas de turfa; Era II, casas de tronco com turfa; Era III, entram as de tábua vermelha; Era IV, as brancas e amarelas | `HouseKind.fromEra` e `Theme.early` | nenhum | 2 |
| I5 | Sai o azul-escuro; entram branco e amarelo-claro raros | cor em `inverno.ts` | nenhum | 2 (Onda A) |
| I6 | Centro da vila: salão comprido de empenas cruzadas, sem torreões | `centerGeometry` por tema | um por partida | 2 (Onda C) |
| I7 | Casa de barco e secador de peixe na margem | `Theme.details` (enfeites de `margem`), depois de conferir a fonte | sem lote novo | 3 |

---

## Guanabara (Rio de Janeiro, sem época definida)

![Guanabara, eras](pranchas/guanabara-eras.jpg)
![Guanabara, vila de perto, maravilha, portal e ponte](pranchas/guanabara-vila.jpg)

### O que o jogo mostra

- Sobrados de cor pastel com telhado em **pirâmide** (46%), casas térreas de duas águas (22%) e **caixas altas de laje plana** (32%), que leem como prédios modernos ao lado dos sobrados.
- Nenhum marco na vila. As casas não mudam com a era.
- **Maravilha:** "Paço da Baía", o mesmo bloco cívico da Holanda. **Centro, Era IV:** castelo de cones vermelhos no meio da mata.

A paisagem (granito, baía, mangue) é o forte do tema; a arquitetura é a mais genérica das sete, e é a única sem época.

### Como era

O Rio tem três rostos, e o tema não escolhe nenhum:

- **Colonial e joanino (1730 a 1820):** Arcos da Lapa (1750, 42 arcos em duas fileiras, 17,6 m) **[F43]**, Paço Imperial (1738 a 1743) **[F44]**, Outeiro da Glória (1739, planta octogonal, azulejos) **[F45]**, Mosteiro de São Bento (duas torres de coruchéu piramidal) **[F46]**. Sobrados caiados de telha e beiral.
- **Império e Belle Époque (1850 a 1915):** a platibanda toma o lugar do beiral no século XIX **[F47]**; Ilha Fiscal (1889), Theatro Municipal (1909), bondinho (1912) **[F47]**.
- **Moderno (1930 em diante):** Cristo (1931), Palácio Capanema **[F47]**.

### Propostas

Outra thread estuda tirar a Guanabara do jogo. **Não proponho gastar nada aqui antes dessa decisão.** Se o tema ficar:

| Id | Proposta | Como | Custo | Prioridade |
|---|---|---|---|---|
| G1 | **Fixar a época: Rio colonial e joanino**, a única em que casario, igreja e aqueduto cabem na escala do jogo | `period` e textos do tema | nenhum | condição das outras |
| G2 | A caixa de laje vira **sobrado de três andares** com telhado de quatro águas e beiral | `body` e `roof` em `guanabara.ts`, com o achado T3 | nenhum | 1 |
| G3 | **Marco: Outeiro da Glória**, octogonal e branco no alto; **maravilha: os Arcos**, que atravessam a peça | kits esculpidos | +2% a +3% | 2 |
| G4 | Centro da vila: o Paço (bloco baixo e comprido com torreão no meio) | `centerGeometry` por tema | um por partida | 2 |

---

## Chamonix (Alpes franceses, início do século XX)

![Chamonix, eras](pranchas/chamonix-eras.jpg)
![Chamonix, vila de perto, maravilha, portal e ponte](pranchas/chamonix-vila.jpg)

### O que o jogo mostra

- Chalés **inteiros de madeira escura**, com telhado de ardósia azulada **íngreme** e beiral curto, todos da mesma cor.
- A hospedaria (32% das casas) é de reboco claro com **enxaimel de escoras**.
- **Igreja:** nave branca com uma agulha em pirâmide, mais baixa que a cumeeira de um chalé.
- **Celeiro da lavoura:** o `schuur` preto da Holanda. **Construção interna da plantação:** os **silos redondos do Egito** (`mill: 'granary'`).
- As casas não mudam com a era. **Centro, Era IV:** castelo de cones azuis.

### Como era

- **A fazenda do vale:** base de alvenaria rebocada e clara, com o andar de cima e o celeiro em madeira **[F48]**.
- **O telhado:** de **pouca inclinação**, com beiral largo, coberto de tabuinhas de madeira (*ancelles*, *tavaillons*) seguras por pedras, ou de lajes de pedra; a ardósia e a chapa vêm depois **[F49]**. A madeira das tabuinhas fica cinza-prata.
- **A igreja** de Saint-Michel é barroca (1707 a 1709) **[F50]**; a torre de bulbo das igrejas da Saboia é **[C]**.
- **O *mazot*:** celeiro pequeno de madeira, separado da casa, sobre pedras **[C]**.
- **O trem:** a linha do vale chegou em 1901 e é **elétrica**; a vapor era a cremalheira do Montenvers (1908 a 1909) **[F51][F52]**. Como a maravilha do tema é a Ponte do Montenvers, a locomotiva a vapor do jogo está certa para ela.
- **Hotéis** da virada do século com telhado de mansarda **[C]**.

### Onde diverge

| Elemento | No jogo | Real | Peso |
|---|---|---|---|
| Chalé | todo de madeira escura | base clara de alvenaria, madeira em cima | **alto** |
| Telhado | íngreme, beiral curto, ardósia azul | baixo, beiral largo, tabuinha cinza com pedras | **alto** |
| Hospedaria | enxaimel | reboco liso, persianas | **alto** |
| Silos redondos | do Egito | mazot | **alto** |
| Celeiro | holandês preto | granja alpina de madeira | médio |
| Igreja | agulha em pirâmide, pequena | barroca, torre de bulbo **[C]** | médio |
| Centro da vila | castelo | prefeitura e praça | médio |

### Propostas

| Id | Proposta | Como | Custo | Prioridade |
|---|---|---|---|---|
| C1 | **Saem os silos do Egito:** `mill: 'stilt'` (o celeiro sobre pilares que o jogo já tem) até existir o mazot | uma linha em `chamonix.ts` | nenhum | **1** (Onda A) |
| C2 | **Hospedaria sem enxaimel:** `trimStyle: 'caiado'` (cunhais e cimalha), depois um acabamento alpino com persianas | uma linha em `chamonix.ts` | nenhum | **1** (Onda A) |
| C3 | **Chalé de dois materiais:** base clara até um terço da altura, madeira em cima, balcão de madeira na empena | parede com faixa de base (`HouseKind.base`), `tabuadoTrim` com balcão | +6 a +10 triângulos por casa | **1** |
| C4 | **Telhado de chalé:** inclinação baixa, beiral largo, fileira de pedras; cores de tabuinha cinza além da ardósia | telhado `chalet` novo; cores em `chamonix.ts` | parecido com o de hoje | **1** |
| C5 | Mazot e granja alpina no lugar do `schuur` | kits novos em `kits/chamonix.ts` | um lote | 2 |
| C6 | **Igreja de bulbo esculpida**, 2× a altura dos chalés, depois de conferir a fonte | kit esculpido com versão leve | +2% a +3% | 2 (Onda C) |
| C7 | Hotel de mansarda como casa rara; Centro da vila como prefeitura | um tipo de casa; `centerGeometry` | 2 lotes | 3 |
| C8 | Ligar as eras: aldeia de pastores, vila de guias, estação de alpinismo | tirar `eraHouses: false`, com `fromEra` | nenhum | decisão (D4) |

---

## Plano em ondas

Cada onda é um PR em rascunho, com pranchas de antes e depois e a medida do `stress.mjs`. Tudo atrás de `?arquitetura=base`.

| Onda | O que entra | Onde mexe | Risco | Custo esperado |
|---|---|---|---|---|
| **A. Dado** | C1, C2, B1, I5, O1, a parte de cor de E1 e de B3 | só `src/themes/*.ts` e `RISE` | baixo; o teste de legibilidade pode pedir ajuste de cor com parede branca | zero |
| **B. Acabamentos e telhados** | H1 (tijolo), T3 (quatro águas com cumeeira), E2 e E3 (terraço, sem cúpula), O2 e O4 (irimoya, machiya), B2 (balcão de madeira), I2 e I3 (fumaça, turfa), C3 e C4 (chalé), T2 (Era I por tema: H4, O6, B7), `fromEra` (H3, I4) | `lib.ts`, `progress.ts`, `types.ts` | médio: muda a silhueta das vilas de todos os temas | até +3% de triângulos |
| **C. Marcos e centros** | I1, B4, O5, E6, H5, C6 (marcos esculpidos em escala), T5 (Centro por tema: E7, B5, I6), maravilhas (H6, B6) | `kits/`, `lib.ts` | médio: kit esculpido custa 2 a 4 mil triângulos; precisa de versão leve de longe | +2% a +4% por tema |
| **D. Implantação** | H2 (casas em fileira), o mesmo para a machiya e o sobrado; Guanabara (G1 a G4), se ficar | `tileBuilder.ts` | o mais alto: mexe em fundações, ruas e quintais | zero em triângulos |

Minha recomendação é começar pela **A e pelo H1 da B** juntos: a A é barata e corrige os empréstimos entre temas, e o H1 tira o desvio mais visível do jogo. A onda C é a que mais muda a cara das vilas e é a mais cara; vale fazer um marco primeiro (a stavkirke, que hoje é igual ao pagode) e mostrar antes de fazer os outros.

## Decisões para o Roger

### D1. Rigor ou enfeite, quando os dois brigam?

**Contexto.** Três coisas do jogo são bonitas e não têm fonte: a faixa azul nas casas do Egito (posta na rodada 3, há dias), as paredes coloridas do Brasil e a casa de cúpula do Egito. O pedido foi "corresponder às características reais", mas o jogo também precisa de cor.

- **Opção A, rigor:** sai tudo o que não tem fonte. O Egito fica branco e ocre com portas vermelhas; o Brasil fica caiado. *Impacto:* vilas mais fiéis e mais calmas; o Egito perde o azul que o separava do chão de areia, e o teste de legibilidade pode pedir ajuste.
- **Opção B, rigor na forma, licença na cor:** corrige-se a forma (cúpula, laje, torre, enxaimel) e a cor forte é mantida onde é verossímil: azul nas portas e nos batentes do Egito, uma casa ocre ou rosa entre as brancas do Brasil. *Impacto:* fica fiel no que se nota de longe (silhueta) e mantém a vila alegre.
- **Opção C, deixar a cor como está:** só as formas mudam.

**Recomendo a B.** A silhueta é o que se lê na distância de jogo; a cor é onde a licença custa menos.

### D2. Brasil: parede branca ou colorida?

**Contexto.** As fontes dizem casa caiada com cor só em portas, janelas e cunhais. O jogo tem cerca de metade das casas com a parede inteira colorida, e isso é parte da alegria do tema.

- **Tudo branco:** é Ouro Preto. *Impacto:* a vila fica mais uniforme; a cor passa a vir das esquadrias, dos telhados e da igreja.
- **Branco com exceções** (uma em cada quatro ou cinco casas em ocre ou rosa claro): *impacto:* fiel no conjunto, sem perder variedade.
- **Como está.**

**Recomendo o branco com exceções**, que é a opção B da D1 aplicada ao Brasil.

### D3. Oriente: Japão, China ou os dois?

**Contexto.** O tema se chama "Terraços do Oriente" e mistura peças japonesas (torii, kura, treliça, pinheiro podado, cerejeira, gato da sorte, carpa) com chinesas (paifang, pagode octogonal Song). Para corrigir as casas é preciso escolher o modelo.

- **Japão de Edo, com o continente ao fundo:** casas, vila e pagode da vila japoneses; o paifang e o pagode octogonal ficam como a maravilha "vinda da China". *Impacto:* a maior parte do que existe já é japonês; muda pouco e fica coerente.
- **China Song:** casas de pátio, telhado de beiral curvo de verdade, paifang. *Impacto:* refaz quase todos os kits e os segredos; os terraços de arroz servem aos dois.
- **Manter a mistura:** corrigem-se só as formas (torre, pirâmide).

**Recomendo o Japão de Edo.** É o caminho mais curto e o tema já pende para lá.

### D4. Chamonix e Guanabara ganham eras?

**Contexto.** Nos dois temas as casas não mudam quando a vila sobe de era (`eraHouses: false`), ao contrário dos outros cinco. Em Chamonix há uma história boa para contar: aldeia de pastores, vila de guias, estação de alpinismo com hotel e trem.

- **Ligar em Chamonix:** *impacto:* o tema ganha a progressão que os outros têm; pede a Era I própria (onda B).
- **Deixar como está.**
- A Guanabara espera a decisão da outra thread.

**Recomendo ligar em Chamonix, na onda B.**

### D5. Por onde começar?

- **Onda A mais o tijolo da Holanda (recomendo):** em um PR, os empréstimos entre temas somem e a Holanda deixa de ser alemã. É o maior ganho pelo menor risco.
- **Um tema inteiro como piloto (Holanda, ondas A a D):** mostra o resultado final num tema antes de espalhar; demora mais para os outros seis melhorarem.
- **Os marcos primeiro (onda C):** é o que mais muda a cara das vilas e atende o "nada de Lego", mas é a onda mais cara.

## Fontes

Lidas durante a pesquisa (**[F]**), por mim ou pelos agentes de pesquisa. Onde não há endereço, a página foi lida mas o endereço não ficou registrado: reconfira antes de usar o fato numa geometria. O que não tem número aqui está marcado **[C]** no texto.

- **[F1]** G. van Tussenbroek, sobre a passagem da madeira ao tijolo em Amsterdã: https://core.ac.uk/download/268413559.pdf
- **[F2]** Universidade de Amsterdã, repositório: https://dare.uva.nl/id/41a47061-6660-44d9-91ad-e015ee86abe1
- **[F3]** Museu dos Canais (Grachtenmuseum), tipos de empena e datas: https://grachten.museum/en/?p=5673
- **[F4]** Casa de canal: https://en.wikipedia.org/wiki/Canal_house
- **[F5]** NH Nieuws, a stolp de De Weere (1560).
- **[F6]** Zaanse Schans, história: https://www.zaanseschans.com/en/history/ e https://en.wikipedia.org/wiki/Post_mill
- **[F7]** Prefeitura de Amsterdã: https://en.wikipedia.org/wiki/Royal_Palace_of_Amsterdam
- **[F8]** Westerkerk: https://en.wikipedia.org/wiki/Westerkerk
- **[F9]** Prefeitura de Delft: https://en.wikipedia.org/wiki/Delft_City_Hall
- **[F10]** Museu dos Canais, pontes: https://grachten.museum/en/bridges/
- **[F11]** Deir el-Medina: https://en.wikipedia.org/wiki/Deir_el-Medina
- **[F12]** Casas de Deir el-Medina: https://ancient-egypt.co.uk/Deir%20el%20Medina/pages/deir_el_medina_4.htm
- **[F13]** World History Encyclopedia: https://www.worldhistory.org/Deir_el-Medina/
- **[F14]** Vila dos operários de Amarna: https://en.wikipedia.org/wiki/Workmen%27s_Village,_Amarna
- **[F15]** A casa de Amarna (encyclopedia.com) e Britannica, arquitetura doméstica egípcia.
- **[F16]** Captadores de vento: https://www.thecollector.com/ancient-egyptians-cooling-air-condition/
- **[F17]** Ramesseum: https://en.wikipedia.org/wiki/Ramesseum
- **[F18]** Pilone: https://en.wikipedia.org/wiki/Pylon_(architecture)
- **[F19]** Avenida das Esfinges: https://en.wikipedia.org/wiki/Avenue_of_Sphinxes
- **[F20]** Shaduf: https://en.wikipedia.org/wiki/Shadoof
- **[F21]** Machiya: https://en.wikipedia.org/wiki/Machiya
- **[F22]** Minka: https://en.wikipedia.org/wiki/Minka
- **[F23]** Nippon.com, guia das machiya (gu900011).
- **[F24]** Irimoya: https://en.wikipedia.org/wiki/Irimoya
- **[F25]** Kura: https://en.wikipedia.org/wiki/Kura_(storehouse)
- **[F26]** Pagode de Ferro de Kaifeng e Pagode Liaodi (Wikipedia).
- **[F27]** Torii: https://en.wikipedia.org/wiki/Torii
- **[F28]** Paifang: https://en.wikipedia.org/wiki/Paifang
- **[F29]** Arquitetura de Huizhou (Wikipedia).
- **[F30]** Vilas de pouso (shukuba), Tsumago e Narai; ichirizuka (Wikipedia).
- **[F31]** UFMG, repositório, a casa mineira: https://repositorio.ufmg.br/bitstreams/b6762f03-3048-4622-bbd8-6dc067ddc783/download
- **[F32]** Anais do Museu Paulista (USP): https://revistas.usp.br/anaismp/pt_BR/article/download/5339/6869/7751
- **[F33]** Arquitetura colonial do Brasil: https://pt.wikipedia.org/wiki/Arquitetura_colonial_do_Brasil
- **[F34]** Igreja de São Francisco de Assis, Ouro Preto (Wikipedia).
- **[F35]** Santuário do Bom Jesus de Matosinhos, Congonhas (Wikipedia).
- **[F36]** Museu da Inconfidência (antiga Casa de Câmara e Cadeia): https://pt.wikipedia.org/wiki/Museu_da_Inconfidência
- **[F37]** Arquitetura nórdica: https://en.wikipedia.org/wiki/Norse_architecture
- **[F38]** Telhado de turfa: https://en.wikipedia.org/wiki/Sod_roof
- **[F39]** Vermelho de Falun (Wikipedia).
- **[F40]** Loft: https://en.wikipedia.org/wiki/Loft_(building)
- **[F41]** Stavkirke: https://en.wikipedia.org/wiki/Stavkirke
- **[F42]** Stavkirke de Heddal (Wikipedia).
- **[F43]** Arcos da Lapa (Wikipedia).
- **[F44]** Paço Imperial (Wikipedia).
- **[F45]** Igreja de Nossa Senhora da Glória do Outeiro (Wikipedia).
- **[F46]** Mosteiro de São Bento do Rio de Janeiro (Wikipedia).
- **[F47]** Ilha Fiscal, Theatro Municipal, Bondinho do Pão de Açúcar, Cristo Redentor, Palácio Capanema e a passagem do beiral à platibanda (Wikipedia).
- **[F48]** CAUE da Alta Saboia, a casa rural do vale.
- **[F49]** Saint-Gervais, guia de coberturas tradicionais (PDF municipal).
- **[F50]** Igreja de Saint-Michel de Chamonix (chamonix.com).
- **[F51]** Chemin de fer du Montenvers: https://en.wikipedia.org/wiki/Chemin_de_fer_du_Montenvers
- **[F52]** Linha de Saint-Gervais a Vallorcine (chamonix.com).
