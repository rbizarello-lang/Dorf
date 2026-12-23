# Clima e ar no jogo

23 de dezembro de 2026. Execução da `AVALIACAO.md`. Decisão do Roger (23/12, no cartão): **"Tudo, com um clima por tema"**: a chuva, a neve e a fumaça do protótipo, mais areia no Egito e na Capadócia, nevasca no Inverno e neblina na Nova Inglaterra.

## O que entrou

| Clima | Onde | O que faz |
|---|---|---|
| Chuva | todos os temas | véu que cobre a largura da ilha, sombra da nuvem, telhado e chão molhados, poças só em terra e calçamento, anéis das gotas, arco-íris na saída |
| Neve | todos, menos o Inverno | véu macio, neve que assenta em chão, copas e telhados e derrete |
| Nevasca | Inverno Nórdico, no lugar da neve | faixa mais larga e rápida, neve quase na horizontal, ar branco junto ao chão |
| Areia | Egito e Capadócia | nuvem baixa cor da areia do lugar, chão e telhados empoeirados |
| Neblina | Nova Inglaterra | banco rasteiro: telhados e copas ficam de fora |
| Fumaça | todos | uma coluna de volutas por chaminé acesa, clara do lado do sol; mais chaminés no frio e à noite |

- **No botão de clima**, o clima do lugar vem primeiro (`Theme.ownWeather`, `src/ui/weather.ts`). A travessia leva de 35 a 70 segundos, conforme o tamanho da ilha; depois o chão seca ou derrete.
- **O som segue a frente**: chega com ela, fica mais forte quando passa sobre o ponto para onde a câmera olha e vai embora.
- **O vídeo gravado leva o clima** (`Take`, evento `weather`), inclusive quando a gravação começa no meio da chuva. Antes ele se perdia.
- **`?ar=base`** volta ao clima e à fumaça de antes. Nada disso vai no save nem muda regra ou pontuação.

## O que ficou de fora

- **Fitas de vento e fachos de sol**, testados e descartados na avaliação: o código saiu. A rajada que arrepia o mar ficou, na dianteira da frente.
- **Clima que vem sozinho**: só o botão chama. É decisão do Roger, porque muda o que se vê sem pedir.

## Como funciona

A frente inteira sai de um número, a posição da beira dela ao longo do vento (`FRONT.lead`, em `front.ts`). A tabela `FRONTS` diz, para cada tempo, velocidade, largura, quanto molha, quanto cobre, a sombra, o véu e a névoa. Com tempo seco, as leituras de textura, os anéis e a névoa ficam atrás de um teste sobre `FRONT.on`; sobram poucas contas por pixel, multiplicadas por zero.

| Nível | O que mostra |
|---|---|
| Baixa | três fileiras de véus, chão molhado ou coberto |
| Média | cinco fileiras, respingos pela metade |
| Alta para cima | também poças e anéis das gotas |

## Custo contado

Por software (WebGL2, Holanda, semente 7, 61 peças, Alta, Zen, mapa inteiro). O tempo na RTX 3060 não foi medido (`ROTEIRO-RTX.md`).

| Cena | Draw calls | Triângulos | Programas |
|---|---|---|---|
| Seco, `?ar=base` | 156 | 326 mil | 59 |
| Seco, novo | 156 | 330 mil | 60 |
| Chuva, `?ar=base` | 160 | 334 mil | 59 |
| Chuva, nova | 163 | 339 mil | 62 |

![Os cinco climas](pranchas/climas.jpg)
