# Comandos, CI e verificação visual

> Parte do manual dos agentes que fica fora do `AGENTS.md` (ponto 10 da auditoria, dezembro de 2026): lida sob demanda. O resumo e as regras que valem em toda sessão estão no `AGENTS.md`; a skill `conferir-visual` (`.claude/skills/`) é a receita de uma revisão visual.

## Comandos

```bash
npm install          # Node >= 22.12 (ver .nvmrc)
npm run dev          # servidor de desenvolvimento (Vite)
npm run check        # typecheck + knip + testes + build: rode antes de todo commit
npm run typecheck    # tsc --noEmit
npm run knip         # exports e tipos exportados sem uso fora do próprio arquivo (knip, config em knip.json; entradas: o index.html e o vite.config que o knip acha sozinho, mais tests e scripts). Falhou? Tire o `export` do que só o próprio arquivo usa, ou apague o que ninguém usa
npm test             # roda os testes em paralelo (`scripts/test.mjs`, um processo por teste, saída na ordem da lista; arquivo de `tests/` que não está na lista `ALL` nem em `OUTSIDE` (os que ficam de fora, cada um com o motivo) faz o `npm test` falhar, para teste novo não ficar órfão; `npm test -- hills living` roda só esses e `TEST_JOBS=1` volta à série; o `logic` reparte as próprias partidas em até 4 processos e soma os totais, `LOGIC_JOBS=1` o deixa num só e a saída é a mesma): 600 partidas simuladas com oráculos independentes, cenários sintéticos, legibilidade das cores (tests/legibility.ts; à noite, com a luz de `NIGHT_DEEP`, os terrenos precisam de ΔE ≥ metade do dia e ≥ 2,3 em valor absoluto), vídeo/câmera/nível por placa (tests/video.ts) e os gatilhos dos easter eggs (tests/eggs.ts); `tests/ground-mesh.ts` confere o chão compacto dos blocos
npm run terra:bancada -- 100   # Terra contínua, bancada × jogo: o guloso da bancada (tests/bench/rules/terra.ts) joga e o `Game` do modo `terra` refaz as mesmas jogadas; compara pontos, peças e cada termo da regra (entra no `npm test` com 16 partidas)
npm run terra:perf   # custo da Terra contínua com 300 peças (clone, prévia, `rankMoves`, `bestMove`, `patchField`) ao lado do Clássico e do Relevo
npm run terra:risco -- cauda 1 500 | abuso 1 500 | abuso2 1 40   # riscos da Terra na bancada (cauda dos pontos de uma jogada; jogador que abusa da peça de volta); imprime uma linha JSON por partida
npm run bench -- terra 100   # bancada de testes de encaixe (tests/bench/, ver o cabeçalho do run.ts): joga regras de encaixe sem gráficos e mede travamento, riqueza de decisão, profundidade e equilíbrio. Não entra no check
npm run balance      # painel de equilíbrio (tests/balance.ts): média, p10/p50/p90 e origem dos pontos, por modo e por tema. Não entra no check. `npm run balance -- 40` muda o tamanho da amostra (padrão 80). Meta dos Exploradores: o jogador "caça sítios" acha os 10 em pelo menos 50% das partidas (linha "todos os sítios"); o guloso puro não mira sítios e fica bem abaixo, de propósito
npm run regras       # laboratório de regras (tests/regras-lab.ts): partidas inteiras com jogadores de força crescente (aleatório, guloso, pontos, peças, economia, planejador, explorador; no Entrepostos, mercador e mercador-apressado, com `--carta-rio=` e `--frete=`); mede peças ganhas por origem, missões por tipo, perfeitos por vizinhas e riqueza de decisão. `--regras='{"closedTiles":2}'` testa uma variação de `Rules` sem mexer no código; opções no cabeçalho do arquivo. Não entra no check. Plano e dados em `docs/propostas/regras/`
npm run cpu          # CPU de montar uma peça (buildTile) no Relevo e no Clássico (`npm run cpu -- 120 classico`), com soma de verificação da geometria: confere que uma otimização não mexe na peça. Fora do check (mede tempo)
npm run saves        # o teste dos saves sozinho (tests/save.ts, também no `npm test`); `npm run saves -- grava` regrava os saves de exemplo de tests/saves.json, só depois de aumentar `SAVE_VERSION`
npm run build        # dist/index.html (arquivo único)
npm run smoke        # depois do build: abre o jogo em WebGPU e WebGL2 e falha com erro no console
node scripts/pwa.mjs http://127.0.0.1:4173/   # depois do build e com o dist servido: service worker, offline, manifesto, exportar/importar (no contêiner sem GPU, com `EXTRA='&webgl'`; vale também para o `weather.mjs`)
node scripts/artifact.mjs   # depois do build: dist/artifact/retalhos.html (formato de página publicável)
node scripts/memoria.mjs    # depois do build e com o dist servido: memória JS de 300 peças depois da coleta de lixo e a origem dos vetores vivos (num build sem minificar a origem sai legível; ver o cabeçalho)
node scripts/shaders.mjs    # idem: programas de shader compilados até poder jogar, por nível (o que segura a abertura e dá soluço na 1ª aparição de um kit)
node scripts/modelos.mjs kenney=<pasta> quaternius=<pasta> fazenda=<pasta> kaykit=<pasta>   # piloto de modelos prontos: converte os modelos da lista `MODELOS` do script (acervos CC0, fora do repositório) e grava `src/render/kits/modelos.data.ts`; com `--cores` só lista triângulos, tamanho e cores de cada um
```

## A CI e o smoke

No Windows, o SwiftShader pode iniciar o Chrome em WebGL2 mesmo no teste que exige WebGPU. Para usar a placa do computador nos dois caminhos, defina `DORF_GPU_REAL=1` e aponte `CHROMIUM_PATH` para o executável. Rode `npm run smoke` e `npm run scene` normalmente. O navegador usa um perfil isolado. Os limites e verificações de backend permanecem iguais. A CI continua usando SwiftShader por padrão.

A CI (`.github/workflows/ci.yml`) roda em todo pull request e em todo push na `main`, em jobs paralelos (ponto 6 da auditoria, dezembro de 2026): `testes` (typecheck, knip, `npm test`, o teste da trava local `scripts/guard-main.test.mjs` e o build) e `smoke`, uma matriz de três grupos (`SMOKE_GROUP` = `webgpu`, `webgl2` e `orcamento`, cada um no seu runner e com o seu build); servindo o `dist`, o grupo `orcamento` também roda o `scripts/pwa.mjs` e o `webgpu`, o `scripts/weather.mjs`. O job `check` só junta os resultados e passa quando os dois passaram: é o nome que o ruleset da `main` exige, então job novo entra no `needs` dele. Um push novo no mesmo PR cancela a rodada anterior; na `main` cada push roda até o fim. O teste de cena (`npm run scene`, ~20 min por software; ver Encostas em `docs/SISTEMAS.md`) fica num fluxo à parte, `.github/workflows/cena.yml`, em três fatias paralelas (`SCENE_SHARD=i/n`): roda nos pull requests que mexem no jogo (`src/`, `index.html`, `vite.config.ts`, as dependências) e em todo push na `main`, fora do `check` (não segura o merge), e o revisor olha o resultado dele junto com o `check`. O `npm run smoke` (`scripts/smoke.mjs`) abre o build no Chromium em WebGPU e em WebGL2, deixa a IA pôr 12 peças em Baixa e falha com qualquer erro no console. Também abre Alta e Ultra nos dois backends (8 peças) e tem um caso `ao-vivo` que troca a qualidade (Baixa, Alta, Ultra, Média) e a hora (dia até a noite) com a partida aberta. O caso `buffers-de-vertice` (61 peças na Alta) confere também os **orçamentos de desempenho** (`BUDGET` em `scripts/smoke.mjs`: programas de shader, draw calls, triângulos, instâncias, triângulos e bytes de chão por peça, memória JS depois da coleta, cortes do chão compacto e os KB que os lotes da vida mandam à GPU por quadro), e os casos `orcamento-300-alta` e `orcamento-300-baixa` os do mapa de 300 peças (`?stress=300`), na Alta também com a câmera de perto no miolo; o tamanho do `dist/index.html`, cru e comprimido, também tem teto. Cada rodada imprime a medida e a porcentagem do teto, e o smoke falha acima dele; mudança que justifique o custo sobe o teto no mesmo commit, com o porquê. O caso `buffers-de-vertice` também refaz o mapa 3 vezes (`window.__rebuildScene`, `REBUILD` em `scripts/smoke.mjs`) e falha se a memória JS ou os programas de shader crescerem além do teto: é o que pega malha que fica presa depois de uma reconstrução (desfazer, partida nova, tema). Antes dos casos, o smoke confere que o `dist/index.html` leva o aviso de licença do three.js. Nos dois fluxos as ações estão presas ao commit, com a versão no comentário, e o Dependabot (`.github/dependabot.yml`) propõe as atualizações uma vez por semana; o `three` fica fora das automáticas (trocar de versão é uma etapa de trabalho). `node scripts/smoke.mjs <trecho>` roda só os casos com esse trecho no nome e `SMOKE_GROUP=webgl2` só os de um grupo (os casos com orçamento ficam no `orcamento`); filtro que não casa com nenhum caso falha (antes saía com 0 e parecia verde). Rode o mesmo localmente depois do build quando mexer em `src/render/` ou no `main.ts`. No Claude Code na web, o hook `.claude/hooks/session-start.sh` roda `npm install` no início da sessão.


## Verificação visual (Playwright, sem GPU)

Teste de lógica não pega erro visual. **Depois de qualquer mudança em `src/render/`, gere as capturas e olhe as imagens.**

```bash
npm run build
(cd dist && python3 -m http.server 4173) &
SHOTS=vale,noite,interacoes node scripts/screenshots.mjs   # grava docs/screens/<nome>.png e imprime estatísticas e erros do console
RUNS=300:high node scripts/stress.mjs                      # tabela de desempenho
```

- **Navegador:** `scripts/browser.mjs` procura o Chromium nesta ordem:
  1. a variável `CHROMIUM_PATH`;
  2. `/opt/pw-browsers/chromium`, que existe nos contêineres do Claude Code;
  3. o Chromium do Playwright. Se não houver nenhum, instale com `npx playwright-core install chromium`.
- **Renderização por software (SwiftShader):** o FPS medido assim não vale nada. Compare triângulos, draw calls e CPU por quadro.
- **WebGPU sem GPU:** `scripts/browser.mjs` liga o WebGPU do SwiftShader com `--enable-features=Vulkan --use-vulkan=swiftshader` (sem o Vulkan, o canvas perde o dispositivo). Acrescente `&webgl` à URL para conferir o caminho WebGL2; os dois precisam funcionar.
- **Captura avulsa:** `node scripts/shot.mjs <pasta> "nome=query" ...` grava fora de `docs/screens` (ex.: `"rio=theme=egito&seed=4&auto=32&zoom=4&focus=4"`). Com `?seed=`, o `?auto=` monta sempre o mesmo tabuleiro, e as capturas ficam comparáveis.
- **Servidor em outra porta:** `shot.mjs`, `screenshots.mjs` e `compare.mjs` leem `BASE` (padrão `http://127.0.0.1:4173/`). Em `screenshots.mjs`, a URL passada como argumento tem precedência.
- **Prontidão da captura:** `shot.mjs` e `screenshots.mjs` aguardam novos desenhos do mapa depois da tela de abertura. A checagem usa [`window.__visualState`](GANCHOS.md) para verificar a fila e as quedas de peças, a pose de câmera, o nível de detalhe das árvores, a qualidade, a resolução e a iluminação. Por padrão, são oito amostras de quadros novos sem mudanças relevantes. Água, vento e clima de passagem continuam animados.
  - `shot.mjs` aceita `W`, `H` e `DSF` para janela e densidade, `WAIT` para a espera mínima em ms (9.000 por padrão) e `VISUAL_TIMEOUT` para o prazo da checagem. O prazo padrão é 90.000 ms, 600.000 ms no Cinema, com pelo menos 30.000 ms de folga acima de `WAIT`. Em `screenshots.mjs`, a espera mínima é definida por vista.
  - `VISUAL_MODE=animada` em `shot.mjs` permite quedas e movimento do fantasma durante a espera por câmera e luz. As etapas da animação do comércio em `screenshots.mjs` também usam esse modo. `VISUAL_MODE=cronometrada` em `shot.mjs` captura após `WAIT`, sem verificar estabilidade.
  - `estavel` confirma os sinais de prontidão. Em builds antigos com apenas `__stats`, `limitado` gera o PNG com aviso após duas atualizações compatíveis, usando os sinais disponíveis. `cronometrada` registra a espera por tempo. `timeout` e `indisponivel` pulam o PNG e deixam código de saída 1.
  - O diagnóstico JSON inclui URL, janela, densidade, `captured`, `ready` (estado, tempo, amostras, último retrato e motivos), estatísticas e mensagens coletadas do navegador. Em capturas avulsas sai em `<nome>.png.json`, junto do PNG. Para `docs/screens/<nome>.png`, sai em `.cache/screens-metadata/<nome>.png.json`, fora do Git. Consulte `captured` em reexecuções, pois um PNG de uma rodada anterior pode continuar na pasta.
- **Separação ilha × entorno (`scripts/separacao.mjs`, A1 da direção de arte):** `node scripts/separacao.mjs <pasta> "nome=query" ...` captura como o `shot.mjs` (mesmo `BASE`, `W`, `H`, `DSF`, `WAIT`), esconde a interface e mede o L* médio da ilha (máscara pelo gancho `__isle`) menos o do entorno, sem uma faixa de 6 px em volta da ilha; negativo = entorno mais claro. A conta fica em `scripts/separacao.py` (Pillow e numpy). Receita do critério da A1: `webgl&seed=11&auto=45&quality=high&time=day` (e `golden`, `night`), 1440×860; o build de antes precisa ter o gancho (ele entrou com a A1).
- **Antes e depois (`npm run compare`):** grava 6 vistas fixas (vale de dia, Egito ao entardecer, noite, zoom aberto, rio de perto, vila de perto; semente fixa e `timescale=0.001`) e mede a diferença por pixel, decodificando os PNGs no próprio Chromium. Roda à mão, fora da CI e do `check` (o SwiftShader varia).
  1. na `main`, com o build servido: `npm run compare -- grava .cache/compare/ref` (sem `?quality=` vale o Auto, que no SwiftShader é a Baixa; `QUALITY=high` confere a Alta, `QUALITY=medium` a Média);
  2. com a sua mudança buildada: `npm run compare -- confere .cache/compare/ref` (ou `compara <pastaA> <pastaB>` para duas pastas já gravadas).
  - Por captura imprime a % de pixels com diferença acima de `CH` (padrão 12 de 255 em algum canal) e a diferença média, e falha (código 1) acima de `TOL_PCT` (0,5%) ou `TOL_MEAN` (0,5). Duas rodadas seguidas do mesmo build dão no máximo ~0,11% e média ~0,05. Grava `diff-<nome>.png` (diferença ×4 em vermelho) na pasta B.
  - As referências ficam em `.cache/compare/` (já ignorada pelo git): 6 PNGs de 1440×860 são pesados e dependem da máquina, então não vão para o repositório. Mudança visual intencional dá diferença acima da tolerância: confira as imagens `diff-*` e as capturas.
- **Capturas:** só faça commit das PNGs de `docs/screens/` quando a mudança visual for intencional. Se gerou capturas apenas para conferir, desfaça com `git checkout docs/screens/`.
- **Rede:** o Chromium tenta acessar domínios do Google. Em ambiente com proxy, essas falhas de conexão são esperadas e inofensivas.


## Servidores MCP de navegador

**Servidores MCP de navegador** (`.mcp.json`, que chama `scripts/mcp.mjs`): `playwright` (navegar, clicar, avaliar script, capturar) e `chrome-devtools` (console, rede, traço de desempenho, heap).
- Sobem com versão fixa (`PACKAGES` em `scripts/mcp.mjs`), perfil descartável e telemetria desligada. **Nunca ligue um deles a um Chrome com conta logada** (`--autoConnect`, `--browserUrl` e `--wsEndpoint` no `chrome-devtools`; `--cdp-endpoint` e `--extension` no `playwright`): é o navegador isolado ou nada.
- No contêiner usam o Chromium de `/opt/pw-browsers/chromium` sem tela e com SwiftShader; no computador, o Chrome instalado, com janela e GPU de verdade. `CHROMIUM_PATH`, `MCP_HEADLESS=0|1` e `MCP_GPU=software|real` mudam isso.
- Uso: sirva o build (`npm run build` e `(cd dist && python3 -m http.server 4173) &`) e abra com os ganchos de depuração (`?seed=7&auto=24&debug`; `window.__stats`). Por software, acrescente `&webgl` se o WebGPU do SwiftShader perder o dispositivo, dê `timeout: 60000` à primeira navegação do `chrome-devtools` e não confie no FPS. O que eles gravam fica em `.cache/mcp/`.
- Não substituem `npm run smoke`, `scripts/shot.mjs` nem `npm run compare`, que são os conferes repetíveis: servem para investigar ao vivo. Os dois juntos custam uns 13 mil tokens de contexto só na lista de ferramentas.
- Versão nova: mude `PACKAGES`, leia o que mudou no pacote (ele roda com acesso ao navegador) e confira que as opções de telemetria ainda existem.

## Publicação (GitHub Pages)

O GitHub Pages (`.github/workflows/pages.yml`) publica o `dist/` da `main` em `https://rbizarello-lang.github.io/Dorf/`, e só depois que a CI da `main` passa: o fluxo é disparado pelo fim da CI (`workflow_run`) e o job `porteiro` só deixa publicar se ela terminou verde, rodou sobre a `main` deste repositório e o commit testado ainda é a ponta da `main` (com vários merges seguidos, só o último é publicado). A página muda uns 15 minutos depois do merge; CI vermelha ou cancelada não publica nada. O disparo manual republica a ponta da `main`, e só com CI verde para o mesmo commit. O arquivo só vale na versão que está na `main`: mudança nele não é exercitada no pull request. O ambiente `github-pages` precisa incluir a branch `main` nas regras de deploy. O `base` do Vite fica em `'./'` de propósito, para o arquivo único funcionar nesse caminho. `scripts/artifact.mjs` continua gerando a página sem as tags de documento, para outro formato.

## Ensaios do tabuleiro no computador

Após o build, execute `JARDINS=1 npm run scene` para combinar jardins, água indexada, mesa clara e blocos justos. No PowerShell defina a variável de ambiente antes do comando. Confira as divisas com `node scripts/river-seams.mjs --jardins --agua-indexada`. O teste `zoom-standby` verifica as listas permitidas, a reserva de instâncias e os lotes. Veja também [lacunas de cobertura](propostas/retalhos-fluxo/PENDENCIAS.md).
