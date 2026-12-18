# Direção de arte (dezembro de 2026)

Plano de execução das onze propostas de direção de arte, a partir das decisões do Roger de 16/12/2026 e da nova divisão de 18/12.

| Arquivo | O que tem |
|---|---|
| `01-PLANO.md` | as decisões do Roger, as readequações de 18/12, a ordem em fases e as dependências, as tarefas C0 a C5 |
| `02-REGRAS.md` | fluxo de PR e revisão, as invariantes que estas tarefas mais tocam, orçamento, monitor 4K, qualidade Baixa e as preferências do Roger |
| `03-NOVA-DIVISAO.md` | quem executa cada tarefa desde 18/12 (vale por cima da divisão do plano) e como falar com o Astra |
| `tarefas/A<n>-…/BRIEF.md` | uma tarefa por pasta: objetivo, arquivos, o protótipo de referência, o que aproveitar e o que reescrever, lacunas, critério de pronto e o que medir na RTX 3060 |

**O que fica fora do repositório.** Os protótipos (diffs), as pranchas, as medidas guardadas, o relatório original, a avaliação de 15/12 e a caixa de pedidos ao Astra ficam na pasta do projeto `dorf-direcao-de-arte/ASTRA/` (no contêiner das threads, `/mnt/project-files/dorf-direcao-de-arte/ASTRA/`). Os caminhos relativos dos briefs (`prototipo/`, `referencias/`, `entregas/`, `../estudo-1612/`) apontam para lá. Nenhum diff de protótipo entra como está; cada brief diz o que aproveitar.

**Quando mudar.** O plano e os briefs mudam junto do trabalho: tarefa que termina, divisão que muda ou decisão nova do Roger entram aqui no mesmo PR, e a cópia da pasta do projeto é atualizada para ficar igual.
