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

## Decisão e implementação (01/12/2026)

O Roger escolheu **B · Campo grande**. Virou o padrão em todos os temas; `?lavoura=base` (ou `#lavoura=base`) volta à lavoura de antes, para capturas antes e depois com o mesmo build. A colcha e a roça viva saíram do código (o protótipo segue no histórico do PR #155, commit `bd75e72`).

O que mudou em relação ao protótipo:

- **Custo:** as plantas das células ficam 1,3× mais espaçadas (fileira e passo) e 1,12× maiores (`CAMPO_SPREAD`, `CAMPO_GROW` em `tileBuilder.ts`). Com 300 peças na Alta (`RUNS=300:high`, WebGL2): Holanda 1.182 mil triângulos e 71,2 mil instâncias contra 1.217 mil e 79,7 mil da base (−3% e −11%); Brasil 1.424 mil e 36,5 mil contra 1.416 mil e 39,5 mil (+0,6% e −8%). Draw calls iguais (117 e 123). O smoke na Alta (61 peças) fica dentro do `BUDGET` sem subir teto.
- **Água:** a célula do campo não entra mais no lago. Além das sementes ao longo do rio e da estrada, uma grade de sementes que bloqueiam cobre o leito e a margem (só nos setores de plantação e vizinhos), e a planta não nasce a menos de 0,02 do rio ou da estrada. O `tests/terrain.ts` pegou plantas na água no Relevo ondulado; agora dá 0.
- **CPU de montar a peça** (`npm run cpu -- 120`): Relevo 3,7 ms por peça contra 3,25 da base (+12%); a maior parte é o relevo avaliado nos vértices a mais do contorno arredondado.

Conferido: `npm run check` (26 testes), capturas dos 7 temas de dia, na hora dourada, à noite e de longe (pranchas `08` a `14`), e `npm run compare` contra a `main` em WebGL2 na Alta. O compare acusa a mudança, como esperado: as lavouras e, nas peças mistas, a posição das casas e árvores, porque o gerador da peça gasta outra quantidade de sorteios nas parcelas (a aparência continua sendo função só de bordas, semente, tema e opções).

Ainda falta: capturas em GPU real e o WebGPU (o caso `vida-dos-buffers` do smoke cai neste contêiner também na `main`). As tulipas da Holanda (faixas de cor que atravessam as emendas e a leitura de longe) são da frente "Fazer os campos de tulipas da Holanda", que vai acrescentar um gancho no laço das fileiras em cima desta branch.
