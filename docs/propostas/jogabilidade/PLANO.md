# Retalhos: plano de jogabilidade

30 de novembro de 2026. Frente de jogabilidade e experiência: ritmo, feedback, controles, onboarding, progressão, segredos e Almanaque.

## Resumo

O jogo se joga bem e não dá erro. O que atrapalha é a primeira partida, que fala demais antes da primeira peça, a câmera, que não acompanha a ilha, e a jogada, que conta pouco do que rendeu. Depois de poucas partidas não sobra o que liberar.

O plano tem cinco rodadas. O Roger o aprovou em 30/11. A J1, a J2, a J3 e a rodada 5 da J4 (J4.2 a J4.5) estão na `main` desde 01/12 (PR #147), e a rodada 6 (J4.6 e J5.1) e a rodada 7 (caderno de campo, J4.1, e descoberta causada, J5.2, com bichos que passam a viver na peça do segredo) estão prontas em PR próprio (#149). Com isso o plano inteiro está em PR. A rodada 8 (01/12, fora do plano original) levou a descoberta causada às paisagens que faltavam: o mangue do uçá na Guanabara, o pouso de tropa no Brasil, a raposa branca no Inverno e o nilômetro com os escribas no Egito, no mesmo PR. O que mudou em relação ao plano está no [relatório](RELATORIO.md).

1. **Começar jogando (J1 e J3, prontas).** A primeira visita abre no tabuleiro, o recorde e o desfazer param de enganar, a câmera ganha a tecla C e o placar final reabre. A J3 leva a ajuda do texto para o mapa.
2. **Fazer cada jogada contar o que rendeu (J2, pronta).** Etiqueta com a origem dos pontos, missão com progresso, câmera que acompanha a ilha e avisos que não se perdem.
3. **Dar motivo para voltar (J4 e J5; a J4 inteira e a J5.1 prontas).** Um caderno de campo por paisagem, marcas pessoais, sequência do Desafio do dia e segredos que nascem do que a pessoa monta, sobre o #137.

Nenhum item muda regra, pontuação ou replay. O que achei de regras, de visual e de otimização está no fim do plano, para as outras frentes.

Duas decisões são do Roger e estão na última seção: se a câmera que acompanha nasce ligada e se o caderno de campo libera cosméticos.

## Diagnóstico

O jogo não trava nem dá erro de console. Os atritos estão na primeira partida, na câmera e no que a jogada conta a quem joga, e a progressão acaba cedo.

Joguei o Clássico na Holanda pelo mouse e pelo teclado, seguindo o "Onde encaixa", e li o fluxo da partida no código. Base: `main` em `eff5f64`, WebGL2 por software, 1440×860, semente 11. As duas avaliações anteriores usaram `?auto` e os ganchos, então esta é a primeira que passa pelo caminho de quem joga. O celular ficou de fora, como nas avaliações anteriores.

| Frente | O que acontece hoje | Onde vi |
| --- | --- | --- |
| Onboarding | A primeira tela é a ajuda inteira, com 5 abas e 6 regras, antes da primeira peça. Ao fechar, uma dica repete o básico e a faixa do rodapé repete os controles. | Abertura; `start()` chamava `showHelp()` |
| Onboarding | Chegam 5 dicas de texto nos 8 primeiros lances. Cada uma some em 11 s e nenhuma aponta para o lugar do mapa de que fala. | Registro da partida |
| Onboarding | A dica "Nova era" abre e, 1,5 s depois, as cartas da era abrem por cima dela. | Captura da escolha de era |
| Feedback | A linha "recorde" repete o placar durante a primeira partida ("recorde 10" depois do primeiro lance). | `hud.setScore` |
| Feedback | Clima e Onde encaixa aparecem riscados quando desligados e parecem recursos bloqueados. | CSS de `aria-pressed` |
| Feedback | A etiqueta do fantasma mistura pontos com aparência ("+10 · 1 sobe") e não diz o que a jogada faz à pilha nem às missões. A missão "exatamente N" estoura sem aviso. | Etiqueta em `main.ts` |
| Feedback | O estandarte da missão mostra a meta ("16+"), não o progresso, e o cartão dobrado diz só "3 missões". | `questMarker`, `quest-fold` |
| Feedback | Cabem 3 avisos por vez e os mais antigos são cortados. A liberação de uma peça especial pode sumir atrás do resumo da jogada. | `hud.toast` |
| Controles | A câmera só é enquadrada no começo e no fim. No lance 9 a etiqueta da melhor casa já estava atrás da barra de botões, e com 17 peças a ilha não cabia mais na tela. | Capturas da partida |
| Controles | A sugestão do Onde encaixa que cai fora da janela não é desenhada. A pessoa vê "2º" sem "1º" e não sabe que existe. | `updateMarkers` esconde o que está fora |
| Controles | Desfazer refaz a partida pelo replay e a câmera pula para o enquadramento inicial. Não há tecla para ver a ilha inteira. | `newGame` chama `frameCamera(true)` |
| Ritmo | Jogando razoavelmente a pilha não desce no começo (50 peças no lance 14). O Clássico do jogador guloso dura cerca de 100 peças, e a Era I acaba perto do lance 14. | Partida e `npm run balance -- 30` |
| Ritmo | Fechado o placar final, ele não reabre. Não dá para olhar a paisagem e depois voltar ao filme ou ao compartilhar. | `showGameOver` só roda uma vez |
| Ritmo | A dica "Pilha acabando" aparece na Partida rápida e manda buscar peças que o modo não devolve. | Partida rápida de 30 peças |
| Progressão | Tudo o que se libera (3 peças especiais e 3 monumentos) sai em poucas partidas: 8 missões, 30 interações e 6 sítios. Depois resta só o recorde por modo e tema. | `progress.ts` |
| Progressão | Bater o recorde e desfazer deixava o recorde num placar que não existe mais. A partida retomada competia com o próprio recorde. | `noteBest`, `undo` |
| Segredos | Na `main` o jogo não guarda quais segredos já foram achados. Alguns disparam por contagem de peças (a Esfinge na 38ª), não por algo que a pessoa fez. | `Theme.eggs`; o #137 traz a seção do Almanaque |
| Segredos | Os "sítios escondidos" são carimbos sempre à vista, e no mar o carimbo é um traço cinza difícil de ler. | Captura do lance 9 |

A partida completa, seguindo o "Onde encaixa" do começo ao fim, teve 91 peças e 4.492 pontos, com as eras nos lances 13, 37 e 71 e 9 dicas. Em 11 dos 90 lances a primeira sugestão estava coberta por um cartão ou não foi desenhada, e em 6 deles afastar o zoom não bastou e foi preciso arrastar o mapa. Só 2 das 6 missões oferecidas foram cumpridas, porque a sugestão olha os pontos da jogada e não a missão. Nessa primeira partida já saíram 1 das 3 peças especiais e 2 dos 3 monumentos.

Um achado é da frente de regras, não desta: as interações rendem 22 de 4.644 pontos por partida do jogador guloso (0,5%) e a influência rende 13. Mesmo assim elas ocupam uma dica, uma aba da ajuda, 4 das 8 cartas da era, a estação e uma regra do Desafio do dia.

## Plano priorizado

O plano tem cinco rodadas, da mais barata e segura para a que pede mais desenho. Nenhum item muda regra, pontuação ou replay, então nenhum pede `SAVE_VERSION` novo.

Esforço: P é até meio dia de um agente, M é um a dois dias, G é mais que isso e pede protótipo antes de fechar o desenho.

### J1. Tirar os atritos da primeira partida

Esta rodada já está feita em protótipo, no PR rascunho da branch `claude/project-thread-v4j1md`. São ajustes pequenos, cada um conferido no navegador, e a parte de recorde e de dicas tem teste novo (`tests/record.ts`).

| Item | O que muda | Como conferir |
| --- | --- | --- |
| J1.1 Começar jogando | A primeira visita abre no tabuleiro. A ajuda completa fica no **?**, e a dica "Comece por aqui" espera a primeira jogada em vez de sumir em 11 s. | Abertura sem diálogo; a dica segue na tela aos 14 s e sai na 1ª jogada |
| J1.2 Linha do recorde | Sem recorde anterior a linha some. Com recorde, mostra "recorde N" e, quando a partida passa dele, "novo recorde · antes N". | Primeira partida sem a linha; segunda com "recorde 1.087" |
| J1.3 Botões de ligar | Só o som mudo fica riscado. Clima e Onde encaixa ganham um anel na cor do tema quando estão ligados. | Captura da barra |
| J1.4 Onde encaixa à vista | Ao ligar as sugestões, a câmera desliza o mínimo para as três etiquetas ficarem livres dos cartões. | As três etiquetas dentro da tela e fora da barra |
| J1.5 Desfazer sem susto | A câmera fica onde estava, e o recorde batido pela jogada desfeita volta ao valor de antes. Hoje dá para bater o recorde, desfazer e ficar com ele. | A mesma casa no mesmo ponto da tela antes e depois; teste do recorde |
| J1.6 Tecla C | Enquadra a ilha inteira a qualquer momento. Hoje isso só acontece no começo e no fim. | Captura depois da tecla |
| J1.7 Placar final que volta | "Ver a paisagem" fecha o placar, e um botão "Placar final" o reabre. Hoje, fechado o placar, ele não volta. | Fechar e reabrir no fim da partida |
| J1.8 Dicas que esperam | A dica cede a vez ao diálogo e volta depois dele, então "Nova era" não fica mais embaixo das cartas. "Pilha acabando" não aparece em modo de pilha fixa, onde o conselho era falso. | Teste das dicas |
| J1.9 Etiqueta do fantasma | A etiqueta diz quando a jogada cumpre missão, rende peças ou faz perder uma missão. | Fantasma numa casa de missão |

### J2. Fazer a jogada contar o que rendeu

Frente de feedback e ritmo. É a rodada de maior efeito por jogada, porque mexe no que se lê 100 vezes por partida.

| Item | O que muda | Esforço | Risco e cuidado | Como medir |
| --- | --- | --- | --- | --- |
| J2.1 Etiqueta em duas linhas | A 1ª linha traz os pontos e de onde vêm (bordas, perfeito, missão). O que é só paisagem ("1 sobe", "2 crescem") desce para a 2ª linha, em tom menor. | M | Etiqueta grande cobre o mapa: teto de duas linhas. | Capturas do fantasma em 4 modos |
| J2.2 Missão com progresso | O estandarte mostra "5/7" em vez de só o alvo, e o cartão fechado mostra a missão mais perto de fechar. | P | Pouco. | Captura de uma missão a 2 peças do fim |
| J2.3 Câmera que acompanha | Quando a peça assenta fora da área livre, a câmera desliza o mínimo, pela mesma conta do enquadramento. Dá trégua quando quem joga mexe na câmera, e tem opção em Aa. | M | Câmera que briga com o jogador: por isso a trégua e a opção. | Partida guiada sem tocar na câmera: nenhuma sugestão coberta ou fora da tela |
| J2.4 Avisos em fila | Hoje o quarto aviso derruba o mais antigo. Passa a haver fila com dois à vista, e desbloqueio e recorde viram um cartão que espera o clique. | M | Fila longa atrasa o aviso: juntar os de mesma jogada. | Nenhum aviso perdido no registro da partida |
| J2.5 Fim de pilha | A última peça é anunciada: o rótulo do contador vira "última" e um aviso diz de onde vêm mais peças. O vermelho com 5 peças ou menos e a dica "Pilha acabando" já existiam (conferido ao implementar). | P | Pouco. | Captura com 5 peças e com 1 |
| J2.6 Seta para a sugestão | Sugestão fora da tela ganha uma seta na borda. Vale quando a câmera que acompanha está desligada. | P | Pouco. | Captura com zoom fechado |

### J3. Ensinar jogando

Frente de onboarding. Depois da J1 a primeira tela já é o jogo; aqui a ajuda passa do texto para o mapa.

| Item | O que muda | Esforço | Risco e cuidado | Como medir |
| --- | --- | --- | --- | --- |
| J3.1 Três jogadas guiadas | Na primeira partida, um anel no mapa mostra onde encaixar, depois pede um giro, depois aponta a etiqueta de pontos. Dá para pular a qualquer momento. | G | Tutorial que prende: pular sempre à mão, e só uma vez. | Três primeiras jogadas sem abrir a ajuda |
| J3.2 Ritmo das dicas | No máximo uma dica a cada três jogadas, com fila por prioridade e ancorada no lugar de que fala (missão, pilha, era). | M | Dica que chega tarde demais: as de perigo furam a fila. | Registro da partida: nenhuma jogada com duas dicas |
| J3.3 Dicas vistas | A ajuda ganha a lista das dicas já mostradas, para reler. | P | Pouco. | Abrir a ajuda depois de 10 jogadas |
| J3.4 O que muda em cada modo | Uma frase por modo no menu e um cartão curto na primeira vez que o modo abre, no lugar do texto na ajuda. | M | Texto demais: três linhas por cartão. | Abrir cada modo pela primeira vez |
| J3.5 Linha da era mais curta | Estação e modo saem da linha e vão para a dica de contexto. | P | Pouco. | Captura do placar |

### J4. Dar motivo para voltar

Frente de progressão e Almanaque. Hoje as três peças especiais e os três monumentos se liberam em poucas partidas, e depois disso só o recorde muda.

| Item | O que muda | Esforço | Risco e cuidado | Como medir |
| --- | --- | --- | --- | --- |
| J4.1 Caderno de campo | Seis a oito marcos por paisagem, ligados ao tema (fechar uma mata grande, chegar à última era, achar todos os sítios). A recompensa é só cosmética: brasão, cor da casa, moldura da foto. | G | Virar lista de tarefas: poucos marcos, nenhum por repetição. | Ainda há o que liberar depois de 20 partidas simuladas |
| J4.2 Marcas pessoais | O placar final compara a partida com o próprio histórico: maior mata, mais encaixes perfeitos, maior vila. | M | Pouco. | Placar final de duas partidas seguidas |
| J4.3 Desafio do dia | Sequência de dias e um calendário de 14 dias. O texto de compartilhar marca se o "Onde encaixa" foi usado. | M | Sequência como obrigação: quebrar não tira nada. | Três datas seguidas com `?seed=` |
| J4.4 Encerrar o Zen | "Encerrar e ver o resumo" dá ao Zen um placar final, que hoje ele não tem. | P | Pouco. | Encerrar com 30 peças |
| J4.5 Link da partida | Copiar o link com semente, tema e modo, no fim e no menu. | P | Pouco. | Abrir o link em janela nova |
| J4.6 Almanaque com abas | Paisagens, Caderno, Segredos, Recordes e Cópia de segurança, no lugar da lista comprida. | M | Depende do #137, que cria a seção de segredos. | Captura de cada aba |

### J5. Segredos descobertos por quem joga

Esta rodada parte do #137, que já traz a seção "Segredos das paisagens" no Almanaque e o texto de cada segredo, e não repete o que ele faz.

| Item | O que muda | Esforço | Risco e cuidado | Como medir |
| --- | --- | --- | --- | --- |
| J5.1 Pista e "ver no mapa" | O segredo não achado aparece como "?" com uma pista. O achado na partida atual ganha "ver no mapa". O menu de temas mostra "2 de 5". | M | Pista que entrega tudo: uma frase, sem números. | Almanaque antes e depois de um segredo |
| J5.2 Descoberta causada | Os segredos que hoje dependem de contagem (a Esfinge na 38ª peça, a milésima peça) passam a nascer de algo que o jogador monta: um grupo, uma vizinhança, uma forma. Um por tema, cosmético, com vestígio que fica no mapa. | G por tema | Cada tema é um PR. A Holanda fica com a Astra. | Teste de gatilho em `tests/eggs.ts` e captura |
| J5.3 Sítios com nome | **Já existia na `main`** (conferido em 30/11): com o mouse no carimbo, a etiqueta diz "◆ Tesouro: +2 peças". O plano errou ao listar. | Nenhum | A leitura do carimbo no mar segue com a frente visual. | Captura com o mouse no carimbo |

### Para as outras frentes

- **Regras:** o peso das interações e da influência (0,5% do placar), a duração da partida (cerca de 100 peças no Clássico, com a pilha quase sem cair) e o ritmo das eras (a Era I acaba perto do 14º lance).
- **Visual:** o carimbo de sítio sobre o mar, que hoje é um traço cinza, e as etiquetas que passam por baixo da barra de botões.
- **Otimização:** o desfazer refaz a partida inteira pelo replay, então o custo cresce com o tamanho dela. Vale medir numa partida de 100 peças.

## Ordem de execução e o que fica fora

A ordem segue o caminho de quem joga: primeiro o que se vê em toda jogada, depois o que se vê uma vez, depois o que traz a pessoa de volta.

| Rodada | Entra | Depende de | Um PR ou vários |
| --- | --- | --- | --- |
| 1 | J1 inteira | Revisão e merge do PR rascunho | Um, já aberto |
| 2 | J2.2, J2.5 e J2.6, os três pequenos | J1 | Um |
| 3 | J2.1, J2.3 e J2.4 | J1. A J2.3 usa o enquadramento que a J1.4 já chama | Um por item, porque cada um pede capturas próprias |
| 4 | J3.2, J3.3 e J3.5, depois J3.1 e J3.4 | J1.8, que deu fila às dicas | Dois |
| 5 | J4.4 e J4.5, depois J4.2 e J4.3 | Nada | Dois |
| 6 | J4.6 e J5.1 | Merge do #137 | Um |
| 7 | J4.1 e J5.2, tema a tema | J4.6 e J5.1 | Um por tema |

Duas decisões são do Roger antes das rodadas 3 e 7:

1. **A câmera que acompanha a ilha nasce ligada ou desligada?** Recomendo ligada, com a opção em Aa, porque o atrito aparece já no 9º lance de uma partida nova.
2. **O caderno de campo libera cosméticos ou só registra?** Recomendo cosméticos pequenos (brasão, cor da casa, moldura da foto), porque registro sem recompensa não dá motivo para a partida seguinte.

O que fica fora deste plano:

- **Celular e toque.** Ficaram fora das avaliações anteriores, a pedido do Roger, e seguem fora aqui.
- **Jogar só pelo teclado.** Mover o fantasma pelas casas com as setas é um trabalho de acessibilidade à parte, maior que qualquer item acima.
- **Mudar regra ou pontuação.** O que achei nessa direção está na lista para a frente de regras.
- **A Holanda e as branches `astra/*`.** A J5.2 pula a Holanda enquanto a Astra trabalha nela.
