# Holanda de perto: de volta abaixo de +10%

Depois do item 7 da rodada 3 (#169, Astra) e da gente nas tulipas (#165), a Holanda vista de perto ficou 11,3% acima do custo de antes da rodada 3, acima da regra dos ~10%.

## O que pesava

Quase todo o acréscimo eram os enfeites parados dos detalhes vivos (`PropLayer`): 1.443 enfeites, 156 mil triângulos no mapa de 300 peças. Eles vão numa malha por bloco de casas, e o corte do quadro é por malha. Com a câmera baixa, de perto, o fundo da tela fica longe: um bloco de 12×12 casas que entrava no quadro por um canto, lá no fundo, mandava à GPU os triângulos de todos os enfeites dele, que ali têm poucos pixels.

## O que mudou

- **Corte por distância, bloco a bloco** (`World.cullProps`): cada bloco de enfeites some quando o ponto dele mais perto da câmera passa do mesmo alcance em que a malha toda já sumia no zoom aberto (o da troca das árvores pela versão leve, `PROP_FAR` = 1, com folga de 0,6 para não piscar). Não é uma regra nova de distância: é a mesma, aplicada ao fundo da tela.
- **Blocos de 6×6 casas** (`PROP_REGION`, antes 12): com blocos grandes o corte quase não acertava nada (só ele: +10,5%; só os blocos menores: +10,9%).

Nenhum enfeite, lavrador, espantalho ou cesto foi tirado nem simplificado. Os de perto ficam iguais, e os outros temas com detalhes vivos ganham o mesmo alívio.

## Números

Holanda, `stress=300`, semente 42, Paisagem viva, Alta, WebGL2 por software (`custo.mjs`), quadros sem passe de sombra. "Antes da rodada 3" é a `main` em `31b1920` (antes do #169).

| Vista | Antes da rodada 3 | `main` hoje | Com este PR | Contra antes da rodada 3 |
|---|---:|---:|---:|---:|
| Zoom 9, triângulos | 1.979.786 | 2.202.967 (+11,3%) | 2.127.808 | **+7,5%** |
| Zoom 14, triângulos | 1.970.034 | 2.194.279 (+11,4%) | 2.090.094 | **+6,1%** |
| Panorama, triângulos | 1.271.347 | 1.280.196 | 1.280.192 | +0,7% |
| Zoom 9, draw calls | 125 | 132 | 133 a 134 | |
| Zoom 14, draw calls | 118 | 124 | 124 a 126 | |

O smoke de orçamento (61 peças, Alta) fica igual: 150 draw calls, 340 mil triângulos, 53 programas de shader.

A diferença por pixel entre a `main` e este PR no zoom 9 (1,3% acima de 12, média 3,1) é a mesma do panorama, onde a cena desenhada é idêntica (1,1%, média 3,1): é o ruído da renderização por software, não um enfeite que sumiu.

![Antes e depois](antes-depois.jpg)
