# A11. Tabuleiro que cresce: relatório (18/12/2026)

Executor: Claude (divisão de 18/12). Tudo atrás de `?cresce=1` (ou `#cresce=1`, pela lista fixa do `main.ts`) até o Roger aprovar o ritmo vendo rodar na RTX 3060. Sem a chave o jogo sai igual.

## Plano: o que fica do protótipo de 16/12 e por quê

| Parte do protótipo | Decisão | Por quê |
|---|---|---|
| Matriz de antes e de depois por instância, misturadas no `tick` (`growFrom`, `tickGrow`) | **Fica**, reescrita | É só matriz de instância: nenhum triângulo, draw call ou material a mais, e o estado final continua o de `buildTile` (invariante 3) |
| Ritmo 2,4 u/s, 0,65 s, passada de ~5% (`growEase`) | **Fica**, num lugar só (`GROW`, `core/worldRhythm.ts`), com teste | Os números vão ao cartão do Roger; puro, testável em Node |
| Disparo em `refreshHills` | **Reescrito**: a onda nasce no contato da peça com o chão (`startWave`, no quadro em que ela toca) | O brief pede a onda no contato (lacuna 4). O vídeo da partida passa pelo mesmo `placeAnimated` e o mesmo `tick`, então mostra a mesma onda (lacuna 1) |
| Só `restore` sem onda | **Completado**: carregar, recomeçar e trocar de tema descartam a onda (os lotes são refeitos na forma final); desfazer a leva ao fim já (`finishGrow`); o lote sem queda não tem contato e não anima | Lacuna 2 |
| Movimento reduzido | **Novo**: sem onda | Lacuna 3 |
| A peça que pousa trocava de uma vez | **Corrigido**: o `rebakeHill` dela em `refreshHills` também entra na onda | Lacuna 9 |
| O que some sumia na hora | **Corrigido**: a instância de antes sem par na forma nova encolhe na vez dela (curva suave, sem passada) e só então solta a vaga (`growOut`) | Lacuna 10 |
| Par por ponto e lote (`tag`, x, z) | **Fica**, sem o "~" da metade fina | O par passava a falhar quando a metade fina trocava de lado entre as montagens |
| Árvore emprestada ao anel de perto | **Reescrito**: a onda escreve na cópia de perto (`growSet`) em vez de devolvê-la ao lote de longe a cada quadro | Sem isso a árvore de perto trocava de malha no meio da onda (lacuna 6). `npm run scene -- cresce` confere |
| Só posição mudou (a encosta subiu a árvore) | **Novo**: fica fora da onda (`onlyMoved`) | O chão troca num quadro; a árvore que subisse devagar afundaria nele por meio segundo |
| Sombra redesenhada a cada quadro da onda | **Reescrito**: a cada 3 quadros e no último, e nada enquanto todas esperam a vez | Lacuna 5; o custo real se mede na RTX 3060 |
| Atraso sem teto | **Novo**: no máximo 3 s depois do contato (`GROW.last`) | Na Terra, a mancha que fecha longe da jogada faria a peça a 30 unidades esperar 12 s |
| A escrita da onda pedia a cada quadro que o anel das árvores de perto se refizesse (`Pool.set` → `closeDirty`) | **Corrigido** (achado da revisão): a onda só escala no lugar, então o anel se refaz no fim dela | Varrer todas as árvores a cada quadro por 1 a 2 s custava CPU que cresce com o mapa |
| Lampiões, chaminés, gente, bichos, enfeites parados (`PropLayer`) | **Fora deste PR** | Não são instâncias dos lotes: cada um pede um caminho próprio. Próximo passo, com o mesmo `growDelay` |
| Obras que se estendem pelas vizinhas | **Fora deste PR** | A onda é a transição pronta para cada etapa delas (`growFrom` com origem na peça que disparou) |

## Conferido

- `tests/ritmo.ts`: a curva sai de 0, chega a 1, passa entre 2% e 8% e não salta; o atraso começa na borda da peça e anda a `GROW.speed`; o que brota parte de 2% (construção só na altura) e fica no lugar; só posição fica fora da onda.
- `npm run scene -- cresce` (casos novos `cresce-arvores-de-perto`, 22 jogadas com o anel de perto, e `cresce-desfazer-rapido`, jogadas sem esperar e desfazer no meio da onda): a cena incremental é igual à reconstrução integral.
- Sonda (Holanda, semente 11, 20 peças e mais 6 jogadas): a onda leva de 13 a 105 instâncias por jogada, de 0 a 36 saem encolhendo, e a fila zera em ~1,5 s depois do contato; a jogada que só muda alturas não anima nada.
- Quadros 4K (3840×2160 de buffer, Alta, Holanda, semente 11, 20 peças e a jogada gulosa): `onda-4k.jpg` é o recorte da beira da água aos 0,65, 0,95, 1,1, 1,3 e 4 s depois do contato (a copa escura do meio sobe, as da frente trocam de forma em passos). Os quadros inteiros estão na pasta do projeto, em `dorf-direcao-de-arte/A11-tabuleiro-que-cresce/`. Contagem na jogada dos quadros: 102 instâncias crescem, 38 saem, 209 ficam iguais; 140 na onda aos 0,95 s, 45 aos 1,3 s, 7 aos 1,6 s, nenhuma aos 2,2 s.

## Fica para o Roger

- O ritmo (2,4 u/s, 0,65 s por instância, passada de 5%), vendo rodar na placa dele: cartão único de decisões visuais.
- Ligar por padrão.
