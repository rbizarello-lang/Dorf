# Benchmark em GPU real — 3 de dezembro de 2026

> **Dados brutos fora do repositório.** Os JSON de cada medição (~52 MB) e as capturas avulsas ficaram no commit [`68da790`](https://github.com/rbizarello-lang/Dorf/tree/68da7905480369a5bfe981e1d5a2834c78d5d455/docs/propostas) do PR #217, que o GitHub guarda; aqui entram os relatórios, os resumos pequenos e as pranchas que eles citam (recomprimidas). Para refazer as contas, baixe a pasta daquele commit e rode `node scripts/resumir-bench.mjs`.

> Referência histórica de `ddf3a61`, anterior à arquitetura dos Alpes, aos novos temas e à iluminação do #206. A [tabela atual](../BENCH.md) usa `5fc14ab`. Estes números não descrevem o visual atual.

Base: `ddf3a613a05d09b226b626beefda12780f3148ba`, com telemetria ampliada do `#bench` (sem mudança no desenho). São **56 medições**: sete temas × dia/noite × Alta/Ultra × Clássico/Relevo. O ajuste posterior da paleta de Chamonix não entra nesta referência.

## Protocolo e aparelho

- AMD Ryzen 7 5700X 8-Core Processor, 16 processadores lógicos, 95,9 GiB de RAM; GeForce RTX 3060 de 12 GB.
- Windows_NT 10.0.26300 x64; Chrome 158.0.8127.89, driver 621.01, headless, WebGPU em hardware. Janela e resolução interna de 1920×1080, DPR 1, sem Auto nem resolução dinâmica.
- Semente 7, 60 jogadas (61 peças na medição), câmera girando 0,2 rad/s; 1,5 s de aquecimento e 15 s de amostras, seguidos do teste de fantasma/jogada/pouso do benchmark.
- Preferências novas por página: Maquete desligada e Paisagem viva no padrão do Clássico/Relevo (desligada). As conferências de Maquete, Chamonix e a prancha usam Paisagem viva ligada, com protocolo próprio.
- FPS médio = 1000 dividido pela média dos intervalos. **1% low** = 1000 dividido pela média do 1% de intervalos mais lentos, arredondando a quantidade para cima. Não é o inverso do p99.
- CPU = média do JS do passo do jogo, incluindo o envio dos comandos. GPU = média da soma das consultas de tempo dos passes por quadro. CPU e GPU trabalham sobrepostas: seus tempos não devem ser somados.
- O navegador cadencia a apresentação em aproximadamente 60 Hz. FPS perto de 60 não mede a folga; para isso servem os tempos de CPU/GPU. Uma janela de 15 s por condição caracteriza esta configuração, não celulares ou mapas de mil peças.
- Um processo de navegador por caso. O coletor exige pelo menos 2 GiB de VRAM disponíveis e utilização anterior de até 30%, com espera para o contador do driver deixar de incluir a página anterior. A menor folga registrada foi 2,6 GiB; outros aplicativos permaneceram abertos.

O `#bench` sequencial da base apresentou `Buffer used in submit while destroyed` na transição da primeira Alta para a Baixa. A matriz usa o mesmo `runBench`, limitado por `benchlevel`, em páginas novas. Esse defeito de transição fica registrado separadamente; nenhuma linha com erro entra na tabela. A primeira coleta, feita com modelos externos disputando quase toda a VRAM, foi descartada da referência.

## Clássico

| Tema | Hora | Qualidade | FPS médio | 1% low | CPU média (ms) | GPU média (ms) |
|---|---|---|---:|---:|---:|---:|
| Holanda | Dia | Alta | 60,0 | 59,5 | 3,6 | 4,3 |
| Holanda | Dia | Ultra | 60,0 | 59,5 | 5,0 | 4,6 |
| Holanda | Noite | Alta | 60,0 | 59,5 | 3,5 | 4,5 |
| Holanda | Noite | Ultra | 60,0 | 59,5 | 4,2 | 4,8 |
| Egito | Dia | Alta | 60,0 | 59,5 | 3,3 | 4,9 |
| Egito | Dia | Ultra | 54,0 | 5,1 | 4,3 | 5,2 |
| Egito | Noite | Alta | 60,0 | 59,5 | 3,4 | 4,6 |
| Egito | Noite | Ultra | 60,0 | 58,9 | 5,0 | 4,8 |
| Oriente | Dia | Alta | 60,0 | 59,5 | 3,6 | 4,5 |
| Oriente | Dia | Ultra | 54,2 | 5,3 | 5,4 | 4,9 |
| Oriente | Noite | Alta | 60,0 | 59,5 | 3,6 | 4,8 |
| Oriente | Noite | Ultra | 60,0 | 59,5 | 4,6 | 4,8 |
| Brasil | Dia | Alta | 60,0 | 59,5 | 3,9 | 4,7 |
| Brasil | Dia | Ultra | 60,0 | 59,5 | 5,3 | 4,8 |
| Brasil | Noite | Alta | 60,0 | 59,5 | 3,8 | 4,5 |
| Brasil | Noite | Ultra | 54,4 | 5,9 | 5,5 | 4,7 |
| Inverno | Dia | Alta | 60,0 | 59,5 | 3,8 | 4,7 |
| Inverno | Dia | Ultra | 60,0 | 59,5 | 5,1 | 4,5 |
| Inverno | Noite | Alta | 60,0 | 59,5 | 3,8 | 4,9 |
| Inverno | Noite | Ultra | 60,0 | 59,5 | 4,2 | 4,9 |
| Guanabara | Dia | Alta | 60,0 | 59,5 | 3,6 | 4,2 |
| Guanabara | Dia | Ultra | 60,0 | 59,5 | 4,3 | 4,7 |
| Guanabara | Noite | Alta | 60,0 | 59,5 | 3,8 | 4,3 |
| Guanabara | Noite | Ultra | 60,0 | 59,5 | 4,2 | 4,8 |
| Chamonix | Dia | Alta | 60,0 | 59,5 | 3,8 | 4,0 |
| Chamonix | Dia | Ultra | 54,1 | 5,2 | 4,8 | 4,7 |
| Chamonix | Noite | Alta | 60,0 | 59,5 | 3,9 | 4,5 |
| Chamonix | Noite | Ultra | 60,0 | 59,5 | 4,2 | 4,8 |

## Relevo

| Tema | Hora | Qualidade | FPS médio | 1% low | CPU média (ms) | GPU média (ms) |
|---|---|---|---:|---:|---:|---:|
| Holanda | Dia | Alta | 60,0 | 59,5 | 4,2 | 4,7 |
| Holanda | Dia | Ultra | 60,0 | 59,5 | 4,7 | 4,8 |
| Holanda | Noite | Alta | 60,0 | 59,5 | 3,8 | 5,1 |
| Holanda | Noite | Ultra | 60,0 | 59,5 | 4,6 | 5,1 |
| Egito | Dia | Alta | 60,0 | 59,5 | 3,3 | 5,1 |
| Egito | Dia | Ultra | 60,0 | 59,5 | 4,7 | 5,0 |
| Egito | Noite | Alta | 60,0 | 59,5 | 3,6 | 4,6 |
| Egito | Noite | Ultra | 60,0 | 59,4 | 5,3 | 4,9 |
| Oriente | Dia | Alta | 60,0 | 59,5 | 3,9 | 4,9 |
| Oriente | Dia | Ultra | 60,0 | 59,5 | 5,2 | 5,0 |
| Oriente | Noite | Alta | 60,0 | 58,7 | 4,2 | 4,6 |
| Oriente | Noite | Ultra | 60,0 | 59,5 | 5,3 | 5,0 |
| Brasil | Dia | Alta | 60,0 | 59,5 | 4,1 | 4,7 |
| Brasil | Dia | Ultra | 60,0 | 59,5 | 5,2 | 5,1 |
| Brasil | Noite | Alta | 60,0 | 59,5 | 4,3 | 4,7 |
| Brasil | Noite | Ultra | 60,0 | 59,5 | 5,3 | 5,1 |
| Inverno | Dia | Alta | 60,0 | 59,5 | 3,9 | 4,7 |
| Inverno | Dia | Ultra | 60,0 | 59,5 | 4,6 | 4,7 |
| Inverno | Noite | Alta | 60,0 | 59,5 | 3,3 | 5,1 |
| Inverno | Noite | Ultra | 53,8 | 4,9 | 5,0 | 5,2 |
| Guanabara | Dia | Alta | 60,0 | 59,5 | 3,7 | 4,6 |
| Guanabara | Dia | Ultra | 60,0 | 59,5 | 4,9 | 4,8 |
| Guanabara | Noite | Alta | 60,0 | 59,5 | 3,3 | 5,0 |
| Guanabara | Noite | Ultra | 60,0 | 59,5 | 4,3 | 5,1 |
| Chamonix | Dia | Alta | 60,0 | 59,5 | 4,4 | 4,5 |
| Chamonix | Dia | Ultra | 60,0 | 59,5 | 4,3 | 4,9 |
| Chamonix | Noite | Alta | 60,0 | 59,5 | 3,9 | 4,6 |
| Chamonix | Noite | Ultra | 60,0 | 59,5 | 4,6 | 4,7 |

## Onde está o custo

| Grupo de passes | Média de GPU por quadro, entre as 56 condições |
|---|---:|
| Cena principal | 2,4 ms |
| Pós-processamento | 2,0 ms |
| Nuvens | 0,4 ms |
| Sombras | 0,03 ms |

A soma de cada passe foi dividida pelo total de quadros amostrados, incluindo aqueles em que o passe não executou. Isso evita superestimar as sombras em cache.

- Maior GPU média: **5,2 ms**, Egito, dia, Clássico, Ultra.
- Maior CPU média: **5,5 ms**, Brasil, noite, Clássico, Ultra.
- Maior intervalo durante o pouso/montagem: **366,7 ms**, Brasil, dia, Relevo, Alta; fantasma 11,9 ms e chamada de jogada 13,3 ms nesse caso. Esse pico está fora dos 15 s do giro estável.

## Três pontos prioritários e O6 a O10

1. **Pausas isoladas entre quadros.** Cinco das 56 condições tiveram intervalos de 1,23–1,33 s durante o giro (Ultra: Egito/dia, Oriente/dia, Brasil/noite, Chamonix/dia e Inverno/noite no Relevo). O pior pouso foi 366,7 ms. Os números da tabela incluem essas pausas. Nas [repetições com rastreamento](diagnostico-engasgos/ambiente.json), Egito e Inverno voltaram a 60 FPS, mas Oriente e Chamonix repetiram o engasgo. No Oriente, o intervalo longo não veio acompanhado de trabalho longo de JS registrado: o diagnóstico permaneceu aberto. Não atribuir esse tempo à geometria ou ao shader sem separar as esperas do navegador/driver.
2. **Cena principal na GPU.** Média de 2,4 ms, a parcela que contém chão, plantações, casas e seres vivos. O6 e O7 atuam aqui. Priorizar um protótipo de vegetação distante e medir o corte por região em câmera próxima, preservando pessoas, barcos e bichos. A tabela de 61 peças não determina quanto será ganho num mapa de 300 ou 1.000 peças, nem separa custo de vértice e de pixel.
3. **Conjunto do pós-processamento.** Média de 2,0 ms: buffers de tela, GTAO, TRAA, foco, bloom, nitidez e saída. Há custo por pixel mesmo quando a geometria é pequena. A Alta/Ultra atuais não usam SSGI/SSR; reduzir esses efeitos não beneficiaria estes perfis. O relatório de Maquete separa a base do foco para orientar esse trecho.

| Etapa | Decisão sustentada por esta rodada |
|---|---|
| O6 | Candidato para reduzir a cena principal; validar visualmente o campo distante antes de adotar. |
| O7 | Medir em mapa grande e zoom próximo, depois do O6; esta câmera do #bench não testa o pior caso de descarte por região. |
| O8 | Baixa/Média e placa integrada exigem outra matriz; não inferir ganho nesses níveis a partir da RTX 3060 na Alta/Ultra. |
| O9 | Priorizar o diagnóstico dos picos de interação; medir save/replay separadamente antes de atribuir a eles o pico de pouso. |
| O10 | Sombras custaram 0,03 ms/quadro em média, já com cache. A resolução das cascatas pode interessar à VRAM, mas não aparece como o primeiro alvo de tempo de GPU nesta carga. |

## Dados históricos

Os [dados brutos](gpu-isolada-2026-12-03/ambiente.json) conservam as 56 condições, os intervalos individuais e os tempos de GPU por passe. As quatro [repetições de diagnóstico](diagnostico-engasgos/ambiente.json) ficam separadas da matriz original. O coletor e o gerador de tabela atuais foram atualizados para os nove temas de `5fc14ab`; não devem ser executados sobre esta pasta histórica. Reproduzir esta matriz exige a base `ddf3a61`, a telemetria descrita no relatório atual e a lista antiga de sete temas (incluindo Guanabara).
