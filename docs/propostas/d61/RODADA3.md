# D61, rodada 3: o relevo de dentro da peça por tema

04/12/2026. Continua a [rodada 2](RODADA2.md), que deu a cada tema a forma da montanha do horizonte. Faltava o relevo de dentro do tabuleiro: a serra da peça era a mesma pirâmide de rocha em quase todos os temas.

## 1. O que se via

Capturas de perto, semente 7, 60 peças, Alta.

- **Oriente.** O horizonte da rodada 2 é de morros de mata com um vulcão nevado (o Japão de Edo, decisão D3 da arquitetura). Dentro do tabuleiro, mais da metade das peças com relevo ainda tinha um pico de rocha cinza, alto e estreito (os "picos de tinta" de antes). As duas coisas não conversavam.
- **Nova Inglaterra.** O horizonte é de morros de outono; na peça, a mesma pirâmide de rocha cinza no meio do pasto.
- **Provença.** A crista do horizonte, de calcário quase branco (`#f3ecd9`), lia como neve alpina no zoom de jogo.
- **Brasil, Inverno, Alpes, Egito, Capadócia.** A serra da peça já é a do lugar (chapada de rocha vermelha com mata no topo, cume nevado, serra que cresce com a altitude, falésia de arenito, chaminé de fada). Ficam como estão.

## 2. O que mudou

Dois campos novos em `Theme.relief`, só dado (invariante 8). `peaks` só vale no estilo `serra`; `knoll` vale para todo morro da peça:

- **`peaks`** (0 a 1, padrão 0,55): a parte das peças com relevo que ganha serra de rocha; o resto ganha morro. O sorteio é o mesmo de sempre, só o corte muda: o morro que já era morro sai igual, a serra que fica é a mesma, e a peça que perde a serra ganha um morro. A pegada do morro é menor que a da serra, então ele cabe em peças onde a serra não cabia: com o corte mais baixo, MAIS peças têm relevo (na amostra do teste, do corte padrão para o de 0,2: Oriente 861 → 952, Nova Inglaterra 346 → 389, de 10% a 13% a mais). Nunca o contrário: toda peça que tinha relevo continua com relevo.
- **`knoll: { tall?, trees? }`**: o morro do tema. `tall` multiplica a altura; `trees` é o arvoredo que sobe por ele mesmo, com ou sem borda de mata na peça, com as árvores de `slopeTrees`, longe da água e da via (7 cm) e fora da planta das casas, do marco, do poço e das outras construções. Sem `trees`, o morro sem mata só tem moitas, como sempre.

| tema | antes | depois |
|---|---|---|
| Oriente | 55% de picos de rocha | `peaks: 0.18`, `knoll: { tall: 1.5, trees: 5 }`: morros de mata com pinheiros; o pico de tinta vira raro |
| Nova Inglaterra | 55% de picos de rocha | `peaks: 0.2`, `knoll: { tall: 1.35, trees: 4 }`: morro de mata de outono; o afloramento de granito vira raro (combinado com a thread dos temas novos) |
| Provença | pedra da crista `#f3ecd9` | `#e6d7b3`: calcário claro e quente, sem ler como neve (só a cor da cordilheira; a serra da peça não mudou) |

Pranchas (antes à esquerda, depois à direita): [Oriente de perto](18-oriente-morros.jpg), [Oriente no zoom de jogo](19-oriente-longe.jpg), [Nova Inglaterra](20-nova-inglaterra-morro.jpg), [Provença](21-provenca-calcario.jpg).

Nada disto entra em regra, pontos, save ou replay (só aparência, sem `SAVE_VERSION`). Os campos `peaks` e `knoll` não mudam os temas que não os usam (`tests/tile-relief.ts` compara a peça com os campos no valor padrão e sem eles). A correção da cota das árvores em cima do morro (seção 3, item 2) vale para todos os temas com as Encostas ligadas: na amostra do revisor, de 16 a 68 de 372 peças de partida mudam na Holanda, no Brasil, no Inverno, nos Alpes e na Capadócia (só a altura da árvore ou da moita do morro); sem as Encostas, saem idênticos. O `npm run compare` acusa essa diferença.

## 3. Revisão independente

Um revisor de fora (sem o meu raciocínio, só o código) aprovou com ressalvas. O que mudou por causa dela:

1. **A frase sobre o relevo que some ou aparece estava errada** (dizia menos de 6%): o morro cabe onde a serra não cabia, e o número de peças com relevo sobe de 10% a 13%. Texto corrigido aqui, no `AGENTS.md` e no comentário de `types.ts`; o teste confere agora que nenhuma peça perde o relevo e que o número só sobe.
2. **As árvores do morro com as Encostas:** o morro é assentado pela cota do chão no centro dele, e cada árvore em cima dele subia pela cota do próprio ponto. Numa encosta, a árvore do lado de baixo afundava no morro e a do lado de cima flutuava (até 0,46 de diferença). Agora a árvore e a moita em cima do morro sobem com o centro do morro (`Deco.support`), nunca abaixo do chão do próprio ponto. Isso vale para todo tema com morro (as moitas e as árvores de mata que já subiam o morro também afundavam); sem as Encostas a peça sai igual, bit a bit.
3. **O arvoredo entrava em casa e na água:** com 5 árvores a mais por morro, algumas caíam dentro da planta de uma casa ou com a copa sobre o rio. O arvoredo agora respeita a planta exata das casas (`FOOT_HALF`), o marco, o poço e as construções, e fica a 7 cm da água e da via.
4. **Teste mais forte:** dez desenhos de peça (com vila, rio, lavoura e estrada), a conferência das Encostas em partidas de verdade (147 morros, 1465 árvores e moitas, todas na cota do centro do morro) e a do arvoredo (23 487 árvores, nenhuma em casa, construção ou água).

## 4. Custo

`RUNS=300:high node scripts/stress.mjs` com `&webgl&zoom=30`, por software (valem triângulos e instâncias):

| tema | triângulos antes | depois | instâncias antes | depois | draw calls |
|---|---|---|---|---|---|
| Oriente | 1103 mil | 1113 mil (+0,9%; igual depois da revisão) | 31,4 mil | 32,0 mil (+1,9%) | 124 → 127 (oscila com o quadro da sombra) |
| Nova Inglaterra | 1674 mil | 1679 mil (+0,3%) | 33,3 mil | 33,6 mil (+1,0%) | 110 → 107 |

O arvoredo usa os lotes de árvore que o tema já tem: nenhum lote novo.

## 5. Teste

`tests/tile-relief.ts` (no `npm test`), com `buildTile` em Node, nos seis temas de serra, 5 desenhos de peça, 260 sementes cada: campos no padrão não mudam a peça; corte 0 só dá morro e corte 1 só serra; o morro do corte padrão não muda no corte menor e a serra do corte menor é a do corte padrão; corte 0,2 dá perto de 20% de serras; o morro alto cresce só na altura, na proporção pedida, e fica abaixo de 0,75; cada árvore erguida fica dentro do morro, pisa na superfície dele (`hillProfile`) e é das de `slopeTrees`; o morro sem mata ganha em média 6 árvores com `trees: 5`.

## 6. O que fica em aberto

1. **O pico de tinta do Oriente** ficou raro (18% das peças com relevo). É um número; se o Roger quiser os picos de volta, voltam.
2. **Brasil:** o "mar de morros" do horizonte pediria mais morros e menos chapadas dentro do tabuleiro, mas a chapada de rocha vermelha é a cara do tema; não mexi.
3. **GPU real:** a mesma pendência das rodadas 1 e 2 (custo de pixels da cordilheira com o zoom aberto).
