# A9. Ampliação nítida na qualidade Média (proposta 10)

> **Executor (divisão de 18/12):** Claude. O Astra refina (um olhar, um ajuste) só se quiser, pela `CAIXA.md`. Antes de codificar, abra o PR com um plano curto: o que fica do protótipo, o que se reescreve e por quê (os protótipos são ensaios; aproveitá-los é decisão nova).

**Objetivo.** Quando a máquina não dá conta, a resolução dinâmica desenha menor e o navegador estica: a 60% do lado sobra 27% do detalhe. Ampliar com o FSR 1 (`three/addons/tsl/display/FSR1Node.js`, já no three r186), que devolveu 76% no protótipo. É a imagem de quem joga em notebook sem placa dedicada.

**Por último:** o ganho só existe se o FSR custar menos que desenhar mais pixels, e isso só se mede numa placa integrada. A RTX 3060 não serve para essa prova. Peça ao Roger uma máquina com placa integrada (ou um celular) antes de abrir o PR.

**Arquivos:** `src/render/post.ts` (Média: `{ ao:0, gi:false, …, aa:'msaa' }` em `:52`), `src/render/dynres.ts` (`RES_STEPS = [1, 0.9, 0.8, 0.7, 0.6]`), `src/render/world.ts` (`resize`, `:1547-1551`, hoje `setPixelRatio(dpr × resScale)`). A ligação no `adaptQuality` do `main.ts` (`:2436-2447`) entra no mesmo PR.

**O problema de fundo.** A resolução dinâmica reduz o próprio buffer de desenho, e o FSR 1 dimensiona a saída pelo buffer. Para funcionar, o pixel ratio fica fixo e a escala vai para o passe da cena (`scenePass.setResolutionScale`).

**Protótipo de referência (`prototipo/`, `?escala` e `?up=fsr`).** Já faz isso: `setResolutionScale`, alvo em resolução baixa, `fsr1(low, 0.25)` depois do MSAA. **Reescrever:** a escala vem fixa da URL lida em `world.ts`; falta ligar à `DynRes`; `rebuildPost` refaz o pós inteiro (precisa trocar a escala sem recompilar); foto e vídeo (`setFixedSize`). O TAAU e o `?altamais` que vêm no mesmo diff não fazem parte desta tarefa.

**Critério de pronto.** Detalhe a 60% com FSR ≥ 70% da imagem cheia (mesma medida do relatório); trocar a escala ao vivo não recompila (smoke `REBUILD`); programas de shader na faixa; medida em placa integrada mostrando que o FSR a 60% custa menos que a resolução cheia.

## Atualização de 16/12: o caso real é 4K

Na tela 4K do Roger a Média desenha 1920×1080 e o navegador estica 2× (o maior fator do FSR 1), e a Alta sob a resolução dinâmica cai de 90% a 60% do lado (último degrau 2304×1296). Cubra os dois casos e confira em 3840×2160. A medida de detalhe da nota 4K não se compara à do relatório. Ninguém mediu a Alta em 4K na RTX 3060: a primeira medida sugerida é `#bench` em 3840×2160. Detalhes em `../../referencias/estudo-1612/monitor-4k/NOTA.md`.
