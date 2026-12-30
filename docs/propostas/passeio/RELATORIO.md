# Passeio na rua

Pedido do Roger em 26/12/2026: avaliar a possibilidade e o custo de um modo "street view", com limites, para entrar no mundo do Retalhos, com o visual ganhando realismo na entrada. Avaliação completa: https://claude.ai/artifact/SrZcjBH2YMGx3jjXaU1T7P. No mesmo dia ele escolheu fazer as etapas 1 (o passeio pronto) e 2 (o realismo comum aos nove temas); as etapas 3 (vida de perto) e 4 (fachadas por tema) ele decide depois de andar no resultado.

## Etapa 1: o passeio

- **Entrar:** botão ao lado dos outros da partida, tecla G ou dois cliques numa peça. **Andar:** W A S D ou setas, ou um clique no chão; arrastar olha; Shift corre. **Sair:** Esc ou "Voltar ao tabuleiro", e a câmera volta à distância e ao ângulo de antes.
- **Limites:** só passeio (nada vai no save nem mexe na partida), só peças já postas, sem interiores, da Alta para cima, só no computador (no toque o botão não aparece). `?passeio=0` tira o modo.
- `src/render/street.ts`: descida de 2,6 s (`STREET.mix`), giro e inclinação em separado (a rotação direta deitava o horizonte), passos pela grade dos moradores (`Town.stroll`), deslizando nas paredes.
- `src/render/streetGrass.ts`: 130 mil lâminas num ladrilho em volta da câmera; lugar, cota e cor saem do mapa do chão, sem trabalho na CPU.
- `src/ui/passeio.ts`: entradas e barra; durante o passeio o jogo fica no estágio `walk` da captura.
- Som: passo na pedra, na terra e na neve; o ambiente da vista de perto; a água do lado em que ela está.

## Etapa 2: o realismo

Tudo atrás de `STREET_REAL` (`src/render/streetDetail.ts`), que vai de 0 a 1 no fim da descida. No mapa o ramo do shader não roda.

- **Tamanhos:** tulipa, flor, capim e cereais encolhem em volta do pé (`NEAR_PLANT`); floco, pétala, folha e vaga-lume caem no tamanho deles, numa caixa em volta de quem anda.
- **Chão:** grão de terra com o lado do sol mais claro, torrões, pedrinhas e folhas caídas, conforme o terreno do vértice. Sem textura nova.
- **Paredes:** tijolo, reboco, tábua, ripa ou cantaria, pelo acabamento da casa (`trimStyle` e `architecture`, nunca pelo tema), no tamanho de verdade em casa pequena ou grande.
- **Céu:** alto do céu pela hora, horizonte aceso com o sol baixo, estrelas, Via Láctea e a lua no lado de onde vem o luar.

## Amostra do Blender

`amostra/casa.py` modela no Blender (bpy) uma casa de canal com empena de pescoço: vãos recortados, caixilhos, vergas de tijolo com chave de arenito, garras com volutas, portal, telhas onduladas e a oclusão cozida nas cores. São 32,5 mil triângulos contra algumas centenas da casa de hoje. Ela está só na prévia, no lugar das casas de pescoço da Holanda, para o Roger comparar com as vizinhas antes de decidir a etapa 4. Não entra no jogo deste PR: na versão final a forma seria portada para código, como os marcos (A7), com menos triângulos e versão leve de longe.

## Etapa 4: as casas de cada tema

Escolha do Roger em 26/12/2026, depois de andar na prévia: publicar as etapas 1 e 2 e refazer as casas, a começar pela Holanda.

- **O que muda:** na rua, as nove formas da Holanda (empena em degraus, de bico, de pescoço e de sino, a casa baixa, o sobrado, o celeiro de tábua com anexo e as duas casas de junco da primeira era) ganham porta com soleira, caixilhos recuados, vergas com chave de pedra, cordões, cunhais, portas de carga, viga de içar, telha por telha e janelas nos quatro lados. A flâmula e o cata-vento da última era continuam. O tijolo pintado ficou um quarto menor, também nos outros temas.
- **Como:** a casa da amostra tinha 836 KB gravada. Aqui a forma é receita em código, desenhada e conferida no Blender (`scripts/casas.mjs`), e a oficina (`kits/fachada.ts`) serve aos próximos temas. O jogo monta cada forma na primeira vez que alguém chega perto, uma por quadro durante a descida.
- **O mapa não muda:** as casas de perto são emprestadas do lote do mapa e voltam ao subir (`tests/street-houses.ts` compara os lotes byte a byte).
- **Custo na rua** (Holanda, 60 peças, Alta, por software): 34 casas emprestadas, de 1,06 para 1,43 milhão de triângulos, de 123 para 135 draw calls, nenhum programa novo. Montar uma forma leva de 40 a 120 ms neste contêiner com três páginas abertas, e de 24 a 73 ms com uma só. No pacote, 24 KB crus e 10 comprimidos.
- **Pranchas:** `pranchas/casas-holanda.jpg` (antes e depois do mesmo ponto) e `pranchas/casas-blender.jpg`.
- **Falta:** a medida na RTX 3060. Igreja, moinho e Centro vieram depois (abaixo).

### Os outros oito temas

Escolha do Roger em 26/12/2026, depois de andar na prévia da Holanda: publicar a Holanda (PR #371) e refazer as casas dos outros oito, com uma prévia antes de publicar.

- **As 67 formas,** por tema, contando as da primeira era:
  - **Egito (11):** barro caiado sobre soco de pedra, janela alta de grade, pontas de palmeira sob o parapeito, porta com o nome do dono, terraço com escada, celeiro e talhas.
  - **Oriente (10):** a casa de comércio de treliça e cortina na porta, o armazém de losangos, o telhado de duas águas quebradas e a casa de palha.
  - **Brasil (7):** cunhais e molduras em cor, muxarabi e guilhotina, balcão, telha de capa e canal; antes, o pau a pique com o barro caído.
  - **Inverno (10):** troncos encaixados e telhado de turfa com capim; depois, a casa de tábua vermelha ou amarela com molduras brancas.
  - **Alpes (7):** o chalé de balcão recortado e gerânios, a casa engadina de cal riscada, a de pedra com o milho no balcão e a de tábuas.
  - **Provença (7):** persianas, a fiada de telhas encaixada no beiral, a parreira do mas, a bastide de cunhais, a polia da casa alta.
  - **Nova Inglaterra (7):** Cape, saltbox, Federal de porta em leque, Revival Grego de frontão, celeiro vermelho com lanternim; antes, a cabana de troncos.
  - **Capadócia (8):** o morrote de fachada talhada, o pátio de arcos cegos, a chaminé de fada e a casa de cantaria. A rocha é uma malha só, com a parede, e fica de uma cor (no mapa o alto leva a cor do telhado).
- **Como:** as peças comuns (corpo com vãos, janela, porta, beiral, telha) saíram para `kits/esquadrias.ts`; a Holanda usa as mesmas e o desenho dela não mudou (a mesma malha, vértice por vértice).
- **Custo na rua** (60 peças, Alta, por software, a vila mais cheia com 40 casas emprestadas): de 19% a 41% mais triângulos (o maior, Oriente e Nova Inglaterra, 1,7 milhão), de 6 a 12 draw calls a mais e nenhum programa novo. No pacote, 70 KB crus e 23 comprimidos.
- **Teto por casa:** a maior tem 9.854 triângulos de parede (a bastide) e 4.952 de telhado.
- **A cordada dos Alpes** (`ascentLayer.ts`) lê o lugar da casa no lote do mapa, zerado enquanto ela está emprestada: agora a casa volta antes de ser lida, e o quadro seguinte a empresta de novo.
- **Fechadas por baixo** (`fechaPorBaixo`, em `kits/fachada.ts`, nos nove temas): na encosta a casa pisa num bloco de pedra mais alto que os olhos, e pela sobra da rocha ou do anexo via-se o céu por dentro da casa. O teste olha cada casa de baixo.
- **A aurora do Inverno** passava por cima das fachadas, porque a cúpula do mapa não testa a profundidade: na rua ela se apaga (`AURORA_DOME`) e quem desenha a cortina é o céu da rua, atrás das casas.
- **Pranchas:** `pranchas/casas-temas-blender.jpg` e `pranchas/casas-temas.jpg`.

### Igreja, moinho e Centro

Escolha do Roger em 26/12/2026, depois de andar na prévia dos oito temas: publicar as casas (PR #374) e refazer igreja, moinho e Centro de cada tema para a rua, com outra prévia antes de publicar.

- **O que muda:** as 17 igrejas e marcos, os moinhos e o Centro das quatro eras, nos nove temas (64 formas), ganham na rua telha por telha, parede de tijolo, pedra, tábua ou reboco com o mesmo desenho das casas, janela com moldura, caixilho e peitoril, porta em tábuas, folhas nas copas da praça e sombra nos cantos. As pás do moinho ganham a verga, a grade de ripas e o pano (`kits/pasDaRua.ts`) e continuam girando: só a forma do lote troca.
- **Como:** a forma desses kits já tinha sido aprovada no mapa, e o que faltava era o que se vê a um palmo. Em vez de desenhar 64 obras de novo, `kits/acabamento.ts` lê as faces do kit do mapa e as cobre pela cor e pela inclinação; `kits/acabamentosDaRua.ts` diz, por família, do que cada cor é feita. O contorno fica o mesmo, então nada salta na descida. Kit de marco novo ganha o acabamento sozinho.
- **Montagem em fatias:** uma igreja leva de 150 a 400 ms para montar (o pagode do Oriente é o maior). O jogo trabalha nela 6 ms por quadro, ou 30% do quadro numa máquina lenta, a mais próxima primeiro, e a põe no lugar quando fica pronta; quem anda continua recebendo as casas. Um passo ou outro passa disso (o maior medido, 21 ms).
- **Memória:** a obra guarda um array só, intercalado; igreja e moinho servem a todas as eras, e casas e Centro da era passada saem. A soma de igrejas, moinho e Centro vai de 7 MB (Egito) a 19 MB (Oriente).
- **O mapa não muda:** marcos e moinhos são emprestados do lote e voltam ao subir; o Centro do mapa, que é uma malha só, some enquanto o da rua está no lugar. As bandeiras tremulam como antes.
- **Custo na rua** (60 peças, Alta, por software, a vila mais cheia com 40 casas e 3 ou 4 marcos emprestados, contra a rua sem nada emprestado): Holanda de 1,07 para 1,75 milhão de triângulos e de 122 para 136 draw calls; Inverno de 1,16 para 1,69 e de 121 para 130; Oriente de 1,30 para 1,93 e de 130 para 141. As casas sozinhas respondiam por até 41% a mais; nenhum programa de shader novo. No pacote, 18 KB crus e 11 comprimidos.
- **O teste** (`tests/street-houses.ts`) confere as 64 formas: dentro do teto de 80 mil triângulos, no lugar da do mapa, sem buraco (raios de todo lado contra a forma do mapa), com a bandeira intacta; e o empréstimo, a volta e a troca de era.
- **Pranchas:** `pranchas/marcos.jpg` (antes e depois do mesmo ponto, e duas de noite).
- **Falta:** a roda do moinho d'água e a neve da igreja de madeira do Inverno, que são as do mapa; a medida na RTX 3060.

## Etapa 3: a vida de perto

Escolha do Roger em 26/12/2026, depois de andar na prévia de igreja, moinho e Centro: publicar (PR #375) e refazer gente e bichos para a rua, com outra prévia antes de publicar.

- **O que muda:** a miniatura do mapa tem cabeça grande, pernas curtas e metade da altura de quem anda. Na rua a pessoa ganha proporção natural, rosto (olhos, nariz, boca, barba), mãos com dedos, cabelo e a roupa de época do tema (`folk.dress`, nove trajes), em quatro rostos por ofício; ao andar o joelho dobra. Os bichos de quatro patas e as aves ganham corpo inteiriço, com ombro, garupa e jarrete, olho com pálpebra, orelha em concha, narina, casco fendido, inteiro ou de dedos, lã e penas em camadas, e a mancha do pelo acaba em linha limpa. Vale também para carreiro, tropa, cortejo e barqueiros.
- **Tamanho:** quem anda solto cresce até 20% conforme se aproxima (sem salto na troca), e o olho de quem passeia desceu de 0,13 para 0,105: agora ele olha a gente quase de frente.
- **Como:** a forma é um quarto nível de `kits/figura.ts`, que não entra na geometria do lote do mapa: é montada quando alguém chega perto, uma por vez. `kits/pele.ts` funde tronco, pescoço e patas numa superfície só. `render/streetFigures.ts` copia, a cada quadro, matriz, cor e pose das 20 figuras mais próximas (até 1,25 de distância) para lotes à parte, e o lote do mapa as recolhe no vértice; o `Life` não sabe de nada.
- **O mapa não muda:** as sete vistas da comparação saem idênticas pixel por pixel.
- **Custo na rua** (60 peças, Alta, por software, Holanda, no ponto com mais gente em volta): de 1,62 para 1,87 milhão de triângulos (15% a mais, 223 mil nas 20 figuras) e de 141 para 147 draw calls, sem programa de shader novo. Passa da regra dos 10%, só durante o passeio, e é o pedido. O empréstimo leva 0,2 ms por quadro. Montar uma forma leva uns 60 ms no Node (a primeira, fria, perto de 250), e quase todas se montam na descida ou antes de a figura chegar ao alcance (a partir de 1,9). Ficam no máximo 36 formas guardadas, uns 2 MB cada, e todas saem ao voltar ao mapa. No pacote, 41 KB crus e 27 comprimidos.
- **O teste** (`tests/street-figures.ts`) confere as 541 formas e o empréstimo. Ele pegou um defeito antes da rua: a perna do boi no kit das rodas girava em hélice onde a pele se funde no tronco (`Figure.onWheels`).
- **Pranchas:** `pranchas/vida.jpg`.
- **Falta:** a RTX 3060; marmota, tamanduá e jacaré seguem com a forma do mapa, só alisada; frutas da feira e cestos são os do mapa.

## Acertos da medida na RTX 3060 (26/12/2026)

O Roger trouxe a auditoria do Gemini sobre a `3e5fbba` (4K, Alta, sem gente e bichos de perto): andar fica a 60 quadros por segundo, a descida tinha engasgos de 117 a 267 ms e havia quatro defeitos de imagem.

- **Os engasgos eram três coisas.** O céu e a relva da rua compilavam o programa no meio da descida; a relva mandava à placa 16 MB de matrizes iguais; e casa, gente, bicho e veículo eram montados inteiros num quadro (30 a 250 ms cada). Agora o preparo do mapa já compila os dois programas, a relva não leva matriz, e toda forma é montada em fatias que dividem um orçamento por quadro (`render/slices.ts`: 5 ms, ou 30% do quadro numa máquina lenta). Por software (30 peças, Holanda, a mesma descida): o pior quadro foi de 1.240 para 115 ms, e nenhum programa é compilado na primeira descida nem na segunda.
- **O custo com o mapa aberto** (o relatório suspeita de +0,7 a +1,1 ms de placa por causa de `streetDetail.ts`): `?passeio=0` agora tira também o código do passeio dos shaders, para medir com e sem na mesma versão. Falta a placa.
- **A memória JS do Ultra** (317 para 615 MiB no relatório) não cresceu: depois da coleta, 300 peças dão 127,9 MB na `5cd107d` e 133,7 MB na `3e5fbba`. O resto era lixo à espera de coleta; medir com `--js-flags=--expose-gc`.
- **Imagem:** a relva some debaixo da neve; o cartão de fim de partida cabe inteiro em janela baixa (o foco no botão rolava o título para fora); o lenhador, que podia nascer dentro do tronco ou da saia da conífera, dá a volta e para ao pé da árvore (`tests/details.ts` mede na malha: de 727 para 88 em 3.649, e os que sobram estão em mata sem espaço); o painel do pombal da Capadócia some na rocha num chanfro, e a janela lateral da chaminé ganha a rampa que faltava. O zebu facetado já tinha saído com a etapa 3. O burro escuro do Egito é a cor do tema, escolhida para se ler na areia, e fica.

## A feira e os arbustos

Escolha do Roger em 26/12/2026, depois de andar na prévia de gente e bichos: publicar (PR #376) e refazer para a rua a feira, as frutas, os barris, as toras e os arbustos, com outra prévia antes de publicar.

- **O que muda:** 18 formas (`kits/feiraDaRua.ts`), no lugar e no tamanho das do mapa. A banca ganha toldo com barra recortada, balança, réstia de alho, caixote ao pé e a mercadoria do lugar (`ThemeDetails.wares`, 27 produtos: queijo, tulipa e peixe na Holanda, tâmara e romã no Egito, nabo, caqui e louça no Oriente, banana e abacaxi no Brasil, abóbora e milho na Nova Inglaterra). Barris com aduelas e aros, cestos trançados, sacos amarrados, lenha com os anéis no corte, horta com repolho e tomate, vasos, ânforas, tabuleiros de damasco, tina, meda e feixes; na mata, a serraria, as toras, o toco, a pedra e a moita de frutas.
- **Os arbustos** são a mesma moita do tema com a folha no tamanho certo para quem anda na rua: 25 vezes mais folhas, cada uma num tom, e a flor na ponta da folha; no sumagre, folhas de oito pares; no mato seco, 22 varas com folhinhas.
- **Tamanho:** a banca e a tina do mapa são baixas para quem olha de pé; as da rua sobem 4 centésimos (o tampo na cintura, o toldo acima da cabeça). O resto fica como está.
- **Como:** os enfeites do mapa são uma malha só por região, sem instância para esconder. `PropLayer.lend` zera os índices do que sai e os devolve depois; o que é lote (toras, pedra, frutas) usa o mesmo empréstimo das casas. As formas saem da oficina das figuras (`Figure`), em fatias, com sete matérias novas em `figureNear` (madeira em três sentidos, barro, folha, fruta, pedra), no material das figuras: nenhum programa de shader novo.
- **Custo na rua** (60 peças, Alta, por software, no ponto com mais coisas em volta): Holanda de 1,66 para 2,00 milhões de triângulos e de 137 para 151 draw calls; Oriente de 1,79 para 2,18 e de 148 para 162. Passa da regra dos 10%, só durante o passeio, e é o pedido. A primeira medida deu o dobro: o lote desenhava as 24 vagas mesmo vazias, e agora vai só até a última cheia.
- **O teste** (`tests/street-things.ts`) confere as 189 formas e o empréstimo. Ele pegou a pilha de toras 4 centésimos fora do lugar antes de ela ir para a rua.
- **Pranchas:** `pranchas/feira.jpg` (antes e depois do mesmo ponto).
- **Falta:** a RTX 3060.

## As casas da rua no tabuleiro

Pergunta do Roger em 26/12/2026: "qual é a dificuldade de detalhar as casas no modo tabuleiro tal como no street view?". Com os números na mão (abaixo), ele escolheu levar as formas da rua para o tabuleiro só nas casas próximas, com prévia antes de publicar.

- **O que muda:** com a câmera a menos de 12 do chão que ela olha, as até 40 casas mais próximas que estão no quadro, a igreja, o moinho e o Centro usam a forma do passeio, com tijolo, reboco, telha e caixilho. Vale na Alta e no Ultra, no computador, nos nove temas. `?casas=base` volta.
- **A passagem:** as duas formas de casas, igrejas, moinhos e do Centro se dissolvem uma na outra em 0,45 s, pixel a pixel, com um ruído que muda a cada quadro. A fração mora num canto da matriz da instância que ninguém lia (`Pool.melt`): nenhum buffer, atributo ou programa de placa a mais.
- **Sem piscar:** a casa leva para o lote de perto o índice que tinha no do mapa (o `w` da segunda coluna da matriz), e a pincelada e as janelas acesas não se sorteiam de novo; a peça vizinha refeita, a encosta refeita e o desfazer reescrevem as casas do mapa; as que já estavam de perto voltam inteiras. A virada de era devolve todas e as novas entram aos poucos.
- **Custo** (Holanda, 300 peças, Alta, por software): mapa inteiro igual; de perto, de 3,06 para 4,08 milhões de triângulos e de 244 para 268 draw calls no quadro que refaz a sombra guardada, e metade disso nos outros. Todas as casas de perto dariam uns 10 milhões, e 31 com 1.000 peças: por isso só as próximas. Uma casa da rua tem umas 35 vezes os triângulos da do mapa.
- **Prancha:** `pranchas/casas-tabuleiro.jpg` (três temas, antes e depois do mesmo ponto).
- **O que troca de uma vez:** as pás do moinho, que giram no lote da vida.
- **A revisão pegou** a casa do mapa que só reaparecia no fim da volta (buraco ao afastar a câmera) e os telhados de cúpula e as casas escavadas, cujos materiais não sabiam se dissolver; os dois têm teste.
- **Falta:** a RTX 3060 (`casas=base` no roteiro).

## Troncos, pontes e poços

Escolha do Roger em 26/12/2026 (22:27Z), confirmada em 27/12: o que ainda andava na rua com a forma do mapa, com outra prévia antes de publicar.

- **Os troncos:** as até 24 árvores a 1,7 de quem anda, na mata, na praça, no pomar e nas sebes dos nove temas (só o bambu fica com o colmo que já tinha), ganham o tronco redondo com a casca em relevo de verdade (sulcada, em placas, lisa, em anéis, em fibra, de bétula e de plátano, `kits/casca.ts`), raízes que entram na terra e as folhas soltas na beira da copa. É a mesma receita da árvore do mapa (`miniTree` com a casca ligada), então o porte, a copa e os galhos são os dela.
- **As pontes:** a levadiça da Holanda (encontros de tijolo com quinas de pedra, correntes de elos, contrapeso cheio de pedra), o arco de pedra do Brasil, da Capadócia, dos Alpes e da Provença (aduelas, guarda com capa, calçamento), o arco de madeira do Oriente e do Inverno (tabuado, corrimão de três réguas, cabeças torneadas) e a coberta da Nova Inglaterra (treliça de ripas cruzadas à vista pela fresta e pela boca).
- **Os poços e as fontes:** sete formas: o poço de sarilho, a cisterna de adobe do Egito, o poço de Edo, o chafariz mineiro com as carrancas, o cocho dos Alpes, a fonte oitavada da Provença e a cisterna no tufo da Capadócia. Tudo no lugar, no tamanho e nas cores das do mapa (`kits/obrasDaRua.ts`).
- **Como:** pontes e poços saem da oficina das figuras, em fatias, e entram pelo mesmo empréstimo da feira; as árvores, pelo do anel de perto (`CloseTrees`), que ganhou um degrau. Nenhum programa de shader novo: a casca é um código no `glow` que o material das copas já lia.
- **Custo:** na rua (60 peças, Alta, por software, no mesmo ponto e sem o quadro da sombra), a mata da Provença vai de 1,32 para 1,55 milhão de triângulos e de 129 para 135 draw calls; a ponte coberta, de 1,82 para 2,07 milhões e de 153 para 160; a levadiça, de 1,76 para 2,08 milhões e de 155 para 164. São 13% a 18%, acima da regra dos 10%, só durante o passeio, e é o pedido. No mapa nada muda. Pacote: 36 KB crus e 14 comprimidos.
- **Engasgo:** a pior fatia de montagem de uma ponte leva 7 ms em Node; a descida na Provença, com 60 peças, continua sem programa novo e com o mesmo pior quadro (por software).
- **Os testes:** `tests/street-things.ts` (19 poços e pontes e 51 combinações de árvore e tema: lugar, tamanho, teto, e a casca que não vaza para a árvore do mapa) e `tests/street-trees.ts` (o empréstimo). O primeiro pegou uma fonte de época pedida num tema que não a tem.
- **Prancha:** `pranchas/obras.jpg` (antes e depois do mesmo ponto).
- **Falta:** a RTX 3060.

## Os últimos engasgos da descida

O Gemini mediu a descida na RTX 3060 em 4K em 27/12/2026: um quadro acima de 50 ms na Alta em WebGPU (117 ms), três em WebGL2 (o pior, 100 ms) e um no Ultra (133 ms). A caminhada já estava limpa. As três causas que ele apontou se confirmaram no código:

- **Um soluço puxava outro:** o orçamento da obra era 30% do quadro anterior, até 100 ms, e um quadro lento dava tempo de sobra ao seguinte. Agora ele sai do quadro mais curto dos últimos oito: a máquina lenta continua ganhando mais tempo, o soluço sozinho não.
- **Fatias grandes demais:** a obra só parava entre partes. Agora param também a pele (por gomo), as normais, o fechamento, a cópia para a placa (`packKit`), a pessoa e a cabeça de quem vai no barco (`Figure.whole`), e as igrejas e o Centro (`acabamentoJob`).
- **As pás do moinho** eram montadas inteiras no primeiro quadro; viraram uma obra da fila.
- **A conta ficou menor:** o alisamento, a pele e o cabelo fazem o mesmo com menos trabalho.
- **Medida em Node** (o melhor de três, Holanda, Capadócia e Inverno): a pior fatia caiu de 29 ms (o barco viking) para menos de 8, e a de gente, de 7 para menos de 5. As 984 formas dos nove temas saem iguais, número por número, às de antes: nenhuma imagem muda.
- **Falta:** a descida de novo na RTX 3060.

## Casas pequenas demais e a fazenda pobre

Pedidos do Roger em 28/12/2026 (01:33Z a 01:45Z), com imagens do jogo: "casinha na plantação ainda bastante pequena", "outro exemplo de desproporção" e "casinha com visual bastante pobre".

- **A causa:** o anexo do quintal era uma casa comum em escala 0,75 a 0,9, com chaminé, janelas e porta de meia pessoa. Em 400 peças por tema, 14% a 21% das casas eram isso; mais 1% a 12% ficavam entre 1 e 1,2 (o segundo lote da rua, a cabana do cais e a da roda d'água).
- **O anexo:** agora é uma construção de serviço, desenhada no tamanho dela (`kits/anexos.ts`): tábua alcatroada na Holanda, barro com laje no Egito, esteio e cal no Oriente, pau a pique no Brasil, tronco no Inverno e nos Alpes, pedra na Provença, tábua vermelha na Nova Inglaterra, tufo na Capadócia. A porta dá passagem a uma pessoa e abre para longe da casa vizinha; lenha, talhas, feno ou cestos ficam à porta. O lote, o bloco da encosta e o quintal são os de antes, e a troca de kit é a última coisa do `buildTile`.
- **As casas:** nenhuma tem mais a altura abaixo de 1,42 nem a escala do lote abaixo de 1,4 (1,27 a comprida): são os limites que o ensaio `?jardins=vivos` já usava. A quantidade de casas muda menos de 0,5%.
- **A fazenda holandesa** (`stolp`): junco com barriga, o espelho de telha em degraus na frente, janelas de guilhotina com folha pintada, porta com bandeira, portão do celeiro sob telhadinho, janelas do estábulo, banco e latões de leite.
- **As outras do campo:** refeitos os silos do Egito, o kura, o paiol, o stabbur e o sítio de lavoura do Brasil (casarão, caixa-d'água, carro de boi). Nos Alpes, na Provença, na Nova Inglaterra e na Capadócia o desenho ficou e a altura subiu até a porta caber uma pessoa. O celeiro vermelho e os silos também alargaram 20%.
- **Gente:** o anexo deixou de contar como moradia: ninguém mais sai pela porta dele, e a peça que o tem solta um pouco menos de gente. As cordadas continuam desviando dele.
- **De perto:** anexos, celeiros e sítio entram na troca das casas detalhadas (até 8 a 3,6 da câmera), no tabuleiro e na rua.
- **Custo** (Holanda, Alta, por software): 61 peças, de 420 para 416 mil triângulos; 300 peças, o mapa inteiro fica em 1,72 milhão; de perto, 4,45 milhões e 283 draw calls, dentro dos tetos. O anexo, o `stolp`, os silos do Egito e o paiol têm versão leve de longe. Pacote: 14 KB crus e 5 comprimidos, dentro do teto que já valia (3.379 e 1.160).
- **Os testes:** `tests/escala-casas.ts` mede casas, anexos, celeiros e sítio contra uma pessoa, nos nove temas; `tests/street-houses.ts` cobre as formas novas de perto. Em `tests/street.ts`, a exigência de peças com entrada no encaixe fluido desceu de 80% para 76%: em doze partidas por tema a média é a mesma de antes (Inverno, 80,0% para 80,3%), e a partida única do teste oscila em volta dela.
- **Segunda medida** (28/12, 14:25Z, o Roger pediu para verificar se as casinhas ainda estavam pequenas): as casas têm de 3 a 8 pessoas de altura na mediana, no porte certo, e os anexos, 1,4 a 2,1, como um rancho de verdade. O que ainda estava pequeno eram os celeiros e a sede do sítio, isolados no meio da plantação: 2,4 a 4,2 pessoas de altura por 2,5 a 3,5 de comprimento, menores que as casas da vila. Agora têm de 3,6 a 5,9 por 3,6 a 5,2 (`BARN_SIZE` em `livingBuild.ts`, `sizes` do sítio em `tileBuilder.ts`). O grande só entra onde a planta inteira fica livre de parede e de água; senão vem um médio e, por fim, o de antes. Em peças sorteadas com muita vila e água, 82% saem no tamanho do desenho. As construções dentro de uma parede desceram de 4,4% para 1,7% e as na água, de 0,9% para 0,2% (`tests/celeiro-lugar.ts`). O lugar não depende do estágio da vila: a casa vizinha conta sempre como crescida. Quem decide se a peça tem celeiro ainda é o tamanho de antes, então a quantidade é a mesma; só no Brasil a reserva maior do sítio tira o de umas poucas peças (2% das de lá).
- **Rebanhos:** em 40 sorteios na Nova Inglaterra, o bicho fica longe do pastor em 1,1% do tempo antes e 1,0% depois; com os celeiros crescidos, 0,17% e 0,14% (14 sorteios). Sobre a `main` com o #397, 1,2% e 0,8% (20 sorteios). Um sorteio só chega a 7% com e sem a mudança, então o limite de `tests/town.ts` passou de 2% para 9%, e a semente dele, de 20261226 para 1 (1 em 20 sorteios encosta um bicho numa pedra ou amontoa a fila, também na `main`). A semente de `town-gait` virou 1, que mostra o cruzamento de antes por 31 s (0 s no passo natural em 14 sementes).
- **Pranchas:** `pranchas/anexos.jpg` e `pranchas/celeiros.jpg` (antes e depois do mesmo ponto).
- **Falta:** a RTX 3060.

## A chegada colada à porta e a câmera no caixilho

Dois achados da quarta auditoria (30/12/2026): no Brasil o passeio começava a um palmo de uma porta, e na Holanda a câmera entrava na moldura da janela. Os dois aconteciam nos nove temas (90 peças por tema, em duas sementes).

- **A chegada** ia para o ponto livre mais perto e olhava para onde o mapa estava virado, sem ver o que havia na frente: 18% a 28% das vezes dava com o nariz numa parede. Agora `Town.arrive` compara os pontos em volta em 24 rumos e escolhe o que tem a rua à frente, perto do ponto e do rumo pedidos; o vão entre casas de onde mal se sai só serve se a peça não tem outro lugar.
- **A folga** até a parede era contada da casa do mapa, e a casa de perto passa dela: a porta, a moldura e o degrau avançam até 0,037. De 6% a 16% do tempo andando a câmera estava nessa faixa. Agora a folga conta com esse avanço (`SKIN`, em `walkGrid.ts`).
- **Os testes:** `tests/street-houses.ts` mede quanto cada forma de perto passa da pegada do mapa e cobra que caiba na folga; `tests/street.ts` faz 1.578 chegadas nos nove temas e no encaixe fluido do Relevo, cobra que não deem numa parede nem num vão, e que quem anda nunca entre na porta nem na moldura.
- **Prancha:** `pranchas/chegada.jpg` (antes e depois do mesmo ponto). O tabuleiro não muda.

## Conferência (26/12/2026)

- **Mapa:** sete vistas contra a `main`. Quatro saem idênticas pixel por pixel; holanda, noite e vila-perto mudam só no enquadramento automático, que desvia da barra (um botão a mais, 46 px), e com `?passeio=0` saem idênticas também.
- **Andar:** `tests/street.ts` passeia por peças de verdade nos nove temas sem encostar o olho em parede, e cruza as divisas em linha reta, com e sem o encaixe fluido do Relevo e da Terra contínua.
- **Navegador:** smoke do passeio em WebGPU e WebGL2 (desce, anda, volta com a lente e a altura de antes, desce de novo sem programa novo) e os três casos de orçamento dentro dos tetos.
- **Imagem:** `pranchas/temas.jpg` (nove temas, a Capadócia de noite), `pranchas/amostra.jpg` (a casa do Blender ao lado da de hoje, dia e noite).
- **Falta:** a RTX 3060 (depois do merge, D5), ouvir o som e o celular, onde o modo ainda não existe.

Quatro revisões por agentes de contexto limpo pediram mudanças antes desta forma. As lições: a célula livre da grade dos moradores só garante folga no meio dela; na divisa ela cai fora do hexágono e vira parede (`Town.stroll` usa o ponto um pouco para dentro, como `openAt`); no Relevo e na Terra a casa é deslocada inteira, e a folga se mede onde ela está desenhada; a lente trocada pede as cascatas do Ultra de novo; e o plano próximo da rua (0,011) tem de caber na folga do olho (0,02).
