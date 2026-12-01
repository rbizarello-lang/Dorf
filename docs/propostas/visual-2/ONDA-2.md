# Onda 2 do visual: cada terreno lê como massa

Itens 2.1 e 2.3 do `PLANO.md`. O 2.2 (lavoura em retalhos) espera o PR #140 do Astra. A Holanda não mudou (está com o Astra).

## 2.1 A regra do Brasil nos dados dos temas

`tests/legibility.ts` cobra agora, para cada tema: chão da vila com L\* de 72 ou mais e 8 acima do prado, e "unidade do matiz" dos telhados de 0,75 ou mais. A unidade é o comprimento do vetor médio dos matizes (ângulo em a\*b\*), pesado pelo peso das casas; telhado quase neutro (croma abaixo de 10) pesa menos, porque cinza e neve não têm matiz que o olho leia. Os temas fora da regra ficam numa lista (`VILLA_PENDING`) com o motivo, e o teste falha se um deles passar a cumprir a regra sem sair da lista.

| Tema | Vila L\* antes → depois | Prado L\* | Unidade antes → depois | O que mudou |
| --- | --- | --- | --- | --- |
| Oriente | 56 → 79 | 68 | 0,35 → 0,89 | vila em terra batida clara (`#cdc2a8`); telhas cinza-azuladas com um pouco de croma; o cinabre só na casa de pátio e na casa de chá; saíram os cinzas esverdeados |
| Guanabara | 65 → 80 | 71 | 0,93 | vila em saibro claro puxado para o rosado (`#e2c0a0`); o creme puro somia as fachadas pastel |
| Inverno | 91 (neve) | 96 | 0,31 → 0,81 | telhados de uma família quente contra a neve: madeira alcatroada, chapa vermelha e turfa seca; saíram o azul-ardósia e o verde |
| Chamonix | 71 → 73 | 63 | 0,86 | só o chão da vila, um pouco mais claro |
| Brasil | 76 → 81 | 72 | 0,83 | o chão da vila sobe 5 de L\* (estava só 4 acima do cerrado) |
| Egito | 67 → 79 | 77 → 71 | 0,80 | a areia do prado escurece um pouco e a vila vira pó de calcário claro e frio; as paredes caiadas, assinatura do tema, ficam (ΔE ≥ 12 contra o chão novo) |

`?chao=base` devolve o chão de antes em todos os temas mexidos (`Theme.groundBefore`); os telhados ficam os novos.

Pendentes, com o motivo no teste:
- **Holanda:** chão e telhados, com o Astra (PR #140).
- **Inverno, chão:** a neve cobre 55 a 85% do chão (`snowOn` em `materials.ts`); quem dá o valor ali é a neve, não a cor da vila. A vila do Inverno se lê pelas paredes falu e agora pelos telhados.

## 2.3 Mata como mancha escura

Em `tileBuilder.ts`: o chão do setor de mata escurece um terço em luz linear (`FOREST_DARK` = 0,66, o mesmo fator no campo de terreno da Terra contínua), as copas do miolo crescem 15% (`FOREST_CORE`, a franja fica como estava) e o chão escuro sob cada árvore fica 35% mais largo (`FOREST_FLOOR`). Uma primeira tentativa (0,8, 1,12 e 1,2) quase não aparecia no zoom de jogo. O número de árvores e de instâncias não muda, então draw calls e triângulos ficam iguais. `?mata=base` volta ao desenho de antes.

## Capturas

- `11-onda2-oriental.jpg` (Oriente e Guanabara), `11-onda2-inverno.jpg` (Inverno e Chamonix) e `11-onda2-brasil.jpg` (Brasil e Egito): antes (a `main`) e depois, com a semente 11, 45 peças, Alta, de dia, em três vistas (normal, `?valor` e de perto). Estas pranchas têm a mata da primeira tentativa.
- `13-onda2-egito.jpg`: o Egito com `?chao=base` e o novo, no mesmo build.
- `12-onda2-mata.jpg`: a mata com `?mata=base` e a nova, no mesmo build, em Holanda, Oriente, Brasil (zoom 11 sobre a mata) e Guanabara (vista inteira).

Leitura: no Oriente a vila virou a mancha clara da ilha, com o telhado azul-escuro por cima (em `?valor` ela agora se separa do prado). Na Guanabara o saibro rosado separa o casario do prado e da lavoura. No Inverno os telhados marrons e vermelhos dão unidade à vila sobre a neve. No Brasil e em Chamonix a mudança é pequena, de propósito. Nada de detalhe saiu: o número de casas, árvores e bichos é o mesmo.

Capturas por software (SwiftShader, WebGL2); falta conferir numa GPU de verdade, como no resto da rodada 2.
