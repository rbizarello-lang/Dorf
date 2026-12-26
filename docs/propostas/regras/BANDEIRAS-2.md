# Bandeiras, segunda medida: de onde a bandeira nasce (26/12/2026)

A [primeira medida](BANDEIRAS.md) achou a bandeira boa para quem planeja e **rara**: 1 a 2,5 por partida, e uma em cada cinco partidas do jogador `economia` sem nenhuma. O parecer revisto propôs outras origens. Aqui estão duas, no código e **desligadas** (`Rules.flagPiece` e `Rules.flagEras`, ambas `false`): nada muda no jogo publicado, nos saves nem no replay. Ligar é decisão do Roger, junto do `SAVE_VERSION` 17.

## As duas ideias

Nas duas continua valendo a bandeira da primeira medida: a missão "N ou mais" cumprida finca a dela, e fechar o grupo paga peças e 10 pontos por peça do grupo.

- **H1, a peça com bandeira** (`flagPiece`): a missão "feche o grupo" deixa de ser missão. A peça já chega com a bandeira, finca-a no maior grupo aberto do terreno dela e não ocupa nenhuma das 4 vagas de missão.
- **H3, a bandeira da era** (`flagEras`): cada virada de era finca uma bandeira no maior grupo aberto de mata, plantação ou vila que ainda não tem uma.

O oráculo de `tests/logic.ts` reimplementa as duas. No laboratório só `economia` e `planejador` perseguem a bandeira.

```bash
npm run regras -- --tema=chamonix --jogador=economia --regras='{"flags":true,"flagEras":true}' --nome=h3 --ate=160
```

## O que saiu

Clássico, tema Alpes (regras padrão), as mesmas sementes em todas as versões: 160 por jogador, 80 no `planejador`. O placar é a diferença contra o jogo de hoje, ± erro padrão. Tabelas completas em [dados/bandeiras-2.md](dados/bandeiras-2.md).

| Versão (prêmio) | guloso | pontos | economia | planejador |
|---|---:|---:|---:|---:|
| b3, a da primeira medida (3 peças) | +0,3% ± 0,2 | +2,4% ± 0,7 | +3,3% ± 2,2 | +10,2% ± 3,6 |
| **H3 (3 peças)** | +1,2% ± 0,4 | +8,4% ± 1,8 | +5,3% ± 2,5 | +4,7% ± 3,9 |
| H3 (2 peças) | +1,0% ± 0,3 | +5,7% ± 1,7 | +2,6% ± 2,6 | +4,6% ± 4,1 |
| H1 (3 peças) | +8,9% ± 1,5 | +14,3% ± 2,3 | +6,3% ± 2,5 | +14,4% ± 4,2 |
| H1 (2 peças) | +7,9% ± 1,4 | +9,4% ± 2,3 | −1,8% ± 2,5 | +4,0% ± 3,7 |

| `economia` e `planejador` | hoje | b3 | H3 (3 peças) | H1 (3 peças) |
|---|---:|---:|---:|---:|
| bandeiras por partida | 0 | 2,0 e 2,8 | 4,8 e 5,3 | 9,2 e 13,4 |
| partidas sem nenhuma bandeira | todas | 19% e 11% | 0% e 0% | 0% e 0% |
| bandeiras fechadas | | 61% e 60% | 65% e 71% | 73% e 80% |
| peças do grupo ao fechar | | 10,2 e 11,2 | 8,4 e 8,4 | 4,4 e 4,2 |
| cercos por partida | 14,4 e 19,3 | 14,0 e 20,4 | 13,2 e 17,3 | 12,5 e 17,9 |
| jogadas no p90 | 227 e 260 | 223 e 312 | 221 e 273 | 238 e 311 |
| partidas no teto de 400 jogadas | 0 e 0 | 0 e 1 em 80 | 0 e 0 | 0 e 0 |

Distância de cada jogador para o `guloso`, nas mesmas sementes (média do placar; maior é melhor, porque planejar vale mais; entre parênteses, a diferença contra hoje ± erro):

| Versão | pontos | economia | planejador |
|---|---:|---:|---:|
| hoje | 1,44 | 1,59 | 2,03 |
| b3 | 1,47 (0,03 ± 0,01) | 1,63 (0,05 ± 0,03) | 2,22 (0,19 ± 0,07) |
| H3 (3 peças) | 1,54 (0,10 ± 0,03) | 1,65 (0,06 ± 0,04) | 2,08 (0,05 ± 0,08) |
| H1 (3 peças) | 1,51 (0,07 ± 0,04) | 1,55 (−0,04 ± 0,04) | 2,17 (0,14 ± 0,08) |
| H1 (2 peças) | 1,46 (0,02 ± 0,03) | 1,45 (−0,14 ± 0,05) | 1,99 (−0,04 ± 0,07) |

- **H3 resolve a raridade sem alongar demais.** Toda partida tem bandeira (umas cinco para quem planeja, três ou quatro para os outros), o grupo fechado continua grande e a cauda quase não cresce (p90 do `planejador` de 260 para 273). Quem planeja fecha cerca de dois terços; `pontos` fecha 42% e o `guloso`, 4%. A distância para o guloso só cresce com certeza em `pontos`; na `economia` e no `planejador` o aumento cabe no erro.
- **H1 troca a bandeira por outra coisa.** São nove a treze por partida, em grupos de quatro peças: vira um prêmio de rotina e não um projeto. É a única versão que dá muito a quem joga sem pensar (+8,9% no `guloso`), a distância da `economia` não cresce e o `planejador` passa a ter p90 de 311 jogadas. Com 2 peças o ganho da `economia` some e a distância dela cai de verdade.
- **A b3 sozinha é a melhor para o `planejador`, e a que mais alonga as partidas dele.** O ganho dele com ela está provado (+10,2% ± 3,6), e com a H3 não (+4,7% ± 3,9). Só que o p90 sobe para 312 jogadas e uma partida em 80 bateu no teto: parte desse ganho é partida mais comprida.
- **Custo da H3:** um a dois cercos a menos por partida e um pouco menos de missões cumpridas, porque a bandeira disputa a atenção com eles.
- **O que não está provado:** que a H3 dê mais placar que a b3. Semente a semente, a diferença é +5,9% ± 1,7 em `pontos`, +1,9% ± 2,5 na `economia` e −5,0% ± 4,0 no `planejador`. A troca é esta: a H3 faz a bandeira aparecer em toda partida e segura a duração; a b3 premia mais quem planeja muito, em partidas mais longas.

## Critérios de desistência

- **H1** cairia se baixasse a distância entre os jogadores sem dar pelo menos +4% na `economia`, ou se o `planejador` ficasse com partida sem fim ou p90 acima de 295 jogadas. **Caiu:** com 3 peças o p90 é 311; com 2, a distância da `economia` vai de 1,59 para 1,45 (−0,14 ± 0,05) e o placar dela não sobe.
- **H3** cairia com menos de 25% das bandeiras fechadas na `economia` ou ganho menor que duas vezes o erro. **Passa com 3 peças** (65%; +5,3% ± 2,5, por pouco) e **cai com 2** (+2,6% ± 2,6).

## Recomendação

Se as bandeiras entrarem, que entre a **H3 com 3 peças e 10 pontos por peça do grupo** (`flags` e `flagEras`), no lugar da b3 sozinha, porque uma regra que uma partida em cada cinco não mostra quase não existe para quem joga. E junto com a próxima mudança que já peça `SAVE_VERSION` novo. A H1 fica de fora.

A ideia também se explica sozinha: a vila entra numa era nova e finca a bandeira dela no maior terreno que ainda está aberto.

## O que o laboratório não diz

1. **Escolher onde fincar.** A peça da H1 dá a quem joga a escolha do lugar, e o laboratório não mede o prazer disso.
2. **Outros modos e temas.** Só o Clássico com as regras padrão. Zen e Partida rápida não têm pilha que cresça e recebem só os pontos.
3. **O que falta para ligar** é o da primeira medida: desenho da bandeira no tabuleiro, nos avisos e na prévia do fantasma, `SAVE_VERSION` 17 e teste da prévia com a regra ligada.
