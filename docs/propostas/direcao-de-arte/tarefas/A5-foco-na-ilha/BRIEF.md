# A5. Foco que acompanha a ilha, no Cinema e na Alta (proposta 5, decisão 2: "nos dois")

> **Executor (divisão de 18/12):** Claude. O Astra refina (um olhar, um ajuste) só se quiser, pela `CAIXA.md`. Antes de codificar, abra o PR com um plano curto: o que fica do protótipo, o que se reescreve e por quê (os protótipos são ensaios; aproveitá-los é decisão nova).

**Objetivo.** No Cinema (foto e vídeo), o desfoque de profundidade borra a própria ilha. Na Alta, o desfoque de miniatura tira detalhe da faixa de baixo da ilha no zoom médio. Calcular a distância de foco e a faixa nítida pelo tamanho da ilha na tela, para a ilha inteira ficar nítida e o desfoque ir para o mar e as nuvens. O Roger escolheu aplicar nos dois.

**Arquivos:** `src/render/world.ts` (perto de `:5320-5326`: hoje `P.focus = eye` e `P.focalLength = eye * lerp(0.42, 0.16, …)`, foco na distância ao alvo da câmera), `src/render/post.ts` (desfoque de miniatura por faixa, `:236-290`). A projeção da ilha na tela já existe em `src/ui/frameBoard.ts` (importe; se precisar mudar, a mudança entra no mesmo PR e passa pela mesma revisão).

**Protótipo de referência (`prototipo/`, `?foco=ilha`; também `?arte=foco` no conjunto).**
- **Aproveitar:** a conta: círculo da ilha, profundidade mais perto e mais longe na direção da câmera, foco no meio, `focalLength ≈ (zb − zf)/2 × 2,5`, folga de 3%.
- **Reescrever:** o círculo está centrado na origem, não no tabuleiro; o foco salta a cada peça (sem suavização); `arteFocoSaved` guarda e restaura `P.macro*`, o que quebra com a Maquete ligada; `__postOv` sobrescreve qualquer `P.*` todo quadro; `?escala` e `?up` lidos em `world.ts`.

**Lacunas a fechar.** Função pura do tamanho da ilha para foco e faixa, com teste; suavização (o foco não pulsa quando uma peça pousa); determinismo para o vídeo quadro a quadro (só câmera e tabuleiro, nada de relógio).

**Critério de pronto.** A ilha nítida no Cinema na vista aberta e no zoom médio da Alta (medida de detalhe por faixa, como no relatório: subir pelo menos 3 vezes nas duas faixas da ilha); de perto, igual a hoje; Média e Baixa intactas; `?foco=base` volta ao de hoje para comparar; o Roger aprova na RTX 3060.

## Correção de 16/12 (estudo da rodada 3)

- **O ponto de foco do Cinema já está certo** (`P.focus = eye`, a distância ao alvo). O que borra a ilha é a largura da faixa nítida (`P.focalLength = eye × mistura(0,42, 0,16, zoom)`), que estreita com o afastamento e ignora o tamanho da ilha. O ajuste é na largura da faixa, para cobrir a ilha inteira; o ponto de foco fica.
- **Em 4K** a miniatura da Alta borra os 12% de baixo da tela, porque o raio é fração da altura mas a troca para a meia resolução usa `BLUR_PX = 1,5` pixel fixo (`post.ts:67`). Defina a faixa em fração da altura (ou escale `BLUR_PX` com a altura) e confira de 1080 a 2160 linhas. Detalhes em `../../referencias/estudo-1612/monitor-4k/NOTA.md`.
