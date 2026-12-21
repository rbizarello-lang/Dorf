# Capadócia bizantina: a rodada de arquitetura

Dezembro de 2026 (21/12). A rodada que a Holanda, os Alpes, o Egito, o Brasil e o Oriente já tiveram (`ESTUDO.md` e `RELATORIO.md`), agora para a Capadócia, pela D1 do Roger: a forma sempre correta, a cor forte só onde é verossímil. Tudo atrás de `?arquitetura=base` (`Theme.archBefore`: as casas e o Centro de antes). Pranchas: [capadocia-depois-vila.jpg](pranchas/capadocia-depois-vila.jpg) e [capadocia-depois-centro.jpg](pranchas/capadocia-depois-centro.jpg). Num arquivo à parte para não disputar o `ESTUDO.md` com as rodadas do Inverno, da Provença e da Nova Inglaterra, que correm ao mesmo tempo.

## O que o jogo mostrava

- **Casas:** cubos de tufo com laje e mureta, o friso pintado do Egito (`trimStyle: 'faixa'`), o sobrado de terraço com a escada externa e a sala recuada (o corpo `terrace`, também egípcio) e, em 18% das casas, a casa de cúpula. A cúpula usava o material de vidro dos domos (`domeKeys`) e saía branca e lustrosa, como uma estufa. De longe, a vila lia como a do Egito.
- **Centro da vila:** as eras I e II já eram da rocha (as celas nas chaminés de fada; a casa de cantaria encostada na chaminé, com o forno e a parreira). A era III tinha o pombal pintado de cal e ocre, o sobrado de arcos e a fonte de bica (çeşme). A era IV, a igreja escavada e o casarão de pedra de balcão fechado (cumba) sobre a rua, como os de Mustafapaşa.
- **Marcos e maravilha:** a igreja de cruz inscrita (`bizantina`) e a igreja escavada (`kilise`), modeladas no Blender pelo Astra (A7), e o mosteiro-fortaleza de Uçhisar. Já estavam no rigor e não mudaram.

## Como era

Fato marcado com **[F]** foi lido numa fonte, listada no fim; **[C]** é conhecimento geral não conferido, como no `ESTUDO.md`.

- **A vila morava na rocha.** Por volta do ano 1000 os capadócios escavavam as moradias no tufo, com vestíbulos, salões, cozinhas, depósitos, estábulos e capelas em volta de pátios, muitas vezes com a fachada esculpida **[F1][F2]**. Em Çanlı Kilise, Ousterhout contou uns 25 conjuntos de pátio, cada um com a sua capela **[F2][F3]**.
- **O conjunto de pátio** tem o pátio aberto num lado e cercado pelos outros três; a fachada do fundo é alta e simétrica, com arcos sobrepostos e arcos em ferradura, visível de longe **[F5][F6]**. Em Açıksaray, as fachadas parecem prédios de vários andares, com dois ou três registros de nichos em ferradura, e há estábulos abobadados ao pé da rocha **[F7]**. Selime tem mais de 100 m de frente ao longo do paredão, com dois pátios e a cozinha de teto piramidal com chaminé no meio **[F8]**.
- **Casa construída:** não achei fonte para a casa comum de alvenaria nem para a forma dela **[C]**. O casario de pedra lavrada de arcos e balcões de Ürgüp, Mustafapaşa e Avanos é dos séculos XVIII e XIX **[C]**. A casa de cúpula não tem fonte: na Capadócia a cúpula é da igreja.
- **Pombais:** existiam, com data de origem incerta; a pintura colorida em volta dos buracos (branco com vermelho, preto, azul ou verde, cravos, ciprestes) é do século XVIII em diante **[F11]**. Em Çanlı, os conjuntos maiores têm pombais no alto **[F3]**.
- **Cor:** o vermelho em padrões geométricos e cruzes pintadas na rocha é antigo (as igrejas do período iconoclasta) **[F1][F6]**; o azul fica nos afrescos de dentro **[C]**. O tufo é rosado, branco e ocre nos vales de Göreme **[C]**.
- **Lagares e cisternas:** o lagar escavado tem o piso de pisa mais alto, o furo de escoamento e a cuba embaixo; muitos estão nas absides de igrejas abandonadas **[F10]**.

## Onde divergia

| Elemento | No jogo | Real | Peso |
|---|---|---|---|
| Casa | cubo de alvenaria com laje | moradia escavada na rocha, com a fachada talhada | **alto** |
| Casa de cúpula | 18% das casas, de vidro | sem fonte; a cúpula é da igreja | **alto** |
| Sobrado de terraço | o do Egito, com a escada e a sala recuada | não há fonte | médio |
| Pombal do Centro (era III) | pintado de cal e ocre | buracos no tufo cru; a pintura é do século XVIII | médio |
| Casarão de cumba (era IV) | o de Mustafapaşa | otomano, do século XIX | **alto** |
| Fonte de bica (era III e IV) | çeşme | otomana; o que há é cisterna e bacia talhada **[C]** | baixo |

## O que foi feito

- **Casas (`kits/escavadas.ts`, telhados `rocha`, `patio` e `chamine` em `types.ts`):** o corpo inteiro da casa sai do kit, em duas geometrias como as outras (a rocha até o ombro com a fachada, tingida pela parede; o alto arredondado da rocha, ou o chapéu de basalto, tingido pelo telhado), com as normais suaves da rocha (`softKeys`, material `reliefSoft`).
  - O **morrote** (42%): o cone de tufo de lados irregulares, o alto pendendo para trás, cortado a prumo na frente; a porta em arco com a moldura de ocre, duas janelinhas, a cruz pintada e a fileira de buracos de pombo, e a soleira de pedra.
  - O **conjunto de pátio** (22%, corpo `long`): a rocha larga com a fachada alta em dois registros de arcos cegos em ferradura (um tom abaixo do tufo), a porta no meio, a faixa de ocre entre os registros, as janelas acesas no registro de cima, a cruz e os buracos de pombal; as duas alas de rocha que fecham o pátio, com a porta do estábulo na ponta, e o chão batido entre elas.
  - A **cela na chaminé de fada** (14%, corpo `round`, variante): o cone de tufo com o chapéu de basalto um pouco tombado, a porta, as janelas que se inclinam com a face, a cruz e os buracos de pombo no pescoço.
  - A **casa de cantaria de terraço** (22%) fica como era, a única construída **[C]**.
  - **Era I (as celas de eremitas):** a mesma rocha, menor e no tufo cru (`Theme.early`), com a porta e uma janela, sem pintura nem pombal (a casa sem `trim` sai crua).
  - Saem a casa de cúpula e o sobrado de terraço egípcio.
- **Centro da vila (`center: 'patio'`, `tufoCenterParts` com `o.patio`):** eras I e II como estavam. Era III: o pombal nos buracos do tufo cru, com uma faixa fina de ocre; o lagar escavado (piso de pisa, canal e cuba, com os cachos); a casa de cantaria de um andar; a cisterna de pedra no lugar da çeşme. Era IV: o mosteiro de pátio talhado na rocha (o pátio em U, a fachada do fundo em três registros de cinco arcadas cegas em ferradura, a porta central com a lamparina, as alas com as portas de estábulo e as janelinhas acesas, os nove buracos de pombal e o respiro da cozinha no alto, a cisterna e a parreira), com a igreja escavada na chaminé ao fundo. Sai o casarão otomano.
- **Custo** (300 peças, Alta, por software, `RUNS=300:high` com e sem a chave no mesmo build): no panorama, 1 018 mil para 1 017 mil triângulos (0%) e 110 para 112 chamadas; de perto (`zoom=9`), 2 034 mil para 2 072 mil (+1,9%) e 137 para 139 chamadas. As duas chamadas a mais são um tipo de casa a mais (quatro no lugar de três, parede e telhado). O Centro novo tem 1 528 triângulos na era III (1 056 antes) e 1 882 na era IV (1 232 antes), uma vez por partida.
- **Conferência:** `npm run check` passa; a legibilidade da Capadócia fica com telhado ΔE mínimo 14 (14% abaixo de 15, dentro da regra), parede 11 (5% abaixo de 12), vila com L* 83 contra 68 do prado e unidade dos telhados 1,00.
- **Sem fonte conferida [C]:** a casa de cantaria de terraço; a cor rosada do tufo como regra (as páginas lidas falam de tufo cinza-arroxeado em Çanlı); a cisterna como peça do centro da vila; os buracos de pombo já na fachada das casas do século X (a fonte só os põe nos conjuntos grandes).
- **Ficou de fora:** a pintura de cal e ocre do pombal do segredo `pombal` (é do século XVIII; o texto do segredo já diz isso e ele fica como está, por ser segredo); o celeiro `ahir` com a faixa caiada; a segunda camada de arco sob as arcadas cegas do Centro; casas que mudam da era II para a III e a IV (o tema segue com `eraHouses: false`: a vila cresce em número, e as eras ficam no Centro e nos marcos). Refinamento dos modelos no Blender, se o Roger quiser, fica com o Astra.

## Fontes

As fontes 7 a 10 são de um site de divulgação (cappadociahistory.com), não revisado por pares.

1. Rock-cut architecture of Cappadocia (Wikipédia): https://en.wikipedia.org/wiki/Rock-cut_architecture_of_Cappadocia
2. R. Ousterhout, sobre os mosteiros e as moradias de pátio (Biblical Archaeology Society): https://library.biblicalarchaeology.org/article/monasteries/
3. Çanlı Kilise (Wikipédia): https://en.wikipedia.org/wiki/%C3%87anl%C4%B1_Kilise
5. Artigo sobre os conjuntos de pátio escavados (METU): https://open.metu.edu.tr/bitstream/handle/11511/50836/153-169.pdf
6. "Rock-cut façades: conveyors of false monumentality in Byzantine Cappadocia" (Byzantine and Modern Greek Studies): https://core-prod.cambridgecore.org/core/journals/byzantine-and-modern-greek-studies/article/rockcut-facades-conveyors-of-false-monumentality-in-byzantine-cappadocia/A8ACBC810806BFBC21270CB65DF7EF0B
7. Açıksaray: https://cappadociahistory.com/post/açık-saray-gulşehir
8. Selime: https://www.cappadociahistory.com/post/selime-castle
10. Espaços agrícolas escavados: https://cappadociahistory.com/post/agricultural-cave-spaces
11. Pombais da Capadócia (DergiPark): https://dergipark.org.tr/en/download/article-file/802605
