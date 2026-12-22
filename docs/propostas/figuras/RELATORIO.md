# Árvores, bichos, gente, veículos e ofícios: relatório

22/12/2026. Pedido do Roger: aprimorar árvores, animais, veículos (com o trem), arbustos e flores, avaliar as construções, buscar referências e ser detalhista. O plano anexado por ele foi seguido: esculpir em código, exagerar cabeça e pernas como numa miniatura, superfície suave com aresta viva e bichos primeiro.

## O que mudou

- **Bichos, gente, barcos e veículos** (`kits/figura.ts`, `bichos.ts`, `gente.ts`, `barcos.ts`, `veiculos.ts`): 26 bichos, 11 ofícios, 6 barcos e 5 veículos esculpidos. Cada um tem três níveis de detalhe da mesma figura numa geometria só; o lote mostra um deles, sem material nem chamada de desenho a mais. Pernas, pescoço, rodas e bielas se movem pelo atributo `joint`.
- **O trem:** locomotiva com caldeira, cúpulas, limpa-trilhos e bielas, tênder, carro de passageiros e vagões.
- **Árvores e arbustos:** as copas ganharam uma casca de folhas que recorta a silhueta; os galhos afinam na ponta; o anel de árvores detalhadas conta também o primeiro plano. O arbusto passou a ter o nível de perto das árvores.
- **Flores, capim e tulipa:** flores com haste, pétalas, miolo e folhas no lugar dos triângulos soltos; a tulipa é um copo de seis pétalas.
- **Construções:** as casas estavam bem (estudos de arquitetura de 21/12). As fracas eram as de interação e as peças especiais, feitas de caixas. Foram refeitos em `kits/oficios.ts`: serraria, apiário, cercado, celeiro redondo, silo, poço, mureta, estação, moinho d'água e farol. Em `kits/vila.ts`, vasos, canteiro, cestos, sacos e marco. As árvores das praças da Nova Inglaterra, da Provença e da Capadócia usam os mesmos tufos.

- **Cercado do pasto:** a cerca de três bichos ficou 1,5 vez maior em todos os temas (`settleHerd`, `tileBuilder.ts`), porque os bichos esculpidos não cabiam na antiga. Com `?figuras=base` ela volta ao tamanho de antes.
- **Achado no caminho:** a pilha de lenha do quintal era pedida pela peça e nunca aparecia sem `?jardins=vivos` (faltava a geometria, já na `main`). Agora aparece. `tests/kit-keys.ts` cobra a geometria de toda chave que uma peça pede.

## O que a primeira revisão achou

As pedras soltas tinham sumido de perto nos nove temas e as pernas dos bois do carro giravam como roda. Os dois foram corrigidos e têm teste (`kit-keys`, `figuras`). O sumiço das pedras também era a causa da diferença no teste de cena (`regional-provenca`). As flores do Inverno viraram galantos, com sinos que se leem na neve; o olmo da praça ganhou massa na vista de jogo e o lariço, um miolo que esconde o tronco.

## Como ver

`?figuras=base` volta às figuras de antes. O resto não tem chave: compare com um build anterior. As pranchas estão em `pranchas/`: `1-figuras-e-trem`, `2-construcoes`, `3-holanda`, `4-inverno`, `5-nova-inglaterra` e `6-alpes` (as duas primeiras fora da partida, com o mesmo enquadramento dos dois lados).

## Custo

Smoke (`SMOKE_GROUP=orcamento`), Holanda, WebGL2 por software, sem GPU. Nada foi medido em placa de vídeo.

| Cena (Alta) | main antes | agora | variação | teto |
|---|---:|---:|---:|---:|
| 61 peças, triângulos | 328.934 (medida do teto) | 321.402 | -2% | 378.000 |
| 61 peças, chamadas de desenho | 160 (medida do teto) | 156 | -3% | 168 |
| 300 peças, mapa inteiro, triângulos | 1.400.616 | 1.536.408 | +10% | 1.791.000 |
| 300 peças, mapa inteiro, chamadas | 183 | 181 | -1% | 213 |
| 300 peças, de perto, triângulos | 3.052.426 | 3.826.966 | +25% | 4.100.000 (era 3.558.000) |
| 300 peças, de perto, chamadas | 237 | 233 | -2% | 269 |
| 61 peças, memória JS na CI | 81 MB | 86 MB | +6% | 96 (era 86) |

As linhas de 300 peças comparam a `main` (`5fcbe4a`) e a mudança na mesma máquina; as de 61 comparam com a medida anotada no teto. A memória sobe porque cada figura guarda três níveis de detalhe (4,4 MB de arrays na Holanda). De perto a mudança passa da regra dos 10%: o teto subiu com o motivo em `scripts/smoke.mjs`, porque é de perto que as figuras novas aparecem. O maior peso é da gente e dos bichos (cerca de 226 triângulos por figura, contra 97) e das árvores do anel do meio.

O que pesou na primeira medida e foi enxugado: tulipa (114 para 83 triângulos), flor do prado (80 para 55), capim (27 para 21), poço (424 para 352, com forma leve de longe), mureta (132 para 84, idem) e os galhos das árvores de longe (de três para um).

## O que fica em aberto

- Medir em GPU real, no jogo publicado.
- Com a câmera encostada numa copa ainda se veem as folhas uma a uma, como papel recortado.
- A troca para a forma leve de lavoura, flor e capim vale para o tabuleiro inteiro, pelo zoom. Emprestar só as plantas da tela, como as árvores já fazem, é a próxima folga de triângulos de perto.
- Monumentos, marcos de pedra, shaduf e tesouro ainda são simples.
