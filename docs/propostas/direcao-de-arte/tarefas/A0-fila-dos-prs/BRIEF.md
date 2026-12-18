# A0. Fechar a fila do Astra (#236 → #237 → #246 → #241 → #247)

> **Executor (divisão de 18/12):** Claude, por decisão do Roger num cartão de 18/12 (substitui a de 16/12, em que o Astra integraria). O Astra só responde na `CAIXA.md` se tiver algo local ainda não enviado.

**Objetivo.** Levar a fila à `main`, nesta ordem, antes de qualquer tarefa de arte. As medidas da proposta foram feitas sem ela, e os PRs mexem nas mesmas regiões de A1, A6 e A8. Nada visual começa antes deste fim (readequação de 18/12, item 1).

**A fila (18/12).** Empilhada: #236 (`astra/cinco-etapas-desktop`, sobre a `main`) → #237 (`astra/relevo-regional`) → #246 (parte A do antigo #241: copas, repouso da câmera, widen) → #241 (parte B: ensaios atrás de `boardClarity.ts`) e #247 (parte C: capturas, base `astra/relevo-regional`). #237, #246, #241 e #247 aprovados na revisão por agente; o #236 pedia só as chaves estreitas do Brasil (ermida e `landmarkChance`, `?marco=brasil-base`) e da Nova Inglaterra (`forestOpen`, `?clareira=base`).

**Como.**
- O Claude faz as duas chaves do #236, na branch dele, com o `npm run check` verde.
- Revisão por agente de contexto limpo em cada PR, postada no PR com o veredito. Merge por squash, na ordem, com "aprovado", `check` verde, fluxo `Cena` verde quando roda, e sem conflito. Depois de cada merge, rebase do PR seguinte sobre a `main` nova.
- Preservar nos conflitos: desfazer incremental com reconstrução de segurança, teto das sessões, escala das casas, troncos sob as copas, fileiras contínuas, repouso da câmera.
- Os cinco padrões que a fila liga (peça rasa com mouse em Relevo e Terra, talude na costa, Floração no primeiro cartão, cores do Egito/Brasil/Nova Inglaterra, copas folhosas) entram ligados como estão, por decisão do Roger de 16/12, cada um com chave para desligar onde a revisão pediu.

**Depois.** Os PRs do Claude que esperam a fila (#243 mesa, #244 interface e fontes, #245 e #248 quadro de fim) são atualizados sobre a `main` integrada. O quadro de fim fica congelado até a fase 5 (readequação de 18/12, item 2).

**Pronto quando:** a fila está na `main`, a publicação saiu (fluxo "Páginas") e o jogo publicado foi medido na RTX 3060 pelo navegador do app no computador do Roger (`#bench`, 61 e 301 peças), com o número em `docs/propostas/otimizacao/BENCH.md`.
