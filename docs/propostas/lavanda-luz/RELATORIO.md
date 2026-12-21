# Provença e luz dos marcos

Em 19 de dezembro de 2026, comparei as mudanças com a base `e9bda82` do PR #263.
A cobertura roxa se dissolve nas pontas das fileiras que encontram outra cultura, sem mexer na posição das plantas.
As janelas dos 17 marcos usam emissão de superfície nos dois níveis de detalhe. O desenho de dia e a iluminação das casas continuam iguais.
O ensaio de recorte da vegetação ficou separado. Nenhuma opção de desempenho mudou.

![Lavanda, pagode e matriz antes e depois](comparacao.jpg)

## Como conferir

No Chrome isolado, RTX 3060, WebGPU, Alta e 3840 × 2160 nativos, usei `?theme=provenca&seed=11&auto=60&quality=high&time=day&nativa=1`. O mundo fica parado com `__cresce(8)`. A divisa aparece em `__goto(2.5,-1,5.3)`. Para comparar as vilas, usei o primeiro núcleo de `__miolo().villages`, distância 6,5 e `__horaMeio('night',1)` à noite. As imagens são recortes da cena após estabilização da câmera.

Dos 15 pares, nove cobrem as vilas de noite. Os restantes mostram mapa, campo, vila e entardecer na Provença e vila e entardecer no Oriente. Os registros das peças, do núcleo central e dos lotes dos marcos coincidiram. A diferença máxima entre componentes da câmera foi inferior a 0,001.

| Cena | Área quase branca antes | Depois |
|---|---:|---:|
| Brasil à noite | 0,399% | 0,076% |
| Oriente à noite | 0,664% | 0,438% |
| Oriente ao entardecer | 0,302% | 0,023% |
| Holanda à noite | 0,238% | 0,109% |
| Provença à noite | 0,424% | 0,370% |

A medida conta pixels com luminância ponderada acima de 250 em 255 na metade central da largura e nos três quartos centrais da altura. Inclui reflexos e todas as fontes de luz. A leitura principal é a separação dos vidros no pagode e dos raios da rosácea na matriz.

## Integração

- A peça sorteia a cultura como antes. A máscara de bordas usa a rotação local e a borda oposta da vizinha. Uma vizinha ausente, outra lavanda ou terreno diferente de lavoura não abre uma margem. O peso da pintura cai apenas no lado da lavanda, a menos de 0,25 unidade da divisa. A planta mantém sua coordenada mundial.
- Manter a máscara na assinatura da peça e na montagem. Ao colocar a outra cultura, a fila das encostas atualiza também a lavanda antiga. O caminho sem encostas inclui as vizinhas de cultivo. A pilha sem alvo desconhece a vizinhança.
- Preservar a cor do vidro do ateliê ao regenerar os marcos. A intensidade 0,55 é aplicada na montagem, abaixo do limiar 0,9 que aciona o reforço dos focos de luz. A compactação, os materiais comuns, as luzes da rua e a escala dos prédios foram preservados.
- `node scripts/river-seams.mjs --tulipas` confere a pintura dos triângulos ativos da lavanda com trigo e com lavanda nas duas ordens, em Clássico e Fluido, incluindo reconstrução e desfazer. `npm test -- terrain marcos` verifica os seis lados, as posições das plantas e os atributos das 34 malhas. Passaram também `npm run check` e `npm run smoke` em WebGPU e WebGL2.

## Custo e próximos ensaios

No teste de carga da Provença com 300 jogadas, Alta e semente 42, as duas versões registraram 35.440 instâncias e cerca de 1,198 milhão de triângulos. As chamadas passaram de 122 para 123 nessa amostra. A comparação não estima FPS.

Separadamente, comparei o padrão do PR #263 com `lotes=verdes`, Alta, WebGPU, 1280 × 800, Zen, semente 42 e 1.001 peças. A tabela mostra o mapa a distância 53, a vila em (3, −2) e o cultivo na extremidade em (28, −13), ambos a distância 6. Foram três leituras por vista sem atualização da sombra, usando a mediana dos triângulos.

| Paisagem | Chamadas no mapa | Triângulos na vila | Triângulos na extremidade |
|---|---:|---:|---:|
| Brasil | 161 → 179 | 7.465.500 → 7.670.535 | 7.345.280 → 7.164.868 |
| Holanda | 143 → 162 | 6.027.579 → 5.607.233 | 5.881.798 → 5.029.454 |
| Alpes | 141 → 158 | 5.546.877 → 5.263.567 | 5.293.486 → 4.693.163 |

Nas três paisagens a subdivisão passou de 10% de chamadas adicionais no mapa. Testei também uma variante local que ajusta só os limites espaciais dos lotes de plantas, sem subdividi-los. Ela empatou em chamadas e triângulos com o padrão nas nove vistas. Os dois ensaios preservaram as assinaturas de cena por peça e passaram na comparação perceptual. Mantive o padrão. Um próximo ensaio pode separar grupos apenas quando uma parcela significativa dos cultivos sairia do enquadramento, medindo o custo de alternar o zoom.
