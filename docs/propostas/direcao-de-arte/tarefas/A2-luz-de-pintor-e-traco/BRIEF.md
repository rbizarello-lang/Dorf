# A2. Testar a luz de pintor e o traço mais fino (decisão 4: "testar antes")

> **Executor (divisão de 18/12):** Claude faz o protótipo atrás de chave; o Roger decide vendo na RTX 3060. O Astra refina se quiser. Antes de codificar, abra o PR com um plano curto: o que fica do protótipo, o que se reescreve e por quê (os protótipos são ensaios; aproveitá-los é decisão nova).

**Objetivo.** O Roger quer ver rodando antes de decidir. Preparar dois ajustes de estilo para ele comparar na RTX 3060, sem virar padrão:
- **Luz de pintor:** luz um pouco mais quente e sombra mais fria e neutra (hoje a sombra puxa para o amarelo).
- **Traço fino:** o traço de tinta mais fino e na cor do objeto, em vez de preto.

**Depende de:** A1 (mesmos arquivos). Pode entrar como chave extra no PR de A1 ou num PR logo depois. Se a mesa de ajuste (C1) já estiver publicada, exponha os dois controles nela.

**Arquivos:** `src/render/world.ts` (luz), `src/render/post.ts` (traço `ink`).

**Protótipo de referência.** No conjunto (`../A1-mar-e-entorno/prototipo/rodada-3_prototipo-junto.diff`), as chaves `pintor` e `traco` de `?arte=`: `pintor` = elevação −14, chave 1,15, preenchimento 0,8, sol `#ffc98a` a 0,35, céu `#8fb0e6` a 0,35; `traco` = `P.inkW` 0,5 e `P.inkTint` 0,6. Em `prototipo/` estão o relatório da imagem final (seção 4, `?traco=fino`) e o de luz e cor. Os valores são palpite por software.

**Entrega.**
1. Duas chaves de URL (validadas no `main.ts`, no mesmo PR) e, se possível, réguas na mesa.
2. Uma prancha para o Roger: Holanda, Provença e Oriente, de perto e na vista de jogo, de dia e na hora dourada, cada uma com e sem cada ajuste. Grave em `/mnt/project-files/dorf-direcao-de-arte/ASTRA/entregas/A2/`.
3. O Roger decide. Só depois disso algum dos dois vira padrão, num PR próprio.

**Pronto quando:** a prancha e as chaves estão prontas e o Roger respondeu.

## Atualização de 16/12: traço em 4K

O monitor do Roger é 4K. Hoje o traço tem `w = max(2, round(altura / 360))`: 2 px em 860 linhas e 6 px em 2160. O protótipo `traco-4k/prototipo-traco-4k.diff` põe o divisor numa uniforme (`P.inkDiv`) e um gancho `?traco=240..1080` (`?traco=540` dá 4 px em 4K); a prancha `4k-traco-6-e-4.jpg` mostra os dois. Para o teste do Roger, inclua a espessura do traço em 4K entre as opções. **Reescrever:** o protótipo valida o número à mão; use `numQ('traco', 240, 1080)` no `main.ts` (invariante 12). Some ao relatório o custo do pós por megapixel e a conta para 8,29 MP.
