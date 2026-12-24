| Endereço | Modo | Nível | Peças | Resolução interna | FPS (mediana) | FPS (média) | 1% low | p95 (ms) | Pior quadro (ms) | CPU (ms) | GPU (ms) | GPU média (ms) | GPU p95 (ms) | Draw calls | Triângulos (mil) | Fantasma (ms) | Jogada (ms) | Pico da queda (ms) | Pior no zoom (ms) | FPS de perto | GPU de perto (ms) | GPU de perto p95 (ms) | Folga |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `?bench=classico&benchlevel=ultra` | Clássico | Ultra | 61 | 3840x2160 (x1.5) | 59.9 | 55.3 | 29.9 | 33.3 | 33.5 | 6.7 | 16.7 | 16.8 | 17.6 | 271 | 632 | 6.8 | 10.8 | 233.3 | 33.4 | 59.9 | 22 | 22.8 | pesado |
| `?bench=grande` | Clássico | Alta | 1.001 | 3840x2160 (x1.5) | 59.9 | 56 | 29.9 | 33.3 | 33.5 | 9.3 | 16.6 | 16.8 | 18.7 | 113 | 2654 | 5.5 | 25.8 | 483.3 | 33.4 | 59.9 | 19.1 | 20.8 | pesado |
| `?bench=grande` | Clássico | Ultra | 1.001 | 3840x2160 (x1.5) | 30 | 31.3 | 15 | 33.5 | 83.4 | 13 | 30.7 | 31.4 | 32.1 | 297 | 7443 | 4.5 | 31.7 | 166.6 | 66.6 | 29.9 | 35.4 | 41.2 | pesado |
| `?bench` | Clássico | Alta | 61 | 1920x1080 (x1.5) | 59.9 | 60 | 59.5 | 16.8 | 16.8 | 6 | 5.2 | 5.1 | 5.6 | 106 | 267 | 5.6 | 10.6 | 200 | 16.8 | 59.9 | 5.4 | 5.7 | folga |
| `?bench` | Relevo | Baixa | 61 | 1280x720 (x1) | 59.9 | 60 | 59.5 | 16.8 | 16.8 | 4.3 | 0.3 | 0.2 | 0.3 | 75 | 229 | 4.4 | 11.2 | 33.3 | 16.8 | 59.9 | 0.2 | 0.3 | folga |
| `?bench` | Relevo | Média | 61 | 1600x900 (x1.3) | 59.9 | 60 | 59.5 | 16.8 | 16.8 | 4.5 | 0.4 | 0.6 | 2.6 | 78 | 248 | 3.6 | 8.6 | 183.4 | 16.9 | 59.9 | 0.4 | 2.7 | folga |
| `?bench` | Relevo | Alta | 61 | 1920x1080 (x1.5) | 59.9 | 59.5 | 31.7 | 16.8 | 50 | 6.9 | 3.4 | 3.7 | 4.9 | 119 | 529 | 5 | 13.5 | 33.2 | 16.9 | 59.9 | 3.7 | 4.9 | folga |
| `?bench` | Relevo | Ultra | 61 | 1920x1080 (x1.5) | 59.9 | 58 | 15 | 16.8 | 199.9 | 8.8 | 3.7 | 3.8 | 4.5 | 309 | 1363 | 7.1 | 11.6 | 216.5 | 17 | 59.9 | 3.9 | 5.4 | folga |

GPU por passe (mediana, ms):

| Passe | Nova Inglaterra, Alta, 300 | Alta, 1.001 | Ultra, 61 | Ultra, 1.001 |
|---|---|---|---|---|
| cena (2560x1440 na Alta, 3840x2160 no Ultra) | 7,60 | 10,42 | 9,04 | 19,01 |
| sombra, só nos quadros em que se refaz | 0,39 (31 de 480) | 1,97 (59 de 846) | 0,59 (433 de 835) | 4,72 (213 de 248) |
| oclusão (GTAO) | 0,46 | 0,52 | 1,84 | 1,57 |
| reconstrução (TAAU) ou TRAA | 1,51 | 1,51 | 0,85 | 0,92 |
| nitidez (RCAS) | 0,79 | 0,79 | 0,79 | 0,79 |
| demais passes de tela (RTT e saída) | 1,57 | 1,90 | 2,36 | 2,62 |
