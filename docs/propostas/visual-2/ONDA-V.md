# Visual, rodada 2, onda V: detalhes vivos

01/12/2026 · base `main` em `e019232` · itens V.2, V.3, V.4 e V.5 do [plano](PLANO.md). O V.1 (gente andando nas ruas) e os barcos ficaram com a thread da onda 2 (PR #151), para não haver sobreposição.

Diretriz do Roger de 01/12: enfeites e movimento de pessoas, barcos, trens e animais enriquecem a experiência e devem ser privilegiados. Esta onda põe coisa e gente onde o mapa estava parado: ao lado das casas, na pracinha, na lavoura, no pasto e na margem. Tudo é dado do tema (`Theme.details`, `src/themes/types.ts`), só aparência: sem `SAVE_VERSION`, sem pontos, sem replay.

## O que entrou

- **V.2 Enfeites de vila por tema.** Onze kits novos (`src/render/kits/vila.ts`): varal, banca, barris, lenha, canteiro, ânforas, lanterna de pedra, secador de peixe, rede de pesca, feno e bebedouro. Cada casa tem uma chance (50%) de ganhar um, encostado num dos quatro lados, de frente para fora, longe da rua e do caminho da porta. A vila com pracinha ganha uma ou duas bancas viradas para o poço. Cada tema escolhe quatro kits e as cores: o Egito tem ânforas e rede, o Oriente a lanterna de pedra, o Inverno o secador de peixe e a lenha, a Guanabara a rede e o varal, Chamonix a lenha, o feno e o bebedouro, o Brasil o varal e o canteiro. Pranchas `11-ondaV-vila.jpg` (no mapa) e `13-ondaV-kits.jpg` (os kits na galeria).
- **V.3 Carroças e trens à vista.** Medida de base: com 45 peças, **nenhum** veículo em 14 tabuleiros de teste (os 7 temas, sementes 7 e 11), porque a via só ganhava um a partir de 6 peças. Agora toda via de 2 ou mais peças tem a sua carroça ou o seu trem, e a rede longa ganha um a cada 6 peças, até 3 (teto de 12 no mapa, antes 8). Depois da mudança, um veículo em todos os 13 tabuleiros medidos. A locomotiva a vapor (Chamonix) solta fumaça andando, só de perto.
- **V.4 Campo e pasto.** O lavrador de enxada na beira de uma parcela (o mesmo aldeão das obras, agora na lavoura), o espantalho no meio de outra (na beira, quando a cultura é mais alta que ele: café, cana, milho, parreira), e o rebanho: de 2 a 5 bichos do tema que pastam juntos numa peça com 2 ou mais bordas de prado, às vezes com o pastor de cajado, que olha em volta. Prancha `12-ondaV-campo.jpg`.
- **V.5 Beira d'água.** A lavadeira ajoelhada na margem, virada para a água, esfregando a roupa numa pedra; fica na margem perto de uma casa, a um passo dela (colada na parede, sumia atrás da casa). Patos no lago de Chamonix e garças na margem do Brasil (os kits já existiam, entram pela `fauna`).

Gente parada (pastor e lavadeira) some de longe e à noite, como os aldeões. Os enfeites são estáticos, um lote instanciado por kit.

![Trem com fumaça, banca e lenha em Chamonix; ânforas e bancas no Egito; lanterna de pedra no Oriente; secador de peixe no Inverno](11-ondaV-vila.jpg)

*Prancha 11. Os enfeites no mapa, de perto: Chamonix (o trem passa soltando fumaça ao lado da banca da pracinha), Egito, Oriente e Inverno.*

![Espantalho no Oriente e no Brasil, rebanho com pastor em Chamonix e no Inverno, lavadeira na Guanabara e no Brasil](12-ondaV-campo.jpg)

*Prancha 12. Campo, pasto e margem: espantalhos, rebanhos com pastor, o lavrador e a lavadeira.*

![Os kits de enfeite de quatro temas lado a lado na galeria](13-ondaV-kits.jpg)

*Prancha 13. Os kits na galeria (`?gallery=prop:&theme=<id>`): Brasil, Inverno, Egito e Chamonix.*

## Como conferi

- **Teste novo** `tests/details.ts` (entra no `npm test`): 10 desenhos de peça × 160 sementes × 7 temas. Com e sem `details`, o chão, a água e toda a decoração de antes saem iguais, na mesma ordem (os detalhes usam um gerador à parte e entram depois de tudo). O que entra fica dentro da peça, fora da planta de toda casa e sem se empilhar; cada coisa só na peça que a pede (enfeite com vila, lavrador com lavoura, lavadeira com vila e água); no máximo um de cada por peça; tudo aparece na amostra; o tema sem `details` não ganha nada; cada kit tem os atributos do contrato e até 260 triângulos.
- **`npm run check`** passa (typecheck, 26 testes, build). **`npm run smoke`**: os casos WebGL2 passam, e o caso do orçamento (Holanda, 61 peças) fica em 148 draw calls (teto 160; eram 140, a diferença são as carroças); os casos WebGPU caem neste contêiner com `WebGPU Device Lost`, como na `main`, e ficam para a CI.
- **Capturas** na Alta, WebGL2 por software, `seed=11&auto=45`, de perto (`__deco('prop:', i)`, `__deco('scarecrow', i)`, `__folk(i, zoom, 'staff' | 'wash')`) e a galeria (`?gallery=prop:&theme=<id>`), nos seis temas.
- **Orçamento** (regra dos ~10% com 300 peças, `RUNS=300:high node scripts/stress.mjs`, WebGL2):

| Tema, 300 peças, Alta | Draw calls | Triângulos | Instâncias |
| --- | --- | --- | --- |
| Brasil, antes | 118 | 1405 mil | 39 478 |
| Brasil, depois | 124 (+5,1%) | 1474 mil (+4,9%) | 39 858 |
| Chamonix, antes | 101 | 914 mil | 53 156 |
| Chamonix, depois | 108 (+6,9%) | 972 mil (+6,3%) | 53 552 |

Com 45 peças a subida relativa é maior, porque os lotes novos (4 kits de enfeite, o veículo, o pastor, a lavadeira) aparecem cedo e o resto do mapa ainda é pequeno: de 5 a 10 draw calls a mais por tema (Brasil 91 para 97, Chamonix 77 para 87). A Holanda só ganha o veículo (91 para 94).

## Ressalvas

- **A Holanda ficou sem `details`** de propósito: o tema está com o Astra. O mecanismo é dado do tema; quando ele liberar, são umas 20 linhas em `holanda.ts`.
- **Enfeite é detalhe de perto.** No zoom de jogo com a ilha inteira eles não leem um a um (somam textura à vila); de perto, sim. Metade fica atrás da casa, conforme o lado sorteado e o giro da câmera, e a lavadeira também pode ficar atrás da casa da margem (na prancha 12 o Brasil está com a câmera girada).
- **Tudo em renderização por software.** Falta olhar numa GPU de verdade se a fumaça do trem e o balanço do pastor agradam.
- **Conflito provável com a onda 2** (PR #151), que também mexe em arquivos de tema e no `life.ts`: quem entrar depois na `main` mescla a `main` e resolve.

## Próximo

O que sobra da onda V: o V.1 e os barcos (thread da onda 2), a cerca de quintal, a roda-d'água girando (V.5) e os `details` da Holanda. Depois, as ondas 3 a 5 do plano, cada uma fechando com um detalhe vivo.
