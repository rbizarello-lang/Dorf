# Parte 2 do roteiro

RTX 3060, WebGPU (salvo onde diz), 3840×2160, 23/12/2026, página de 17:34:46 GMT. Médias de `__perf(3)`, câmera parada em `__goto(0, 0, z)`.

## Clima (Alta, 61 peças; GPU em ms)

| Tema e clima | Mapa (z 16) | De perto (z 5) |
|---|---:|---:|
| Holanda, seco | 12,1 | 12,6 |
| Holanda, chuva (`__weather('rain', 32)`) | 14,2 | 13,3 |
| Holanda, seco, `ar=base` | 12,1 | 12,2 |
| Holanda, chuva, `ar=base` | 11,9 | 12,1 |
| Nova Inglaterra, seco | 13,0 | 13,7 |
| Nova Inglaterra, neblina (`'fog'`) | 13,7 | 14,3 |

Sempre a 60 quadros por segundo, pior quadro de 17 ms.

## Primeira ativação da Maquete (Holanda, 61 peças)

| Backend | Nível | Pior quadro (ms) |
|---|---|---:|
| WebGPU | Alta | menos de 25 |
| WebGPU | Ultra | 67 |
| WebGL2 (`?webgl`) | Ultra | 467, e mais cinco entre 267 e 417 |

Nenhum aviso no console. Falta o WebGL2 na Alta.

## Auto em 4K, 300 peças

Ficou na Alta, com a resolução em 100%: GPU de 8,8 a 13,6 ms, conforme o enquadramento.
