# A8. Relatório (18/12/2026)

Plano em `PLANO.md`. Sobre `main` `89c8b90` (com a A6).

## O que mudou

- **De perto:** peitoril sob cada janela (a tampa, 2 triângulos, na cor da moldura ou um tom acima da parede), o vidro que escurece para o alto (a sombra da verga no vão, só cor) e, na porta recuada, o degradê e a faixa escura sob a verga (2 triângulos).
- **De longe** (além de `treeEdge`, na mesma troca das árvores leves): a casa leve de cada era. Saem os fios de menos de um pixel (tábuas, balaústres, corrimão, ripas), o peitoril e a faixa da verga; as três faixas do telhado viram o degradê dos mesmos tons. Ficam a silhueta, os cunhais, as cimalhas, as molduras, a cruzeta e as janelas acesas.
- **Nas duas formas:** saem os pares de triângulos que a vista não alcança (o fundo no chão e as faces inteiras dentro do corpo, como a emenda da base de pedra; a face que passa da parede fica), sempre de dois em dois, para não desalinhar a luz dos vidros. O peitoril vai só na frente e nos fundos.

## Medidas

Node, 123 casas (eras 1 a 3, nove temas), triângulos por casa: antes 275,9; de perto 280,9 (+1,8%); de longe 220,7 (−21,4%).

Smoke de orçamento (WebGL2 por software, A6 → A8):

| | A6 | A8 |
|---|---|---|
| 61 peças, Alta | 319 mil triângulos, 74 MB | 306 mil (−4,4%), 75 MB |
| 300 peças, Alta, mapa inteiro | 1,550 mi | 1,495 mi (−3,6%) |
| 300 peças, Alta, de perto | 3,143 mi | 3,163 mi (+0,6%) |
| 300 peças, Baixa | 988 mil | 961 mil (−2,8%) |

Draw calls e programas não mudam (a troca é por `Pool.retarget`, sem lote novo). Tela 4K de teste de longe (`zoom=24`, semente 11), na primeira versão do corte: Holanda −5,8%, Inverno −8,3% de triângulos.

A 1ª revisão por agente achou que o corte pelo centro do triângulo tirava faces que passam da parede (o topo das cintas salientes); o corte agora exige a face inteira dentro do corpo, e as medidas acima já são as da correção.

## Capturas (3840×2160, Alta, `nativa=1`)

`pranchas/galeria-<tema>.jpg`: a galeria das casas (`?gallery=casas&era=3&lod=0|2`): antes, de perto e de longe. `pranchas/jogo-*.jpg`: recorte 1:1 da partida, A6 × A8: de longe de dia (Holanda e Inverno: sem diferença visível) e de perto à noite (as janelas acendem igual; a porta ganha a sombra da verga).

## Ficou de fora

- O material por face, o calçamento e o musgo do protótipo (proposta à parte, como pede a tarefa).
- Conferir na RTX 3060, com zoom lento, que a troca perto/longe não estala (as tábuas do Inverno e as ripas do Brasil são o que mais muda). Vai depois do merge, no jogo publicado.
