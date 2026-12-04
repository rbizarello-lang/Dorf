# Alpes: proposta de redesenho do tema Chamonix

**Data:** 03/12/2026. **Estado (04/12/2026):** a pergunta 1 continua aberta. Já feitos, atrás de `?arquitetura=base`: o passo 1 (chalé, telhado, paleta, eras), a igreja de bulbo, o Centro da vila, o campanário de pedra, a maravilha, o raccard, a granja de feno, a cabra-montês e a marmota (escolhas 2 a 9 da tabela abaixo); ver o [relatório](RELATORIO.md). As casas foram feitas pela opção A, a recomendada (casa engadina e casa de pedra ao lado do chalé, passo 2); se a escolha for outra, mudam por dado.

## De onde vem

O Roger decidiu em 03/12/2026: *"Mudei de ideia em relação a Chamonix. Mantemos e alteramos conforme proposta para distinguir do Oriente. Proponho que seja alterado para Alpes, ganhando elementos novos, próprios da Suíça, norte da Itália, etc."*

Hoje o tema é o que mais se parece com outro: está a ΔE 10,0 do Oriente (medida da thread de novos temas; os outros pares passam de 16). Os dois têm madeira escura, telhado cinza-azulado íngreme, parede clara e mata de coníferas. O estudo da arquitetura ([ESTUDO.md](ESTUDO.md), seção Chamonix) já apontava que o chalé do jogo não é o chalé real: o real tem base clara de alvenaria, madeira só em cima e telhado **baixo e largo**, com pedras segurando a cobertura.

O redesenho resolve as duas coisas de uma vez: o chalé de verdade tem outra silhueta, e os Alpes além de Chamonix trazem formas que o Oriente não tem.

## O que cada região traz

O que está marcado **[C]** eu sei de memória e ainda não conferi numa fonte; o resto tem fonte no fim.

| Região | Casa | O que só ela tem |
|---|---|---|
| **Oberland bernês** (Suíça) | Chalé de madeira esquadrejada, telhado de duas águas que avança dos quatro lados, coberto de tábuas com pedras grandes por cima; vigas e apoios do telhado trabalhados **[A1][A2]**. Fachada com fileiras de janelas e balcões com gerânios **[C]** | A silhueta larga e baixa, com o beiral fundo |
| **Valais** (Suíça) | Casa de lariço escurecido pelo sol **[C]** | O **raccard** (ou *mazot*, *Stadel*): celeiro de madeira sobre pilares com discos de pedra contra os ratos **[A3][A4]** |
| **Engadina** (Grisões, Suíça) | Casa de paredes maciças e brancas, janelas fundas em funil, portão em arco, fachada de **esgrafito**: desenhos e provérbios riscados no reboco fresco, ofício que chegou no século XVI **[A5]** | A casa branca desenhada, que não existe no resto dos Alpes |
| **Vale de Aosta e Ticino** (Itália e Suíça italiana) | Casa de pedra aparente com telhado de lajes de pedra **[C]**; no fim da Idade Média, casas grandes juntando moradia e estábulo sob um telhado só **[A6]** | A **torba** do Vallemaggia: celeiro de centeio sobre "cogumelos" de pedra de 1 m, com lajes de granito de 80 cm; os mais antigos são de 1591 e 1651 **[A7]**. O campanário românico de pedra **[C]** |
| **Saboia** (França) | A fazenda que o estudo já descreveu | A **torre de bulbo**: Chamonix tem a sua desde 1807, Combloux (45 m) desde 1828; cobertura de cobre ou de escamas de ferro branco **[A8]**. O bulbo é comum na Baviera, na Áustria e no nordeste da Itália **[A9]** |
| **Ferrovia** | | O **viaduto de Landwasser** (Ferrovia Rética, 1901 a 1902): seis arcos de calcário escuro, 65 m de altura, em curva **[A10]** |

## Pergunta 1 (a que muda o resultado): como juntar as regiões

Nenhuma vila real mistura chalé bernês, casa engadina e casa de pedra do Aosta. O tema "Alpes" precisa escolher como lidar com isso.

### Opção A: mosaico, uma casa de cada região (recomendada)

As casas da vila são de três tipos: o **chalé** (base clara, madeira em cima, telhado largo com pedras, gerânios), a **casa engadina** (branca, de esgrafito, com portão em arco) e a **casa de pedra** (cinza, telhado de lajes). Os marcos também se dividem: **igreja de bulbo** e **campanário de pedra**.

- **A favor:** é o que o Roger pediu ("elementos próprios da Suíça, norte da Itália"); a vila fica com três silhuetas e três cores de parede, que é o que mais afasta do Oriente; cada peça nova pode trazer uma casa diferente.
- **Contra:** não é fiel a um lugar. É "os Alpes" como um cartaz de viagem, não uma aldeia que existe.
- **Custo:** três tipos de casa já é o que o tema tem hoje (6 lotes de casa); um acabamento novo (esgrafito) e dois telhados novos (chalé e lajes).

### Opção B: um vale suíço, o resto nos marcos

Só o chalé de madeira nas casas, em duas ou três variações. A Engadina e a Itália aparecem no que é raro: campanário de pedra, torba, viaduto.

- **A favor:** a vila é coerente, parece um lugar; menos trabalho de casa.
- **Contra:** menos novidade; as casas continuam todas de madeira, e a distância do Oriente depende só do telhado e da paleta.

### Opção C: as regiões pelas eras

Era I, aldeia de pedra e lariço (Aosta, Valais); Era II, chalés; Era III, casas de esgrafito e igreja de bulbo; Era IV, grandes hotéis.

- **A favor:** conta uma história, e a evolução por eras foi o que o Roger mais gostou na Holanda.
- **Contra:** a vila muda de cara inteira a cada era (de pedra para madeira para branco), o que a história real não fez; em cada momento a vila tem um tipo só.

**Recomendo a A, com as eras ligadas** (pergunta 3 abaixo): a mistura fica no espaço, e o tempo mostra a mesma vila crescendo.

## As outras escolhas, com o que eu faria

Sigo por estas recomendações se o Roger não disser outra coisa.

| # | Escolha | Recomendação | Por quê |
|---|---|---|---|
| 2 | **Nome e id** | Nome **"Alpes"**, legenda "Suíça, Saboia e norte da Itália · 1860 a 1910". O id interno continua `chamonix` | Trocar o id faria quem joga perder a partida salva do tema e pediria migrar recordes, caderno de campo e segredos. Com o id mantido ninguém perde nada |
| 3 | **Eras ligadas** (a D4 do estudo) | Sim: **Alpe de verão** (cabanas de tronco escuro com telhado de lajes), **Vila do vale** (os três tipos de casa), **Estação alpina** (casas mais altas, balcões floridos), **Grande hotel** (o hotel de mansarda entra como casa alta) | Hoje as casas do tema não mudam com a era (`eraHouses: false`) |
| 4 | **Marcos** | Igreja de bulbo e campanário de pedra, esculpidos e em escala (1,5×), como o moinho e a torre da Holanda | Hoje a igreja é menor que um chalé |
| 5 | **Centro da vila** | Em dobro, como na Holanda: bebedouro de pedra entre cabanas; capela de tabuinhas; casa comunal de esgrafito com arcada; grande hotel com torreão | Hoje é o castelo de cones azuis de todos os temas |
| 6 | **Maravilha** | Trocar a ponte de treliça pelo **viaduto de Landwasser**, de arcos de pedra em curva | É a imagem de ferrovia alpina mais conhecida e é de pedra, como o resto do tema; a locomotiva a vapor continua certa para 1902 |
| 7 | **Lavoura e celeiro** | **Raccard** sobre discos de pedra na lavoura; granja de feno de madeira no lugar do `schuur` holandês | São os dois empréstimos que sobraram |
| 8 | **Paleta** | A que a thread de novos temas mediu: prado mais claro, água turquesa de degelo, telhados castanhos e cinza-pedra, parede caiada com madeira escura em cima (ΔE 24,4 do Oriente) | A água turquesa e o gerânio vermelho são o que mais separa |
| 9 | **Vida** | Cabra-montês nas serras e marmota no prado (bichos novos), vacas com o pastor, a cordada continua | Detalhes vivos primeiro. Fica para o fim, depois das casas |

A mata e as flores do tema estão com a thread da vegetação (lariço, abeto, cembro, bordo; alpenrose e genciana). Não mexo nelas; se a paleta mudar o chão, aviso.

## Como entra

Tudo atrás de `?arquitetura=base`, só aparência, sem regra, sem replay e sem `SAVE_VERSION`, no mesmo PR #175, em quatro passos, cada um com prancha de antes e depois:

1. **O que vale em qualquer opção:** paleta, chalé de dois materiais, telhado de chalé, eras ligadas.
2. **As casas da opção escolhida** (esgrafito, casa de pedra).
3. **Marcos, Centro da vila e maravilha.**
4. **Raccard, granja, bichos.**

**Custo esperado:** o da Holanda (+1% de triângulos de perto), porque o molde é o mesmo. Meço com 300 peças a cada passo.

## Fontes

- **[A1]** Ballenberg, museu ao ar livre da Suíça, zona do Oberland bernês: <https://ballenberg.ch/en/guide/theme-zones/bernese-oberland/> (construções de madeira esquadrejada; casas de 1570 a 1850).
- **[A2]** Swissminiatur, casas típicas do Oberland bernês: <https://www.swissminiatur.ch/38-typical-bernese-oberland-houses-be/?lang=en> (telhado de duas águas que avança de todos os lados; tábuas com pedras grandes; vigas e apoios trabalhados).
- **[A3]** Swiss Spectator, "The Mazot or Raccard": <https://www.swiss-spectator.ch/nederlands-de-mazot-of-raccard/> (construção de madeira sobre quatro pilares de pedra de 50 cm, contra ratos).
- **[A4]** Saas-Fee, "The barns in the Saas Valley": <https://www.saas-fee.ch/en/culture-customs/barns-in-the-saas-valley> (Stadel sobre apoios com placas de pedra; centeio).
- **[A5]** Suíça Turismo, "Engadine houses": <https://www.myswitzerland.com/en-ch/experiences/engadine-houses> (paredes maciças, janelas fundas, arco, esgrafito desde o século XVI). A página de engadin.com fala em ofício do século XVII: a data fica "séculos XVI e XVII".
- **[A6]** Vale de Aosta, arquitetura tradicional: <https://lovevda.it/en/culture/tradition/traditional-architecture>.
- **[A7]** Ticino Turismo, "The torbe of the Vallemaggia": <https://www.ticino.ch/en/commons/details/The-torbe-of-the-Vallemaggia-/2715.html>.
- **[A8]** French Moments, torres de bulbo da Saboia: <https://frenchmoments.eu/?p=49834>.
- **[A9]** Wikipedia, "Onion dome": <https://en.wikipedia.org/wiki/Onion_dome>.
- **[A10]** Wikipedia, "Landwasser Viaduct": <https://en.wikipedia.org/wiki/Landwasser_Viaduct> (o comprimento aparece como 136 m e como 142 m na mesma página).
