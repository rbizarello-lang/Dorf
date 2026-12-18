# A1, mar e entorno: relatório (18/12/2026)

PR #253, tudo atrás de `?arte=1` (ou `#arte=1`) até o Roger ver na RTX 3060. Sem a chave os nós nem entram nos shaders e no pós:
programas de shader, draw calls e triângulos iguais aos da `main`.

## O que entrou

- **Mar fundo** (`fundo`): a rampa da água rasa à funda vai até 5,6 peças, o largo escurece e a névoa de alcance e a bruma vão para o
  azul do largo em vez do fundo claro (só nos temas de mar).
- **Reflexo das nuvens** (`nuvem`): manchas claras que andam com as nuvens, mais fracas onde o tema pede (`Theme.art.cloudGlint`),
  quase nada com o sol baixo (o céu cor de pêssego lia como lama) e à noite. A sombra das nuvens também cai no entorno.
- **Poço vira lagoa** (`poco`): casa vazia cercada pelo tabuleiro (`enclosedCells`, `bay.ts`) ganha fundo claro, anel junto da
  parede, céu refletido e menos sombra de contato; à noite volta a ser água.
- **Costa** (`costa`): faixas de espuma que se afastam devagar (0,05 de fase por segundo do mundo).
- **Entorno mais escuro de dia** (`entorno`): o mar a 0,55 (`Theme.art.sea`), mais 28% com o sol baixo; a terra a 0,92, ou 0,75
  nos temas secos e no pergaminho (Egito, Capadócia, Provença, Brasil, Alpes, Nova Inglaterra). O contorno das casas vazias sobre o
  mar fica um quarto mais leve de dia.
- **Tabela de cor** (`lut`, só no pós: a Baixa não tem) e **sombra fria** (`sombra`). Os temas secos ficam sem tabela.

## Separação ilha × entorno

L\* médio da ilha menos o do entorno (`scripts/separacao.mjs`), semente 11, 45 peças, 1440×860, WebGL2 por software. Positivo =
a ilha é a massa clara da tela.

**Alta**

| caso | hoje | `?arte=1` |
|---|---|---|
| Holanda dia / dourada / noite | −13,4 / −13,2 / +0,5 | **+2,0 / +2,0 / +2,2** |
| Oriente dia / dourada / noite | −11,3 / −12,9 / +0,8 | **+2,2 / +0,2 / +1,8** |
| Inverno dia / dourada / noite | +7,5 / +2,6 / +15,0 | **+16,3 / +12,0 / +16,1** |
| Egito dia | −12,5 | −6,3 |
| Capadócia dia | −21,2 | −14,0 |
| Provença dia | −10,4 | −3,8 |
| Brasil dia | −10,8 | −4,8 |
| Alpes dia | −23,1 | −17,2 |
| Nova Inglaterra dia | −23,7 | −18,7 |

**Baixa** (sem pós: só o que é material)

| caso | hoje | `?arte=1` |
|---|---|---|
| Holanda dia / dourada / noite | −8,2 / −7,5 / +2,9 | +3,0 / +5,1 / +2,9 |
| Oriente dia / dourada / noite | −6,4 / −7,3 / +3,2 | +4,0 / +3,4 / +2,9 |
| Inverno dia / dourada / noite | +13,5 / +8,9 / +14,1 | +20,5 / +16,8 / +14,4 |
| Egito, Capadócia, Provença, Brasil | −8,9 / −16,2 / −4,3 / −6,3 | −3,7 / −10,1 / +0,7 / −1,5 |
| Alpes, Nova Inglaterra | −17,5 / −19,2 | −11,6 / −13,6 |

Na noite da Baixa o Oriente fica 0,3 abaixo de hoje (dentro do ruído da medida); a Holanda empata.

Os temas de pergaminho e de chão seco seguem negativos: o entorno claro é a identidade deles (terra incógnita, deserto, chapada).
Escurecer mais do que 0,75 apaga o pergaminho; fica para o Roger dizer se quer ir além.

## Custo

| | hoje | `?arte=1` |
|---|---|---|
| Alta, Holanda, 45 peças: programas / draw calls | 57 / 95 | 57 / 95 |
| Baixa, Holanda, 45 peças: programas / draw calls | 29 / 73 | 29 / 73 |
| GLSL compilado (Alta) | 1145 KB | 1156 KB |

Uma textura R8 a mais (o mapa dos poços) e uma 3D de 33³ (a tabela), só com a chave. O tempo em GPU real fica para a RTX 3060.

## Para o Roger decidir

Vendo na RTX 3060, com `#arte=1` no jogo publicado: se o pacote entra ligado por padrão, se algum pedaço sai (cada um tem chave
própria: `?arte=fundo,nuvem,poco,costa,entorno,lut,sombra`) e se os temas de pergaminho escurecem mais.
