# Holanda, 1.000 peças (`?bench=grande&theme=holanda`)

RTX 3060, WebGPU, aplicativo do Claude (Chrome 156), 3840×2160, 23/12/2026, página de 15:41:40 GMT (commit 90ddee3). Colunas iguais às de `chaves-holanda.md`, sem a primeira.

| Clássico | Alta | 3840x2160 (x1.5) | 59.9 | 55.4 | 29.9 | 33.3 | 33.4 | 9.6 | 16.8 | 17 | 18.9 | 120 | 2640 | 7.3 | 28.4 | 100 | 33.4 | 59.9 | 19.5 | 21.5 | pesado |
| Clássico | Ultra | 3840x2160 (x1.5) | 30 | 32.3 | 23.9 | 33.4 | 50.1 | 13.3 | 30.3 | 30.7 | 31.8 | 336 | 7576 | 5.5 | 21.8 | 83.4 | 83.5 | 29.9 | 35.4 | 41.2 | pesado |

## GPU por passe (mediana, ms)

| Passe | Alta | Ultra |
|---|---|---|
| cena (Alta 2560×1440, Ultra 3840×2160) | 10,62 | 18,48 |
| sombra (só nos quadros que a refazem) | 1,90 (59 de 838) | 4,78 (253 de 299) |
| TAAU | 1,51 | 0,92 |
| RenderPipeline tela | 0,85 | 0,52 |
| RCAS | 0,79 | 0,79 |
| GTAO | 0,52 | 1,51 |
| RTT 2560×1440 | 0,46 | 1,05 |
| RTT 1280×720 | 0,33 | 0,79 |
| RTT 3840×2160 | 0,26 | 0,26 |

# Holanda, 61 peças, Ultra (`?bench=classico&benchlevel=ultra&theme=holanda`)

Página de 16:50:46 GMT (commit cb483f0), primeira abertura depois da publicação.

| Clássico | Ultra | 3840x2160 (x1.5) | 59.9 | 56 | 29.9 | 33.3 | 33.5 | 7.9 | 16.5 | 16.5 | 17.3 | 111 | 236 | 251.7 | 13.7 | 716.7 | 983.4 | 59.9 | 22.8 | 23.6 | pesado |

Repetição em aba nova (memória JS viva de ~95 MB), página de 17:34:46 GMT:

| Clássico | Ultra | 3840x2160 (x1.5) | 59.9 | 55.9 | 29.9 | 33.3 | 33.4 | 5.5 | 16.6 | 16.6 | 17.4 | 309 | 622 | 7.6 | 16.4 | 33.4 | 33.5 | 59.9 | 22.9 | 23.7 | pesado |
