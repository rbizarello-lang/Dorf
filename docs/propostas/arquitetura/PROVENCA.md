# Provença: a rodada de arquitetura

Dezembro de 2026 (21/12). Pedido do Roger: dar à Provença a rodada de arquitetura própria que a Holanda, os Alpes, o Egito, o Brasil e o Oriente já tiveram (casas por era, vila, praça e os detalhes que ficaram de fora). Mesmo método do [ESTUDO.md](ESTUDO.md): a forma correta pela D1 (rigor histórico), a cor forte só onde é verossímil, tudo atrás de `?arquitetura=base` (`Theme.archBefore`), custo abaixo dos 10% de triângulos e de chamadas.

## O que o tema já tinha

A Provença entrou no catálogo em 03/12 (PR #176) com boa parte do que as outras rodadas fizeram: o telhado de telha-canal com a génoise (`roof: 'canal'`), a primeira era de pedra crua (`Theme.early`), o marco esculpido (a igreja românica de campanário de parede, ou o pombal de torre, os dois do Blender, A7), o Centro da vila próprio (`center: 'praca'`, da fonte entre cabanons à prefeitura com a torre do relógio e a gaiola de ferro do sino), a maravilha (o Palácio dos Papas), o moinho de torre de Fontvieille, a bergerie, as bories da garrigue e os dois segredos de pedra (a abadia de Sénanque e o lavadouro).

O que destoava, nas capturas da `main` (`722644e`, `seed=11`, 90 peças, Alta):

1. **A casa provençal sem persianas.** As casas usavam o acabamento `caiado` do casario mineiro: cunhais e cimalha pintados de verde, azul ou lavanda nas quinas, molduras coloridas nas janelas. Na Provença a cor da fachada está nas persianas de madeira (os *volets*) e na porta; as quinas e as molduras são de pedra ou do próprio reboco [F1, F2]. Era o desvio mais visível: de longe a vila lia como enxaimel azul.
2. **Casa alta solta vira torre.** A casa de aldeia (`tall`, três andares) ficava solta no meio da rua, como na Holanda antes do piloto. Nas aldeias empoleiradas (Gordes, Roussillon, Lourmarin) ela é geminada, parede-meia, em fileira [F3].
3. **Sem a casa rica.** Faltava a bastide: o bloco quadrado de dois andares, de fachada simétrica e telhado de quatro águas [F4]. Toda casa era de duas águas.
4. **O mas sem a parreira.** O mas é a casa comprida de costas para o mistral, com a fachada sul aberta e a *treille* (parreira armada) ou uma árvore de folha caduca fazendo sombra à porta [F2, F5].
5. **Nenhuma casa subia na terceira era.** Pela regra de `risingKind` (o tipo mais raro que cabe num sobrado, de peso até 0,35, não `minor`), nenhum dos três tipos se qualificava: o Burgo do mercado era igual à Aldeia.
6. **A beira do caminho sem nada do lugar.** O marco de pedra genérico de todos os temas; faltavam o oratório de beira de estrada, o calvário de missão e a fonte de praça de fuste [F6, F7], que estavam no pedido do Roger (o chafariz de praça e o marco de légua).

## O que mudou

- **Persianas (`trimStyle: 'persiana'`).** Cada janela ganha as duas folhas abertas contra a parede, na cor do `trim` do tipo, com a moldura de pedra clara (`SHUTTER_FRAME`); a porta também tem moldura de pedra. As folhas ficam na versão de longe da casa (`farKeep`): são a cor da vila vista de cima. A janela fica mais alta que larga (altura de 1,38 vez a largura: 0,024 na casa alta e no mas, 0,022 na bastide, 0,018 na casa térrea, para as folhas não cobrirem a porta nem os cunhais), e cada janela com as folhas ocupa o dobro da largura, então a casa de aldeia alta tem uma janela por andar, o mas uma de cada lado da porta e a bastide os três vãos. O soco escuro da parede some (fator 0,9): o reboco desce quase igual até o chão.
- **Tons de persiana pela época:** verde-acinzentado, cinza-azulado e castanho-avermelhado [F1]; o azul-lavanda fica numa casa térrea só (é mais do turismo do século XX) e o cabanon tem a madeira sem tinta.
- **Casa de aldeia em fileira (`Theme.rows`),** como a casa de canal da Holanda: as casas extras de cada rua encostam na dominante, parede com parede. Ganha a trave da polia do sótão, por onde subia a forragem [F3].
- **Bastide (`roof: 'canal4'`, `canalHipRoof`):** quatro águas de telha-canal na mesma inclinação baixa do telhado de duas águas, cumeeira curta, telhas de capa nos espigões e a génoise de três fiadas nos quatro lados (a casa de aldeia tem duas) [F8]. No corpo `sobrado`: três vãos simétricos, cunhais de pedra em blocos alternados e o patamar de dois degraus na porta.
- **Mas com a parreira (`treilleParts`):** dois esteios de ferro, as varas que saem da parede, a copa de folhas e o tronco torto da videira, na frente da porta.
- **A casa térrea que sobe:** um tipo novo de casa térrea de aldeia (peso 0,12) vira sobrado no Burgo do mercado (`RISE.persiana = 'sobrado'`).
- **Enfeites de rua (`PropKit`):** o marco de légua caiado com a faixa vermelha das rotas nacionais (`borne`, no lugar do marco genérico), o oratório de nicho em arco com teto em pirâmide e cruz de ferro (`oratorio`, na rua e na beira do campo), o calvário de missão de cruz de ferro sobre três degraus (`calvario`, a partir da segunda camada da Paisagem viva) e a fonte de praça de fuste com quatro bicas e urna (`fonte`, na pracinha da peça a partir da segunda camada; o cocho de pedra fica na primeira).

`?arquitetura=base` devolve as casas e os enfeites de antes (`HOUSES_BEFORE`, `DETAILS_BEFORE`).

Uma mudança vale também com a chave, por não ter forma antiga a guardar: a génoise da telha-canal de duas águas passou de caixas a faixas (`genoiseRow`, a mesma figura com menos triângulos, para a bastide caber no teto de `tests/house-lod.ts`). A fileira (`Theme.rows`), que a chave desliga, encosta todas as casas extras da rua, não só a casa de aldeia, como na Holanda: o mas e o cabanon também entram nela. Na fileira a casa não gira nem recua, então o mas atravessado numa encosta forte (o desnível sob a pegada acima de `LONG_BLOCK`) fica fora dela e o lote tenta outra casa: sem isso a Provença tinha 15 de 195 mas sobre bloco de pedra alto, e o teste `foundations` (do PR #282) passava do teto de 2,5% somando todos os temas.

A primeira revisão independente pediu três correções, feitas: as persianas da casa térrea cobriam a porta (a janela ficava no eixo dela), as folhas de fora da bastide passavam por cima dos cunhais, e a bastide de quatro águas aparecia já na primeira era (o `canal4` entrou em `EARLY_THATCH`, então a era I usa o telhado de `early`).

## Pranchas

- [provenca-vila.jpg](pranchas/provenca-vila.jpg): a vila de perto, a bastide com a casa de aldeia e a vista de jogo, antes e depois (`seed=11`, 90 peças, Alta, WebGL2 por software).
- [provenca-eras.jpg](pranchas/provenca-eras.jpg): a mesma peça de vila nas quatro eras, antes e depois.
- [provenca-rua.jpg](pranchas/provenca-rua.jpg): os enfeites novos na galeria e a fonte de praça com o mas de parreira numa partida.

## Custo

300 peças, Alta, `seed=42`, WebGL2 por software (SwiftShader), mesmo build, com e sem `?arquitetura=base`:

| Vista | Triângulos antes | depois | | Chamadas antes | depois | |
|---|---|---|---|---|---|---|
| De perto (zoom 9) | 2.493.031 | 2.467.961 | −1,0% | 153 | 160 | +4,6% |
| Mapa inteiro | 1.290.003 | 1.261.890 | −2,2% | 121 | 128 | +5,8% |

As instâncias caem de 40.857 para 40.029: a fileira junta as casas extras e o enfeite novo troca o marco antigo. As chamadas a mais são os pools dos enfeites novos (oratório, calvário, fonte, marco de légua) e o da bastide. Média de triângulos por casa em `tests/house-lod.ts`, todos os temas, eras 1 a 3: 283,6 com a Provença sozinha (teto 284,2). Com as rodadas paralelas do Inverno, da Nova Inglaterra e da Capadócia a média passa do teto: as threads combinaram que o PR que passasse do teto subiria `NEAR_SLACK` para 1,05, e foi este: com a Capadócia na main a média deu 284,6 (teto novo 289,7).

## Ficou de fora

- **O campanário de ferro forjado** como marco próprio (a gaiola em bulbo sobre a torre do relógio, a mais provençal das silhuetas [F9]): ele já está no Centro da vila, na prefeitura da terceira e da quarta era. Um marco novo passaria pelo pipeline dos marcos do Blender (A7), que é do Astra.
- **As passagens cobertas e a calada:** pedem ruas que atravessam a peça, como a frente contínua de canal da Holanda.
- **O mas em L e os anexos em escada (*toits en escalier*):** o corpo `annex` é de um degrau só; ficou o mas comprido.

## Fontes

- [F1] DRAC PACA, ficha "Les couleurs" (Vaucluse): reboco na cor da areia local, ocres; persianas em cinza-esverdeado, cinza-acastanhado, cinza-azulado, castanho e castanho-avermelhado; porta mais escura que as persianas. https://www.culture.gouv.fr/Media/Regions/Drac-Paca/Files/Aides-demarches/Demarches-et-conseils-architecture-patrimoine/Fiches-conseil/udap-de-vaucluse/Fiche-conseil-Les-couleurs
- [F2] DRAC PACA, "Les typologies architecturales en PACA": parede-meia e continuidade da casa de aldeia; molduras de pedra ou pintadas; treille ou árvore de folha caduca na fachada sul. https://www.culture.gouv.fr/Media/Regions/Drac-Paca/Files/Politique-culturelle/Transition-ecologique/Performance-thermique/Les-typologies-architecturales-en-PACA
- [F3] Wikipédia, "Village perché": casas em altura de até quatro ou cinco níveis com o sótão, térreo de estábulo, polia para a forragem, fachada estreita de uma ou duas janelas. https://en.wikipedia.org/wiki/Village_perch%C3%A9
- [F4] Bastide: vários andares, quatro águas, janelas maiores que as do mas, porta no eixo. https://michaelzingraf.com/en/group/blog/architecture/mas-or-bastide-understanding-architectural-differences
- [F5] Wikipédia, "Mas (Mediterranean farmhouse)": planta retangular comprida, frente e porta ao sul, norte sem janelas, cresce em comprimento. https://en.wikipedia.org/wiki/Mas_(Mediterranean_farmhouse)
- [F6] Oratórios de Cabannes: pedestal sobre degraus, nicho de arco pleno, teto em pirâmide com cruz de ferro. https://provence-alpes-cotedazur.com/que-faire/culture-et-patrimoine/lieux/oratoires-de-cabannes-cabannes-fr-3663817/
- [F7] Wikipédia, "Fountains in France": a fonte de fuste, bacia redonda com a coluna das bicas no meio. https://en.wikipedia.org/wiki/Fountains_in_France
- [F8] PNR do Verdon, ficha 4 (carpintaria e cobertura): telha-canal de 27% a 35% de inclinação; génoise de duas a três fiadas conforme a altura da fachada. https://www.parcduverdon.fr/sites/default/files/pnrverdon/pdf/2013_archietsavoirfaire_fiche4_charpentecouverture.pdf
- [F9] "Campaniles of Provence": a gaiola de ferro vazada contra o mistral, sobre torres de relógio, igrejas e beffrois. https://frenchmoments.eu/campaniles-of-provence/
- [C] Não conferido numa fonte: a génoise mais funda como sinal de riqueza (é folclore corrente; aqui só segue a altura da fachada, como diz [F8]); a faixa vermelha do marco de légua como regra antes de 1935.
