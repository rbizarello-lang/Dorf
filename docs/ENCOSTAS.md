# Encostas

Relevo de toda peça, em todos os modos e temas, só aparência: nada disso entra na regra, na pontuação, no replay nem no `SAVE_VERSION`. Este arquivo é o mapa curto; o histórico e as imagens estão em `docs/propostas/e5/` (E5), `docs/propostas/e8/` (cena incremental) e `docs/propostas/d46/` (custo).

## O que são
Cada peça ganha uma superfície de chão (`HillProfile`: ombros por borda, divisa com a vizinha, patamar de 0 a 3) calculada só pela peça e pelas vizinhas já assentadas. O encaixe igual sobe a divisa dos dois lados, então a emenda casa em qualquer ordem. A vila ganha patamares com muro de arrimo; estrada, parcela e praça seguem o chão (`Buf.drape`); casas assentam no trecho mais plano do lote.

## Relevo suave (D59, o padrão)
O modelo acima (ombros e divisa por encaixe igual) fazia de cada peça uma almofada: o chão descia ao nível 0 em toda borda sem encaixe igual e em todo canto, havia bancadas de 0,075 em toda peça, e nos temas com `relief.levels` (Brasil, Egito, Inverno, Oriental) os platôs da semente subiam a peça inteira com paredão de rocha. `softHill` (`src/core/hills.ts`) troca isso por um campo só por cima do tabuleiro:
- cada borda de cada peça tem uma altura própria (`softEdge`): metade a média da peça, metade o terreno da borda (`SOFT_MASS`: prado e cultivo 0,05, iguais, então formam planície; mata 0,24; vila 0,12; rio 0), mais `SOFT_LEVEL` (0,3) por nível de platô da semente e `SOFT_LOGIC` (0,07) por nível lógico no Relevo e na Terra;
- o meio da borda é a média dos dois lados (rio e trilho: 0) e cada canto é a média das peças que se tocam nele (até 3), então a emenda casa ponto a ponto e o canto é o mesmo para as três;
- dentro da peça o chão vai do meio ao perfil da borda por r² (r = distância hexagonal ao centro): a inclinação também casa no meio da emenda. A mata ganha um morro no miolo (`SOFT_BUMP`, maior com os encaixes de mata) que some antes da borda. Sem bancadas (`hillRiser` = 0); os patamares de vila continuam onde a encosta da vila passa do limite deles;
- platôs da semente com **escarpa só no rio**: a peça continua levantada pelo nível (a água, o leito e a via ficam na altura do platô), mas o perfil sai em cota local (o campo menos o levantamento da peça) e pode ser negativo. Entre dois platôs a terra atravessa a divisa em encosta; só o rio, preso ao platô, mostra o degrau com a cachoeira (e a via desce em rampa, como antes). Perto da água e da via, a terra abaixo do platô não desce mais rápido que o teto de sempre (o espelho dele).
- **ondulado da semente (D60)** nos temas sem platô (Holanda, Guanabara, Chamonix): sem ele o campo desses temas era só planície e o morro da mata (o Roger achou a Holanda chata depois da D59). `swellAt(seed, q, r)` (`core/relief.ts`, ruído de onda 6 em duas oitavas, função só da semente e da casa, como o nível) dá 0 em ~45% das casas (a planície) e sobe em curva até 1 no alto das colinas largas, de 3 a 4 casas; a altura entra na borda da peça como mais um termo de `softEdge` (`Theme.relief.swell`, padrão `SWELL_DEFAULT` = 0,45 nos temas sem `levels` e 0 nos com platô) e cada borda de rio ou via da peça tira 1/12 dele (o vale segue a água). Não levanta a peça: a água fica no 0 e a terra sobe em volta dela, sem cachoeira nova. `?levels=0` o desliga junto com os platôs.
- **relevo por tema e cordilheira do entorno (D61)**: a medida mostrou que o campo de alturas era quase o mesmo em todos os temas (`docs/propostas/d61/ESTUDO.md`). As montanhas grandes ficam EM VOLTA do tabuleiro (`Theme.relief.range`): maciços numa grade da semente, com o tamanho preso por duas leis (o pé fora das casas vazias da fronteira, o cume abaixo da linha de vista da inclinação mais baixa do jogo), que recuam quando o tabuleiro cresce; os andares (mata, pasto, rocha, neve) saem da cota do mundo. Dentro do tabuleiro os Alpes ganham os platôs (`levels: 2`) e a serra da peça cresce com o nível da casa (`relief.crest`). Nada disso mexe no campo de `softHill`.
A altura de uma borda depende só da própria peça, então refazer a peça nova e as 6 vizinhas a cada jogada (o protocolo de sempre) chega ao estado da reconstrução. `?relevo=base` (ou `#relevo=base`) volta ao modelo de antes. Teste: `tests/soft-hills.ts` (dentro do `npm run hills`), com oráculo próprio da emenda (em cota de mundo; o único degrau é rio ou trilho entre níveis diferentes), dos cantos, dos meios de borda, da planície e das ordens de jogada; `tests/foundations.ts` roda os dois modelos.

## Onde está o código
- `src/core/hills.ts`: o perfil (`boardHill`, `handHill`, `softHill`, `hillHeight`, `hillSignature`). Puro.
- `src/render/hillSurface.ts`: a cota nos nós da malha; `at(x, z)` lê o mesmo triângulo que a GPU desenha.
- `src/render/villageTerraces.ts`: patamares de vila em geometria.
- `src/render/tileBuilder.ts`: `buildTile` com `opts.hill`/`opts.hand` (levanta o chão, recorta decalques, assenta casas).
- `src/render/world.ts`: `refreshHills`, `hillQueue`/`drainHills` (vizinhas que mudam), `rebakeHill`, `drainLiving`.
- Testes: `tests/hills.ts` (`npm run hills`), `tests/village-terraces.ts`, `tests/foundations.ts` (fundações das casas, D47: `docs/propostas/d47/`), `tests/hills-cost.ts` (`npm run hills:custo`, com soma de verificação da geometria), `npm run scene` (cena incremental × reconstrução).
- Ganchos: `?encostas=0` desliga; `?relevo=base` volta às Encostas de antes da D59; `window.__hills()` devolve `{ rebakes, ms, total }`.

## Custo e a etapa D46 (Encostas mais leves)
Desde o PR #117 a montagem de 300 peças no Clássico tinha dobrado e cada jogada refazia a peça e até 6 vizinhas de uma vez. A D46 não mudou a geometria (a soma de verificação do `hills:custo` e do `cpu` é a mesma antes e depois). Onde estava o custo, pelo perfil de CPU do `buildTile`: empilhar triângulos em `number[]` com `push(...)`, a distância à margem do rio pedida 3 a 4 vezes no mesmo ponto, seno e cosseno de `corner`/`edgeMid` dentro de laços por vértice, `atan2` em cada leitura de `HillSurface.at` (7 por triângulo de decalque) e alocação de arrays pequenos por vértice. Medidas (stress `300:high`, WebGL2 por software, Holanda, semente 42, mesma máquina; o SwiftShader varia ~15% entre rodadas):

| | `main` (b482d24) | D46 |
|---|---|---|
| Montagem, Clássico (mediana de 3) | 2128 ms | 1399 ms (−34%) |
| Montagem, Clássico com `?encostas=0` | 1081 ms | 819 ms |
| Montagem, Terra | 3032 ms | 2008 ms (−34%) |
| Triângulos, Clássico (com / sem Encostas) | 1255 mil / 1134 mil (+10,7%) | iguais |
| Pior refazer de vizinhas numa jogada (`__hills().ms`, ao vivo) | 26 a 56 ms | 14 a 18 ms |
| `npm run cpu` (Relevo / Clássico, ms por peça) | 7,8 / 2,6 | 4,5 / 1,9 |
| `npm run hills:custo` (com Encostas, ms por peça) | 6,4 | 3,2 a 4 |

Sobra: os triângulos (+10,7%) vêm da malha de 6 divisões e dos decalques que seguem a encosta; baixar isso muda a geometria. O próximo passo é a malha de 5 divisões só onde a emenda continua coerente, e uma tira única de decalque de estrada.
