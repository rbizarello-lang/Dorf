# AGENTS.md: guia para agentes de IA

> **Resumo em inglês:** *Retalhos* is a relaxing hex-tile puzzle in the Dorfromantik genre, with 9 regional and historical themes. Stack: TypeScript, three.js r186 (WebGPURenderer with TSL node materials; WebGPU where available, automatic WebGL2 fallback) and Vite, with procedural geometry and no art assets. The build is a single HTML file. Before every commit, run `npm run check` (typecheck, knip, tests, build). UI text, docs, code comments and commit messages are in Brazilian Portuguese. This file is the short manual read in every session; the long parts live in `docs/` and are read on demand (table below).

Este arquivo existe para que qualquer agente (Claude Code, Codex, Cursor, Copilot, Gemini etc.) entenda o projeto e trabalhe nele sem quebrar o que já funciona. O `README.md` é o manual de quem joga. Aqui fica o que vale em toda sessão; o detalhe de cada assunto fica em `docs/`, lido quando a tarefa pede. **`tests/agents.ts` falha se este arquivo passar de 30 KB** (ponto 10 da auditoria, dezembro de 2026: ele tinha 253 KB, pagos no começo de cada sessão). Assunto novo vai para o arquivo de `docs/` dele, com uma linha aqui se for regra de toda sessão.

## O projeto em uma tela

- **O que é:** puzzle de peças hexagonais. Cada peça tem 6 bordas de terreno (prado, mata, plantação, vila, rio, estrada), e quem joga encaixa a peça buscando bordas iguais. Interações entre bordas diferentes dão pontos e erguem construções; a vila passa por eras; há missões, sítios escondidos, segredos, estações, dia e noite e um mundo animado (barcos, trens, gente, bichos).
- **Temas:** 9 paisagens de países e épocas: Holanda Dourada (padrão), Egito do Nilo, Terraços do Oriente, Brasil Dourado, Inverno Nórdico, Alpes (o tema `chamonix`), Provença, Nova Inglaterra e Capadócia (`docs/TEMAS.md`). A Guanabara saiu em 03/12/2026; o arquivo dela fica fora do catálogo, só para o teste do mangue.
- **Modos** (`src/core/modes.ts`): Clássico, Zen e Desafio do dia na frente; Exploradores, Entrepostos, Estrada Real, Partida rápida, Relevo e Terra contínua em "Variações" (D4, 11/12/2026).
- **Sem arquivos de arte:** casas, árvores, bichos e sons são gerados em código. Não existe pasta de assets e não deve passar a existir sem decisão explícita do Roger.
- **Saída:** `npm run build` gera `dist/index.html`, um arquivo único com JS e CSS embutidos, mais `manifest.webmanifest`, ícones e `sw.js` (instalação e modo sem internet: rede primeiro, cache se offline; só se registra em https/localhost e fora de `?stress`/`?auto`/`?demo`/`?bench`). O GitHub Pages publica a `main` em `https://rbizarello-lang.github.io/Dorf/`. A **mesa de ajuste** (painel ligado aos uniformes e inspetor do three, para o Roger ajustar a imagem na placa) é um build à parte, `npm run build:ferramentas`, em `/Dorf/ferramentas/`: o jogo não leva um byte dela (`docs/TESTES.md`).

**Onde está o resto** (leia o arquivo do assunto antes de mexer nele):

| Arquivo | O que tem |
|---|---|
| `docs/MAPA.md` | o mapa do código arquivo por arquivo e o fluxo de uma jogada |
| `docs/INVARIANTES.md` | as invariantes abaixo por extenso: o porquê, os detalhes, as armadilhas (materiais TSL, saves, relevo, água) |
| `docs/SISTEMAS.md` | Encostas, Paisagem viva, Terra contínua, tabuleiro vivo, enquadramento automático, interface (guia, dicas, avisos, Almanaque, segredos, caderno de campo) |
| `docs/MECANISMOS.md` | os campos opcionais de `Theme` (fauna, ovos, relevo, detalhes vivos, luz de rua, maravilhas...): API e onde cada um roda |
| `docs/GANCHOS.md` | parâmetros de URL e ganchos `window.__*` de depuração e captura |
| `docs/TESTES.md` | todos os comandos com as opções, a CI, a verificação visual, os servidores MCP e a publicação |
| `docs/DESEMPENHO.md` | orçamento de desempenho, níveis de qualidade, Auto, economia de quadros, sombra guardada |
| `README.md` | regras do jogo, controles, temas e parâmetros de URL, para quem joga |
| `docs/SINCRONIA.md` | como vários agentes trabalham no repositório sem pisar um no outro (branches, PRs, onde fica a conversa) |
| `docs/VIABILIDADE.md`, `docs/DIVIDAS.md`, `docs/PESQUISA.md`, `docs/ENCOSTAS.md`, `docs/TERRA.md` | decisões de arquitetura e histórico das versões, dívidas técnicas, pesquisa de mercado e do gênero, relevo das peças, regra da Terra contínua |
| `docs/propostas/<frente>/` | plano, relatório e medidas de cada frente (otimização, regras, visual, luz, vegetação...) |

## Idioma e convenções

- **Português do Brasil** em toda a interface, nos comentários, na documentação e nas mensagens de commit. Os identificadores do código ficam em inglês (`Board`, `buildTile`, `synergy`).
- **Mensagens de commit:** primeira linha curta no indicativo, como `Corrige…`, `Adiciona…`. Explique o porquê no corpo quando não for óbvio.
- **TypeScript estrito** (`strict`, `noUnusedLocals`, `noUnusedParameters`). Não há ESLint nem Prettier. Siga o estilo do arquivo: 2 espaços, aspas simples, ponto e vírgula, linhas longas aceitas.
- **Comentários** explicam a intenção ou uma armadilha, nunca o óbvio. Mantenha a densidade de comentários do arquivo que estiver editando.

## Comandos

```bash
npm install             # Node >= 22.12 (ver .nvmrc)
npm run dev             # servidor de desenvolvimento (Vite)
npm run check           # typecheck + knip + testes + build: rode antes de todo commit
npm test                # os testes em paralelo; `npm test -- hills living` roda só esses
npm run build           # dist/index.html (arquivo único)
npm run smoke           # depois do build: abre o jogo em WebGPU e WebGL2; falha com erro no console ou orçamento estourado
npm run scene           # cena incremental × reconstrução integral (navegador, ~70 min por software)
npm run regras          # laboratório de regras, partida a partida (fora do check)
npm run saves -- grava  # regrava os saves de exemplo, só depois de aumentar SAVE_VERSION
```

- `npm test` (`scripts/test.mjs`) roda um processo por teste. Arquivo de `tests/` que não está na lista `ALL` nem em `OUTSIDE` (cada um com o motivo) faz o `npm test` falhar: teste novo entra na lista. `npm run knip` acusa export sem uso: tire o `export` ou apague o que ninguém usa.
- Os outros (bancadas, `balance`, `cpu`, `terra:*`, `bench`, capturas, carga, memória, shaders, PWA) estão em `docs/TESTES.md`.
- **CI** (`.github/workflows/ci.yml`, em todo PR e todo push na `main`): o job `testes` (typecheck, knip, `npm test`, `scripts/guard-main.test.mjs`, build) e o `smoke` em seis grupos (`SMOKE_GROUP` = `webgpu`, `webgl2`, `longos`, `orcamento`, `medicao-61`, `medicao-301`). O job `check` junta os dois e é o nome que o ruleset da `main` exige: job novo entra no `needs` dele. O teste de cena roda à parte (`.github/workflows/cena.yml`, quatro fatias) nos PRs que mexem no jogo e em todo push na `main`; fica fora do `check`, mas vermelho nele é defeito. O fluxo `Imagem` compara sete vistas da base com as do PR, pixel por pixel, quando o PR mexe no que se vê: mudança de propósito se declara na descrição, na linha `Mudança de imagem: ...`, e o revisor abre as pranchas (`docs/TESTES.md`). Falha de `apt` (403) no `playwright install --with-deps` é da infraestrutura: refaça o job.
- **Smoke** (`scripts/smoke.mjs`): além do console, confere os orçamentos (`BUDGET`), a memória e os programas depois de 3 reconstruções do mapa (`REBUILD`) e o aviso de licença do three no `dist`. `node scripts/smoke.mjs <trecho>` roda só os casos com o trecho no nome (filtro que não casa falha). Rode depois do build quando mexer em `src/render/` ou no `main.ts`.
- No Claude Code na web, `.claude/hooks/session-start.sh` roda `npm install`; numa thread de projeto, rode à mão.

### Verificação visual

Teste de lógica não pega erro visual: **depois de qualquer mudança em `src/render/`, gere capturas e olhe as imagens.** A receita completa é a skill `conferir-visual`; o essencial:

```bash
npm run build
(cd dist && python3 -m http.server 4173) &
node scripts/shot.mjs <pasta> "rio=webgl&theme=egito&seed=4&auto=32&zoom=4&focus=4&quality=high"
npm run compare -- grava .cache/compare/ref   # na main; depois `confere` com a mudança (builds sem minificar: docs/TESTES.md)
```

Sem GPU (SwiftShader) o FPS não vale nada: compare triângulos, draw calls e memória. Use `webgl` na URL (o WebGPU por software perde o dispositivo no contêiner), semente fixa e `quality=high` para julgar o visual de quem joga. Confira o JSON de diagnóstico de `shot.mjs` ou de `screenshots.mjs` antes de usar a imagem como referência. Commit de `docs/screens/*.png` só com mudança visual intencional (senão `git checkout docs/screens/`). Detalhes em `docs/TESTES.md`; ganchos de câmera e de captura em `docs/GANCHOS.md`.

## Mapa curto

```
src/core/      regras puras (sem three.js, DOM nem Math.random): hex, tiles, board (Rules, pontuação, grupos, missões),
               synergy, game (pilha, bestMove, rankMoves), modes, replay, rival, share, seasons, specials, sites, eggs,
               blessings (cartas da era), routes (Estrada Real), ports (Entrepostos); relief, hills, terra, water,
               ranges, massif, settled, wonderSpan, villageCore (regra pura ou só aparência, sem save)
src/themes/    temas como dados: types.ts (o esquema comentado de tudo que um tema escolhe), themes.ts (THEMES,
               themeById), um arquivo por tema, progress.ts (casas de cada era)
src/render/    world.ts (cena, sombra, blocos, pools, quedas, filas), skyDriver.ts (hora, estação, clima, luz do céu), tileContext.ts (como montar a peça naquele lugar), tileBuilder.ts (buildTile: monta UMA peça),
               lib.ts e kits/*.ts (geometria dos kits), materials.ts (TSL, uniformes U), post.ts, life.ts (o que anda),
               pool.ts, chunk.ts, liveTile.ts, propLayer.ts, groundMap/seaMap/riverMap, cameraRig, gpu.ts, retire.ts
src/ui/        HUD e telas; módulos puros testados: save, record, tipText, guide, follow, marks, daily, secrets,
               fieldbook, toasts, volume, keyCells, storage, frameBoard
src/video/     foto e vídeo (gravação, filme da partida, codificador, MP4 escrito à mão)
src/audio.ts   sons sintetizados (WebAudio): música, efeitos e ambiente em grupos com eco próprio e um limitador
src/main.ts    fluxo da partida, telas e botões, salvamento, parâmetros de URL
src/quality.ts, src/bench.ts  qualidade gráfica e Auto; medições ?bench e ?perf (o resto do main.ts sai aos poucos: docs/DIVIDAS.md)
src/autoplay.ts  jogada automática (?auto, ?stress, ?demo)
src/debugHooks.ts  ganchos window.__* (gancho novo entra aqui, não no main.ts)
tests/         oráculos e cenários em Node; tests/bench/ é a bancada das regras de encaixe
scripts/       test.mjs, smoke, capturas, carga, compare, scene-sync, pwa, plugins do Vite (PWA, licenças)
```

**Fluxo de uma jogada:** `main.ts` chama `Game.place(q, r)`, que chama `Board.place` e devolve o `PlaceResult` (pontos, encaixes, interações, missões). Depois, `World.placeAnimated`: o `World` chama `buildTile(edges, seed, theme, opts)`, que devolve o chão e a lista de decorações. Quando a peça pousa, o chão vai para o bloco estático da região (8×8 peças), as decorações para os pools instanciados (um por chave de kit) e o que se move para o `Life`. Na virada de era, `Lib.setEra` troca a geometria das casas e o `World` retarga os pools delas (`Pool.retarget`): nada é reconstruído. Arquivo por arquivo em `docs/MAPA.md`.

## Invariantes: não quebre

A regra de cada uma; por extenso, com o porquê e as armadilhas, em `docs/INVARIANTES.md` (leia a do assunto antes de mexer).

1. **`src/core` é puro e determinístico.** Nada de three.js, DOM ou `Math.random`. A única exceção é `Game.bestMove`, de propósito.
2. **A sequência de peças depende só da semente, do índice e das peças especiais liberadas.** Só a presença da missão depende do estado da partida.
3. **A aparência de uma peça depende só de `(edges, def.seed, theme, opts)`.** `buildTile` usa `mulberry32(seed)`, então fantasma, queda e mapa mostram a mesma peça. Sorteio novo usa um gerador à parte (`seed ^ constante`), depois dos que já existem, para não mexer no resto da peça. `Math.random` no render só em efeito passageiro.
4. **Rotação:** na lógica `out[(i + rot) % 6] = base[i]`; no render `rotation.y = -rot · π/3`; a borda `i` encosta no vizinho `DIRS[i]` e o lado oposto é `(i + 3) % 6`. Mude os três juntos ou nenhum.
5. **Rio e estrada são estritos** (`isStrict`): só encostam neles mesmos. Os 4 terrenos comuns aceitam qualquer vizinho, mas só pontuam quando iguais; as interações pontuam pares diferentes.
6. **Saves:** formato `{ v, seed, rulesId, mode, moves, undone, score, specials, voyage?, sessionId? }` (`SAVE_VERSION` 17, `src/ui/save.ts`), em `localStorage` com o prefixo `retalhos.`, refeito pelo replay (`replayGame`, `src/core/replay.ts`) e conferido contra a pontuação. O `sessionId` opcional identifica a partida para atualizar seus totais se ela for encerrada de novo. O replay corre numa partida à parte e só troca a do jogo quando tudo fecha. **Mudou o replay (regra, pontuação, geração de peças, `DAILY_RULES`, as `rules` de um tema)? Aumente `SAVE_VERSION` e rode `npm run saves -- grava`**: `tests/save.ts` diz em que jogada mudou. Link de outra partida não apaga a que está em andamento (`heldSave`). Backup, progresso, recordes e o tema do save: `docs/INVARIANTES.md`.
7. **Os testes têm oráculos independentes.** Ao mudar a pontuação, reimplemente a regra no oráculo de `tests/logic.ts`; nunca faça o oráculo chamar o código que ele testa.
8. **Tema é só dado.** Nada de `if (theme.id === '...')` no render: crie ou parametrize um kit ou um campo de `Theme` (`docs/MECANISMOS.md`).
9. **Materiais em TSL** (three r186, importado sempre de `three/webgpu` e `three/tsl`): nada de `onBeforeCompile` nem GLSL; o mesmo nó compila para WebGPU e WebGL2. Limite de 8 buffers de vértice do WebGPU: a matriz da instância vai sempre por atributo e o kit intercala os seus num buffer só (`instGeometry`, sempre numa `KitMesh`); atributo de instância novo pede conta (`tests/vbuf.ts`, `?vbuf`). Use `iColor`, nunca `mesh.instanceColor`. Quem desloca vértice ajusta também `positionPrevious` (senão o TRAA deixa rastro). Ruído ou partícula que anda com o vento lê `U.windDrift`, nunca `wind` × `time`. Uniformes, água, costura de cor, névoa, nuvens e sombra de contato em `docs/INVARIANTES.md`.
10. **Blocos estáticos e o mapa do chão só crescem durante a jogada.** As Encostas refazem a peça vizinha. No desfazer incremental, permitido por `retainsGround`, a peça desfeita sai, as faixas livres são reaproveitadas e o chão e as luzes são recompostos na ordem do replay (`rec.paint` e `rec.houseLights`). Pools indexados pela chave do kit; chave terminada em `~` é a metade fina das plantas (quem consulta geometria tira o `~`). Árvores, pedras, serras e plantações têm versão leve de longe (`Lib.farGeo`, trocada por `Pool.retarget`); as árvores de miniatura emprestam só as de perto a lotes à parte (`CloseTrees.syncTrees`). **Malha que sai da cena com o jogo aberto vai para `retire(malha)`** (`src/render/retire.ts`, dispose adiado): sem o dispose ela fica presa ao material; com o dispose na hora o programa de shader é recompilado. Vale para `Pool`, `Chunk` (inclusive quando `Chunk.remove` esvazia o bloco e ele é descartado), `PropLayer`, `LiveTile` e classe nova que crie malha; o smoke confere (`REBUILD`).
11. **Construções internas não pontuam.** Pontos de interação vêm só de `synergy.ts` × `Rules.synergyPoints`.
12. **Parâmetros de URL e valores salvos são validados** contra listas fixas (`pickQ`, `Object.hasOwn`); parâmetro numérico passa por `numQ(nome, mín, máx)`. A prévia publicada só recebe o hash, pela lista fixa do `main.ts`.
13. **O mundo anda pelo `dt` do `World.tick`** (já multiplicado por `timeScale`) ou por `U.time`; nunca `performance.now()` nem o `time` do TSL, porque o vídeo é desenhado quadro a quadro e a foto congela o mundo. Câmera, fantasma e troca de hora seguem o tempo real (`realDt`; a luz para com a foto pausada). Efeito de jogada que o vídeo também mostra vai em `World.placeFx`.
14. **Easter eggs: a partida decide a peça, o relógio só enfeita.** Gatilho de peça sai só do índice, das bordas e da semente (o `EggTracker` os refaz no replay); gatilho de hora ou data só toca evento, céu e som, fora do save.
15. **O nível da casa sai só da semente** (`levelAt`, `core/relief.ts`): a emenda não depende da ordem das jogadas e nada vai no save. No Relevo e na Terra a altura é da peça e vale como regra (`tileProfile`, `Board.check` com alturas, degraus, águas que descem, nascentes escondidas): mudança que altere o replay desses modos pede `SAVE_VERSION` novo. Relevo fluido, saias, cachoeiras e o fantasma fiel em `docs/INVARIANTES.md`.

**Sistemas com regra própria** (`docs/SISTEMAS.md`): as **Encostas** (relevo suave de toda peça, só aparência; rode `npm run scene` ao mexer em `rebakeHill`, `bake`, `drainLiving`, `FallLayer` ou `syncTrees`), a **Paisagem viva** (estágios 0 a 3 pelo tabuleiro final, nunca pela ordem das jogadas), a **Terra contínua** (oráculo próprio e bancada: `npm run terra:bancada -- 100`), o **tabuleiro vivo** (gente, barcos, carroças e rebanhos com destino: `town.ts`, `walkGrid.ts`, `traffic.ts`; `?vida=base` volta), as **Obras no tempo** (`works.ts`: a peça gravada chega à forma final em até 27 s, só aparência; `?obra=base` volta), o **enquadramento automático** (D54) e a **interface calma** (além do placar, no máximo um cartão; nunca esconda o que é preciso para jogar: placar, pilha, desfazer).

## Orçamento de desempenho

- **Os tetos que valem são os do smoke** (`BUDGET` em `scripts/smoke.mjs`, grupo `orcamento`): 61 peças na Alta, 300 peças na Alta (mapa inteiro e de perto) e na Baixa, e o tamanho do pacote. Cada rodada imprime a medida e a porcentagem do teto; mudança que justifique o custo sobe o teto no mesmo commit, com o porquê. No pacote, antes de subir, procure o que tirar (`node scripts/tamanho.mjs`).
- **Regra prática:** uma mudança visual não sobe triângulos ou draw calls em mais de ~10% sem justificativa escrita no commit.
- Referência (22/12/2026, WebGL2 por software, Holanda, Zen com a Paisagem viva): 300 peças na Alta, mapa inteiro, 179 draw calls, 1,54 milhão de triângulos (1,63 em 30/12), 126 MB de memória JS (30/12) e 60 programas; de perto, 4,08 milhões de triângulos no quadro que refaz a sombra (26/12, com as casas da rua nas 40 mais próximas, `?casas=base` volta); em 30/12, 4,05 milhões com a sombra mais leve (`?sombra=base` volta). Pacote de 3,38 MB (1,17 MB comprimido), 30/12.
- GPU real: a RTX 3060 do Roger (`docs/propostas/otimizacao/BENCH.md`, D5 abaixo). Níveis de qualidade, Auto, resolução dinâmica, economia de quadros, sombra guardada e aquecimento de shaders em `docs/DESEMPENHO.md`; a receita de uma medida é a skill `medir-desempenho`.

## Temas, kits e regras

- O que um tema pode escolher está comentado em `src/themes/types.ts`; os mecanismos opcionais, com a API e onde rodam, em `docs/MECANISMOS.md`. Campo ausente = o tema sai exatamente como saía.
- As receitas são skills do projeto: `novo-tema`, `novo-kit` (casa, árvore, cultura, bicho, segredo esculpido) e `mudar-regra` (pontuação, interação nova, `SAVE_VERSION`).
- Mudança de regra se mede antes no laboratório (`npm run regras`), semente a semente contra a base. Regra ou pontuação que mude o placar de um modo é decisão do Roger (abaixo).

## Skills e ferramentas de agente

- **O `AGENTS.md` vence qualquer skill**, venha ela do projeto, de um plugin ou da conta de quem roda o agente. Onde a skill mandar o contrário de uma invariante ou destas regras, siga este arquivo e diga isso no relatório.
- **Skills do projeto** (`.claude/skills/`; só a descrição entra no contexto, e elas carregam também nas threads de projeto):
  - as nossas: `novo-tema`, `novo-kit`, `mudar-regra`, `conferir-visual` e `medir-desempenho`. Receita que muda (comando novo, teste novo) muda na skill no mesmo commit;
  - de terceiros: seis `threejs-*`, `frontend-design`, `puzzle`, `procedural-gen`, `audio-design` e `web-game-playtest`, cada uma com a nota "Neste projeto (Retalhos)"; origem, versão e como atualizar em `.claude/skills/README.md`. Skill nova de fora entra uma a uma, lida antes, por PR.
- **Geração paga fica desligada.** Nada de gerador de modelo 3D, imagem ou áudio por IA (Tripo, Gemini, ElevenLabs e parecidos), nem chave de API no repositório ou no ambiente.
- **Merge e PR (D2 da auditoria, decisão do Roger em 11/12/2026):** a `main` só muda por merge de PR, nunca por push. Quem escreve o PR não aprova o próprio trabalho: o merge sai depois que um **agente revisor** o aprova, com a revisão postada no PR e a CI verde. O Roger também faz merge quando quiser.
  - **Autor:** trabalha na própria branch, envia e abre o PR **em rascunho**, com o que mudou, como foi conferido e o que ficou de fora. Nunca envia para a `main`, nunca força o push e nunca faz commit ou merge com a `main` local como branch atual (atualizar a `main` local com `--ff-only` vale).
  - **Revisor:** um agente de contexto limpo (subagente ou outra thread), que lê o diff inteiro sem a conclusão do autor e usa as skills `code-review` e `security-review` (em mudança visual, olha também as capturas). Confere as invariantes deste arquivo (replay e `SAVE_VERSION`, `src/core` puro, tema como dado, orçamentos do smoke), teste novo ou atualizado para o que mudou, nenhum teste pulado ou desligado, documentação junto do código, nenhum segredo nem dado pessoal.
  - **A revisão vai no PR**, como comentário ou revisão do GitHub: o que foi lido, o que foi conferido, os achados e o veredito ("aprovado" ou "pede mudanças"), com o rodapé de agente. Achado que pede mudança volta ao autor e passa por revisão nova.
  - **Merge** só com o veredito "aprovado" no PR, o `check` da CI verde no último commit (e o fluxo `Cena`, quando ele roda no PR: fica fora do ruleset por ser longo, mas vermelho nele é defeito) e sem conflito: o PR sai do rascunho e entra por squash. O ruleset da `main` (D1, que o Roger liga nas configurações do repositório) exige o `check` verde e recusa force-push e exclusão; enquanto ele não estiver ligado, quem confere a CI verde é o revisor. Depois do merge, confira que a publicação saiu (fluxo "Páginas": `porteiro`, `build` e `deploy`).
  - **Fica com o Roger, mesmo aprovado:** mudança que contrarie uma decisão registrada dele ou que decida o que ele reservou para si: regra de pontuação ou de peças que mude o placar de um modo, tema que entra ou sai, opção ligada por padrão sem pedido dele (`?quadro`, por exemplo), arquivo de arte, licença. O PR fica pronto, com a revisão, e o pedido vai a ele.
  - **A trava local** (`permissions.deny` do `.claude/settings.json` e o gancho `.claude/hooks/guard-main.mjs`, que só carregam na sessão aberta na raiz do repositório) continua recusando o merge de PR, o push para a `main`, o commit e o merge na `main` local e o PR fora de rascunho: numa sessão dessas o merge fica com o Roger ou com uma thread de projeto. Mudar a trava é decisão do Roger; ao mexer no gancho, rode `node scripts/guard-main.test.mjs`. É uma cerca contra o descuido, não uma barreira de segurança.
- **Superpowers** (plugin da conta do Roger, não do repositório): de `finishing-a-development-branch` só valem "enviar a branch e abrir PR" (sempre em rascunho) e "manter a branch"; "merge local na base" nunca, e descartar trabalho só com o Roger pedindo. Especificação e plano de `brainstorming` e `writing-plans` vão em `docs/propostas/<etapa>/`, em português; numa sessão sem ninguém para responder, não pare em pergunta: decida, siga e anote a suposição no `RELATORIO.md`. Em `test-driven-development`, o teste de regra é o oráculo independente (invariante 7).
- **Servidores MCP de navegador** (`.mcp.json` → `scripts/mcp.mjs`: `playwright` e `chrome-devtools`, versão fixa, perfil descartável, telemetria desligada). **Nunca ligue um deles a um Chrome com conta logada** (`--autoConnect`, `--browserUrl`, `--wsEndpoint`, `--cdp-endpoint`, `--extension`): é o navegador isolado ou nada. Servem para investigar ao vivo e não substituem smoke, `shot.mjs` nem `compare`. Uso e versão nova em `docs/TESTES.md`.
- **Navegador no computador do Roger (D5, decisão dele em 11/12/2026):** as threads podem abrir o jogo no **navegador isolado do aplicativo do Claude** no computador dele (as ferramentas `Claude_Browser`), só para medir (`#bench`, `#gpu`, `#debug`) e tirar capturas, no jogo publicado (`https://rbizarello-lang.github.io/Dorf/`, que recebe os hashes da lista fixa do `main.ts`). Nunca o Chrome dele (Claude in Chrome), nunca um site com conta dele logada, nada além do jogo. A placa é a RTX 3060. A medida entra em `docs/propostas/otimizacao/BENCH.md` ou no relatório da frente, com a placa, o navegador e a data. Todo PR de visual ou de desempenho ganha essa medida no jogo publicado logo depois do merge.
- **Blender MCP** roda só no computador do Roger e não entra no `.mcp.json`.
- **Onde isto vale:** `settings.json`, ganchos e `.mcp.json` do repositório só carregam quando a sessão abre na raiz dele (terminal, aplicativo, sessão na nuvem deste repositório). Numa thread de projeto do claude.ai o repositório entra como pasta adicional: este arquivo e as skills de `.claude/skills/` carregam (as skills, só na sessão que começa depois de elas estarem na pasta), mas a trava, os ganchos e os servidores MCP não. Lá as regras acima valem pelo texto e o `npm install` é à mão.

## Estado atual e próximos passos

- **Pendente:** medir em GPU real mapas grandes, Baixa e Média, placa integrada e celular (a referência RTX 3060 de 61 peças está em `BENCH.md`); os kits de fidelidade histórica que faltam (`docs/TEMAS.md`, fim); bandeiras (`docs/VIABILIDADE.md` §12); as folgas de otimização conhecidas (`docs/VIABILIDADE.md` §5 e `docs/propostas/otimizacao/PLANO.md`).
- **Histórico:** as versões e o que cada uma trouxe estão em `docs/VIABILIDADE.md` (Apêndice A) e `docs/IDEIAS_AOE.md`; cada frente de dezembro de 2026, em `docs/propostas/`.
- **Publicação:** o GitHub Pages (`.github/workflows/pages.yml`) publica o `dist/` da `main` só depois que a CI dela passa: o job `porteiro` exige CI verde, sobre a `main` deste repositório, com o commit ainda na ponta. A página muda uns 15 minutos depois do merge. O `base` do Vite fica em `'./'` de propósito. Detalhes em `docs/TESTES.md`.

## Ensaios do tabuleiro

Experimentos de computador. Use `?mesa=clara` para ajustar a leitura e o enquadramento inicial da Maquete (`&enquadra=0` mantém a câmera). `?jardins=vivos` ativa as variantes de vilas, plantas e tulipas. `?blocos=faixas` recorta também por faixa. `?preparo=zoom` reserva o outro nível de detalhe. `?lotes=talhoes` regionaliza tulipas permanentes e `?lotes=verdes` estende a divisão aos cultivos e à vegetação baixa. Combine as opções com `&`. No toque e sem chaves os ensaios ficam desligados. Já são padrão no computador, desde 21/12/2026, a água com vértices compartilhados (`?agua=base` volta) e o recorte justo de cada bloco (`?blocos=base` volta).

A seleção em `src/render/boardClarity.ts` usa listas fixas e é lida na abertura. Recarregue a página ao comparar o mesmo mapa.
