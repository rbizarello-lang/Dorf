# Estradas da Holanda e da Nova Inglaterra (28/12/2026)

Pedido do Roger: a da Holanda "é ruim. Vermelha com riscos, representa o que? estrada de terra?" e a da Nova Inglaterra "também não é boa".

## O que mudou

- **Holanda** (`holanda.jpg`): o topo do dique era uma chapa vermelha com um risco a cada 7 centésimos. Agora é **klinker**, o tijolo duro de calçar, em espinha de peixe, do ocre ao arroxeado, com uma fiada em pé de cada lado e capim entrando pela beira. A parte chata do aterro usa o mesmo prado do tema; antes era um verde chapado, mais claro.
- **Nova Inglaterra** (`nova-inglaterra.jpg`): a faixa lisa com duas listras virou **estrada de terra e cascalho**: a beira se desfaz no pasto, os sulcos das rodas são mais fundos, há capim na crista e folhas de bordo na margem. Desde as linhas irregulares (abaixo), no cruzamento um caminho manda e os outros se apagam.
- As duas são dado do tema (`Theme.roadLook`, `docs/MECANISMOS.md`). `roadBed` continua a tingir a vila, que não mudou. `?tom=base` volta às vias de antes.

## Como o tijolo é desenhado

A malha leva só o ponto no desenho (`laid`, em `tileBuilder.ts`), no lugar dos pesos de terreno, e o material do chão desenha cada tijolo. Em geometria seriam centenas de triângulos por peça. De longe, onde o tijolo não cabe em pixels, fica a cor média.

Armadilha: `select` do TSL vira um ramo. Com a cor do campo contínuo dentro dele, o tijolo saía quase preto no Relevo e na Terra. A troca é por peso (`laidK`).

## Base histórica

- Nova Inglaterra: as estradas eram de terra e cascalho, com o meio abaulado e valas, e a terra ficava para as rodas baterem ([Roads and Travel in New England 1790-1840](https://www.teachushistory.org/detocqueville-visit-united-states/articles/roads-travel-new-england-1790-1840)).
- Holanda: [C] o calçamento de tijolo em estrada do século XVII (a de Haia a Scheveningen, de 1665) é de memória. As páginas consultadas confirmam a estrada e a data, mas não dizem de que era o piso.

## Conferido

- Capturas por software (WebGL2, Alta): reta, curva, cruzamento, fim de linha, dia e noite, de perto e na vista de jogo; Relevo e Terra.
- `tests/roads.ts` cobre a marca do tijolo e a escala do desenho; `tests/railway.ts` sabe que o capim é da estrada de terra.
- 61 peças: 424.738 triângulos (teto 432.000) e 861 de chão por peça. 300 peças: 1.733.102 (teto 1.791.000) e, de perto, 4.299.125 (teto 4.690.000).
- Pacote depois de juntar a `main` (#397): 3.354,8 KB (teto 3.379) e 1.152,5 comprimido (teto 1.160).

## De fora

- No Inverno as marcas da via quase somem na neve. Brasil, Alpes, Egito e Oriente se leem bem.
- **Neve da estação cheia** (`?estacao=3`): ela cobre a estrada em todos os temas, e o tijolo e os sulcos quase somem. Já era assim com as vias antigas (na da Holanda sobrava um rosado). Neve pisada, mais rala na via, fica para depois.
- Medida na RTX 3060.

# Provença e Capadócia (28/12/2026)

Escolha do Roger no cartão da primeira parte ("Publicar e refazer mais duas"): as duas tinham a mesma faixa lisa com duas listras (`outros-temas.jpg`).

- **Provença** (`provenca.jpg`): a **estrada branca**, de pedra calcária britada, com o rastro das rodas em bege, lascas claras na beira e montinhos de pedra na margem.
- **Capadócia** (`capadocia.jpg`): o **chão de tufo rosado** dos vales, com os sulcos do carro de boi puxando para o barro e pedras soltas de tufo.
- As duas usam o `roadLook` de terra da Nova Inglaterra, sem código de material novo. O campo ganhou `stones`, a pedra solta da margem, com sorteio à parte. `?tom=base` volta às vias de antes.

**Linhas irregulares** (`irregular-provenca.jpg`, `irregular-capadocia.jpg`, `irregular-novainglaterra.jpg`). Resposta do Roger à primeira prévia: "As linhas ainda estão muito simétricas. Uma estrada geralmente não tem essa simetria". O campo `wander` dá a cada sulco o seu próprio balanço, largura e força, com trechos em que ele some, beira desigual e um desvio em parte das peças. No cruzamento um caminho manda e os outros se apagam no chão batido. Na divisa tudo volta à posição fixa, então a via emenda em qualquer ordem de jogada. `tests/roads.ts` confere ponto a ponto que a divisa é a mesma com e sem o campo. Vale para a Provença, a Capadócia e a Nova Inglaterra: o Roger escolheu as três no cartão de 28/12.

**Base histórica.** Provença: Archibald Marshall, a pé pela região antes da Primeira Guerra, fala das "white roads" nas encostas e da "dusty high road to Grasse" ([A Spring Walk in Provence](https://gutenberg.org/files/46035/46035-h/46035-h.htm)); em 1927 ainda se alcatroava a estrada do sul para assentar o pó ([Commercial Motor](https://archive.commercialmotor.com/article/21st-june-1927/68/tar-spraying-in-the-south-of-france)). Que a pedra era calcária é inferência pela geologia do lugar [C]. Capadócia: [C] os sulcos no tufo são de memória; as fontes procuradas não abriram.
