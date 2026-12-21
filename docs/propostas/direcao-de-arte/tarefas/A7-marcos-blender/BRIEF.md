# A7. Marcos modelados no Blender e exportados para código (decisão 6)

> **Nota de 21/12/2026:** a A7 entrou na main pelos geradores do Blender portados para TypeScript (`src/render/kits/marcos*.ts`, conferidos com `node scripts/marcos.mjs confere`), não pelo `scripts/modelos.mjs`, que saiu com o piloto `?modelos` (#276). Para mudar um marco: Blender, porta para o `.ts`, `scripts/marcos.mjs confere` e `grava`.

> **Executor (divisão de 18/12):** Astra, no Blender do computador do Roger. O Claude prepara as medidas e a exportação para `.ts`. Antes de codificar, abra o PR com um plano curto: o que fica do protótipo, o que se reescreve e por quê (os protótipos são ensaios; aproveitá-los é decisão nova).

**Objetivo.** O Roger escolheu modelar os marcos de cada tema (a torre, o moinho, o campanário, a igreja de madeira) no Blender, com o Astra, e embutir a geometria no código. Formas mais ricas que as esculpidas em código, sem arquivo de arte no repositório. Começar pelos cinco temas cujo marco está abaixo de 1,6 × a casa mais alta: Inverno, Holanda, Provença, Nova Inglaterra e Capadócia.

**O Blender roda no computador do Roger** (o Blender MCP está lá e não entra no `.mcp.json`). A modelagem pode começar já, sem PR. A ligação no jogo depende de A6 (altura mínima e regra da vila).

**Como a forma entra no jogo (o caminho já existe).**
1. **Fonte em texto, de preferência:** um script Python do Blender versionado em `scripts/blender/` que gera a malha (recomendação do relatório de elementos 3D, seção 4: a fonte continua revisável). Malha esculpida à mão também vale, mas o `.blend` e o `.glb` ficam fora do repositório, em `/mnt/project-files/dorf-direcao-de-arte/ASTRA/entregas/A7/`.
2. Exporte `.glb` com cor por material (sem textura, sem esqueleto).
3. Converta com `scripts/modelos.mjs` (lê `.glb`, põe o pé no chão, escala, simplifica por grade, grava posição de 16 bits, cor por vértice e índices em base64; guarda nome e sha256 da origem). Acrescente um acervo próprio do projeto na tabela `ACERVOS`. `primary` marca a cor que o tema troca; `glow` lista as cores que acendem à noite.
4. O kit sai por `modeloGeometry` (`src/render/kits/modelos.ts`) e entra no tema como dado (invariante 8). Hoje os modelos só entram com `?modelos`; os marcos novos entram atrás de uma chave própria até o Roger ver, e depois viram padrão nesses temas.
Leia `docs/SISTEMAS.md`, seção "Modelos prontos", e a skill `novo-kit`.

**Regras de forma.**
- Esculpido, nunca blocos empilhados (o Roger recusou o "estilo Lego"). Estilo do jogo: diorama, cor chapada por material, silhueta legível de longe.
- Tamanho de monumento: pelo menos 1,6 × a casa mais alta do tema na era 3, de preferência mais.
- Fiel à época e ao lugar de cada tema (`docs/TEMAS.md`, `docs/propostas/arquitetura/`).

**Orçamento.** Kit de destaque de 1 a 6 mil triângulos; acima de 500, versão leve de longe (`far` na lista do script, `Lib.farGeos`); `tests/modelos.ts` tem tetos de tamanho (`MAX_KB`, `MAX_TOTAL`): quem acrescenta sobe o teto no mesmo commit, com o porquê; o pacote tem folga de ~375 KB até o teto do smoke.

**Critério de pronto.** Os cinco marcos no jogo, atrás da chave; capturas de perto e na vista de jogo, de dia e à noite (janelas que acendem); smoke e `tests/modelos.ts` verdes; o Roger aprova cada um na RTX 3060. Depois, os outros quatro temas, se ele quiser.

## Correção de 16/12: como medir o "1,6 ×"

Os dois conjuntos de números (avaliação e relatório) se reproduzem; usavam definições diferentes (`referencias/estudo-1612/CORRECOES-numeros.md`). **Meça contra a casa mais alta possível da última era** (teto do sorteio de altura). Nessa conta: Inverno 0,71; Holanda 0,97 (moinho; a kerk dá 1,41); Provença 1,02; Nova Inglaterra 1,17; Capadócia 1,29; Egito 1,34; Brasil 1,61; Alpes 1,63; Oriente 1,85. **Egito também fica abaixo da meta** nessa leitura: entra na lista, depois dos cinco. Com a Paisagem viva no estágio 3 as casas ganham mais 20% a 40% de altura: o marco precisa de folga para isso. Os marcos secundários (pombal, escola) também ficam abaixo das casas. Tabela completa em `marcos-por-era.json`.
