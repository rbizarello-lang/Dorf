# Montanhas, morros e pesca no gelo: relatório

22/12/2026. Pedido do Roger: os pontos de pesca do Inverno Nórdico estavam com visual ruim, e as montanhas internas do tabuleiro, "muito abruptas, com desenho pobre".

## O que estava errado

- **Montanha:** um bloco de facetas grandes pousado no pasto, com a barra recortada à mostra e sem nada em volta que preparasse a subida.
- **Morro:** uma calota lisa, de cor chapada, que lia como uma bolha.
- **Pesca:** a barraca era uma pirâmide de quatro faces, o abrigo uma caixa e o buraco um disco cinza. A neve da estação cobria a água e o gelo, e tudo virava o mesmo cinza-claro.

## O que mudou

- **O chão sobe até a serra** (`src/render/mound.ts`): o morro e o sopé da montanha viraram relevo do próprio terreno, com a mesma grama, a mesma neve e a mesma sombra em volta. A emenda com a peça vizinha fica em altura zero, e o sopé desvia das casas, da água e das vias.
- **Serra redesenhada** (`peakGeometry`, `relief.ts`): mais cumes e contrafortes, facetas irregulares, menos altura para a mesma largura, pé enterrado no sopé e capim que sobe pelas faces de baixo. A neve (e a mata da chapada, no Brasil) assenta por face, com borda nítida, acima de uma linha de altura. Plantas do tema crescem nas prateleiras da rocha.
- **Cor da rocha** (`materials.ts`, `blend`): a tinta da serra entra no vértice. Antes a cor e o peso da tinta eram interpolados em separado e clareavam a passagem da rocha para o mato.
- **Pesca** (`src/render/kits/pesca.ts`): tenda de varas com o fogo aceso dentro, cabana de tábuas sobre patins com chaminé e janela acesa, varal de bacalhau, trenó, lenha, balde, e o buraco com água escura, borda lascada, picareta e peixe. O gelo do lago fica mais azul e menos coberto de neve, para o acampamento ler de longe.

`?serra=base` volta ao maciço e ao morro de antes. A pesca não tem chave: compare com um build anterior.

Nada mudou na regra, na pontuação, na sequência de peças nem no save. É só aparência.

## Custo

WebGL2 por software, sem GPU. Nada foi medido em placa de vídeo; os itens foram para a lista única de medidas da thread de mapas grandes.

| Cena (Alta) | antes (`b1f055d`) | agora | variação | teto |
|---|---:|---:|---:|---:|
| Holanda, 300 peças, mapa inteiro, triângulos | 1.535.542 | 1.537.274 | +0,1% | 1.791.000 |
| Holanda, 300 peças, mapa inteiro, draw calls | 181 | 179 | -1% | 213 |
| Holanda, 300 peças, de perto, triângulos | 3.828.482 | 3.823.137 | -0,1% | 4.100.000 |
| Alpes, 60 peças, triângulos | 1.002.967 | 1.009.839 | +0,7% | |
| Provença, 60 peças, triângulos | 977.466 | 988.945 | +1,2% | |
| Inverno, 60 peças, triângulos | 931.381 | 977.043 | +4,9% | |

O aumento do Inverno vem dos acampamentos de pesca, que são a cultura do tema. A linha dele foi medida antes do último retoque nas montanhas; as outras são da versão final.

## Como foi conferido

- `npm test`: os 64 testes passaram. `tests/tile-relief.ts` foi reescrito: um oráculo próprio lê a malha do chão triângulo a triângulo e confere, em partidas de verdade, que o relevo zera na emenda, não cobre água, não passa da inclinação máxima, que toda planta pisa na malha ou na rocha, que a serra cabe na peça e que a beira dela chega ao chão. `eggs` e `village-terraces` passaram a contar o relevo do chão.
- Teste de cena (jogar peça a peça dá a mesma cena que reconstruir): `cordada-chamonix`, `corredeira-relevo`, `desfazer-rapido` e `regional-provenca`, com as variantes. A lista inteira roda na CI.
- Smoke `orcamento-300-alta`: dentro de todos os tetos.
- Capturas de antes e depois no Brasil, nos Alpes, na Provença e no Inverno, de dia e de noite, com o mesmo enquadramento: `pranchas/1-montanhas.jpg` e `pranchas/2-pesca.jpg`.

## O que as revisões acharam

1. **Na costa, a rocha de parte das serras passava da borda da peça e ficava no ar.** O jogo publicado já tinha o defeito em 65 de 573 serras medidas (25 partidas de 60 jogadas no Clássico, seis temas), e a primeira versão deste trabalho mais que dobrou isso. A serra agora encolhe até caber na peça.
2. **O primeiro conserto punha uma saia no kit, que aparecia por baixo da peça enquanto ela cai.** A saia passou para a malha da peça: só existe onde o chão cai debaixo da rocha e não passa do fundo da peça.
3. **Conferindo isso com a peça montada como no jogo, o teste achou mais um:** a malha do sopé passava da borda e pairava até 0,2 sobre a costa. Agora ela para rente à borda.
4. **No Relevo e na Terra, a saia se soltava da rocha.** Nesses modos o desenho é deslocado (o encaixe fluido): a rocha andava inteira e a saia, ponto a ponto, com até 0,39 de afastamento. Agora a serra procura o lugar dela na peça deslocada (recua e, quando ainda não cabe, encolhe: até 80% do tamanho nas partidas medidas) e a saia é refeita sobre o chão já deslocado. A rocha já pairava na maioria das serras desses modos antes deste trabalho.

Também saíram das revisões: as plantas pisam na malha desenhada, nenhuma casa nasce debaixo da rocha, os degraus da vila não contam mais como relevo no mapa de alturas e a cota do chão não muda quando a vila cresce. `tests/tile-relief.ts` cobra tudo no Clássico, no Relevo e na Terra, nestes dois com a peça já deslocada.

## O que ficou de fora

- A cordilheira em volta dos temas (`relief.range`) e os platôs não mudaram: o pedido era das montanhas de dentro do tabuleiro.
- Medida em GPU real, adiada por decisão do Roger de 22/12.

# Segunda rodada (22/12/2026, noite)

Pedido do Roger: "Melhorou, mas ainda podemos avançar." Um agente Sonnet avaliou e propôs, outro agente criticou, e o Opus consolidou em `PLANO-2.md`.

## O que mudou

- **Serras por família** (`src/render/serra.ts`, campo `relief.form` do tema): `alpina` (Alpes, Inverno), `mesa` (Brasil), `cuesta` (Provença), `velha` (Nova Inglaterra) e `pilares` (Oriente). O relevo é um campo de altura, e a malha gasta os triângulos onde a forma muda (`triangulate.ts`), com a versão de longe tirada do mesmo campo.
- **Neve e mata por pixel:** a borda nítida não segue mais as facetas; a calha escurece e a crista clareia (`cragCover*` em `materials.ts`).
- **Clareira:** as árvores do pé da serra baixam ou saem, e as pedras ficam menores e enterradas. A serra reserva uma área um pouco diferente, então em parte das peças com serra outra planta mudou de lugar.
- **Lago congelado:** saiu o véu de neve que a estação punha sobre o gelo. Entraram margem turquesa, gelo mais fundo no meio, fraturas longas com uma segunda leitura abaixo da superfície e línguas de neve com relevo. O gelo vai até a borda da peça, e a margem junto a outro lago depende só da borda comum.
- **Malha do gelo:** triângulos vizinhos agora dividem os mesmos pontos e sobem o mesmo tanto (`Buf.drape`, `even`). As frestas entre eles apareciam como fios pontilhados.
- **Pé da serra** com contorno miúdo e irregular: com 16 lados iguais, onde o chão desce, ele lia como um polígono recortado.

`?macico=base` volta às serras da primeira rodada, e `?lago=base` ao gelo dela. Nada mudou na regra, na pontuação, na sequência de peças nem no save.

## Custo

300 peças, Zen com a Paisagem viva, Alta, WebGL2 por software, contra o mesmo build com `?macico=base&lago=base`:

| Cena | antes | agora | variação |
|---|---:|---:|---:|
| Inverno, triângulos | 1.412.837 | 1.481.896 | +4,9% |
| Inverno, draw calls | 121 | 121 | 0 |
| Alpes, triângulos | 1.252.052 | 1.251.334 | -0,1% |
| Alpes, draw calls | 115 | 115 | 0 |

O aumento do Inverno é a malha do gelo, que se divide por inteiro só na peça de chão mais curvo. A primeira versão dividia sempre e custava 18%. Os orçamentos do smoke são da Holanda, que não tem serra nem gelo.

## Como foi conferido

- `npm test`: a suíte inteira passou (70 execuções); os testes que leem a serra e o chão rodaram de novo depois dos últimos ajustes.
- `tests/serra.ts`, novo: a rocha acima do sopé contra o maciço anterior, o teto de triângulos, malha sem furo, silhueta de longe, clareira, gelo até a borda da peça e nenhuma planta sobre ele.
- Smoke: `webgpu-alta` (Inverno), `provenca` (WebGPU), `buffers-de-vertice` e `orcamento-300-alta`, dentro dos tetos.
- Capturas: `pranchas/3-serras-a.jpg`, `4-serras-b.jpg` e `5-lago.jpg`; à parte, os modos Relevo e Terra e o Inverno com a luz do PR #300.

## O que foi tentado e não entrou

- **Serra esculpida no Blender com erosão:** bonita sozinha, mas no jogo mostrava metade da rocha de hoje acima do sopé (0,219 contra 0,441) e lia como um punhado de agulhas.
- **Gelo quase preto:** passava por água, que é borda estrita; quem joga precisa separar os dois num relance.
- **Textura nova para as fraturas:** o material do chão já usa 15 das 16 garantidas; elas foram para o alfa livre da `brushTex`.

## O que ficou de fora

- Cordilheira em volta dos temas e platôs, como na primeira rodada.
- Medida em placa de vídeo, adiada por decisão do Roger de 22/12.
- Os casos de cena (jogada a jogada contra a reconstrução) não rodaram aqui: ficam com o fluxo `Cena` da CI.

## O que a revisão achou

1. **As janelas das chaminés e do mosteiro da Capadócia apagavam à noite.** A cobertura de neve e mata lê o mesmo atributo que acende janela, e a opção valia para toda rocha. Agora vale só para a serra (`cover`), e `tests/serra.ts` cobra isso em todos os temas.
2. **Montar uma peça do lago ficou mais lento,** porque a margem era medida de novo a cada triângulo. Agora se mede uma vez por ponto.
