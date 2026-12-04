# Vegetação dos temas: estudo e as quatro ondas

Dezembro de 2026. Pedido do Roger: com a mesma ideia do estudo de arquitetura (`docs/propostas/arquitetura/ESTUDO.md`), aprofundar a vegetação de cada tema, de modo a distinguir um do outro. Este documento compara o que o jogo desenha com a flora real de cada lugar e época, mostra onde os temas se confundem e propõe os ajustes em ondas. As quatro ondas estão no código (o Roger mandou seguir com as ondas 2, 3 e 4 em 04/12/2026, valendo a recomendação em cada decisão), atrás da chave `?vegetacao=base` (que volta à mata de antes), para comparar no mesmo build. No mesmo dia ele pediu árvores "menos geométricas, mais detalhadas, ao estilo de uma miniatura": estão em "Árvores de miniatura", atrás de `?arvores=base`.

## Resumo

A vegetação do jogo tem o mesmo defeito que a arquitetura tinha: os **detalhes soltos** de cada lugar existem (o bambu e o pinheiro podado do Oriente, a palmeira do Egito, o ipê do Brasil), mas quase tudo o mais sai de um **molde só**. Os oito achados que mais pesam:

1. **Duas matas iguais.** O Inverno Nórdico e Chamonix tinham 67% da mata feita das mesmas três formas (conífera, abeto esguio, bétula). É o par mais parecido do jogo: de longe, só a neve os separa.
2. **Temas sem árvore própria.** Nem o Inverno nem Chamonix tinham uma única forma de árvore que outro tema não usasse. A Nova Inglaterra, que está chegando (PR #176), também não tem.
3. **O álamo colunar é anacrônico em dois temas.** É a árvore mais comum da Holanda (56%) e da Capadócia (50%), e foi selecionado na Lombardia no século XVII: só se espalhou pela Europa no XVIII. A alameda mais famosa da pintura holandesa (Hobbema, 1689) é de **amieiros** desramados. Com o álamo os dois temas tinham 62% da mata em comum.
4. **Todo o sub-bosque é o mesmo.** Arbusto, tufo de capim, flor, junco, nenúfar e pedra têm **uma forma só** para todos os temas. Só a cor muda. O prado da Holanda, o cerrado e a tundra são o mesmo tapete com outra tinta.
5. **Toda árvore tem o mesmo tamanho.** O bambu, a tamareira, o carvalho e o cedro japonês saem da mesma faixa de escala (0,72 a 1,06). A mata de cada tema tem a mesma altura e o mesmo perfil.
6. **As estações são as mesmas em todo lugar.** A primavera clareia as copas para o rosa, o outono puxa 30% delas para o ocre e o inverno é neve. A Holanda e o Brasil passam pelas quatro: **neva no Brasil Dourado** a cada 80 jogadas.
7. **A mata é sempre uma mancha espalhada.** Só a Holanda planta em fileiras. Não há pomar em grade, sebe, quebra-vento, árvore de praça, mata de galeria, nem diferença de densidade entre uma taiga fechada e um palmeiral de beira de rio.
8. **Plantas no lugar errado.** A palmeira-de-cera do Brasil é andina. O buriti, que só vive com o pé na água, nasce no alto do morro. A serra do Brasil tem mata no topo (o campo rupestre é o contrário: capim e canela-de-ema no alto, mata na grota). O pinheiro podado de jardim (`niwaki`) sobe as serras do Oriente.

O que proponho, em quatro ondas (detalhe em "Plano em ondas"):

- **Onda 1, a árvore de cada tema (feita neste PR):** onze formas novas de árvore para os seis temas que ficam, com a versão leve de longe; árvores de beira d'água que só aparecem perto da água; flores e arbusto dos Alpes. O par mais parecido caiu de 67% para 32%, e todo tema passou a ter pelo menos 20% da mata em formas só dele.
- **Onda 2, os temas novos e as florações (feita):** as árvores da Provença, da Nova Inglaterra e da Capadócia, o ipê que floresce sem folhas, a sorveira de bagas do Inverno, o pinheiro-vermelho do Oriente.
- **Onda 3, o chão e as estações (feita):** arbusto, flor e capim com forma por tema; estações próprias de cada lugar (o Brasil ganha seca no lugar da neve).
- **Onda 4, a arrumação (feita em parte):** fileira por espécie ao longo do rio e da estrada, mata de galeria e densidade por bioma, árvore de praça e árvore que prefere a vizinhança da lavoura, da via ou da vila. Ficaram de fora o pomar em grade, as faixas de altitude (dependem do relevo dos Alpes, PR #179) e a árvore-monumento esculpida.

Havia cinco decisões do Roger, no fim ("Decisões para o Roger"): em 04/12/2026 ele mandou seguir sem esperar aprovação, e em todas vale a opção recomendada.

## Como o estudo foi feito

- **O que o jogo mostra:** capturas dos nove temas com a mesma partida (`seed=11`, 90 peças, Alta, de dia, por software), de longe e de perto, na mata, no prado e na lavoura. Os seis temas que ficam saíram da `main` (`afb0b31`); a Provença, a Nova Inglaterra e a Capadócia, do PR #176 (`c817aa0`). As pranchas estão em `pranchas/`: `antes-matas.jpg` (as nove matas como eram, lado a lado), `onda1-<tema>.jpg` (antes e depois da primeira onda nos seis temas que ficam, do mesmo build, com e sem `?vegetacao=base`), `onda1-arvores.jpg` (as árvores de cada tema, soltas, na galeria), `antes-<tema>.jpg` (os três temas novos) e `brasil-neve.jpg`.
- **Como é a vegetação real:** pesquisa por tema (três frentes em paralelo), partindo do que `docs/TEMAS.md` já registrava. Fato marcado com **[F]** foi lido numa fonte aberta durante a pesquisa, listada no fim. Fato marcado com **[C]** é conhecimento geral que não foi conferido numa página; deve ser conferido antes de virar geometria. É a mesma convenção do estudo de arquitetura. As notas completas da pesquisa estão em `pesquisa/`.
- **Onde os temas se confundem:** duas medidas, calculadas dos dados dos temas. A **sobreposição de formas** de dois temas é a soma, forma a forma, do menor dos dois pesos na mata (0% = nenhuma árvore em comum, 100% = a mesma mata). A **distância de cor** é o ΔE em CIELAB entre a cor média das copas (abaixo de ~10 as duas matas têm a mesma cor). A primeira virou teste (`tests/flora.ts`).
- **Limites:** as capturas são por software (SwiftShader, WebGL2): servem para forma, cor e proporção, não para desempenho em tempo. Não há foto de referência no repositório (o jogo não tem arquivos de arte); as referências são links. A Guanabara está saindo do jogo (decisão de 03/12) e não ganhou propostas; aparece só nas tabelas.

## Como o jogo desenha a vegetação hoje

Seis peças do código decidem quase tudo o que se vê de verde. Entendê-las explica por que os temas se parecem.

**1. A mata (`Theme.forest`, `src/themes/types.ts`).** Cada tema lista de 3 a 6 tipos de árvore: uma forma (`geo`), um peso e de 2 a 4 cores de copa. Cada árvore da peça sorteia um tipo pelo peso e uma cor da lista. Antes deste estudo havia 20 formas para os sete temas, e as mais usadas eram genéricas: `round` (bola) em 4 temas, `conifer` em 4, `birch` em 3, `willow` em 2, `blossom` em 2.

**2. O tamanho.** Toda árvore, de qualquer forma e tema, é multiplicada por um fator sorteado entre 0,85 e 1,25 e depois por 0,85 (`TREE_SCALE`, `tileBuilder.ts`). A altura de cada forma está na geometria, e quase todas ficam entre 0,35 e 0,47. Não há árvore emergente, nem estrato baixo.

**3. O sub-bosque.** `bush` é um icosaedro achatado; `grass`, um tufo de três lâminas; `flower`, um ponto de cor sobre um talo; `reed` (junco), `lily` (nenúfar) e `rock`, uma forma cada. O tema só escolhe as cores. Não existe urze, samambaia, capim alto, cacto, arbusto de flor nem moita espinhosa.

**4. A lavoura (`Theme.crops`).** Aqui o jogo é mais rico: 30 estilos de cultura, e desde o "campo grande" (PR #155) cada peça tem uma lavoura só, em fileiras. É onde os temas mais se distinguem hoje. Este estudo só aponta os desvios históricos das culturas; a forma da lavoura é da thread das plantações.

**5. As estações (`seasonFoliage`, `materials.ts`).** A cada 20 jogadas a estação muda, e a regra é a mesma em todo tema: na primavera as copas não perenes misturam 35% de um rosa muito claro; no outono, 30% das árvores puxam 30% para ocre e ferrugem; no inverno, neve. Sete dos nove temas travam a estação (Egito e Chamonix no verão, Oriente na primavera, Inverno no inverno, Nova Inglaterra no outono). A Holanda e o Brasil passam pelas quatro.

**6. A arrumação.** As árvores de uma peça de mata são espalhadas por sorteio no setor, com um miolo mais denso. `forestRows` (só a Holanda) as põe em 2 ou 3 fileiras paralelas à borda. `relief.slopeTrees` diz quais sobem a encosta da serra. A Paisagem viva adensa a mata conforme a peça encaixa, igual em todo tema.

### Achados que valem para vários temas

| # | Achado | Onde aparece | Onde está no código |
|---|---|---|---|
| V1 | Formas genéricas dominam a mata | `round`, `conifer`, `birch` em 3 a 4 temas cada | `Theme.forest` de cada tema |
| V2 | Sub-bosque de forma única | todos | `bush`, `grass`, `flower`, `reed` em `lib.ts` |
| V3 | Toda árvore do mesmo tamanho | todos | `TREE_SCALE` e o sorteio de escala em `tileBuilder.ts` |
| V4 | Estações iguais, com neve no Brasil | Holanda e Brasil (as quatro), os outros na estação travada | `seasonFoliage`, `World.applySeason` |
| V5 | Mata sempre espalhada, com a mesma densidade | todos menos a Holanda | bloco da floresta em `tileBuilder.ts` |
| V6 | Árvore de beira d'água em qualquer lugar | salgueiro da Holanda e do Oriente, palmeira do Brasil | o sorteio da mata não sabia da água |
| V7 | Anacronismos de espécie | álamo colunar (Holanda, Capadócia), salgueiro-chorão (Holanda, Capadócia), bambu-mossô (Oriente antes de 1736), café (Brasil do ouro), lavanda em campo (Provença antes de 1930) | dados dos temas |

## Onde os temas se confundem

**Formas em comum na mata, antes** (em %, os sete temas da `main`; quanto maior, mais parecidas as matas):

| | Hol | Egi | Ori | Bra | Inv | Gua | Cha |
|---|---|---|---|---|---|---|---|
| Holanda | · | 0 | 8 | 0 | 6 | 12 | 6 |
| Egito | 0 | · | 7 | 33 | 0 | 18 | 0 |
| Oriente | 8 | 7 | · | 22 | 20 | 3 | 20 |
| Brasil | 0 | 33 | 22 | · | 0 | 15 | 0 |
| Inverno | 6 | 0 | 20 | 0 | · | 0 | **67** |
| Guanabara | 12 | 18 | 3 | 15 | 0 | · | 0 |
| Chamonix | 6 | 0 | 20 | 0 | **67** | 0 | · |

Com os três temas novos do PR #176 entram mais pares altos: **Holanda e Capadócia 62%** (álamo e salgueiro), Inverno e Nova Inglaterra 35%, Chamonix e Nova Inglaterra 32%, Capadócia e Nova Inglaterra 30%, Oriente e Nova Inglaterra 27%. A Nova Inglaterra é feita só de formas que os outros já usam (bola, carvalho, bétula, conífera); o que a salva é a cor de outono, que nenhum outro tema tem (ΔE de 42 ou mais contra todos).

**Formas que só o tema usa, antes:** Holanda, álamo e carvalho (70%); Oriente, bambu e pinheiro podado (50%); Guanabara, a copa de mata atlântica (47%); Brasil, a copa de cerrado e a palmeira-de-cera (34%); Egito, a acácia de copa chata (12%); **Inverno e Chamonix, nenhuma**.

**Cor das copas** (ΔE da cor média; abaixo de 10 as matas têm a mesma cor): Brasil e Capadócia 5, Oriente e Provença 6, Holanda e Chamonix 11, Chamonix e Provença 11, Egito e Capadócia 13. **Cor do capim:** Provença e Capadócia 5, Egito e Brasil 9, Provença e Nova Inglaterra 9, Egito e Chamonix 10. Ou seja: a Capadócia nasce com a mata da Holanda, a copa do Brasil e o capim da Provença.

**Depois da primeira onda** (os mesmos sete temas):

| | Hol | Egi | Ori | Bra | Inv | Gua | Cha |
|---|---|---|---|---|---|---|---|
| Holanda | · | 14 | 0 | 0 | 0 | 22 | 0 |
| Egito | 14 | · | 0 | 32 | 0 | 32 | 16 |
| Oriente | 0 | 0 | · | 15 | 0 | 3 | 0 |
| Brasil | 0 | 32 | 15 | · | 0 | 15 | 16 |
| Inverno | 0 | 0 | 0 | 0 | · | 0 | **20** |
| Guanabara | 22 | 32 | 3 | 15 | 0 | · | 0 |
| Chamonix | 0 | 16 | 0 | 16 | **20** | 0 | · |

Formas que só o tema usa, depois: Holanda 78% (amieiro, salgueiro-de-cabeça, carvalho, bétula), Oriente 85% (cedro, bambu, pinheiro podado, bordo, salgueiro), Inverno 80% (conífera, pinheiro-silvestre, bétula nua), Chamonix 54% (lariço, cembro), Brasil 36% (árvore torta, buriti), Egito 20% (palmeira-dum). O par que sobra mais alto é Egito e Brasil (32%: a tamareira e a copa redonda da mangueira e do sicômoro); fica para a onda 2.

O teste `tests/flora.ts` agora cobra as duas coisas: nenhum par acima de 40% e todo tema com 15% ou mais de formas próprias (a Nova Inglaterra entra numa lista de pendências com o motivo, até a onda 2).

## Holanda Dourada (Países Baixos, século XVII)

Pranchas: `pranchas/onda1-holanda.jpg` (antes e depois: de perto, na mata fechada e de longe).

### O que o jogo mostrava

Mata ("Alameda") em 2 ou 3 fileiras retas: álamo colunar 56%, carvalho 14%, salgueiro-chorão 12%, copa em nuvem 12%, bétula 6%. Lavoura só de tulipas, em faixas contínuas. Prado verde com ovelhas, cavalos e patos.

### Como era

- A alameda da pintura holandesa é de **amieiros** plantados em fila e **desramados** para lenha: um fuste alto e nu com um penacho no topo. A *Alameda de Middelharnis* de Hobbema (1689) mostra amieiros plantados em 1664 **[F]**.
- O **salgueiro-de-cabeça** (*knotwilg*): tronco curto e grosso, decepado a dois metros, com uma coroa de varas. Marcava valas e divisas de pasto, podado a cada 4 a 6 anos; aparece em Paulus Potter (1653) **[F]**.
- O **álamo colunar** ('Italica') foi selecionado na Lombardia no século XVII e só se espalhou pela Europa no início do XVIII (Inglaterra, por volta de 1758) **[F]**; a data de chegada aos Países Baixos não foi conferida **[C]**. O **salgueiro-chorão** chegou à Europa no início do século XVIII **[F]**. Os dois são posteriores à época do tema.
- Carvalhos e bétulas aparecem nos bosques de areia da pintura **[F]**. Olmo e tília nos cais dos canais **[C]**.
- O campo era sobretudo **pasto de gado leiteiro** e horta; cereal vinha importado. Linho, colza e garança existiam (Zelândia e Flandres) **[F]**. A tulipa era cultura de canteiro e de comércio, concentrada perto de Haarlem **[C]**.

### Onde divergia

| Desvio | Peso |
|---|---|
| A árvore mais comum do tema (56%) é posterior à época | alto |
| O salgueiro é o chorão de jardim, não o de cabeça dos pôlderes | alto |
| Falta a árvore mais típica da paisagem holandesa, o salgueiro podado na beira da vala | alto |
| A lavoura é só tulipa (decisão já tomada pelo Roger: fica) | registrado |

### O que a primeira onda mudou

Amieiro desramado (`alder`, 36%, nas fileiras), salgueiro-de-cabeça (`pollard`, 20%, quase só nas peças com canal), carvalho 16%, copa em nuvem escura 22% (olmo e tília), bétula 6%. O álamo colunar e o chorão saíram da Holanda.

### Propostas seguintes

- **H1 (onda 3):** junco e caniço na beira do canal com forma própria (taboa), e flores de pasto (dente-de-leão, botão-de-ouro) em tapete baixo.
- **H2 (onda 4):** salgueiros-de-cabeça em fila na divisa entre o pôlder e o canal, não só dentro da mata; tílias podadas em fila diante das casas de canal (com a thread de arquitetura).
- **H3 (onda 3):** as quatro estações da Holanda como são: inverno de canal gelado e árvores sem folha (o amieiro e o salgueiro nus são a silhueta de Avercamp), não só neve por cima da copa.

## Egito do Nilo (Novo Império, c. 1300 a.C.)

Pranchas: `pranchas/onda1-egito.jpg` (antes e depois: de perto, na mata fechada e de longe).

### O que o jogo mostrava

Mata ("Palmeiral"): tamareira 63%, copa redonda 25%, acácia de copa chata 12%. Lavoura de trigo, cevada, papiro e linho, com canais de irrigação e shaduf. Várzea que verdeja perto do rio.

### Como era

- A **tamareira** era de fato a árvore do vale **[F]**, mas dividia o lugar com a **palmeira-dum** (*Hyphaene thebaica*): a única palmeira que **bifurca**, em Y, com tufos de leque nas pontas, até 17 m, perto da água **[F]**.
- O **sicômoro** (*Ficus sycomorus*): copa densa e arredondada, a árvore de sombra dos jardins e a "árvore da vida" **[F]**.
- A **acácia-do-nilo**: copa esférica densa **[F]**, não o guarda-sol chato da savana.
- Tamargueira, pérsea e romãzeira nos jardins; o **jardim** tinha tanque retangular de lótus, árvores em fila e parreira sobre colunas **[F]**.
- Cevada era a base, com o trigo emer e o linho, em bacias inundadas pela cheia **[F]**.

### Onde divergia

| Desvio | Peso |
|---|---|
| Tamareira em 63% da mata: palmeiral demais, nenhuma outra silhueta | médio |
| Falta a palmeira-dum, a silhueta mais egípcia depois da tamareira | alto |
| A acácia tem copa chata de savana africana | baixo |
| A mata é uma selva fechada; o arvoredo real era uma faixa rala na beira do rio e em volta das casas | médio |

### O que a primeira onda mudou

Tamareira 42%, palmeira-dum 20% (`doum`: tronco em Y com três cabeças de leque), sicômoro 24% (a copa redonda, em verde mais fundo), acácia-do-nilo 14% (copa em nuvem, verde-acinzentado).

### Propostas seguintes

- **E1 (onda 4):** mata rala no Egito (menos árvores por setor, sem o adensamento da Paisagem viva até virar selva) e concentrada na margem.
- **E2 (onda 3):** papiro e lótus como plantas de margem com forma própria (o `reed` e o `lily` genéricos não leem como eles).
- **E3 (onda 4):** o jardim egípcio como enfeite de vila: tanque retangular com lótus e uma fila de árvores (com a thread dos detalhes vivos).
- **E4 (onda 2):** tamargueira (arbusto alto, plumoso, rosado) na beira d'água.

## Terraços do Oriente (da China Song ao Japão de Edo)

Pranchas: `pranchas/onda1-oriental.jpg` (antes e depois: de perto, na mata fechada e de longe).

### O que o jogo mostrava

Mata ("Bosque"): bambu 30%, pinheiro podado 20%, conífera 20%, cerejeira 15%, salgueiro 8%, copa redonda vermelha 7%. Arroz em terraços alagados e chá. Estação travada na primavera. Nas serras subiam a conífera e o pinheiro podado.

### Como era

- O **sugi** (cedro japonês): cone muito alto e estreito, de tronco avermelhado; a alameda de Nikko foi plantada de 1625 a 1648 **[F]**. É a árvore dos templos e das estradas.
- O **akamatsu** (pinheiro-vermelho): tronco torto e copa irregular, dominante no *satoyama* (a mata de aldeia), ao lado dos carvalhos de talhadia *konara* e *kunugi* **[F]**.
- O **bambu-mossô**, o grande, foi introduzido no Japão em 1728 ou 1736 **[F]**; antes disso o bambu era o *madake*, mais fino **[C]**. Bambu é bosque de beira de aldeia, não mata de serra **[C]**.
- O **niwaki** é poda de jardim: não existe solto na serra **[C]**.
- O **higanbana** (lírio-aranha vermelho) floresce nos taludes dos arrozais **[F]**, no outono.
- A cerejeira *Somei-yoshino*, a das massas brancas, é do fim de Edo **[C]**; a de montanha (*yamazakura*) é mais rala e rosada **[C]**.

### Onde divergia

| Desvio | Peso |
|---|---|
| A conífera é a mesma do Inverno e de Chamonix | alto |
| O pinheiro de jardim sobe a serra | médio |
| Falta o sugi, a árvore mais alta e mais reconhecível da paisagem japonesa | alto |
| A "árvore vermelha" é uma bola genérica | baixo |
| O tema junta China Song e Japão Edo (decisão D3 do estudo de arquitetura, ainda aberta) | registrado |

### O que a primeira onda mudou

Cedro `sugi` 24% (o mais alto do jogo, 0,62), bambu 22%, pinheiro podado 16%, cerejeira 15%, bordo `momiji` em camadas baixas 13%, salgueiro 10% (só perto da água). Nas serras sobem o sugi e o pinheiro.

### Propostas seguintes

- **O1 (onda 2):** o akamatsu (pinheiro torto de copa irregular) no lugar do niwaki fora das vilas; o niwaki vira árvore de quintal e de templo.
- **O2 (onda 4):** bambu em bosque fechado de beira de vila (touceira de 8 a 12 colmos juntos), não misturado árvore a árvore.
- **O3 (onda 3):** lírio-aranha vermelho no talude do arrozal e musgo ou samambaia no chão da mata de sugi.
- **O4 (onda 4):** alameda de sugi ao longo da via de posta (a `forestRows` da Holanda, por espécie).

## Brasil Dourado (Minas e Cerrado, séculos XVIII e XIX)

Pranchas: `pranchas/onda1-brasil.jpg` (antes e depois: de perto, na mata fechada e de longe).

### O que o jogo mostrava

Mata ("Grota"): ipês de três cores 33%, copa de cerrado 24%, copa redonda 20%, tamareira 12%, palmeira-de-cera 10%. Café em terraços, cana, milho e algodão. Serra de rocha vermelha com mata no topo. Passa pelas quatro estações, com neve no inverno.

### Como era

- O **cerrado** é savana de árvores baixas, **tortas**, de casca grossa e corticosa, com copas ralas, sobre capim; a estação seca vai de abril a setembro **[F]**. Pequi, pau-terra, lixeira **[F/C]**.
- O **buriti** vive em solo encharcado: marca as veredas e as margens **[F]** (a palavra "vereda" não estava na fonte: **[C]**).
- O **ipê** floresce na seca, **sem folhas**, e cada árvore de uma cor só (amarelo, roxo, rosa, branco) **[C]**.
- **Campos rupestres**, de 900 a 2.033 m no Espinhaço: no alto, capim, sempre-vivas e canela-de-ema (*Vellozia*); a mata fica nas grotas e nos vales **[F/C]**.
- A **palmeira-de-cera** é dos Andes da Colômbia **[C]**. A **araucária** só existe em Minas na Mantiqueira **[C]**. A **mangueira** foi trazida pelos portugueses no século XVI **[F]**.
- O **café** no Sul de Minas: primeiras exportações em 1809, insignificante em 1826, expansão em 1860 e 1870 **[F]**. É do Império, não do ciclo do ouro. E não se planta em terraços no Brasil: as ruas seguem a curva de nível **[C]**.
- Não neva em Minas. No jogo neva: `pranchas/brasil-neve.jpg` é a mesma partida com `?estacao=3`, a estação em que o Brasil cai a cada 80 jogadas.

### Onde divergia

| Desvio | Peso |
|---|---|
| Nenhuma árvore torta: o cerrado do jogo é de copas cheias | alto |
| Palmeira andina no cerrado | médio |
| Buriti e palmeiras longe da água | médio |
| Mata no topo da serra (o real é o contrário) | médio |
| Neve no inverno | alto |
| Café como cultura principal do "Brasil Dourado", e em terraços | médio (decisão D3) |

### O que a primeira onda mudou

Árvore torta de cerrado 26% (`tortuosa`: tronco escuro em ziguezague, copas ralas e achatadas), ipês 32% (amarelo, roxo, rosa, branco), mangueira e copa de mata 20%, palmeira 12%, buriti 10% (`buriti`: tronco claro e alto, saia de folhas secas, leques; só nas peças com ribeirão). A palmeira-de-cera saiu.

### Propostas seguintes

- **B1 (onda 2):** o ipê em flor sem folhas (galhos escuros com os cachos de cor), separado da copa de folha.
- **B2 (onda 3):** estações do Brasil: chuvas (verde cheio), florada (ipês acesos), seca (capim dourado, árvores ralas, céu de poeira). Sem neve. Decisão D2.
- **B3 (onda 3):** canela-de-ema e sempre-vivas no topo da serra, no lugar da mata (`relief.crown`), e capim alto de cerrado no prado.
- **B4 (onda 4):** mata de galeria: a mata fechada acompanha o ribeirão, e o resto é cerrado ralo.
- **B5 (onda 2):** pequizeiro ou mangueira como árvore de copa larga e baixa, com forma própria, para tirar a copa redonda que o Brasil ainda divide com o Egito.

## Inverno Nórdico (Escandinávia, no inverno)

Pranchas: `pranchas/onda1-inverno.jpg` (antes e depois: de perto, na mata fechada e de longe).

### O que o jogo mostrava

Mata ("Taiga"): conífera 63% (parte dela branca), abeto esguio 17%, bétula 20% (com copa, no meio do inverno). Lago gelado e um pouco de cevada.

### Como era

- A taiga escandinava tem duas coníferas, e a que falta é a mais reconhecível: o **pinheiro-silvestre**, de tronco nu e **alaranjado** na metade de cima, com a copa chata lá no alto **[F]**.
- O **abeto-da-noruega**: cone estreito de ramos pendentes, o que carrega a neve **[F]**.
- A **bétula** está **sem folhas** no inverno: tronco branco e uma vassoura de ramos finos, arroxeados de longe; a bétula-da-montanha é torta e baixa **[F]**.
- A **sorveira** guarda as bagas vermelhas por uns cem dias **[F]**.
- **Líquen-das-renas** no chão **[F]**. Neve acumulada nas copas (*tykky*) **[C]**.

### Onde divergia

| Desvio | Peso |
|---|---|
| Mata quase idêntica à de Chamonix (67% em comum) | alto |
| Falta o pinheiro-silvestre | alto |
| Bétula com copa cheia no inverno | médio |
| Nenhuma forma própria | alto |

### O que a primeira onda mudou

Abeto 30% e abeto esguio 20%, pinheiro-silvestre 20% (`scots`), bétula nua 20% (`birchbare`: os ramos arroxeados recebem a cor da instância), conífera carregada de neve 10%.

### Propostas seguintes

- **I1 (onda 2):** sorveira com bagas vermelhas (o ponto de cor quente que a neve pede), perto das casas.
- **I2 (onda 3):** arbusto anão e líquen: o chão que aparece entre a neve, em cinza-esverdeado claro, e zimbro baixo.
- **I3 (onda 4):** bétula torta de montanha na borda de cima da taiga e pinheiros soltos no alto (faixa por altitude).

## Alpes (hoje "Chamonix", Alpes franceses, início do século XX)

Pranchas: `pranchas/onda1-chamonix.jpg` (antes e depois: de perto, na mata fechada e de longe). O tema vira "Alpes" (Suíça, norte da Itália, Saboia) por decisão de 03/12; o redesenho da arquitetura é de outra thread. Aqui a meta dobra: separar do Inverno e do Oriente.

### O que o jogo mostrava

Mata ("Mata de abetos"): abeto esguio 50%, conífera 38%, bétula 12%. Lavoura só de cevada. Flores de prado em três cores.

### Como era

- O **lariço** (*Larix decidua*): a conífera que perde as folhas. Copa leve e clara, que deixa passar a luz, amarelo-ouro no outono; de 1.000 a 2.400 m **[F]**. É a árvore que faz um vale alpino parecer alpino.
- O **pinheiro-cembro** (arolla): denso, escuro, de topo arredondado, de 1.200 a 2.300 m, na linha das árvores **[F]**.
- **Pinheiro-anão** (mugo) em almofada na zona subalpina; **amieiro-verde** nos corredores de avalanche **[F]**.
- **Rododendro-alpino** (alpenrose): manchas rosa logo acima da linha das árvores **[F]**.
- **Castanheiro** em soutos enxertados na vertente sul **[F]**; faia e bordo no fundo do vale **[C]**.
- Prados de feno floridos (genciana azul, arnica amarela), vinha em socalcos, pomar de macieira, centeio **[C]**.

### Onde divergia

| Desvio | Peso |
|---|---|
| A mesma mata do Inverno | alto |
| Falta o lariço | alto |
| Só cevada: nem feno, nem vinha, nem pomar (o terreno se chama "Campo de feno") | médio |
| Nenhuma faixa de altitude: a mesma mata do vale ao cume | médio |

### O que a primeira onda mudou

Lariço 38% (`larch`: andares rasos e claros com o tronco à vista), abeto esguio 30%, cembro 16% (`arolla`), faia e bordo do vale 16% (copa redonda). Na serra sobem o cembro e o lariço. O prado ganhou a genciana azul e o rosa do rododendro; o arbusto, a cor da alpenrose.

### Propostas seguintes

- **A1 (onda 4):** faixas de altitude pelo nível da casa (`levelAt`): faia e castanheiro embaixo, abeto e lariço no meio, cembro e pinheiro-anão no alto.
- **A2 (onda 3):** alpenrose como arbusto de flor com forma própria e o prado de feno florido (flores em tapete, não em pontos).
- **A3 (com a thread das plantações):** feno em medas, vinha em socalco e pomar no lugar de parte da cevada.
- **A4 (onda 3):** se o tema ganhar estações, o outono dos Alpes é o lariço dourado contra o abeto escuro.

## Provença (1880 a 1935): tema novo, PR #176

Prancha: `pranchas/antes-provenca.jpg`. Nada foi mexido: o tema está em outro PR.

### O que o tema traz

Mata: oliveira 50% (a copa de cerrado do Brasil), cipreste 28%, pinheiro-manso 22%. Lavoura só de lavanda.

### Como era

- **Cipreste** em fila, contra o mistral, com o *mas* de costas para o norte **[F]**.
- **Plátano** podado em candelabro, de casca manchada, na praça e na estrada; **pinheiro-de-alepo**, torto e claro, nas colinas **[C]**.
- **Garrigue**: moitas baixas e acinzentadas (alecrim, tomilho, carrasco) **[F]**.
- A **lavanda** era colhida no mato; o cultivo em campo é sobretudo do século XX, e o lavandim em fileiras contínuas é dos anos 1930 a 1950 **[F]**. O planalto de Valensole era de cereal e amendoeira **[F]**.
- Vinha em taça (cepa baixa, sem arame), trigo, oliveira e amendoeira em socalcos (*restanques*) **[C]**. O girassol em campo é posterior a 1960 **[C]**.

### O que proponho (onda 2, com a thread dos temas novos)

- **P1:** plátano em candelabro como árvore de praça e de estrada (forma própria do tema).
- **P2:** pinheiro-de-alepo torto no lugar de parte do pinheiro-manso.
- **P3:** ciprestes em **fila** (sebe quebra-vento na borda norte da peça), não espalhados.
- **P4:** a oliveira com forma própria (tronco retorcido, copa prateada em dois lóbulos) em vez da copa do cerrado.
- **P5:** lavoura mista: lavanda como assinatura, mas com vinha em taça e trigo. Decisão D4.

## Nova Inglaterra no outono (1820 a 1860): tema novo, PR #176

Prancha: `pranchas/antes-novainglaterra.jpg`.

### O que o tema traz

Mata: copa redonda 40%, carvalho 25%, bétula 15%, conífera 20%, todas em cores de outono. Lavoura de medas, abóbora e trigo.

### Como era

- O **bordo-açucareiro**: copa oval cheia, que vai do amarelo ao laranja e ao vermelho na mesma árvore **[F]**.
- O **olmo-americano**: forma de **vaso**, o tronco abre em leque e os ramos caem nas pontas; plantado em massa nas ruas e praças das vilas no século XIX **[F]**. É a silhueta da vila da Nova Inglaterra.
- O **pinheiro-branco**: ramos horizontais em andares bem separados, bem acima da mata **[F]**.
- Em meados do século o Vermont tinha até 80% da terra **desmatada**, com 1,7 milhão de ovelhas **[F]**: a paisagem era pasto aberto com muros de pedra, não floresta.
- Sumagre vermelho nas beiras, pomar de macieira, áster **[C]**.

### O que proponho (onda 2)

- **N1:** olmo em vaso como árvore própria do tema (e de praça).
- **N2:** pinheiro-branco em andares, verde-escuro, o contraponto às copas de fogo.
- **N3:** bordo com o degradê de cor na própria copa (amarelo embaixo, vermelho em cima), em vez de uma cor por árvore.
- **N4:** sumagre como arbusto vermelho de beira; menos mata e mais pasto (a densidade é dado do tema).

## Capadócia bizantina (séculos X e XI): tema novo, PR #176

Prancha: `pranchas/antes-capadocia.jpg`.

### O que o tema traz

Mata: álamo colunar 50%, copa redonda 30%, salgueiro-chorão 20%. Vinha em espaldeira e trigo.

### Como era

- O **álamo colunar** não existia: 'Italica' é do século XVII e o álamo colunar da Anatólia ('Afghanica') chegou no período otomano **[F]**. O álamo da época é o negro ou o branco, de **copa aberta** **[C]**. O chorão também é posterior **[C]**.
- O **damasqueiro** está no sudoeste da Ásia desde o século III a.C.; floresce branco-rosado antes das folhas **[F]**.
- A **oliveira-do-paraíso** (*Elaeagnus*): prateada, de beira de riacho **[F]**.
- Vinha **rasteira**, sem arame, em covas no solo vulcânico; pombais escavados para o adubo **[C]**. A fonte sobre o vinho da região não descreve a condução da vinha **[F]**.
- Clima de estepe semiárida: o verde se concentra no fundo dos vales **[F]**.

### O que proponho (onda 2)

- **C1:** trocar o álamo colunar por um álamo de copa aberta, em fila ao longo do riacho. Sem isso a Capadócia tem 62% da mata da Holanda de antes (e continua com a silhueta que o jogador já associou à Holanda).
- **C2:** damasqueiro em flor como árvore própria do tema; oliveira-do-paraíso prateada na margem.
- **C3:** vinha rasteira (moita baixa, sem estaca) no lugar da espaldeira.
- **C4:** estepe: capim ralo e claro, moitas espinhosas, quase nenhuma mata fora do vale.

## Plano em ondas

| Onda | O que entra | Arquivos | Custo esperado | Estado |
|---|---|---|---|---|
| **1. A árvore de cada tema** | 11 formas novas com versão leve; árvore de beira d'água (`near: 'agua'`); flores e arbusto dos Alpes; teste de formas em comum; chaves `?vegetacao=base` e `?estacao=` | `kits/flora.ts`, seis temas, `tileBuilder.ts` (uma linha), `tests/flora.ts` | medido abaixo | **feita** |
| **2. Temas novos e florações** | Provença (plátano, alepo, oliveira), Nova Inglaterra (olmo, pinheiro-branco, bordo em degradê), Capadócia (álamo aberto, damasqueiro, oliveira-do-paraíso); ipê sem folhas; sorveira; akamatsu; tamargueira; mangueira | `kits/flora.ts`, os temas novos | uma forma = um lote onde aparece; trocas, não acréscimos | **feita** |
| **3. Chão e estações** | arbusto, flor e capim com forma por tema (`Theme.undergrowth`); estações por tema (`Theme.seasonLook`: nome, neve, tinta das copas e do capim por estação) | `lib.ts`, `materials.ts`, `world.ts`, temas | arbusto e flor já são lotes: trocar a forma não custa draw call | **feita** |
| **4. Arrumação** | fileira e sebe por espécie, pomar em grade, mata de galeria, faixas de altitude, densidade por bioma, árvore de praça, árvore-monumento esculpida (uma por partida, `kits/escultura.ts`) | `tileBuilder.ts` (bloco da floresta), temas | menos árvores nos temas ralos compensa as fileiras | **feita**: fileiras (`hedgerows`), mata de galeria e densidade (`forestOpen`), árvore de praça (`squareTree`), vizinhança (`near`); na retomada, pomar em grade (`orchard`), faixas de altitude (`forest[].alt`) e a árvore anciã de cada paisagem (segredo) |

Regras que valem para todas: cada mudança atrás de `?vegetacao=base`; custo por tema abaixo de +10% em triângulos e draw calls; kit de destaque esculpido, nunca em caixas; nada de `if (theme.id)` (invariante 8); a aparência da peça continua saindo só de `(bordas, semente, tema, opções)` (invariante 3).

## Custo da primeira onda

Medido com `RUNS=300:high EXTRA='&webgl&theme=<tema>&viva=1' node scripts/stress.mjs` (300 peças, Alta, Paisagem viva ligada, por software), com e sem `&vegetacao=base`, no mesmo build:

| Tema | Triângulos antes | depois | | Draw calls antes | depois |
|---|---|---|---|---|---|
| Holanda | 1.280 mil | 1.227 mil | -4,1% | 117 | 117 |
| Egito | 1.477 mil | 1.453 mil | -1,6% | 119 | 120 |
| Oriente | 1.167 mil | 1.154 mil | -1,1% | 122 | 122 |
| Brasil | 1.679 mil | 1.682 mil | +0,2% | 127 | 127 |
| Inverno | 1.195 mil | 1.235 mil | +3,3% | 117 | 121 |
| Chamonix | 1.079 mil | 1.114 mil | +3,2% | 104 | 108 |

Todos abaixo dos 10% por tema. Cada forma nova é um lote (um draw call) onde aparece, e três temas trocaram formas em vez de somar. De perto, com a câmera dentro da mata (90 peças, `zoom=5`), o pior caso medido foi a Holanda, com +7,2% de triângulos, antes de o amieiro perder dois tufos. As árvores novas têm de 28 a 182 triângulos de perto (a palmeira-dum é a mais pesada) e de 9 a 54 de longe; o teste cobra o teto de 260 e 110. As instâncias não mudam: é a mesma quantidade de árvores, nos mesmos lugares.

## O que as ondas 2 a 4 fizeram

**Onda 2 (árvores).** Treze formas novas em `kits/flora.ts`, todas com versão leve: o ipê que floresce sem folhas (`ipe`, em quatro cores) e a mangueira de copa fechada (`mango`) no Brasil, onde saíram a palmeira-de-cera andina e a mata no alto; a sorveira de bagas (`rowan`) no Inverno; o pinheiro-vermelho (`akamatsu`) no Oriente, com o `niwaki` reduzido a 4% e fora da serra; a tamargueira (`tamarisk`) na beira do Nilo; e as árvores dos três temas novos:

| Tema | Mata de antes | Mata de agora |
|---|---|---|
| Provença | oliveira 50%, cipreste 28%, pinheiro-manso 22% | oliveira velha de tronco torcido (`oldolive`) 34%, pinheiro-de-alepo (`aleppo`) 22%, cipreste 20% (junto à lavoura), plátano (`plane`) 14%, pinheiro-manso 10% |
| Nova Inglaterra | copa redonda 40%, carvalho 25%, bétula 15% | bordo-açucareiro em degradê (`sugarmaple`) 34%, pinheiro-branco (`whitepine`) 24%, carvalho 16%, olmo em vaso (`elm`) 14%, bétula 12% |
| Capadócia | álamo colunar 50%, copa redonda 30%, chorão 20% | álamo de copa aberta (`openpoplar`) 38%, damasqueiro (`apricot`) 26% (junto à lavoura), oliveira-do-paraíso prateada 20%, copa redonda 16% |

O teste das formas em comum (`tests/flora.ts`) passou a valer para os nove temas, sem tema na lista de espera: o par mais parecido é a Holanda com a Nova Inglaterra, com 22%.

**Onda 3, o chão (`Theme.undergrowth`).** Arbusto, capim, flor, junco e nenúfar ganharam formas por tema, nos mesmos lotes de antes (não custa draw call):

| Tema | O que mudou no chão |
|---|---|
| Holanda | taboa no canal, flores em tapete |
| Egito | papiro de umbela e lótus azul na água, arbusto espinhento |
| Oriente | azaleia em flor, samambaia, flor de haste, lótus rosa |
| Brasil | capim em touceira, canela-de-ema em roseta, flor de haste, taboa |
| Inverno | almofada baixa de urze, palha, junco seco |
| Alpes | rododendro em flor, flores em tapete |
| Provença | almofada de garrigue, flor de haste |
| Nova Inglaterra | sumagre vermelho, samambaia |
| Capadócia | arbusto espinhento, palha |

**Onda 3, as estações (`Theme.seasonLook`).** Cada tema pode dizer o que cada estação faz nele. No Brasil a neve saiu: o ano virou **chuvas** (capim verde vivo), **verão**, **estiagem** (capim que doura, 30% das copas amarelando) e **seca** (capim de palha, 45% das copas ralas e pardas, sem neve); os nomes aparecem no placar. Na Holanda o inverno ficou de galho nu (85% das copas em pardo) sobre capim desbotado. Os outros temas seguem com a estação travada que tinham. A regra das estações (a cada 20 jogadas) não mudou: só o que se vê.

**Onda 4, a arrumação.** Quatro mecanismos, todos dado do tema:

| Tema | Fileira (`hedgerows`) | Praça (`squareTree`) | Densidade (`forestOpen`) |
|---|---|---|---|
| Holanda | salgueiros-de-cabeça ao longo do canal | tília de copa redonda | |
| Egito | palmeiras na margem do Nilo | sicômoro | mata rala no seco (55%), fechada na água (120%) |
| Oriente | cedros dos dois lados do caminho, chorões na água | cerejeira | |
| Brasil | buritis na vereda | mangueira | cerrado ralo (62%), mata de galeria (130%) |
| Inverno | bétulas na beira do caminho | sorveira | |
| Alpes | | tília | |
| Provença | alameda de plátanos dos dois lados da estrada | plátano | |
| Nova Inglaterra | bordos na beira da estrada | olmo | |
| Capadócia | álamos ao longo do riacho | copa redonda | estepe rala (60%), vale fechado (125%) |

As fileiras e a árvore da praça saem de um gerador à parte, depois de tudo o mais: o resto da peça não muda de lugar. A árvore só entra onde há chão livre (fora de casas, lavoura, água e via).

**Onda 4, o que faltava (retomada de 04/12/2026).** Os três itens que tinham ficado de fora, mais as decisões D3 e D4:

- **Pomar em grade (`Theme.orchard`).** Um setor de prado ao lado da vila ou da lavoura vira pomar, com árvores baixas em fileiras retas viradas para a borda do setor. Duas formas novas, em miniatura nos três níveis: a macieira podada em taça, com maçãs vermelhas (Holanda, Alpes e Nova Inglaterra, esta com a copa já amarelando), e a laranjeira de copa fechada até o chão, com laranjas (Brasil). A Provença ganhou o olival, a Capadócia o damasqueiral e o Egito o tamareiral, com as árvores que já tinham. O passo entre as árvores é maior que a copa: na primeira versão as copas se tocavam e o pomar lia como um capão de mata.
- **Faixas de altitude (`forest[].alt`).** Nos temas com platôs, o peso de cada árvore muda com o nível da casa. Nos Alpes a faia e o abeto ficam no vale, o lariço na meia encosta e o cembro no alto (2,6 vezes o peso de sempre no nível 2, um quarto dele no vale); no Inverno a sorveira desce, e o pinheiro-silvestre, a bétula e o abeto nevado sobem. A pilha e a galeria, sem nível, ficam com o peso de sempre.
- **Árvore anciã (um segredo por paisagem).** Quando a mata passa de 9 a 11 peças (o número muda por tema), nasce uma árvore monumental esculpida numa peça de mata: a tília da vila na Holanda, o sicômoro de Hátor no Egito, o jequitibá-rosa no Brasil, o freixo da fazenda no Inverno, o lariço milenar nos Alpes, a oliveira milenar na Provença, o Charter Oak na Nova Inglaterra e o plátano milenar (çınar) na Capadócia. O Oriente já tinha a cerejeira milenar. Um gerador só (`kits/ancias.ts`: raízes ou sapopemas, tronco oco, galhos grossos à vista, copa em massas) com uma especificação por espécie; de 4,3 a 6,6 mil triângulos, como os outros segredos esculpidos, que aparecem uma vez por partida. Em 40 partidas do guloso, o segredo nasceu em 31 a 36, entre a peça 38 e a 46 (mediana).
- **D3, o café do Brasil:** ficou, com menos peso (de 44% para 18% da lavoura, somando a florada) e fora dos terraços; a roça do ciclo do ouro (milho, cana, mandioca e algodão) passou a ser a maioria, e a mandioca é cultura nova (`cassava`: hastes finas com estrelas de folhas palmadas).
- **D4, a Provença:** a lavanda segue como assinatura (metade das lavouras) e ganhou ao lado a vinha em taça e o trigo. Cada peça sorteia se a lavoura dela é a de lavanda, que segue em faixas que atravessam as emendas, ou outra cultura em campo grande; o chão da peça que não é de faixa leva uma marca no alfa da cor (`NO_BAND`) para o material não pintar faixa nela. A vinha em taça (`gobelet`: toco torto, quatro braços, tufos de folha e cachos) é cultura nova, e também troca a vinha em espaldeira da Capadócia, que lá é rasteira. As cepas ficam soltas, com a terra à vista entre elas.

`?vegetacao=base` desfaz também isso: tira o pomar e as faixas de altitude e volta às culturas e aos terraços de antes (`floraBefore.crops` e `floraBefore.terraces`). As árvores anciãs são segredos e não entram na chave.

## Árvores de miniatura

Pedido do Roger em 04/12/2026: "Buscar um aprimoramento do desenho das árvores. Menos geométricas, mais detalhadas, ao estilo de uma miniatura." As árvores do jogo eram uma ou duas esferas facetadas, ou cones empilhados, sobre um cilindro. Agora cada espécie é montada como uma árvore de maquete:

- **Copa em tufos:** vários tufos irregulares de tamanhos diferentes (`tuft`, `crown` em `kits/arvore.ts`), com raminhos menores no contorno, mais escuros embaixo e mais claros no alto.
- **Tronco de verdade:** alarga no pé, com raízes à mostra nas árvores grandes, curva-se e abre em galhos que se veem por baixo da copa (`bole`, `bough`, `roots`).
- **Coníferas em andares** de saia irregular com pontas caídas (`skirt`), e não cones lisos; **palmeiras** com folhas arqueadas uma a uma (`frond`) e estipe com anéis.
- **Três níveis de detalhe da mesma árvore:** de perto (até 900 triângulos), na vista de jogo (até 260) e de longe (até 110). As massas grandes ficam no mesmo lugar nos três, para a troca não saltar; o teste confere.
- **O detalhe fica onde a câmera está.** A mata inteira é desenhada na forma de longe, e só as árvores que estão na tela e perto do olho passam para a forma da vista de jogo (no máximo 2.600); com a câmera a menos de 9,5 e da Alta para cima, as 140 mais próximas do ponto para onde a câmera olha ganham a forma cheia. Assim o custo acompanha o que se vê, e não o tamanho do tabuleiro. A primeira versão trocava a mata inteira de uma vez e punha 37% de triângulos a mais na vista de jogo da Holanda com 300 peças (medidas em "Custo das ondas 2 a 4 e das árvores de miniatura").

**Acabamento de perto (04/12/2026, depois do #191).** Três formas que liam errado de perto foram refeitas: o chorão é um monte de cascatas em arco que nascem por cima da copa e caem abrindo, em duas camadas e com a barra em ramos desiguais (antes, uma copa saliente sobre uma saia estreita, que lia como água-viva); o bambu, só no nível de perto, troca o penacho redondo por leques de folhas que pendem como dedos, ao longo do alto do colmo (o penacho com folhas em volta lia como margarida; na vista de jogo ele fica, porque lá lê como a folhagem da touceira); e o sicômoro de Hátor, árvore anciã do Egito, tem o tronco mais alto, que aparece sob a copa. O Oriente com 300 peças fica em -0,2% de triângulos.

**Ciprestes na beira da estrada da Provença (04/12/2026, pedido do Roger com uma foto da Toscana).** A primeira fileira da Provença (`Theme.hedgerows`) passou a ser de ciprestes dos dois lados da via (chance 0,7 por peça com estrada, passo 0,15, 1,15× o tamanho da mata); os plátanos de antes sorteiam à parte e só ocupam o chão que os ciprestes deixaram livre, na estrada sem ciprestes e nos vãos da fileira. A estrada ladeada de ciprestes é a imagem da Toscana, mas também é provençal: o cipreste em fileira é o quebra-vento do mistral nas lavouras do Comtat e da Crau, e os ciprestes de Van Gogh são de Saint-Rémy. Com 300 peças na Alta, +0,3% de triângulos, +148 instâncias e o mesmo número de draw calls (o lote do cipreste já existia na mata). `?vegetacao=base` tira as fileiras, como antes. **Em grupos (04/12/2026, à tarde):** o Roger pediu que os ciprestes fossem "pontuais, de modo que não fique repetitivo, mas rico em detalhes". A fileira ganhou `clumps` (`Theme.hedgerows`): de 2 a 5 ciprestes seguidos e uma pausa de 3 a 8 vagas, cada lado da estrada por conta própria, com o passo, a distância da beira e a altura (0,78 a 1,28) variando de árvore para árvore; os plátanos também saem em trechos (2 a 5, pausa de 2 a 5). Com 300 peças a Provença volta ao custo de antes dos ciprestes (1.533 mil triângulos, 121 draw calls).

As espécies estão em quatro arquivos de família (`kits/arvores-folhosas.ts`, `-floridas.ts`, `-coniferas.ts`, `-palmeiras.ts`), desenhadas por quatro agentes em paralelo sobre as mesmas ferramentas, com revisão das pranchas a cada entrega. `?arvores=base` volta às árvores de antes, e `?gallery=tree:&theme=<tema>&lod=0|1|2` mostra cada nível.

## Custo das ondas 2 a 4 e das árvores de miniatura

Medido no mesmo build, com 300 peças, na Alta, Paisagem viva ligada e por software (`?webgl&stress=300&seed=42&quality=high&viva=1&theme=<tema>`), com e sem `&arvores=base&vegetacao=base`, em três distâncias de câmera: de longe (`rig.dist` 24, a mata toda na forma leve), na vista de jogo (13) e de perto (7, dentro da mata). Triângulos desenhados e draw calls, o maior de seis quadros:

| Tema | Longe antes | depois | | Jogo antes | depois | | Perto antes | depois | | Draw calls (jogo) | (perto) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Holanda | 1.276 mil | 1.351 mil | +5,9% | 2.100 mil | 2.089 mil | -0,5% | 2.043 mil | 2.141 mil | +4,8% | 118 → 125 | 123 → 133 |
| Egito | 1.495 mil | 1.430 mil | -4,3% | 2.263 mil | 2.138 mil | -5,5% | 2.214 mil | 2.187 mil | -1,2% | 131 → 138 | 136 → 148 |
| Oriente | 1.180 mil | 1.295 mil | +9,7% | 1.793 mil | 1.766 mil | -1,5% | 1.736 mil | 1.805 mil | +4,0% | 130 → 138 | 135 → 150 |
| Brasil | 1.698 mil | 1.753 mil | +3,2% | 2.621 mil | 2.626 mil | +0,2% | 2.573 mil | 2.681 mil | +4,2% | 140 → 143 | 146 → 154 |
| Inverno | 1.212 mil | 1.309 mil | +8,0% | 1.811 mil | 1.806 mil | -0,3% | 1.762 mil | 1.822 mil | +3,4% | 123 → 130 | 129 → 141 |
| Alpes | 1.116 mil | 1.222 mil | +9,5% | 1.743 mil | 1.826 mil | +4,8% | 1.707 mil | 1.849 mil | +8,3% | 113 → 115 | 120 → 126 |
| Provença | 1.237 mil | 1.375 mil | +11,2% | 1.970 mil | 2.033 mil | +3,2% | 1.925 mil | 2.090 mil | +8,6% | 112 → 119 | 117 → 129 |
| Nova Inglaterra | 1.915 mil | 2.053 mil | +7,2% | 3.442 mil | 3.469 mil | +0,8% | 3.393 mil | 3.526 mil | +3,9% | 110 → 116 | 116 → 127 |
| Capadócia | 1.348 mil | 1.336 mil | -0,9% | 2.227 mil | 2.089 mil | -6,2% | 2.186 mil | 2.147 mil | -1,8% | 108 → 113 | 114 → 123 |

- **Vista de jogo:** de -6,2% a +4,8%. É onde se joga, e é onde a primeira versão das miniaturas falhava: com a mata inteira trocada para o nível 1 de uma vez, a Holanda ia a 2.884 mil triângulos (+37%) e os Alpes a 2.496 mil (+43%). Com o detalhe emprestado só às árvores na tela e perto do olho (de 335 a 858 árvores nestas cenas), o custo ficou no de antes.
- **De longe:** até +9,7%, menos a Provença, com +11,2%. O que pesa ali não é a forma leve das árvores (22 a 34 triângulos na Provença, contra 10 a 38 de antes): são as árvores a mais da alameda de plátanos dos dois lados de cada estrada, que é a marca do tema. A alameda já foi espaçada (passo de 0,20 para 0,24) e a oliveira de longe perdeu dois galhos; o resto é o preço da alameda.
- **De perto:** até +8,6%. As 140 árvores na forma cheia somam perto de 100 mil triângulos, e o resto da mata, na forma de longe, devolve uma parte.
- **Draw calls:** cada espécie à vista custa um lote a mais no anel do meio e outro no de perto. Na vista de jogo são 2 a 8 a mais (até +6,3%); de perto, 6 a 15: o Oriente e a Provença passam um pouco dos 10% (+11,1% e +10,3%) e os outros ficam até +9,5%. São lotes pequenos (140 árvores de perto no total) e somem quando a câmera se afasta.
- **Sem a chave, cena pequena:** o caso de orçamento do smoke (Holanda, 61 peças, câmera aberta) mede 365 mil triângulos, dentro do teto de 378 mil que já existia, e 152 draw calls (teto 160): os tetos não mudaram.

As árvores de miniatura têm, na média da mata de cada tema, 453 a 798 triângulos de perto, 97 a 149 na vista de jogo (as de antes tinham 36 a 121) e 15 a 45 de longe (13 a 48). As instâncias da mata não mudam com as miniaturas; as fileiras e a árvore da praça somam árvores, e a mata rala do Egito, do Brasil e da Capadócia tira.

## Custo da retomada

Medido com `RUNS=300:high node scripts/stress.mjs` e `&webgl&viva=1&theme=<tema>` (300 peças, Alta, Paisagem viva, por software, enquadramento padrão), no build do #187 e no desta retomada. O número do quadro varia quando a sombra guardada é refeita nele: a medida que destoou foi refeita.

| Tema | Triângulos antes | depois | | Draw calls | Instâncias |
|---|---|---|---|---|---|
| Holanda | 1.354 mil | 1.371 mil | +1,3% | 119 → 121 | 31.131 → 31.321 |
| Oriente | 1.298 mil | 1.292 mil | -0,5% | 129 → 126 | 38.113 → 38.113 |
| Brasil | 1.715 mil | 1.698 mil | -1,0% | 133 → 139 | 46.188 → 46.680 |
| Provença | 1.383 mil | 1.488 mil | +7,6% | 113 → 116 | 35.947 → 41.905 |
| Nova Inglaterra | 2.076 mil | 2.096 mil | +1,0% | 107 → 112 | 40.729 → 40.954 |
| Capadócia | 1.359 mil | 1.345 mil | -1,0% | 105 → 106 | 51.744 → 43.026 |

- **Provença:** a primeira vinha em taça tinha 160 triângulos por cepa e punha o tema em +20%; a Capadócia, onde a vinha pesa 60% da lavoura, em +27%. A cepa passou a três braços e três tufos de madeira sem tampa (94 triângulos) e as cepas ficaram mais espaçadas (passo de 0,07 para 0,078). O que sobra na Provença é o trigo: o campo grande planta muitas espigas leves (15 triângulos cada), e é ele que sobe as instâncias em 17%.
- **Capadócia:** as instâncias caem 17% porque a vinha rasteira é mais espaçada que a espaldeira de antes.
- **Pomar e árvore anciã:** um lote a mais por espécie onde aparecem (2 a 6 draw calls); a árvore anciã, de 4 a 6,6 mil triângulos, nasce uma vez por partida.
- **Chorão, buriti e bambu:** o bambu de antes pesava mais na forma de longe; no Oriente o total desce um pouco.

## Decisões para o Roger

**Resposta do Roger (04/12/2026):** seguir com as ondas 2, 3 e 4, sem esperar aprovação. Em cada decisão abaixo foi aplicada a opção recomendada, inclusive em D3 (o café fica, sem terraço e com menos peso) e D4 (lavanda com vinha em taça e trigo), que entraram na retomada da onda 4.

### D1. Rigor ou enfeite, quando os dois brigam?

**Contexto.** O álamo colunar e o salgueiro-chorão eram a cara da Holanda no jogo e são posteriores ao século XVII. A primeira onda os trocou pelo amieiro desramado e pelo salgueiro-de-cabeça, que são o que a pintura da época mostra. No Oriente, o bordo vermelho convive com a cerejeira em flor (uma é do outono, a outra da primavera).

**Opções.**
- **(a) Rigor onde a silhueta certa é tão bonita quanto a errada** (recomendo). A Holanda fica com o amieiro e o salgueiro-de-cabeça; o álamo colunar vai para onde ele é verdadeiro (a Provença de 1900 e o fundo de vale dos Alpes italianos). No Oriente o bordo fica, como enfeite assumido.
- **(b) Enfeite primeiro.** A Holanda volta ao álamo e ao chorão, e as árvores novas entram só como minoria. A Holanda e a Capadócia seguem parecidas, a menos que a Capadócia mude.
- **(c) Rigor estrito.** Sai também o bordo vermelho do Oriente e o bambu grosso (anterior a 1736 só havia o fino).

**Impacto.** (a) é o que está no PR. (b) é trocar pesos no dado do tema, sem código. (c) tira cor do Oriente.

### D2. O Brasil tem neve?

**Contexto.** O Brasil Dourado passa pelas quatro estações do jogo, e a quarta é neve sobre as copas e o chão, por 20 jogadas a cada 80. A Holanda também, e ali faz sentido.

**Opções.**
- **(a) Estações próprias do Brasil** (recomendo): chuvas, florada dos ipês, seca. Na seca o capim doura, as copas rareiam e os ipês acendem. É a onda 3, e abre a porta para estações por tema (o outono dourado do lariço nos Alpes, o inverno de galhos nus na Holanda).
- **(b) Travar o Brasil numa estação**, como os outros cinco temas. Uma linha de dado; perde-se a mudança ao longo da partida.
- **(c) Deixar como está.**

**Impacto.** (a) mexe no material das copas e do chão (uma paleta por tema e por estação) e custa uma rodada de trabalho; não muda regra nem save. (b) é imediato.

### D3. O café do Brasil Dourado

**Contexto.** O café só pesa em Minas a partir de 1860; o tema diz "séculos XVIII e XIX", então ele cabe na ponta de cá, mas é a cultura mais comum do tema (44% com a florada) e está em terraços, que no Brasil não existem.

**Opções.**
- **(a) O café fica, sem terraço e com menos peso** (recomendo): ruas em curva de nível, e a roça do ciclo do ouro (milho, mandioca, cana) passa a ser a maioria.
- **(b) O café sai**, e o tema fica só com o século XVIII.
- **(c) Fica como está.**

**Impacto.** É dado do tema e da thread das plantações; não mexe em árvore. Registro aqui porque apareceu na pesquisa.

### D4. Provença só de lavanda?

**Contexto.** O tema novo (1880 a 1935) tem a lavanda como única cultura. O campo de lavanda em fileiras é dos anos 1930 em diante; antes, colhia-se no mato.

**Opções.**
- **(a) Lavanda como assinatura, com vinha em taça e trigo ao lado** (recomendo): o roxo continua sendo o que se vê primeiro, e o tema ganha o mosaico que a Provença tem.
- **(b) Só lavanda**, assumida como enfeite (é o que o jogador espera da Provença).

**Impacto.** É da thread dos temas novos (PR #176); levo a recomendação a ela conforme a resposta.

### D5. Sigo com as ondas 2, 3 e 4?

**Contexto.** A onda 1 resolve a confusão das matas nos seis temas que ficam. As seguintes pegam os temas novos, o chão, as estações e a arrumação.

**Recomendação.** Sim, nesta ordem: **onda 2** assim que o PR #176 entrar (é a que impede a Capadócia e a Nova Inglaterra de nascerem sem árvore própria), depois a **3** (é a que mais muda o que se vê de perto, e a que tira a neve do Brasil), e a **4** por último, combinada com as threads de relevo e de arquitetura, porque mexe no bloco da floresta do `tileBuilder.ts`, que é o arquivo mais disputado.

## Fontes

**Holanda.** [The Avenue at Middelharnis](https://en.wikipedia.org/wiki/The_Avenue_at_Middelharnis) (amieiros de 1664, desramados); [colóquio sobre árvores podadas, Fundação Holandesa das Sebes](https://www.agroforesterie.fr/wp-content/uploads/2022/11/actes-colloque-trognes-intervention-lex-roeleveld-robert-ceelen-netherland-hedgerow-foundation-netherland.pdf) (salgueiro-de-cabeça, poda, Potter 1653); [Portraits of trees: Dutch Golden Age](https://eclecticlight.co/2026/06/23/portraits-of-trees-dutch-golden-age/); [The Dutch Economy in the Golden Age](https://eh.net/encyclopedia/the-dutch-economy-in-the-golden-age-16th-17th-centuries/); [The Real Country: cash and other crops](https://eclecticlight.co/2024/10/10/the-real-country-8-cash-and-other-crops/); [Populus nigra](https://en.wikipedia.org/wiki/Populus_nigra) e [Trees and Shrubs Online](https://treesandshrubsonline.org/articles/populus/populus-nigra/) ('Italica'); [Salix babylonica](https://treesandshrubsonline.org/articles/salix/salix-babylonica/).

**Egito.** [Hyphaene thebaica](https://en.wikipedia.org/wiki/Hyphaene_thebaica); [Ficus sycomorus](https://en.wikipedia.org/wiki/Ficus_sycomorus); [Vachellia nilotica](https://en.wikipedia.org/wiki/Vachellia_nilotica); [Gardens of ancient Egypt](https://en.wikipedia.org/wiki/Gardens_of_ancient_Egypt); [Liverpool Museums: gardens of ancient Egypt](https://www.liverpoolmuseums.org.uk/stories/gardens-ancient-egypt); [Agriculture in ancient Egypt](https://en.wikipedia.org/wiki/Agriculture_in_ancient_Egypt).

**Oriente.** [Satoyama](https://www.japanesewiki.com/building/Satoyama.html); [NIES, bambu-mossô](https://www.nies.go.jp/biodiversity/invasive/DB/detail/80740e.html); [Cryptomeria, conifers.org](https://www.conifers.org/cu/cr/index.htm); [Cedar Avenue of Nikkō](https://en.wikipedia.org/wiki/Cedar_Avenue_of_Nikk%C5%8D); [Lycoris radiata](https://en.wikipedia.org/wiki/Lycoris_radiata).

**Brasil.** [Cerrado](https://en.wikipedia.org/wiki/Cerrado); [Caryocar brasiliense](https://en.wikipedia.org/wiki/Caryocar_brasiliense); [Mauritia flexuosa](https://en.wikipedia.org/wiki/Mauritia_flexuosa); [Campos rupestres](https://en.wikipedia.org/wiki/Campos_rupestres); [Vellozia](https://en.wikipedia.org/wiki/Vellozia); [A agricultura diversificada e a introdução do café em Alfenas (Cedeplar/UFMG)](https://diamantina.cedeplar.ufmg.br/portal/download/diamantina-2012/a_agricultura_diversificada_e_a_introducao_do_cafe_na_vila_formosa_de_alfenas.pdf); [Embrapa, evolução da produção de manga](https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1122687/1/Cap31-EvolucaoProducaoManga.pdf).

**Inverno.** [Picea abies](https://en.wikipedia.org/wiki/Picea_abies); [Pinus sylvestris](https://en.wikipedia.org/wiki/Pinus_sylvestris); [Betula pubescens](https://en.wikipedia.org/wiki/Betula_pubescens); [Sorbus aucuparia](https://en.wikipedia.org/wiki/Sorbus_aucuparia); [Cladonia rangiferina](https://en.wikipedia.org/wiki/Cladonia_rangiferina).

**Alpes.** [Larix decidua](https://en.wikipedia.org/wiki/Larix_decidua); [Pinus cembra](https://en.wikipedia.org/wiki/Pinus_cembra); [Pinus mugo](https://en.wikipedia.org/wiki/Pinus_mugo); [Alnus alnobetula](https://en.wikipedia.org/wiki/Alnus_alnobetula); [Castanea sativa](https://en.wikipedia.org/wiki/Castanea_sativa); [Rhododendron ferrugineum](https://en.wikipedia.org/wiki/Rhododendron_ferrugineum); [Altitudinal zonation](https://en.wikipedia.org/wiki/Altitudinal_zonation).

**Provença.** [Práticas de cultura das lavandas na Alta Provença (Ministério da Cultura da França)](https://www.culture.gouv.fr/Media/Thematiques/Patrimoine-culturel-immateriel/Files/Fiches-inventaire-du-PCI/Les-pratiques-de-culture-des-lavandes-en-Haute-Provence); [Mistral](https://en.wikipedia.org/wiki/Mistral_(wind)); [Mediterranean cypress](https://en.wikipedia.org/wiki/Mediterranean_cypress); [Garrigue](https://en.wikipedia.org/wiki/Garrigue); [Lavender](https://en.wikipedia.org/wiki/Lavender); [La lavande, une économie rurale](https://www.ventouxprovence.fr/en/reportages/lavande-grands-espaces-au-pays-de-sault/la-lavande-une-economie-rurale.html).

**Nova Inglaterra.** [Acer saccharum](https://en.wikipedia.org/wiki/Acer_saccharum); [Ulmus americana](https://en.wikipedia.org/wiki/Ulmus_americana); [Pinus strobus](https://en.wikipedia.org/wiki/Pinus_strobus); [Maple syrup](https://en.wikipedia.org/wiki/Maple_syrup); [Mount Tom Forest (National Park Service)](https://home.nps.gov/mabi/learn/nature/mount-tom-forest.htm).

**Capadócia.** [Lombardy poplar](https://en.wikipedia.org/wiki/Lombardy_poplar); [Apricot](https://en.wikipedia.org/wiki/Apricot); [Elaeagnus angustifolia](https://en.wikipedia.org/wiki/Elaeagnus_angustifolia); [Cappadocia](https://en.wikipedia.org/wiki/Cappadocia); [Cappadocia, Wine with Seth](https://www.winewithseth.com/winewiki/cappadocia/).

**Não conferidos (todos [C]):** olmo e tília nos canais; tulipas perto de Haarlem; madake; niwaki só em jardim; Somei-yoshino; ipê sem folhas; palmeira-de-cera andina; araucária na Mantiqueira; café sem terraço; tykky; faia, bordo, genciana, arnica, vinha e pomar nos Alpes; plátano, alepo, vinha em taça e *restanques* na Provença; sumagre, pomar e muros de pedra na Nova Inglaterra; vinha rasteira, pombais e o álamo de copa aberta na Capadócia.
