# Envio dos lotes da vida: a matriz anterior é copiada na placa (etapa 2, 02/01/2027)

Pedido: mandar à placa só o que mudou nas matrizes de bichos, moradores e veículos, com no máximo 26 KB por quadro no cenário de referência (61 peças, Holanda, semente 7, Alta, WebGL2, zoom 34) e sem piorar a CPU. Nada do que se desenha mudou: mesma gente, mesmos bichos, mesma sombra, mesmos shaders.

## Onde estava o peso

Medido no jogo, 60 quadros, comparando o array de cada lote com o do quadro anterior (KB por quadro):

| Cena | Buffer | Enviado | Mudou de fato | Sobra da faixa única |
|---|---|---|---|---|
| 61 peças | matriz | 15,5 | 13,9 | 1,5 |
| 61 peças | matriz anterior (TRAA) | 15,5 | 13,9 | 1,5 |
| 61 peças | pose | 3,0 | 2,8 | 0,2 |
| 61 peças | cor | 0,0 | 0,0 | 0,0 |
| 61 peças | **total** | **34,0** | **30,7** | **3,3** |
| 301 peças | matriz | 21,9 | 17,4 | 4,5 |
| 301 peças | matriz anterior (TRAA) | 21,9 | 17,4 | 4,5 |
| 301 peças | pose | 4,3 | 4,2 | 0,1 |
| 301 peças | **total** | **48,1** | **38,9** | **9,2** |

A sobra da faixa contínua era pequena: com 61 peças, mandar só o que mudou, sem um byte a mais, ainda daria 30,7 KB. O resto é movimento: quase toda instância anda todo quadro. O que se mandava duas vezes era a matriz: a de agora e, no quadro seguinte, a mesma como anterior.

## O que mudou

- **A matriz anterior não sobe mais.** Depois do desenho, `settle` anota a faixa que mudou e `copyPrevious` (`kitMesh.ts`, chamada no fim de `World.tick`) a copia de um buffer para o outro dentro da placa: `copyBufferSubData` no WebGL2, `copyBufferToBuffer` no WebGPU (os buffers de vértice do three já nascem com `COPY_SRC`). Vale para todo lote de kit, não só os da vida. Os atributos, o material e a montagem do three são os mesmos.
- A anterior divide o array da CPU com a atual (a cópia em JS não tinha mais quem a lesse).
- `viewLots.ts`, que troca plantas de vaga sem nada andar, usa `settle(1)`: ali a anterior vai pela CPU, junto com a atual, como antes.

**Várias faixas por lote: medidas e não feitas.** Com os mesmos quadros, juntando trechos separados por até N instâncias paradas (só matriz e pose, KB e chamadas por quadro):

| N | 61 peças | 301 peças |
|---|---|---|
| faixa única (hoje) | 18,5 KB, 49 chamadas | 26,2 KB, 25 chamadas |
| 4 | 18,5 KB, 49 | 25,0 KB, 28 |
| 2 | 18,1 KB, 51 | 23,6 KB, 35 |
| 0 (exato) | 16,7 KB, 80 | 21,5 KB, 69 |

No cenário de referência o ganho máximo é de 1,8 KB por 30 chamadas a mais (~60 bytes por chamada). Não paga. Com 301 peças haveria até 4,7 KB, por 44 chamadas a mais; fica anotado, caso mapas grandes entrem no critério. A matriz 3 × 4 também ficou de fora: mexe no nó de instância de todos os lotes.

## Resultado

`node scripts/smoke.mjs <caso>`, uma rodada de cada, base (`ed1a2fec`) × agora, WebGL2 e WebGPU por software. KB por quadro. "Contado" é o que o jogo somava; "anterior", a matriz do quadro anterior enviada pela CPU.

| Caso | Base: contado + anterior = real | Agora: enviado | Agora: copiado na placa |
|---|---|---|---|
| `buffers-de-vertice` (referência, orçamento) | 16,7 + 13,9 = 30,6 | **17,1** | 14,3 |
| `buffers-de-vertice` (segunda amostra) | 18,2 + 15,2 = 33,4 | **17,6** | 14,8 |
| `quadros-61-alta-webgl2` | 18,0 + 15,1 = 33,1 | 17,4 | 14,5 |
| `quadros-61-alta-webgpu` | 19,5 + 16,1 = 35,6 | 19,6 | 16,3 |
| `quadros-301-alta-webgl2` | 26,2 + 21,9 = 48,1 | 25,9 | 21,8 |

Com 301 peças não há folga: 25,9 nessa rodada e 27,5 numa outra medida (a quantidade que anda varia com o momento). O critério é o do cenário de referência.

Chamadas por quadro no cenário de referência: eram ~77 envios dos lotes (`bufferSubData`); são ~50 envios e ~27 cópias dentro da placa. O número total de chamadas não caiu; o de bytes saindo da CPU, sim.

## CPU

- Node, `set` + `commit` + `settle` (+ `copyPrevious`) com os lotes e as mudanças gravados no jogo, chamadas de WebGL vazias, 11 rodadas intercaladas, mediana em µs por quadro: 61 peças 25,5 → 23,8; 301 peças 24,2 → 24,9. Iguais dentro do ruído (cada série vai de 21 a 30 e tantos).
- No navegador (SwiftShader, 61 peças, 120 quadros, três rodadas intercaladas): tempo de JS nas transferências da página toda, média, 0,95 → 0,83 ms, mais 0,01 ms de cópia; `Life.update`, mediana 0,9 / 0,9 / 1,2 ms na base e 1,1 / 1,0 / 1,0 agora (ruído; o relógio do navegador tem passo de 0,1 ms).
- Não há medida em placa de vídeo real. A cópia entre buffers e o custo dela na GPU ficam para o `#bench` no jogo publicado.

## Como foi conferido

- `tests/life-upload.ts`: GPU de mentira com os dois tipos de cópia; a posição anterior lida no desenho é a do quadro passado; teto exato de bytes numa multidão de 64 (40 andando: 2.560 enviados e 2.560 copiados por quadro); lote descartado antes da cópia; `settle(1)`; 2.000 quadros do `Life` da Holanda com 61 peças (até 190 instâncias em 16 lotes, zoom indo e voltando, as duas cópias).
- Mutações que o teste reprovou: anterior de volta à CPU com array próprio (5.171 bytes por quadro em vez de 2.560); sem cópia; só a última cópia do quadro; faixa pendente perdida no `widen`; cópia de metade da faixa; `settle(1)` adiado para o fim do quadro.
- No navegador, lendo os buffers da placa no instante de cada cópia (a anterior tem de ser a atual do quadro passado): WebGL2, 61 peças, 41 quadros, 120.416 números comparados, 0 diferentes; WebGPU, Terra contínua com 16 peças, 6 quadros, 3.504 comparados, 0 diferentes, sem erro de validação. Era um script de uma vez, fora do repositório.
- `scripts/quadros.mjs` passou a contar o que chega à placa (um número só) e o que é copiado nela; na Alta, um intervalo sem cópia nenhuma falha.

## Pacote

gzip 6 de `dist/index.html`: 1.189.565 antes e depois (teto 1.190.000). Para pagar o código novo: o contador de bytes do jogo (`__stats.life.sent`, que o smoke deixou de usar), o `needsUpdate` repetido depois de cada `widen` (agora dentro dele) e a marcação repetida de faixas em `pool.ts` e `life.ts`.

## Como repetir

```bash
npm test -- life-upload
npm run build
node scripts/smoke.mjs buffers-de-vertice
node scripts/smoke.mjs quadros-61-alta-web      # os dois backends
node scripts/smoke.mjs quadros-301-alta-webgl2
```
