# R1: regras (relatório)

## 01/12/2026: as regras novas aplicadas (v15)

- **Pedido:** o Roger mandou seguir conforme o plano e decidir por ele. As quatro decisões e os motivos estão no fim do [PLANO.md](PLANO.md); o que entrou e as medidas, na seção "O que foi aplicado".
- **O que mudou no jogo:** missão de encaixes perfeitos só com 3 ou mais vizinhas; missão de grupo paga pelo que pede; missões que crescem a cada 5 cumpridas; as construções produzem (1 peça a cada 10 interações) e as cartas de interação fazem a construção do tipo contar por 3; temas sem bônus de interação e dentro de ±8%; Exploradores com a sobra a 150; "Prados floridos" no lugar de "Interações em dobro" no Desafio do dia.
- **Save:** `SAVE_VERSION` 14 → 15. Partidas salvas são descartadas com o aviso de versão anterior; recordes e progresso ficam.
- **Diferente do plano, e por quê:** a sobra dos Exploradores foi a 150, não a 100 (com a produção a peça na pilha vale mais, e a 100 caçar os sítios ainda perdia por 12%); o Inverno ficou com 50 peças e taiga +3, não 52 e +2 (passava da meta com a produção); a produção e as cartas (R10 e R8, que eram P3 e P2) entraram junto, para não descartar os saves duas vezes.
- **Holanda:** só a linha `rules` e a nota do tema. Nada de desenho; o PR #140 do Astra não toca nessas linhas.
- **Entrepostos e Terra contínua:** sem a produção, para a economia calibrada de cada um não mudar. A bancada (`tests/bench/coreWorld.ts`) também a desliga, porque mede o encaixe puro.
- **Interface:** o aviso de cada interação mostra a produção ("Moinho +5 · produção 5/10"), a peça produzida ganha aviso próprio, a missão de perfeitos diz "com 3+ vizinhas", e a ajuda, as dicas, as notas dos temas e o README acompanham. As notas do Egito e do Inverno diziam 38 e 45 peças, que já não valiam; foram corrigidas.
- **Medido:** cerca de 9,5 mil partidas a mais ([dados/v15.md](dados/v15.md)). Contra as regras de antes, o placar do Clássico fica em −1% (IA gulosa), +8,5% (quem segue o "Onde encaixa") e +0,6% (quem conta peças).
- **Conferido:** `npm run check` passa (typecheck, testes com "FALHAS: nenhuma", build) e a CI do PR, que roda o smoke em WebGPU e WebGL2, está verde.
- **Não conferido:** ninguém jogou as regras novas à mão. Os jogadores automáticos dizem direção e tamanho, não o que se sente. Vale uma partida do Roger antes do merge.
- **Suposições:** "tome as decisões por mim" foi lido como autorização para aplicar o plano inteiro que muda o replay, inclusive a regra da Holanda (decisão 4), e não como autorização para o merge, que segue sendo dele.

## 30/11/2026: diagnóstico e plano

- **O que é:** diagnóstico das regras com partidas simuladas, protótipos medidos e um plano priorizado ([PLANO.md](PLANO.md)).
- **Ferramenta nova:** `npm run regras` (`tests/regras-lab.ts`), o laboratório de regras: sete jogadores de força crescente, peças ganhas por origem, missões por tipo, perfeitos por vizinhas, riqueza de decisão, e `--regras='{...}'` para testar variações de `Rules` sem mexer no código. Não entra no check.
- **No núcleo:** quatro botões de `Rules` (`perfectQuestMin`, `questTilesPer` com `questTilesBase`, `questGrowth`, `synergyTilesEvery`), desligados naquele dia. O oráculo de `tests/logic.ts` os reimplementa; de passagem, passou a conferir o alvo exato de toda missão nova.
- **Achados principais:** o placar é a duração da partida (correlação 0,985; uma peça vale ~100 pontos); todo incentivo à interação baixa o placar, inclusive o bônus de três temas e quatro cartas; o limite de 4 missões, não a chance, manda na economia; nos Exploradores, ignorar o objetivo rende 58% a mais; o Oriente está 11% a 16% acima das regras padrão.
- **Dados:** as tabelas de cada rodada estão em [dados/](dados/). Foram cerca de 22 mil partidas (o painel do repositório mais o laboratório).
