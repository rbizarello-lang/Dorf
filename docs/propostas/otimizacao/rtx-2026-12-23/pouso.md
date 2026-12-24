# O quadro da queda, jogada a jogada, e os programas compilados nela

RTX 3060, 4K, Alta, `?auto=18&quality=high&theme=provenca&debug&seed=11&mode=zen`, aba nova (memória JS viva de 89 MB), 23/12/2026, página de 17:34:46 GMT, **antes** do conserto (PR #318). Sonda: `createRenderPipeline` anotado e os intervalos entre quadros nos 2,6 s depois de `__placeBest()`. `28` é a água e `Shadow` a sombra do chão da peça no ar, refeitas a cada jogada; os outros números são materiais de kit.

| Jogada | Pior quadro (ms) | Programas compilados |
|---|---:|---|
| 1 | 317 | 28, 31, Shadow, Basic 106 |
| 2 | 33 | 28, Shadow |
| 3 | 200 | 28, 37, 32, Shadow |
| 4 | 83 | Shadow, 28, 38 |
| 5 | 67 | Shadow, 28, 37 |
| 6 | 183 | 28, 39, 36, Shadow |
| 7 | 50 | 28, Shadow |
| 8 | 133 | 28, 37, Basic 47, Shadow |
| 9 | 83 | Shadow, 28 |

Na Holanda com 300 peças (Auto, que ficou na Alta com a resolução cheia), oito jogadas: pior quadro de 17, 66, 17, 433, 50, 283, 67 e 50 ms.
