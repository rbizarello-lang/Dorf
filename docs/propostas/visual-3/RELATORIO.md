# Rodada 3 do visual: nitidez e a comparação dos itens 3, 4, 5 e 7

Em 02/12/2026 o Roger pediu ao Claude a avaliação da nitidez e os itens 3 (chão), 4 (água), 5 (noite) e 7 (Holanda) da rodada 3, que estavam com o Astra. Os dois acabaram fazendo os quatro itens em paralelo: o Astra os pôs na `main` em 03/12 (PRs #167 água, #168 chão, #170 noite, #169 Holanda), com capturas e smoke numa RTX 3060, e o Claude os tinha no PR #165. Em 03/12 o Roger mandou comparar e ficar com o melhor.

**Resultado: nos quatro itens fica a versão do Astra, que já está na `main`.** O PR #165 foi refeito sobre a `main` e leva só o que ela não tem: a nitidez e a gente dentro dos campos de tulipa.

## Como foi comparado

Três builds servidos lado a lado: a `main` de antes dos quatro PRs (`1152bd9`), a `main` com os do Astra (`51e5d4e`) e o PR #165 como estava (`fc02a9e`). As mesmas vistas do `capturar.mjs` do Astra (Zen, semente 11, 45 jogadas, Paisagem viva, Alta, 1280 × 800), por software e em WebGL2, porque o WebGPU do SwiftShader perde o dispositivo neste contêiner. A cor e o brilho por software não são os da placa: para isso valem as capturas do Astra em `docs/propostas/r3-*/`, que foram olhadas junto.

## Item 4, água: fica a do Astra

O mar do Astra tem bancos largos de água calma e o brilho do sol cai com a distância e com a vista rasante; no panorama e rente ao horizonte o granulado some. A versão do Claude só baixava a onda miúda de longe e ainda faiscava nas duas vistas. A do Astra também cuida do rio, que a do Claude não tocava.

![Água: Inverno em panorama, Inverno rasante e rio do Oriente](07-agua.jpg)

## Item 3, chão: fica o do Astra

No panorama as duas acalmam o chão do mesmo jeito. De perto a do Astra também tira o enrugado (as amplitudes do micro-relevo caem e a cavidade, os sulcos e o abaulado seguem o tamanho do pixel), e a do Claude deixava o chão de perto como antes, que era metade da queixa.

![Chão: Brasil em panorama e de perto](08-chao.jpg)

## Item 5, noite: fica a do Astra

A do Astra varia janela por janela (28% apagadas, com vidro escuro; as outras em tons de âmbar e forças diferentes), baixa o brilho das cúpulas, que deixam de estourar em branco, e esfria os tons baixos pelo luar. A do Claude variava a casa inteira, então uma casa era toda acesa ou toda apagada, e a cúpula do Egito seguia branca.

![Noite: Chamonix e Egito](09-noite.jpg)

## Item 7, Holanda: fica a do Astra, com um acréscimo

Telhados e chão da vila do Astra são melhores: terracota e ardósia quente no lugar da ardósia azulada (unidade de matiz 0,99, contra 0,97 da do Claude) e chão da vila em L* 80 (contra 75), bem separado do pôlder. Os detalhes vivos das duas são parecidos na vila, no pasto e na margem.

![Holanda: vila e panorama](10-holanda.jpg)

**O acréscimo.** O relatório do Astra registra que lavrador, espantalho e enfeites de lavoura não aparecem nas tulipas, porque o campo de tulipas não tem parcelas e o montador não dava a ele os pontos de lavoura; o ajuste ficava em `tileBuilder.ts`, do lado do Claude. O PR #165 traz esse ajuste (`TULIP_SPOT`: um ponto no meio de cada setor de lavoura faz as vezes de uma parcela) e, no tema, o lavrador, o espantalho e os cestos e sacos da colheita. O teste de detalhes passa de 27 tipos e 1,1 → 5,5 → 9,8 → 13,3 detalhes por peça para 29 tipos e 1,7 → 6,8 → 11,7 → 16,3 (os outros temas têm de 16,7 a 19,8 no miolo). `?chao=base` volta também o chão da vila da Holanda (`groundBefore`).

![Campo de tulipas no miolo: a main e o consolidado](11-tulipas.jpg)

## Nitidez (só no PR #165)

A causa principal do serrilhado não era o filtro de nitidez: era a resolução. Na tela do Roger o Windows está em escala de 150%, e a Alta parava na densidade 1,25 e em 1440p. A imagem saía 17% menor que a tela em cada eixo (e mais ainda em tela cheia 4K), o navegador a ampliava, e o traço de tinta engrossava e serrilhava.

- **A Alta desenha os pixels da tela.** O teto de densidade da Alta foi de 1,25 a 1,5, e em placa que aguenta o Ultra (RTX 3060 e acima) a Alta usa os tetos da tela (densidade 2, 4K). No Auto a resolução dinâmica cede se o quadro ficar lento. `?nativa=0` volta, `?nativa=1` força.
- **A lente perdeu a franja larga.** A aberração cromática era medida em fração da largura e sem teto: numa janela larga cada cor andava 1,7 px nas laterais e toda aresta ali saía dobrada em vermelho e ciano. Agora é medida em meias alturas, com teto de 0,0007 da altura (~0,75 px em 1080p). `?lente=base` volta.
- **O realce (RCAS) ficou em 0,15.** Com a cena em movimento, 0,15, 0,3 e nenhum realce dão o mesmo degrau nas arestas que se mexem; não havia o que ganhar ali.

Na captura abaixo (tela de 150% simulada, sobre a `main` com os itens do Astra) a variância do laplaciano, a medida de nitidez do plano da rodada 2, sobe 43% (216 → 310). Com a `main` de 02/12 a mesma medida dava +75%: o chão do Astra tem menos detalhe miúdo, então há menos o que ganhar em números, mas o traço afina igual.

![Nitidez](06-nitidez.jpg)

## Custo

Holanda, a única paisagem em que o PR #165 muda a cena. O mesmo ensaio do Astra (`stress=300`, semente 42, Paisagem viva, Alta, quadros sem passe de sombra), por software e em WebGL2:

| Vista | Antes da rodada 3 | `main` (Astra) | Consolidado | Consolidado contra a `main` |
|---|---:|---:|---:|---:|
| Panorama, triângulos | | 1.279.664 | 1.280.004 | +0,03% |
| Zoom 9, triângulos | 1.979.102 | 2.161.392 | 2.202.815 | +1,92% |
| Zoom 9, draw calls | 125 | 136 | 132 | |
| Instâncias | 30.744 | 31.711 | 31.774 | +0,2% |

O acréscimo do PR custa 1,9% de triângulos no enquadramento mais próximo e nada no panorama (os enfeites somem de longe); os draw calls não sobem, porque os enfeites parados vão na malha da região. Somado ao item 7 do Astra, a Holanda de perto fica 11,3% acima do que era antes da rodada 3 nesta máquina (o item do Astra sozinho dá +9,2% aqui e +8,67% na RTX 3060 dele): passa um pouco dos ~10% da regra só nesse enquadramento, e o que passa é a gente e a colheita dentro das tulipas, que é o tipo de detalhe vivo que o Roger pediu para privilegiar. O caso de orçamento do smoke (61 peças, Alta) segue dentro dos tetos: 53 programas de shader, 150 draw calls, 340 mil triângulos, 6,1 mil instâncias.

## O que saiu do PR #165

As versões do Claude dos quatro itens: o chão calmo de longe (`?detalhe=base`, `__chao`), o mar calmo de longe (`?mar=base`, `__mar`), o material das casas com a luz por casa e a gradação da noite (`NIGHT_VARY`, `NIGHT_GRADE`, `?noite=base`), e os telhados e o chão da vila da Holanda. As chaves de volta que ficam são as da nitidez; o mar do Astra volta com `?brilho=base`. Chão, rio e noite do Astra não têm chave de volta.

## Falta conferir em GPU real

- **Custo da Alta em resolução de tela**: numa tela 4K a 150% a Alta passa a desenhar até 4K. Conferir o `#bench` (ou `?gpu`) na RTX 3060 com `?nativa=1` e `?nativa=0`.
- **Nitidez na tela do Roger**: a comparação acima simula a escala de 150%; o que vale é o olho na tela dele, na Alta, com chuva e sem.
- **Gente nas tulipas na distância de jogo**: lavrador, espantalho e cestos são pequenos; conferir se leem sem aproximar a câmera.
- O smoke em WebGPU não roda neste contêiner (cai também na `main`); os casos em WebGL2 passam.
