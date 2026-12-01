# Vila como lugar (item 3.1) e gente nas ruas

Pedido do Roger em 01/12: privilegiar os detalhes vivos (gente, barcos, bichos, enfeites). Esta etapa faz o 3.1 do `PLANO.md` e a parte "pessoas nas ruas e barcos nos rios" da onda V; os enfeites por tema, as carroças, os trens, o lavrador, o rebanho e a beira d'água ficam com a outra frente. A Holanda e a lavoura não mudaram.

## O que entrou

- **Quintais** (`tileBuilder.ts`, bloco "Vida na vila", gerador à parte `YARD_SEED`): atrás de cada casa, do lado de fora da rua, um quintal de grama (decalque com o peso de prado, então pega o detalhe do capim), com tufos e, por sorteio, um canteiro de flores ou uma horta de arbustos em fila. Na divisa de fora corre uma mureta baixa de pedra e, em 60% dos quintais, outra num dos lados (kit novo `mureta` em `lib.ts`, um lote por região). O resto da peça sai igual. `?vila=base` volta à vila sem quintais.
- **Moradores** (`life.ts`, `Villager`): até 2 por peça de vila (60 no total, dentro do `FOLK_MAX`) andam da borda até a praça, param de 1 a 3 s e seguem por outra rua, passando para a peça vizinha quando ela também é vila. Usam o lote `folk:sack` dos aldeões, sem draw call a mais; somem à noite e só aparecem de perto, como os outros. `window.__morador(i, zoom)` leva a câmera ao i-ésimo; `__stats.life.villagers` conta.
- **Barcos**: até 4 por rede de rio (era 3), um a cada 4 peças (era 6), em redes de 2 peças ou mais (era 3), teto 20 (era 14).

## Custo

Caso `buffers-de-vertice` do smoke (Holanda, 61 peças, Alta, Zen com a Paisagem viva): draw calls 140 → 146, triângulos 329 mil → 343 mil, instâncias 15.920 → 16.658 (todos +4 a 5%, dentro dos tetos). Programas de shader: 53, iguais.

## Capturas

`14-vila-quintais.jpg`: Brasil e Oriente de perto, com `?vila=base` e com os quintais. `15-vila-moradores.jpg`: a câmera num morador (`__morador`) no Brasil e no Oriente. Por software (SwiftShader); falta a GPU de verdade.
