# Plano de otimização do Retalhos

Frente de otimização do plano de aprimoramento pedido pelo Roger em 2026-11-30: desempenho (quadros, draw calls, triângulos, memória, carregamento, celular, build) e qualidade de código e de testes. Base: `main` em `eff5f64` (D58).

## 1. Conclusão em uma linha

O jogo desenha pouco por quadro em chamadas (117 com 300 peças), mas **gasta memória demais por peça, compila shaders demais antes de deixar jogar e desenha a cena inteira mesmo de perto**. Esses três pontos pesam no celular e na abertura; nenhum deles depende de efeito novo. O que falta para ordenar o resto é uma medida numa GPU de verdade (seção 7).

## 2. Como medi

- Chromium sem GPU (SwiftShader), caminho WebGL2 (`&webgl`), 1280×800, Holanda, semente 42, `scripts/stress.mjs`. Neste contêiner o WebGPU por software cai com `Instance dropped in popErrorScope` também na `main`, então tudo aqui é do WebGL2.
- **Por software o FPS e o tempo de GPU não valem.** Valem: triângulos, draw calls, instâncias, memória, número de programas de shader, tempo de JS e tudo que roda em Node.
- Ferramentas novas deste trabalho: `scripts/memoria.mjs` (memória depois da coleta de lixo e a origem dos vetores vivos) e `scripts/shaders.mjs` (programas compilados até poder jogar). As demais medidas vieram do `stress.mjs`, do `npm run cpu`, do `npm run hills:custo`, do `npm run terra:perf` e de perfis de CPU pelo protocolo do Chromium e pelo `node --cpu-prof`.

## 3. A base em números

| Medida | 300 peças, Alta | 1.000 peças, Alta | 2.500 peças, Baixa |
|---|---|---|---|
| Draw calls | 117 | 148 | 271 |
| Triângulos por quadro (zoom aberto) | 1,24 milhão | 3,75 milhões | 6,57 milhões |
| Instâncias | 71 mil | 218 mil | 259 mil |
| Montagem da cena | 1,8 s | 4,7 s | 10,4 s |
| Memória JS (sem coletar o lixo) | 224 MB | 483 MB | 1.219 MB |

Mais:

| Medida | Valor |
|---|---|
| Memória JS com 300 peças depois da coleta de lixo | 181 MB (0,60 MB por peça); com 2 peças são 51 MB |
| Em outubro, no `VIABILIDADE.md`, com 301 peças | 26 MB: a mesma cena ocupa hoje cerca de 7 vezes mais |
| Triângulos com 300 peças por nível (zoom aberto) | Baixa 0,96 milhão, Média 1,08 milhão, Alta 1,24 milhão, Ultra 1,40 milhão |
| Triângulos com 300 peças na Alta, de perto (`zoom=8`) | **1,83 milhão**, mais que com o zoom aberto |
| Programas de shader até o 4º quadro, tabuleiro vazio | Baixa 43, Média 55, Alta 82 (1,0 MB de GLSL) |
| Programas de shader com 60 peças na Alta | 156 (1,6 MB de GLSL) |
| JS só para montar os nós dos materiais na abertura | 1,4 s neste processador |
| Build | `dist/index.html` 1,71 MB, 520 KB com gzip; 64% é o three.js |
| `npm test` | 3 min 37 s, dos quais 2 min 30 s no `tests/logic.ts` |
| CI | smoke de 9 a 12 min (segundo o `ci.yml`) |
| IA e "Onde encaixa" com 300 peças (`npm run terra:perf`) | `bestMove`: Clássico 0,3 ms, Relevo 27 ms, Terra 33 ms. `rankMoves(5)`: 34, 90 e 150 ms |

## 4. Diagnóstico

### 4.1 Memória: 0,6 MB por peça

Com 300 peças e o lixo coletado são 181 MB. De onde vêm (medido pela origem de cada vetor vivo e pela forma dos objetos no retrato do heap):

| Quem | MB | Por quê |
|---|---|---|
| Chão dos blocos (`Chunk.append`) | 76,7 | Triângulos soltos, sem índice: posição, cor e pesos de terreno em `float32` (40 bytes por vértice, 120 por triângulo), e o vetor dobra de tamanho ao crescer (29% é folga). São 455 mil triângulos de chão, 1.513 por peça. **A GPU guarda outra cópia do mesmo tamanho.** |
| Patamares de vila (`HillSurface.terraces`) | ~35 | 131 mil faces guardadas como objetos: 280 mil pontos `{u, v, y, strength}` e 1,1 milhão de números soltos no heap, só para ler a cota depois |
| Mapas do chão (`GroundMap`) | 13,6 | Seis texturas de 1024², custo fixo |
| Lotes de instâncias | ~8 | Matrizes e cores de 71 mil instâncias |
| Base do jogo vazio | 51 | three.js, nós dos materiais, texturas de ruído, código |

Soldando os vértices idênticos do chão de uma peça (mesma posição, cor e pesos), sobram **40% a 45%** deles (medido em 150 peças da Holanda, do Egito e do Oriental). O chão indexado e com a cor em 16 bits cabe em cerca de um terço da memória de hoje.

No celular isso decide se a partida longa fecha a aba: pela conta acima (51 MB de base mais 0,43 MB por peça) uma partida de 600 peças fica perto de 310 MB só de JS, fora a cópia do chão na GPU.

### 4.2 Triângulos: a cena inteira em todo quadro

Com 300 peças na Alta, os lotes de decoração somam 1,22 milhão de triângulos e o chão, 455 mil.

| Família | Triângulos | Instâncias |
|---|---|---|
| Plantações (`crop:*`) | 869 mil (71% dos lotes) | 60 mil |
| Paredes e telhados | 168 mil | 1,2 mil |
| Árvores | 75 mil | 3,3 mil |
| Capim | 50 mil | 4,2 mil |
| Todo o resto | 55 mil | 2,5 mil |

Três fatos:

1. **As plantações são o grosso da decoração.** Cada planta tem em média 14 triângulos e são 60 mil. As árvores já têm versão leve de longe (D19); as plantações não.
2. **De perto o quadro fica mais caro, não mais barato.** O corte por região usa lotes de 32×32 peças; uma partida de 300 peças cabe num lote só, então a câmera nunca deixa de desenhar nada, e de perto a metade fina das plantas ainda liga (1,83 milhão de triângulos contra 1,24 milhão com o zoom aberto).
3. **O chão é igual em todos os níveis.** São 455 mil triângulos na Baixa também (48% do quadro dela). As Encostas levaram o topo e as laterais de 484 para 895 triângulos por peça (`npm run hills:custo`), e o Relevo chega a 1.530.

Sem GPU não dá para dizer quanto disso vira quadro perdido: numa placa de mesa 1,8 milhão de triângulos é pouco, num celular intermediário é muito. Por isso os itens de triângulo estão depois dos de memória e de carregamento no plano.

### 4.3 Carregamento: dezenas de shaders antes do primeiro quadro, sem tela de espera

Até o 4º quadro com o tabuleiro vazio a Alta compila 82 programas, e com 60 peças já são 156. No perfil, 4,9 s dos 7,1 s de JS da abertura são a espera pela compilação (bloqueando a thread principal) e 1,4 s são o JS do three montando os nós, que é JS puro e num celular custa algumas vezes mais. A lógica do jogo na abertura é pequena (`newGame` 0,23 s).

- **Não há tela de carregamento:** a primeira pintura com conteúdo só sai depois de tudo compilado (10,6 s aqui por software; numa GPU real é menos, mas o mesmo buraco existe).
- **Cada kit que aparece pela primeira vez compila no meio da partida.** O próprio Auto já descarta quadros de mais de 100 ms como "soluços de compilação".
- **Há programas demais para o número de materiais.** 53 lotes usam um punhado de materiais; falta descobrir por que tantos viram programa próprio (a suspeita é o conjunto de atributos de cada kit mudar o shader de vértice).

### 4.4 Lógica e CPU por jogada

- O JS por quadro com 300 peças é pequeno (cerca de 2 ms por quadro no perfil, quase todo do three). Não é o gargalo.
- No Relevo e na Terra, cada candidata de rio refazia a água do tabuleiro inteiro duas vezes ("antes" e "depois"), e o "antes" é o mesmo para todas. Corrigido neste PR (seção 5).
- O "Onde encaixa" (`rankMoves`) custa 34 ms no Clássico e até 150 ms na Terra, de uma vez, na thread principal. No celular vira um engasgo de até meio segundo.
- Carregar um save reconstrói a cena de uma vez: 1,8 s com 300 peças e 4,7 s com 1.000, com a tela parada.

### 4.5 Testes e CI

- `npm test` rodava 17 arquivos em série. Metade do tempo do `logic.ts` era o oráculo de grupos renumerando o tabuleiro inteiro a cada chamada.
- Quatro testes existiam em `tests/` e **não entravam no check nem na CI**: `foundations` (o AGENTS.md dizia que entrava no `npm run hills`, mas o script não o chama), `village-terraces`, `village-access` e `inner-bays`. Os quatro passam.
- A regra dos 10% de triângulos e draw calls é conferida à mão. Memória e número de shaders não tinham medida nenhuma, e foi assim que a memória da mesma cena cresceu 7 vezes sem ninguém ver.

### 4.6 Build

1,71 MB num arquivo só (520 KB com gzip), 64% do three.js. O service worker já guarda o arquivo. Não é prioridade: cortar 10% do nosso código tira 2% do download.

### 4.7 Código

- Os quatro arquivos grandes cresceram desde o levantamento de outubro (`DIVIDAS.md`): `world.ts` 1.894 → 4.207 linhas, `tileBuilder.ts` 1.426 → 3.601, `main.ts` 1.742 → 2.931, `lib.ts` 2.179 → 2.747. O plano de quebra do `main.ts` continua válido e não foi começado.
- O `AGENTS.md` tem 102 KB e é carregado inteiro em toda sessão de agente. Ele mistura invariantes (que todo agente precisa) com o histórico detalhado de cada etapa (que quase nenhum precisa) e tem trechos repetidos (a linha do `__ghostSweep` duas vezes, frases dobradas no `?magra`).

## 5. O que este PR já traz

Só mudanças sem efeito visual e sem mexer em regra, pontuação ou replay.

| Mudança | Antes | Depois | Como conferi |
|---|---|---|---|
| `npm test` em paralelo (`scripts/test.mjs`, um processo por teste, saída na ordem de sempre) | 3 min 37 s | 2 min 05 s | os mesmos testes, todos verdes |
| Oráculo de grupos do `tests/logic.ts` sem renumerar o tabuleiro a cada chamada (segue independente do código testado) | 150 s | 118 s | saída do teste idêntica linha a linha, fora os tempos |
| `foundations`, `village-terraces`, `village-access` e `inner-bays` entram no check | fora da CI | dentro, sem custo de relógio | passam |
| Água do tabuleiro guardada entre as candidatas (`Board.waterIf`) | `bestMove` no Relevo 27,5 ms | 15,0 ms | 720 partidas com oráculo e replay: saída idêntica |
| Patamares de vila compactos no `HillSurface` (9 números por face num vetor, em vez de objetos) | 184 MB com 300 peças | 166 MB (menos 18 MB) | somas de verificação do `npm run cpu` e do `npm run hills:custo` iguais; `hills`, `terrain`, `living`, `foundations`, `village-terraces` verdes |
| `scripts/memoria.mjs` e `scripts/shaders.mjs` | sem medida | medida repetível | usados nas tabelas acima |

## 6. Plano priorizado

Ordem por ganho dividido por esforço e risco. "Conferir" diz como saber que não quebrou.

### Agora (ganho certo, mede-se sem GPU)

| # | O quê | Ganho esperado | Esforço | Risco | Conferir |
|---|---|---|---|---|---|
| O1 | **Chão dos blocos indexado e compacto**: soldar os vértices iguais de cada peça ao gravar no bloco, cor e pesos em 16 bits normalizados, vetor crescendo 1,5× | 77 MB → cerca de 26 MB com 300 peças, na memória e na GPU; 60% menos vértices de chão para a GPU processar | médio | médio: formato de atributo no WebGPU e `replaceGround` das Encostas | `npm run compare`, `npm run scene`, smoke da CI nos dois backends, `memoria.mjs` |
| O2 | **Tela de carregamento e compilação antecipada**: mostrar o jogo (marca, tema, barra) já na primeira pintura, compilar os materiais do tema com `compileAsync` antes de liberar a partida e aquecer em tempo ocioso os kits que ainda não apareceram | some o buraco da abertura e o soluço na primeira aparição de cada kit | médio | baixo | `shaders.mjs`, smoke, pior quadro do `?bench` |
| O3 | **Menos programas de shader**: descobrir por que cada lote vira um programa e unificar o conjunto de atributos por material | meta: metade dos 156 programas; a abertura e o JS dos nós caem junto | médio | médio | `shaders.mjs`, `tests/vbuf.ts`, `compare` |
| O4 | **Orçamentos automáticos no check**: teto de triângulos de chão por peça, de memória por peça, de programas de shader e de draw calls, com falha ao passar | regressão vira erro no PR, não surpresa meses depois | baixo | baixo | o próprio teste |
| O5 | **Fatiar o `logic.ts`** em 4 processos somando os contadores no fim | `npm test` de 2 min para cerca de 45 s | baixo | baixo | saída igual à de hoje |

### Depois da medida em GPU real (seção 7)

| # | O quê | Ganho esperado | Esforço | Risco |
|---|---|---|---|---|
| O6 | **Plantações leves de longe**, como as árvores da D19 (`Lib.farGeo`, `Pool.retarget`): cruz de 2 a 4 triângulos por planta com a mesma cor. **Feito em dezembro de 2026** (ponto 5 da auditoria): a mesma planta com as primitivas de longe, não uma cruz (`cropFarGeometry`, `tests/crop-far.ts`); -24% de triângulos na Holanda com 300 peças no zoom aberto, -38% na Nova Inglaterra, -15% no Brasil, valendo também na Baixa | 430 mil → cerca de 120 mil triângulos no zoom aberto (menos 25% do quadro) | médio | baixo, visual a conferir em `?silhueta` |
| O7 | **Corte por região fino só para os kits pesados** (plantações, capim): lotes de 8×8 ou 16×16, o resto continua em 32×32 | de perto o quadro cai de 1,83 milhão para uma fração; custa draw calls com o zoom aberto, onde o O6 compensa | médio | médio: mais chamadas, medir |
| O8 | **Chão mais leve na Baixa e na Média**: 3 ou 4 divisões por setor nas peças sem água | chão de 455 mil → cerca de 200 mil triângulos nesses níveis | alto | alto: muda a geometria, emendas e patamares |
| O9 | **"Onde encaixa" e reconstrução do save em fatias** (alguns ms por quadro) ou num Worker; o `src/core` é puro e já roda fora do navegador | sem engasgo de 150 ms a 0,5 s; save de 1.000 peças abre com barra em vez de tela parada | médio | baixo |
| O10 | **Sombra do Ultra**: três cascatas de 4096² são da ordem de 200 MB de GPU (estimativa, não medi); testar 4096 só na primeira | memória de vídeo | baixo | baixo, visual |
| O11 | **Smoke da CI em paralelo** (2 ou 3 páginas por vez, ou uma matriz de jobs) | de 9 a 12 min para cerca de 5 | baixo | médio: por software as páginas disputam CPU |

### Código (em paralelo, sem pressa)

| # | O quê | Por quê |
|---|---|---|
| Q1 | Enxugar o `AGENTS.md`: invariantes, comandos e mapa ficam; o detalhe de cada etapa vai para `docs/` (como o `ENCOSTAS.md` e o `TERRA.md` já fazem) | 102 KB em toda sessão de agente é custo e ruído; os trechos repetidos mostram que ninguém mais o lê inteiro |
| Q2 | Quebrar o `main.ts` na ordem do `DIVIDAS.md`, começando pelos ganchos `window.__*` | 2.931 linhas com estado em variáveis de módulo; todo PR mexe nele |
| Q3 | Tirar do `world.ts` os blocos e lotes (`Chunk`, `Pool`) e a fila das Encostas | 4.207 linhas; o O1 e o O7 mexem justamente nessas classes e ficam mais seguros com elas isoladas e testáveis em Node |
| Q4 | `knip` (exports sem uso) no check | o `tsc` não pega símbolo exportado sem uso |

### O que não recomendo agora

- **Diminuir o bundle.** 64% é o three.js; o ganho possível é pequeno e o arquivo único tem valor.
- **Trocar de renderizador ou de biblioteca.** Os gargalos medidos são nossos (formato do chão, número de shaders, corte por região), não do three.
- **Mexer no pós-processamento às cegas.** Sem tempo de GPU por passe não dá para saber qual passe pesa. O `?bench` responde isso em dois minutos numa máquina real.

## 7. O que falta: uma medida em GPU real

O projeto nunca teve um número de quadros numa placa de verdade (está como pendente no `AGENTS.md` desde outubro). Bastam duas colagens:

1. No PC, abrir `https://rbizarello-lang.github.io/Dorf/#bench`, esperar terminar (cerca de dois minutos) e usar o botão "Copiar".
2. No celular, o mesmo endereço.

Com o tempo de GPU e de JS por nível dá para ordenar o O6 ao O10 com fatos e saber se o gargalo no celular é vértice, pixel ou memória.

## 8. Andamento (depois do "Aprovo o plano", 30 de novembro)

Medidas na `main` 6599239 (com o relevo suave da D59, que já tinha baixado o chão de 77 MB para 64 MB), 300 peças, Alta, WebGL2 por software, Holanda semente 42.

| Item | O que entrou | Antes | Depois | Como conferi |
|---|---|---|---|---|
| O1 | Chão dos blocos com vértices soldados e índice, cor e pesos em 16 bits, crescimento de 1,5× (`src/render/groundMesh.ts`, `Chunk` em `world.ts`); a peça viva usa o mesmo formato | memória JS 147,5 MB (0,49 MB por peça); chão 64,3 MB | 102,8 MB (0,34 MB por peça); chão 19,2 MB. A GPU guarda a mesma economia | `npm run compare` na Baixa e na Alta contra a base, com uma rodada base × base de controle: diferença igual ao ruído das duas rodadas da base; `npm run scene` com os 17 casos iguais à reconstrução; `tests/ground-mesh.ts` novo; os 7 temas e os modos Relevo e Terra sem erro e sem corte |
| O4 | Orçamentos no smoke (`BUDGET` em `scripts/smoke.mjs`, caso de 61 peças na Alta): 156 programas de shader, 140 draw calls, 329 mil triângulos, 15,9 mil instâncias, 1.106 triângulos e 61,5 KB de chão por peça, 62 MB de memória | sem teto | falha acima do teto (medida + 15%) | duas rodadas com os mesmos números |
| O5 | `tests/logic.ts` reparte as partidas em até 4 processos e soma os totais | `npm test` 2 min 05 s | 1 min 20 s | saída idêntica à de antes com 1 e com 4 processos, contadores iguais |
| O3 | Matrizes de instância sempre por atributo (`instancesAsAttributes` em `src/render/gpu.ts`). O three punha as matrizes dos lotes pequenos num bloco de uniformes cujo nome e tamanho entravam no texto do shader: cada lote, cada peça viva (fantasma, queda, pilha) e cada crescimento de lote compilava um programa novo | 156 programas com 60 peças na Alta (1.569 KB de GLSL, 11,7 s de espera pela compilação por software); 83 na abertura da Alta, 46 na Baixa | 53 programas (867 KB, 1,5 s de espera); 48 na abertura da Alta, 23 na Baixa. A abertura por software cai de 15,7 s para 11,6 s na Alta e de 29,8 s para 19,0 s com 60 peças | `scripts/shaders.mjs` antes e depois; `tests/vbuf.ts` conta agora também os atributos de vértice (15 de 16 no pior kit); `compare` contra a base; smoke |
| O2 (parte) | Tela de abertura em HTML e CSS (`#boot`), que cobre o HUD vazio até o 2º quadro do mapa | HUD vazio sobre fundo liso enquanto os shaders compilam | marca, emblema girando e "Preparando o mapa…" | abre e some sem erro; sai também se o renderizador falhar |
| O9 (parte) | "Onde encaixa" em fatias: `Game.rankMovesJob` confere algumas casas da fronteira por vez e `stepHints` (`main.ts`) anda a conta 8 ms por quadro; `rankMoves` virou a mesma conta feita de uma vez | o clique travava a thread por 106 ms na Terra com 300 peças (31 ms no Clássico, 78 ms no Relevo; várias vezes isso num celular) | nenhuma fatia passa de ~9 ms; as sugestões chegam alguns quadros depois | cenário 10 de `tests/synthetic.ts`: uma casa por chamada, com prévias no meio, dá a mesma lista que o oráculo por força bruta confere |

Um achado do O1: a cor de vértice do chão passa de 1 em alguns pontos de propósito (o borbulho da nascente do Relevo é branco × 1,25). Por isso os 16 bits guardam a cor dividida por 4 e o material multiplica de volta; o smoke falha se algum valor for cortado.

O achado do O3 muda o que falta do O2: o soluço na primeira aparição de um kit e a cada fantasma vinha desses programas por lote. Com um programa por material, a compilação antecipada passa a valer pouco na abertura (a tela de abertura já cobre a espera) e fica para depois de uma medida em GPU real.

Do O9 falta a reconstrução do save em fatias: hoje ela acontece atrás da tela de abertura, que já tira a impressão de tela parada, e mexe em quase todo o fluxo de `main.ts`; fica para depois da quebra do arquivo (Q2).

Falta do "Agora": nada obrigatório. A espera pela primeira referência de PC foi atendida em 05/12/2026, conforme a atualização abaixo; ainda faltam as outras classes de aparelho e os mapas grandes.

## 9. Referência em GPU real (5 de dezembro de 2026)

O [BENCH.md](BENCH.md) registra 72 condições da `main` `5fc14ab`: nove temas, dia/noite, Alta/Ultra, Clássico/Relevo, RTX 3060, 1920×1080 e 61 peças. Os dados individuais permitem recalcular FPS médio, 1% low e tempos de GPU. Não são números de SwiftShader nem uma comparação direta com as revisões antigas.

As primeiras prioridades são as pausas isoladas de apresentação/transição (até 1,87 s no giro), a cena principal (2,70 ms de GPU por quadro em média) e o pós-processamento (2,01 ms). O maior pouso foi 433,3 ms. O rastreamento de uma pausa repetida mostrou espera antes do callback, sem um trabalho longo equivalente de JS: a causa ainda precisa ser isolada antes de escolher a correção.

- **O6/O7:** há uma referência para protótipos de plantações distantes e corte por região, preservando gente, barcos e bichos. Medir também 300/1.000 peças e zoom próximo antes de prometer ganho nesses mapas; as árvores já têm três níveis de detalhe.
- **O8:** continua dependendo de Baixa/Média e aparelhos mais fracos; esta matriz não mede esse público.
- **O9:** a conta de sugestões já é fatiada. Separar os picos de apresentação, o pouso e o replay do save; não atribuir o engasgo à lógica por exclusão.
- **O10:** as sombras em cache custaram 0,04 ms/quadro em média nesta carga. A resolução pode ser alvo de memória, mas não é o maior custo contínuo de GPU medido.

A [conferência visual](../r4-conferencia/RELATORIO.md) inclui a Maquete: custo contínuo pequeno na cena testada, mas troca muito lenta, sobretudo em WebGL2/Ultra. O perfil de transição deve vir antes de retirar detalhes visuais.

## 10. Pausas do Ultra e mapas grandes (21 de dezembro de 2026)

- **Pausa no giro e no zoom do Ultra:** a sonda de programas por software mostrou que girar a câmera não compila nada, mas aproximar compilava 40 programas no Ultra (0 na Alta) e cada ida e volta do zoom mais 18, todos com texto novo. A diferença entre eles era só o id do bloco de uniformes das cascatas (`NodeBuffer_<id>`): o `CSMShadowNode` monta uniformes novos a cada material. `src/render/stableCsm.ts` monta uma vez e reusa: o Ultra abre com 61 programas em vez de 116 e o zoom não compila mais. Caso novo do smoke: `ultra-zoom-webgl`.
- **Base dos mapas grandes** (`stress.mjs`, Alta, WebGL2 por software, Holanda, semente 42, enquadramento padrão): 300 peças, 117 draw calls e 929 mil triângulos; 1.000 peças, 185 draw calls, 3,03 milhões de triângulos, 94 mil instâncias. Memória JS depois da coleta com 1.000 peças: 264 MB (0,26 MB por peça), dos quais 62,8 MB na malha de enfeites (`PropLayer`), 55,1 MB no chão dos blocos e 10,2 MB na água dos blocos.

## 11. Montagem de material (22 de dezembro de 2026)

O Roger adiou a sessão na placa e pediu para seguir; daqui em diante o que espera a placa fica no [ROTEIRO-RTX.md](ROTEIRO-RTX.md).

- **O2/O9, montagem dos materiais:** a sonda contou 177 montagens de material (`NodeBuilder`) na abertura com 61 peças na Alta para 54 shaders diferentes; 123 eram repetidas e custavam 3,4 dos 4,5 s. Causa: o nó de instância do three prende a montagem à malha. Com `KitMesh` (`src/render/kitMesh.ts`) são 70, em 1,3 s, com os mesmos 61 programas, draw calls e triângulos. É também o soluço de cada kit que estreia e de cada lote que cresce.
- **Montagem das peças, tentado e deixado de lado:** trocar o `Math.hypot` por raiz simples em `tileBuilder`. Medido em rodadas alternadas (seis de cada, 1.200 peças) não há ganho, e a troca cega muda o desempate do último bit em algumas margens (correnteza) e enfeites.
- **Defeito achado:** o lote que trocava de forma no zoom (`Pool.retarget`) marcava o reenvio inteiro sem faixa; se uma peça mexesse nele antes do quadro seguinte, só a faixa dela ia à GPU e as outras plantas ficavam com a posição antiga. O caso está em `tests/life-upload.ts`.
- **Continua:** O7 e O10 dependem da série `?bench=chaves` e do `?bench=grande` na placa; O8 pede aparelho fraco.

## Propostas de 30/12/2026, depois da quarta auditoria

O corte na sombra vai num PR próprio, com imagens antes e depois, e o merge espera o Roger. O passeio fica no pacote. Os tetos do smoke e do pacote ficam congelados como regra de trabalho: novidade que o Roger pediu e não couber vai a ele, não é cortada.

**Tetos do smoke.** A auditoria pede para congelar os tetos e sugere, como folga, emprestar as casas da rua só às peças da tela. Isso já é assim: `StreetHouses.view` só escolhe casas dentro do quadro, com 8% de margem, até 40, e as devolve quando saem. O que sobra é a sombra. Na vista de perto do orçamento (Holanda, 300 peças, Alta, zoom 7), por grupo, no quadro que refaz a sombra:

| Mil triângulos | Cena | Sombra |
|---|---:|---:|
| Casas da rua (paredes, telhados, galpões) | 369 | 369 |
| Gente, bichos, barcos e veículos | 222 | 212 |
| Árvores e arbustos de perto | 220 | 220 |
| Tudo | 2.349 | 1.652 |

Uma parede da rua tem de 5.900 a 9.000 triângulos e a mesma parede no mapa, menos de 200. A primeira ideia, tirar a sombra da forma do mapa, foi medida e recusada: ela passa à frente da parede detalhada em 9% a 76% dos pixels do mapa de sombra e a escureceria por engano, e o contorno muda de 3% a 11%. No lugar dela, a casa desenha na sombra só os seus triângulos grandes (94% da área): o contorno muda no máximo 0,9% e nada passa à frente. Com as figuras da vista de jogo usando na sombra o nível de longe, o quadro cai de 4,361 para 4,010 milhões de triângulos (−351 mil, −8%), com as mesmas draw calls. O mesmo corte nas casas, construções e marcos do lote do mapa tira 116 mil do quadro da sombra com o mapa inteiro (1,748 → 1,632 milhão, −7%). Na placa o ganho deve ser pequeno, porque com a câmera parada a sombra só se refaz a cada 0,25 s: o corte serve ao orçamento, não aos 16,7 ms. Ele vem primeiro para abrir folga nos tetos congelados.

**Passeio carregado à parte.** Medido montando o jogo com os módulos vazios (`gzip` do JavaScript):

| O que sai do pacote | Sem comprimir | Comprimido |
|---|---:|---:|
| Só o passeio (rua, feira, pontes e poços, gente e bichos de perto) | 105 KB | 42 KB |
| Mais as casas da rua | 221 KB | 87 KB |
| Só as formas das casas de jardim | 74 KB | 28 KB |

São 42 KB dos 1.172 que se baixam (3,6%), uns 0,03 s a 10 Mbps. As casas da rua não dão para deixar só com o passeio: o tabuleiro usa as mesmas formas de perto. O preço é o jogo deixar de ser um arquivo único: um segundo arquivo com versão própria, guardado pelo `sw.js` para o modo sem internet, uma espera e um erro possíveis ao entrar na rua, e o risco de página e pedaço de versões diferentes logo depois de publicar. Por isso não se separa agora; o assunto volta se o pacote comprimido passar de 1,5 MB.
