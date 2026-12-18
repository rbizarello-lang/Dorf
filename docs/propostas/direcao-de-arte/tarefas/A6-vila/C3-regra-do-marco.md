# C3. Regra pura do marco da vila (entrega do Claude para a A6)

**Onde está:** `src/core/villageCore.ts`, na branch `claude/project-thread-xwzlu6` (PR em rascunho: https://github.com/rbizarello-lang/Dorf/pull/242). O texto de referência fica em `docs/SISTEMAS.md`, seção "Marco da vila". Este arquivo resume o que você precisa para ligar a regra no render.

## O que a regra decide

- **Vila** é um grupo de peças ligadas por borda de vila com vila. A ligação é por peça, não por setor.
- Uma vila com **4 peças ou mais** (`VILLAGE_CORE.minTiles`) ganha **um** marco.
- **Candidatas:** peças da vila com 3 bordas de vila ou mais (`minVillageEdges`) que o seu `canHost` aceita.
- **Desempate**, em ordem:
  1. mais bordas ligadas;
  2. a mais central (menor soma das distâncias até as peças da vila);
  3. mais bordas de vila;
  4. hash da posição;
  5. chave.
- Sem candidata, a vila fica sem marco.
- **Função do tabuleiro final.** O resultado é o mesmo em qualquer ordem de jogadas, no replay, no desfazer e ao carregar o save. Não entra no save, nos pontos nem no `SAVE_VERSION`.
- **O marco pode mudar de peça** quando a vila cresce ou quando duas vilas se juntam. Fixá-lo exigiria guardar a história, que é a ordem das jogadas. O critério 1 só cresce com o tabuleiro, então a troca é rara no miolo. Nas partidas do teste, o marco mudou de peça 149 vezes em 3.977 jogadas.

## A interface

```ts
import { previewVillageCore, villageCores, VILLAGE_CORE } from '../core/villageCore';

// Peça pousada: Map<hkey(q, r) = Placed.key, tamanho da vila em peças>.
const cores = villageCores(board.list, canHost);
const size = cores.get(p.key) ?? 0;    // > 0: esta peça leva o marco

// Fantasma na casa vazia (q, r), com as bordas já giradas:
const ghostSize = previewVillageCore(board.list, { q, r, edges, def }, canHost);
```

- **`canHost(peça)`** é opcional. Serve para recusar a peça onde o marco não cabe: via ou água passando no meio (o `clear(0, 0)` e o `free(0, 0, 0.2)` do `tileBuilder`), o Centro (`index === 0`), o canteiro da maravilha, sítio, marco de era, peça de segredo.
  - Tem de ser função só da peça: bordas, `def.seed`, tema. Nunca da ordem das jogadas.
  - O fantasma recebe o mesmo predicado. O tipo genérico deixa você passar `Placed` e, no fantasma, um objeto com os campos que o predicado lê.
  - Se a recusa depender da geometria, calcule-a a partir de `(edges, def.seed, theme)`, sem montar a peça inteira (o predicado roda para cada candidata da vila).
- **Cache:** guarde o mapa por tabuleiro e tamanho da lista, como o `World.stageCache` faz com `livingStages`, e zere o cache nos mesmos pontos em que ele é zerado (troca de tabuleiro, desfazer). Depois de desfazer e pôr outra peça, a lista tem o mesmo tamanho e outro conteúdo.
- **Opção no `buildTile`:** entra no `opts` (por exemplo `villageCore: size`, ou só um booleano), no lugar do `vila2Core` do protótipo.
  - O valor entra na assinatura da peça (`baked.vsig`), junto do estágio da Paisagem viva. Assim o fantasma, a queda e a peça assentada são a mesma peça.
  - A peça que leva o marco usa o kit esculpido do tema (`coreMark`/`markBoost` do protótipo, refeitos), mesmo que o `landmarkRoll` dela não sorteasse marco.
  - O marco sorteado de hoje, nas peças que não são o centro, fica como está ou sai. A escolha é sua, de direção de arte; diga qual no PR.
- **Refazer ao pousar:** compare o mapa novo com o anterior e ponha na fila as peças cujo valor mudou. A peça que perdeu o marco e a que ganhou podem estar do outro lado da vila, longe da peça pousada. A fila da Paisagem viva (`queueLiving`, `drainLiving`) olha só as vizinhas fora da Terra, então esta conta tem de ser à parte. Desfazer volta o mapa anterior pelo mesmo caminho.
- **O tamanho da vila** no valor do mapa serve para escalar o marco ou o ritmo de alturas com a vila, se você quiser. Não é obrigatório usar.

## O que continua com você (A6)

- O ritmo de alturas e a razão de 1,6 refeita em `setEra`, não só em `setTheme`.
- A reserva de chão do marco maior.
- O chão da vila mais claro, sem estourar o `tests/legibility.ts`.
- Tirar o acento de cor e cortar os 7 exports sem uso do protótipo.
- O critério de pronto da `BRIEF.md`. O teste de C3 já cobre a parte "fantasma, peça pousada e mapa iguais em qualquer ordem de jogadas" no núcleo. Falta a captura no render.

## O teste

`tests/village-core.ts` (no `npm test`, `npm test -- village-core`) cobre:

- o oráculo próprio, com e sem `canHost`, a cada jogada de 48 partidas em quatro modos;
- as invariantes;
- a independência da ordem;
- o replay e o desfazer;
- a prévia do fantasma igual à peça pousada;
- casos montados à mão.

Se você mudar a regra (outro mínimo, mais de um marco nas vilas enormes, outro desempate), mude o oráculo do teste junto, escrito à parte: o teste não pode chamar o código que ele testa (invariante 7).
