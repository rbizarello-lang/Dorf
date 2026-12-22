# Dívidas técnicas

Levantamento da etapa D20 (versão reduzida), sobre a `main` de 2026-10-14 (`92736ed`). Nada aqui foi feito no código: o `main.ts` **não** foi quebrado agora porque os PRs D1 a D19 estão abertos e quase todos mexem nele. Quebrar antes geraria conflito em cada um.

## 1. Quebrar o `main.ts` (1742 linhas)

**Andamento (ponto 7 da auditoria, dezembro de 2026):** feitos os ganchos (`src/debugHooks.ts`, com o estado que muda lido por getter em `DebugCtx`), o save e o replay (`src/ui/save.ts` e `src/core/replay.ts`, que tiram do `flow.ts` proposto o `validSave`, o `readSave` e o laço do replay) e, no `world.ts`, as classes `Pool` e `Chunk` (`src/render/pool.ts`, `src/render/chunk.ts`). Em 11/12/2026 o `main.ts` tem 3.414 linhas e o `world.ts` 5.625; o resto da tabela abaixo segue por fazer, com as linhas a recontar. Em 21/12/2026 saíram do `main.ts` a qualidade (`src/quality.ts`, `QualityControl`), a bancada de medição (`src/bench.ts`, `?bench` e `?perf`) e o Almanaque com as abas da ajuda (`src/ui/almanac.ts`): de 3.710 para 3.277 linhas. Depois saíram a ajuda em abas e a legenda das interações (`src/ui/help.ts`, `HelpHost`) e o placar final com o compartilhar (`src/ui/gameOver.ts`, `GameOverHost`): de 3.290 para 3.107 linhas (a `main` cresceu nesse meio-tempo). No mesmo dia saíram do `world.ts` o céu e o clima como dados (`src/render/skyPalette.ts`) e a maravilha (`src/render/wonderLayer.ts`, classe `WonderLayer` com `WonderHost`): de 6.491 para 5.793 linhas. Ainda em 21/12/2026 saíram os segredos (`src/render/eggLayer.ts`, `EggLayer` com `EggHost`) e o tempo de GPU (`src/render/gpuTimer.ts`, `GpuTimer`): de 5.793 para 5.614 linhas (as comportas ficaram no `world.ts`, numa seção própria). Depois saiu do `main.ts` o backup do progresso (`src/ui/backup.ts`, `BackupHost`): de 3.107 para 3.041 linhas. E a jogada automática (`src/autoplay.ts`, `AutoplayHost`, com `autoPlace` e `demoStep`; `flockNear` ficou no `main.ts`): de 3.041 para 3.003 linhas. Do `world.ts` saiu ainda o contorno e o pouso da Terra contínua (`src/render/terraTrace.ts`, `TerraTrace` com `TerraTraceHost`): de 5.614 para 5.476 linhas. Depois saíram do `main.ts` os avisos de uma jogada (`src/ui/announce.ts`, `AnnounceHost`): de 3.003 para 2.854 linhas. E o caderno de campo, as marcas e o Desafio do dia do fim de partida (`src/ui/endNotes.ts`, `EndNotesHost`): de 2.854 para 2.761 linhas. Do `world.ts` saíram também os efeitos da jogada e as partículas do mundo (`src/render/placeEffects.ts`, `PlaceEffects` com `PlaceEffectsHost`) e o fantasma (`src/render/ghostLayer.ts`, `GhostLayer` com `GhostHost`, mais `src/render/pieceSig.ts`): de 5.475 para 4.986 linhas. Depois saíram do `world.ts` a hora, a estação, o clima passageiro, a luz do céu e o pacote de arte (`src/render/skyDriver.ts`, `SkyDriver` com `SkyHost`): de 5.019 para 4.628 linhas (já com o #286). Depois saíram do `main.ts` os botões de hora, tempo e som (`src/ui/skyButtons.ts`, `SkyButtonsHost`) e o som de ambiente com os easter eggs de relógio (`src/ambience.ts`, `AmbienceHost`, levando `flockNear`): de 2.774 para 2.644 linhas (já com o #286). Em 22/12/2026 saíram do `world.ts` as cordadas (`src/render/ascentLayer.ts`, `AscentLayer` com `AscentHost`), o tabuleiro que cresce (`src/render/growth.ts`, `Growth` com `GrowthHost`) e as árvores por distância (`src/render/closeTrees.ts`, `CloseTrees` com `CloseTreesHost`): de 4.628 para 4.229 linhas. Depois saiu do `main.ts` o enquadramento automático (`src/ui/cameraFraming.ts`, `CameraFramingHost`, com `frameCamera` e `focusHarbor`): de 2.644 para 2.536 linhas. E as cartas da era com os avisos de coisa liberada (`src/ui/rewards.ts`, `RewardsHost`): de 2.536 para 2.493 linhas. E saíram do `world.ts` as consultas de como montar a peça naquele lugar, relevo, emendas, Paisagem viva, centro da vila e água, com as memórias delas (`src/render/tileContext.ts`, `TileContext` com `TileContextHost`): de 4.229 para 3.815 linhas. Depois saíram do `main.ts` o "Onde encaixa" e a partida da IA (`src/ui/hintJobs.ts`, `HintJobsHost`) e as dicas com a guia da primeira partida (`src/ui/coach.ts`, `CoachHost`): de 2.493 para 2.332 linhas.

**Quando:** só depois que D1 a D19 entrarem na `main`. Os números abaixo são das linhas atuais e vão mudar; refaça a contagem com `grep -n "^// ----" src/main.ts` antes de começar.

O arquivo já é dividido por comentários de seção. Proposta de destino de cada bloco:

| Linhas atuais | Bloco | Destino | Funções principais |
|---|---|---|---|
| 1530-1738 (~210) | ganchos `window.__*` | `src/debugHooks.ts` | `__over`, `__ghostBest`, `__focus`, `__celebrate`, `__ripple`, `__plaza`, `__era`, `__mark`, `__site`, `__special`, `__wonder`, `__folk`, `__fishing`, `__spur`, `__holdTrade`, `__trade`, `__boat`, `__placeBest`, `__ghostSynergy`, `__video` |
| 763-1021 (~260) | telas e menus | `src/ui/menus.ts` (o Almanaque, `themeBest` e `tabsHtml` já em `src/ui/almanac.ts`; a ajuda e o placar final, em `help.ts` e `gameOver.ts`, 21/12/2026) | `setHouse`, `showCrest`, `pickTheme` (`showHelp` e `synergyLegend` já saíram para `src/ui/help.ts`, `showGameOver` para `src/ui/gameOver.ts`) |
| 1022-1077 (~55) | qualidade | `src/quality.ts` (feito em 21/12/2026, com a bancada em `src/bench.ts`) | `autoNote`, `updateQualityTitle`, `applyQuality`, `adaptQuality`, `pickQ` (linha 219) |
| 1237-1283 (~45) | modos especiais | `src/autoplay.ts` (feito em 21/12/2026) | `autoPlace`, `demoStep` |
| 252-762 (~510) | fluxo da partida | `src/flow.ts` | `newGame`, `persist`, `snapshot`, `validSave`, `readSave`, `requestNewGame`, `startFresh`, `undo`, `place`, `showChoice`, `chooseBlessing`, `noteTurn`, `ensureTurns`, `scheduleGameOver`, `announce`, rotas (`routeLabel`, `refreshTradeMarks`, `refreshRoutePeek`) |
| 33-251 (~220) | estado, mundo, acessibilidade, melhor placar | `src/state.ts` (estado compartilhado) e `src/ui/a11yPanel.ts` | `createWorld`, `shownTheme`, `applyA11y`, `buzz`, `showA11y`, `loadBest`, `rulesFor`, `eraName`, `siteReward` |
| 1078-1236 (~160) | entrada, hora e som | `src/controls.ts` | `setHover`, `setTimeLabel`, `cycleTime`, `setSound` |
| 1284-1529 (~245) | laço e início | fica no `main.ts` | `updateAmbience`, `mapFrame`, `frame`, `step`, `start` |

O `main.ts` ficaria com ~300 linhas: importa os módulos, monta o estado e liga o laço.

**Armadilha principal:** hoje tudo vive em variáveis de módulo (`world`, `game`, `mode`, `theme`, `qualityMode`...). Antes de mover qualquer bloco, crie `src/state.ts` com um objeto `ctx` (ou exports `let` mais setters) para elas. Sem isso, cada módulo novo precisa de uma lista de parâmetros enorme. Os módulos já extraídos (`input.ts` com `InputHost`, `capture.ts` com `CaptureHost`) mostram o padrão: uma interface "host" com só o que o módulo usa.

**Ordem segura (um módulo por commit):**
1. `state.ts` sozinho, sem mover funções (só as variáveis).
2. `debugHooks.ts` (menor risco: ninguém no jogo chama os ganchos; só os scripts de captura). Feito em dezembro de 2026, antes do `state.ts`: o que o bloco lia do estado chega por `DebugCtx`.
3. `autoplay.ts`, depois `quality.ts`. Os dois feitos em 21/12/2026.
4. `ui/menus.ts`.
5. `controls.ts`.
6. `flow.ts` por último (é o maior e o que os testes do replay mais exercitam).

**A cada commit:** `npm run check`, `npm run build` + `npm run smoke`, e a comparação de capturas do D5 (`scripts/compare.mjs`) contra a build da `main` antes da etapa. Qualquer diferença visual em refatoração é erro. Se `SAVE_VERSION` não mudou, um save antigo precisa carregar igual. Atualize o mapa do código do AGENTS.md no último commit.

## 2. Arquivos grandes

Linhas em 2026-10-14. Passam de ~800 e juntam responsabilidades:

| Arquivo | Linhas | Observação |
|---|---|---|
| `src/render/lib.ts` | 2179 | geometria de todos os kits; poderia virar `lib/` com um arquivo por família (casas, árvores, plantações, animais, barcos e veículos, marcos). Cada `switch` já é independente |
| `src/render/world.ts` | 1894 | cena, luz, céu, blocos, pools, fantasma; candidatos a sair: hora e clima (os métodos), animações de queda, fantasma, segredos (`Pool` e `Chunk` saíram em dezembro de 2026; `skyFor` e a maravilha, em 21/12/2026) |
| `src/main.ts` | 1742 | ver a seção 1 |
| `src/render/tileBuilder.ts` | 1426 | chão, água, estradas e decoração numa função só de peça; separar água e estradas |
| `tests/logic.ts` | 1002 | oráculos e simulação juntos; separar oráculos por regra |
| `src/render/life.ts` | 876 | barcos, veículos, animais, aldeões, peixes e pássaros |
| `src/render/materials.ts` | 831 | chão, água, kits, vazio |
| `docs/IDEIAS_AOE.md` | 1090 | as 20 propostas estão feitas; vale arquivar a parte detalhada e deixar só a tabela de andamento |

## 3. Outras dívidas

- **Scripts de captura duplicados (feito em 21/12/2026):** o laço de abrir a página, coletar erros do console, esperar, fotografar e gravar os metadados saiu para `scripts/capture-page.mjs` (`capturePage`), usado por `shot.mjs` (33 linhas, eram 48) e `screenshots.mjs` (82, eram 94); o que difere (contexto por vista, prazo do `goto`, tipos de erro coletados, etapas de fantasma, interações e comércio) vai por parâmetro. A interface, as variáveis de ambiente e o JSON de metadados não mudaram. A base já vinha de `BASE` em `shot.mjs` e `screenshots.mjs`; só o `stress.mjs` ainda tem a porta `4173` fixa.
- **Exports sem uso fora do próprio arquivo:** resolvido em 02/12/2026 (Q4 do plano de otimização). O `knip` (`knip.json`, `npm run knip`) entrou no `check` e na CI; a primeira rodada tirou o `export` de 27 valores e 48 tipos que só o próprio arquivo usa e apagou quatro funções e uma constante que ninguém usava (`stageChanges`, `waterScore`, `pathsFor`, `TERRAIN_COUNT`; `lean` e `pyramid` saíram da reexportação de `lib.ts`).
- **Código morto:** o `tsc` estrito pega variável e parâmetro local sem uso, e o `knip` pega export sem uso.
- **Tipagem dos ganchos (feito em 21/12/2026):** a interface `DebugWindow` e o `dbg` (um cast só) ficam em `debugHooks.ts`; `debugHooks.ts` e `main.ts` usam `dbg.__x`. Restam só `sceneHooks`, `buildPlaced` e o `claude?.hot` do main.ts.
- **Sem lint nem formatador** (decisão registrada no AGENTS.md). Ao quebrar o `main.ts`, o estilo precisa ser seguido na mão.
- **Documentação:** o AGENTS.md foi auditado nesta etapa (mapa do código, tabela de ganchos, modos, `?demo`, `msaa`). O README (`src/main.ts` na árvore de arquivos, linha 164) ainda não lista os módulos novos; confira junto com a quebra do `main.ts`.
- **FPS em GPU real** continua sem medida (o D1 `?bench` ajuda).
- **Fumaça das casas pela era:** `Lib.houseMeta` guarda a chaminé dos tipos de casa do tema como ele é (a segunda era) e a fumaça sai dali em todas as eras. Quando a era troca o telhado (`early`, `roofAt`) ou o corpo (o sobrado que sobe), a chaminé muda de lugar e a fumaça sai até ~5 cm fora dela (visto na Nova Inglaterra, 21/12/2026). Resolver guardando a chaminé por era e refazendo a posição da fumaça na troca de era.

## 4. Branches antigas (para o Roger decidir)

Nenhuma foi apagada. Não estão listadas as `dorf/d*` e `dorf/capturas` desta rodada. Datas são do último commit; "na main" vem de `git branch -r --merged origin/main` depois de um `git fetch` completo.

| Branch | Último commit | Na main? | Observação |
|---|---|---|---|
| `cursor/acabamento-ultra-alta-6a4c` | 2026-10-05 | sim | pode apagar |
| `cursor/celular-acessibilidade-6a4c` | 2026-10-05 | sim | pode apagar |
| `cursor/corte-regiao-6a4c` | 2026-10-05 | sim | pode apagar |
| `cursor/paginas-github-6a4c` | 2026-10-05 | sim | pode apagar |
| `cursor/painel-equilibrio-6a4c` | 2026-10-05 | sim | pode apagar |
| `cursor/previa-pontos-6a4c` | 2026-10-05 | sim | pode apagar |
| `cursor/atmosferas-estacoes-3e55` | 2026-10-04 | sim | pode apagar |
| `cursor/interface-por-tema-3e55` | 2026-10-04 | sim | pode apagar |
| `cursor/minimapa-linha-do-tempo-3e55` | 2026-10-04 | sim | pode apagar |
| `cursor/modo-estrada-real-3e55` | 2026-10-04 | sim | pode apagar |
| `cursor/monumentos-conquista-3e55` | 2026-10-04 | sim | pode apagar |
| `cursor/une-plano-aoe-6a4c` | 2026-10-04 | sim | pode apagar |
| `rotas-visuais` | 2026-10-04 | sim | pode apagar |
| `claude/charming-einstein-dx4vav` | 2026-10-04 | não (3 commits à frente) | "Une as estações com a moldura, os monumentos e a Estrada Real"; as propostas 15, 17, 19 e 14 já constam como feitas na main, então provavelmente entrou por outro caminho (squash). Confira antes de apagar |
| `claude/project-thread-aez0su` | 2026-10-02 | não (1 commit) | "Protótipo: assa oclusão de ambiente na cor dos vértices dos kits"; protótipo abandonado ou ainda a avaliar |
| `ferramentas-claude` | 2026-10-14 | não (4 commits) | "Adiciona skills do Claude Code em .claude/skills"; trabalho recente, decidir se vira PR |
| `jogo-lanternas` | 2026-10-14 | não (5 commits) | "Versiona o HTML único da Ilha das Lanternas"; trabalho recente, fora do escopo do Retalhos |
