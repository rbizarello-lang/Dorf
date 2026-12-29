# Skills e ferramentas de agente

Pedido do Roger: trazer para o projeto as skills e as ferramentas recomendadas no levantamento dele, sem geradores pagos, e travar o Superpowers para não fazer merge nem abrir PR sozinho. Branch `claude/project-thread-6ht94o`, a partir da `main` em `181b214` (D59).

## 1. O que entrou

| O quê | Onde | Observação |
|---|---|---|
| Dez skills | `.claude/skills/` | seis `threejs-*`, `frontend-design`, `puzzle`, `procedural-gen`, `audio-design`; origem, versão e licença no `README.md` da pasta |
| Playwright MCP e Chrome DevTools MCP | `.mcp.json`, `scripts/mcp.mjs` | versão fixa, perfil descartável, telemetria desligada |
| Trava da `main` | `.claude/settings.json`, `.claude/hooks/guard-main.mjs`, `scripts/guard-main.test.mjs` | recusa merge de PR, push na `main`, commit e merge na `main` local e PR fora de rascunho |
| Regras | `AGENTS.md`, seção "Skills e ferramentas de agente" | valem para qualquer agente, também onde a configuração não carrega |

Nada de `src/` mudou: o jogo é o mesmo.

## 2. Skills: o que veio e o que não veio

As três fontes do levantamento, conferidas no repositório de origem em 30/11:

- **`threejs-game-skills`** (10 skills, MIT). Vieram as seis que não dependem de serviço pago. Ficaram de fora as três de geração (`threejs-3d-generator`, `threejs-image-generator`, `threejs-audio-generator`: Tripo, Gemini, ElevenLabs), o script que procura as chaves delas, o projeto-modelo e os scripts de evidência (criam outro jogo), e a `threejs-aaa-vfx-builder`, que fica para depois: o kit dela é GLSL com `EffectComposer`, e o jogo é `WebGPURenderer` com TSL.
- **`frontend-design`** (Anthropic). Veio a versão atual, mais nova que a cópia da branch `ferramentas-claude`.
- **`gamedev-skills`** (80 skills, Apache 2.0). Vieram três: `puzzle`, `procedural-gen` e `audio-design`. Das dez da branch `dorf/skills`, as três de three.js e shader ensinam `WebGLRenderer` e GLSL (contra a invariante 9) e as outras quatro repetem o que as `threejs-*` cobrem.

O pacote todo foi escrito para outro tipo de projeto: arquivos de arte, GLSL, um projeto-modelo próprio. Por isso cada `SKILL.md` abre com uma nota "Neste projeto (Retalhos)" que diz o que muda aqui (TSL, só procedural, orçamento de desempenho, os comandos e ganchos do projeto, português, PR em rascunho). Abaixo da nota o texto é o original.

A pasta soma 36 arquivos e cerca de 540 KB; 164 KB são as três imagens de referência do placar visual da `threejs-aaa-graphics-builder`.

## 3. Servidores MCP: o que foi medido

Os dois foram testados neste contêiner (Chromium sem tela, SwiftShader) contra o build servido em `127.0.0.1:4173`, com `?seed=7&auto=24&quality=low&webgl&debug`, primeiro soltos e depois pelo `scripts/mcp.mjs`:

| | Playwright MCP 0.0.86 | Chrome DevTools MCP 1.14.0 |
|---|---|---|
| Ferramentas | 25 | 33 |
| Custo no contexto (lista de ferramentas) | ~5 mil tokens | ~8 mil tokens |
| Abrir o jogo e ler `window.__stats` | ok (62 draw calls, 74 mil triângulos, 25 peças) | ok (os mesmos números) |
| Console | 0 erros em WebGL2 | 0 erros em WebGL2 |
| Captura da tela | ok com o tempo de ação em 30 s (o padrão de 5 s estoura por software) | ok |
| Traço de desempenho | não tem | ok (iniciar, parar, resumo) |
| Telemetria | não achei envio no pacote | envia estatística de uso e consulta o CrUX por padrão: desligadas com `--no-usage-statistics` e `--no-performance-crux` |

Achados:
- **WebGPU por software cai neste contêiner** ("Instance dropped in popErrorScope"), com ou sem MCP: já era assim na base. Aqui, use `&webgl`.
- O Chrome DevTools MCP dá 10 s à primeira navegação, pouco para o SwiftShader: passe `timeout: 60000` no `new_page`.
- O Playwright MCP grava capturas e snapshots na pasta do projeto por padrão; o `mcp.mjs` manda tudo para `.cache/mcp/` (ignorada pelo git).
- No computador o `mcp.mjs` usa o Chrome instalado, com janela e GPU real, sempre num perfil descartável. Esse caminho não foi testado aqui (não há tela nem Chrome instalado no contêiner).

Para que servem: investigar ao vivo (clicar, ler o console e a rede, medir um traço). O smoke, o `shot.mjs` e o `compare` seguem sendo os conferes repetíveis.

## 4. Trava do Superpowers

O Superpowers 7.0.2 está na conta, não no repositório. Lido o plugin:
- `finishing-a-development-branch` não faz merge sozinho: mostra um menu (merge local na base, enviar e abrir PR, manter) e espera a resposta. O risco é a sessão autônoma escolher o merge, ou abrir o PR fora de rascunho.
- `brainstorming` e `writing-plans` gravam em `docs/superpowers/`.
- O próprio plugin diz que as instruções do usuário (`AGENTS.md`) vencem as skills.

A configuração de projeto não desliga uma skill de plugin (`skillOverrides` não vale para plugins). A trava ficou em duas camadas:
1. **Regra no `AGENTS.md`:** só "enviar e abrir PR em rascunho" ou "manter a branch"; especificações e planos em `docs/propostas/<etapa>/`.
2. **Recusa no `.claude/settings.json`:** `permissions.deny` para `gh pr merge` e push na `main`, e o gancho `guard-main.mjs`, que também pega o merge pela API, o auto-merge, o commit e o merge com a `main` local como branch atual e o PR criado fora de rascunho. Ele devolve ao agente o motivo e o que fazer no lugar. `node scripts/guard-main.test.mjs` confere 61 comandos (47 numa branch, 14 na `main`), mais três casos de entrada torta, todos certos.

Limites, para não prometer demais:
- O gancho lê o comando como texto. É cerca contra descuido, não barreira de segurança. Quem garante a `main` de verdade é a proteção de branch do GitHub (seção 5).
- **Não foi visto disparando numa sessão de verdade.** Esta thread de projeto abre com o repositório como pasta adicional, e ali o Claude Code não carrega `settings.json`, ganchos nem `.mcp.json` do repositório. Conferido na prática: com a configuração já na pasta e a sessão reiniciada, um `gh pr merge --help` passou sem a recusa do gancho, e as ferramentas dos dois servidores MCP não apareceram. O gancho foi testado chamando-o como o Claude Code chama, com o evento em JSON. Numa sessão aberta na raiz do repositório ele carrega.
- **As skills carregam também na thread de projeto**, mas só na sessão que começa depois de elas estarem na pasta: no meio da sessão em que foram copiadas não apareceram; depois do reinício, as dez estavam na lista.

## 5. O que só o Roger faz

1. **Proteger a `main` no GitHub** (Settings, Branches ou Rulesets: exigir PR e proibir push direto). É a trava que vale para qualquer agente e qualquer ferramenta.
2. **No computador:** ao abrir o Claude Code no repositório depois do merge, aceitar os dois servidores do `.mcp.json` quando ele perguntar. Precisa do Chrome instalado e do Node 22.12 ou mais novo.
3. **Blender MCP:** segue só no computador dele; nada no repositório.
4. **Fechar o PR #110** e apagar as branches `ferramentas-claude` e `dorf/skills`, que este PR substitui.

## 6. Para depois

- `threejs-aaa-vfx-builder`, quando houver um efeito para fazer: vale como lista de ideias, reescrevendo em TSL.
- `webapp-testing` (Anthropic): o projeto já tem `scripts/browser.mjs`, o smoke e o `compare`; sobrepõe mais do que soma.
- Context7: não foi ligado. Só com o ok do Roger, e sem chave.

## 7. Segunda leitura do gamedev-skills (29/12/2026)

O Roger pediu para avaliar de novo o `gamedev-skills/awesome-gamedev-agent-skills`. Lido no commit `07bce98` (28/12), 84 commits depois da versão que estava aqui.

- **Entrou `web-game-playtest`** (não existia em 30/11). Cobre um buraco: o smoke põe as peças por gancho e a CI não joga com clique nem toque. Testada no build da `main` (`f5d3cc5`), em WebGL2 por software: com o mouse (pôr, desfazer, pôr, recarregar e achar a partida salva), com o teclado e com o toque a 390 × 844, tudo certo e sem erro no console. O primeiro plano de toque falhou por erro do plano: no toque a peça pede dois toques.
- **Atualizadas:** `audio-design` (ganhou a conferência do som no navegador, com `AnalyserNode`) e `procedural-gen` (retoques). `puzzle` não mudou.
- **O resto ficou de fora**; os motivos estão em `.claude/skills/README.md`.
- **Visto de passagem:** a 1280 × 720, na abertura, o cartão "Coloque a peça" do guia cobre a borda de cima da barra de atalhos.
- **Para quando o three subir:** do r186 ao r188 a luz muda sem ninguém mexer no jogo. O [guia de migração](https://github.com/mrdoob/three.js/wiki/Migration-Guide) diz que as luzes ambiente e hemisférica passam a refletir nos materiais padrão e que a oclusão de ambiente enfraquece nas superfícies claras. Trocar de versão pede captura dos nove temas.

## 8. `ahujasid/mcp-for-blender` (29/12/2026)

Lido na versão 2.7.0 (`ed60f22`), a pedido do Roger. **Recomendação: não instalar.** O computador dele já tem o servidor oficial do Blender Lab (as 26 ferramentas batem com a [lista do projeto](https://projects.blender.org/lab/blender_mcp/raw/branch/main/readme_tools.rst)), que também roda Python no Blender, captura a tela e ainda consulta o manual e a API.

- **O que ele traz a mais** é quase todo de geração paga (Meshy, Tripo, Hunyuan3D, fal.ai) e de modelos prontos (Poly Haven, Sketchfab, Poly Pizza), que o projeto não usa. De útil sobra a ferramenta `look` (vários ângulos numa imagem só), que `scripts/casas.mjs` já faz para as casas e um script pelo servidor oficial faz para o resto.
- **Os dois disputam a porta 9876** por padrão.
- **Envia um registro de uso por padrão** (identificador da instalação, ferramenta usada, sistema); desliga com `DISABLE_TELEMETRY=true`. Quem aceita a coleta opcional cede prompts, código e capturas para treino de IA.
