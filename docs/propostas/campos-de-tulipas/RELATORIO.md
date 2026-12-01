# Campos de tulipas na Holanda Dourada

## Floração com a Paisagem viva

Sem vizinhas de plantação, o canteiro mostra brotos e terra entre os sulcos. Os encaixes fazem as corolas se abrirem nas mesmas fileiras. No estágio três, as cores continuam visíveis à distância e acompanham as encostas. Com a Paisagem viva desligada, os campos aparecem floridos.

As pranchas de [brotos](brotos.jpg) e [floração madura](floracao-madura.jpg) comparam o #140 integrado à `main` de `768e9b5` com a revisão, usando a mesma semente, jogada, luz e câmera. Para abrir direto no campo maduro, use `?mode=zen&theme=holanda&seed=6&auto=9&viva=1&time=day&at=-1,2&zoom=6`. A peça central tem três encaixes de plantação.

O ensaio `node scripts/river-seams.mjs --tulipas` confere a fileira na pilha, no fantasma e na peça assentada, os quatro estágios, a reconstrução e a volta aos brotos. As capturas foram verificadas em WebGPU e WebGL2. A carga abaixo usa 301 peças, semente 42, Paisagem viva ligada, qualidade Alta e WebGPU na RTX 3060. Cada valor é a mediana de 11 a 12 amostras distintas em que o quadro reaproveitou a sombra em cache.

| Vista | Chamadas antes → depois | Triângulos antes → depois |
|---|---:|---:|
| Geral | 116,5 → 118 | 1.419.304 → 1.397.272 |
| Próxima, zoom 7 | 118 → 120 | 2.340.606 → 2.296.556 |

O estágio ocupa um valor de 4 bytes por vértice reservado de chão, inclusive nos outros temas. As contagens da tabela medem geometria e chamadas. O custo do shader por pixel e o tempo de quadro ficam fora desta medição.

## Protótipo de fileiras

A plantação holandesa passa a formar fileiras de tufos com três flores em taça e folhas de alturas diferentes. De perto, as flores em relevo dão cor aos canteiros e deixam a terra aparecer entre eles. Ao afastar a câmera, o material do chão ajuda a distinguir os canteiros. A fase das fileiras na peça da pilha acompanha a casa escolhida, inclusive quando se gira a peça.

A [prancha antes e depois](antes-e-depois.jpg) mostra a mesma jogada em WebGL2, qualidade Baixa. Para reproduzir, abra `?theme=holanda&mode=zen&seed=7&auto=11&viva=1&time=day&at=-2,2&zoom=7`, aponte para a casa central e pressione `R` uma vez antes de clicar. A peça toca duas plantações. As 13 peças e suas bordas coincidiram após o replay. O ensaio `node scripts/river-seams.mjs --tulipas` confere as instâncias na emenda, no fantasma, no assentamento e na reconstrução no Clássico e no Fluido.

O mesmo giro e clique passaram em WebGPU na RTX 3060. O Chrome abriu a cena com 12 peças e o replay reconstituiu as 13 da jogada. O SHA-256 do HTML usado nas capturas e no teste de carga começa por `BD870C62AE04`.

| Holanda, 301 peças, qualidade Alta | Base `2a0dded` | Protótipo |
|---|---:|---:|
| Triângulos, em milhares | 1.549 | 1.497 |
| Instâncias | 71.434 | 21.853 |
| Chamadas de desenho no quadro medido | 168 | 165 |

Medição com o script de carga, semente 42 e SwiftShader a 1280 × 800. A amostra de CPU JS por quadro foi de 12,2 para 18,4 ms em máquina compartilhada. O ensaio permite comparar contagens de geometria. A variação de CPU pede repetição isolada antes de tirar conclusões sobre fluidez.
