# Jogabilidade: plano J1 a J5, a J1 e a rodada 2

O [plano](PLANO.md) parte de uma partida jogada pelo mouse e pelo teclado (não por `?auto`) e ordena cinco rodadas: atritos da primeira partida (J1), o que a jogada conta (J2), ensinar no mapa (J3), progressão e Almanaque (J4) e segredos causados por quem joga (J5, sobre o #137).

A J1 está nesta branch: a primeira visita abre no tabuleiro, a linha do recorde só aparece quando há recorde de outra partida, o desfazer mantém a câmera e devolve o recorde batido, a tecla `C` enquadra a ilha, o "Onde encaixa" traz as sugestões à vista, o placar final reabre e a etiqueta do fantasma diz "cumpre missão" e "+N peças". Nada muda em regra, pontuação ou replay (sem `SAVE_VERSION` novo); o valor de `best.<modo>.<tema>` ganhou `prev` e `prevSeed`, opcionais.

Conferido com `npm run check` (teste novo `tests/record.ts`), com o smoke nos casos WebGL2 (os de WebGPU perdem o dispositivo neste contêiner, também na `main`) e no navegador, por capturas. Não foi conferido em GPU de verdade nem no toque.

![Antes e depois da J1](j1.jpg)

## Rodada 2: J2.2, J2.5 e J2.6

O Roger aprovou o plano em 30/11. A rodada 2 são os três itens pequenos da J2, na mesma branch.

- **J2.2 Missão com progresso.** O estandarte da missão de grupo mostra `5/7` no lugar de `7+` (e `5/=7` no tamanho exato). O cartão fechado das missões mostra a mais perto de terminar e quantas mais há ("Alameda 5/7" e "+2"); aberto, volta a dizer "3 missões".
- **J2.5 Última peça.** Com uma peça na pilha (a que está na mão), o rótulo do contador vira "última", o contador pulsa devagar e um aviso diz de onde vêm mais peças: das missões, se houver alguma ativa, ou de cercar uma peça. Na Partida rápida, em que nada devolve peça, o aviso só diz "Última peça da pilha.". O plano pedia também o contador vermelho com 5 peças ou menos e a dica sobre como ganhar peças: os dois já existiam (`.stack-count.low` e a dica "Pilha acabando"), e o plano foi corrigido.
- **J2.6 Seta para a sugestão.** A sugestão do "Onde encaixa" que sai da janela (ou cai na faixa em que a etiqueta não cabe) vira uma seta perto da borda, com a posição no ranking e os pontos. A seta desvia dos cartões do HUD, e o clique leva a câmera até a casa.

Nada muda em regra, pontuação, replay ou save. O texto das missões, o aviso e a conta da seta ficam em `src/ui/questText.ts`, puro, com o teste `tests/hud-text.ts` no `npm test`.

Conferido com `npm run check` e no navegador (WebGL2 por software), jogando pelo mouse e lendo o DOM. Não foi conferido em GPU de verdade nem no toque.

![Rodada 2: o cartão com a missão mais perto de terminar, as setas das sugestões fora da janela (antes e depois de clicar na 1ª) e o contador da última peça](j2.jpg)

## Rodada 3, item J2.1: etiqueta do fantasma em duas linhas

A etiqueta do fantasma passou a dizer de onde vêm os pontos e separou o que é paisagem. Em cima: o total, "perfeito" ou a contagem das bordas, as interações e o que já havia (missão, peças, água, rota, frete). Embaixo, em tom menor: as vizinhas que sobem ou crescem. Exemplos lidos numa partida pelo mouse: "+10 · 1 borda" com "1 sobe", "+25 · 2 bordas · 1 interação" com "2 sobem" e "+110 · perfeito · cumpre missão · +6 peças" com "2 sobem".

Diferença para o plano: com o encaixe perfeito a contagem das bordas sai, porque a etiqueta chegava a 388 px de largura e cobria o mapa. Na Terra contínua a linha de cima segue só com o total e "fecha", como antes. A etiqueta cresce para cima, então a ponta dela fica no mesmo lugar.

## Rodada 3, item J2.3: câmera que acompanha a ilha

Depois de cada jogada a câmera desliza o mínimo para a peça que assentou e as casas vazias em volta dela ficarem na parte livre da tela (fora dos cartões e da borda da janela). Ela não muda o zoom, o giro nem a inclinação. Com tudo à vista, não se mexe. De perto, quando a peça e as vizinhas não cabem juntas, vale só a peça.

- **Trégua:** depois de um gesto de câmera (arrastar, roda, giro, teclas, clique no minimapa) ela espera 6 segundos antes de voltar a se mexer sozinha.
- **Opção:** "Câmera acompanha a ilha" em Aa, ligada por padrão (a recomendação do plano). `?segue=0` desliga para capturas.

Medido no navegador por software, a 1440×860, com o zoom bem fechado e a jogada sempre na casa mais perto da borda: com a opção ligada a câmera deslizou entre 39 e 106 px por jogada; com um gesto colado no clique, 0 px nas 6 jogadas; com `?segue=0`, 0 px nas 6. Não foi sentido em mãos de verdade nem em GPU real: o tempo da trégua é um palpite a calibrar jogando.

## Rodada 3, item J2.4: avisos em fila

Antes, o quarto aviso derrubava o mais antigo. Agora:

- **Fila:** no máximo dois avisos à vista. Os outros esperam a vez, em ordem, e nenhum é derrubado. Com dois ou mais esperando, o que entra fica menos tempo, para a fila não atrasar o aviso.
- **Mesma jogada, um cartão:** os avisos pedidos no mesmo passo (o resumo da jogada, a peça descartada, a peça especial, a última peça) saem num cartão só, de várias linhas.
- **Cartão que espera o clique:** peça especial liberada, monumento e recorde ficam num cartão com "Entendi", que junta as linhas e não some sozinho.
- **Achado no caminho:** com "Menos movimento" ligado (ou a preferência do sistema), todo aviso ficava invisível: a animação de 3,2 s virava 0,01 ms e parava no último quadro, com opacidade 0. O mesmo valia para os números que sobem da jogada. Os dois agora ficam à vista. Medido no navegador: opacidade 0 antes, 1 depois.

Conferido no navegador: sete avisos pedidos um a um saíram os sete, na ordem, com no máximo dois à vista; três no mesmo passo viraram um cartão de três linhas; o cartão de duas linhas ainda estava lá 9 s depois e saiu no clique. O gancho `window.__toasts()` mostra pedidos, mostrados e a ordem.

Diferença para o plano: o cartão que espera o clique não ocupa uma das duas vagas da fila; se ocupasse, dois deles parariam os avisos comuns.

## Rodada 4, primeira parte: J3.2, J3.3 e J3.5

- **J3.2 Ritmo das dicas.** Sai no máximo uma dica a cada três jogadas, e nunca duas na mesma jogada. Quando várias pedem a vez, sai a de maior prioridade. As de perigo (a peça de rio ou trilho que não encaixa em qualquer lugar, a pilha acabando) furam a fila e esperam só uma jogada. A dica comum que esperar mais de três jogadas desiste sem contar como vista e volta quando o assunto acontecer de novo: uma dica sobre a jogada de cinco lances atrás não ensina. A dica que fala de um cartão aparece ao lado dele, com uma ponta: a da missão acima do cartão das missões, as da pilha à esquerda dela e a da era abaixo do placar.
- **J3.3 Dicas vistas.** A ajuda ganhou a aba "Dicas", com as que já apareceram. O texto de cada dica passou a morar num lugar só (`src/ui/tipText.ts`), que serve o jogo e a aba.
- **J3.5 Linha da era.** O placar diz só "Era II · Vila mercante". O modo, a estação e os pontos que faltam para a próxima era ficam na dica de contexto da linha (passar o mouse). Nos modos sem eras a linha mostra o modo.

Medido numa primeira visita, em 30 jogadas pelo mouse (semente 11): saíram 8 dicas, nas jogadas 0, 3, 6, 7, 10, 13, 16 e 19. A da jogada 7 é a de perigo (rio e trilho), uma jogada depois da anterior. Três vieram ancoradas (missão, pilha, era). Antes, as mesmas dicas saíam em fila, uma atrás da outra, a cada 11 segundos.

Diferenças para o plano: a fila tem prazo (a dica comum desiste depois de três jogadas), o que o plano não pedia; e as dicas sem cartão próprio (encaixe perfeito, interação, sítio) continuam embaixo, no meio, sem âncora no mapa.

Nada muda em regra, pontuação, replay ou save. Conferido com `npm run check` (testes em `tests/record.ts` e `tests/hud-text.ts`) e no navegador por software. O `smoke` passou a ler o modo em `#era[data-mode]`, porque a linha não o mostra mais.

## Rodada 4, segunda parte: J3.1 e J3.4

- **J3.1 Três jogadas guiadas.** Na primeira partida de quem nunca jogou, um cartão por jogada toma o lugar da dica "Monte a paisagem". Na primeira, um anel no mapa mostra a casa que mais rende com a peça como está. Na segunda, o cartão pede um giro e os botões de girar pulsam; girou, o cartão muda. Na terceira, a etiqueta de pontos do fantasma brilha. Depois vem uma despedida de 9 segundos. Nenhum passo prende: qualquer jogada vale e avança, o botão "Pular" encerra na hora, e a guia acontece uma vez só (fica anotada em `retalhos.guide` na primeira jogada). Enquanto o cartão está na tela, as outras dicas esperam.
- **J3.4 O que muda em cada modo.** Na primeira vez que um modo abre, um cartão de três linhas curtas diz o que muda em relação ao Clássico: Zen, Desafio do dia (com a regra de hoje), Exploradores, Partida rápida, Estrada Real, Relevo e Terra contínua. O cartão fica até a primeira jogada ou o "Entendi", e depois pode ser relido na aba "Dicas". As frases do Relevo e da Terra contínua no menu de modos foram encurtadas para uma só.

Conferido no navegador por software, numa primeira visita: o clique no meio do anel assentou a peça ali; o cartão passou por "1 de 3", "2 de 3" (e mudou com a tecla R), "3 de 3" (etiqueta com o realce) e "Pronto", e sumiu sozinho; depois dele saiu a primeira dica comum. Recarregando, a guia não voltou. Com "Pular", sumiu na hora e a dica do primeiro lance não apareceu. Os sete cartões de modo apareceram, cada um com três linhas e de 114 a 134 px de altura. Numa primeira visita já na Partida rápida, veio a guia e, depois dela, o cartão do modo.

Diferenças para o plano: o Clássico não tem cartão (a guia e a dica do primeiro lance fazem esse papel) nem o Entrepostos (que já abre com o diálogo da carta e do frete); e o texto dos modos continua na ajuda, como referência, em vez de sair dela. O anel é desenhado sobre a tela (uma elipse do tamanho da casa), não na cena 3D.

Nada muda em regra, pontuação, replay ou save. Não foi conferido em GPU de verdade nem no toque.

![Rodada 4: o anel da primeira jogada guiada, a dica de rio e trilho ao lado da pilha, a etiqueta apontada na terceira jogada e a aba "Dicas" da ajuda](j3.jpg)

## Rodada 5, primeira parte: J4.4 e J4.5

- **J4.4 Encerrar o Zen.** O diálogo "Nova partida" (e o menu ⋯) ganhou "Encerrar e ver o resumo" quando a partida é sem fim e já tem peça. A partida passa a valer como acabada: entra no progresso, o save sai, nenhuma peça entra mais, a câmera mostra a ilha e o placar final abre com o título "Partida encerrada" (ou "Novo recorde!"). O botão "Placar final" o reabre, e o desfazer retoma a partida.
- **J4.5 Link da partida.** "Copiar o link" no placar final, no diálogo "Nova partida" e no menu ⋯. O link leva o modo, o tema das regras e a semente (no Entrepostos, também a carta e o frete). Quem abre o link com uma partida salva da mesma semente em outro modo ou tema começa a do link. Se o navegador não deixa copiar, o link aparece num campo para copiar à mão.

Limite conhecido do link: a sequência de peças também depende das peças especiais que quem abre já liberou (invariante 2). Duas pessoas com liberações diferentes recebem a mesma semente com as especiais em lugares diferentes; só o Desafio do dia é igual para todos.

Conferido no navegador por software: no Zen com o tema Egito, 6 peças, o link copiado foi `?mode=zen&theme=egito&seed=9`; encerrar abriu o placar com 120 pontos e 6 peças e apagou o save; o clique no mapa não pôs peça e o botão "Placar final" ficou à vista; o desfazer voltou a 5 peças com o save de novo. Num navegador limpo o link abriu o Zen no Egito com a semente 9. Sem a permissão de área de transferência, o diálogo mostrou o link.

## Rodada 5, segunda parte: J4.2 e J4.3

- **J4.2 Marcas pessoais.** Quando a partida acaba, o jogo guarda por modo o maior de cada marca (o maior grupo de cada terreno, encaixes perfeitos, interações, missões e peças), em `retalhos.marks`. O placar final ganhou uma linha: as marcas batidas com o valor de antes ("aldeia de 12 peças (antes 3)"), no máximo três; sem marca batida, as marcas do modo; na primeira partida do modo, as primeiras marcas. O Entrepostos e as partidas de teste ficam de fora.
- **J4.3 Desafio do dia.** O jogo guarda o placar de cada dia jogado, em `retalhos.daily`. O placar final do desafio mostra os dias seguidos e os últimos 14 dias em quadrinhos (dia jogado cheio, hoje com contorno, o placar no `title`), e o cartão do modo em "Nova partida" diz o placar de hoje. Quem liga o "Onde encaixa" na partida do desafio leva a marca na segunda linha do texto de compartilhar (`Regra: Pilha farta · 💡 com "Onde encaixa"`), e o placar final avisa disso.

O que saiu diferente do plano:

- O plano dava como exemplo "maior mata, maior vila". O texto ficou "mata de 14 peças": o nome do terreno vem do tema, e "maior tulipas" não concorda.
- Passar de 1 para 2 não é marca (o mínimo é 3), marca que nunca existiu não conta como batida, e rio e estrada vêm por último, porque o grupo deles cresce por acaso da pilha. Na Partida rápida o número de peças não é marca, porque é sempre 30.
- A sequência só acaba depois de um dia inteiro sem jogar, e nenhum texto cobra: o placar diz "3 dias seguidos" quando há, e nada quando não há.
- O desafio de um dia passado, aberto pelo link, preenche aquele dia no calendário. É assim que a medida do plano ("três datas seguidas com `?seed=`") funciona, e não há prêmio em jogo.
- As marcas do Desafio do dia comparam dias de regras diferentes (pilha curta e pilha farta), como o recorde do modo já fazia.

Limites conhecidos: se a partida acabar, for retomada pelo desfazer, a página for recarregada e ela acabar de novo, a comparação passa a ser com ela mesma (o histórico de antes só vive na página aberta). A marca de uma partida desfeita depois do fim continua guardada.

Conferido no navegador por software. Marcas: três partidas rápidas seguidas, jogadas pelo fantasma e pelo clique. A primeira mostrou "Primeiras marcas em Partida rápida"; a segunda, três marcas batidas, e a mesma linha depois de desfazer a última jogada e acabar de novo; a terceira, com o histórico rebaixado à mão, "Novo recorde!" e as marcas batidas. Desafio: as datas 28, 29 e 30/11 pelo `?seed=`, com a IA pondo as peças sem animação (`__autoUntil`) e o fim pelo caminho de sempre. O placar mostrou 2 e depois 3 dias seguidos, o calendário encheu os três dias, a marca do "Onde encaixa" voltou depois de recarregar a página no meio da partida e saiu no texto copiado, e o cartão do modo mostrou "Hoje: 7.225 pontos · 3 dias seguidos". A partida inteira do desafio jogada com animação leva mais de 20 minutos por software, por isso o atalho.

## J5.3: já existia

O plano pedia que o carimbo do sítio dissesse o que é e o que rende ao passar o mouse. Conferi antes de escrever código: com o mouse no carimbo, longe da ilha, a etiqueta já diz "◆ Tesouro: +2 peças" (ou "◉ Mirante: +20 pontos · próximas peças à vista por 10 jogadas"). O item saiu do plano sem mudança no jogo. O que continua valendo é o achado passado à frente visual: sobre o mar o carimbo é um traço cinza, difícil de notar antes de o mouse chegar nele.

## Rodada 6: J4.6 e J5.1

Saiu da `main` com o #137 (a seção "Segredos das paisagens") e o #147 já dentro.

![Rodada 6: a aba Segredos com a pista do que falta e "ver no mapa", a aba Recordes por modo e a conta de segredos no menu de temas](j6.jpg)

**J4.6, Almanaque com abas.** O Almanaque deixou de ser uma aba da ajuda e virou um diálogo próprio, com cinco abas: Paisagens, Caderno, Segredos, Recordes e Cópia. A tecla `I`, o menu ⋯ e o botão do fim da partida abrem direto nele; a ajuda ficou com cinco abas e um botão "Almanaque".

O que saiu diferente do plano:

- **A aba "Caderno" já existe, com o que o jogo já libera** (peças especiais, monumentos e os sítios por tipo). O plano a reservava para os marcos da J4.1; deixá-la vazia até lá seria uma aba sem nada. Os marcos entram nela na rodada 7.
- **A aba "Recordes" mostra mais do que o recorde.** Por modo: o recorde em cada paisagem (o Almanaque só dizia o maior do tema, sem dizer o modo), as marcas pessoais da J4.2 e, embaixo, os dias seguidos e o calendário do Desafio do dia (J4.3), que só apareciam no placar final. Rio e estrada ficam fora das marcas listadas, e o número de peças fica fora na pilha fixa, como no placar final.
- **A aba se chama "Cópia"**, não "Cópia de segurança": com o nome comprido as cinco abas não cabiam numa linha.
- O recorde por tema passou a ser lido por `parseBest`, como o placar da partida já fazia: um valor guardado sem semente não conta mais (nenhuma versão do jogo gravou um assim).

**J5.1, pista e "ver no mapa".**

- **A pista sai dos gatilhos do ovo**, não de um texto por segredo: "Junte muitas peças de Tulipas num grupo só.", "Só acontece tarde da noite, com a partida já adiantada.", "Tem a ver com uma peça em que Fiorde e Aldeia se encontram, com um pouco de sorte.". Assim todo tema tem pista sem tocar no arquivo dele (a Holanda segue com o Astra), e o segredo que outro PR trouxer já nasce com a sua. O tema pode escrever a própria (`EggSpec.hint`); nenhum escreve ainda. O teste confere a pista de todo ovo de todo tema: uma frase, sem número e sem o nome do segredo.
- **Dois segredos do mesmo tema podem ter a mesma pista** (os dois de dezembro do Inverno). Os de contagem de peças se distinguem pelo tamanho da espera ("com o tempo", "numa partida bem comprida", "que parece não ter fim"), sem dizer o número.
- **O nome do terreno fica como o tema o escreve** ("Nilo", "Campo da cheia"). Em minúsculas, "Nilo" virava "nilo".
- **"Ver no mapa" vale para o segredo que pôs algo numa peça desta partida** (`World.eggSpot`). Segredo de relógio (hora, data) não tem lugar no mapa e não ganha o botão. O clique fecha o Almanaque, leva a câmera e conta como gesto, para a câmera que acompanha dar a trégua.
- **O tema da partida vem primeiro e aberto; os outros ficam fechados, só com a conta ("1 de 6"), e abrem com um clique.** Com os cinco temas abertos a aba voltava a ser uma lista comprida. O menu de temas diz "2 de 5 segredos" ao lado da época de cada tema que tem segredos.

Limites conhecidos:

- A pista de grupo não diz o tamanho, então dois segredos de grupo do mesmo terreno teriam a mesma pista (hoje não há).
- "Ver no mapa" aponta a última peça em que o segredo apareceu; um segredo que se repete na partida (os de sorte) mostra só a mais recente.
- A partida de teste (`?auto`, `?demo`) não anota segredos, como antes: lá o Almanaque mostra as pistas mesmo com o kit no mapa.

## Rodada 7, primeira parte: J4.1

Vai na mesma branch da rodada 6, por cima dela (PR #149).

![Rodada 7: o caderno de campo na aba "Caderno", a cor e os móveis liberados no menu "Sua casa" e uma foto com a moldura da paisagem](j7.jpg)

**J4.1, caderno de campo.** Cada paisagem tem sete ou oito marcos, todos de uma partida só: chegar à última era, erguer a maravilha, uma vila de 16 peças, uma mata de 20, um rio de 8, todas as interações na mesma partida, achar todos os sítios e achar um segredo (só onde a paisagem tem segredos). O marco sai num aviso na hora, fica guardado por paisagem (`retalhos.caderno`) e aparece na aba "Caderno" do Almanaque, um bloco por paisagem, o da partida aberto. Os marcos liberam três enfeites da paisagem: com dois, o emblema dela como móvel do brasão; com quatro, a moldura das fotos; com todos, a cor dela entre as cores da casa.

Suposições e o que saiu diferente do plano:

- **Os enfeites existem.** O plano deixava ao Roger escolher entre liberar enfeites ou só registrar. Ele escolheu "Liberar enfeites pequenos" num cartão de decisão em 01/12.
- **Os marcos são os mesmos em toda paisagem e o texto usa os nomes dela** ("Palmeiral de 20 peças num grupo só", "Chegar à última era: Novo Império", "Erguer a maravilha: Pilone de Karnak"). O plano falava em marcos "ligados ao tema". Marcos próprios de cada tema pediriam um campo novo em cada arquivo de tema, e a Holanda está com o Astra: fica como passo seguinte possível (`Theme` ganharia uma lista opcional e `marcosOf` a somaria).
- **Nenhum marco é por repetição** (nada de "jogue 10 partidas"): todos saem do tabuleiro de uma partida. Só o do segredo olha para fora dela, porque o segredo é da paisagem.
- **Os tamanhos foram medidos.** Em 20 partidas do guloso por tema no Clássico: última era em 10 a 16, maravilha em 10 a 13, vila de 16 em 7, mata de 20 em 4, todas as interações em 3 a 5, rio de 8 em 1 a 4 e todos os sítios em nenhuma. A medida do plano ("ainda há o que liberar depois de 20 partidas simuladas") vale: o guloso não completa o caderno de nenhuma paisagem, porque não mira sítios, e a cor da casa pede o caderno inteiro.
- **A moldura não muda o tamanho da foto.** Ela cobre a beirada da imagem (3% do lado menor em cima e dos lados, o triplo embaixo, com o emblema, o nome da paisagem, o modo e os pontos). Fica desligada até quem joga ligar no modo foto.
- **Enfeite que o caderno não liberou não vale.** A cor e o móvel de paisagem guardados são conferidos contra o caderno ao abrir o jogo: um backup de outro navegador que os traga sem os marcos cai na cor do tema e na estrela.
- **O marco vale na paisagem das regras da partida** (a mesma do recorde), também quando o tema à vista foi trocado no meio dela. A partida de teste não anota, e o desfazer não tira o marco.

Limites conhecidos:

- Nos modos sem eras, sem sítios ou sem maravilha, o marco correspondente não pode ser alcançado ali; o caderno não diz em que modo cada um é possível.
- No Zen a partida não acaba, então os marcos de grupo chegam com paciência. É de propósito: lá ninguém corre.
- A foto com moldura foi conferida numa janela pequena, porque o nível Cinema por software leva minutos na janela inteira.

## Rodada 7, segunda parte: J5.2

Vai na mesma branch, por cima do caderno de campo (PR #149).

![Rodada 7, segunda parte: a esfinge com os íbis ao pé da aldeia, a pirâmide com os bois de arrasto no campo da cheia e o santuário do gato da sorte com os cervos à beira da via de posta](j7b.jpg)

**J5.2, descoberta causada.** Fora da Holanda, três segredos ainda nasciam de uma contagem de peças, e os três passaram a nascer do que quem joga monta:

| Paisagem | Segredo | Antes | Agora | O que fica vivo no mapa |
|---|---|---|---|---|
| Egito | Esfinge | a 38ª peça | uma aldeia de 8 peças num grupo só | dois íbis andando aos pés dela |
| Egito | Pirâmide | a 100ª peça | um campo da cheia de 12 peças | dois bois de arrasto ao pé dela |
| Oriente | Gato da sorte | a 50ª peça | uma via de posta de 4 peças | dois cervos em volta do santuário |

O kit nasce na peça que completa o grupo, uma vez por partida, e a pista do Almanaque (J5.1) passa a dizer o que fazer ("Junte muitas peças de Aldeia num grupo só."). O texto do aviso e o contexto do Almanaque foram reescritos para contar a causa.

**Efeito novo, `bichos`.** Em 01/12 o Roger pediu que as frentes privilegiem detalhes vivos (gente, barcos, trens, animais). O vestígio do segredo deixou de ser só o kit parado: o efeito `bichos {animal, n?, colors, time?}` põe animais a viver na peça do segredo, andando em volta do kit, com o mesmo passeio da fauna do tema. É dado do tema (qualquer ovo de peça pode usar), sai da semente da peça (replay, desfazer e recarregar refazem os mesmos bichos) e usa o lote `fauna:<espécie>` que o tema já tem: no Egito e no Oriente não há draw call novo.

Suposições e o que saiu diferente do plano:

- **Um PR, não um por tema.** O plano previa um PR por tema. Só duas paisagens tinham segredo de contagem fora da Holanda, e a mudança de cada uma são poucas linhas de dado: foram no #149.
- **Brasil e Inverno não mudaram.** Os segredos de peça deles já nasciam de grupo ou da forma da peça (os profetas, a revoada, os corvos, a maria-fumaça). Guanabara e Chamonix não têm segredos na `main` (a cordada de Chamonix está em outro PR). A milésima peça da Holanda fica com o Astra.
- **Os tamanhos foram medidos.** Em 40 partidas do guloso no Clássico: a esfinge em 36 (mediana na 35ª peça, perto de onde ela nascia antes), a pirâmide em 24 (mediana na 50ª; antes pedia a 100ª, que a partida comum não alcança) e o gato da sorte em 7 (mediana na 65ª). A via só encosta nela mesma e o guloso não a estica: quem lê a pista o faz de propósito.
- **O segredo ganhou lugar aberto e clareira.** A pirâmide nascia escondida no palmeiral da peça. O kit de qualquer segredo vai agora para o ponto mais aberto entre os 40 sorteados, as árvores a menos de 0,17 dele saem e as plantas miúdas a menos de 0,1 também. Vale para os segredos de todos os temas (o lugar de cada kit muda, a regra não). A esfinge e a pirâmide cresceram um pouco (escala 1,15 para 1,45 e 1,25 para 1,5), porque de longe sumiam ao lado das casas.
- **Conferido no navegador.** Jogando o Egito ao vivo, a esfinge nasceu quando a aldeia chegou a oito peças, com o aviso novo e o marco do caderno; o Almanaque mostra o contexto e o "ver no mapa"; recarregar refaz a esfinge e os íbis, e desfazer a jogada os tira (o achado fica no Almanaque). Triângulos e draw calls não mudam: os bichos usam o lote da fauna que o tema já tem.
- **Nada muda em regra, pontuação ou replay** (sem `SAVE_VERSION`): o gatilho de grupo já existia e é função do tabuleiro.

Limites conhecidos:

- Os bichos são pequenos, do tamanho da fauna do tema (até 30% maiores): de longe leem como movimento, não como espécie.
- A Paisagem viva pode pôr árvores novas perto do kit quando a mata da peça cresce.
- Conferido por software, sem GPU de verdade.

## Rodada 8: segredos causados da Guanabara, do Brasil e do Inverno

Pedido da madrugada de 01/12 (loop de aprimoramento): os três segredos por paisagem que faltavam da lista da Astra, causados por quem joga e com detalhes vivos. Vai na mesma branch (PR #149), por cima da J5.2.

![Rodada 8: o mangue do uçá na beira do canal da Guanabara, o pouso de tropa com as mulas soltas no cerrado do Brasil e a toca da raposa com o rastro de pegadas no Inverno](j8.jpg)

| Paisagem | Segredo | O que quem joga faz | O que fica vivo no mapa |
|---|---|---|---|
| Guanabara | Mangue do uçá | leva um canal de 4 peças até uma peça com Mata Atlântica | três mangues-vermelhos de raízes-escora num banco de lama na beira d'água e três caranguejos-uçá andando de lado |
| Brasil | Pouso de tropa | leva um Caminho de Pedra de 3 peças a uma peça com cerrado aberto em 2 bordas | o rancho de sapé com a carga, a cangalha e o fogo de trempe (a brasa acende à noite) e três mulas soltas pastando em volta |
| Inverno | A raposa branca | junta um campo de neve de 12 peças | a toca entre pedras escuras com uma tramazeira de bagas vermelhas, um rastro de nove passos de pegadas até a boca dela e duas raposas-do-ártico, a branca e a "azul" |

Cada um nasce uma vez por partida, na peça que completa a condição, entra no Almanaque com contexto (a "andada" do uçá e a APA de Guapi-Mirim, os pousos que viraram cidade, os "fogos da raposa" da aurora) e ganha a pista de antes ("Leve um canal comprido até a Mata Atlântica.").

**O que entrou no motor, tudo como dado do tema:**

- **Lugar preferido do kit (`where`).** O efeito `kit` aceita `where: 'margem' | 'prado' | 'floresta' | 'campo'`: o mangue vai para a terra a poucos centímetros da água, o rancho e a toca para um setor aberto. Sem lugar ali, vale o ponto mais aberto de sempre.
- **Efeito `rastro`.** Até `n` cópias de um kit em fila curva até a frente do kit do mesmo ovo, cada passo virado para ele. A direção é a melhor de 12 tentadas (a primeira aponta para o miolo da peça), e o kit gira para receber o rastro pela frente.
- **Bichos novos dos ovos**: `crab` (o uçá, que anda de lado porque o corpo é largo no eixo em que os bichos andam) e `mule` (a mula solta, sem a carga). A cor do primeiro bicho é sorteada e os seguintes seguem a lista do tema: com duas cores e dois bichos sai um de cada.
- **Um arquivo de kits só para os segredos** (`src/render/kits/segredos.ts`), para não disputar o `lib.ts` nem os arquivos de kit de cada tema com as outras frentes.

Suposições e o que saiu diferente do pedido:

- **Foi no #149, não num PR novo.** O pedido sugeria um PR novo, empilhado no #149 se preciso. Esta frente só envia para a própria branch, que é a do #149: os commits entraram nele. Se o #149 entrar antes, o que vier depois abre um PR novo da mesma branch.
- **Frequência medida** (40 partidas do guloso no Clássico): o mangue em 23 (mediana na 57ª peça), a raposa em 25 (mediana na 63ª) e o pouso em 10 (mediana na 65ª). A via só encosta nela mesma e o guloso não a estica: quem lê a pista monta o caminho de propósito, como no gato da sorte do Oriente.
- **A Guanabara ganhou o oitavo marco do caderno de campo.** O marco "um segredo" só existe na paisagem que tem segredos, e ela passou a ter: a cor da casa da Guanabara pede agora os oito.
- **Legibilidade conferida com o zoom aberto, e dois kits foram refeitos por isso.** A primeira toca era um monte de neve branca sobre a neve, com raposas brancas: de longe não havia nada ali. Virou um afloramento de pedra escura com bonés de neve, um terreiro de neve azulada e a tramazeira de bagas vermelhas, e uma das raposas é a variedade "azul" (cinzenta o ano inteiro, que existe). O caranguejo saiu 1,9 vez maior que o natural e de patas vermelhas, e o mangue ficou mais alto para as raízes aparecerem por baixo da copa.
- **Custo.** Dois lotes a mais por paisagem (o kit e o bicho ou o rastro), só na partida em que o segredo aparece; os tetos do smoke não mudaram.
- **Nada muda em regra, pontuação ou replay** (sem `SAVE_VERSION`). A Holanda, a vila e as ruas não foram tocadas; a `guanabara.ts` só ganhou o bloco `eggs` no fim (o #136 da Astra mexe em outras linhas).

Limites conhecidos:

- As pegadas leem de perto; com o zoom aberto quem marca o lugar é a pedra e a tramazeira.
- Os caranguejos andam em volta do banco de lama, em terra: não entram na água.
- Achado para a frente do visual: na Guanabara (semente 2, 95 peças) há lascas de chão cinza e verde em algumas encostas perto da borda da peça, também longe do mangue. Não é desta rodada.
- Conferido por software, sem GPU de verdade.

### Rodada 8, segunda parte: o nilômetro do Egito

Pedido seguinte do loop da noite, no mesmo PR.

![O nilômetro na margem do Nilo, com a escada que desce para a água e os dois escribas, de perto e com o zoom aberto](j8b.jpg)

- **O segredo.** Um Nilo de 4 peças que chega a uma peça com Campo da cheia ganha o nilômetro: um terraço de calcário claro com o poço, a coluna graduada em côvados (capitel dourado, marcas de ocre) e a escada que desce para o rio, mais o toldo listrado do escriba. Dois escribas passam a viver ali, andando em volta dele com o papiro aberto. A pista: "Leve um Nilo comprido até o Campo da cheia." O contexto do Almanaque conta o nilômetro de Elefantina e o imposto calculado pela cheia.
- **Gente, não só bichos.** O Roger pediu movimento de pessoas entre os detalhes vivos. O escriba (`scribe`) entra pelo mesmo efeito `bichos`: é um kit do tamanho dos aldeões que anda como a fauna, sem código novo no `Life`.
- **O kit da margem olha para a água.** Com `where: 'margem'` a frente do kit vira para o rio (a direção em que a distância à água cai): a escada do nilômetro desce para o Nilo em qualquer peça. Vale também para o mangue da Guanabara, que só muda de giro.
- **Frequência medida** (40 partidas do guloso no Clássico): 15, mediana na 60ª peça. Com rio de 6 peças cairia para 9, com 8 para 3.
- **A correção dos canais.** A lista da Astra punha o nilômetro depois de uma correção dos canais de irrigação. A que está na `main` é a D56 (o canal em trechos curtos sobre as Encostas); é leitura minha que seja essa. O nilômetro não usa os canais: fica na margem do rio.
- **Conferido** na semente 1 com 95 peças da IA (WebGL2 por software): o nilômetro na margem, de frente para o Nilo, com os dois escribas, de perto e com o zoom aberto; caso novo em `tests/eggs.ts` (o lugar sai da semente, fica na beira em pelo menos 5 de 6 peças, a frente olha para a água molhada mais próxima e os dois escribas ficam em volta).
- **Limite:** os degraus de baixo da escada são blocos enterrados; onde o barranco for mais baixo que o comum, aparece mais escada do que deveria.

## Rodada 9: polimento dos elementos 3D dos segredos

Pedido do Roger em 01/12: "As ideias são boas, mas os elementos podem ser refinados. Estão em estilo Lego, não creio que seja o caminho. Podemos polir os elementos 3d, esfinge e pirâmide devem ter tamanho adequado, Mangue com elemento gráfico mais refinado e não apenas uma mancha marrom, etc". Leitura que fiz: redesenhar os kits dos segredos com formas curvas no lugar de caixas, pôr a esfinge e a pirâmide em tamanho de monumento e estender o polimento aos outros kits de segredo desta frente (pouso, toca, nilômetro e os bichos deles).

![Antes e depois, na mesma partida e com a mesma câmera: mangue, pouso de tropa, toca da raposa, nilômetro, esfinge e pirâmide](j9.jpg)

- **Por que pareciam Lego.** Todo kit era um punhado de caixas e o material comum dos kits (`deco`) tem faces planas: mesmo uma forma curva saía facetada. Os kits de segredo agora são esculpidos com as ferramentas de `src/render/kits/escultura.ts` (pele entre anéis, tubo ao longo de uma curva, sólido de revolução, bloco chanfrado) e usam o material de normais suaves que o morro já usava (`reliefSoft`), com ângulo de vinco por parte: a quina que deve ficar viva fica, o resto arredonda. Sem material novo.
- **Mangue.** Seis mangues-vermelhos de tamanhos diferentes, com tronco torto, raízes-escora em arco que entram na água (algumas bifurcadas), raízes aéreas e copa em tufos de vários verdes, sobre bancos de lama de tons diferentes com poças da maré, pneumatóforos, tocas do uçá, folhas caídas, mudas e a canoa do catador. O caranguejo ganhou carapaça abaulada, patas dobradas e pinças.
- **Esfinge e pirâmide em tamanho de monumento.** A esfinge tem corpo de leão inteiro, nemes listrado, rosto, barba e a estela entre as patas, e mede ~0,46 de comprimento (a casa tem ~0,3). A pirâmide tem 26 fiadas, o topo ainda com o revestimento branco, o piramídio dourado, a pirâmide satélite, o pátio e o templo com obeliscos; a base tem ~0,56 e a altura ~0,42, acima das palmeiras. Antes a esfinge tinha ~0,15 de comprimento e a pirâmide ~0,26 de base e 0,18 de altura, e as duas sumiam entre as casas e as palmeiras.
- **Lugar de monumento (`size` no efeito `kit`).** O `buildTile` varre a peça numa grade fixa atrás do ponto com mais chão livre (até a borda, a água, a via e as construções), encolhe o kit se não couber (até 55%), limpa árvores, plantas, pedras e bichos do chão que ele ocupa e põe os bichos do ovo em volta do pé. Para o monumento ter onde ficar, os gatilhos passaram a pedir uma peça aberta: a esfinge nasce quando a Aldeia de 8 chega a uma peça com duas bordas de Várzea, e a pirâmide quando o Campo da cheia de 12 chega a uma peça sem Nilo, Trilha nem casas. As pistas do Almanaque e os avisos contam a causa nova.
- **Frequência medida** (40 partidas do guloso no Clássico): esfinge em 27, mediana na 49ª peça (antes 35, na 39ª); pirâmide em 15, mediana na 47ª (antes 18, na 50ª).
- **Pouso, mula, toca, nilômetro e escriba.** O pouso virou um rancho de sapé que cede com o peso, sobre esteios roliços, com bruacas, sacos, barril, varal com a manta, trempe com caldeirão e a viola, do tamanho de uma casa (`size`, escala 1,7). A mula tem corpo em barril, pescoço e orelhas de mula. A toca é um monte de neve com pedras arredondadas, boca em arco de pedra e tramazeira de galhos curvos. O nilômetro tem poço redondo, coluna oitavada com capitel de lótus, escada entre muretas, papiro na margem e toldo que cede. O escriba ganhou saiote, peruca e braços roliços.
- **Custo.** Os kits esculpidos têm de 1,3 a 6,2 mil triângulos (mangue 6.158, pouso 2.176, nilômetro 2.120, esfinge 1.780, toca 1.690, pirâmide 1.344; bichos de 396 a 540), contra a mediana de 100 dos kits comuns. Cada um aparece uma vez por partida: somados ficam abaixo de 1% dos ~1,46 milhão de triângulos de 300 peças na Alta. Nenhum draw call a mais.
- **Conferido** em partida de verdade (WebGL2 por software), nas mesmas sementes de antes e com a mesma câmera, para o antes e depois: Guanabara semente 2, Brasil semente 3, Inverno semente 2 e Egito sementes 1 e 2. Caso novo em `tests/eggs.ts` (o monumento sai da semente, encolhe dentro dos limites, cabe na peça quando inteiro, deixa o pé limpo e os bichos em volta; com `where`, fica no terreno pedido).
- **Limites.** De longe a toca e o nilômetro mudam pouco: o ganho deles é de perto. Os outros kits de segredo (profetas, onça, gato, troll, cerejeira, lago da carpa, gato da sorte) e os da Holanda ficaram para a rodada 10. Falta ver em GPU de verdade.

## Rodada 10: os dez segredos que ainda eram de caixas

O Roger respondeu "Muito melhor" à rodada 9 (02/12) e a coordenação liberou o polimento dos kits de segredo que tinham ficado de fora: os Doze Profetas e a onça (Brasil), o gato de Bastet e o íbis (Egito), o troll (Inverno), a cerejeira milenar, o lago da Grande Carpa e o gato da sorte (Oriente), o queijo gigante e o menino do dique (Holanda). A tulipa de ouro não entrou: é da frente das tulipas e já nasceu esculpida.

![Antes e depois de perto, na galeria, com a mesma câmera](j10.jpg)

![Os dez dentro da partida](j10b.jpg)

- **Kits novos** em `src/render/kits/achados.ts`, com as ferramentas de `escultura.ts` e o material de normais suaves (as dez chaves entraram em `SCULPTED`). As funções de caixas saíram de `kits/brasil.ts`, `egito.ts`, `inverno.ts`, `oriental.ts` e `holanda.ts`.
  - **Doze Profetas:** o adro em dois terraços com a escadaria, a igreja de duas torres e os doze profetas de pedra-sabão nos parapeitos, cada um com o seu gesto (o sétimo de chapéu de tropeiro).
  - **Onça:** deitada de comprido num tronco caído, o queixo no tronco, patas e cauda pendendo, rosetas no pelo.
  - **Gato de Bastet:** a estátua preta sentada num pedestal de calcário, de coleira de ouro e olhos que acendem, com o grão e as ânforas ao pé.
  - **Íbis:** o íbis sagrado pescando numa poça entre papiros, com o bico em curva e um peixinho.
  - **Troll:** um pedregulho de cócoras, nariz pendente, presas, um olho âmbar que acende, musgo, neve e um pinheirinho nas costas.
  - **Cerejeira milenar:** tronco grosso e retorcido sobre raízes à mostra, a corda sagrada, galhos em curva (um deles escorado), nuvens de flor, pétalas no chão, torii, lanterna de pedra e as pedras do caminho.
  - **Lago da Grande Carpa:** bacia de pedras roliças com musgo, água de jade, nenúfares e lótus, a carpa dourada em arco no ar (cabeça rombuda, barriga clara, manchas, cauda em leque), respingos e ondas, bica de bambu, lanterna e íris.
  - **Gato da sorte:** o maneki-neko de coleira e guizo, a pata erguida e a moeda, num santuário de pilares vermelhos e telhado de beiral erguido, com lanternas de papel e a caixa das oferendas.
  - **Queijo gigante:** a roda dourada com a fatia tirada (massa clara e furos à mostra), o selo vermelho, a escada, a faca de duas alças, a bandeirinha e dois ratos.
  - **Menino do dique:** um trecho de dique de terra com capim, o remendo de pedras, o menino de barrete azul com o dedo no buraco, o fio de água, a poça e a lanterna da vigília.
- **Ferramentas novas em `escultura.ts`:** `sweep` (seção que muda ao longo de uma curva, com transporte paralelo: o corpo da carpa; o `tube` passou a usá-la) e `wedge` (revolução parcial: a roda de queijo com a fatia tirada, a folha de nenúfar com o rasgo, os anéis de onda).
- **O defeito maior não era a forma: os dez quase não se viam na partida.** Conferindo dentro do jogo, na distância em que se joga, os profetas saíam espremidos entre as casas do tamanho de uma porta, o lago da carpa ficava debaixo do morro decorativo da peça, a cerejeira milenar era do tamanho das árvores vizinhas, o gato de Bastet nascia colado na parede de uma casa e o troll, cinza-claro, sumia na neve. Corrigido assim:
  - **Tamanho de monumento** (`scale` e `size` nos temas): profetas 2,8 (até ~0,65 de frente), cerejeira 1,7 (copa de ~0,6, acima da mata), lago 2 (~0,5), gato da sorte 2,1 (altura de uma casa), queijo 3 (a roda com ~0,37: "do tamanho de uma casa", como diz o aviso), gato de Bastet 2,8, troll 2,8 (e pedra mais escura, `#6a7480`), onça 2, íbis 2,6, menino do dique 2.
  - **Lugar:** a onça, o íbis, o troll e o menino do dique vão para a beira da água (`where: 'margem'`, a frente virada para ela; o dique fica com as costas para a água e o menino do lado da terra). Os profetas pedem agora uma peça do arraial grande com duas bordas de cerrado e ficam no cerrado (`where: 'prado'`): o santuário de Congonhas fica num morro de frente para a cidade. O aviso, a pista e o `lore` contam a causa nova.
  - **`buildTile`:** a peça que ganha um monumento de segredo fica sem serra nem morro decorativo; o kit comum foge da encosta do morro e, sem outro lugar, sobe nela (`moundAt`); a casa passa a tirar do monumento um raio de 0,2 (`EGG_HOUSE`; antes 0,07, o de um poço).
  - **Um por partida:** a cerejeira milenar, o lago da carpa e os profetas ganharam `once` (três lagos de carpa na mesma ilha tiravam a graça do achado).
- **Frequência** (IA gulosa, 90 peças, sementes 1 a 24, Clássico): os profetas aparecem em 11 partidas (antes do gatilho novo, em 13); a onça em 13. Os outros gatilhos não mudaram. O menino do dique é raro com a gulosa (nenhuma de 70 sementes): a captura dele usou um gatilho de teste, fora do repositório.
- **Custo.** De 646 a 5.508 triângulos por kit (profetas 5.508, lago 3.480, cerejeira 2.888, onça 1.662, menino 1.486, troll 1.484, queijo 1.312, gato da sorte 1.246, gato de Bastet 920, íbis 646), cada um uma vez por partida; somados, menos de 1,5% dos ~1,46 milhão de triângulos de 300 peças na Alta. Nenhum draw call a mais.
- **Conferido** em partida de verdade (WebGL2 por software): Oriente semente 4, Brasil semente 2, Egito semente 6, Inverno semente 3 e Holanda semente 1. Caso novo em `tests/eggs.ts` (a peça com monumento fica sem morro; o kit comum não fica enterrado na encosta). `npm run check` e o smoke em WebGL2 passam.
- **Limites.** O gato de Bastet e o íbis continuam pequenos com o zoom aberto (são um gato e uma ave): leem de perto e na distância média. O menino do dique, na beira de um lago, fica com um lado do dique dentro da água, de propósito. Falta ver em GPU de verdade.

## Rodada 11: o nilômetro em tamanho de monumento

Pedido do Roger em 03/12, pelo coordenador: fechar a série dos segredos causados com o nilômetro do Egito. O segredo já estava na `main` desde a rodada 8 (gatilho, kit esculpido na rodada 9, escribas), e o limite anotado era que de longe ele quase não aparecia: menor que uma casa, com a coluna da altura de um telhado. Leitura que fiz: dar a ele porte de monumento, como a esfinge e a pirâmide, e mais vida em volta, sem mexer no gatilho.

![Antes e depois, na mesma partida (semente 5, Egito, 95 peças da IA) e com a mesma câmera, de perto e no zoom de jogo](j11.jpg)

- **O kit.** Terraço de calcário 50% maior, com a cornija de lápis e ocre e a base que desce abaixo do chão (na encosta da margem a quina não fica no ar); o poço maior; a coluna graduada da altura de uma casa (~0,37 na partida), mais grossa, com dez faixas de côvado e o capitel de lótus dourado que acende um pouco ao sol baixo; o ábaco no alto. Na quina de trás, o mastro de templo com a flâmula de lápis e vermelho. A escada é mais larga, com as marcas da cheia pintadas nas muretas (traços de ocre e a linha azul da cheia boa), e o papiro cresceu dos dois lados. O toldo do escriba, o banco, os jarros e a estela da cheia ficam na escala dos escribas.
- **Monumento da margem.** O efeito `kit` com `where: 'margem'` e `size` (só o nilômetro usa) procura o ponto com o meio em terra e a frente na linha d'água (`EGG_BANK_BIG`, de 0,55 a 0,95 do raio), mede o lugar em seco (a escada atravessa a água de propósito), encolhe para caber como os outros monumentos e vira a frente para a água mais funda a um raio dele (a inclinação do campo, que servia ao kit colado na água, já não aponta bem a essa distância). O mangue, que é da margem sem `size`, não muda.
- **O que fica vivo.** Além dos dois escribas, um íbis de dia (o lote da fauna do Egito, sem draw call novo) e o barco do Nilo ancorado ao lado da escada, com o casco paralelo à margem, balançando como o do cais. É um efeito novo de ovo, `barco`, que qualquer tema pode usar: o barco do tema na água funda ao lado da frente do kit do mesmo ovo; o lado sai da semente e o lugar é o primeiro de uma lista fixa em que o casco inteiro cabe na água (nas 6 peças do teste).
- **A descoberta.** Evento novo `cheia`: 1,2 s depois do pouso, outra onda corre pelo chão a partir da peça (a mesma fila de ondas atrasadas da comporta do Oriente), brilhos sobem da água e um bando levanta voo da margem. O aviso conta o barco.
- **Custo.** O kit tem 3.448 triângulos (eram 2.120), mais 140 do barco e 92 do íbis, uma vez por partida: +0,3% de triângulos na cena da captura (~623 mil) e nenhum draw call a mais além do lote do barco ancorado, que já existe onde há cais.
- **Conferido** em partida de verdade (WebGL2 por software): Egito, semente 5, nilômetro na peça 30. Casos novos em `tests/eggs.ts`: o nilômetro do tema é monumento da margem, o meio fica em terra, a frente olha para a água, o barco sai da semente, fica sobre a água, ao lado da frente do kit e com o casco paralelo à margem, e sem o kit não nasce.
- **Limites.** Falta ver em GPU de verdade. O barco é o `moored` do tema, do tamanho do barco do cais; se o Roger quiser, ele pode crescer.

## O que falta e do que depende

- **O plano J1 a J5 está inteiro em PR.** Fica para depois, se o Roger quiser: os segredos da Holanda da lista da Astra (a tulipa dourada e o moinho em celebração, que ficam com ela), a milésima peça da Holanda e marcos de caderno próprios de cada tema.
