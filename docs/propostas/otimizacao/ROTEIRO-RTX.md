# Lista única da sessão de medida na RTX 3060

Tudo o que espera a placa do Roger, num lugar só. Em 22/12/2026 ele decidiu que nenhuma frente para à espera dela: o trabalho segue, e a medida serve para, **se o jogo pesar**, achar o que pesou e o que dá para voltar atrás. Vale a decisão D5 do `AGENTS.md`: navegador isolado do aplicativo do Claude, só o jogo publicado.

Mudança que espera a placa entra aqui **no mesmo PR dela**, com a chave de volta; se for de custo por quadro, entra também em `BENCH_KEYS` (`src/benchKeys.ts`), e a série a mede sozinha.

**Feito em 23/12/2026:** a parte 1. A série das chaves saiu em três temas (Holanda, Nova Inglaterra e Capadócia); 1.000 peças e o Ultra com 61, em Holanda e Capadócia; o `?bench` completo, só em Capadócia ([medidas](BENCH.md)). Da parte 2 saíram o clima, o Auto e a primeira ativação da Maquete (falta só o WebGL2 na Alta). Em 24/12, com o painel escondido, 16 jogadas sem nenhum programa compilado ([medida](rtx-2026-12-24/pouso.md)). **Falta:** as linhas de baixo que pedem um build de antes ou estão fora da série.

**Feito em 26/12/2026** (pelo Gemini, no computador do Roger, [medidas](BENCH.md)): a fluidez ao pôr peça com a janela à mostra, a Nova Inglaterra de perto (12,4 ms, com folga), o entorno de perto e a vila com fumaça.

**Feito em 29 e 30/12/2026** (pelo Gemini, na `34dee877`, [medidas](BENCH.md)): obras no tempo (sem custo), zoom até a vila (sem pausa), plantas fora da tela (até 3,4 ms a menos), sombra do Ultra e CPU da vida (3 ms de CPU a menos), borda da lavoura na encosta (até 0,3 ms na Alta e 0,7 no Ultra) e WebGL2 contra WebGPU. As levas 31 e 32 foram medidas em estações diferentes e voltam na lista.

## Próxima sessão: um pedido só

São uns 110 casos, cerca de duas horas e meia sem ninguém por perto. Os itens estão na ordem de importância: parar no meio já serve.

**Como medir cada caso:**

- **Versão.** "O commit do dia" é a ponta da `main` publicada: anote qual. Para um commit antigo, `git worktree add ../<commit> <commit>`, `npm ci && npm run build` nele, e sirva o `dist/` por `http://127.0.0.1`.
- **Tela.** 3840×2160 internos (janela de 2560×1440 com densidade 1,5), WebGPU, painel à mostra, placa livre.
- **Endereço.** `?gpu&theme=…&seed=42&stress=300&quality=high|ultra&estacao=1&time=day` mais as chaves do item. Se o item der outro valor a uma chave que já está ali (`time=night`, `estacao=2`, `stress=1000`), **troque** o valor: numa chave repetida só vale a primeira. Sem `estacao` e `time`, a estação muda com o número de peças e a hora com o relógio, e duas versões deixam de ser comparáveis.
- **Leitura.** Espere `__warming().mapa` ficar falso (versões de antes de 26/12 não têm esse gancho: espere 60 s). Em cada distância, `__goto(0, 0, d)`, 4 s para assentar, `__gpu()` para zerar o acúmulo, 8 s parada e `__gpu()` de novo: `frames` traz a GPU de cada quadro em ms. Anote a mediana e o p95. Os quadros por segundo e o pior quadro saem do intervalo entre quadros, que `__gpu()` não traz: `const t = []; let a = performance.now(); (function f(n) { t.push(n - a); a = n; requestAnimationFrame(f); })(a);`, ligado antes da câmera chegar, e `t` lido no fim.
- **Régua.** O primeiro caso de cada item se repete no fim. Se os dois diferirem em mais de 2%, refaça o item.

1. **O que pesa de perto** (o ponto 1 da auditoria de 30/12). Commit do dia, Holanda e Nova Inglaterra, Alta e Ultra, `d` = 10,5 e 6,5, cada um com: nada, `&casas=base`, `&jardim=base`, `&passeio=0`, `&solo=base&rastros=base`, nada de novo. São 24 casos. Critério: 16,7 ms na Alta. A diferença de `casas=base` para `passeio=0` é o custo do código da rua nos shaders do mapa.
2. **O passeio na rua.** Commit do dia, Holanda na Alta à noite (`time=night`) e no Ultra de dia, e o Brasil na Alta de dia: tecla G com a câmera sobre a vila, 4 s de descida, 6 s andando para a frente e a saída. É o mesmo percurso das medidas de 26 e 27/12 (`docs/propostas/passeio/RELATORIO.md`, "Acertos da medida na RTX 3060"). Entraram depois delas a feira, os troncos, as pontes e os poços.
3. **De onde veio o aumento com a Maquete.** Holanda, Ultra, `&miniatura&obra=base`, `d` = 18 e 6,5, nos commits `7848ddbf`, `05df075e`, `a4ed94ef`, `052d1c7a`, `ee045f9e`, `34dee877` e o do dia, em ordem, com o primeiro repetido. Depois `7848ddbf` e o do dia com `estacao=2`. O degrau diz de que PR é o custo; sem degrau, ele é a soma de todos.
4. **Pausa do WebGL2.** Commit do dia, `&webgl`, Holanda com `stress=1000` (`d` = 18, em 4K) e o perfil de celular (`&celular=1`, `d` = 7, com a janela em 390×664 e densidade 3, porque a chave não muda a janela), com e sem `&gpu` no endereço, duas rodadas alternadas. Sem `&gpu` só há o intervalo entre quadros, e basta. Conte desde a chegada da câmera, porque a pausa sai nos primeiros segundos. Se ela sumir, era o medidor.
5. **Relevo no Ultra.** Commit do dia, Provença, `&mode=relevo`, `d` = 6,5 sobre uma lavoura de encosta, três rodadas na mesma casa (`__tiles()` lista as peças com `q`, `r` e bordas; use `__goto(q, r, d)`): o quadro de 216,7 ms de 30/12 saiu uma vez, numa versão antiga.
6. **Leva 33 do visual** (#410), e a 34 (#412), quando estiver na `main`. Provença (lavanda) e Alpes (trigo), Alta e Ultra com `&miniatura`, `d` = 18 e 6,5, `34dee877` contra o commit do dia. Em 6,5, mire uma peça da lavoura (`__goto(q, r, 6.5)`), a mesma nas duas versões: o mapa sai igual com a mesma semente. Com a 34, também a Holanda e a Capadócia.
7. **Segunda leva das obras** (#409). Commit do dia, Holanda, Alta e Ultra, `d` = 6,5 e 14 (a vista de jogo), com nada, `&obra=leva1` e `&obra=base`: a estrada e a água em obra reenviam vértices à placa a cada quadro. Aqui a ordem é outra: `__goto(0, 0, d)`, três `__placeBest()` com 5 s entre um e outro (cada um leva a câmera à peça posta) e a leitura logo depois, **sem outro `__goto`**. A obra acaba em até 27 s, então cada distância pede jogadas novas; `__obra()` diz quantas estão abertas. Os empates de `__placeBest` são sorteados: anote onde as peças caíram e repita o par que divergir.
8. **Terceira leva das obras** (#414). Commit do dia, Holanda com 300 peças, Alta e Ultra, `d` = 6,5 e 14, com nada e `&obra=leva2`: `__goto(0, 0, d)`, `__sobe(5)` e a leitura durante os 29 s da reforma da vila, o momento mais pesado das obras. O pior quadro importa mais que a mediana. Cada leitura pede a página recarregada, porque a vila só sobe uma vez.
9. **WebGL2 com e sem os cortes de 26/12**, a dúvida de memória que ficou (`BENCH.md`, 26/12): `&webgl`, Holanda com `stress=1000` em 4K e o perfil de celular do item 4, `5cd107d` contra `3e9ba349`, três rodadas alternadas, com a memória dedicada antes e depois. A medida de 30/12 comparou WebGL2 com WebGPU e não responde isso. A memória varia demais entre rodadas iguais; se continuar assim, feche a dúvida como "não se mede".
10. **As pessoas e o andar novos** (#416). `996a90d0` contra `5c23c2cd` (a versão de antes), Holanda na Alta com a vila cheia, `d` = 6,5, e o passeio na rua do item 2. Olhe também se o pé desliza no chão.
11. **Leva 35 do visual** (#418). `c1f048af` contra `996a90d0`, Oriente (a sebe de chá: de 4% a 8% mais triângulos de perto, num tema que o smoke não mede) e Egito (pedras), Alta e Ultra com `&miniatura`, `d` = 18 e 6,5. Em 6,5, mire uma peça com chá, a mesma nas duas versões.
12. **Leva 36 do visual** (#422). `2b447d78` contra `584c7204`, Capadócia e Egito, Alta e Ultra com `&miniatura`, `d` = 6,5 com o marco da vila no centro da tela. Prioridade baixa: são 124 a 352 triângulos a mais em sete marcos, sem lote nem shader novo, então a diferença deve ficar no ruído.
13. **Sombra mais leve** (#421). Commit do dia, Holanda, Alta e Ultra, `d` = 18 e 6,5, com nada e `&sombra=base`. Com a câmera parada a sombra só se refaz a cada 0,25 s: anote o p95 e o pior quadro, não só a mediana.

Se sobrar tempo: noite, Egito e Relevo na Alta com 300 peças, mapa inteiro e de perto; a Nova Inglaterra em `90ddee30` contra a versão do dia; três rodadas alternadas de um caso só, para o 1% low. Quando houver um celular à mão, o zoom de 22 a 4,5 com e sem `?plantas=base`: a lista de plantas refeita custa envio de memória.

O resto da lista vem depois, na ordem que sobrar tempo.

## Antes

- **Ponha sempre `theme=` no endereço.** Sem ele o jogo mede o último tema jogado naquele navegador: em 23/12 uma série inteira da "Holanda" saiu em Capadócia. O cabeçalho da tabela agora diz o tema e a versão da página.
- **Aba nova a cada série** (fechar e abrir o painel). Depois de umas 70 páginas na mesma aba a memória JS ficou em 880 MB, contra uns 90 MB numa aba nova, e cada limpeza de memória do navegador parava o jogo por 2,6 s. FPS médio, pior quadro e "Pico da queda" de uma aba cansada não valem; a GPU mediana vale.
- Painel do aplicativo menor que a tela: a janela emulada de 2560×1440 na aba dá os mesmos 3840×2160 internos da tela cheia.

- Nada mais usando a placa: jogo, vídeo, outra aba com 3D, gravação de tela. A medida de 21/12 saiu inválida porque a placa estava dividida.
- O painel do navegador do aplicativo à mostra e em tela cheia (no 4K com escala de 150%, a janela fica com 2560×1440 em CSS). Escondido, o navegador para de desenhar e a medida não anda.
- O endereço é `https://rbizarello-lang.github.io/Dorf/`, que aceita a query (`?…`) como qualquer página; só a prévia do Claude pede o hash (e nela a série das chaves não existe).
- Cada página termina com o botão "Copiar"; a tabela vai para o `BENCH.md` com a placa, o navegador, a tela e a data.

## 1. O essencial (uns 35 minutos, sozinho)

| Ordem | Endereço | Tempo | O que responde |
|---|---|---|---|
| 1 | `?bench=chaves&theme=holanda` | ~14 min | Holanda, 300 peças, Alta: quanto custa cada mudança visual, uma chave por linha. A página recarrega sozinha entre os passos |
| 2 | `?bench=chaves&theme=novainglaterra` | ~14 min | o mesmo no tema mais carregado de mata |
| 3 | `?bench=classico&benchlevel=ultra&theme=holanda` | ~1 min | se as pausas de 1,5 a 1,9 s do Ultra (matriz de 05/12) acabaram com o #277 |
| 4 | `?bench=grande&theme=holanda` | ~3 min | 1.000 peças na Alta e no Ultra, a primeira medida de mapa grande em GPU real |
| 5 | `?bench&theme=holanda` | ~3 min | o Clássico na Alta e o Relevo nos quatro níveis, comparável com a matriz de 05/12 |

Na série das chaves, a primeira e a última linha são o padrão. Se a GPU das duas difere em mais de ~10%, a placa esquentou ou foi dividida: refaça. O que se lê é "GPU (ms)" no mapa inteiro e "GPU de perto (ms)". `&benchtiles=45` repete com o mapa pequeno e `&benchlevel=ultra` no Ultra, se sobrar tempo.

### O que cada chave desliga

| Chave | O que é | De onde |
|---|---|---|
| `taau=0` | reconstrução do 4K; aqui se espera **ganho** com ela ligada | visual 4, #286 |
| `longe=base` | detalhe completo até 1,6 vez mais longe; o maior custo em triângulos | #286 |
| `vilachao=base` | chão da vila (umas 7 leituras de ruído por pixel dentro dela) | #290 |
| `falesia=base&quina=base` | falésias e a face sem sol delas | #286, #290 |
| `serra=base`, `nuvens=base` | serras (esculpidas no #286; morro e sopé no próprio chão no #298) e nuvens | #286, #289, #298 |
| `macico=base` | serras por família, com a neve e a mata cortadas no pixel, e a clareira no pé; medir nos Alpes ou no Brasil (a Holanda não tem serra) | segunda rodada das montanhas |
| `lago=base` | gelo do lago com fraturas e margem no material do chão; medir no Inverno | segunda rodada das montanhas |
| `foco=base` | foco na ilha | A5, #257 |
| `arte=base` | luz de pintor e mar | A1/A2, #253 e #272 |
| `vento=0&brisa=0` | vento só e brisa | A4/A12, #254, #255 e #272 |
| `figuras=base` | bichos, gente, barcos e veículos esculpidos | #293 |
| `plantas=base` | de perto, só as plantas do quadro (mesma imagem; por software −23% de triângulos com 300 peças) | bagas e plantas do quadro |
| `vida=base` | moradores, barcos e veículos com destino, rebanhos em marcha | leva 1 do tabuleiro vivo |
| `vida=leva1` | rotina por hora, feira, lanternas e reação à jogada | leva 2 do tabuleiro vivo; medir de dia e ao entardecer (lanternas) |
| `vida=leva2` | ofícios em cadeia (montes, carga e carrinho) e barca puxada a cavalo, na Holanda; cortejo da barca sagrada, no Egito; tropa de mulas, no Brasil; caravana de camelos, na Capadócia; cortejo do daimiô, no Oriente; fila de renas, no Inverno; vacas enfeitadas, nos Alpes; transumância das ovelhas, na Provença; bando de perus, na Nova Inglaterra | leva 3 do tabuleiro vivo |
| `vida=leva3` | passo natural da gente, figuras maiores de longe, esteira, poeira e vapor | pedido de 23/12 e segunda auditoria |
| `vida=leva4` | barcos, aves e o cortejo do Egito maiores de longe, roupas mais vivas, poeira das filas | terceira auditoria (25/12) |
| `vida=leva5` | roupas do elenco e carga da tropa com mais contraste contra o chão (só cor) | quarta auditoria (30/12) |
| `trilho=base` | ferrovia que chega na terceira era: Brasil, Provença e Nova Inglaterra | três lotes de trem e dormentes no lugar das pedras |
| `arrozal=plano` | os patamares do arrozal nas encostas do Oriente | triângulos do chão recortado e o fio de água entre degraus, de perto |
| `bandeiras=base` | a bandeira de cada época, no lugar da flâmula lisa | triângulos do pano nos mastros, no Centro, nos barcos e nos telhados dos Alpes |
| `epoca=base` | poço, parada, ruína, baú, moeda, moinho e farol com o desenho de cada lugar | até ~700 triângulos por poço e parada, ~2.200 por torre e moinho; um lote a mais onde duas peças convivem |
| `vazio=base` | ruído do chão das casas vazias e desenho do entorno de perto (folhas, névoa, espuma); medir na Nova Inglaterra, nos Alpes, no Brasil e na Capadócia | #347 e #353, levas 19 e 21 do visual |
| `passeio=0` | o passeio na rua e as casas de perto do tabuleiro (para separar, compare com `casas=base`): com o mapa aberto, o código de `streetDetail.ts` nos shaders do chão, das paredes, das plantas e das figuras (o ramo não roda, mas é compilado) | auditoria de 26/12: +0,7 a +1,1 ms de perto, a confirmar na Holanda (1.000 peças) e na Nova Inglaterra (300) |
| `casas=base` | as até 40 casas mais próximas da câmera com a forma da rua no tabuleiro (Alta e Ultra, câmera a menos de 12) | medir de perto (zoom 6 a 9) com 300 e 1.000 peças, e de longe, onde só sobra o `Discard` nos materiais de casa e telhado; por software +0,5 milhão de triângulos por quadro, o dobro no que refaz a sombra |
| `sombra=base` | sombra das casas, das construções e das figuras com todos os triângulos | medir de perto (zoom 6 a 9) e com o mapa inteiro: por software, 350 mil e 116 mil triângulos a menos no quadro que refaz a sombra; na placa se espera pouco |
| `lotes=talhoes`, `lotes=verdes`, `blocos=faixas`, `preparo=zoom` | ensaios **desligados** por padrão: a linha diz se vale ligar | #273 |

Se pesar, a ordem sugerida pela frente visual para desligar é `longe`, `vilachao`, `falesia`.

### O que cada número decide

| Medida | Se sair assim | Próximo passo |
|---|---|---|
| Pior quadro e "Pior no zoom" do Ultra (3) | abaixo de ~100 ms | fechar o ponto 1 do `BENCH.md`: a causa era a compilação por material das cascatas |
| o mesmo | ainda acima de 1 s | perfilar com `?gpu` e o painel aberto; a pausa vem de outro lugar (driver, troca de nível) |
| GPU com 1.000 peças na Alta (4) | acima de ~10 ms | O7: o ensaio de lotes que tiver ganho na série (1) |
| o mesmo, só no Ultra | Ultra muito acima da Alta | O10: cascatas de 4096 |
| CPU com 1.000 peças (4) | acima de ~8 ms | corte por região no JS (enfeites, `cullProps`) antes de mexer na GPU |

## 2. O que pede mão (uns 10 minutos)

- **Primeira ativação da Maquete** (PR #291). Com o jogo aberto há alguns segundos, ligar "Maquete" em Aa e anotar o pior quadro durante o preparo e quando a base aparece; recarregar entre uma medida e outra. WebGPU e WebGL2 (`?webgl`), Alta e Ultra. Referência do Astra: 717 → 33 ms no WebGPU Ultra; no WebGL2 a pausa continuava. O preparo em WebGPU nunca rodou fora da placa: olhar também o console. **Feito em 23/12, falta** (issue #264): a primeira ativação no WebGL2 na Alta; o 1% low dos cinco segundos depois de ligar, nos dois backends, Alta e Ultra (a tabela só tem o pior quadro); desligar e religar, com os piores quadros; e o tempo de abertura com a Maquete desligada. Os 467 ms do WebGL2 no Ultra, com mais cinco pausas de 267 a 417 ms, são defeito que sobrou, não medida que falta.
- **Figuras, árvores e construções esculpidas** (PR #293). Alta em 4K, 61 e 300 peças, mapa inteiro e de perto, Holanda e Nova Inglaterra. Por software: +10% de triângulos no mapa inteiro e +25% de perto. A série das chaves mede `figuras=base` (bichos, gente, barcos e veículos); vegetação e construções não têm chave, e a comparação delas pede o build de antes, `39b1764`.
- **Acabamento de perto das copas e das tulipas** (figuras, segunda passada, 23/12/2026). Alta em 4K, câmera de perto da mata da Holanda e da Nova Inglaterra: o material da copa ganhou uma leitura de textura. Por software: +1% de triângulos de perto. Sem chave; o build de antes é `6f876d0`.
- **Pesca do Inverno** (PR #298). `?theme=inverno`, Alta em 4K, 61 e 300 peças, de perto do lago. Por software: +5% de triângulos no tema com 60 peças. A pesca não tem chave, e a comparação dela pede o build de antes, `2436db8`; o relevo do mesmo PR volta com `?serra=base`, já na série.
- **Entorno e noite** (PR #296). `?campo=base` no Egito e na Provença, de dia (o entorno seco pintado; onde o entorno é mar, como na Holanda, a chave não muda nada), e `?noite=base` à noite (silhueta da cordilheira, nuvens e pilha). Fora da série das chaves, que mede a Holanda de dia. O corte de leituras de textura do entorno (28 → 18 por pixel no mar, 28 → 5 na areia) vale com e sem a chave: para medi-lo, o build de antes é `c34aa2b`.
- **Cor dos bichos e marcos** (PR #299). `?bichos=base` só troca cores e um clareado à distância no material das figuras, sem leitura de textura nem lote novo: não se espera diferença de tempo. Fora da série; medir só se `figuras=base` pesar. O pé dos maciços na cor do entorno volta com `?campo=base`, na linha acima.
- **Neve do Inverno** (leva 5 do visual). `?neve=base` só troca cores, a força do sol e a conta da neve no telhado, com a mesma leitura de textura: não se espera diferença de tempo. Fora da série.
- **Tom do Oriente, da Capadócia, da Provença e do Brasil** (levas 6 e 7 do visual). `?tom=base` troca cores e, no Oriente, a conta do pé das montanhas no mar, sem leitura de textura nova: não se espera diferença de tempo. Fora da série.
- **Copas à noite e brilho dos lagos** (#325, leva 11 do visual). `?luar=base` à noite e `?cintilo=base` de dia, Alta em 4K, mapa inteiro. As chaves só trocam uniformes: a conta no shader corre com e sem elas, então elas servem para ver a imagem, não o custo. O custo pede o build de antes, `3e9018eb`; não se espera diferença. Fora da série.
- **Estradas** (#331, leva 12 do visual). Holanda e Provença, 300 peças, Alta em 4K, mapa inteiro e de perto. Por software: até 5% a mais de triângulos por peça de estrada, sem draw call a mais. É conserto de geometria e não tem chave; o build de antes é `b749d7a2`.
- **Pé das montanhas** (#334, leva 13 do visual). Brasil, Capadócia e Nova Inglaterra, 300 peças, Alta em 4K, ilha inteira e de perto: `?campo=base` volta as montanhas, `?tom=base` volta o Brasil e a Nova Inglaterra. O pé das montanhas lê a conta do chão no entorno, com mais leituras de textura por pixel só ali, sem objeto a mais. O build de antes é `1d5c98be`.
- **Vilas da Capadócia e dos Alpes, e o pé das montanhas à noite** (#337 e #338). Prioridade baixa: só cor e desenho do chão, sem objeto nem leitura de textura a mais. Alpes e Capadócia, 300 peças, Alta em 4K. As vilas voltam com `?tom=base`; o build de antes é `044cc844`.
- **Lavouras do Brasil e da Nova Inglaterra** (#340, leva 16 do visual). 300 peças, Alta em 4K, mapa inteiro e de perto, com e sem `?tom=base`. O custo novo é por pixel do chão nas lavouras: um ruído e um cosseno a mais, dentro de um ramo por uniforme. Triângulos e draw calls iguais no smoke.
- **Estações da Holanda** (#341, leva 17 do visual). Holanda no inverno (`?estacao=3`) contra o verão (`?estacao=1`), 300 peças, Alta em 4K; `?tom=base` volta às cores de antes. São uniformes de luz e cor, sem triângulo nem draw call a mais: não se espera diferença.
- **Relevo na vista de jogo** (#345, leva 18 do visual). Prioridade baixa: a laje das casas vazias cercadas de peças lê uma textura a mais, sem objeto novo. Nova Inglaterra e Egito no Relevo, 60 peças, Alta em 4K; `?arte=base` e `?tom=base` voltam.
- **Entorno seco de perto** (#347, leva 19 do visual). **Prioridade alta entre as visuais:** duas leituras de ruído a mais por pixel do entorno seco, dentro de um ramo, só de perto, onde a folga em 4K era de menos de 1 ms. Brasil e Capadócia, Alta em 4K, câmera de perto e a abertura da partida (6 peças, a câmera já abre perto), com e sem `?vazio=base`. Triângulos e draw calls iguais. Se pesar de perto, é a primeira chave a desligar.
- **Brilho do rio de perto** (#349, leva 20 do visual). Holanda e Provença, Alta em 4K, de dia, câmera de perto sobre um rio com sol, com e sem `?cintilo=base`. O custo novo é aritmética por pixel da água de perto, sem leitura de textura nem draw call a mais.
- **Egito e Provença** (#357, leva 22 do visual). Prioridade baixa: 300 peças, Alta em 4K, mapa inteiro e de perto. O custo novo é só de geometria: por software, +1,4% de triângulos na ilha do Egito, pombal de 2.050 para 2.514 de perto, nenhum draw call a mais. Sem chave; o build de antes é `ad9ad562`.
- **Copas da Nova Inglaterra e cantos das peças** (#358, leva 23 do visual). Três senos por pixel nas copas e uma segunda leitura de costura só perto dos cantos; menos triângulos na lavoura. Nova Inglaterra e Capadócia, 300 peças, Alta em 4K, mapa inteiro e de perto, com e sem `?arte=base` e `?tom=base`. As duas chaves voltam também outras levas: dizem o custo somado, não só o desta. O build de antes é `ef5bcb00`. A Nova Inglaterra sai junto com o item 2 lá de cima (`arte=base` está na série; `tom=base`, à mão).
- **Clima em frente e fumaça** (`docs/propostas/clima-e-ar/`, ligados por padrão). Contra `?ar=base`, Alta em 4K, 61 e 300 peças, mapa inteiro e de perto: com tempo seco (está no `?bench=chaves`) e com o clima em curso (`__weather('rain', 32)`, `'fog'` no lugar da chuva na Nova Inglaterra). O chão molhado lê ruído e calcula anéis por pixel, então o custo que importa é o da vista de perto; só a placa responde.
- **Obras no tempo** (PR #405; **a primeira leva foi medida em 30/12, sem custo**). Holanda, 61, 300 e 1.000 peças, Alta e Ultra em 4K, de perto e na vista de jogo, com três a cinco obras abertas, com e sem `?obra=base`. A sombra se refaz uma vez por segundo enquanto alguma parede sobe: olhar o pior quadro, não só a mediana. Com a leva 2, comparar também com `?obra=leva1`: a estrada e a água reenviam à placa a faixa de vértices da peça a cada quadro da obra. Com a leva 3, contra `?obra=leva2`: `__sobe(5)` com 300 peças abre a reforma da vila inteira (o momento mais pesado), e seis lavouras em colheita no outono.
- **Auto e resolução dinâmica em 4K**: jogar uns 2 minutos no Auto com 300 peças e ver em `?debug` se a escala desce até o piso.
- **Ampliação nítida** (A9, `?amplia=fsr&quality=medium`): Média em 4K com e sem a chave. Ligar por padrão é do Roger, e pede também uma placa integrada.
- **Quadro de fim** (`?quadro`): tempo da foto no Cinema. Ligar por padrão é do Roger.

## Medidas por software que servem de base (WebGL2, Holanda, semente 42, Alta)

| | 21/12 (antes do #277) | 22/12 |
|---|---|---|
| 1.000 peças: draw calls / triângulos | 185 / 3,03 milhões | 175 / 2,71 milhões |
| 300 peças: draw calls / triângulos | 117 / 929 mil | 117 / 874 mil |
| Programas de shader até jogar no Ultra | 116 | 61 (igual à Alta) |
| Montagens de material na abertura (61 peças) | 177 | 70 |
