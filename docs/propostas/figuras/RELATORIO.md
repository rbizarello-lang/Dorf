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
- A troca para a forma leve de lavoura, flor e capim vale para o tabuleiro inteiro, pelo zoom. Emprestar só as plantas da tela, como as árvores já fazem, é a próxima folga de triângulos de perto.
- Monumentos, marcos de pedra, shaduf e tesouro ainda são simples.

## Segunda passada: acabamento de perto (23/12/2026)

A auditoria de 22/12 apontou três defeitos desta frente vistos com a câmera perto, e da frente das serras sobrava um. Conferidos no jogo antes de mexer: os quatro existiam. Pranchas `7-copas` e `8-tulipas-neve-bagas`.

- **Copas em lascas.** Cada folha da casca tinha a normal da própria face e um tom próprio: acendia sozinha. Agora ela toma a cor e a normal da massa no lugar onde nasce (`massNormal`, atributo `nrm`, que o `kit()` usa como está), então a luz corre pela copa inteira e a folha só faz a silhueta. De perto, uma pincelada miúda no material desenha a folhagem, no plano da própria face, com uma leitura de textura a mais. A massa de copa e a da moita são marcadas pelo `tint` um centésimo abaixo do décimo (`LEAF_MARK`): fronde e agulha ficam sem a pincelada, que nelas parecia camuflagem.
- **Testado e recusado na copa:** massa lisa em lóbulos com poucas folhas (80 faces e 16 folhas por tufo), que curava as lascas mas arredondava a silhueta, sobretudo na Nova Inglaterra; casca com balanço maior, que aumentava a pegada das moitas e desviava o rebanho do tabuleiro vivo (`town`); e pincelada maior e mais contrastada (× 12), que de muito perto lia como camuflagem na Provença.
- **Tulipas.** Os discos de cor pintados no chão, um por flor, viraram pétalas miúdas em grão ao longo da fileira. As fileiras têm menos falhas (de 76% para 83% dos lugares na Alta; com 90% o custo de perto ia a 99% do teto) e a touceira é um pouco mais larga; em troca, a tulipa perdeu uma folha escondida (83 para 79 triângulos).
- **Bagas da sorveira.** Quatro bagas redondas pendendo em guarda-chuva, de perto; uma massa redonda na vista de jogo, no lugar dos octaedros que liam como cubos.
- **Neve da montanha do túnel** (viaduto dos Alpes). A neve era pintada no vértice e corria pelo triângulo. `paintCover` (`serra.ts`) corta cada triângulo na divisa, com vértices próprios de cada lado.

Custo no smoke, 300 peças, Alta, Holanda, por software, contra a `main` com o #303: 1.546.682 triângulos no mapa inteiro (eram 1.535.068) e 3.950.735 de perto (eram 3.907.264; 96% do teto de 4,1 milhões), cerca de +1% nos dois, com os mesmos draw calls (179 e 230) e 60 programas. As árvores continuam nos tetos de 900, 260 e 110 triângulos. Nada foi medido em placa de vídeo.

Sem chave de volta: a comparação pede o build de `6f876d0`, como no resto da vegetação desta frente. Testes novos: `flora` (a folha tem a luz da massa; a pincelada só na massa de copa) e `serra` (nenhum triângulo da montanha do túnel mistura neve e rocha, mesma área, nenhuma face virada).

**Revisão independente (PR #304).** Primeira rodada pediu mudanças: a borda da janela da marca caía em cima de `tint = 1` e a interpolação ligava a pincelada em pixels soltos de fronde e agulha (pontinhos nas palmeiras do Egito, na Baixa); a janela agora tem folga dos dois lados e o `flora` cobra. A normal da moita passou a girar com ela, e o teste do túnel passou a somar as áreas com direção, que é o que mostra uma face virada. A segunda aprovou e apontou a pincelada em camuflagem na Provença; a pincelada ficou mais miúda e mais suave, e a copa voltou à casca cheia de folhas (acima), o que pediu uma terceira. Ela aprovou; com a câmera encostada numa copa clara (Capadócia, Brasil) a pincelada ainda se nota como estampa.

## Terceira passada: a mata do Oriente (23/12/2026)

O Roger mandou duas capturas da mata do Oriente à noite e perguntou "Isso são Bambu?". Eram, e não liam como tal, por dois defeitos (prancha `9-bambu`):

- **Cor.** O tema vive travado na primavera, e a tinta padrão da estação puxa 35% de toda copa que não é perene para o rosa-pálido. É feita para uma mata verde que muda de estação; aqui as cores já são as da primavera, e ela deixava o bambu e a azaleia cinza e o salgueiro creme. O tema agora traz `seasonLook: { 0: {} }`, que desliga essa tinta, e o bambu entrou na lista das perenes. `tests/flora.ts` cobra o campo de todo tema travado na primavera. A cerejeira fica um pouco mais rosa: é a cor que o tema já pedia.
- **Forma.** Os colmos eram varas de quatro lados com um nó só, e as folhas, largas e poucas, se fundiam em trapos. Agora cada gomo nasce largo e escuro sobre o nó e afina, claro, até o seguinte; o colmo afina e se curva na ponta; e a folha é estreita, em raminhos que saem dos nós da metade de cima.

Com a primeira versão na mão, o Roger pediu mais: "O Bambu pode ser mais denso, mais varas, mais rico. O salgueiro mais detalhado, a cereijeira mais exuberante, com acerto de altura e localização mais periférica". O que mudou:

- **Bambu:** de 7 para 13 varas por touceira, de grossuras e idades diferentes (duas novas, curtas e sem folha), com a folha menor e em mais raminhos, e os gomos mais claros, que não somem à noite.
- **Salgueiro:** a cortina inteiriça, que lia como sino, deu lugar a 54 mechas estreitas que pendem de cinco ombros de copa, cada uma num comprimento. O vão entre elas mostra os braços e o tronco.
- **Cerejeira da mata:** mais larga que alta, com o tronco curto, quatro nuvens que se fundem numa coroa e cachos que pendem da beira. Fica abaixo do bambu e do cedro. Com `forest[].rim`, ela nasce na franja da mata e quase some do miolo. A da praça caiu de 1,9 para 1,45 de escala, porque a copa nova é mais larga.
- **Cerejeira milenar (o segredo):** a frase do Roger serve às duas, e esta era a pior: esferas lisas no alto de um tronco escondido entre os cedros. A copa agora usa a casca de pétalas das outras, em três alturas, e o kit nasce na divisa da mata com o prado, de frente para ele e com a clareira aberta (`where: 'beira'`). O gatilho passou a pedir uma borda de prado na peça. Em 40 partidas automáticas do Clássico até a 100ª peça, ela nasceu em 37 (eram 40), por volta da 38ª peça (era a 29ª). É só aparência e Almanaque: não muda pontos nem o replay.

Triângulos por árvore, de perto, na vista de jogo e de longe: bambu 884, 246 e 108; salgueiro 894, 218 e 43; cerejeira 894, 206 e 50 (tetos de 900, 260 e 110). No Oriente com 300 peças na Alta, mapa inteiro, por software e contra a `main` de antes do PR: 1.267.389 triângulos contra 1.217.623 (+4,1%) e 129 draw calls contra 130; no quadro que refaz a sombra, 1.845.284 contra 1.792.437 (+2,9%). O smoke mede a Holanda, que não tem nenhuma das três.

## Cor das copas na primavera e à noite (23/12/2026)

As capturas do iPhone do Roger mostraram a mata da Holanda cinza e a do Oriente quase preta à noite. As duas coisas aparecem igual no computador.

- **Cinza:** a tinta padrão da primavera misturava 35% de branco-rosado em toda copa de folha, na cor linear, onde a folha verde é escura: o branco dominava. É a mesma causa do bambu cinza, resolvida então só no Oriente. Em jogo, isso aparecia só na Holanda: os Alpes, a Provença, o Egito, a Capadócia, a Nova Inglaterra e o Inverno têm a estação travada fora da primavera, e o Brasil e o Oriente têm cor de estação própria. Nos travados, a tinta só se vê forçando `?estacao=0`. Agora a primavera multiplica a folha verde (`SPRING_LEAF`) e deixa em paz a que já nasce dourada, vermelha ou em flor.
- **Noite:** as copas ganham um luar da própria cor (`MOON_LEAF`), mais forte no que olha para o céu e contido na neve. A profundidade da noite (`NIGHT_DEEP`) não muda.
- **Troncos:** o material das copas não tinha a contraluz das fachadas, e o tronco à sombra fechava em preto de dia. Agora tem, só no que não é folha (`tint` zero). E a cor da estação passou a pintar só a folha: antes ela também tingia o tronco da mata no inverno e no outono da Holanda e na seca do Brasil.
- **Custo:** nenhum triângulo, draw call ou textura; só contas no material das copas.
- **Conferido** na semente 5, 24 peças, Alta, por software: os nove temas de dia, e de noite Holanda, Alpes, Provença, Egito, Nova Inglaterra, Capadócia e Oriente contra a `main`. Depois do acerto dos troncos, de novo Holanda (primavera, verão, inverno e noite), Alpes, Oriente e as milenares. Prancha em `pranchas/10-cor-das-copas.jpg`. Sem teste em Node: a conta vive no shader.

**Árvores milenares.** As capturas mostraram que sete das oito anciãs (`kits/ancias.ts`, o segredo da mata de cada tema) ainda tinham copa de esferas lisas, como tinha a cerejeira milenar. Agora a copa usa a casca de folhas (`tuft`) e o material das copas: folhagem pintada de perto, vento nas pontas, luar, e a estação (o sicômoro e a oliveira, perenes, só recebem a neve). O freixo do Inverno, nu, não muda. O lugar, o gatilho e a cor de cada uma são os de antes. Ficam abaixo do teto de 6 mil triângulos, uma vez por partida. Prancha em `pranchas/11-milenares.jpg`.

## Segunda auditoria: bagas e triângulos de perto (23/12/2026)

- **Bagas do Inverno.** Na árvore da praça, que tem quase o dobro do tamanho, as quatro bagas grandes de cada cacho liam como blocos vermelhos na distância de vila. O cacho agora é um guarda-chuva de dez bagas miúdas de perto e três na vista de jogo, dentro dos tetos da sorveira (900 e 260 triângulos). Prancha em `pranchas/12-bagas.jpg`.
- **Quem gastava de perto.** Com 300 peças na Holanda e a câmera na vila, 1,35 dos 3,92 milhões de triângulos eram tulipas, flores e capim, quase todos fora do quadro. Agora só as plantas do quadro, com uma margem, vão à placa (`viewLots.ts`). O smoke de perto caiu de 3,96 para 3,05 milhões (-23%) com os mesmos draw calls (2,98 com os troncos novos, abaixo), e o teto desceu de 4,1 para 3,5 milhões.
- **Conferido.** `tests/view-lots.ts` compara a lista com o recorte do three em 60 vistas, 240 passos curtos, 12 passeios de 40 quadros e 24 poses no limite do gatilho, com plantas na beira do quadro: nenhuma falta. Em três vistas da Holanda (semente 11, 60 peças), com e sem `?plantas=base`, só muda o que anda. Refazer a lista de 20 mil plantas leva 0,5 ms no contêiner. Com a câmera andando sem parar, o quadro gasta em JS 0,7 ms com 300 peças e 1,7 ms com 1.000 (medianas medidas antes de o cache de posições baixar a conta em uns 30%). Falta medir na placa.

## Forquilha dos troncos (pedido do Roger, 23/12/2026, 18:07Z)

Prancha: `pranchas/13-forquilha.jpg`.

"Os troncos das árvores, na parte em que começa a ramificação em galhos, está estranha." O tronco era um tubo aberto que
acabava num corte reto, e cada galho era outro tubo, mais fino, que começava no centro desse corte: lia como vareta enfiada
num cano. O galho com cotovelo eram dois tubos soltos, com degrau na emenda.

- `limb` (`kits/arvore.ts`): o galho começa dentro do tronco, abaixo da forquilha, sobe com ele e só então se abre, mais
  grosso na base. O cotovelo é um ponto do mesmo corpo.
- `bole` com `fork: true`: o tronco engrossa sob a forquilha e fecha num ombro. Vale nas 23 espécies com forquilha à vista.
- As raízes saem finas de dentro da casca, sem ponta cortada. No sorveiro os ramos nasciam acima do fim do tronco.
- Os tetos por árvore seguem (900, 260 e 110). No nível de longe só mudam a grossura e a ponta de alguns
  braços. Custo com 300 peças na Holanda, somado às bagas e às plantas do quadro: 2,98 milhões de triângulos de perto (os troncos são
  11 mil deles) e 1,56 milhão no mapa inteiro, igual a antes.
