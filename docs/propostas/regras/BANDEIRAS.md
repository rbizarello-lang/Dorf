# Bandeiras: medida no laboratório (25/12/2026)

O parecer de 25/12 pede bandeiras, como as do Dorfromantik, e o Roger mandou medir. **A regra está no código, desligada** (`Rules.flags: false`): nada muda no jogo publicado, nos saves nem no replay. Ligar é decisão dele.

**Depois desta:** a [segunda medida](BANDEIRAS-2.md) (26/12) testou de onde a bandeira nasce e troca a recomendação do fim.

## A regra

- A missão de grupo "N ou mais" (a exata fica de fora), quando se cumpre, **finca uma bandeira no grupo dela**, se ele ainda tem borda aberta.
- **Fechar o grupo inteiro** (nenhuma borda dele virada para o vazio) paga `flagTiles` peças e `flagPoints` pontos por peça do grupo.
- É opcional: não ocupa vaga de missão, não falha e não tem prazo.
- Um grupo tem uma bandeira só. Se dois grupos com bandeira se juntam, fica a mais antiga.

Onde: `Rules.flags`, `flagTiles` e `flagPoints` e `Board.updateFlags` (`src/core/board.ts`). O oráculo está em `tests/logic.ts` (36 partidas com a regra ligada e o caso de duas bandeiras no mesmo grupo). No laboratório, `economia` e `planejador` perseguem a bandeira; `guloso` e `pontos` a fecham só por acaso.

```bash
npm run regras -- --tema=chamonix --jogador=economia --regras='{"flags":true}' --nome=b3 --ate=40
```

## O que saiu

Clássico, tema Alpes (regras padrão), a mesma semente nas duas versões. Tabelas completas em [dados/bandeiras.md](dados/bandeiras.md).

| Jogador | Sementes | Bandeiras por partida | Fechadas | Prêmio de 3 peças | Prêmio de 5 peças | Só pontos (20 por peça do grupo) |
|---|---:|---:|---:|---:|---:|---:|
| guloso | 160 | 1,0 | 4% | +0,3% ± 0,2 | +0,4% ± 0,2 | +0,2% ± 0,1 |
| pontos | 160 | 1,4 | 30% | +2,4% ± 0,7 | +3,6% ± 0,9 | +1,1% ± 0,6 |
| economia | 160 | 2,0 | 61% | +3,3% ± 2,2 | +7,3% ± 2,5 | +0,6% ± 2,2 |
| planejador | 40 | 2,5 | 64% | +9,0% ± 4,9 | +6,0% ± 4,7 | não medido |

As duas colunas do meio são da variação de 3 peças. Diferença abaixo de duas vezes o erro padrão ainda pode ser acaso.

- **Quem planeja fecha muito mais bandeiras.** O guloso fecha 4% das bandeiras e quem planeja, mais de 60%. É a mesma separação da missão de fechar, que é a que melhor distingue os jogadores. Parte disso vem do próprio laboratório: só `economia` e `planejador` sabem perseguir a bandeira. No placar a vantagem deles ainda não está provada com 3 peças: +3,3% ± 2,2 e +9,0% ± 4,9 ficam abaixo de duas vezes o erro.
- **Com o prêmio em peças, não estraga o cerco.** Os cercos por partida quase não mudam (19,7 → 20,0 em `pontos`; 14,4 → 14,0 em `economia`), ao contrário do que o bônus de interação fazia. Só em pontos eles caem na `economia` (14,4 → 12,9).
- **Com 5 peças as partidas longas ficam longas demais.** Uma das 40 do planejador bateu no teto de 400 jogadas e, na `economia`, as de mais de 300 jogadas passam de 1 para 7 em 160. Com 3 peças nenhuma bateu no teto, mas a cauda também cresce (p90 do planejador de 258 para 302 jogadas). No `planejador` as de mais de 300 jogadas são 5 em 40 com os dois prêmios (1 em 40 sem bandeira), então a preferência por 3 se apoia sobretudo na `economia`.
- **Só em pontos quase não faz diferença**, como todo bônus que não devolve peça.
- **Aparece pouco:** 1 a 2,5 bandeiras por partida, e uma fecha umas 20 a 40 jogadas depois. Só a missão de grupo "N ou mais" finca bandeira, e ela é uma parte das missões.
- Compensar com 1 peça a menos na missão de grupo tira o ganho e castiga quem joga simples (−2,6% ± 0,5 no guloso). Não vale.

**Recomendação:** se entrar, com **3 peças e 10 pontos por peça do grupo**, e junto com outra mudança de regra que já peça `SAVE_VERSION` novo, porque sozinha ela muda pouco e custa as partidas guardadas.

## O que falta antes de ligar

1. **Desenho:** a bandeira no tabuleiro, nos avisos e na prévia do fantasma ("fecha a bandeira"). Sem ele a regra ligada não se vê.
2. **`SAVE_VERSION` 17** e os saves de exemplo: a mesma lista de jogadas passa a dar outro placar, então as partidas guardadas se perdem (os recordes ficam).
3. **Teste da prévia com a regra ligada** (o fantasma tem de prometer o que a jogada paga) e do encontro de duas bandeiras numa partida de verdade, que hoje só existe com as duas postas à mão.
4. **Medir os outros modos e temas.** Só o Clássico com as regras padrão foi medido. Zen e Partida rápida não têm pilha que cresça e recebem só os pontos.
