# A3. Pouso da peça: plano e relatório

Branch `claude/project-thread-uy43ez`, sobre a `main` em `f84f8e9`. Brief em `BRIEF.md`; protótipo de referência (`?movimento=1`, rodada 1 do estudo de movimento) em `/mnt/project-files/dorf-direcao-de-arte/ASTRA/tarefas/A3-pouso/prototipo/`.

## O que fica do protótipo e o que se reescreve

| Peça do protótipo | Decisão | Por quê |
|---|---|---|
| Curva `stepDropNew` (sobe 0,03 em 0,07 s, cai em 0,2 s, contato aos 0,27 s, mola de ~5% com repique de ~1%, parada em ~0,45 s) | **fica**, com uma correção | É a proposta medida. A estica de 1,2% no fim da queda voltava a 0 num quadro só no contato (uma quina de 1,2%); a mola agora parte dela (cosseno) e afunda logo depois (seno). |
| A curva dentro do `World`, com estado de módulo (`moveNew`) e casts `(d as {prevTT?})` | **reescrita** num módulo puro, `src/render/landing.ts` (`landingPose`, `landingPlant`, `contactAt`) | Sem three.js, o teste confere a pose por instante (`tests/landing.ts`). O `Drop` ganhou os campos `fx` e `seen`, tipados. |
| Som por `window.setTimeout(0,27 s / timescale)` lendo a URL | **reescrito** | Fora do `dt` do mundo (invariante 13). Agora o `World` avisa o contato (`World.onContact`) no quadro em que a peça toca o chão, e o `main.ts` toca ali todos os sons da jogada (`placeSounds`) e a vibração. O vídeo não liga o aviso. |
| `placeFx` guardado no `Drop` até o contato | **fica** | `placeFx` guarda o resultado na peça que cai e `contact()` dispara os efeitos uma vez só. |
| Desfazer ou reconstrução antes do contato | **novo** | `rebuild` e `undoTo` pegam os efeitos pendentes antes de limpar as quedas (`takePending`): saem os da peça que continua no tabuleiro (mapa refeito, mesma partida), e não os da jogada desfeita. Nunca dois. |
| `dustRing` (poeira do contorno do hexágono) | **fica** como está | Rente ao chão, mais lenta e demorada que a de antes. |
| `landPush` em `treeSway`, `crownSway` e `cropBend` | **fica**, ajustado | Lê a posição no mundo (o protótipo lia a local, errada nas peças vivas), só nas vizinhas (a própria peça já segue a mola), força 0,04 em vez de 0,06 (calmo). Entra no grafo sempre, atrás do uniforme `U.landSway` (0 com `?pouso=base` e com menos movimento): nenhum programa novo; o custo são ~15 operações por vértice nas copas e na lavoura. `positionPrevious` recebe o mesmo empurrão no instante anterior (TRAA). |
| Bando de 5 aves perto da mata | **fica**, sem `Math.random` | A vez sai da semente da peça (a mesma jogada, o mesmo bando) e não soma com a festa que já solta o bando grande (perfeito com 6, era, mar). |
| Estação em fusão, hora, janelas em onda | **fora** | São da A4 (estação, hora e vento) ou foram descartadas no estudo. |

## Chaves

- Padrão: o pouso novo.
- `?pouso=curto` (ou `#pouso=curto`): o mesmo pouso sem a antecipação; o contato vem aos 0,2 s.
- `?pouso=base` (ou `#pouso=base`): o pouso de antes (0,16 s, quique, achatamento de 8%, plantas que incham 18%), com efeitos e som no clique, para comparar no jogo publicado.
- Menos movimento: sem antecipação, sem mola, sem o balanço das vizinhas; a peça cai em 0,16 s e para.

## O que muda para quem joga

- A espera entre o clique e o contato sobe de 0,16 s para 0,27 s (0,2 s no `curto`). O texto do placar (`+12`, "Perfeito!") continua no clique; o som, a vibração, a poeira, a onda, os fios do encaixe, as faíscas, o halo, a festa da era e as descobertas saem no contato.
- A Baixa recebe tudo: a curva é CPU, a poeira são sprites e o balanço das vizinhas está no material dos kits, não no pós.

## Como foi conferido

Ver o corpo do PR (testes, smoke `pouso-webgl`, capturas antes e depois, 4K).
