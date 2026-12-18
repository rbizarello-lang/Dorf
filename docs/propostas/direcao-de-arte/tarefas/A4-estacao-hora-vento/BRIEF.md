# A4. Estação e hora em fusão lenta, e um vento só (proposta 7 e ideia sem protótipo)

> **Executor (divisão de 18/12):** Claude. O Astra refina (um olhar, um ajuste) só se quiser, pela `CAIXA.md`. Antes de codificar, abra o PR com um plano curto: o que fica do protótipo, o que se reescreve e por quê (os protótipos são ensaios; aproveitá-los é decisão nova).

**Objetivo.** Hoje a estação troca num quadro e a hora em ~1,9 s. Fazer a estação caminhar em ~5 s (copas, chão, neve, palha dos canteiros) e a hora em ~8 s com entrada e saída suaves, para os estados do meio, que são os mais bonitos, aparecerem. Junto, um campo de vento único: hoje há quatro velocidades diferentes entre árvores, plantações, água e nuvens.

**Arquivos:** `src/render/world.ts` (`applySeason` em `:1174-1193`, `stepSky` em `:1394`, `tick`), `src/render/materials.ts` (`seasonFoliage` em `:597-611`, `snowOn`, chão em `:1168-1205`, flores), `src/render/lib.ts` (`restCrop`), `src/render/clouds.ts` (vento das nuvens).

**Hoje no código.** `U.season` é inteiro 0 a 3 e `seasonFoliage` mede distância linear (`abs(U.season)`, `abs(U.season-2)`): interpolar do inverno para a primavera passaria pelo outono. `U.bandRest.w` (palha das tulipas) é 0 ou 1. A hora usa `1 - exp(-dt*1,6)`, sem entrada suave. **Só Holanda e Brasil trocam de estação**; os outros sete temas fixam a estação, então a fusão da estação só aparece nesses dois. O vento lento de 05/12 usa `U.windDrift` (PR #210): o vento único parte dele.

**Protótipo de referência (`prototipo/`, rodada 1 de movimento).**
- **Aproveitar:** o relógio do mundo (`this.time`, `SEASON_TAU = 5`, congela na foto e no vídeo) e a regra de pular a animação quando o salto passa de uma peça ou o `dt` passa de 30.
- **Reescrever:** a mistura circular só vale para a primavera (`min(|s|,|s−4|)`); outono e inverno seguem lineares. `U.seasonStd`, `bandRest`, a cor da folha e a do chão trocam duro no meio (`k = 0,5`). `seasonVals` cria `THREE.Color` e `Vector4` a cada quadro (lixo por quadro). `Math.round(U.season.value) % 4` na fumaça e nas molas.
- **Falta no protótipo:** a hora de 8 s não está no diff (só ganchos).

**Lacunas a fechar.** Mistura circular em todas as estações (uma uniforme de mistura nova ou distância circular); palha dos canteiros como quantidade; regra de quando não animar (carregar partida, desfazer pelo `undoTo` do #236, recomeçar), com teste puro; efeito na economia de quadros (a hora em movimento mantém a cena acordada por mais tempo, ver `docs/DESEMPENHO.md`).

**Critério de pronto.** Nenhum salto visível no meio da troca, conferido em quadros fixos (ganchos de estação) e em movimento na RTX 3060; carregar e desfazer não animam (teste); sem alocação por quadro; a economia de quadros volta a dormir no fim da troca; o vento único conferido com minutos de mundo, sem acelerar com a sessão.

## Atualização de 16/12: o vento ganhou inventário, protótipo e critério

Leia `prototipo-1612/BRIEF-complemento.md` antes de começar a parte do vento. Resumo:
- **Dois defeitos achados:** nuvens, sombra de nuvem e bruma andam contra as rajadas do chão (`cloudDrift` só pelo tempo em `materials.ts`, bruma com o sinal trocado em `atmosphere.ts`; conferido na `main`); as frentes de copa e de plantação mudam de velocidade com a distância ao centro e chegam a inverter além de 37 unidades (`vento-tabela.json`).
- **Protótipo `?vento=1`** (`prototipo-1612/prototipo.diff`, aplica sobre o da A11; os dois juntos em `prototipo-a11-e-a4-junto.diff`, base `a68b592` + `d209473`): copas e plantações seguem a mesma mancha de rajada do chão (`gustAt`), nuvens e bruma a favor do vento.
- **Reescrever:** o parâmetro entra pela lista fixa do `main.ts` (`pickQ`), não por `params.get(...) === '1'` solto. Conferir a leitura de textura no vértice em WebGPU na RTX 3060, o `positionPrevious` (TRAA), as nuvens altas de `clouds.ts`.
- **Critério:** ângulo entre cada camada e `U.wind` abaixo de 10° em 0, 60, 300, 600 e 1.200 s e a 0, 10, 20 e 35 unidades do centro; velocidade varia menos de 5% entre o centro e 35 unidades; igual em 0 e 1.200 s; `?vento=0` igual à base (`npm run compare`, 0,5%); chamadas e triângulos iguais; 4K conferido.
- **Ritmo:** o Roger decide vendo rodar na placa dele (a mancha dá uma rajada a cada 6 a 12 s por copa, mais calmo que hoje nas plantações; estimativa sem movimento).
