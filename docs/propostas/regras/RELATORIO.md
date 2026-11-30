# R1: plano de aprimoramento das regras (relatório)

- **O que é:** diagnóstico das regras com partidas simuladas, protótipos medidos e um plano priorizado ([PLANO.md](PLANO.md)). Nenhuma regra do jogo mudou; o replay e o `SAVE_VERSION` ficam como estavam.
- **Ferramenta nova:** `npm run regras` (`tests/regras-lab.ts`), o laboratório de regras: sete jogadores de força crescente, peças ganhas por origem, missões por tipo, perfeitos por vizinhas, riqueza de decisão, e `--regras='{...}'` para testar variações de `Rules` sem mexer no código. Não entra no check.
- **No núcleo:** quatro botões de `Rules`, desligados em todos os modos (`perfectQuestMin`, `questTilesPer` com `questTilesBase`, `questGrowth`, `synergyTilesEvery`). O oráculo de `tests/logic.ts` os reimplementa e ganhou 42 partidas com todos ligados; de passagem, passou a conferir o alvo exato de toda missão nova.
- **Achados principais:** o placar é a duração da partida (correlação 0,985; uma peça vale ~100 pontos); todo incentivo à interação baixa o placar, inclusive o bônus de três temas e quatro cartas; o limite de 4 missões, não a chance, manda na economia; nos Exploradores, ignorar o objetivo rende 58% a mais; o Oriente está 11% a 16% acima das regras padrão.
- **Dados:** as tabelas de cada rodada estão em [dados/](dados/). Foram cerca de 22 mil partidas (o painel do repositório mais o laboratório).
- **Conferido:** `npm run check` passa (typecheck, testes, build). O smoke não foi rodado: nada em `src/render/` nem em `main.ts` mudou.
