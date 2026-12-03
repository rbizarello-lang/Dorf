# Rodada 3 — brilho da água (item 4)

O mar do Inverno deixa de ocupar toda a vista com reflexos brancos: bancos de água calma interrompem as ondas miúdas, e o brilho solar perde força com a distância e o ângulo rasante. Nos rios, a correnteza controla a ondulação; as esteiras, os anéis dos peixes, a espuma e a transparência continuam ativos.

Base: `21ccbd4` da main, já com o PR #160. Branch: `codex/r3-agua`. Alteração de produto apenas em `src/render/materials.ts`, sem malhas novas, sem novos passes e sem alteração nos arquivos do Claude. O merge cabe ao Roger.

## Comparação em GPU física

Chrome 158.0.8127.38, Windows, **GeForce RTX 3060**, ANGLE/D3D11, 1280 × 800, qualidade Alta. Cada par usa o mesmo tema, semente 11 e 45 jogadas automáticas. As consultas completas, backend e contadores estão em `antes-agua.json` e `depois-agua.json`. Animações ficam lentas (`timescale=0.01`), mas partículas e pássaros podem estar em instantes diferentes.

| Vista | Antes | Depois |
|---|---|---|
| Inverno, panorama | ![](antes-inverno-panorama.jpg) | ![](depois-inverno-panorama.jpg) |
| Inverno, perto do rio | ![](antes-inverno-perto.jpg) | ![](depois-inverno-perto.jpg) |
| Inverno, ângulo baixo | ![](antes-inverno-rasante.jpg) | ![](depois-inverno-rasante.jpg) |
| Holanda, hora dourada | ![](antes-holanda-dourada.jpg) | ![](depois-holanda-dourada.jpg) |
| Oriente, rio | ![](antes-oriente-rio.jpg) | ![](depois-oriente-rio.jpg) |
| Inverno, WebGL2 | ![](antes-inverno-webgl.jpg) | ![](depois-inverno-webgl.jpg) |

O brilho ainda aparece quando a câmera olha para o reflexo do sol. A redução busca conservar a leitura de água, sem transformar o mar numa superfície fosca.

## Custo e verificações

Sem acréscimo de geometria em nenhum tema. Conferência no Inverno com `stress=300`, semente 42, Alta (301 peças contando a inicial):

| Vista | Triângulos antes → depois | Draw calls antes → depois | Instâncias |
|---|---:|---:|---:|
| Panorama | 1.127.404 → 1.127.452 (+0,004%) | 118 → 120 | 36.522 → 36.522 |
| Zoom 9 | 1.811.036 → 1.811.016 (−0,001%) | 134 → 132 | 36.522 → 36.522 |

Os pequenos desvios são de efeitos móveis. Ambos os registros têm `shadowDraws=0`, para não comparar um quadro com redesenho de sombras com outro que reutiliza o cache. Os JSONs `antes-custo.json` e `final-custo.json` contêm os dados. FPS e CPU desses ensaios não são um benchmark isolado: outras validações rodaram na máquina.

- `npm run check`: typecheck, knip, 27 grupos de testes (incluindo 600 partidas) e build passaram.
- `npm run smoke`: os 21 casos passaram em GPU física, incluindo WebGPU, WebGL2, Alta, Ultra, trocas de hora/qualidade e orçamento de buffers. Saída em `smoke.txt`.
- As seis comparações foram inspecionadas; nenhum erro de JavaScript ou compilação de shader foi registrado.

## Reproduzir

Após `npm run build`, use `node docs/propostas/r3-agua/capturar.mjs dist/index.html <pasta> depois agua`. O script serve o HTML numa porta livre e fecha o navegador ao terminar. `CHROMIUM_PATH` permite indicar outro Chrome; renderizadores por software são recusados. Para o custo, use o grupo `custo` e `THEMES=inverno` no ambiente.

O smoke padrão força SwiftShader. Para repetir a conferência física no Windows, carregue `gpu-real.mjs` com `NODE_OPTIONS=--import=file:///.../gpu-real.mjs` antes de `npm run smoke`. Para o `check`, `testes-windows.mjs` adapta somente a chamada de `npx` ao executável do Node, pois o spawn original falha com `ENOENT` no Windows; nenhum teste é omitido ou alterado.
