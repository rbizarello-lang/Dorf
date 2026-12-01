# Lavoura: propostas para tirar a base hexagonal

Pedido do Roger (01/12/2026): as plantações estão abaixo do resto do visual, e a base hexagonal não fica bonita. Quer algo mais integrado e propostas antes de implementar.

## O que incomoda hoje (`01-hoje.jpg`)

O setor de plantação é pintado inteiro com a cor de terra do tema (`theme.ground[T.Field]`), e em cima dele caem de 3 a 5 parcelas pequenas soltas (raio de 0,15 a 0,22) por setor. Sobra muita terra nua entre as parcelas, e é ela que desenha a fatia do hexágono: de perto e de longe a lavoura lê como "hexágono marrom com ilhas de planta". No Inverno a mesma coisa vira cacos de gelo hexagonais.

## Três protótipos (`?lavoura=colcha|campo|viva`, também no `#hash`)

Os três trocam as parcelas soltas por **células que cobrem a lavoura inteira** (Voronoi recortado no hexágono, `lavouraCells` em `tileBuilder.ts`). O limite com os outros terrenos sai de sementes que bloqueiam (setores vizinhos, o meio da peça, rio e estrada), não da fatia, e o contorno é arredondado (Chaikin). Toda borda de plantação mantém uma célula encostada no meio dela, então o encaixe continua legível. Terraços, curvas de nível, arrozal alagado, canais do Egito e o lago congelado seguem funcionando, porque a célula entra no mesmo código das parcelas.

| | Ideia | Pranchas | Custo, 300 peças na Alta (Holanda / Brasil) |
|---|---|---|---|
| A · Colcha | 3 ou 4 células por setor, cada uma com a sua cultura, separadas por um carreiro de capim. O chão da lavoura vira capim. | `02-colcha.jpg` | triângulos +9% / +12%, instâncias +15% / +12%, draw calls iguais |
| B · Campo grande | Uma lavoura só por peça: uma cultura, fileiras numa direção, células coladas, chão da cor da cultura. | `03-campo.jpg` | triângulos +20% / +24%, instâncias +38% / +30%, draw calls iguais |
| C · Roça viva | A colcha mais sebes de moitas no contorno, uma árvore de divisa em alguns cantos e um lavrador de enxada no carreiro. | `04-viva.jpg` | triângulos +12% / +15%, instâncias +26% / +31%, draw calls iguais |

Comparações: `05-de-perto.jpg` e `06-de-longe.jpg` (Holanda), `07-egito-longe.jpg`. Base de medida: 1.217 mil triângulos e 79,7 mil instâncias (Holanda), 1.416 mil e 39,5 mil (Brasil), `RUNS=300:high EXTRA='&theme=<tema>&webgl' node scripts/stress.mjs`.

## Leitura

- **A** resolve o problema em todos os temas e é a que mais combina com o nome do jogo. Fica dentro do orçamento se a densidade das plantas nas células grandes cair um pouco.
- **B** é a mais parecida com o gênero (campo dourado contínuo) e lê muito bem de longe, mas perde a variedade (a Holanda vira trigo, sem as faixas de tulipa) e é a mais cara: pede cortar plantas para caber nos ~10%.
- **C** acrescenta vida, mas as sebes de moitas são genéricas: no Egito e no Inverno precisam de borda própria por tema (mureta de adobe, cerca de madeira), e isso seria um campo novo de `Theme`.

Recomendação: **A, com o lavrador de C** (gente no carreiro, a diretriz dos detalhes vivos), densidade ajustada para ficar em ~10%. As sebes por tema podem vir depois.

Sem a chave o jogo não muda (`npm run check` passa). Falta, na implementação: capturas em GPU real, `npm run compare`, a hora dourada e a noite, e conferir a linha escura fina na borda das parcelas que o PR #151 deixou anotada (a borda das células usa o mesmo bisel).
