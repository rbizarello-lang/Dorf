# Skills do projeto

As receitas do próprio projeto e as skills de terceiros escolhidas para o Retalhos. O Claude Code as carrega sozinho quando a sessão abre na raiz do repositório e também nas threads de projeto (só a descrição entra no contexto até a skill ser usada); outros agentes podem ler o `SKILL.md` direto.

**O `AGENTS.md` vence qualquer skill.** `tests/agents.ts` confere o frontmatter de cada uma (o `name` igual ao da pasta, a descrição de 40 a 1024 caracteres) e que toda pasta daqui está nesta página.

## As nossas

Receitas do Retalhos que saíram do `AGENTS.md` (ponto 10 da auditoria, dezembro de 2026). São deste repositório: quando a receita muda (comando novo, teste novo, decisão nova do Roger), a skill muda no mesmo commit.

| Skill | Quando usar |
|---|---|
| `novo-tema` | criar uma paisagem ou refazer a identidade de um tema; os testes que cobram todo tema |
| `novo-kit` | desenhar em código casa, árvore, cultura, bicho, marco, enfeite, luz de rua ou segredo esculpido |
| `mudar-regra` | regra, pontuação, peças, interações, modos: laboratório, oráculo, `SAVE_VERSION`, saves de exemplo |
| `conferir-visual` | revisão visual sem GPU: capturas antes e depois, pranchas, `?valor`, `?silhueta`, `compare` |
| `medir-desempenho` | orçamentos do smoke, contagens por software e `#bench` em GPU real (D5) |

## De terceiros

Cada `SKILL.md` de terceiros começa com uma nota "Neste projeto (Retalhos)" dizendo o que muda aqui. Abaixo da nota o texto é o original, sem mudanças. No `web-game-playtest`, o `scripts/playtest.mjs` tem três linhas mudadas para usar o `playwright-core` e o navegador do projeto (`scripts/browser.mjs`), cada uma com o aviso "mudado no Retalhos".

| Skill | Para que serve aqui | Origem |
|---|---|---|
| `threejs-game-director` | porta de entrada: decide qual das outras `threejs-*` usar e em que ordem | threejs-game-skills |
| `threejs-gameplay-systems` | laço de jogo, sensação de resposta, câmera, entrada, salvamento | threejs-game-skills |
| `threejs-aaa-graphics-builder` | crítica de direção de arte, luz, materiais, placar de qualidade visual | threejs-game-skills |
| `threejs-game-ui-designer` | HUD, menus, telas de fim, toque, texto que cabe | threejs-game-skills |
| `threejs-debug-profiler` | tela preta, erros de render, perfil de quadro, vazamentos | threejs-game-skills |
| `threejs-qa-release` | passe de QA antes de entregar, build e publicação estática | threejs-game-skills |
| `frontend-design` | direção visual da interface (tipografia, cor, composição) sem cara de modelo pronto | anthropics/skills |
| `puzzle` | desenho de puzzle: regra, dificuldade, desfazer, dica, validação | gamedev-skills |
| `procedural-gen` | geração procedural: semente, ruído, determinismo, restrições | gamedev-skills |
| `audio-design` | desenho de som: camadas, mixagem, variação, ambiente | gamedev-skills |
| `web-game-playtest` | jogar um trecho com clique, toque e tecla de verdade e conferir placar, pilha, erros e capturas | gamedev-skills |

## Origem e versão

| Pacote | Repositório | Commit | Licença |
|---|---|---|---|
| threejs-game-skills | `majidmanzarpour/threejs-game-skills` | `8cbda8b` (2026-11-27) | MIT (`LICENSE-threejs-game-skills.txt`) |
| frontend-design | `anthropics/skills`, pasta `skills/frontend-design` | `e4bb5d9` (2026-11-16) | Apache 2.0 (`frontend-design/LICENSE.txt`) |
| gamedev-skills | `gamedev-skills/awesome-gamedev-agent-skills` | `07bce98` (2026-12-28) | Apache 2.0 (`LICENSE-gamedev-skills.txt`, `NOTICE-gamedev-skills.txt`) |

## O que ficou de fora, e por quê

- **Geração paga de arte e áudio:** `threejs-3d-generator` (Tripo), `threejs-image-generator` (Gemini) e `threejs-audio-generator` (ElevenLabs), com o script que procura as chaves. O jogo não tem arquivos de arte nem de som: tudo é gerado em código. Decisão do Roger; não traga de volta sem ele.
- **`threejs-aaa-vfx-builder`:** fica para testar depois. O kit é em GLSL com `EffectComposer`, e o jogo usa `WebGPURenderer` com TSL.
- **Scripts e o projeto-modelo do threejs-game-skills** (`create_threejs_game.py`, `inspect-threejs-canvas.mjs`, `check_evidence.py`, a pasta `threejs-vite-game`): criam outro jogo ou supõem ganchos que este não tem. O projeto já tem os seus (`npm run check`, `npm run smoke`, `scripts/shot.mjs`, `npm run compare`).
- **O resto do gamedev-skills** (82 skills em 28/12/2026, relidas nessa data; vieram quatro):
  - *Outros motores* (47: Godot, Unity, Unreal, Roblox, Phaser, PixiJS, Bevy e outros) e *outros gêneros* (8: tiro, plataforma, RPG, cartas e outros): não se aplicam.
  - *three.js e shader:* `threejs-scene-setup` e `threejs-materials-lighting` partem do `WebGLRenderer`, `shader-programming` ensina GLSL, o contrário da invariante 9, e `threejs-gltf-loading` carrega modelo pronto, que o jogo não usa.
  - *Já cobertas:* `game-feel`, `camera-systems`, `game-ui-ux` e `performance-optimization` pelas `threejs-*`; `game-visuals` pela `threejs-aaa-graphics-builder` e pela `conferir-visual`; `save-systems` pelo replay e pelo `SAVE_VERSION` (invariante 6); `game-docs` pelo `docs/` e pelo `tests/agents.ts`.
  - *Fora do que o jogo é:* `create-game-assets` (arte gerada ou comprada), `dialogue-systems`, `game-ai`, `ai-behavior-trees-utility-ai`, `physics-tuning`, `level-design`, `input-systems` (controle e remapeamento de teclas).
  - *Fluxos:* `game-loop` constrói e refaz o jogo sozinha, em passes, sem a revisão e os PRs daqui; `prototype-fast` e `game-jam` são para jogo novo.
  - *Guardadas para quando houver a decisão:* `itch-publish` e `steam-publish`, só se o Roger resolver publicar nessas lojas.
- **Catálogos grandes e listas de "N skills".** Cada skill ocupa contexto de toda sessão só com a descrição: entra a que alguém vai usar.

## Como atualizar ou acrescentar

1. Copie a pasta da skill do repositório de origem, num commit fixo, e anote o commit na tabela acima.
2. Leia o `SKILL.md` inteiro antes. Não traga scripts que rodam sozinhos, pedem chave ou instalam dependência.
3. Reponha a nota "Neste projeto (Retalhos)" logo abaixo do cabeçalho e ajuste-a se a skill mudou.
4. Mantenha o arquivo de licença do pacote nesta pasta.
5. PR em rascunho, com revisão de agente e CI verde, como todo PR (`AGENTS.md`, "Merge e PR").

As regras de uso de skills, do Superpowers e dos servidores MCP estão no `AGENTS.md`, seção "Skills e ferramentas de agente".
