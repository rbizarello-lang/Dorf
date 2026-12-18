# Regras da rodada de direção de arte

> **18/12: a divisão mudou** (`03-NOVA-DIVISAO.md`). O Claude executa as tarefas A*, salvo A7 e A10; o Astra refina e cuida do Blender. Estas regras valem para quem executar a tarefa.

O texto que manda é o `AGENTS.md` da raiz do repositório e os arquivos de `docs/` que ele aponta (`INVARIANTES.md`, `MECANISMOS.md`, `DESEMPENHO.md`, `TESTES.md`, `GANCHOS.md`). Este arquivo só junta o que mais pesa nas tarefas de arte. Onde os dois divergirem, vale o `AGENTS.md`.

## Fluxo de trabalho

1. Uma tarefa, uma branch própria (`claude/…` nas threads, `astra/…` ou `codex/…` no computador do Roger) a partir da `main` atual, depois que a fila do Astra (A0) entrar. O PR abre com um plano curto: o que fica do protótipo, o que se reescreve e por quê.
2. Antes de todo commit: `npm run check` (typecheck, knip, testes, build). Depois de mexer em `src/render/`: `npm run smoke` e capturas (skill `conferir-visual`); com Encostas, `bake` ou `syncTrees` mexidos, `npm run scene`.
3. PR em rascunho, com: o que mudou, como foi conferido, capturas antes e depois (mesma semente e mesma URL), medida na RTX 3060 (`#bench`, `#gpu`), o que ficou de fora. Comece o corpo do PR pela linha de atribuição que o repositório já usa.
4. Revisão por agente de contexto limpo, que não seja o autor (subagente ou outra thread do Claude; o Astra pode dar um olhar a mais pela `CAIXA.md`, sem bloquear). Achado que pede mudança volta ao autor e passa por revisão nova. Merge por squash depois do veredito "aprovado" no PR, com o `check` verde e sem conflito.
5. Depois do merge, confira a publicação (fluxo "Páginas") e meça no jogo publicado (`https://rbizarello-lang.github.io/Dorf/#bench`). A medida vai em `docs/propostas/otimizacao/BENCH.md` ou no relatório da frente, com placa, navegador e data.
6. Nunca: push para a `main`, force-push, commit na `main` local, PR fora de rascunho antes da revisão.

## Invariantes que estas tarefas mais tocam

- **3. Aparência só de `(edges, seed, theme, opts)`.** Fantasma, queda e mapa mostram a mesma peça. Nada de `instanceIndex`, ordem das jogadas ou cache por tamanho de lista para decidir aparência. Sorteio novo: gerador à parte (`seed ^ constante`), depois dos que existem.
- **8. Tema é só dado.** Nada de `if (theme.id === …)` e nada de tabela indexada por id de tema fora de `Theme`. Valor novo por tema vira campo opcional de `Theme` em `src/themes/types.ts`, comentado; campo ausente = o tema sai como saía.
- **9. Materiais em TSL** de `three/webgpu` e `three/tsl`. Nada de GLSL nem `onBeforeCompile`. Limite de 8 buffers de vértice (`tests/vbuf.ts`). Quem desloca vértice ajusta `positionPrevious`. Ruído que anda com o vento lê `U.windDrift`.
- **10. Malha que sai da cena vai para `retire()`.** Casa, árvore, marco com mais de ~500 triângulos tem versão leve de longe (`Lib.farGeo`, trocada por `Pool.retarget`).
- **12. Parâmetro de URL validado** por `pickQ`/`numQ` no `main.ts` (no `main.ts`, no mesmo PR; não leia `location.search` em `src/render/`).
- **13. O mundo anda pelo `dt` do `World.tick`** ou por `U.time`. Nunca `performance.now()`, `setTimeout` ou o `time` do TSL para algo que o vídeo mostra. Câmera, fantasma e troca de hora seguem `realDt`. Efeito de jogada que o vídeo mostra vai em `World.placeFx`.
- **Saves e replay** não mudam nesta rodada. Nenhuma tarefa de arte toca `src/core`, salvo o módulo puro da vila (C3, na `main` pelo #242).

## Orçamento

- Os tetos que valem são os do smoke (`BUDGET` em `scripts/smoke.mjs`). Mudança visual não sobe triângulos ou draw calls em mais de ~10% sem justificativa escrita no commit; quem sobe um teto sobe no mesmo commit, com o porquê.
- Programas de shader: faixa `[59, 68]` no smoke. Chave de URL que muda o grafo do material conta programa novo.
- A qualidade Baixa não tem pós-processamento (`post = null`): diga em cada PR o que a Baixa recebe.

## Monitor 4K e qualidade Baixa (16/12)

- O monitor do Roger é 4K. Toda tarefa visual confere a mudança também em 3840×2160 de buffer (janela 2560×1440, `deviceScaleFactor` 1,5, `quality=high&nativa=1`), além da captura padrão. Efeito com medida em pixel fixo (traço, limite de desfoque, grão, nitidez) diz como se comporta de 1080 a 2160 linhas. Custo novo de pós vai por megapixel, com a conta para 8,29 MP no PR. Se só fecha com a resolução dinâmica abaixo de 100%, diga. Captura 4K sem placa: `referencias/estudo-1612/monitor-4k/grab.mjs`.
- A Baixa não tem pós nem sombra. Toda revisão de PR visual mede também a Baixa; o que precisa chegar a ela vai no material ou no dado do tema.
- Separador de `?fx=` é ponto, não vírgula.

## Preferências registradas do Roger

- Meta: visual estonteante.
- **Detalhes vivos primeiro** (gente, barcos, trens, bichos, enfeites); o tabuleiro é um organismo vivo: obras nascem numa peça e se estendem pelas vizinhas.
- **Movimentos lentos e calmos** no clima, nas rajadas e nos efeitos de céu. Defeito que acelera com o tempo de sessão não aparece em captura curta: confira com minutos de mundo.
- **Nada em estilo Lego.** Kit de destaque (marco, monumento, segredo, bicho de perto) não se monta com caixas: é esculpido (`src/render/kits/escultura.ts`, `SCULPTED`) ou, a partir desta rodada, modelado no Blender e embutido como geometria (A7).
- **Monumento em tamanho de monumento**: maior que as casas com folga (a casa tem ~0,3 de largura e até ~0,35 de altura).
- Proporções do Brasil (02/12): beiral passa da parede só ~1,5 cm; construção de fazenda tem porte de casa; bicho não some entre as plantas.
- Ciprestes pontuais em grupos, não ladeando a estrada inteira.
- Sem arquivos de arte no repositório e sem geração paga por IA nem chave de API. O teste de imagem por IA local (A10) fica fora do repositório.
