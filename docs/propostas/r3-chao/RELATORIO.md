# Rodada 3 — chão legível no panorama (item 3)

O prado do Brasil deixa de parecer uma superfície enrugada no zoom aberto. A inclinação miúda das normais e a sombra das cavidades diminuem pela distância e pelo tamanho projetado no pixel; de perto, reaparecem em manchas. Pedras reais, plantas, encostas largas e sulcos das lavouras continuam presentes.

Base `21ccbd4`, após o PR #160; branch `codex/r3-chao`. A alteração de produto fica em `src/render/materials.ts`. Não muda a geometria, o posicionamento dos objetos nem os arquivos reservados ao Claude. A água mostrada aqui é a da base: o item 4 tem PR próprio. Merge pelo Roger.

## Antes e depois na RTX 3060

Chrome 158.0.8127.38, Windows/ANGLE D3D11, 1280 × 800, Alta. Semente 11, 45 jogadas automáticas, animações em `timescale=0.01`. Consultas, contadores e console nos arquivos `antes-chao.json` e `depois-chao.json`.

| Vista | Antes | Depois |
|---|---|---|
| Brasil, panorama | ![](antes-brasil-panorama.jpg) | ![](depois-brasil-panorama.jpg) |
| Brasil, prado próximo | ![](antes-brasil-perto.jpg) | ![](depois-brasil-perto.jpg) |
| Brasil, vila próxima | ![](antes-brasil-vila.jpg) | ![](depois-brasil-vila.jpg) |
| Egito, próximo | ![](antes-egito-perto.jpg) | ![](depois-egito-perto.jpg) |
| Oriente, panorama | ![](antes-oriente.jpg) | ![](depois-oriente.jpg) |
| Brasil, WebGL2 | ![](antes-brasil-webgl.jpg) | ![](depois-brasil-webgl.jpg) |

## Custo e validação

Nenhum triângulo ou passe novo em qualquer tema. Brasil, `stress=300`, semente 42, Alta, animação pausada (301 peças contando a inicial):

| Vista | Triângulos antes → depois | Draw calls antes → depois | Instâncias |
|---|---:|---:|---:|
| Panorama | 1.638.189 → 1.638.077 (−0,007%) | 130 → 128 | 48.160 → 48.160 |
| Zoom 9 | 2.640.926 → 2.640.902 (−0,001%) | 146 → 146 | 48.160 → 48.160 |

Registros em `fixo-antes-custo.json` e `fixo-depois-custo.json`, todos com `shadowDraws=0`. A pequena variação vem de efeitos passageiros. O chão conserva exatamente 514.535 triângulos. FPS e CPU são apenas observações da execução, sem isolamento de outras tarefas.

- `npm run check`: typecheck, knip, 27 grupos de testes, 600 partidas e build passaram.
- `npm run smoke`: 21 casos passaram em GPU física, inclusive WebGPU, WebGL2, Alta, Ultra, buffers e troca de hora/qualidade; saída em `smoke.txt`.
- Capturas inspecionadas, sem erros de JavaScript ou de compilação de shader.

Para reproduzir: `node docs/propostas/r3-chao/capturar.mjs dist/index.html <pasta> depois chao` após o build. Para custo, grupo `custo` com `THEMES=brasil`; `QUALITY=ultra` permite repetir nesse nível. O script usa porta livre e recusa renderização por software. Os adaptadores `gpu-real.mjs` (smoke em Chrome/D3D11) e `testes-windows.mjs` (spawn de npx no Windows) podem ser carregados por `NODE_OPTIONS=--import=file:///.../arquivo.mjs`. Nenhum teste é omitido pelo adaptador.
