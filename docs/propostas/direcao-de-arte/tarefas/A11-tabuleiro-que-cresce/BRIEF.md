# A11. Tabuleiro que cresce (ideia da proposta, incluída pela avaliação e aceita pelo Roger)

> **Executor (divisão de 18/12):** Claude. O Astra refina (um olhar, um ajuste) só se quiser, pela `CAIXA.md`. Antes de codificar, abra o PR com um plano curto: o que fica do protótipo, o que se reescreve e por quê (os protótipos são ensaios; aproveitá-los é decisão nova).

**Objetivo.** Quando uma peça muda a vizinha (Paisagem viva, vilas que crescem, obras que se estendem), as árvores e casas novas crescem em onda em ~0,8 s, em vez de aparecer prontas. Gente e bichos entram com a mesma suavidade. É a diretriz do Roger de 04/12: o tabuleiro como organismo vivo, com detalhes vivos primeiro e movimentos calmos.

**Sem protótipo.** Leia `ESTUDO-tabuleiro-vivo.md` (nesta pasta) e `docs/SISTEMAS.md` (Paisagem viva: estágios 0 a 3 pelo tabuleiro final, nunca pela ordem das jogadas).

**Depende de:** A3 (o pouso define o ritmo dos efeitos de jogada) e A0.

**Arquivos:** `src/render/world.ts` (troca de estágio das vizinhas, `stepNeighbors`), `src/render/pool.ts` e `liveTile.ts` (escala de entrada por instância), `src/render/life.ts` (gente e bichos), `src/render/materials.ts` (se a onda for por uniforme).

**Cuidados.** O estado final de cada peça continua saindo só do tabuleiro final (invariante 3 e regra da Paisagem viva); a onda é só a transição. Ela anda pelo `dt` do mundo, para o vídeo e a foto (invariante 13). Carregar partida e desfazer não animam. Sem custo de triângulo: é escala de instância. Movimento reduzido: sem onda.

**Critério de pronto.** A onda visível ao pousar uma peça que muda vizinhas, conferida em movimento na RTX 3060; carregar e desfazer sem animação (teste); vídeo da partida mostra a onda igual; smoke verde; o Roger aprova o ritmo.

## Atualização de 16/12: agora há protótipo

Leia `prototipo-1612/BRIEF-complemento.md`: ele substitui o "sem protótipo" acima. O protótipo `?viva=1&cresce=1` (base `a68b592` + `d209473`) faz cada árvore, casa e enfeite que muda crescer em onda a partir da peça pousada (2,4 u/s, 0,65 s por elemento), só por matriz de instância, sem triângulo nem chamada a mais, com o estado final igual ao de hoje. Quadros em `prototipo-1612/quadros/`.

**Reescrever ou completar** (lista do complemento): disparo por `World.placeFx` (para o vídeo); carregar, desfazer (`undoTo` do #236) e replay sem onda, com teste; movimento reduzido; a peça que pousa ainda troca de uma vez; o que some some na hora; sombra redesenhada a cada quadro durante a onda (medir); `syncTrees` com árvores emprestadas (`npm run scene`); `cresce` pela lista fixa do `main.ts`. O ritmo da onda o Roger aprova vendo rodar. As obras que se estendem pelas vizinhas (`ESTUDO-tabuleiro-vivo.md`) usam a mesma onda como transição.
