# Peças de época (26/12/2026)

O parecer externo apontou que poço, parada, ruína, baú, moeda, moinho e farol eram o mesmo desenho nos nove temas. O Roger viu as propostas lado a lado com as peças de então e escolheu, tema a tema (25 e 26/12).

## O que ele decidiu

- Vale a recomendação de cada tema, com a hospedaria e o posto fortificado do Egito juntos.
- As colunas gregas saem de todos os temas.
- A plataforma fica onde existe trem, reformulada; nas estradas sem trem entra a parada do lugar.
- O moinho de enxaimel fica só onde combina. Na Provença entra um de pedra; na Holanda, o de vento de drenagem convive com o de água.

## O que entrou

| Tema | Troca | As duas convivem |
|---|---|---|
| Holanda | casa de pedágio com cancela, torre e muralha de tijolo em ruína | moinho de vento de drenagem com o de água |
| Egito | cisterna de adobe, toldo de esteira, obelisco e colunas de papiro, jarros de alabastro e cofre, anel espiral, shaduf duplo, torre de arenito com braseiro | posto fortificado com a hospedaria |
| Oriente | poço de tábuas cruzadas, quadro de editais, torii tombado, caixa de moedas ovais, moeda furada, casa de roda de cedro, lanterna de pedra e madeira | |
| Brasil | rancho de tropa, lavra abandonada, moinho de fubá com monjolo, mirante caiado | chafariz com o poço (o chafariz é mais comum na praça; o poço, no quintal) |
| Inverno | abrigo de toras, pedra rúnica, argola de prata | casa de barcos com moinho de toras (`kvernhus`, no lugar do enxaimel); torre com pira e farol |
| Alpes | cocho com bica, torre medieval, torre-mirante | |
| Provença | bebedouro com plátano, aqueduto romano em ruína, moinho de calcário | fonte de praça com o poço; torre de sinal com o farol |
| Nova Inglaterra | parada de diligência, porão com chaminé, moinho de tábuas vermelhas | |
| Capadócia | cisterna no tufo, fonte em arco, abside bizantina em ruína, cofre bizantino, moinho de pedra, torre de sinal | |

Nas vias de trilho (Alpes sempre; Brasil, Provença e Nova Inglaterra da terceira era em diante) a parada é a plataforma nova: piso de tábua ou laje, cobertura de duas águas com lambrequim, bilheteria, banco, bagagem, relógio e lampião.

Desenhos que não estavam na prancha que o Roger viu: a torre da Holanda (refeita, porque o tijolo lia grosso), o aqueduto da Provença e a abside da Capadócia (sem elas as colunas gregas ficavam nesses dois), o moinho de calcário, o de toras do Inverno, a argola (refeita) e a plataforma.

## Como funciona

`Theme.epoch` e `Theme.platform` (`docs/MECANISMOS.md`). Só aparência: a peça nova fica no mesmo lugar da antiga, o sorteio do resto da peça não muda e os saves não são tocados. `?epoca=base` volta às de antes (o nome da peça especial nos avisos continua o novo).

Na Holanda a plataforma de hoje estava enterrada no dique: só o telhado saía da grama. A casa de pedágio fica na coroa do aterro, com muro de arrimo.

À noite, as torres de fogo e de lanterna abrem uma poça de luz; o facho que gira ficou só no farol de verdade.

## Conferido

- `tests/epoca.ts`: todos os desenhos montam dentro do teto de triângulos, com o pé no chão e na área da peça antiga; nenhum tema fica com as colunas gregas; 160 peças por tema saem iguais às de antes, tirando os lotes trocados.
- Custo na Alta, partida automática até o fim, com e sem `?epoca=base`: Egito 440 contra 424 mil triângulos (+3,8%), Provença 323 contra 314 mil (+3,0%), Holanda 266 contra 263 mil (+0,9%); no máximo um draw call a mais.
- Pacote: de 2.846 para 2.955 KB (de 960 para 998 comprimido). O teto do smoke subiu para 3.000 e 1.015.
- Não medido em placa de vídeo real. As justificativas históricas são de conhecimento geral, sem fonte específica consultada.
- Pranchas, tiradas de partidas (menos a de poços, da galeria): [ruínas](pranchas/ruinas.jpg), [torres e faróis](pranchas/torres.jpg), [moinhos](pranchas/moinhos.jpg), [paradas e plataformas](pranchas/paradas.jpg), [poços, baús e moedas](pranchas/pocos-baus-moedas.jpg), [as que entram ao lado das de hoje](pranchas/convivem.jpg), [à noite](pranchas/noite.jpg).

## Fica como estava

A moeda e o baú dourados nos temas em que a recomendação era deixar (Holanda, Brasil, Alpes, Provença e Nova Inglaterra; na Capadócia, só a moeda; no Inverno, só o baú). A direção de cada ruína depende de como a peça foi girada ao ser posta.
