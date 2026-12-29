# Obras no tempo (29/12/2026)

Pedido do Roger: a peça que chega dispara a construção do que traz, em alguns segundos, "não mais que 20 ou 30"; as plantações são feitas por
trabalhadores; e o estudo cobre tudo no tabuleiro que supõe tempo. O estudo, com o inventário e as levas, está no documento do projeto:
https://claude.ai/artifact/XL4bdb4Q2bCyX7SpfkEYM4

## O protótipo (`?obra=1`, desligado por padrão)

- A peça é gravada no mapa no pouso, já na forma final, e a obra (`src/render/works.ts`) só reescreve as matrizes das instâncias. Manter a peça
  viva por 20 s custaria um draw call por kit.
- A altura construída viaja no `w` da terceira coluna da matriz da instância (`im2.w`, `kitMesh.ts`; 0 = pronta). O vértice acima dela desce até
  ela: a parede sobe sem esticar a janela, a sombra acompanha, e vale para qualquer kit. A face que fecha o corte recebe a cor do assoalho
  (`materials.ts`).
- Regra, pontos e save fecham na jogada. Carregar, desfazer e "menos movimento" mostram a peça pronta.
- Com mais de três obras abertas, todas aceleram.
- `tests/obras.ts`: prazo de 30 s, obras abertas e volta exata à forma final, nos nove temas.

## O que falta antes de publicar

Som, obra curta no filme da partida (uma peça a cada 0,1 a 0,6 s), Relevo e Terra contínua, virada de era no meio da obra, `npm run scene`,
medida na RTX 3060 e o teto do pacote (o protótipo soma 11 KB, 4 comprimidos).
