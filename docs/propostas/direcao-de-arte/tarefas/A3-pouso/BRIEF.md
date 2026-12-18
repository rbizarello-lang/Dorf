# A3. Pouso da peça com peso e som no contato (proposta 2)

> **Executor (divisão de 18/12):** Claude. O Astra refina (um olhar, um ajuste) só se quiser, pela `CAIXA.md`. Antes de codificar, abra o PR com um plano curto: o que fica do protótipo, o que se reescreve e por quê (os protótipos são ensaios; aproveitá-los é decisão nova).

**Objetivo.** Hoje o som e as faíscas saem no clique e a peça toca o chão 0,16 s depois. Dar peso ao gesto central do jogo: a peça sobe um pouco, cai, afunda e volta; som, faíscas e halo no instante do contato; as copas vizinhas balançam uma vez. Na direção do "movimento calmo" que o Roger pediu.

**Arquivos:** `src/render/world.ts` (`tick`, queda em `:5481-5538`, `const fall = 0.16` em `:5491`, que também ancora andaime, obras e o `bake`), `src/render/fx.ts`, `src/render/materials.ts` (uniforme do balanço único), `src/audio.ts`. **No `main.ts`** (`announce` em `:1701`, `sfx.place` e `sfx.land` em `:1703-1705`): exponha em `world.ts` um aviso de contato da peça e ligue o som a ele, no mesmo PR.

**Hoje no código.** Anel e poeira já saem no contato (`world.ts:5504-5505`); o que sai no clique é o som, as faíscas e o halo (`placeFx`, `:4661-4713`). O vídeo chama `placeAnimated` e `placeFx` por evento (`src/video/render.ts:94-97`).

**Protótipo de referência (`prototipo/`, `?movimento=1`).**
- **Aproveitar:** `stepDropNew` (subida de 0,07 s, queda de 0,2 s, contato em 0,27 s, achatamento 0,09, quique com período 0,34 s), `dustRing` (poeira do contorno do hexágono), o balanço único das copas por `U.ripple`.
- **Reescrever:** o som sai por `window.setTimeout(0,27 s / timescale)` lendo a URL: fora do `dt` do mundo (invariante 13) e não serve ao vídeo. O som tem de sair do `World` no contato. `landPush` entra em `treeSway`, `crownSway` e `cropBend` e é compilado sempre, mesmo desligado: só compile com a chave ou meça o custo. Estado de módulo (`moveNew`) e casts `(d as {prevTT?: number})` saem.
- **Cuidar:** jogada desfeita ou mapa reconstruído antes do contato não pode perder nem duplicar o efeito; movimento reduzido sem achatamento e sem a espera.

**Lacunas a fechar.** A espera entre o clique e o contato sobe de 0,16 s para 0,27 s: é uma troca. Meça com o Roger qual espera ele aceita (a antecipação de 0,07 s pode sair).

**Critério de pronto.** Som e efeitos no mesmo quadro do contato (diferença de no máximo um quadro), conferido com `seekDrops`; teste da pose por instante; o vídeo da partida mostra o pouso igual; smoke verde, programas dentro da faixa; o Roger aprova o ritmo vendo rodar na RTX 3060.
