# Montanhas e lago congelado, segunda rodada: plano consolidado

Pedido do Roger (22/12/2026): "Melhorou, mas ainda podemos avançar", com um agente Sonnet 5.6 que avalia e propõe, outro que critica e o Opus que consolida. A proposta tinha dez itens e dois protótipos (serra erodida no Blender, gelo com profundidade numa página three); a crítica conferiu cada item no código e provou os principais num build à parte.

## O que a crítica mudou

- **A serra erodida do Blender ficou de fora.** Bonita isolada, no jogo ela sai com metade da rocha de hoje acima do sopé (0,219 contra 0,441 no molde) e lê como um punhado de agulhas; no Brasil, como cupinzeiro. O que se aproveita é a leitura: um cume principal, crista desenhada, calha escura e neve com a borda no pixel.
- **O gelo quase preto também.** Escuro assim ele passa por água, e água é borda estrita: quem joga precisa separar os dois num relance.
- **O gelo é desbotado por um véu de neve** de uns 30% que o material punha em cima dele, não por falta de profundidade. Tirar o véu é o maior ganho da lista.
- **A linha azul entre as peças do lago** é uma tira do chão da lavoura que sobra na borda da célula de gelo.
- O material do chão já liga 15 das 16 texturas garantidas (Ultra na Terra contínua): nada de textura nova. As fraturas vão no alfa livre da `brushTex`.

## Lago congelado (`materials.ts`, `tileBuilder.ts`, `noise.ts`)

1. Tirar o véu de neve do gelo.
2. Levar o gelo até a borda da peça, sem mexer no contorno que os sorteios leem.
3. Entre os lóbulos do lago, neve lisa no lugar do "veio de madeira".
4. Moita e capim fora do gelo.
5. Azul-turquesa na margem e gelo mais fundo no meio, sempre um degrau mais claro que o rio.
6. Fraturas longas e raras, com uma segunda leitura deslocada pelo olhar (a fratura afunda no gelo).
7. Neve soprada de borda nítida, com sombra azul do lado oposto ao sol.

## Montanhas (`relief.ts`, `tileBuilder.ts`, `materials.ts`)

8. Clareira: a mata do pé fica baixa e rareia, sem mudar os sorteios da peça.
9. Pedras do pé menores e enterradas.
10. Três famílias de forma, campo do tema: **alpina** (Alpes, Inverno), **mesa** (Brasil, Provença) e **velha** (Nova Inglaterra, Oriente). Mais larga que alta, com a rocha visível acima do sopé nunca menor que a de hoje. *(Na execução viraram cinco: a Provença ficou com o penhasco inclinado, `cuesta`, e o Oriente com os pilares, `pilares`; a chapada não servia ao calcário e a serra velha não lia como as montanhas do Oriente.)*
11. Neve e mata decididas por pixel, calha escura e crista clara; a montanha do túnel dos Alpes, que lê a cor da malha, continua certa.

## Fora desta rodada

Bolhas, cintilação, erosão assada, ravinas nos morros (não se veem na distância de jogo), lateral de gelo na falésia, poça de luz no gelo e fumaça das cabanas (depois de julgar a noite sem o véu).

## Como conferir

Capturas no jogo, de perto, no zoom de jogo e no mapa, nos seis temas com serra, de dia e de noite; `tests/tile-relief.ts` com a rocha visível acima do sopé; cena; WebGPU no smoke; triângulos e chamadas de Alpes e Inverno com 300 peças (o orçamento do smoke é todo da Holanda, que não tem serra). `?lago=base` e `?macico=base` voltam ao desenho anterior.
