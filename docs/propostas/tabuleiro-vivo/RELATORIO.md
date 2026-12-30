# Tabuleiro vivo: relatório das levas

Pedido do Roger (22/12/2026): "movimentação de pessoas, animais e veículos; tornar rico o cenário, complexo, interessante". Avaliação com sete propostas em https://claude.ai/artifact/5683HwaWEAa8AiLxh2E2Gy. Escolha dele no mesmo dia: "Tudo, em três levas", cada leva com uma chave de volta e com o sim dele antes de publicar.

- **Leva 1:** ruas cheias, viagens com destino e rebanho em marcha (na `main` desde 23/12/2026, PR #303).
- **Leva 2:** o dia da vila e o mundo que responde à jogada (na `main` desde 23/12/2026, PR #306).
- **Leva 3:** ofícios em cadeia e as cenas de cada lugar, a começar pela Holanda.

## Leva 1

### O que mudou

- **Ruas cheias.** Os moradores e os trabalhadores das construções dividiam um teto de 120 vagas: ao abrir uma partida de 300 peças, sobrava 1 morador na Holanda, no Brasil e na Provença. Agora o elenco tem teto próprio (150) e mora perto de onde a câmera olha.
- **Viagens.** Cada morador sai de casa para fazer algo (lavoura, feira, cais, mata, visita, prado), leva a ferramenta, trabalha e volta com a carga. Quase metade sai em grupo de dois ou três. Barcos e veículos vão a uma feira, estação, beira de vila ou ponta da rede, param para carregar, andam pela direita e guardam distância de quem vai à frente. Quem não tem para onde ir (rede de uma peça só) vai de uma ponta à outra e tenta de novo.
- **Rebanho em marcha.** Pastor na frente, até 12 bichos na fila e o cão atrás, de prado em prado. Desviam de árvore, cerca, casa e água, dão a volta na vila e descansam pastando. De noite deitam onde estão. As galinhas correm da frente de quem passa.
- **Leitura de longe.** A auditoria de 22/12 mediu uma pessoa com 2 a 4 pixels na vista de jogo. Gente, bichos, barcos e carroças crescem mais com a câmera afastada, as camisas ficaram mais claras e o que chama o olho passou a ser o grupo e a fila.

### Como foi conferido

`tests/town.ts` joga uma partida de 61 peças em cada tema e simula a vida: ninguém dentro de casa, tronco ou água (limite de 0,5% das amostras; o medido é de até 0,25% para gente e 0,13% para bichos, contando o ponto desenhado e com a pegada dos kits medida por conta própria do teste), ninguém salta de lugar, a rua não fica vazia, cada vaga de lote tem um dono só, e a virada de era não deixa gente dentro das casas novas. O destino de todo barco e carroça é alcançável borda a borda, e nenhum fica preso em 208 nascimentos por tema, no plano e com as casas em níveis. A peça refeita não muda a altura de quem está na via, conversa interrompida não perde o caminho de casa e de noite nenhum rebanho anda.

A primeira revisão do PR #303 achou cinco defeitos que o teste não pegava (barco preso, tronco sem pegada, altura do dique, rebanho à noite, conversa interrompida) e o Centro fora da grade; os seis foram corrigidos, com teste.

### O que ficou de fora

- Não foi medido em placa de vídeo: `vida=base` entrou na série `?bench=chaves` e no `ROTEIRO-RTX.md`.
- O trem ainda troca de sentido na ponta da linha sem manobra, e dois trens em sentidos opostos na mesma linha se atravessam (como antes). Barco ou carroça que espera mais de 14 s atrás de outro passa por ele.
- Ressalvas da segunda revisão, para a leva 2: quem está parado não acompanha o chão que muda de altura até voltar a andar; o portal da estrada fecha o vão, e a gente dá a volta por fora; o barco dá um tranco de até 0,04 em algumas meias-voltas; `Town.spot` desfaz o encaixe fluido duas vezes por bicho.
- As obras de paisagem (viaduto dos Alpes, Muralha) não entram na grade de caminhos: passam por cima do chão de várias peças. O pódio das outras maravilhas entra.
- A forma das figuras é da frente das figuras; chuva, vento e luz têm a delas.

### Como ver

`?vida=base` (ou `#vida=base`) devolve o movimento de antes. Capturas: `__elenco(40)` enche a rua, `__morador(i, zoom)` e `__rebanho(i, zoom)` levam a câmera até alguém.

## Leva 2

### O que mudou

- **O dia da vila.** De manhã, mais da metade de quem está fora trabalha na lavoura, no cais e na mata. Ao meio-dia há feira na praça, na banca ou no prado à beira das casas, com umas 25 a 35 pessoas. À tarde a lida termina; ao entardecer a gente volta para casa com lanterna acesa; de noite só o vigia faz a ronda. A estação muda o elenco: colheita no outono, lenha no inverno, cais no verão.
- **Chuva, neve e areia** esvaziam a rua só onde passam: a frente (PR #301) atravessa o mapa, a gente corre para casa quando ela chega e volta a sair atrás dela. Na neblina ninguém se recolhe.
- **O mundo responde.** Quem está perto para e olha a peça que pousa, e o encaixe que rende festa dá pulinhos. Galinhas e bichos soltos se afastam. Peça com estrada que sai do mapa traz viajantes, que vão se hospedar.
- **Acompanhar alguém.** Clique ou toque numa pessoa, num rebanho, barco ou carroça e a câmera anda com ele. Arrastar o mapa ou jogar uma peça solta.
- **Ressalvas da leva 1.** O portal da estrada deixa passar pelo vão; o barco não dá mais o tranco na meia-volta (limite do teste de 0,08 para 0,03 por quadro); quem está parado acompanha o chão que muda de altura; bicho não descansa mais encostado em mureta. A galinha quase nunca fugia de quem passava (um resto negativo em `wait` escondia quem anda de `Town.passing`); agora ela sai para o lado, também com `?vida=leva1`.

### Como foi conferido

`tests/town-day.ts` percorre o dia em partidas de 61 peças (três temas no `npm test`, os nove com `TOWN_THEME`): parte na lida de manhã, feira cheia, lida que acaba à tarde, lanternas, rua vazia de noite e na chuva, quem olha e quem não olha a peça, viajantes, portal. Os números medidos nos nove temas: 112 a 138 pessoas fora de manhã, 45 a 66% na lida; feira de 20 a 37 (13 no pior caso de 20 sorteios); até 41 a 70 moradores de lanterna na rua ao mesmo tempo ao entardecer, e de 13% (Inverno) a um terço da rua cheia depois que a vila se recolhe; de noite até 4 atrasados; na chuva, de cerca de 130 para até 5; com chuva em meia vila, só essa metade se recolhe. `tests/town.ts` continua valendo, e o clique e o toque que seguem a figura foram conferidos no navegador.

### O que ficou de fora

- A hora do jogo só muda pelo botão: o dia não corre sozinho.
- Não foi medido em placa de vídeo: `vida=leva1` está na série `?bench=chaves` e no `ROTEIRO-RTX.md`.
- As feiras em rua estreita ficam em parte escondidas pelos telhados, conforme o ângulo da câmera.

`?vida=leva1` volta à leva 1. Capturas: `__elenco(8)` algumas vezes e `__feira(6)`.

## Leva 3, Holanda

### O que mudou

- **Barca puxada a cavalo.** O canal que passa por uma vila ganha um caminho de terra batida na margem, que se estende quando o canal cresce. Nele anda o cavalo com o condutor, e a corda puxa a barca de passageiros pelo meio da água. Ela para nas vilas e volta na ponta.
- **Ofícios em cadeia.** O lenhador sai da mata com a tora no ombro e a leva à serraria; a colheita vai em sacos para o moinho; o peixe vai do cais para a feira. A carga se empilha à porta e, quando o monte cresce, sai de carrinho de mão para a feira.
- **Ressalvas da leva 2.** O teste e este relatório contavam lanternas de quem já estava em casa; as faixas foram corrigidas acima, e seguir uma figura com a câmera ganhou teste.

### Como foi conferido

`tests/town-trade.ts`: a regra dos canais contra um oráculo por inundação, a cada jogada de seis partidas; caminho em terra, sem árvore em cima, casado nas emendas, e o resto da peça igual ao de antes; a barca sempre na água, o cavalo sempre em terra e a corda sem esticar demais; as três cargas saem, chegam e são vendidas, e de noite não sobra carga na rua.

A primeira revisão do PR #310 achou três defeitos, corrigidos com teste: os andarilhos antigos voltavam por cima do elenco nos temas sem barca; o caminho dependia do sentido do canal, que muda quando dois se juntam; e o monte de carga não acompanhava a peça refeita.

### O que ficou de fora

- Onde uma casa ou um sítio tapa o caminho, o cavalo desvia; sem desvio curto, o canal fica com o caminho e sem barca (2 de 15 canais em oito partidas de 100 peças, depois de a margem ser aberta com a folga da pegada das plantas).
- O fantasma da peça não mostra o caminho de sirga: ele aparece quando a peça pousa.
- Os outros oito temas: a cena de cada lugar vem um tema por vez.
- Não foi medido em placa de vídeo: `vida=leva2` está na série `?bench=chaves` e no `ROTEIRO-RTX.md`.

`?vida=leva2` volta à leva 2. Capturas: `__barca(0, 3)` e `__oficio('lenha', 0, 1.5)`.

## Leva 3, Egito

### O que mudou

- **Procissão da barca sagrada**, como na Bela Festa de Opet. A barca de ouro sai pela porta do templo nos ombros de oito sacerdotes, com estandartes e incenso à frente, leques de plumas dos dois lados e as oferendas atrás. Vai devagar até a margem do Nilo, para diante da água e volta.
- **A rua responde.** Quem está perto para e olha. De noite e na chuva o cortejo se recolhe.
- **Rebanho (auditoria de 23/12, achado N1).** As ovelhas atravessavam o pomar, porque a copa das macieiras anãs fica na altura delas e não contava como obstáculo; e a fila se amontoava nas passagens. Agora elas dão a volta, e a fila se estica (pares sobrepostos em marcha: de uns 5% para 1%).
- **Sobras da Holanda.** Barco parado também abre passagem para a barca puxada a cavalo (revisão do PR #313).

### Como foi conferido

`tests/town-parade.ts`, em partidas de 100 peças: o caminho acaba na margem, a barca fica sempre sobre os carregadores, ninguém salta nem anda na água, menos de 1% das figuras encosta em alguma coisa, e os outros temas não têm cortejo. A primeira revisão do PR #317 achou gente do cortejo fora do mapa e o cortejo apagado por qualquer desfazer: consertados, com teste (ninguém fora do mapa em 16 partidas; a peça refeita, a virada de era e a peça retirada também são cobradas). Partidas soltas de 40 a 300 peças também tiveram saída, parada no rio e volta.

Custo com 300 peças na Alta (WebGL2 por software, semente 7, contra `?vida=leva2`): de perto do cortejo, 245 contra 234 draw calls e +0,7% de triângulos; no mapa inteiro, +1 draw call.

### O que ficou de fora

- Um cortejo por vez, e só onde há passagem larga do templo ao rio.
- Num aperto, um carregador ainda pode encostar numa planta por instantes.
- Não foi medido em placa de vídeo (mesma chave `vida=leva2` do `ROTEIRO-RTX.md`).

Capturas: `__cortejo(3, 20)`.

## Leva 3, Brasil

### O que mudou

- **Tropa de mulas** (`Theme.drove`), como nas gravuras de Debret e Rugendas. A madrinha vai na frente, com a cabeçada de prata, o penacho e os cincerros; atrás dela, de sete a nove mulas com bruacas de couro ou sacas de café; no fim, o arrieiro a cavalo, de poncho e chapéu largo. Uma por rede de estrada, até três no mapa.
- A tropa cresce com a estrada: nasce com cinco mulas numa estradinha de duas peças e, conforme a estrada aumenta, o arrieiro se atrasa e entra uma mula de cada vez. Quando duas estradas se juntam, fica a tropa mais comprida, e a outra some aos poucos.
- A tropa anda pelas estradas como os outros veículos: tem destino, para nele e volta. Na meia-volta a fila passa por ela mesma, e a mão dela fica longe do meio da estrada para as cargas não se tocarem.
- O carro de boi espera atrás da tropa e não passa por cima dela; quando vem de frente, encosta na beira da estrada.

### Como foi conferido

`tests/town-drove.ts`, em três partidas de 120 peças e 400 segundos cada: a fila sai inteira, ninguém salta nem sai da estrada, o espaço entre as mulas se mantém, nenhuma figura encosta em coisa nenhuma, carro nenhum passa por cima da fila. Dois pontos nasceram do vídeo: com a mão a 0,03 do meio da estrada, as cargas se tocavam em 44% dos encontros da meia-volta, e a 0,044 em nenhum; e o carro que vinha de frente passava espremido contra as mulas, e agora encosta em cerca de 1% dos quadros em que se cruzam, na bifurcação ou na curva.

Custo com 300 peças na Alta (WebGL2 por software, semente 7, contra o mesmo jogo sem a tropa): de perto da estrada dela, de 4 a 8 draw calls a mais e +1,1% de triângulos; no mapa inteiro, de 3 a 6 draw calls e +0,6%. Pacote, já com o PR 326: 2.786 KB cru e 929,5 KB comprimido (tetos de 2.960 e 975).

Partida jogada peça a peça, com a câmera longe: a fila cresce de cinco para até nove mulas sem ninguém saltar e nasce sempre inteira; na junção montada à mão, duas estradas de três peças ficam com uma tropa só, de nove. Com cada defeito reposto (fila que não cresce, que cresce de uma vez, que nasce incompleta, duas tropas na mesma estrada) o teste falha.

`tests/town.ts` recomeça o sorteio em cada tema: sem isso, a tropa do Brasil mudava o que acontecia nos temas seguintes. O bicho parado agora tem dois limites, 25 s ao todo (a vez na fila da saída chega a uns 18 s) e 8 s depois que o pastor se afastou; antes a espera na saída contava como bicho preso.

A segunda revisão achou um degrau: a 60 quadros por segundo, as mulas ficavam paradas em 80% dos quadros e pulavam no seguinte, porque a distância na fila contava da última marca do rastro, e não de onde a madrinha está (`trailAt`). O carro de boi, as carroças e os vagões dos outros temas já tinham o mesmo degrau desde antes. Agora nenhum tem, e o teste mede a tropa e o carro quadro a quadro.

### O que ficou de fora

- Capadócia, defeito que já estava no jogo: em 3 de 24 sorteios do `tests/town.ts` (11, 15 e 22) o rebanho fica amontoado em 3% a 6% dos pares de bichos, para um teto de 2,5%. O sorteio padrão passa.
- Na bifurcação, um carro que vai para outro ramo ainda pode cortar a fila por cerca de um segundo.
- A tropa não descansa num pouso: para na estrada e segue.
- Não foi medido em placa de vídeo (mesma chave `vida=leva2` do `ROTEIRO-RTX.md`).

Capturas: `__tropa(0, 3)`.

## Leva 3, Capadócia

### O que mudou

- **Caravana de camelos** (`Theme.drove`, `kind: 'camelos'`), a da Rota da Seda pela Anatólia, que os caravançarais seljúcidas do tema já pediam. O guia vai na frente, num jumento; atrás, de cinco a sete camelos presos um ao outro pela corda, com panos de kilim, borlas e sinos, tapetes enrolados ou fardos de seda e especiarias; no último, o cameleiro.
- É a mesma fila da tropa do Brasil (`Life.spawnDrove`, `drawDrove`): cresce com a estrada, espera, dá a volta e convive com o carro de boi do mesmo jeito. O campo ganhou `kind`, e os lugares da fila passaram a ter nomes neutros (`lead`, `packA`, `packB`, `rear`).
- O cameleiro senta adiante da corcova para caber no arco do portal da estrada.

### Como foi conferido

`tests/town-drove.ts` roda agora em duas partes, `brasil` e `capadocia`, com as mesmas exigências para as duas filas. Custo com 300 peças na Alta (WebGL2 por software, semente 7, contra a `main`): de perto da estrada dela, de 4 a 8 draw calls a mais e +1,3% de triângulos; no mapa inteiro, 7 draw calls e +0,6%. Pacote: 2.788 KB cru.

### O que ficou de fora

- De longe as figuras crescem até 1,66 vez, e nesse tamanho a cabeça de quem passa entra na pedra do arco do portal. Não se vê de cima.
- A corda é reta entre um camelo e outro: na curva fechada a ponta fica um pouco ao lado do focinho.
- Não foi medido em placa de vídeo (`vida=leva2` do `ROTEIRO-RTX.md`).

## Leva 3, Oriente

### O que mudou

- **Cortejo do daimiô** (`Theme.drove`, `kind: 'daimio'`, `kits/daimio.ts`): a viagem obrigatória dos senhores a Edo, como nas estampas da Tokaido de Hiroshige, na estrada de posta que o tema já tinha. Na frente, dois lanceiros com penacho de plumas; depois, aos pares, os carregadores das caixas de laca com o brasão dourado; um palanquim entre quatro homens; por fim o senhor num cavalo branco, com o guarda-sol vermelho atrás.
- É a mesma fila da tropa e da caravana (`Life.spawnDrove`, `drawDrove`), com gente a pé no lugar dos animais. O lugar do palanquim é um só na fila, e por isso a regra de quem leva o quê passou para `DROVES.packA`.
- **A gente dá passagem** (`Town.makeWay`, em todos os temas): quem está na faixa de um carro, de uma tropa ou de um cortejo passa para o lado mais perto e fica ali até o último passar; quem ia atravessar espera na beira, e com a fila parada passa pelo vão entre uma figura e outra. Antes, as pessoas passavam por dentro da fila. `?vida=leva3` tira.
- Junto vão três acertos pedidos pela revisão do PR #330: a mão da carroça se afasta do meio até 1,6 vez (era 2), o comentário da carroça cita o toldo e o `SISTEMAS.md` explica a distância entre os comboios.

### Como foi conferido

`tests/town-drove.ts` ganhou a parte `oriental`, com as mesmas exigências das outras duas filas: ninguém salta, sai da estrada, atravessa coisas nem encosta em carro.

Quantos moradores ficam por dentro de quem passa na fila, dos que estão ao lado dela: de 26% para 2,2% no Oriente e de 31% para 3,1% no Brasil; na Capadócia, 4,8% (o teste cobra menos de 8%).

Custo com 300 peças na Alta (WebGL2 por software, semente 7, contra a `main`): de perto, 8 draw calls e +1,2% de triângulos; no mapa inteiro, 4 draw calls e +0,6%.

### O que ficou de fora

- Os cedros da beira da estrada escondem parte da fila conforme o ângulo da câmera; nas vilas e nos prados ela aparece inteira.
- De perto o cortejo inteiro cabe debaixo do torii (o teste confere). De longe as figuras crescem, e a ponta das lanças e o guarda-sol entram na travessa.
- Não foi medido em placa de vídeo (`vida=leva2` do `ROTEIRO-RTX.md`).

Capturas: `__tropa(0, 2)`, com `?theme=oriental&seed=3&stress=90`.

## Trem e carroça de longe

Ponto que faltava da segunda auditoria. A 14 de distância a carroça era menor que uma ovelha, e o trem, de teto escuro sobre trilho escuro, sumia entre os pinheiros.

- O veículo do tema cresce mais com a câmera longe (`RAIL_GROW` e `WHEEL_GROW`). No Brasil e na Capadócia o carro de boi fica no tamanho da fila (`CART_GROW`), porque os dois dividem a estrada.
- De longe os rolos de vapor saem mais juntos e fazem um penacho.
- O carro de passageiros tem o teto claro, e a carroça (Holanda, Oriente e Provença) ganhou um toldo de linho sobre arcos, como a huifkar holandesa, aberto atrás com os sacos à mostra. Teto e toldo são da figura e ficam também com `?vida=leva3`.
- A distância entre comboios conta com o comprimento e o tamanho deles (`cartTail`, `NOSE`, `STERN`), e a mão da carroça se afasta do eixo quando ela cresce. Antes disso, com a câmera a 12, em cerca de 17% dos encontros no mesmo sentido o carro de boi estava com a junta dentro do último da fila; agora em nenhum. `tests/town-drove.ts` mede corpo a corpo, de perto e de longe.

Fica de fora: na estrada coberta pelas copas o veículo continua escondido, e nada foi medido em placa de vídeo.

## Passo natural (pedido do Roger, 23/12/2026) e leitura de longe (auditoria)

"Avalie a possibilidade de tornar os movimentos mais naturais." O que parecia mecânico: a gente partia e parava de uma vez, não freava na curva, todos com o passo na mesma fase, corpo rígido, quem esperava ficava imóvel, e pessoas e rebanhos se atravessavam. Barcos e carroças já ganhavam e perdiam velocidade desde a leva 1.

Medido em `tests/town-gait.ts` (61 peças, 80 s, Holanda, Oriente e Provença, somadas; `TOWN_SEED` 20261223, 1 e 2), sem e com o passo natural:

| | antes | agora |
|---|---|---|
| pessoas uma dentro da outra, por mil passos | 16 a 24 | 5 a 7 |
| mudanças bruscas de velocidade, por mil passos | 4,1 a 4,9 | cerca de 1 |
| rebanho dentro de outro (Nova Inglaterra, 400 s, doze sorteios) | até 17 s, em 8 dos 12 | 0 nos 12 |
| destinos alcançados no mesmo tempo | 332 a 409 | 352 a 367 |
| quem para para ver uma peça pousar e para ou parte de tranco, por mil instantes | 19 a 20 | menos de 1 |

Com a ilha inteira na tela (Holanda, 61 peças, 2560 × 1440), a gente deixava de ser desenhada a 22 de distância; agora vai até 36 e as figuras crescem um pouco mais. Numa captura parada e ampliada dão para reconhecer dez coisas que se movem (ovelhas, rebanho em marcha, gado, gente, veleiro, barco com esteira, aves na água, ave em voo, bando de gansos e moinhos), contra cinco antes. Trem, carroça e poeira ainda não se reconhecem.

Conserto que veio junto: o barco parado no meio do rio, à espera de dar a volta, não abria passagem para a barca puxada a cavalo, que passava por cima dele (`Life.drive`). O defeito é da leva 3 e só aparecia em alguns sorteios; `tests/town-trade.ts` o acusa.

Ficou de fora: a gente ainda atravessa a estrada sem olhar para a carroça; gestos novos (sentar, acenar, carregar ao ombro) pedem articulação nas figuras, que é da frente da forma.

## Leva 3, Inverno

### O que mudou

- **Raide dos sámi** (`Theme.drove`, `kind: 'renas'`, `kits/raide.ts`): a fila de renas da mudança de inverno. O guia vai a pé, de cajado, e puxa a primeira pela corda; atrás vêm, uma de cada vez, a rena de arreio bordado e o pulka, o trenó em forma de canoa, com a carga sob peles; e fecha a fila uma rena que puxa um esquiador. Rena e trenó ocupam lugares separados na fila, então o conjunto dobra na curva sem código novo.
- **Pórtico de dragões**: as duas tábuas inclinadas desciam para o meio do vão, soltas, na altura da galhada. Viraram mãos-francesas, do poste à travessa.
- **Passagem da gente**: o espaço que os moradores abrem, e o quanto podem se afastar, crescem com as figuras de longe (`Convoy.size`). Quem está atravessado na faixa quando a fila chega acaba de atravessar, em vez de ficar parado; quem trabalha ali encurta a parada e volta para casa; e onde não há chão livre para a folga inteira a pessoa se encolhe na beira.
- **Cortejo do daimiô**: o guarda-sol baixou 0,002. O teste comparava a altura das figuras com o vão do portal sem somar a altura da estrada nem a base do portal; agora soma, e vale também para as renas.

### Como foi conferido

`tests/town-drove.ts` ganhou a parte `inverno` e passou a medir a gente por dentro da fila também com a câmera longe, em conta separada e com o mesmo limite de 8%. De perto e de longe: Inverno 3,0% e 7,5%, Oriente 1,4% e 4,2%, Brasil 3,7% e 4,8%, Capadócia 3,9% e 4,9%. Antes dos dois últimos acertos da passagem, o Inverno dava 11,4% de longe. O número varia com o sorteio: outras rodadas só de longe deram até 9,3%. O teste cobra também que ninguém suma parado no destino, defeito de uma primeira versão deste acerto.

Custo com 300 peças na Alta (WebGL2 por software, semente 7, contra a versão do PR #333): de perto, 10 draw calls e +1,3% de triângulos; no mapa inteiro, 8 draw calls e +0,3%.

### O que ficou de fora

- Em 0,50% das medidas uma figura passa rente a um de dois pinheiros plantados perto da curva (o teste aceita até 1%).
- Junto do pórtico, onde a passagem é estreita, ainda se vê morador encostar num trenó.
- De longe as figuras crescem, e a galhada entra na travessa do pórtico.
- Não foi medido em placa de vídeo (`vida=leva2` do `ROTEIRO-RTX.md`).

Capturas: `__tropa(0, 2)`, com `?theme=inverno&seed=3&stress=90`.

## Animais que viram em curva (pedido do Roger, 24/12/2026)

O Roger viu bichos girando 180 graus de repente. Medido nas matrizes dos lotes, na versão publicada (100 peças, dois minutos, sete temas): cada bicho do pasto dava de 6 a 13 meias-voltas por minuto (120° ou mais em até 1,5 s), a até 595° por segundo e quase sem sair do lugar; os rebanhos em marcha, 0,5 por minuto; as mulas, renas e camelos dobravam 90° num quadro só; bois e cavalos de carroça, 2 a 3 meias-voltas por minuto. O passo natural (`easyGait`) só tinha cuidado da gente.

**A causa:** toda virada era "chegue ao rumo novo em um terço de segundo", sem teto de velocidade, e o corpo girava em volta do próprio eixo. No pasto cercado, onde o bicho tem um palmo de chão, ele chegava à beira e voltava a toda hora.

**O que mudou:**

- `turning.ts` (`steer`, `spinTo`): o giro tem teto, que cresce com o passo, e ganha e perde força aos poucos. Meia-volta parado leva uns 6 s; andando, uns 3, em curva.
- Pasto: o bicho pasta, escolhe um lugar perto, de preferência adiante, vira devagar, dá uns passos e volta a pastar. A fauna solta anda em curva larga. Quem vira parado troca as patas.
- Rebanho em marcha, cão e pastor: olham para onde o rastro vai, um corpo adiante, e no pasto andam para onde o corpo aponta.
- Estrada: quem puxa faz a meia-volta em arco, de uma mão para a outra; quem segue (mula, rena, camelo, carroça) se alinha com o trecho em que pisa. O trem continua no trilho e vira na estação, como antes.
- Susto: quem está de frente para a peça que pousou vira primeiro e corre depois.
- Gente: meia-volta em cerca de um segundo, e não num estalo.

**Conferido:** `tests/turning.ts` (novo) lê as matrizes dos lotes. Na versão de antes ele conta 569 meias-voltas bruscas no pasto da Holanda em 90 s; agora, nenhuma, no gado, na fauna, nas filas e nas carroças dos nove temas, e o giro mais rápido do gado é de 84° por segundo. O cão do pastor, mais ágil, ainda se vira em pouco mais de um segundo de vez em quando. Cobra também que o pasto siga vivo: todos trocam de lugar e pastam cerca de metade do tempo.

O cortejo do Egito tinha um defeito que apareceu aqui: em algumas rotas, qualquer peça nova o fazia sumir, porque a linha do caminho roça a quina de uma célula fechada. `Step.brushed` guarda isso no traçado.

**Fora:** a locomotiva inverte o sentido num quadro na ponta da linha. Não há chave de volta: é conserto. Captura: `__pasto(i, zoom)`.

## Leva 3, Alpes

### O que mudou

- **Désalpe** (`Theme.fete`, `fete.ts`, `kits/desalpe.ts`): a descida das vacas enfeitadas. O trem dos Alpes ocupa a borda da estrada, então a fila de carga dos outros temas não serve ali; a cena sai do rebanho em marcha. Um dos rebanhos, um por vez no mapa, vai em ordem: o pastor de bredzon, a vaca-guia de coroa de flores, fitas e sino grande, cinco vacas de grinalda e sino menor, a mula com o tacho de cobre emborcado e os queijos, a moça de saia vermelha com a cesta de flores, e o cão. Pastam e marcham como os outros rebanhos, e à noite deitam.
- **Ordem na saída do pasto**: quem vem depois segue pastando até os da frente passarem, entra na fila só quando há lugar e contorna os outros. Na primeira versão, sem isso, a guia ficava atrás de alguma vaca em 44% da marcha.
- **Fila que se estica de longe**: os bichos são desenhados maiores com a câmera afastada, e com a distância fixa um entrava no outro em 17% das medidas.
- **Caminho à vista**: a festa nasce e, enquanto houver escolha, anda em campo aberto, fora da lavoura alta, da mata e do meio das casas. Ela tem lugar guardado entre os rebanhos: no mapa grande os outros chegavam antes, ocupavam as vagas e ela não nascia. No mapa pequeno em que ela não acha caminho, o lugar volta a ser dos outros até a próxima peça.
- A primeira coroa da guia era um pinheirinho com flores, como em algumas fotografias, e lia como árvore de Natal. Virou um leque de flores, de chifre a chifre.

- **Quem trabalha parado barra o caminho** (visto no filme da cena): a grade de passagem deixava de fora toda gente da decoração, e a fila de vacas passava por dentro da lavadeira na margem. Agora a lavadeira, o pescador, o lenhador e quem planta fecham a célula deles, em todos os temas; quem leva sacos vai e volta e não barra. O bicho também só escolhe lugar de pastar com a linha livre até o pastor (`WalkGrid.sees`), porque é por ela que volta à fila.
- **Barca puxada da Holanda**: na abertura do mapa ela podia nascer por dentro de um barco que passava. Espera a água livre para aparecer.

### Como foi conferido

`tests/town-fete.ts` (novo): cinco partidas de 100 peças, 4 minutos cada, com a câmera perto e longe. A fila está na ordem em 100% da marcha, um corpo entra no outro em 0,4% das medidas de perto e 1,6% de longe (limites de 1,5% e 5%), ninguém salta de lugar, há um só rebanho em festa por vez e ele está em cena quase o tempo todo. Os corpos são medidos nos vértices dos kits na altura das pernas e nas matrizes dos lotes, não pela conta do jogo. Nos outros temas nada muda.

Custo com 300 peças na Alta (WebGL2 por software, semente 7, contra a main `c90ac55b`): no mapa inteiro, 10 draw calls e +0,1% de triângulos; de perto, junto do rebanho, de 5 a 10 draw calls e +0,2%.

### O que ficou de fora

- Ao sair do pasto e de longe ainda se vê um bicho encostar no outro.
- Sem peça de campo aberto perto da câmera não há festa.
- Os sinos não têm som próprio, e a festa não depende da estação.
- Não foi medido em placa de vídeo (`vida=leva2` do `ROTEIRO-RTX.md`).
- Do PR da fila de renas: quem está na feira fica onde está quando a fila passa, de propósito; quem chega ao destino junto com a fila às vezes volta em menos de um segundo.

Capturas: `__rebanho(i, 1.5)` no rebanho que devolver `fete: true`, com `?theme=chamonix&seed=7&stress=90`.

## Leva 3, Provença

### O que mudou

- **Transumância** (`Theme.fete`, `kind: 'transumancia'`, `kits/transumancia.ts`): a subida das ovelhas da Crau para os Alpes, em junho. Vão o pastor de capa de burel, chapéu preto e cajado; dois menons, os bodes castrados do Rove de chifres compridos e chocalho na coleira de madeira; dois floucats, os carneiros com tufos de lã tingida no lombo; catorze ovelhas em três fileiras, com a marca de tinta do dono; o burro cinza com os cordeiros nos cestos; o ajudante de faixa vermelha, com um cordeiro nos ombros; e o cão.
- **`FETES`** (`fete.ts`): a festa deixou de ser uma tabela só. Cada tipo diz a ordem, os lugares, o nome na câmera que segue e se descansa em fila.
- **Rebanho grande que não se desfaz**: com 20 bichos entrando um a um no rastro, a fila só ficava completa em 22% da marcha de perto e em 2% de longe. Agora ela nasce formada, descansa em fila e escolhe um prado longe: 81% e 85% (os números de hoje estão na seção da Nova Inglaterra). Na volta do descanso o pastor não passa por dentro dela. Os Alpes ganham o nascer em fila e o prado longe (83% e 67%), e as vacas seguem pastando espalhadas.
- **Ninguém passa ao lado de quem ficou para trás**: a carga e o ajudante ultrapassavam as ovelhas das fileiras de fora. A fila ficava fora da ordem em 12% da marcha, de longe.

### Como foi conferido

`tests/town-fete.ts` roda uma vez por tema (`chamonix`, `provenca`) e passa a cobrar a fila completa em mais da metade da marcha. Na Provença: ordem certa em 100%, um corpo dentro do outro em 0,35% das medidas de perto e 1,2% de longe, e nenhum salto. Por cima de quem trabalha parado, nenhum corpo de perto e 7 em 115 mil de longe.

A revisão achou que o rastro do pastor era cortado em 150 pontos: de longe, com a fila esticada, o burro e o ajudante caíam os dois na ponta dele e andavam um dentro do outro em 43% da marcha. O rastro agora vai até o último da fila (0,3%). Achou também que, desfeita uma peça sob a fila parada, os últimos ficavam no ar: o rebanho sai de cena. Os dois casos entraram no teste, que falha com cada defeito reposto.

Custo com 300 peças na Alta (WebGL2 por software, semente 7, contra a main `92f420f4`, mediana de nove amostras): no mapa inteiro, 7 draw calls e +0,3% de triângulos; de perto, junto do rebanho, 6 draw calls e +0,8%. No quadro mais pesado de cada lado, que é o que refaz a sombra, a diferença de perto foi de 22 draw calls e 10%, com uma amostra só de cada. O pacote cresce 6 KB (2 KB comprimido).

### O que ficou de fora

- Uma ovelha da fila às vezes encosta numa que pasta no caminho (0,7% das medidas na Provença). Fechar a célula do bicho de pasto resolvia isso, mas estreitava os caminhos dos outros temas e travava rebanhos nos Alpes.
- Os chocalhos não têm som, e a cena não depende da estação.
- Não foi medido em placa de vídeo (`vida=leva2` do `ROTEIRO-RTX.md`).

Fontes: [La transhumance, Aouste à cœur](https://aouste-a-coeur.fr/la-transhumance/), [Ministério da Cultura da França, as práticas da transumância](https://www.culture.gouv.fr/Media/Medias-creation-rapide/Les-pratiques-et-savoir-faire-de-la-transhumance-en-France.pdf) e [Provence 7](https://www.provence7.com/portails/traditions/transhumance/). Os cordeiros nos cestos, a capa do pastor, o nome menon e a coleira de madeira não foram confirmados nelas: vêm do que se conhece do costume, sem fonte conferida.

Capturas: `__rebanho(i, 1.8)` no rebanho que devolver `fete: true` e `formed: true`, com `?theme=provenca&seed=7&stress=90`.

## Leva 3, Nova Inglaterra

### O que mudou

- **Perus para o mercado** (`Theme.fete`, `kind: 'perus'`, `kits/perus.ts`): antes do trem, os sítios de Vermont juntavam os perus no outono e os tocavam a pé até Boston. Vão o tropeiro de camisolão azul, chapéu preto e vara comprida com uma tira de pano; o peru velho de leque aberto e sino no peito; 21 perus bronzeados, pardos e brancos em três fileiras; o cavalo com os sacos de milho; o menino de chapéu de palha, com o embornal e um punhado de milho na mão; e o cão.
- **Passo e fileira da festa** (`Fete.long`, `lane`): a distância entre os bichos saía do rebanho do tema, que ali é de vacas. O bando de bicho miúdo diz a dele. Nos Alpes e na Provença a meia largura da fileira, na hora de entrar na fila, passou de 0,037 para 0,0374, a mesma usada na marcha.
- **Peça desfeita sob o pasto** (sobra da revisão da Provença): só o rastro da fila em marcha era conferido. Agora o chão de cada bicho e o do cão também são, em qualquer rebanho, e quem perdeu o chão sai de cena com os outros.
- **O pastor já não se arrasta à toa** (vale também para os Alpes e a Provença): ele lia o comprimento da fila como atraso. No chão estreito as três fileiras viram uma, a fila cresce com todos no lugar, e ele andava a 30% do passo, com a fila num anda e para. Agora conta o maior buraco entre um bicho e o seguinte (`Town.gap`). No rebanho grande, enquanto há quem entre na fila, vai a 80%.
- **Bicho que ficava plantado**: quem parava para esperar dentro de uma pedra ou de um muro sai para o chão livre mais perto, e quem anda empurrado pelos vizinhos sem se aproximar do lugar por 3 segundos deixa de desviar deles.

### Como foi conferido

`tests/town-fete.ts` ganha a parte `novainglaterra`, um teto para o comprimento do bando na fila (1,35 vezes o do desenho de perto e 1,43 de longe; o teto é 1,7) e quatro casos de peça desfeita: sob a fila, sob um bicho da festa que pasta, sob um rebanho comum e só sob o cão. Fila completa em 92% da marcha de perto e 54% de longe (88% e 55% sem o conserto do pastor), sempre em ordem; um corpo dentro do outro em 0,34% das medidas de perto e 1,8% de longe. **Na Provença o conserto tem um preço com a câmera longe:** o pastor que se arrastava dava tempo de todos entrarem, e a fila completa cai de 91% para 64% da marcha (de perto, 84%). O piso do teste é 50%. Medi cinco ritmos para ele e nenhum recupera isso; o de 80% é o que deixa menos bicho parado e menos marcha arrastada. A primeira versão dava 1,97% de perto, porque a cauda baixa de um entrava no peito do que vinha atrás: a cauda encurtou e a fileira abriu.

`tests/town.ts` ganha quatro sorteios fixos, e cada um falha quando se desfaz o conserto dele: Nova Inglaterra 3 (a saída da pedra), Nova Inglaterra 11 e Provença 1 (o buraco da fila), Provença 5 (quem anda sem se aproximar). Fora da lista, nos sorteios 2, 8, 11 e 12 dos dois temas, só a Provença 12 falha: pastor devagar em 16% da marcha, para um teto de 12%. Duas medidas dele mudaram só para quem está na fila em festa, porque o teste supunha um rebanho de até 12: a distância até o pastor aceita o comprimento da fila (até 1,67 com a câmera no mais longe; o bicho solto segue em 1,3), e o bicho parado longe do pastor conta pelo relógio de 25 s, não pelo de 8 s, já que o último da fila está sempre longe. Sobra de antes: nos Alpes, o sorteio 3 ainda passa cinco vezes por dentro de quem trabalha parado, na main também.

A revisão achou que o cão ficava de fora da conferência e andava no ar por cerca de um segundo, e que os casos novos do teste não rodavam na Nova Inglaterra nem na Provença. Os dois foram corrigidos, e cada defeito reposto (sem a conferência, só no rebanho em festa, sem o cão) derruba o teste no caso certo. Ela viu também os perus quase pretos na partida: as cores clarearam para o bronze.

Custo com 300 peças na Alta (WebGL2 por software, semente 7, contra a main `92f420f4`, mediana de nove amostras): no mapa inteiro, 6 draw calls e +0,3% de triângulos; de perto, junto do bando, 1 draw call e −0,2%, porque os perus tomam o lugar de um rebanho de vacas. No quadro mais pesado de cada lado, que é o que refaz a sombra, a diferença de perto foi de 9 draw calls e −0,4%.

### O que ficou de fora

- O sino não tem som. O carroção coberto que ia junto não cabe no prado: o milho vai no cavalo.
- O pouso do bando nas árvores ao anoitecer, que as fontes contam, não foi feito.
- A cor dos perus e a idade de quem tocava o bando não aparecem nas fontes: são escolha de desenho.
- Não foi medido em placa de vídeo (`vida=leva2` do `ROTEIRO-RTX.md`).

Fontes: [Vermont Historical Society, Turkey Drives in Vermont History](https://vermonthistory.org/turkey-drives-vermont-history), [VTDigger](https://vtdigger.org/2016/11/20/turkey-drives-1800s-version-farm-table/), [Exeter Historical Society](https://www.exeterhistory.org/historically-speaking/turkey-drives) e [American Heritage, When Turkeys Walked](https://www.americanheritage.com/when-turkeys-walked).

Capturas: `__rebanho(i, 1.8)` no rebanho que devolver `fete: true` e `formed: true`, com `?theme=novainglaterra&seed=7&stress=90`.

## Terceira auditoria (25/12/2026)

### O que mudou

- **Vapor do trem:** os discos brancos viram um penacho de volutas, em todas as locomotivas (`fx.ts`; `?ar=base` volta).
- **Egito:** santuário e dossel maiores, de véu e linho brancos, colares e leques maiores; o caminho do cortejo pesa mais o trecho sob árvores e prefere o aberto (`shaded`, `parade.ts`).
- **Oriente:** os cedros da estrada ficam em grupos soltos, porque a fila sumia atrás deles; o palanquim ganha guarda-sol e as caixas alternam encarnado e preto.
- **Alpes:** coroa, grinaldas e sinos maiores.
- **Vida legível na vista de jogo** (`clearLife`, `?vida=leva4` tira) e **convite às cenas** (`ui/scenes.ts`): regra em `docs/SISTEMAS.md`.

### Como foi conferido

Capturas de 2560×1440 na vista de jogo, contadas às cegas pelo revisor, com a imagem ampliada: 49 figuras ou grupos na Holanda (semente 7, 120 peças) e 43 no Oriente (semente 3, 90 peças). Sem ampliar, ele estima perto da metade. A barca puxada a cavalo ainda não se lê como cena de longe: por isso o convite.

O convite foi aberto numa partida salva de verdade nos Alpes, com o clique, a câmera, o caderno e o modo foto. `tests/scenes.ts` cobre o tempo do convite, a cena vista e a lista guardada; `tests/hud-text.ts`, o aviso clicado antes da hora.

Custo com 300 peças na Alta (WebGL2 por software, semente 7, contra a main `c1b72fc1`, mediana de nove amostras, Holanda e Oriente): no mapa inteiro, os mesmos draw calls e de −0,3% a +0,03% de triângulos; de perto, no centro do mapa, um draw call a mais ou a menos e de −0,4% a +0,5%.

### O que ficou de fora

- Medida em placa de vídeo (`vida=leva4` do `ROTEIRO-RTX.md`).
- Os sons das cenas foram conferidos só no grafo de áudio; ninguém os ouviu.
- Na semente 4 do Egito a mata ainda cobre parte do caminho do cortejo.

## Quarta auditoria (30/12/2026)

### O que mudou

- **Trens do Brasil, da Provença e da Nova Inglaterra** (`Theme.railway.min`, de `[4, 3]` para `[3, 3]`). O auditor não os achou. Eles existem, mas chegam tarde. Em 16 partidas simuladas do Clássico, com as regras do Brasil:

| Exigência | Trem na partida, melhor lance | Trem, emendando estradas | Jogadas com tropa de mulas na rua, da era III em diante (melhor lance) |
|---|---|---|---|
| `[4, 3]` (antes) | 7 de 16 | 14 de 16 | 613 |
| `[3, 3]` (agora) | 9 de 16 | 15 de 16 | 588 |
| `[3, 2]` | 13 de 16 | 16 de 16 | 240 |

  Com `[3, 2]` o trem viria mais, mas toda estrada de duas peças viraria trilho na última era e a tropa, que o Roger aprovou, quase sumiria do jogo.

- **Roupa da gente:** de duas a seis das dez camisas, conforme o tema, quase não diferiam do chão (pastéis e linho). De longe, cada uma guarda o matiz e ganha força até se destacar (`dyes.ts`, `?vida=leva5` tira).
- **Tropa de mulas:** sacas claras e manta vermelha, porque couro, juta e palha tinham a cor do calçamento. A cor da manta é escolha de desenho, sem fonte.

### O que ficou de fora

- As figuras não cresceram: na vista de jogo já têm quase meia altura de casa.
- A câmera olha quase de cima, e o que mais se vê da pessoa é o chapéu. A cor dele fica com a frente que refaz as pessoas.
- Medida em placa de vídeo (`vida=leva5` do `ROTEIRO-RTX.md`); a mudança é só de cor.

**Carregador fora do mapa** (achado da frente de otimização, 30/12/2026): com a câmera longe a fila do cortejo cresce até 3,4 vezes, mas o caminho só era conferido no tamanho de perto. Em quatro mapas de 100 peças (sementes 3, 7, 12 e 21, 60 caminhos cada), 8, 4, 46 e 10 caminhos deixavam o varal passar da beira em algum tamanho. Agora o caminho guarda o maior tamanho que cabe (`Procession.roomy`) e a fila para de crescer ali; nos mesmos 240 caminhos, nenhum ponto fora. Entre dois caminhos bons, a procissão agora prefere o que a deixa crescer, isto é, o mais longe da beira. Sobra um caso curto: quem desfaz uma peça vizinha com a câmera longe pode ver um carregador fora do mapa por cerca de um segundo, enquanto a fila encolhe. `tests/town-parade.ts` desenha a fila de longe e cobra.
