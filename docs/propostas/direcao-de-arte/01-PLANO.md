# Plano de execução da direção de arte do Retalhos

> **18/12: a divisão mudou e a ordem foi readequada.** Quem executa cada tarefa está em `03-NOVA-DIVISAO.md`, que vale por cima das seções "Quem é dono de cada arquivo" e "Tarefas do Astra" abaixo. As readequações de 18/12 estão na seção logo a seguir.

## Readequações de 18/12

Avaliação do plano em execução, feita a pedido do Roger em 18/12 e adotada pela coordenação do projeto. Motivo: a `main` estava parada em `d209473` desde 16/12, com doze PRs em rascunho, quatro deles do Claude empilhados sobre a fila do Astra, e o quadro de fim (que o Roger mandou deixar por último) já ia na segunda rodada.

1. **A fase 0 fecha antes de tudo.** A fila #236 → #237 → #246 → #241 → #247 entra na `main` (A0, agora com o Claude) antes de qualquer trabalho visual novo; só depois os PRs #243, #244, #245 e #248 são atualizados sobre a `main` integrada.
2. **Quadro de fim congelado até a fase 5** (decisão 5 do Roger: "por último"). O #245 e o #248 ficam em rascunho, sem rodada nova.
3. **Em série onde os arquivos se cruzam.** Com o Claude executando quase todas as tarefas, threads paralelas no mesmo arquivo colidem. Ordem: A1 e A2 (`materials.ts`, `post.ts`, `world.ts`), depois A5 (`post.ts`); A4 e depois A12 (vento); A3, A6 e A8 podem correr em paralelo depois da fase 0, cada uma avisando os arquivos que toca.
4. **O Roger escolhe vendo.** O critério de cada tarefa (separação em L*, contraste, orçamento) continua, mas o sucesso para o Roger é o jogo estonteante na tela 4K dele. A cada fase, uma página de comparação com capturas 4K de antes e depois por tema; as decisões visuais pendentes (ritmo do vento da A4, onda da A11, luz de pintor e traço da A2, estilo do quadro) vão juntas num cartão só.
5. **Protótipo é ensaio.** Aproveitar um protótipo (`?arte`, `?cresce`, `?vento` e os outros) é decisão nova: cada PR abre com um plano curto dizendo o que fica, o que se reescreve e por quê.
6. **O plano mora no repositório** (`docs/propostas/direcao-de-arte/`), como pede o `AGENTS.md`; a pasta do Astra no projeto guarda os protótipos, as referências e a caixa.

16/12/2026. Plano montado a partir das respostas do Roger de 16/12 às sete decisões da proposta de direção de arte e da avaliação de 15/12. Vale para o Claude (threads de projeto, contêiner sem GPU) e para o Astra (no computador do Roger, com a RTX 3060).

## As decisões do Roger (16/12)

| Nº | Assunto | Resposta do Roger | Como entra no plano |
|---|---|---|---|
| 1 | Onde mora a mesa de ajuste | "Endereço separado" (confirmado depois da explicação) | Build separado de ferramentas, publicado num endereço próprio; o jogo comum não leva a mesa (tarefa C1). |
| 2 | Foco na ilha no Cinema e na Alta | "Nos dois" | A5 aplica o foco no Cinema e no desfoque de miniatura da Alta. |
| 3 | Fontes embutidas | "Embutir" | C2 embute Caprasimo e Nunito (só os caracteres usados) com o aviso de licença OFL. |
| 4 | Luz de pintor e traço mais fino | "Testar antes" | A2 prepara a comparação na RTX 3060; o Roger decide vendo rodar. |
| 5 | Quadro de fim de partida | "Ok, por último" | C5, a última tarefa, começando por Oriente e Alpes. |
| 6 | Marcos fora do código | "Modelar no Blender e exportar para código, com o Astra" | A7: marcos modelados no Blender pelo Astra e embutidos como geometria em `.ts`. |
| 7 | Imagem-alvo por IA local | "Testar com o Astra" | A10: teste fora do repositório, só como referência. |
| 8 | A12 detalhes vivos (pás, fumaça e pano no vento; veleiros ao largo) | "Entra na fase 4" (16/12, cartão) | A12 na fase 4, depois da A4, junto da A11. |
| 9 | Separação ilha/entorno no material, para a Baixa receber | "Sim, no material" (16/12, cartão) | A1 põe degradê do mar e entorno seco escuro no material ou no dado do tema; no pós, só a tabela de cor. |
| Pendente | Ritmo do vento (A4) e da onda (A11) | Só vendo rodar | O Astra deixa os dois atrás de parâmetro; o Roger decide na RTX 3060. |
| Demais | Fila dos PRs, divisão, ordem, "tabuleiro que cresce" | "Seguem conforme sugestão" | Como na avaliação: o Claude revisa a fila #236, #237 e #241 antes do trabalho visual; a divisão da seção 5 da avaliação vale; o "tabuleiro que cresce" entra como A11. |

## Regras de trabalho (resumo; texto completo em 02-REGRAS.md)

- Trabalho autônomo: cada tarefa vira um PR em rascunho, numa branch própria. Merge depois que um agente revisor de contexto limpo aprova no PR e a CI (`check`) fica verde. O PR do Astra é revisado pelo Claude; o PR do Claude, por um revisor Claude de contexto limpo ou pelo Astra.
- Fica com o Roger mesmo aprovado: opção ligada por padrão que ele não pediu, mudança de placar, tema que entra ou sai, arquivo de arte, licença.
- Tudo novo entra atrás de um parâmetro de URL validado até o Roger ver na RTX 3060; depois do merge, medida no jogo publicado (`#bench`).

## Quem é dono de cada arquivo nesta rodada

> Substituída em 18/12 por `03-NOVA-DIVISAO.md`; mantida como registro.

- **Astra:** `src/render/materials.ts`, `world.ts`, `seaMap.ts`, `post.ts`, `dynres.ts`, `lib.ts`, `tileBuilder.ts`, `groundMap.ts`, `chunk.ts`, `clouds.ts`, `fx.ts`, todos os `src/render/kits/*` (inclusive os marcos novos do Blender e `modelos.data.ts`), `src/audio.ts`, `src/themes/types.ts` e todos os `src/themes/*.ts`, `scripts/smoke.mjs`, `scripts/modelos.mjs`, scripts novos do Blender.
- **Claude:** `index.html`, `src/ui/*` (`style.css`, `hud.ts`, `frameBoard.ts`, `photoFrame.ts`, `capture.ts`, `frames.ts` e arquivos novos), `src/main.ts`, `src/debugHooks.ts`, `scripts/compare.mjs`, a config nova do build de ferramentas, `knip.json`, módulo puro novo da regra da vila (`src/core/`), `scripts/licencas-plugin.mjs`.
- **Ponto de contato:** quando o Astra precisar de linhas em `main.ts` ou `debugHooks.ts` (som no contato, parâmetro de URL, `adaptQuality`, ganchos), ele expõe a função em `world.ts` e pede ao Claude, que liga as linhas num PR pequeno. Testes novos: quem escreve a tarefa escreve o teste e o acrescenta à lista `ALL` de `scripts/test.mjs` (arquivo compartilhado; conflito é só de uma linha).

## Ordem e dependências

```
Fase 0  C0 revisão da fila #236 → #237 → #241 (Claude)  ·  A0 ajustes pedidos na revisão (Astra)
        A10 teste de imagem-alvo por IA local (Astra, fora do repositório; pode correr junto)
        A7 modelagem dos marcos no Blender (Astra; só a modelagem, sem PR, pode correr junto)
Fase 1  C1 mesa e comparação perceptual (Claude)   ·  A1 mar e entorno (Astra)  ·  A2 teste de luz de pintor e traço (Astra)
Fase 2  C2 interface e fontes (Claude)  ·  C3 regra da vila (Claude)  ·  A3 pouso (Astra)  ·  A4 estação, hora e um vento só (Astra)
Fase 3  A5 foco na ilha (Astra)  ·  A6 vila, ligando C3 (Astra)  ·  A7 marcos do Blender no jogo (Astra)
Fase 4  A8 casas (Astra)  ·  A11 tabuleiro que cresce (Astra)  ·  A12 detalhes vivos (Astra, depois da A4)
Fase 5  A9 ampliação nítida na Média (Astra, quando houver placa integrada para medir)  ·  C5 quadro de fim (Claude)
O tempo todo: C4 revisão de cada PR do Astra, capturas por software e medidas de claridade (Claude)
```

- Nada visual começa antes do fim da Fase 0: as medidas da proposta foram feitas na `main` sem os PRs do Astra, e o #241 mexe nas mesmas regiões de A1, A6 e A8.
- A1 depende de A0. A6 depende de C3 e de A0. A7 (no jogo) depende de A6, porque a altura mínima do marco sai da regra da vila. A8 depende do #241 na `main`. C2 depende do #236 na `main`.
- A2 e A1 tocam os mesmos arquivos (`post.ts`, `world.ts`): A2 entra como chave extra no PR de A1 ou logo depois dele.

## Andamento (18/12)

- **Fila do Astra:** #236 → #237 → #246 → #241 → #247 em rascunho; #237, #246, #241 e #247 aprovados na revisão; o #236 espera só as duas chaves estreitas (Brasil e Nova Inglaterra), que o Claude faz. Integração com o Claude (cartão do Roger de 18/12).
- **Esperando a fila:** #243 (mesa, C1), #244 (interface e fontes, C2), #245 e #248 (quadro de fim, C5, congelado até a fase 5).
- **Medida 4K preliminar (18/12):** Alta em 3840×2160 na RTX 3060, ~36 ms por quadro (~27 qps), com o painel do navegador escondido; refazer com ele à mostra.

## Andamento (16/12, fim do dia)

- **C3 regra da vila:** na `main` (PR #242, `d209473`). A A6 já pode usar.
- **C1 mesa e comparação:** PR #243 em rascunho. **C2 interface e fontes:** PR #244 em rascunho.
- **Fila do Astra:** #236, #237 e #241 seguem em rascunho; a fase 0 (C0/A0) continua sendo o primeiro passo visual.
- **Estudo de 16/12 (rodada 3)** integrado: protótipos da A11 e da A4 (base `a68b592` + `d209473`, só `tsc` e build conferidos), proposta A12, o que a Baixa recebe de cada proposta, números corrigidos (marcos, foco, entorno) e a nota do monitor 4K. Material em `../estudo-1612/` e nas pastas de cada tarefa; pacote e SHA em `../pacotes/`.
- **Monitor 4K:** toda tarefa visual confere também em 3840×2160 de buffer (regra em `02-REGRAS.md`).

## Tarefas do Claude

| Tarefa | O que | Critério de pronto |
|---|---|---|
| C0 | Revisar #236, #237 e #241 como agente revisor (skills `code-review` e `security-review`), com a revisão postada no PR. Os padrões que esses PRs ligam sem pedido do Roger (peça rasa, talude, Floração no primeiro cartão, cores do Egito, Brasil e Nova Inglaterra) vão ao Roger num cartão. | Veredito em cada PR; merge na ordem, com CI verde; pedidos ao Roger feitos. |
| C1 | Mesa `?painel` (lil-gui do three) e inspetor num build separado de ferramentas, publicado num endereço próprio; comparação por percepção (SSIM, ΔE2000, saturação média) com limiares e código de saída. Base: `rodada-1/ferramentas/`. | O jogo comum não cresce um byte; os dois casos do relatório (1 px de deslocamento e +6% de saturação) viram teste e passam. |
| C2 | Interface costurada (barra de 7 ícones, pesponto nos 4 painéis grandes, etiqueta da próxima peça, cartaz de fim não modal) e fontes embutidas. Base: `rodada-2/r2-interface/` e `correcoes.diff`. | Barra ≤ 520 px em 1440; alvos ≥ 44 px; etiqueta com contraste ≥ 4,5:1; nada de placar, pilha ou desfazer escondido; celular sem regressão (3 botões em toque); 520×900 sem sobreposição; enquadramento automático evita a etiqueta. |
| C3 | Regra pura da vila: qual peça de cada vila (grupo de 4 peças ou mais) leva o marco, tirada do tabuleiro final (como `core/living.ts`), com oráculo independente em `tests/`. | Mesma resposta em qualquer ordem de jogadas; fantasma e peça pousada iguais; teste na lista `ALL`. |
| C4 | Revisar cada PR do Astra; capturas por software (skill `conferir-visual`) e medidas de separação e saliência com a comparação de C1. | Revisão postada em todo PR do Astra. |
| C5 | Quadro de fim de partida (pintura forte e moldura por tema, só na imagem parada), Oriente e Alpes primeiro. Base: o nó de pintura de `rodada-1/estilo-pictorico/`. | O Roger aprova o estilo de cada tema. |

## Tarefas do Astra

> Substituída em 18/12 por `03-NOVA-DIVISAO.md`; mantida como registro.

Uma por arquivo em `tarefas/`: A0 fila dos PRs, A1 mar e entorno, A2 teste de luz e traço, A3 pouso, A4 estação, hora e vento, A5 foco na ilha, A6 vila, A7 marcos no Blender, A8 casas, A9 ampliação nítida, A10 imagem-alvo por IA local, A11 tabuleiro que cresce, A12 detalhes vivos (aprovada pelo Roger em 16/12, fase 4).
