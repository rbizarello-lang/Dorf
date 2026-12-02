# D60: colinas de volta nos temas sem platô

Retorno do Roger em 02/12, depois da D59 publicada: "eu pedi que houvesse mais planícies, mas agora só existem planícies e as variações de terreno parecem ter sido removidas completamente". Em seguida: "talvez seja na Holanda; mudei o tema e o terreno ficou mais ondulado". Branch `claude/project-thread-mibbaz`, a partir da `main` em `21ccbd4` (#160).

## 1. O que achatou o terreno
Foi a própria D59, e só nos temas sem platô da semente (`relief.levels` 0 ou omitido): **Holanda, Guanabara e Chamonix**. Nenhuma frente depois dela (o campo grande da lavoura, a vila, a otimização) mexeu na altura.
- No relevo suave a altura de uma borda é o nível de platô da casa (0,3 por nível) mais a massa do terreno. Prado e cultivo têm a mesma massa (0,05), de propósito, para formar planície; a mata sobe 0,24 e a vila 0,12.
- Nos temas com platô (Brasil, Egito, Inverno, Oriente), os níveis viram colinas de até 0,6. Nos outros três não há nível: sobra a planície e o morrinho da mata. As serras de Chamonix e os domos da Guanabara são kits de decoração por cima do chão, por isso esses dois temas ainda pareciam ter relevo. A Holanda, que tem só o dique, ficou chata.
- Antes da D59 a variação desses temas vinha da almofada de cada peça (cada encaixe subia o ombro da borda, até 0,3), que lia como ondulado, mas com o desenho do hexágono no chão.

Medida (12 partidas de 60 peças por tema, cota em 5 pontos de cada peça):

| Tema | Antes da D59 | D59 | D60 |
|---|---|---|---|
| Holanda, Guanabara, Chamonix: desvio padrão / faixa p10 a p90 | 0,132 / 0,302 | 0,096 / 0,244 | 0,175 / 0,440 |
| Brasil, Inverno, Oriente | 0,234 / 0,600 | 0,213 / 0,568 | igual à D59 |

## 2. O que mudou: ondulado da semente
- `swellAt(seed, q, r)` (`src/core/relief.ts`): ruído de onda 6 em duas oitavas, função só da semente e da casa, como o nível de platô. Dá 0 em ~45% das casas, que são a planície, e sobe em curva suave até 1 no alto de colinas largas de 3 a 4 casas.
- A altura entra no relevo suave como mais um termo da borda da peça (`softEdge`). A emenda e o canto continuam pela média das vizinhas, então nada muda no protocolo (refazer a peça nova e as 6 vizinhas chega ao mesmo estado em qualquer ordem).
- A peça **não** sobe: a água fica no 0 e a terra sobe em volta. Cada borda de rio ou via da peça tira 1/12 do ondulado dela, então o vale segue a água. Sem cachoeira nem degrau novo.
- A altura do alto das colinas é dado do tema: `Theme.relief.swell`. Omitido, vale 0,45 nos temas sem `levels` (`SWELL_DEFAULT` em `world.ts`) e 0 nos temas com platô, que já têm as colinas deles. **Nenhum arquivo de tema mudou** (a `holanda.ts` é do Astra nesta rodada). Para deixar a Holanda mais suave que Chamonix, basta um `swell` menor na `holanda.ts`.
- `?levels=0` desliga o ondulado junto com os platôs. `?relevo=base` continua voltando ao modelo de antes da D59.

## 3. Pranchas (main | D60), Alta, WebGL2, 40 peças
- Holanda, semente 7, de perto ([hol7.jpg](hol7.jpg)) e de longe ([hol-longe.jpg](hol-longe.jpg)): a vila grande fica numa colina e as tulipas na planície.
- Holanda, semente 4 ([hol.jpg](hol.jpg)): nesta semente quase tudo perto do centro é planície; a colina aparece na mata da esquerda.
- Guanabara ([gua.jpg](gua.jpg)) e Chamonix ([chx.jpg](chx.jpg)), semente 4.
- Brasil ([bra.jpg](bra.jpg)): controle, igual (0,3% dos pixels, o ruído normal do SwiftShader; mesmos triângulos).

## 4. Números
| Verificação | Resultado |
|---|---|
| `npm run check` (typecheck, knip, 27 testes com as 600 partidas, build) | verde |
| `tests/soft-hills.ts` | 36 partidas, ~170 mil amostras de emenda nos dois lados, 35 mil cantos, 70 mil nós da malha, 324 peças no ondulado, 108 ordens de jogada; o oráculo soma o ondulado por conta própria |
| `tests/foundations.ts` (com o ondulado) | 8983 casas, o chão nunca passa do piso |
| `npm run scene` (cena incremental × reconstrução) | igual nos 20 casos (Holanda, Oriente, Relevo e Terra, com e sem Paisagem viva, rápidas e desfazer) |
| Custo, Holanda 40 peças | triângulos 208,5 mil → 209,6 mil (+0,5%), mesmos draw calls (a malha do chão do relevo suave já tinha 6 divisões) |

## 5. O que fica para depois
- As encostas mais largas mostram as facetas da malha (o chão é sombreado por triângulo). A normal suave no chão de todos os modos resolveria, mas mexe em `materials.ts`, que está com o Astra nesta rodada.
- Casa vazia entre peças no alto de uma colina mostra as paredes das vizinhas, como já acontece entre platôs nos outros temas. Some quando a casa é preenchida.
- A planície por semente varia: perto do centro, de 26% a 80% das casas, conforme a semente.
