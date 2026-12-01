# Modo Fazenda: proposta e protótipo

Pedido do Roger (01/12/2026): o pacote de construções de fazenda da Quaternius "poderia gerar um modo próprio", e os detalhes vivos (pessoas, bichos, veículos) devem ser privilegiados. Esta proposta é o modo, medido no laboratório de regras, com um protótipo jogável atrás da chave `#fazenda` (ou `?fazenda`). O protótipo desenha as construções em código, como o resto do jogo; trocar pelos modelos da Quaternius é a última seção e fica para decisão.

## A ideia em uma frase

Cada lavoura é uma fazenda: quando você **fecha a cerca** dela (nenhuma borda de plantação dá no vazio), ela ergue as construções que já merece pelo tamanho e pelo que tem em volta, e cada construção devolve peças à pilha. No lugar das missões, a fazenda é a economia de peças do modo.

## Regras

Uma fazenda é um grupo de plantação: os mesmos setores ligados que o grupo das missões usa (`farmSectors`, busca em largura em `src/core/farm.ts`). Ela só constrói com a cerca fechada. A cada jogada que mexe nela (a peça entra nela ou fecha a borda dela), a fazenda ergue o que pede e ainda não tem:

| Construção | O que a fazenda precisa | Peças | Pontos |
|---|---|---:|---:|
| Celeiro | 3 peças | 2 | 15 |
| Poço (caixa-d'água) | 2 peças e rio numa peça dela | 1 | 15 |
| Curral | 2 peças e 3 bordas de prado nas peças dela | 2 | 15 |
| Silo | um a cada 5 peças (5, 10, 15…) | 2 | 25 |
| Moinho | 6 peças e vila numa peça dela | 3 | 50 |
| Carroça | 3 peças e estrada numa peça dela | 1 | 20 |
| Sede | celeiro, poço, curral, silo e moinho já erguidos | 4 | 60 |

- No máximo uma de cada por fazenda, menos o silo, que se repete: a fazenda grande continua rendendo.
- Duas fazendas que se juntam ficam com as construções das duas e não ganham de novo o que uma já tinha. Uma fazenda nova, separada, pode ter o seu celeiro.
- A construção fica na peça jogada (`Placed.farm`). Se a peça que fechou a cerca não é de plantação, a construção fica na beira dela virada para a fazenda.
- O modo: 60 peças na pilha, sem missões (`questChance: 0`) e sem a produção das interações (`synergyTilesEvery: 0`). Cercos, eras, sítios e maravilha continuam como no Clássico.
- Tudo sai só do tabuleiro, então replay, desfazer e prévia batem. É um modo novo atrás de chave: o replay dos outros modos não muda e não pede `SAVE_VERSION`.

**A missão do modo** é fechar fazendas e completar a sede. A decisão de cada jogada: fechar cedo uma fazenda pequena (celeiro e poço, peças já) ou deixá-la crescer aberta para ganhar silos, moinho e a sede, sabendo que ela não rende nada enquanto estiver aberta.

## Por que a cerca

As primeiras rodadas davam a construção assim que a fazenda juntava as condições. O laboratório mostrou que isso achata a habilidade: qualquer jogador fazia fazendas, o guloso subia 12% e o jogador de economia descia 15%, ou seja, o modo premiava jogar sem pensar. Com a cerca, fazer uma fazenda vira uma decisão de forma (fechar a borda), parecida com a missão "fechar" que o Clássico já tem, e a distância entre o jogador fraco e o forte volta a existir.

## Medidas (`npm run regras`, tema Guanabara, sementes 1 a 80)

"Peças" é a duração da partida (mediana), que é o que mais pesa no placar: uma peça na pilha vale perto de 100 pontos para quem joga bem.

| Rodada | Guloso | Pontos | Economia | Planejador |
|---|---|---|---|---|
| Clássico (referência) | 4.624 · 96 peças | 7.006 · 129 | 7.752 · 148 | 7.540 · 154 |
| v1: sem cerca | 5.344 · 103 | 5.706 · 108 | 5.617 · 110 | 6.396 · 119 |
| v2: sem cerca, ajustada | 6.253 · 112 | 7.110 · 122 | 6.634 · 123 | |
| v3: com cerca | 2.892 · 64 | 3.755 · 78 | 4.247 · 93 | |
| v5: cerca, 60 peças, mais peças por construção | 4.354 · 93 | 6.977 · 127 | 8.320 · 158 | 11.434 · 194 (15% chegam ao teto de 400) |
| v6: menos peças | 4.208 · 91 | 5.915 · 112 | 6.384 · 125 | |
| **v7 (a do protótipo)** | 4.264 · 91 (n = 60) | 6.385 · 119 | 7.194 · 138 | 9.337 · 153 (n = 15, 7% no teto) |

Média do placar e mediana de peças por partida. O planejador é lento e rodou menos partidas (n indicado). A v4 testou missões de volta e uma pilha de 60 com as peças da v5: as missões fizeram a partida disparar (economia com 247 peças no p90).

Leitura da v7:
- A duração fica perto da do Clássico em todos os jogadores (de 1% a 8% abaixo) e a ordem entre eles se mantém: quem planeja vai mais longe.
- O planejador ainda tem uma cauda (p90 de 269 peças, 7% chegam ao teto): fechar fazendas em série é uma estratégia forte. É o ponto a vigiar com gente jogando; o botão é o número de peças do curral e do celeiro.
- O jogador de economia ergue umas 25 construções por partida (5 celeiros, 6 poços, 8 currais, 2 silos, 1 ou 2 moinhos e carroças, a sede em metade das partidas). A sede é rara de propósito: é o fecho da partida.
- O guloso puro quase não fecha fazendas (2 construções por partida): não mira cerca, como não mira sítios nos Exploradores. No jogo, o `?auto` do modo usa um jogador que conta as peças das construções (`farmMove`, pontos + 40 × peças).

## Construções e detalhes vivos

Celeiro, poço, moinho com pás e curral reaproveitam kits que já existem (`barn`, `well`, `mill` + `sails`, `fence`). Silo, caixa-d'água, carroça e sede são kits novos (`src/render/kits/fazenda.ts`, até 130 triângulos cada, cores do tema). O que se move:
- o curral nasce com três bichos do tema pastando dentro da cerca;
- cada construção tem um aldeão trabalhando ao lado (de enxada ou com um saco nas costas);
- as pás do moinho giram nos temas de moinho de vento.

Capturas (tabuleiro montado pelo gancho `__farmShow`, que põe uma fazenda completa fora do mapa): `fazenda-brasil-perto.png`, `fazenda-guanabara-perto.png`, `fazenda-guanabara-aberta.png` na pasta do projeto.

Próximos detalhes vivos, se o modo seguir: a carroça andando pela estrada até a vila mais próxima, galinhas no terreiro da sede, fumaça na chaminé da sede, o trigo que muda de cor perto da colheita.

## Os modelos da Quaternius

O pacote tem 13 construções com 948 a 7.827 triângulos; o jogo desenha objetos de ~100. O piloto `?modelos` (outra thread, PR #152) já converte celeiro, poço, silo e galinheiro com o `scripts/modelos.mjs` (o silo convertido fica com 298 triângulos). O modo foi feito para aceitar os dois: cada construção é um kit com chave própria (`farm:silo`, `farm:tank`, `farm:cart`, `farm:house`, mais os reaproveitados), então trocar um kit desenhado pelo modelo convertido é mudar a geometria da chave, sem tocar na regra.

## Decisões para o Roger

1. **O modo segue?** Hoje está atrás da chave `#fazenda`, em "Mais modos". Tirar a chave é uma linha em `modes.ts`.
2. **Construções em código ou modelos da Quaternius?** Depende da decisão do piloto `?modelos` (arquivos de arte no repositório, licença CC0, peso no arquivo único).
3. **A cauda do planejador:** aceitar (é o prêmio de quem planeja) ou apertar o curral para 1 peça.

## Onde está no código

- `src/core/farm.ts`: regra pura (`farmBuild`, `farmFacts`, `farmWant`, `FARM_SPEC`).
- `src/core/board.ts`: `Rules.farm`, `Placed.farm`, `PlaceResult.farm`.
- `src/core/modes.ts`: o modo `fazenda` e o campo `key` (modo atrás de chave).
- `src/render/kits/fazenda.ts`, `lib.ts`, `tileBuilder.ts` (`BuildOpts.farm`), `world.ts`: o desenho.
- `src/main.ts`: aviso e etiqueta do fantasma ("ergue celeiro…"), `farmMove` do `?auto`, ganchos `__farm(i, zoom, tipo?)` e `__farmShow(zoom)`.
- `tests/logic.ts` (oráculo próprio, 24 partidas), `tests/synthetic.ts` (cenário 15), `tests/regras-lab.ts` (tabela de construções e o jogador de economia que mede o valor de fechar).
