# Ateliê de terraços da Provença

Ensaio separado para computador. A entrada normal do Vite continua sem o experimento. O código de `build.mjs` adapta uma cópia durante a transformação do Vite e interrompe a montagem se os pontos de inserção mudarem. A saída fica em `.cache/taludes`. Partidas, preferências e backups da edição usam o prefixo `taludes.`.

## Como reproduzir

Na raiz do checkout, com as dependências do jogo e Chromium disponíveis, execute os comandos abaixo em PowerShell. As capturas de referência requerem WebGPU. No Windows, indique o executável do navegador em `CHROMIUM_PATH` e use `DORF_GPU_REAL=1` para uma GPU física.

```powershell
npm run check
npm run smoke
node_modules/.bin/tsc.cmd --ignoreConfig --noEmit --strict --skipLibCheck --target ES2022 --module ESNext --moduleResolution Bundler --types vite/client scripts/terracos/emendas.ts
node_modules/.bin/rolldown.cmd ./scripts/terracos/emendas.ts --file .cache/teste-emendas.mjs --format esm --platform node
node .cache/teste-emendas.mjs
node scripts/terracos/build.mjs
$env:GL='0'
node scripts/terracos/replay.mjs
node scripts/terracos/capturas.mjs
$env:GL='1'
node scripts/terracos/replay.mjs
node scripts/terracos/capturas.mjs
node scripts/terracos/montar.mjs
node scripts/terracos/validar.mjs
node scripts/terracos/custo.mjs
```

Abra `.cache/taludes/Retalhos-Taludes/Atelie.html`. Para transportar, copie a pasta completa. O arquivo `Encaixe.html` inclui um diálogo de ensaio. O botão de continuar o remove e libera a mesma partida. O desfazer usa o saldo normal de Terra contínua.

## Decisões do ensaio

- O capim é a vista inicial. A pedra colore partes do mesmo talude. As juntas são cortes interpolados. Os dois acabamentos recebem os mesmos vértices para permitir uma comparação controlada.
- A continuidade usa a coordenada das faixas no mundo após a deformação. Só se eleva uma borda quando ambas as peças têm lavanda, quatro ou mais setores de campo e a borda correspondente de plantação. Vilas, água, trilhos e peças especiais impedem a elevação. O encontro com a borda livre volta à cota de origem.
- A altura é visual. O encaixe continua sujeito às regras do jogo. Os triângulos geram um índice local para apoiar as plantas sem mudar as posições horizontais. A máscara de bordas integra a assinatura usada para refazer as vizinhas.
- A medida de emenda cobre seis lados, seis giros independentes de cada peça e duas composições de lavoura. A distância entre polilinhas usa a malha efetiva. A consulta de altura tem verificação separada.
- A semente 26 depois de 17 jogadas permite testar a peça em (-1, -3), giro zero. A comparação por assinatura cobre assentamento, reconstrução, replay, desfazer e repetição. O custo local usa a mesma semente depois de 39 jogadas.
- Para uma futura integração, comparar a concentração de triângulos por peça e retirar os cortes de alvenaria desnecessários no capim se a decisão visual dispensar a equivalência de malhas. Reavaliar o apoio de construções e o fantasma em terrenos mistos antes de ampliar o alcance.
