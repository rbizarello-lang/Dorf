# O tranco ao pôr peça depois do #318

RTX 3060, WebGPU, 3840×2160 internos, Alta, `?auto=18&quality=high&theme=provenca&debug&seed=11&mode=zen` (o endereço da medida de [23/12](../rtx-2026-12-23/pouso.md)), 24/12/2026, uns 12:00 de Brasília, página publicada com o #318 (a da `main` em `b749d7a2` ou `ca5da883`; a versão não foi anotada).

**Com o painel do navegador escondido.** O Roger estava fora do computador, e nesse estado o navegador quase não dá quadros (um a cada ~3 s). A sonda trocou, só naquela página, o `requestAnimationFrame` por um temporizador que espera a placa terminar e a textura da tela por uma própria. O que vale:

- **valem** a contagem de programas (`createRenderPipeline`, `createComputePipeline` e `createShaderModule` anotados) e o JS do quadro;
- **não valem** os tempos de quadro e de GPU: a placa trabalhou ora a ~10 ms, ora a ~500 ms por quadro, com e sem jogada. A fluidez ainda pede o painel à mostra.

| | 23/12, antes do #318 | 24/12, depois |
|---|---|---|
| Jogadas medidas | 9 | 16 (de 19 a 35 peças, com uma troca de era) |
| Jogadas que compilaram programa | 9 | **0** |
| Programas por jogada | 2 a 4 | 0 |

O preparo terminou com 216 programas e módulos prontos antes da primeira jogada.

## O que sobra: o JS da jogada

O quadro mais longo de JS de cada jogada ficou entre 12 e 89 ms. O perfil por software (mesmo endereço, WebGL2) mostrou três somas no mesmo quadro: na jogada, a peça que cai e a próxima da pilha (metade do tempo cada uma); no pouso, a peça assentada e as encostas; depois, encostas e Paisagem viva. O conserto separa cada par em quadros diferentes: a pilha troca de peça dois quadros depois (`SWAP_DELAY`, `preview.ts`), o quadro do pouso não refaz vizinhas e as duas filas não andam juntas (`World.tick`).

JS por software, 14 jogadas, três rodadas de cada, mediana e pior caso em ms:

| | Antes | Depois |
|---|---|---|
| Quadro da jogada (o clique mais o primeiro quadro) | 24 a 26 · 37 a 42 | 14 a 16 · 20 a 23 |
| Pior quadro da jogada inteira | 37 a 45 · 67 a 72 | 34 a 36 · 49 a 68 |
| Soma dos quadros da jogada | 223 a 248 | 216 a 221 |

O pior quadro cai menos, porque uma vizinha refeita é indivisível e o desenho por software entra na conta.
