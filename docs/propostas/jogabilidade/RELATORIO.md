# Jogabilidade: plano J1 a J5 e protótipo da J1

O [plano](PLANO.md) parte de uma partida jogada pelo mouse e pelo teclado (não por `?auto`) e ordena cinco rodadas: atritos da primeira partida (J1), o que a jogada conta (J2), ensinar no mapa (J3), progressão e Almanaque (J4) e segredos causados por quem joga (J5, sobre o #137).

A J1 está nesta branch: a primeira visita abre no tabuleiro, a linha do recorde só aparece quando há recorde de outra partida, o desfazer mantém a câmera e devolve o recorde batido, a tecla `C` enquadra a ilha, o "Onde encaixa" traz as sugestões à vista, o placar final reabre e a etiqueta do fantasma diz "cumpre missão" e "+N peças". Nada muda em regra, pontuação ou replay (sem `SAVE_VERSION` novo); o valor de `best.<modo>.<tema>` ganhou `prev` e `prevSeed`, opcionais.

Conferido com `npm run check` (teste novo `tests/record.ts`), com o smoke nos casos WebGL2 (os de WebGPU perdem o dispositivo neste contêiner, também na `main`) e no navegador, por capturas. Não foi conferido em GPU de verdade nem no toque.

![Antes e depois da J1](j1.jpg)
