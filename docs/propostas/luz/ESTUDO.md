# Luz e iluminação do tabuleiro: estudo e as duas primeiras ondas

Dezembro de 2026. Pedido do Roger: avaliar a luz e a iluminação do tabuleiro, o efeito do sol de dia e o das luzes das casas e dos demais elementos à noite, pensando em beleza visual sem pesar demais o jogo. Este documento mede o que o jogo mostra hoje, diz o que está errado e por quê, propõe o que mudar em ondas (com o custo de cada uma) e registra o que a primeira onda já fez.

## Resumo

A luz do jogo tinha quatro defeitos, todos visíveis nas capturas e nos números:

1. **De dia, a sombra do sol não tinha forma.** No zoom em que se joga, a sombra de cada casa era uma mancha escura no chão da vila, sem o desenho da casa. O mapa de sombra (2048 texels na Alta) cobria a vista inteira, com o mar em volta, e ainda era borrado em 1,6 texel: o borrão tinha metade da largura de uma casa.
2. **A noite era o dia com um filtro azul.** A luminância média da cena à noite ficava em 0,33 (de 0 a 1), contra 0,5 de dia, com **nenhum** pixel abaixo de 0,08 em nenhum dos nove temas. Não havia escuro. As janelas acendiam, mas sobre um fundo de azul médio, e a luz dos lampiões lavava a vila inteira por igual, sem poças nem vãos.
3. **Só as casas tinham luz.** Barcos, carroças e cais ficavam apagados, e a água não refletia nada do que estava aceso na margem.
4. **O entorno era a maior mancha clara da noite.** A areia, a chapada e o pergaminho em volta do tabuleiro (Egito, Brasil, Provença, Capadócia) ficavam num cinza claro, mais claro que o próprio chão das peças, e o mar dos outros temas num azul médio.

A hora dourada tinha um quinto defeito, menor: o sol ficava na mesma altura do dia (32°), então a sombra não era mais comprida, e com a sombra em mancha a hora perdia justo o que tem de mais bonito.

O que proponho, em três ondas (detalhe em "Propostas em ondas"):

- **Onda 1, a luz que já existe, bem usada (feita neste PR):** sombra do sol ajustada ao tabuleiro, hora dourada com o sol mais baixo, noite funda, poça de luz à porta de cada casa, brilho em volta das janelas, reflexo das luzes na água, lanternas nos barcos e nas carroças, entorno escuro à noite. Custo medido com 300 peças: os mesmos draw calls, +0,07% de triângulos, nenhum programa de shader e nenhuma textura a mais; três leituras de textura na água e uma potência no pós.
- **Onda 2, as luzes de cada lugar (feita em seguida, PR próprio):** lampião de rua por tema, como dado (o lampião de óleo de Amsterdã, o braseiro do Nilo, a lanterna de papel de Edo, o lampião de braço das Minas, a tocha nórdica), o facho do farol, a fogueira da praça, o vigia com lanterna, os marcos e o Centro acesos.
- **Onda 3, o que pede GPU de verdade ou decisão de arte:** entardecer e amanhecer recalibrados, lua e estrelas no mar, sombra das nuvens mais marcada de dia.

## Como o estudo foi feito

- **O que o jogo mostra:** 45 capturas da `main` (os nove temas, a mesma partida, `seed=11` com 45 peças, Alta, por software) de dia, na hora dourada e à noite, na vista de jogo e na vila de perto, e as mesmas 45 com a mudança. As pranchas de antes e depois estão em `pranchas/`.
- **Medidas:** de cada captura, na faixa central (onde fica a ilha), a luminância média, o desvio (o contraste de valor), os percentis 5 e 95, a parte estourada (acima de 0,97) e a parte escura (abaixo de 0,08). São números simples, que servem para comparar o antes com o depois e um tema com outro, não para dizer se a imagem é bonita: isso se vê nas pranchas.
- **Limites:** as capturas são por software (SwiftShader, WebGL2). Servem para forma, cor e valor; **o tempo de quadro não foi medido** e fica para a GPU do Roger (`#bench`). O custo aqui é contado em draw calls, triângulos, programas de shader e leituras de textura.

## Como o jogo ilumina hoje

- **Sol e céu por hora.** Cada hora (amanhecer, dia, hora dourada, entardecer, noite) tem um sol (cor, força, direção), um céu de ambiente e uma névoa (`skyFor` em `world.ts`). Por cima, o preset de luz (`LUZ`): o de diorama (D58) põe o sol em contraluz lateral e dá mais peso à luz direta. À noite o "sol" é o luar.
- **Sombra.** Na Alta, um mapa só de 2048 texels, guardado e refeito a 4 Hz ou quando a câmera anda; no Ultra, três cascatas de 4096. O filtro é próprio (16 amostras, sem ruído). A Baixa não tem sombra.
- **Janelas.** As casas têm vidros que acendem com a noite, cada um com a sua chance e a sua cor (rodada 3, do Astra). É emissão do material: não ilumina nada em volta.
- **Lampiões.** Não existe luz pontual no jogo (cada uma custaria um passe ou um laço no shader). No lugar, cada casa pinta uma mancha num mapa do chão visto de cima (`groundMap`, 1024 texels, um a cada 0,1 unidade), e todos os materiais somam essa mancha à luz. É barato (uma leitura de textura) e não depende do número de casas.
- **Pós.** Oclusão de ambiente, brilho (bloom) acima de um limiar, gradação por hora (sombra fria, realce quente), vinheta. A Média tem só a gradação; a Baixa, nada.

## Diagnóstico

### 1. De dia: sombra sem forma

O mapa de sombra era centrado na câmera e cobria `0,95 × distância + 2` unidades para cada lado. Com 45 peças, a ilha tem uns 7 de raio e a vista, 17: três quartos do mapa desenhavam mar. Cada texel valia 0,017 unidade e o filtro borrava 1,6 texel para cada lado em 4 amostras: a borda da sombra tinha uns 0,13 de largura, contra uma casa de 0,3. Resultado: a vila de dia tinha o chão manchado de cinza, sem que se visse de que casa era cada sombra (prancha `sombra-dia.jpg`).

### 2. Hora dourada: menos contraste que o dia

| Tema | Dia (média / desvio) | Hora dourada (média / desvio) |
|---|---|---|
| Holanda | 0,48 / 0,135 | 0,40 / 0,111 |
| Oriente | 0,51 / 0,150 | 0,41 / 0,118 |
| Egito | 0,58 / 0,152 | 0,47 / 0,136 |
| Brasil | 0,51 / 0,146 | 0,45 / 0,136 |

A hora dourada era mais escura e mais chapada que o dia em todos os temas. O véu quente é bonito, mas o sol estava a 32°, a mesma altura mínima do dia, e a sombra em mancha tirava o desenho que a luz rasante deveria dar.

### 3. Noite: sem escuro e sem foco

| Tema | Noite antes (média / p5 / p95 / parte escura) |
|---|---|
| Holanda | 0,32 / 0,21 / 0,47 / 0% |
| Egito | 0,34 / 0,23 / 0,53 / 0% |
| Oriente | 0,33 / 0,21 / 0,49 / 0% |
| Brasil | 0,34 / 0,20 / 0,49 / 0% |
| Inverno | 0,40 / 0,24 / 0,67 / 0% |
| Alpes | 0,33 / 0,20 / 0,48 / 0% |
| Provença | 0,35 / 0,21 / 0,57 / 0% |
| Nova Inglaterra | 0,32 / 0,20 / 0,47 / 0% |
| Capadócia | 0,34 / 0,22 / 0,52 / 0% |

Os 5% mais escuros da cena ainda estavam em 0,20: a noite inteira cabia entre 0,2 e 0,5. Três causas:

- **O céu da noite iluminava tudo por igual.** A luz de ambiente valia quase tanto quanto o luar, então o lado de sombra das casas e do relevo era quase tão claro quanto o lado da lua.
- **A poça do lampião ficava embaixo da casa.** A mancha de cada casa era pintada no centro dela, com 0,17 de raio. Numa vila, as manchas se somavam num clarão contínuo, e a parte mais forte ficava escondida sob o telhado.
- **O brilho quase não pegava as janelas.** O limiar do bloom (0,92) é o do dia, para o sol não estourar. À noite só o miolo do vidro mais claro passava.

### 4. Só as casas acendiam

Barcos, cais e carroças não tinham luz nenhuma, e a água ao lado de uma vila acesa era a mesma de um trecho deserto. É o "demais elementos" do pedido, e é onde a noite mais perdia vida.

### 5. O entorno era a maior mancha clara

No Egito, no Brasil, na Provença e na Capadócia, o entorno (areia, capim seco ou pergaminho) à noite era um cinza de 0,36, mais claro que o prado das peças (0,25). O olho ia para a moldura, não para a vila. O mar dos outros temas era mais escuro que isso, mas ainda um azul médio, quase do valor do prado.

## O que a primeira onda fez

Tudo está no preset de luz `estudo`, que passa a ser o padrão. `?luz=diorama` volta à luz de antes, com o mesmo build, para comparar.

| # | Mudança | Como | Custo |
|---|---|---|---|
| L1 | **Sombra ajustada ao tabuleiro** | O mapa de sombra cobre o círculo das peças mais 1 de margem, não a vista inteira; o borrão passa a ser fixo no mundo (0,016) em vez de 1,6 texel | nenhum (o mesmo mapa, menos coisas dentro dele) |
| L2 | **Hora dourada rasante** | Sol a 27° (era 32°), luz direta 15% mais forte, céu um pouco mais frio | nenhum |
| L3 | **Noite funda** | Céu da noite a 62% (era 85%), luar +5%, e uma curva de contraste só da noite no pós: abaixo de um pivô os tons descem, acima sobem | uma potência por pixel no passe de gradação que já existia |
| L4 | **Poça de luz à porta** | A mancha de cada casa cai 0,09 à frente da porta e tem 0,115 de raio (era 0,17, no centro) | nenhum (a mesma pintura no mesmo mapa) |
| L5 | **Brilho das janelas** | À noite o limiar do bloom desce de 0,92 para 0,62 e a força sobe de 0,35 para 0,85; de dia nada muda | nenhum (o bloom já rodava; viraram uniformes) |
| L6 | **Reflexo das luzes na água** | A água lê o mapa das poças um pouco além do ponto, na direção de quem olha, em três alcances, e a ondulação quebra o reflexo em traços | 3 leituras de textura nos pixels de água |
| L7 | **Lanternas de bordo** | Lanterna na proa dos barcos que viajam, no barco do cais e na carroça | ~40 triângulos por barco ou carroça, nos lotes que já existiam |
| L8 | **Entorno ao luar** | A areia, a chapada e o pergaminho escurecem a 55% e esfriam com a noite; o mar escurece a 52%; a laje das casas vazias acompanha (70%), para a grade não marcar no entorno escuro | nenhum (uma multiplicação no material do entorno) |

Um ajuste por tema: no Inverno a poça do lampião vale metade (`Theme.diorama.lamps: 0.5`), porque sobre a neve ela estourava em branco. É dado do tema, como a força do sol de diorama.

O teste de legibilidade (`tests/legibility.ts`) passou a ler a luz da noite nova: prado, mata e plantação continuam distintos nos nove temas (o pior é o Inverno, com ΔE 2,4, o mesmo de antes).

### O que mudou nos números

**Noite, vista de jogo** (média / percentil 5 / percentil 95 / desvio):

| Tema | Antes | Depois | Contraste de valor |
|---|---|---|---|
| Holanda | 0,32 / 0,21 / 0,47 / 0,075 | 0,30 / 0,17 / 0,49 / 0,096 | +28% |
| Egito | 0,34 / 0,23 / 0,53 / 0,087 | 0,33 / 0,19 / 0,56 / 0,112 | +28% |
| Oriente | 0,33 / 0,21 / 0,49 / 0,084 | 0,31 / 0,16 / 0,51 / 0,107 | +27% |
| Brasil | 0,34 / 0,20 / 0,49 / 0,088 | 0,31 / 0,16 / 0,51 / 0,111 | +26% |
| Inverno | 0,40 / 0,24 / 0,67 / 0,129 | 0,39 / 0,20 / 0,65 / 0,145 | +12% |
| Alpes | 0,33 / 0,20 / 0,48 / 0,080 | 0,31 / 0,16 / 0,50 / 0,104 | +29% |
| Provença | 0,35 / 0,21 / 0,57 / 0,102 | 0,33 / 0,16 / 0,58 / 0,126 | +23% |
| Nova Inglaterra | 0,32 / 0,20 / 0,47 / 0,077 | 0,30 / 0,16 / 0,48 / 0,098 | +27% |
| Capadócia | 0,34 / 0,22 / 0,52 / 0,087 | 0,33 / 0,18 / 0,54 / 0,112 | +29% |

O que os números dizem, sem enfeite:

- **A noite ganhou um quarto de contraste** (12% no Inverno, que já era o mais contrastado por causa da neve). O escuro desceu (percentil 5 de 0,21 para 0,17) e o claro subiu um pouco (percentil 95 de 0,50 para 0,52), com a média quase no mesmo lugar.
- **A noite continua legível, não virou preta.** Ainda não há pixel abaixo de 0,08 em nenhum tema, de propósito: é um jogo de encaixar peças, e o terreno precisa ser lido à noite (o teste de legibilidade segue passando). Dá para ir mais fundo, mas aí a decisão é de gosto e de tela, e é do Roger (ver as pendências).
- **Nada estoura.** A parte acima de 0,97 fica em 0,02% ou menos em todos os temas.
- **Na vista de jogo a mudança da noite é moderada; de perto é grande.** Com o zoom aberto, o que se vê é a vila com poças separadas em vez de um clarão e o entorno um pouco mais fundo (`pranchas/noite-1.jpg` a `noite-3.jpg`). Na vila de perto aparecem as poças à porta, o brilho das janelas e os vãos escuros entre as casas (`pranchas/vila-noite-1.jpg` a `vila-noite-3.jpg`), e à beira d'água, o reflexo e as lanternas (`pranchas/agua-e-niveis.jpg`).

**Dia e hora dourada.** A média e o desvio quase não mudam (dia: desvio +0,002 a +0,004; hora dourada: de -0,001 a +0,003), e é o esperado: a quantidade de luz e de sombra é a mesma. O que muda é a FORMA da sombra, que a medida de luminância não vê: em `pranchas/sombra-dia.jpg` e `pranchas/vila-dia.jpg` cada casa passa a ter a sua sombra desenhada no chão, e na hora dourada (`pranchas/dourada-1.jpg` a `dourada-3.jpg`) ela fica mais comprida.

**Média e Baixa.** A Média (sem bloom) ganha a noite funda, as poças e o reflexo; a Baixa (sem pós e sem sombra) ganha as poças, o reflexo, as lanternas e o céu mais escuro, mas não a curva de contraste (`pranchas/agua-e-niveis.jpg`).

**Entardecer e amanhecer** não foram mexidos, fora a sombra com forma (`pranchas/outras-horas.jpg`).

### Custo medido

Teste de carga com 300 peças, Alta, `seed=42`, por software (WebGL2, porque o WebGPU do SwiftShader perde o dispositivo neste contêiner, também na `main`):

| Cena | Draw calls antes → depois | Triângulos antes → depois | Instâncias |
|---|---|---|---|
| Holanda, dia | 119 → 119 | 1.334 mil → 1.335 mil (+0,07%) | 29.146 → 29.146 |
| Holanda, noite | 116 → 119 | 1.320 mil → 1.321 mil (+0,07%) | iguais |
| Provença, dia | 120 → 120 | 1.421 mil → 1.422 mil (+0,07%) | 35.936 → 35.936 |

- Os triângulos a mais são as lanternas (barcos e carroças). O número de draw calls da noite oscila em 3 de uma leitura para outra, com o quadro em que a sombra é refeita; a mudança não cria lote.
- Orçamentos do smoke (61 peças, Alta): 53 programas de shader (teto 61), 156 draw calls (teto 160), 365 mil triângulos (teto 378 mil). Nenhum teto subiu.
- No shader: três leituras do mapa do chão por pixel de água (à noite; de dia o termo é multiplicado por zero, mas as leituras acontecem) e uma potência por pixel no passe de gradação. Nenhuma textura, nenhum passe e nenhum alvo de renderização novo.
- A sombra ajustada desenha MENOS no passe de sombra em tabuleiros pequenos e médios (só o que está dentro do círculo do tabuleiro); em tabuleiro grande, em que a vista cabe dentro dele, o enquadramento é o de antes e só o borrão muda.
- **Não medido:** tempo de quadro em GPU real.

## Propostas em ondas

### Onda 2: as luzes de cada lugar (feita)

Até aqui só o Brasil e o Oriente tinham lampião de estrada, e era o mesmo poste genérico nos dois; fora das janelas, a vila não tinha fonte de luz própria. A onda 2 dá a cada tema a sua luz de rua, como dado do tema (`Theme.streetLight`), esculpida, com a poça dela no mapa do chão:

| Tema | Luz de rua (`kit`) | O que é |
|---|---|---|
| Holanda | `lampiao` | lampião de óleo de quatro vidros em poste de madeira, com o chapéu de chaminé: o das cidades de canal da segunda metade do século XVII, quando Amsterdã ganhou iluminação pública com as lanternas de Jan van der Heyden |
| Egito | `braseiro` | braseiro de barro sobre tripé, fogo aberto |
| Oriente | `andon` | lanterna de papel em poste de cedro, com telhadinho, sobre base de pedra; a lanterna de pedra (`tōrō`), que já existia como enfeite, passou a acender o chão |
| Brasil | `braco` | lampião de ferro de braço, de vidro sextavado, sobre soco de pedra |
| Inverno | `tocha` | tocha em cesto de ferro sobre estaca |
| Alpes | `alpina` | lanterna pendurada num braço de lariço, sob telhadinho de tabuinhas |
| Provença | `ferragem` | lanterna de ferro batido presa a um pilar de calcário |
| Nova Inglaterra | `poste` | poste branco torneado com lanterna de vidro |
| Capadócia | `nicho` | lamparina em nicho escavado num cone de tufo: a luz sai de dentro da rocha |

**Onde entra.** Ao lado do poço da pracinha, em cerca de um terço das ruas de vila, na margem quando a peça de vila tem água (é a que o reflexo da água mostra) e, nos temas de estrada iluminada, ao longo da estrada, de um lado e do outro, mais espaçada que o poste de antes. No máximo três por peça de vila; em média, perto de uma (0,92 a 1,14 conforme o tema). Entre uma poça e outra sobra chão escuro: a vila à noite tem ritmo, e não um clarão. A luz de rua é igual em todas as camadas dos detalhes vivos, porque a poça é pintada uma vez; os detalhes desviam dela.

**O resto da onda.**

- **Poça das luzes que já existiam.** A lanterna de pedra, as fogueiras (a do pastor, as dos marcos e das construções especiais) e o farol passaram a acender o chão. A peça refeita quando o mapa cresce só pinta as luzes novas.
- **Fogueira da praça.** No miolo das vilas grandes (camada 3 dos detalhes), uma fogueira com a roda de pedras ao lado do poço, por chance do tema (0,25 na Holanda a 0,7 no Inverno).
- **Facho do farol.** Dois cones de luz opostos, que giram devagar em volta da lanterna (uma volta em 14 s), só à noite. Somados por cima da imagem antes do antisserrilhado temporal, sem gravar vetor de movimento. Um draw call por farol; a Baixa não tem.
- **Vigia da noite.** Os moradores se recolhem à noite; um a cada quatro agora troca de figura (lanterna numa mão, bastão na outra) e segue a ronda pelas ruas, com a poça de luz andando com ele no chão. Só de perto, como toda a gente da vila.
- **Marcos e Centro acesos.** Braseiros dos dois lados do portal do templo e na capela do Egito, e nas três primeiras eras do Centro dele; par de lanternas de pedra na plataforma do pagode; janela acesa nas cabanas da primeira era dos Alpes e da Provença, e lanternas no mercado coberto da Provença. Os outros marcos já tinham vidro que acende.

**Custo medido** (300 peças, Alta, `seed=42`, WebGL2 por software, com e sem `?luzes=base`):

| Cena | Draw calls sem → com | Triângulos sem → com |
|---|---|---|
| Vista do teste de carga (zoom aberto), Holanda | 119 → 119 | 1.335 mil → 1.335 mil (os enfeites somem de longe) |
| De perto (`zoom=9`), Holanda, noite | 227 → 227 | 2.883 mil → 2.901 mil (+0,61%) |
| De perto, Holanda, dia | 234 → 234 | 2.911 mil → 2.928 mil (+0,61%) |
| De perto, Oriente, noite | 250 → 252 | 2.608 mil → 2.627 mil (+0,72%) |
| Vista de jogo (`zoom=14`), Brasil, noite | 221 → 223 | 2.893 mil → 2.902 mil (+0,34%) |

- Cada luz de rua tem de 140 a 176 triângulos e vai na malha de enfeites da região (`PropLayer`): nove formas, nenhum draw call a mais. A estimativa do estudo era 60 a 90 triângulos por lampião e 2% a 3% no total; a forma esculpida pesa o dobro, mas há menos lampiões do que eu supunha, e o total ficou em menos de 1%.
- Os dois draw calls a mais da noite de perto são o lote do vigia e o do halo dele.
- As poças são texels do mapa do chão que já existia: nenhuma textura, nenhum passe, nenhum programa de shader novo no chão.
- Orçamentos do smoke (61 peças, Alta): 53 programas de shader (teto 61), 158 draw calls (teto 160), 366,5 mil triângulos (teto 378 mil). Nenhum teto subiu.
- **Não medido:** tempo de quadro em GPU real.

**Como conferir.** `?luzes=base` (ou `#luzes=base`) tira só a onda 2, com a luz padrão; `?gallery=prop:luz&theme=<id>&time=night` mostra a luz de rua do tema; `window.__stats.life.watchmen` conta os vigias que estão na rua. Pranchas: `pranchas/luzes-de-rua.jpg` (as nove formas, de noite e de dia), `pranchas/onda2-vila-1.jpg` a `onda2-vila-3.jpg` (a vila à noite, sem e com), `pranchas/onda2-jogo.jpg` (a vista de jogo), `pranchas/onda2-cenas.jpg` (o farol e o vigia) e `pranchas/onda2-marcos.jpg` (o templo, a capela e o pagode).

**O que ficou de fora.** A lanterna de papel nas portas do Oriente (a luz de rua e a de pedra já ocupam o lugar) e o tremor das poças das fogueiras (a poça é parada no mapa do chão; fazê-la tremer pede um termo por pixel de chão, e prefiro medir em GPU real antes).

### Onda 3: o que pede GPU de verdade ou decisão de arte

- **Entardecer e amanhecer.** As duas horas de transição usam luz própria, fora do preset. Vale recalibrá-las com a sombra nova, mas é gosto: prefiro mostrar opções ao Roger.
- **Lua e estrelas no mar.** O mar à noite já reflete a aurora no Inverno; um caminho de luar na água seria o equivalente nos outros temas.
- **Sombra das nuvens de dia.** Existe, mas é fraca. Mais forte dá vida ao zoom aberto e pode cansar de perto.
- **Tempo de quadro.** Nada disto foi medido em GPU real. Peço ao Roger um `#bench` antes e depois quando puder.

### O que não fazer

- **Luz pontual de verdade por casa ou por lampião.** Cada luz entra no laço de todo material; com 200 casas o custo é proibitivo, e o mapa das poças dá 90% do efeito.
- **Sombra das luzes da noite.** Pediria um mapa por fonte.
- **Exposição automática.** Já foi recusada no plano visual (a imagem respira e as paletas dos temas mudam sozinhas).

## Como conferir

- `?luzes=base` (ou `#luzes=base`): tira só a onda 2 (luz de rua, poças novas, fogueira da praça, facho do farol, vigia, luzes dos marcos), com a luz padrão.
- `?luz=diorama` (ou `#luz=diorama`): a luz de antes do estudo, com o mesmo build. `?luz=base`: a de antes da D58.
- `?time=night`, `?time=golden`, `?time=day`; `&zoom=4.5&focus=3` leva à vila; `&focus=4` ao rio.
- `window.__luzPreset('estudo', { night: { ... } })` mexe nos números da noite com a partida aberta (as poças já pintadas não mudam).
- `?valor` mostra a imagem em cinza: é onde se vê que a noite passou a ter escuro.

## Pendências

- Medir o tempo de quadro em GPU real (Alta e Ultra), de dia e à noite.
- **Quão funda deve ser a noite?** Fiquei num meio-termo: mais contraste, sem perder a leitura do terreno. Uma noite mais escura (céu a 50% e curva mais forte) fica mais dramática e mais difícil de jogar. Os números estão todos em `NIGHT_DEEP` (`nightLight.ts`) e dá para provar ao vivo com `__luzPreset`.
- No Ultra e no Cinema a sombra é em cascatas e não mudou; a noite funda vale igual.
- Os dois pontos antigos da noite: o telhado escuro dos Alpes, que se confundia com a mata, e as montanhas do fundo. Nas capturas novas (`pranchas/noite-2.jpg` e `pranchas/vila-noite-2.jpg`) o telhado de ardósia separa da mata, pela borda de luar e pelas janelas acesas, e as montanhas seguem legíveis contra o céu. Vale o Roger conferir na tela dele.
- Trocar o preset com a partida aberta (`__luzPreset`) não refaz as poças já pintadas: para comparar, recarregue com `?luz=diorama`.
- Com a base de maquete (opção "Maquete") a sombra fica como antes: a moldura e a bancada também recebem sombra, e o ajuste ao tabuleiro as cortaria.
