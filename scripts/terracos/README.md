# Ateliê de terraços regionais

Ensaio separado para computador. A entrada normal do Vite continua sem o experimento. O código de `build.mjs` adapta uma cópia durante a transformação do Vite e interrompe a montagem se os pontos de inserção mudarem. A saída fica em `.cache/terracos-regionais`. Partidas, preferências e backups da edição usam o prefixo `socalcos.`.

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

Abra `.cache/terracos-regionais/Retalhos-Terracos/Atelie.html`. Para transportar, copie a pasta completa. O arquivo `Encaixe.html` inclui um diálogo de ensaio. O botão de continuar o remove e libera a mesma partida. O desfazer usa o saldo normal de Terra contínua.

## Decisões do ensaio

- O capim é a vista inicial. O terreno recebe dois cortes por degrau, na base e na crista. No acabamento de pedra, só as faces escolhidas recebem as juntas. Elas interpolam a altura dos triângulos do capim. As duas variantes compartilham o mesmo apoio.
- A continuidade usa a coordenada das faixas no mundo após a deformação. Só se eleva uma borda quando ambas as peças têm culturas compatíveis, quatro ou mais setores de campo e a borda correspondente de plantação. Vilas, água, trilhos e peças especiais impedem a elevação. O encontro com a borda livre volta à cota de origem.
- Os perfis vêm da cultura do tema. A Provença acompanha três canteiros de lavanda por faixa. A Holanda usa quatro de tulipas com degraus baixos e só uma fiada quando há pedra. Em Chamonix o kit de cevada representa o feno. A direção original dos talos varia por peça. Uma roçada comum modula a cor e a altura das hastes ao longo do mapa e revela os trechos de rocha.
- A altura é visual. O encaixe continua sujeito às regras do jogo. Os triângulos geram um índice local para apoiar as plantas sem mudar as posições horizontais. A máscara de bordas integra a assinatura usada para refazer as vizinhas.
- A medida de emenda cobre seis lados e duas composições de lavoura. Na Provença os giros são independentes. Nos outros temas são seis pares de giros por lado. A distância entre polilinhas usa a malha efetiva e considera o topo nos cantos onde a saia tem vértices sobrepostos. A consulta de altura tem verificação separada.
- Os enquadramentos e as jogadas guiadas ficam em `paisagens.mjs`. `replay.mjs` usa a Provença para conferir a assinatura após reconstrução, replay, desfazer e repetição. `validar.mjs` percorre os três cenários na pasta final, joga e desfaz as demonstrações, confere o enquadramento e inicia partidas livres.
- `custo.mjs` mede o chão assentado e registra a mediana e o máximo de 11 amostras de desenho em qualidade Alta. O orçamento específico do ensaio é de até 10% a mais de triângulos do chão em cada vale. `THEMES=chamonix,holanda` restringe a medição ou as capturas. A montagem exige todas as fotos WebGPU com câmera e iluminação compatíveis.
- Antes de uma integração, reavaliar o apoio de construções e o fantasma em terrenos mistos. O experimento não altera as regras nem expande a elegibilidade para esses terrenos.
