# Rodada 3 do visual: a parte do Claude

O Astra avaliou a `main` `41e21f6` e propôs dez aprimoramentos. O Roger aprovou os dez em 02/12 e dividiu o trabalho. O Claude ficou com seis itens, feitos nesta ordem: 9, 1, 2, 10, 8 e 6. Os itens 3, 4, 5 e 7 são do Astra (`astra/visual-3`), que escreve o próprio relatório nesta pasta. O estado de tudo está no [plano visual](../visual-2/PLANO.md). Nenhum item mexe em regra, pontuação ou save.

As capturas foram feitas por software (SwiftShader, WebGL2, Alta, `timescale=0.001`), com a `main` e a branch servidas lado a lado.

## Cada item

**9. Enquadramento no celular.** O `frameBoard` buscava a posição que deixasse menos pontos da ilha cobertos. Numa tela estreita ele empurrava a ilha para o alto da tela, onde a perspectiva a encolhe e parece que ela cabe. Em retrato agora acontecem três coisas:
- A ilha fica no meio da faixa livre entre os cartões de cima e os de baixo (`center`).
- A câmera pode se afastar até 64 (`NARROW_MAX_DIST`). Daí o zoom só aproxima, sem pulo.
- A ilha comprida gira até 60° a partir do giro inicial, para o lado maior ficar na vertical (`turnLongAxis`). Até 60°, o sol da luz de diorama continua vindo de lado.

![Celular, 390×844](01-celular.jpg)

**1. Identidade arquitetônica nas eras.** Na Era III, todo tema ganhava o mesmo enxaimel azul, inclusive o Egito. Agora cada casa escolhe o seu acabamento com `HouseKind.trimStyle` (`lib.ts`, `trimParts`):
- Egito: faixa pintada sob a laje, filete ocre e verga na porta.
- Inverno: tabuado, com cunhais, faixa de andar e mata-juntas.
- Oriente: treliça `koshi` no térreo.

O sobrado da Era III segue o estilo (`RISE` em `progress.ts`). A Holanda, o Brasil e Chamonix ficam com o enxaimel. Para conferir, use `?gallery=casas&era=0..3`.

![Eras do Egito, do Inverno e do Oriente](02-eras.jpg)
![Oriente na Era III](02-eras-oriente-vila.jpg)

**2. Vilas em conjuntos.** As casas extras de um setor agora ficam em fileira ao longo da rua, de frente para ela, recuadas na mesma medida (`rowSlots`, `ROW_FRONT`). Só a casa principal gira um pouco. Os becos ficaram mais estreitos e da cor da rua, e onde duas ou mais ruas se encontram sem praça há um largo. O efeito é moderado: a vila lê mais como quarteirão. `?quadra=base` volta ao de antes.

![Brasil e Egito, antes e depois](03-vilas.jpg)

**10. O que a jogada transformou.** Cada borda que encaixou acende por cerca de 1,3 s, numa fita que segue o chão real: da cor da água no rio e de `theme.sparkle` nos outros terrenos, com brilhos ao longo da borda. Com a Paisagem viva, a vizinha que cresce por causa da jogada solta brilho e poeira quando é refeita. Os dois efeitos estão em `placeFx`, então o vídeo também os mostra. `?realce=0` desliga.

![As emendas acendendo depois da jogada](04-encaixe.jpg)

**8. Cenas cotidianas.** Os moradores da vila agora são de três tipos: com saco, com cesto na cabeça ou de mãos livres. Quando dois ficam perto, na praça ou na rua, param 3 a 6 s para conversar, virados um para o outro e balançando a cabeça. `__stats.life.chats` conta as conversas, e `__morador(-1)` leva a câmera até a primeira. Na captura por software as casas cobriam a dupla, então este item não tem prancha.

**6. Proporções.** Os bichos tinham escala própria e alguns passavam da altura de uma casa. A garça media 0,21, o veado 0,14 e a ema 0,12. Agora há um teto depois da escala (`BEAST_CAP` = 0,105, e mais baixo para aves pernaltas e bichos pequenos, `BEAST_CAPS`). Com ele, a garça fica com 0,078, o veado com 0,095, a ema com 0,092 e o lobo-guará com 0,085. A prancha mostra a galeria `fauna:` antes e depois.

![Bichos do Oriente e do Brasil](05-proporcoes.jpg)

## Custo

`RUNS=300:high node scripts/stress.mjs` com `&theme=<tema>&webgl`, `main` × branch:

| Tema | Draw calls | Triângulos | Instâncias |
| --- | --- | --- | --- |
| Holanda | 115 → 115 | 1218 → 1249 mil (+2,5%) | 29350 → 29074 |
| Egito | 119 → 118 | 1286 → 1293 mil (+0,5%) | 43842 → 43720 |
| Oriente | 124 → 121 | 1058 → 1081 mil (+2,2%) | 31353 → 31428 |
| Inverno | 117 → 120 | 1043 → 1112 mil (+6,6%) | 30323 → 30619 |
| Brasil | 127 → 127 | 1460 → 1498 mil (+2,6%) | 39584 → 39661 |

Todos os temas ficam dentro dos +10%. O Inverno sobe mais porque as mata-juntas do tabuado são planos finos em cada face das casas da Era III. A CPU por quadro medida por software não serve de comparação, porque inclui a espera pelo SwiftShader.

As fitas do realce são até 6 malhas que só existem por 1,3 s depois de cada jogada. As duas poses novas dos moradores somam até dois lotes, onde aparecem.

## O que falta

- Conferir numa GPU de verdade: o brilho das emendas no WebGPU e o giro da câmera num celular.
- Fazer a prancha das conversas, com uma vila mais aberta.
