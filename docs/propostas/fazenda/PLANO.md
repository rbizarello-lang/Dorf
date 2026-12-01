# Fazendas no Brasil Dourado

Pedido do Roger (01/12/2026): o pacote de construções de fazenda da Quaternius "poderia gerar um modo próprio". Esta thread montou e mediu um modo Fazenda (cada lavoura cercada erguia construções que devolviam peças). Ao ver a proposta, o Roger decidiu: **não vale abrir modo próprio; os elementos de fazenda entram no Brasil Dourado**. O que ficou é só paisagem, sem regra, pontos nem replay.

## O que entrou

Campo novo do tema, `Theme.farmstead = { chance, second? }` (`src/themes/types.ts`). Só o Brasil Dourado o liga (`chance: 0.45, second: 0.35`).

- A peça com 2 ou mais bordas de plantação ganha, com a chance do tema, uma construção de fazenda dentro da lavoura. A peça com 4 ou mais bordas de plantação pode ganhar uma segunda (`second`), de outro tipo.
- A construção é escolhida pelo que a peça toca (peso 3) e, sempre, por silo e celeiro (peso 1):

| Construção | Quando entra | Kit |
|---|---|---|
| Caixa-d'água | a peça tem rio | `farm:tank` |
| Curral com três zebus | a peça tem prado | `fence` + `animal` |
| Carroça de colheita | a peça tem estrada | `farm:cart` |
| Sede | a peça tem vila e 3 ou mais bordas de plantação | `farm:house` |
| Silo | sempre | `farm:silo` |
| Celeiro | sempre | `barn` (o do tema) |

- Cada construção tem um aldeão trabalhando ao lado, de enxada ou com um saco nas costas, e os zebus do curral passeiam.
- Numa partida de 45 peças saem umas 6 a 8 construções; num mapa de 300, perto de 40 a 50.
- Tudo sai das bordas da própria peça e de um gerador à parte (`seed ^ 0xfa2a`): fantasma, queda e mapa mostram a mesma peça (invariante 3), e o resto da peça não muda. Os outros temas não mudam, e os kits só são registrados no `Lib` quando o tema tem o campo.
- Os kits novos (silo, caixa-d'água, carroça, sede) ficam em `src/render/kits/fazenda.ts`, com até 130 triângulos cada, nas cores das casas e do celeiro do tema.

Capturas na pasta do projeto: `brasil-sitio-carroca-silo.png`, `brasil-sitio-curral.png`.

## O que foi descartado

O modo Fazenda: regra em `src/core/farm.ts`, oráculo, laboratório e o modo atrás de `#fazenda`. Ficam registrados no histórico da branch (commit "Adiciona o protótipo do modo Fazenda"). As medidas, para o caso de a ideia voltar: com a cerca fechada como condição e 60 peças na pilha, a duração ficava de 1% a 8% abaixo da do Clássico para todos os jogadores do laboratório. Sem a cerca, a habilidade achatava: o guloso subia e o jogador de economia descia.

## Modelos da Quaternius

A thread dos modelos 3D (PR #152) já converte celeiro, silo, poço e galinheiro do pacote. Combinado com ela: por agora as construções ficam desenhadas em código. Se o Roger quiser modelos no lugar, o `Theme.models` do #152 troca só a geometria da chave (`farm:silo`, `farm:tank`...), e a regra de onde cada uma entra continua aqui.
