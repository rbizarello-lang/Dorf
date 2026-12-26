# Clareza das jogadas (26/12/2026)

Cinco impressões do Roger jogando a versão publicada; a primeira era elogio, as outras quatro viraram mudança.

| Pedido | O que mudou |
|---|---|
| "O alvo de encaixe não deve estar disponível sempre" (lido como o botão do alvo, "Onde encaixa") | ajudas contadas: 3 no começo, mais uma por missão cumprida e por nível da vila; uma por peça. O número fica no botão |
| "3 e 5 se confundem" | placar, pilha, números que sobem e placar final passam da Caprasimo para a Nunito 800 (`numeros-antes-depois.jpg`) |
| "Não fica claro se diferentes tipos de plantação pontuam igual" | pontuam, encaixam e agrupam igual (conferido no núcleo, em todos os temas: `tests/clareza.ts`). Uma dica diz isso na hora em que duas culturas se encostam, e a ajuda e o README também |
| "Mais cards explicativos durante a evolução do jogo" | cartões de marco e o motivo da virada no diálogo das cartas da era (`cartoes.jpg`) |

**Quantas ajudas:** em 12 partidas do Clássico jogadas pela IA gulosa, a partida média tem umas 90 peças, 2 missões cumpridas e 3 níveis: cerca de 8 ajudas, uma a cada 11 peças.

**Não muda** ponto, peça, replay nem `SAVE_VERSION`. **Conferido:** `npm run check`; Egito (Clássico), Holanda (Partida rápida) e Provença (Zen) jogados no navegador, com recarga no meio. **De fora:** as três jogadas guiadas da primeira partida seguem com o anel, e a etiqueta de pontos do fantasma não mudou.
<<<<<<< origin/main
=======

## Segunda rodada (26/12/2026)

| Pedido, ao ler o resultado da primeira | O que mudou |
|---|---|
| "Que a peça tome a aparência da vegetação ao qual foi unida" | a peça toma a cultura do campo a que se encosta, já no fantasma (`lavouras-antes-depois.jpg`). Nas partidas do teste, 96% das divisas entre lavouras ficam com a mesma cultura |
| "Um efeito visual, um passeio panorâmico, uma foto, algo que marque as transições de níveis" | a câmera vai ao Centro, a vila muda com a onda dourada, a câmera sobe girando em volta da ilha e sai um cartão-postal, que dá para guardar (`virada-de-nivel.jpg`) |

**Escolhas:** o passeio dura 9 s e qualquer clique ou tecla o pula; as cartas da era abrem depois dele, com a foto. A peça que emenda dois campos já postos de culturas diferentes toma a do lado com mais bordas em comum, e o outro lado não muda: a peça assentada nunca troca de cara. A foto usa a moldura do tema, a mesma que o caderno de campo libera no modo foto.

**Não muda** ponto, peça, replay nem `SAVE_VERSION`; mapas salvos abrem com as lavouras já unidas. **De fora:** GPU real e celular de verdade.
>>>>>>> HEAD
