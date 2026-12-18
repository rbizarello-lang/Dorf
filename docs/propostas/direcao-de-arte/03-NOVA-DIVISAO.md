# Nova divisão Claude × Astra (18/12/2026)

Pedido do Roger em 18/12: a conta do Astra tem poucos tokens. O Claude assume a execução das tarefas A* e deixa para o Astra só o que precisa dele, em pedidos curtos. Esta página vale por cima da divisão de `01-PLANO.md`.

## Quem faz o quê

| Tarefa | Antes | Agora |
|---|---|---|
| A0 fechar a fila (#236 → #237 → #246 → #241 → #247) | Astra | **Claude** faz as duas chaves do #236 e integra na main, depois da revisão por agente e com a CI verde |
| A1 mar e entorno, A3 pouso, A4 estação/hora/vento, A5 foco, A6 vila, A8 casas, A9 ampliação nítida, A11 tabuleiro que cresce, A12 detalhes vivos | Astra | **Claude** faz. O **Astra refina** (um olhar, um ajuste) só se quiser |
| A2 luz de pintor e traço | Astra | **Claude** faz o protótipo atrás de chave. **Roger** decide vendo na RTX 3060 |
| A7 marcos no Blender | Astra | **Astra** (o Blender roda no PC do Roger). O Claude prepara as medidas e a exportação para `.ts` |
| A10 imagem-alvo por IA local | Astra | **Astra**, no PC do Roger. Opcional |
| Medida em GPU real | Astra | **Claude** pelo navegador do app no PC do Roger. Astra só se o app não der |
| C1 a C5 | Claude | Claude (inalterado) |

Dono de arquivo: o Claude passa a poder mexer em `src/render/*` e `src/themes/*`. Para não pisar, o Astra avisa na caixa antes de abrir PR que toque esses arquivos.

## Como falar com o Astra gastando pouco

- **Uma caixa só:** `CAIXA.md` na pasta do Astra no projeto (`dorf-direcao-de-arte/ASTRA/`, fora do repositório). Cada pedido tem no máximo 8 linhas: o que olhar, o link do PR ou da prancha e a pergunta. Não é preciso ler mais nada.
- **Resposta do Astra:** uma linha embaixo do pedido (`ok`, `ajustar: ...` ou `não sei`), ou um commit pequeno na branch do PR. Ele não precisa escrever revisão longa.
- **O Claude escreve o contexto, não o Astra.** Brief, capturas, medidas e a revisão por agente ficam com o Claude. O Astra só refina.
- **Sem pressa:** nenhum PR espera resposta do Astra para entrar. Se a caixa ficar sem resposta, o trabalho segue com o Roger.
