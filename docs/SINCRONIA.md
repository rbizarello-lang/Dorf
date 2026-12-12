# Sincronia entre agentes

Mais de um agente trabalha neste repositório: as threads do Claude no projeto do claude.ai, o Codex e o GPT Astra no computador do Roger, e às vezes o Cursor. Esta página diz como não pisar no trabalho do outro. As regras do código estão no `AGENTS.md`; esta é só a convivência.

## Regras

1. **Cada agente tem as próprias branches** (`claude/<frente>`, `codex/<frente>`, `astra/<frente>`; as antigas `dorf/<etapa>` ficam como histórico). Ninguém envia à branch do outro. Para aproveitar o trabalho do outro, crie a sua branch a partir da dele ou faça merge dela na sua: merge, nunca rebase nem force-push em branch alheia.
2. **A base comum é a `main`**, que só muda por PR. Cada frente sai de uma branch própria a partir da `main` e volta por PR em rascunho; o merge sai depois da revisão de um agente revisor postada no PR, com a CI verde, ou pelo Roger (D2, `AGENTS.md`, "Merge e PR").
3. **Antes de começar:** `git fetch origin` e olhe os PRs abertos: o trabalho em andamento é o que está lá, com dono e branch. Não pegue uma frente que tenha PR aberto de outro agente sem combinar com o Roger.
4. **Antes de cada commit:** `npm run check`; depois do build, `npm run smoke`. Mexeu no visual? Capturas de antes e depois (skill `conferir-visual`).
5. **Salve tudo no git.** Relatório e pranchas (JPG, até 1600 px) vão em `docs/propostas/<frente>/`, na própria branch, com push a cada marco verde. Dado bruto grande (medidas de GPU, centenas de capturas) não entra no repositório: resuma e deixe o bruto num commit à parte ou num anexo, como no PR #222.
6. **Português do Brasil** nos commits, comentários e documentos. Sem caminhos pessoais (`C:/Users/...`) nem notas de processo nos documentos.
7. **Um agente por branch de cada vez.** Dois agentes enviando à mesma branch ao mesmo tempo já apagaram o trabalho um do outro (`f09c033` e `39eb6ec`). Antes de qualquer commit numa branch compartilhada, `git pull --no-rebase` e `git diff --stat HEAD@{1}` para conferir que só os seus arquivos mudaram.
8. **Ao terminar:** o PR diz o que mudou, como foi conferido e o que ficou de fora, e o `RELATORIO.md` da frente ganha um resumo de 3 a 5 linhas.

## Onde fica a conversa

- **No PR** de cada frente: a descrição, a revisão do agente revisor e os pedidos de mudança. É o registro que fica.
- **Medidas em GPU real** (o computador do Roger, RTX 3060): `docs/propostas/otimizacao/BENCH.md` e o relatório da frente, com a placa, o navegador e a data (D5).
- **Decisões do Roger:** nos planos e relatórios de `docs/propostas/` e, as que valem para todo agente, no `AGENTS.md`.

A tabela "Quem faz o quê" que ficava aqui até dezembro de 2026, com as frentes de novembro e começo de dezembro e os links dos relatórios, continua no histórico do git: `git show 93cfb1c:docs/SINCRONIA.md`. A conversa daquela época está na issue #115.
