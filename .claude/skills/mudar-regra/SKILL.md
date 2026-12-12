---
name: mudar-regra
description: Receita do Retalhos para mudar regra, pontuação, geração de peças, missões, interações entre bordas, cartas da era ou modos sem quebrar o replay dos saves: medir no laboratório antes, reimplementar no oráculo, aumentar SAVE_VERSION e regravar os saves de exemplo, atualizar o README. Use sempre que a mudança tocar src/core (board, game, synergy, modes, terra, water, blessings) ou Rules/DEFAULT_RULES, inclusive ajuste de um número, e antes de propor qualquer mudança de equilíbrio.
---

# Mudar regra ou pontuação

A partida salva é só a lista de jogadas: o jogo a refaz pelo replay e confere a pontuação. Qualquer mudança que faça a mesma lista dar outro placar quebra os saves de quem joga, então regra nova vem sempre com `SAVE_VERSION` novo e oráculo atualizado.

## Antes de mexer

- **Regra ou pontuação que mude o placar de um modo é decisão do Roger**, mesmo com o PR aprovado pelo revisor (`AGENTS.md`, "Merge e PR"). Meça, deixe o PR pronto com os números e leve o pedido a ele.
- **Meça antes, semente a semente contra a base:** `npm run regras` (laboratório, `tests/regras-lab.ts`; `--regras='{"closedTiles":2}'` testa uma variação de `Rules` sem mexer no código; jogadores de força crescente, opções no cabeçalho do arquivo) e `npm run balance` (média, p10/p50/p90 e origem dos pontos por modo e tema). Diferença abaixo de ~10% em amostra pequena é ruído.
- O que as medidas de dezembro de 2026 já ensinaram (`docs/propostas/regras/PLANO.md`): o placar é quase a duração da partida, então bônus em pontos que encurta a partida baixa o placar; bônus de interação estraga o cerco; o limite de 4 missões manda mais que a chance de sortear uma; contar peças no "Onde encaixa" com a produção ligada repete a armadilha das interações.

## Passos

1. Edite `Rules`/`DEFAULT_RULES` e o `Board` (ou o arquivo do núcleo da regra). `src/core` continua puro: sem three.js, DOM nem `Math.random` (invariante 1).
2. **Atualize o oráculo** em `tests/logic.ts` reimplementando a regra do zero. Nunca faça o oráculo chamar o código que ele testa (invariante 7). Na Terra contínua, mude também a bancada (`tests/bench/rules/terra.ts`) e rode `npm run terra:bancada -- 100` (diferença esperada: zero).
3. **Replay mudou? Aumente `SAVE_VERSION`** em `src/ui/save.ts` e regrave os saves de exemplo: `npm run saves -- grava`. O `tests/save.ts` refaz os saves de todos os modos jogada a jogada e diz em que jogada a regra mudou; regravar sem aumentar a versão não passa. Mudam o replay: pontuação, peças ganhas, missões, geração de peças, cartas da era, `DAILY_RULES` (ordem ou conteúdo), as `rules` de um tema que fica, e qualquer regra do Relevo, da Estrada Real ou da Terra.
4. Atualize a seção "Como jogar" do `README.md` e, se a regra tem números, o plano em `docs/propostas/regras/`.
5. `npm test` e `npm run check`.

## Interação nova entre bordas

1. O par em `src/core/synergy.ts`: o tipo `SynKind`, `SYN_KINDS` e `synergyOf`.
2. O nome do par em `Theme.synergy` (`types.ts`) em **todos** os temas.
3. A construção em `tileBuilder.ts`, no trecho que trata `opts.synergies`, perto do meio da borda, e a geometria em `specialsFor` (`lib.ts`). Construção interna não pontua (invariante 11).
4. O oráculo `SYN_PAIRS` em `tests/logic.ts` e a legenda da ajuda em `main.ts`.
5. `SAVE_VERSION` novo (a pontuação mudou).

## Modo novo

Entra em `MODES` (`src/core/modes.ts`); modo fora dos três da frente leva `variation: true` (D4). O cartão do modo pede o id em `MODE_TIPS`, a entrada em `TIP_META` e as três linhas em `tipText` (`src/ui/tipText.ts`, até 62 caracteres por linha, conferido em `tests/hud-text.ts`). Recorde é por modo e tema (`best.<modo>.<tema>`).

## O que não é regra

Relevo decorativo, Encostas, Paisagem viva, detalhes vivos, maravilhas de paisagem e segredos de peça são só aparência: não mexem no save. Se um deles passar a dar pontos ou peças, virou regra e segue esta receita.
