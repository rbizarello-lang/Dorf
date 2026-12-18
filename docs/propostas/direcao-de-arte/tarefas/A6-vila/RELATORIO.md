# A6. Relatório (18/12/2026)

PR #251, sobre `main` `f84f8e9`. Plano em `PLANO.md`; antes com `?miolo=base`.

## O que mudou

- Toda vila de 4 peças ou mais ganha um marco no miolo, na peça que a regra pura de C3 escolhe (`villageCores`); o fantasma mostra o mesmo (`previewVillageCore`), conferido em 1440 jogadas.
- O marco do miolo é o kit mais alto do tema, medido contra a casa mais alta de todas as eras e escalado para passar de 1,6×. A pegada vai até raio 0,42 (`MARK_FOOT`); o que faltar vai só na altura (`lift`), provisório até os marcos modelados da A7.
- Ritmo de alturas só para baixo: casa da borda e da vila pequena mais baixas; nenhuma passa da altura de hoje.
- Chão da vila um pouco menos escuro sob as casas.
- Paisagem viva: o marco do miolo cresce só na altura, junto com as casas (as pás, se o marco as tiver, sobem junto).

## Marco ÷ casa mais alta (Node, `tests/village-mark.ts`, era 0 / era 3)

| Tema | Marco do miolo | Escala × altura | Era 0 | Era 3 |
|---|---|---|---|---|
| Holanda | igreja `kerk` | 1,13 × 1,00 | 3,33 | 1,71 |
| Egito | pilone | 1,04 × 1,15 | 2,94 | 1,74 |
| Oriente | gojunoto | 1,00 × 1,00 | 2,67 | 1,90 |
| Brasil | matriz | 1,00 × 1,00 | 3,19 | 2,14 |
| Inverno | stavkirke | 1,79 × 1,26 | 2,99 | 1,72 |
| Alpes | igreja de bulbo | 1,00 × 1,00 | 2,89 | 1,75 |
| Provença | românica | 1,45 × 1,08 | 3,55 | 1,72 |
| Nova Inglaterra | meetinghouse | 1,21 × 1,13 | 2,46 | 1,72 |
| Capadócia | kilise | 1,00 × 1,00 | 2,10 | 1,68 |

## Custo (smoke de orçamento, WebGL2 por software)

| | main (11/12) | A6 |
|---|---|---|
| 61 peças, Alta | — | 156 draw calls (98%), 319 mil triângulos, 74 MB (95%) |
| 300 peças, Alta | 185 draw calls, 1,56 mi | 182 draw calls, 1,55 mi, 120 MB |
| 300 peças, Baixa | — | 99 draw calls, 988 mil |

Na tela 4K de teste (semente 11, 46 peças, `at=1,-2&zoom=5`) os triângulos ficam entre −3,2% (Brasil) e +0,3% por tema: o marco maior tira casas da peça do miolo.

## Capturas

3840×2160, Alta, `nativa=1`, semente 11, `auto=45`, de dia. `pranchas/<tema>-perto.jpg` é o recorte 1:1 do miolo da tela (antes à esquerda, depois à direita). As pranchas da tela inteira estão em `/mnt/project-files/dorf-direcao-de-arte/A6-vila/`.

## Para o Roger decidir (cartão único)

- Na Holanda o marco do miolo é a igreja (`kerk`, o kit mais alto); na peça do miolo ela toma o lugar do moinho de galeria que o sorteio punha ali. O moinho segue nas outras peças de vila.
- Inverno, Egito, Provença e Nova Inglaterra ganham altura além da escala (até 1,26×) para passar de 1,6×: o kit fica um pouco esticado até os marcos da A7.

## Ficou de fora

- Os marcos modelados (A7, com o Astra): trocam a geometria pela mesma chave do kit, sem mexer na regra.
- Medida na RTX 3060 depois do merge (D5).
