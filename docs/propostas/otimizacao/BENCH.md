# Benchmark em GPU real — 5 de dezembro de 2026

> **Dados brutos fora do repositório.** Os JSON de cada medição (~52 MB) e as capturas avulsas ficaram no commit [`68da790`](https://github.com/rbizarello-lang/Dorf/tree/68da7905480369a5bfe981e1d5a2834c78d5d455/docs/propostas) do PR #217, que o GitHub guarda; aqui entram os relatórios, os resumos pequenos e as pranchas que eles citam (recomprimidas). Para refazer as contas, baixe a pasta daquele commit e rode `node scripts/resumir-bench.mjs`.

Base: `5fc14ab35a7ccda1fbb3acf953a2836f968c19c9`, com telemetria ampliada do `#bench` (sem mudança no desenho). São **72 medições**: nove temas × dia/noite × Alta/Ultra × Clássico/Relevo. Inclui a arquitetura dos Alpes, a vegetação nova, as duas ondas da iluminação e as tulipas do #211.

## Os treze itens de 30 de dezembro de 2026, 4K

Feitos pelo Gemini no computador do Roger, na `main` `4112c24` (até o #423, sem o #424): RTX 3060, driver 621.01, Chrome 159.0.8154.113 com WebGPU, 3840×2160 internos, dia, verão fixo (`estacao=1`), 300 peças, semente 42. GPU é a mediana por quadro, em ms. As tabelas do relatório foram conferidas com os dados brutos e batem. `d` é a distância da câmera.

**No WebGPU, a mediana da Alta cabe em 16,7 ms, com uma exceção: o Oriente com a Maquete.** Ele foi de 16,10 a 17,47 no mapa inteiro e de 15,38 a 17,15 de perto com a sebe de chá (#418), e caiu para 52 a 54 quadros por segundo (o #426, de depois desta medida, recorta o chá fora da tela; falta medir). Com a Maquete, a Holanda (16,2 de perto), a Provença (16,3) e os Alpes (15,9) cabem sem folga: o p95 dos três passa de 16,7. No Ultra nenhum caso chega a 60: de 31 a 48 quadros por segundo.

**O que pesa de perto** (sem a Maquete):

| | Padrão, d 10,5 / 6,5 | `casas=base` | `passeio=0` | `jardim=base` | `solo=base&rastros=base` |
|---|---:|---:|---:|---:|---:|
| Holanda, Alta | 15,09 / 14,81 | 12,86 / 12,24 | 12,81 / 12,15 | 14,81 / 14,49 | 15,02 / 14,45 |
| Holanda, Ultra | 23,80 / 24,91 | 21,46 / 21,63 | 21,37 / 21,53 | 23,78 / 24,95 | 23,70 / 24,79 |
| Nova Inglaterra, Alta | 14,16 / 13,78 | 12,68 / 11,95 | 12,59 / 11,88 | 14,18 / 13,73 | 14,15 / 13,75 |
| Nova Inglaterra, Ultra | 23,27 / 24,10 | 21,44 / 21,34 | 21,30 / 21,22 | 23,54 / 24,18 | 23,23 / 24,03 |

- As casas detalhadas custam de 1,5 a 2,6 ms na Alta e de 1,8 a 3,3 no Ultra. É a maior parcela medida de perto. Por software elas somam 455 a 555 mil triângulos (Holanda, Ultra).
- O código da rua nos shaders do mapa (a diferença entre `casas=base` e `passeio=0`) custa 0,05 a 0,14 ms. Folhas, barro e rastros ficam no ruído, e os jardins também, menos talvez na Holanda na Alta: 0,3 ms, num par em que a própria régua variou 2,2% em d 6,5 e não foi refeita (nos outros sete, menos de 0,4%).

**Maquete no Ultra, por versão** (Holanda, `&miniatura&obra=base`). Os triângulos são do quadro sem sombra em d 18, contados por software:

| Versão | GPU, d 18 / 6,5 | Triângulos, d 18 |
|---|---:|---:|
| `7848ddbf` | 23,56 / 25,89 | |
| `051c07db` (antes do #398) | | 2,20 mi |
| `05df075e` (#398) | 24,22 / 26,17 | 2,40 mi |
| `a4ed94ef` | 24,33 / 26,40 | |
| `052d1c7a` | 24,35 / 26,43 | |
| `ee045f9e` | 24,39 / 26,62 | |
| `34dee877` | 24,52 / 26,66 | 2,36 mi |
| `0452847a` (#410) | | 2,67 mi |
| `4112c24` | 25,33 / 27,06 | 2,70 mi |

O aumento tem dois degraus no mapa inteiro, um em cada trecho em que a contagem de triângulos sobe, e nos dois quase tudo o que sobe são tulipas: no #398 o pé passou de três para sete corolas (79 → 114 triângulos), e no #410 a faixa pintada que ficava sem planta foi preenchida (13 mil → 17,3 mil pés). As duas foram pedidos ou acertos de imagem. A placa não mediu o #398 e o #410 sozinhos, então a ligação com o tempo é por essa coincidência. Hoje as tulipas são 1,97 dos 3,00 milhões de triângulos dos lotes de plantas e construções. No outono (`estacao=2`) a mesma comparação dá 23,74 → 25,80 e 26,10 → 27,48.

**Levas do visual, com a Maquete** (antes → depois, d 18 e 6,5):

| | Alta | Ultra |
|---|---:|---:|
| 33 e 34, Provença | 14,72 → 15,76 e 15,11 → 16,28 | 23,42 → 25,56 e 25,56 → 27,98 |
| 33 e 34, Alpes | 14,97 → 15,65 e 14,71 → 15,93 | 24,00 → 25,58 e 25,48 → 27,28 |
| 33 e 34, Holanda | 15,27 → 15,95 e 15,67 → 16,19 | 24,61 → 25,19 e 26,71 → 27,20 |
| 33 e 34, Capadócia | 13,77 → 14,58 e 13,34 → 14,60 | 22,51 → 23,59 e 23,21 → 25,28 |
| 35 (#418), Oriente | 16,10 → 17,47 e 15,38 → 17,15 | 25,90 → 28,38 e 26,01 → 29,75 |
| 35 (#418), Egito | 14,06 → 14,16 e 12,92 → 12,95 | 22,98 → 23,10 e 22,72 → 22,81 |

As linhas "33 e 34" comparam `34dee877` com `4112c24` e levam junto tudo o que entrou no meio. A leva 36 (#422), só de perto, ficou no ruído na Capadócia e no Egito.

**Sem custo medido:** as pessoas e o andar novos (#416), a segunda e a terceira levas das obras (#409 e #414: de 0,7 ms a menos a 0,2 a mais, sem padrão). No item da reforma da vila, `__sobe(5)` levou a vila do nível 9 ao 5, porque com 300 peças ela já está no 9: o teste vale pela carga (por software, a mesma sequência põe 119 casas em reforma), não como subida de nível. O script contou `__obra()`, que não vê a reforma (quem a conta é `__lida()`), então a placa não registrou quantas abriram.

**Sombra mais leve (#421):** a mediana é a mesma; o p95 cai de 0,16 a 0,21 ms na Alta e de 0,52 a 0,66 no Ultra. Era o esperado, porque ela só age no quadro que refaz a sombra.

**Passeio na rua:** nenhum quadro acima de 50 ms. Holanda na Alta, à noite: descida 13,18, caminhada 12,18, saída 12,86. Brasil na Alta: 12,37, 11,52 e 12,09. Holanda no Ultra: 25,10, 22,17 e 25,42.

**Pausas.**

- *WebGL2.* O pior quadro foi de 133 a 150 ms com 1.000 peças e de 100 a 133 no perfil de celular, com e sem `&gpu`: **não era o medidor.** Nas versões de 26/12 também sai um quadro de 117 ms nas seis rodadas de 1.000 peças, mas ali a conta começa 4 s depois da chegada e aqui na própria chegada: pode ser a mesma pausa ou outra, e não se sabe se piorou. Por software, com o desenho descartado, a chegada da câmera custa 45 ms de JS com 1.000 peças e 88 a 113 no celular (9 MB de dados para a placa num quadro só), e nenhum programa é compilado depois disso. Isso explica parte da pausa no celular e não a de 1.000 peças. O WebGL2 só entra onde falta o WebGPU.
- *Relevo da Provença, Ultra.* Voltou em duas de três rodadas (166 e 184 ms). Por software, o JS do jogo não passa de 63 ms na chegada nem de 27 depois, sem programa compilado e sem limpeza longa de memória.
- Quadros de 50 a 233 ms aparecem em quase todos os casos dos itens 5 a 8, medidos em sequência, também na versão antiga e com a GPU abaixo de 15 ms; nos itens 1, 2, 10, 12 e 13 não há nenhum acima de 34, e nos itens 3 e 11 o pior é de 50, em 5 de 36 leituras. **Hipótese, não prova:** outro programa ocupou o computador naquele trecho. O pior quadro dos itens 5 a 8 não serve de medida; a mediana da GPU serve.

**WebGL2 com e sem os cortes de 26/12** (`5cd107d` → `3e9ba349`): cerca de 0,8 ms a menos em 4K e 0,3 no celular, e a mesma memória dedicada. A dúvida de memória fecha aqui.

## Medidas de 29 e 30 de dezembro de 2026, 4K

Feitas pelo Gemini no computador do Roger, na `main` `34dee877` (até o #408): RTX 3060, driver 621.01, Chrome 159 com WebGPU, 3840×2160 internos (2560×1440 com densidade 1,5), dia, placa livre (2.296 de 12.288 MiB), nenhum erro no console. GPU é a mediana por quadro.

**Obras no tempo (#405): custo nenhum.** Dez rodadas, Holanda, três obras abertas, com e sem `?obra=base`:

| Caso | De perto, com / sem (ms) | Vista de jogo, com / sem (ms) |
|---|---:|---:|
| 61 peças, Alta | 10,09 / 10,09 | 10,22 / 10,27 |
| 300 peças, Alta | 12,93 / 12,90 | 9,87 / 9,89 |
| 1.000 peças, Alta | 15,61 / 15,63 | 13,96 / 13,93 |
| 300 peças, Ultra | 21,61 / 21,75 | 16,98 / 16,96 |

O p99 do quadro é o mesmo com e sem obra, e a repetição do caso de 300 peças bateu em menos de 1%: é a régua de quanto vale uma diferença nesta placa.

**O zoom até a vila não trava mais (#387).** O zoom de 22 a 4,5 em perfil novo do Chrome: pior quadro de 33,5 ms na Holanda com 1.000 peças e de 33,4 na Nova Inglaterra com 300, nenhum acima de 50. Em 27/12 eram 133 e 150.

**Plantas fora da tela (#390).** GPU em ms, com o recorte e com `?plantas=base`:

| Câmera | Holanda, 1.000 peças | Nova Inglaterra, 300 peças |
|---|---:|---:|
| parada em 28 | 17,57 / 18,92 | 14,23 / 14,77 |
| parada em 22 | 18,74 / 21,64 | 15,59 / 16,70 |
| parada em 16 | 17,72 / 21,01 | 14,97 / 16,09 |
| parada em 10,5 | 18,65 / 22,10 | 15,64 / 17,07 |
| zoom de 22 a 4,5 | 18,39 / 21,80 | 15,49 / 17,09 |

No zoom, a Holanda foi de 42,7 a 50,2 quadros por segundo e a Nova Inglaterra, de 53,5 a 59,0.

**WebGL2 contra WebGPU**, três rodadas alternadas, Alta (medianas). O WebGPU é o padrão; o WebGL2 só entra onde ele falta.

| Caso | WebGPU | WebGL2 | Pior quadro, WebGPU / WebGL2 |
|---|---:|---:|---:|
| Holanda, 1.000 peças | 18,35 ms, ~50 FPS | 21,88 ms, ~43 FPS | 33,5 / 100 a 117 ms |
| Perfil de celular, 300 peças, de perto | 4,71 ms | 12,84 ms, 59,4 FPS | 17,6 / 67 a 83 ms |

A pausa do WebGL2 se repete nas seis rodadas. Por software, na mesma cena e com a câmera chegando do mesmo jeito, nenhum programa é compilado e nenhuma textura sobe depois da chegada. A suspeita que resta é o próprio medidor (`?gpu` abre uma consulta por passe e as relê), que o SwiftShader não tem: só a placa responde, medindo sem `&gpu`. A memória dedicada varia demais entre rodadas iguais (385 a 1.028 MiB no celular com WebGPU, 1.268 a 1.832 na Holanda) para provar qualquer coisa.

**Sombra do Ultra e CPU da vida (#362)**, `?bench=grande`, Holanda, 1.000 peças, `3e9ba349` → `34dee877`:

| | CPU | GPU (p95) | GPU de perto (p95) |
|---|---:|---:|---:|
| Alta | 9,3 → 6,4 | 14,9 → 15,3 (16,9 → 16,8) | 14,5 → 16,9 (16,3 → 19,2) |
| Ultra | 11,4 → 8,6 | 24,6 → 25,1 | 22,7 → 26,8 (28,9 → 34,2) |

A CPU caiu uns 3 ms, para o valor esperado do #362 (~7,7 e ~8,7) ou menos, mas a conta soma tudo o que entrou no meio. A GPU de perto subiu 2,4 ms na Alta e 4,1 no Ultra, onde a vista de perto passou de 59 a 30 quadros por segundo, e isso não é do #362: entre os dois commits há 44 entregas. O caminho na Alta: 14,5 (`3e9ba349`, medida agora), 14,9 (`3e5fbba`), 15,7 (`90d58b2c`, com as casas da rua) e 16,9 agora.

**Borda da lavoura na encosta (#385)**, Provença, 300 peças, de perto, `63436bd1` (antes) → `ccc8d643` (com o #385): Relevo 13,00 → 12,93 na Alta e 22,90 → 23,31 no Ultra; Terra contínua 12,38 → 12,66 e 21,36 → 22,02. Custa até 0,3 ms na Alta, que segue a 60 quadros por segundo, e de 0,4 a 0,7 no Ultra. Um quadro de 216,7 ms saiu no Relevo do Ultra, com o #385, numa rodada só; as duas versões são de antes do preparo dos estandartes (#387), que tirou uma pausa desse tamanho. Falta repetir na versão de hoje.

**Maquete, `7848ddbf` → `34dee877`**, Holanda, 300 peças, semente 42:

| | Mapa inteiro | De perto |
|---|---:|---:|
| Alta | 15,36 → 16,30 | 15,64 → 16,29 |
| Ultra | 24,63 → 27,11 | 26,04 → 28,44 |

O relatório pôs o aumento na conta das levas 31 e 32 e do #396, mas ele não se separa assim:

- entre os dois commits há 15 PRs, onze deles de imagem, e não três (também as estradas, o tamanho das casas, as folhas, os rastros, as tempestades e as obras);
- **as duas versões foram medidas em estações diferentes.** Desde o #398 a estação muda aos poucos: com 300 peças a versão nova está em 2,3 (outono com a neve começando, em manchas) e a antiga em 2,0 (outono puro). Com 1.000 peças é 1,3 contra 1,0, e isso vale também para a tabela do #362. Por software, a passagem custa uns 3% a mais que o outono, num aumento de 7 a 12%; o resto continua com a estação fixa, mas perto demais do ruído (3 a 4%) para dizer de que PR é.
- As 244 draw calls do mapa inteiro na Alta, contra 156, são o quadro que refaz a sombra (a cada 0,25 s com a câmera parada, mais vezes com ela andando), e o retrato pega um ou outro. Na rodada das obras, com 61 peças, a mesma cena deu 142 e 234 em duas rodadas.

Por isso o roteiro agora pede `&estacao=1` em toda comparação entre versões.

## Medidas de 27 de dezembro de 2026, 4K

Feitas pelo Gemini no computador do Roger, na `main` `90d58b2c` (casas da rua no tabuleiro, #382): RTX 3060, Chrome com WebGPU, 3840×2160 internos, Alta, de dia, uma rodada de cada.

| `?bench` | GPU (p95) | GPU de perto (p95) | CPU | FPS (1% low) |
|---|---:|---:|---:|---:|
| Holanda, 1.000 peças | 14,9 ms (16,1) | 15,7 ms (18,2) | 7,1 ms | 59,1 (30,0) |
| Nova Inglaterra, 300 peças | 11,0 ms (11,5) | 12,8 ms (13,9) | 6,2 ms | 60,0 (59,4) |

Contra a rodada do mesmo protocolo em `3e5fbba` (Holanda 15,0 ms e, de perto, 14,9; Nova Inglaterra 11,4 e 12,1), de longe não piorou; de perto a GPU subiu 0,7 a 0,8 ms na mediana e 1,0 a 1,5 ms no p95.

Com a câmera parada no centro do mapa (`__goto(0, 0, distância)`):

| Mapa | Distância | GPU | FPS | Triângulos |
|---|---:|---:|---:|---:|
| Holanda, 1.000 peças | 22 | 19,9 ms | 46 | 7,78 milhões |
| | 10,5 | 17,5 ms | 53 | 5,73 milhões |
| | 5,5 | 17,0 ms | 54 | 5,49 milhões |
| Nova Inglaterra, 300 peças | 22 | 15,8 ms | 58 | 4,89 milhões |
| | 10,5 | 14,2 ms | 60 | 3,23 milhões |
| | 5,5 | 14,2 ms | 60 | 2,95 milhões |

**Zoom contínuo de 22 a 4,5 em 5 s.** A troca para as casas da rua não passou de 33 ms. Houve uma pausa só em cada mapa, de 133 ms (Holanda) e 150 ms (Nova Inglaterra). O relatório a pôs em 13,2 de distância, que é onde ela acaba: o último quadro no tempo saiu em 13,7 (Holanda) e 13,8 (Nova Inglaterra), logo depois de os estandartes de missão surgirem, em 14. A causa provável é o navegador compilando os programas deles, reproduzida por software ("Primeiro estandarte de missão", em `docs/DESEMPENHO.md`); o preparo entrou depois desta medida e falta repetir na placa.

## Medidas de 26 de dezembro de 2026, 4K

RTX 3060 do Roger (driver 621.01, Windows), commit `5cd107d`, medidas pelo Gemini no computador dele, num clone à parte com o Chrome sem janela e WebGPU: 3840×2160 na tela (janela de 2560×1440 com densidade 1,5), dia, câmera girando, placa livre. O protocolo não é o de 23/12 (navegador isolado do aplicativo, jogo publicado): compare as linhas desta seção entre si. GPU é a mediana por quadro; "de perto" é a mesma cena com a câmera perto.

**Nada pesou desde 23/12.** O jogo de 23/12 (`90ddee3`) e o de 26/12, medidos em alternância na mesma sessão (Holanda, Alta, 1.000 peças, duas rodadas de cada): 16,0 e 16,1 ms contra 15,8 e 16,1 no mapa inteiro; 19,7 e 19,6 contra 15,1 e 15,0 de perto (a redução das plantas fora do quadro). Uma primeira rodada tinha dado 37,5 quadros por segundo; era o Blender ocupando a placa.

| Caso (`5cd107d`) | FPS médio | CPU (ms) | GPU, mapa inteiro (p95) | GPU de perto (p95) |
|---|---:|---:|---:|---:|
| Holanda, Alta, 1.000 peças | 54,8 | 9,3 | 16,0 (18,6) | 15,1 (16,8) |
| Holanda, Ultra, 1.000 peças | 34,8 | 10,5 | 26,5 (31,9) | 23,2 (29,5) |
| Nova Inglaterra, Alta, 300 peças | 60,0 | 5,8 | 12,6 (13,1) | 12,4 (13,2) |
| Holanda, Média, 300 peças | 60,0 | 4,5 | 5,3 (5,5) | 5,0 (5,5) |

**Os cortes de GPU sem mudança de imagem** (`docs/DESEMPENHO.md`, "O que não aparece não é desenhado"). GPU no mapa inteiro, em ms:

| Caso | Antes | Só a ordem de desenho | Todos os cortes |
|---|---:|---:|---:|
| Holanda, Alta, 1.000 peças | 16,0 | 15,0 | **14,4** (59,8 FPS) |
| Holanda, Ultra, 1.000 peças | 26,5 | 24,1 | **23,7** |
| Nova Inglaterra, Alta, 300 peças | 12,6 | 11,3 | **10,7** |
| De perto: Holanda, Alta, 1.000 | 15,1 | 14,9 | **14,0** |
| De perto: Nova Inglaterra, Alta, 300 | 12,4 | 12,2 | **11,6** |

- Na placa, quase todo o ganho do passe da cena vem da ordem de desenho (−1,1 ms na Alta, −1,6 no Ultra); o desfoque de maquete dá mais 0,5 ms, e as leituras de textura que não acontecem mais, de 0,1 a 0,4 (no Ultra, no mapa inteiro, nada que se meça). Por software o mesmo conjunto dava −26% no quadro: aquele número não se transporta para a placa.
- **Fluidez ao pôr peça, com a janela à mostra** (1920×1080, Alta, 20 jogadas em Provença e 20 na Holanda): pior quadro de 16,8 ms, nenhum acima de 25. O tranco acabou.
- **Entorno de perto e fumaça** (`vazio=base`, `ar=base`; Alpes, Brasil e Capadócia com 300 peças, Brasil com 6, vila com fumaça): os dez casos a 60 quadros por segundo, com e sem a chave.
- **O 1% low deste lote não decide nada:** cada experimento rodou uma vez, e com uns 900 quadros por rodada o número sai de uns nove deles. Na Nova Inglaterra os cortes sozinhos deram 44,5 e, somados a dois ensaios de CPU e de sombra do Ultra, que não mudam a GPU desse caso, 59,2.
- **Medido e recusado:** filtro de sombra com 9 amostras em vez de 16 (−0,4 ms) e cascatas de 2048 no Ultra (−0,03 ms na sombra).
- **Onde vai a CPU com 1.000 peças em órbita** (9,6 ms): 4,6 ms na vida (`Life.update`, quase metade dela na altura do chão sob cada bicho) e 4,4 na submissão do three.
- **Sombra do Ultra e CPU da vida** (`docs/DESEMPENHO.md`, "Sombra guardada" e "O chão sob os bichos"), somadas aos cortes de GPU. A placa mediu a primeira versão das duas; a que entrou no jogo guarda a imagem em dois casos que aquela perdia (chão sem sombra num arrasto rápido e bichos que sumiam com a câmera baixa), e a medida dela está no roteiro:

  | Holanda, 1.000 peças | CPU antes | CPU depois | GPU antes | GPU depois | Sombra por quadro |
  |---|---:|---:|---:|---:|---|
  | Alta | 9,3 | **7,7** | 16,0 | 14,7 | igual |
  | Ultra | 10,5 | **8,7** | 26,5 | **22,3** (41 FPS, eram 35) | 3,05 → 0,66 |
  | Alta, WebGL2 | 13,1 | **9,8** | 21,1 | 18,9 (50 FPS, eram 45) | não medida |

- **Uma dúvida em aberto:** nas rodadas de WebGL2 a memória da placa subiu de 40 a 300 MB com os cortes, e o perfil de celular na Alta, de perto, foi de 10,2 para 13,6 ms (na Média, de 9,2 para 7,8). Cada caso rodou uma vez, a mesma versão já varia 184 MB entre duas rodadas, e os cortes não criam textura nem buffer. Está no roteiro com repetição.
- **Falta medir:** a noite, o Relevo, o Egito e a Provença, e a Nova Inglaterra de 23/12 no mesmo protocolo.

## Medidas de 23 de dezembro de 2026, 4K

RTX 3060 do Roger, WebGPU, navegador isolado do aplicativo do Claude (Chrome 156), jogo publicado, commit `90ddee3` (o Ultra da Holanda, `cb483f0`), 3840×2160 internos (salvo onde diz 1080p), câmera girando sobre o mesmo mapa. Tabelas completas em [`rtx-2026-12-23/`](rtx-2026-12-23/). GPU é a mediana por quadro.

| Caso | FPS médio | CPU (ms) | GPU, mapa inteiro (ms) | GPU de perto (ms) |
|---|---:|---:|---:|---:|
| Holanda, Alta, 300 peças | 60 | 6,6 | 13,0 | 15,1 |
| Nova Inglaterra, Alta, 300 peças | 60 | 6,3 | 13,9 | 15,9 |
| Capadócia, Alta, 300 peças | 60 | 5,4 | 13,2 | 14,4 |
| Holanda, Alta, 1.000 peças | 55 | 9,6 | 16,8 | 19,5 |
| Capadócia, Alta, 1.000 peças | 56 | 9,3 | 16,6 | 19,1 |
| Holanda, Ultra, 61 peças | 56 | 7,9 | 16,5 | 22,8 |
| Capadócia, Ultra, 61 peças | 55 | 6,7 | 16,7 | 22,0 |
| Holanda, Ultra, 1.000 peças | 32 | 13,3 | 30,3 | 35,4 |
| Capadócia, Ultra, 1.000 peças | 31 | 13,0 | 30,7 | 35,4 |

- **Nenhuma mudança visual de dezembro pesa.** Nos três temas, desligar uma chave por vez (falésias, serras, nuvens, chão da vila, detalhe longe, figuras, moradores, clima, vento, luz) muda a GPU em até ~0,6 ms (o padrão repetido no fim da série variou 0,1 ms). As que têm um custo pequeno, mas igual nos três temas, são o clima e a fumaça (`ar`, 0,3 a 0,6 ms), o chão da vila (`vilachao`, 0,3 a 0,4 ms) e a luz de pintor (`arte`, até 0,5 ms). Não há o que voltar atrás.
- **A reconstrução do 4K é o maior ganho:** sem ela (`taau=0`) a GPU sobe de 13,0 para 20,4 ms na Holanda e o jogo cai para 46 quadros por segundo.
- **Os ensaios desligados** (`lotes=talhoes`, `lotes=verdes`, `blocos=faixas`, `preparo=zoom`) não dão ganho mensurável com 300 peças em 4K: ficam desligados.
- **1080p, 61 peças, Capadócia:** Clássico na Alta 5,2 ms, contra 5,1 em 05/12. O jogo não ficou mais pesado nessa tela.
- **Onde vai a GPU com 1.000 peças** (Holanda, Alta / Ultra): a cena 10,6 / 18,5 ms; a sombra 1,9 / 4,8 ms nos quadros que a refazem (59 de 838 na Alta, 253 de 299 no Ultra); reconstrução e nitidez 2,3 / 1,7; oclusão 0,5 / 1,5.

### Os trancos

- **Pôr uma peça** dava um quadro de 33 a 317 ms numa aba limpa com 18 peças, e até 433 ms com 300 ([jogada a jogada](rtx-2026-12-23/pouso.md)). Cada pico coincide com programas de shader compilados naquela jogada: a água e a sombra da peça que cai, refeitas sempre, e o material de cada kit que estreia. O PR #318 tira as compilações da jogada (`docs/DESEMPENHO.md`). Em 24/12, com o conserto no ar, 16 jogadas não compilaram nenhum programa ([medida com o painel escondido](rtx-2026-12-24/pouso.md)); a fluidez ainda espera o painel à mostra.
- **A aba cansada engana a bancada.** Depois de umas 70 páginas na mesma aba a memória JS viva estava em 880 MB e a limpeza do navegador parava o quadro por 2,6 s; numa aba nova são ~90 MB, e a mesma limpeza não passou de 24 ms. (Lido com uma sonda à parte, na página aberta; não está nas tabelas.) Parte dos picos das últimas séries é isso, e não o jogo: os "piores quadros" de 23/12 não servem de referência. A GPU mediana não é afetada.
- **Ultra, pausas de 1,5 a 1,9 s de 05/12:** não apareceram. Capadócia: pior quadro de 33,5 ms, 33,4 no zoom. Holanda em aba nova: 33,4 e 33,5. Uma rodada anterior da Holanda tinha dado 983 ms no zoom; ela foi a primeira abertura depois da publicação e veio no fim de muitas páginas na mesma aba, e a medida não separa as duas causas.
- **Chuva, neblina, Maquete e Auto:** [`parte-2.md`](rtx-2026-12-23/parte-2.md). A chuva custa até 2,1 ms e o jogo segue a 60. A Maquete liga sem engasgo no WebGPU; no WebGL2 do Ultra ainda há pausas de até 467 ms.

### O que otimizar, em ordem

1. **1.000 peças em 4K na Alta** passa por pouco dos 16,7 ms, e dois terços são o passe da cena. Os lotes por região (O7) não ajudaram com 300 peças; o caminho é o custo por pixel do chão e das copas, que é o que cresce com a tela.
2. **CPU com 1.000 peças** (9 a 13 ms) já passa do limite de 8 ms combinado no roteiro: cortar por região a conta dos enfeites e da vida.
3. **Ultra com mapa grande:** refaz a sombra de 4096 em 85% dos quadros (4,8 ms). Testar refazer as cascatas de longe com menos frequência, e mapas menores nelas; nenhum dos dois foi medido.

## Protocolo e aparelho (matriz de 5 de dezembro)

- AMD Ryzen 7 5700X 8-Core Processor, 16 processadores lógicos, 95,9 GiB de RAM; GeForce RTX 3060 de 12 GB.
- Windows_NT 10.0.26300 x64; Chrome 158.0.8127.89, driver 621.01, headless, WebGPU em hardware. Janela e resolução interna de 1920×1080, DPR 1, sem Auto nem resolução dinâmica.
- Semente 7, 60 jogadas (61 peças na medição), câmera girando 0,2 rad/s; 1,5 s de aquecimento e 15 s de amostras, seguidos do teste de fantasma/jogada/pouso do benchmark.
- Preferências novas por página: Maquete desligada e Paisagem viva no padrão do Clássico/Relevo (desligada). As conferências de Maquete, Chamonix e a prancha usam Paisagem viva ligada, com protocolo próprio.
- FPS médio = 1000 dividido pela média dos intervalos. **1% low** = 1000 dividido pela média do 1% de intervalos mais lentos, arredondando a quantidade para cima. Não é o inverso do p99.
- CPU = média do JS do passo do jogo, incluindo o envio dos comandos. GPU = média da soma das consultas de tempo dos passes por quadro. CPU e GPU trabalham sobrepostas: seus tempos não devem ser somados.
- O navegador cadencia a apresentação em aproximadamente 60 Hz. FPS perto de 60 não mede a folga; para isso servem os tempos de CPU/GPU. Uma janela de 15 s por condição caracteriza esta configuração, não celulares ou mapas de mil peças.
- Um processo de navegador por caso. O coletor exige pelo menos 2 GiB de VRAM disponíveis e utilização anterior de até 30%, com espera para o contador do driver deixar de incluir a página anterior. A menor folga registrada foi 3,8 GiB; outros aplicativos permaneceram abertos.

**Esta é uma janela curta após abrir e montar o mapa**, com o aquecimento de 1,5 s do #bench. Os intervalos tardios de inicialização entram no FPS médio e no 1% low; a tabela não é uma taxa sustentada de uma partida longa já aquecida. A espera observada pode envolver o protocolo de abertura, o navegador e o driver, além do produto. Os tempos de CPU/GPU e as pausas são apresentados separadamente justamente para não confundir esses fenômenos.

O `#bench` sequencial de `106fbca` apresentou `Buffer used in submit while destroyed` na transição da primeira Alta para a Baixa ([registro](https://github.com/rbizarello-lang/Dorf/blob/68da7905480369a5bfe981e1d5a2834c78d5d455/docs/propostas/otimizacao/diagnostico-bench-106fbca/holanda-day-tudo-todos.json)). A matriz usa o mesmo `runBench`, limitado por `benchlevel`, em páginas novas. Esse defeito de transição fica registrado separadamente; nenhuma linha com erro entra na tabela. As [56 medições anteriores](historico-2026-12-03/BENCH.md), de `ddf3a61`, foram preservadas como histórico e não se misturam com esta matriz.

## Clássico

| Tema | Hora | Qualidade | FPS médio | 1% low | CPU média (ms) | GPU média (ms) |
|---|---|---|---:|---:|---:|---:|
| Holanda | Dia | Alta | 60,0 | 59,5 | 4,5 | 4,2 |
| Holanda | Dia | Ultra | 52,6 | 4,2 | 6,0 | 5,0 |
| Holanda | Noite | Alta | 53,3 | 4,5 | 4,3 | 4,5 |
| Holanda | Noite | Ultra | 52,1 | 3,9 | 5,9 | 4,9 |
| Egito | Dia | Alta | 53,8 | 4,8 | 4,5 | 4,7 |
| Egito | Dia | Ultra | 53,2 | 4,5 | 5,9 | 4,9 |
| Egito | Noite | Alta | 52,9 | 4,3 | 4,4 | 4,7 |
| Egito | Noite | Ultra | 53,0 | 4,4 | 6,6 | 4,9 |
| Oriente | Dia | Alta | 52,6 | 4,2 | 4,5 | 4,8 |
| Oriente | Dia | Ultra | 51,2 | 3,7 | 6,2 | 5,5 |
| Oriente | Noite | Alta | 52,2 | 4,0 | 4,4 | 4,8 |
| Oriente | Noite | Ultra | 52,4 | 4,4 | 6,1 | 5,5 |
| Brasil | Dia | Alta | 51,9 | 3,9 | 5,0 | 4,8 |
| Brasil | Dia | Ultra | 52,3 | 4,2 | 6,2 | 5,3 |
| Brasil | Noite | Alta | 52,0 | 3,9 | 4,8 | 4,9 |
| Brasil | Noite | Ultra | 54,2 | 5,3 | 6,7 | 5,0 |
| Inverno | Dia | Alta | 53,2 | 4,6 | 4,3 | 4,6 |
| Inverno | Dia | Ultra | 52,3 | 4,2 | 5,5 | 5,1 |
| Inverno | Noite | Alta | 52,8 | 4,4 | 4,1 | 4,7 |
| Inverno | Noite | Ultra | 52,3 | 4,2 | 5,2 | 5,1 |
| Alpes | Dia | Alta | 52,6 | 4,2 | 4,5 | 4,9 |
| Alpes | Dia | Ultra | 52,8 | 4,4 | 5,5 | 5,0 |
| Alpes | Noite | Alta | 52,3 | 4,0 | 4,2 | 5,0 |
| Alpes | Noite | Ultra | 53,1 | 4,6 | 5,4 | 4,9 |
| Provença | Dia | Alta | 52,9 | 4,4 | 4,2 | 4,7 |
| Provença | Dia | Ultra | 53,5 | 4,8 | 5,5 | 4,8 |
| Provença | Noite | Alta | 52,1 | 4,0 | 4,1 | 4,8 |
| Provença | Noite | Ultra | 51,9 | 4,0 | 5,1 | 5,1 |
| Nova Inglaterra | Dia | Alta | 52,7 | 4,2 | 4,1 | 4,8 |
| Nova Inglaterra | Dia | Ultra | 53,1 | 4,5 | 5,5 | 5,0 |
| Nova Inglaterra | Noite | Alta | 52,6 | 4,1 | 4,1 | 4,9 |
| Nova Inglaterra | Noite | Ultra | 52,7 | 4,4 | 5,3 | 5,3 |
| Capadócia | Dia | Alta | 52,3 | 4,1 | 3,7 | 5,1 |
| Capadócia | Dia | Ultra | 51,7 | 3,9 | 5,7 | 5,3 |
| Capadócia | Noite | Alta | 53,2 | 4,5 | 3,7 | 5,1 |
| Capadócia | Noite | Ultra | 52,2 | 4,1 | 4,8 | 5,3 |

## Relevo

| Tema | Hora | Qualidade | FPS médio | 1% low | CPU média (ms) | GPU média (ms) |
|---|---|---|---:|---:|---:|---:|
| Holanda | Dia | Alta | 52,2 | 3,9 | 5,0 | 4,9 |
| Holanda | Dia | Ultra | 53,5 | 4,7 | 6,2 | 5,3 |
| Holanda | Noite | Alta | 52,3 | 3,9 | 4,5 | 4,8 |
| Holanda | Noite | Ultra | 52,9 | 4,4 | 6,1 | 5,0 |
| Egito | Dia | Alta | 53,6 | 4,7 | 4,5 | 4,9 |
| Egito | Dia | Ultra | 53,4 | 4,7 | 6,1 | 5,2 |
| Egito | Noite | Alta | 53,4 | 4,6 | 4,6 | 4,9 |
| Egito | Noite | Ultra | 53,4 | 4,7 | 6,8 | 5,2 |
| Oriente | Dia | Alta | 53,2 | 4,5 | 4,5 | 5,1 |
| Oriente | Dia | Ultra | 51,2 | 3,6 | 6,3 | 6,1 |
| Oriente | Noite | Alta | 52,7 | 4,2 | 4,4 | 5,0 |
| Oriente | Noite | Ultra | 51,9 | 3,9 | 6,5 | 5,9 |
| Brasil | Dia | Alta | 52,8 | 4,3 | 4,9 | 5,0 |
| Brasil | Dia | Ultra | 51,9 | 3,8 | 6,5 | 5,5 |
| Brasil | Noite | Alta | 52,8 | 4,3 | 4,7 | 5,2 |
| Brasil | Noite | Ultra | 52,1 | 4,0 | 6,4 | 5,5 |
| Inverno | Dia | Alta | 52,6 | 4,2 | 4,4 | 5,1 |
| Inverno | Dia | Ultra | 52,0 | 4,1 | 5,7 | 5,4 |
| Inverno | Noite | Alta | 52,3 | 4,0 | 4,4 | 5,1 |
| Inverno | Noite | Ultra | 53,4 | 4,8 | 5,5 | 5,2 |
| Alpes | Dia | Alta | 52,4 | 4,1 | 4,5 | 5,0 |
| Alpes | Dia | Ultra | 52,2 | 4,1 | 5,6 | 5,3 |
| Alpes | Noite | Alta | 52,5 | 4,2 | 4,3 | 4,9 |
| Alpes | Noite | Ultra | 53,3 | 4,7 | 5,7 | 5,4 |
| Provença | Dia | Alta | 52,4 | 4,1 | 4,6 | 5,0 |
| Provença | Dia | Ultra | 52,6 | 4,3 | 5,7 | 5,5 |
| Provença | Noite | Alta | 53,0 | 4,4 | 4,2 | 4,9 |
| Provença | Noite | Ultra | 52,5 | 4,3 | 5,6 | 5,4 |
| Nova Inglaterra | Dia | Alta | 52,9 | 4,3 | 4,3 | 5,0 |
| Nova Inglaterra | Dia | Ultra | 52,2 | 4,0 | 5,3 | 5,6 |
| Nova Inglaterra | Noite | Alta | 52,7 | 4,2 | 3,8 | 5,4 |
| Nova Inglaterra | Noite | Ultra | 53,0 | 4,4 | 5,4 | 5,5 |
| Capadócia | Dia | Alta | 51,8 | 3,8 | 4,0 | 5,5 |
| Capadócia | Dia | Ultra | 51,7 | 4,0 | 5,1 | 5,6 |
| Capadócia | Noite | Alta | 52,0 | 3,9 | 3,9 | 5,4 |
| Capadócia | Noite | Ultra | 53,0 | 4,6 | 5,0 | 5,5 |

## Onde está o custo

| Grupo de passes | Média de GPU por quadro, entre as 72 condições |
|---|---:|
| Cena principal | 2,70 ms |
| Pós-processamento | 2,01 ms |
| Nuvens | 0,34 ms |
| Sombras | 0,04 ms |

A soma de cada passe foi dividida pelo total de quadros amostrados, incluindo aqueles em que o passe não executou. Isso evita superestimar as sombras em cache.

- Maior GPU média: **6,1 ms**, Oriente, dia, Relevo, Ultra.
- Maior CPU média: **6,8 ms**, Egito, noite, Relevo, Ultra.
- Maior intervalo no giro: **1866,6 ms**, Oriente, dia, Relevo, Ultra. Houve intervalo acima de 100 ms em **71 das 72 condições**. As médias e o 1% low da tabela incluem esses engasgos; eles não foram descartados como aquecimento.
- Maior intervalo durante o pouso/montagem: **433,3 ms**, Provença, dia, Clássico, Ultra; fantasma 10,9 ms e chamada de jogada 19,2 ms nesse caso. Esse pico está fora dos 15 s do giro estável.

## Três pontos prioritários e O6 a O10

1. **Pausas na apresentação e nas transições.** O giro chega a 1866,6 ms entre quadros, e o pouso a 433,3 ms. A [conferência da Maquete](../r4-conferencia/RELATORIO.md) encontrou pausas ainda maiores ao trocar a opção. Esses intervalos incluem espera do navegador/driver, além do trabalho do jogo; CPU/GPU médias curtas não explicam sozinhas a interrupção. Antes de ampliar O9, perfilar essas janelas; a conta do “Onde encaixa” já é fatiada na base e não foi acionada pelo benchmark.
2. **Cena principal na GPU.** Média de 2,7 ms, a parcela que contém chão, plantações, casas e seres vivos. O6 e O7 atuam aqui. Priorizar um protótipo de plantações distantes (as árvores atuais já têm três níveis de detalhe) e medir o corte por região em câmera próxima, preservando pessoas, barcos e bichos. A tabela de 61 peças não determina quanto será ganho num mapa de 300 ou 1.000 peças, nem separa custo de vértice e de pixel.
3. **Conjunto do pós-processamento.** Média de 2,0 ms: buffers de tela, GTAO, TRAA, foco, bloom, nitidez e saída. Há custo por pixel mesmo quando a geometria é pequena. A Alta/Ultra atuais não usam SSGI/SSR; reduzir esses efeitos não beneficiaria estes perfis. O relatório de Maquete separa a base do foco para orientar esse trecho.

| Etapa | Decisão sustentada por esta rodada |
|---|---|
| O6 | Candidato para reduzir a cena principal; validar visualmente o campo distante antes de adotar. |
| O7 | Medir em mapa grande e zoom próximo, depois do O6; esta câmera do #bench não testa o pior caso de descarte por região. |
| O8 | Baixa/Média e placa integrada exigem outra matriz; não inferir ganho nesses níveis a partir da RTX 3060 na Alta/Ultra. |
| O9 | Priorizar o diagnóstico dos picos de interação; medir save/replay separadamente antes de atribuir a eles o pico de pouso. |
| O10 | Sombras custaram 0,04 ms/quadro em média, já com cache. A resolução das cascatas pode interessar à VRAM, mas não aparece como o primeiro alvo de tempo de GPU nesta carga. |

## Rastreamento complementar da pausa

Duas repetições da Holanda diurna, Clássico, na mesma revisão e no mesmo build, foram guardadas fora da matriz em [diagnostico-5fc14ab](diagnostico-5fc14ab/ambiente.json). A Alta marcou 60 FPS médios e 59,5 de 1% low; a Ultra repetiu o problema: 53,6 FPS, 1% low de 4,6 e intervalo de 1.566,6 ms. Os resultados originais da tabela não foram substituídos.

No quadro correspondente da Ultra, o observador de animação longa registrou cerca de 1.556 ms antes do callback de desenho e apenas 10 ms de execução do script, com `blockingDuration=0`. As chamadas monitoradas de criação de shader/pipeline não mostraram uma chamada síncrona dessa duração. Isso localiza uma espera fora do trecho de JS medido, mas **não identifica sozinho a causa no navegador, no driver ou na compilação assíncrona**. Os trabalhos longos de abertura e de colocação de peça também constam do traço e não foram confundidos com esse intervalo do giro.

## Reprodução e dados

`npm run build`, seguido de `node scripts/bench-real.mjs docs/propostas/otimizacao/gpu-2026-12-05`. Coletor desta rodada: Windows/NVIDIA, Chrome instalado (ou `CHROMIUM_PATH`) e `nvidia-smi` do driver. `RESUME=1` reaproveita apenas casos concluídos; `THEMES`, `TIMES`, `MODES` e `LEVELS` selecionam partes da matriz.

Os [dados brutos](gpu-2026-12-05/ambiente.json) ficam em `gpu-2026-12-05/<tema>-<hora>-<modo>-<nível>.json`: intervalos individuais, tempos de GPU individuais e por passe, contador de recursos, erros e estado da GPU antes de cada caso. `node scripts/resumir-bench.mjs` recalcula FPS, 1% low e GPU média e exige as 72 condições completas antes de gerar este documento.
