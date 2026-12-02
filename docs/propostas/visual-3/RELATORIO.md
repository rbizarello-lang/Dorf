# Rodada 3 do visual: nitidez e os quatro itens de luz, água, chão e Holanda

Em 02/12/2026 o Roger pediu a avaliação da nitidez (o jogo parecia serrilhado numa RTX 3060) e passou ao Claude os quatro itens da rodada 3 que estavam com o Astra (3, 4, 5 e 7), que não tinham começado. As capturas do Astra em GPU real (RTX 3060, WebGPU, Alta) serviram de referência do "antes"; as de antes e depois abaixo são por software, com o mesmo build e os parâmetros de volta. Falta conferir tudo em GPU real.

## Nitidez

A causa principal não era o filtro de nitidez: era a resolução. Na tela do Roger o Windows está em escala de 150%, e a Alta parava na densidade 1,25 e em 1440p. A imagem saía 17% menor que a tela em cada eixo (e mais ainda em tela cheia 4K), o navegador a ampliava, e o traço de tinta engrossava e serrilhava.

- **A Alta desenha os pixels da tela.** O teto de densidade da Alta foi de 1,25 a 1,5, e em placa que aguenta o Ultra (RTX 3060 e acima) a Alta usa os tetos da tela (densidade 2, 4K). No Auto a resolução dinâmica cede se o quadro ficar lento. Na captura com a tela de 150% simulada a variância do laplaciano (a medida de nitidez do plano da rodada 2) sobe 75%. `?nativa=0` volta, `?nativa=1` força.
- **A lente perdeu a franja larga.** A aberração cromática era medida em fração da largura e sem teto: numa janela larga cada cor andava 1,7 px nas laterais e toda aresta ali saía dobrada em vermelho e ciano. Agora é medida em meias alturas, com teto de 0,0007 da altura (~0,75 px em 1080p). `?lente=base` volta.
- **O realce (RCAS) ficou em 0,15.** Com a cena em movimento, 0,15, 0,3 e nenhum realce dão o mesmo degrau nas arestas que se mexem; não havia o que ganhar ali.

![Nitidez](06-nitidez.jpg)

## Item 4: brilho do sol na água

Onde um pixel cobre mais mar (câmera aberta, ou rente ao horizonte), as ondas miúdas perdem metade da altura e a água fica mais fosca. O reflexo do sol se junta numa faixa em vez de faiscar em meio mar; de perto a água é a de antes. `?mar=base` volta e `window.__mar` mexe nos números.

![Mar do Inverno](07-mar-inverno.jpg)

## Item 3: chão calmo de longe

No panorama somem 75% do micro-relevo médio do chão (e metade do largo) e 60% do salpicado de cor; as manchas largas ficam, e de perto pedras, sulcos e tufos estão como antes. Vale para os sete temas (o material do chão é um só); conferido em todos. `?detalhe=base` volta e `window.__chao` mexe.

![Chão do Brasil](08-chao-brasil.jpg)

## Item 5: hierarquia da luz à noite

- **Cada casa com a sua luz** (`NIGHT_VARY`): 20% das casas dormem de janela apagada, a maioria fica à meia-luz e poucas brilham forte, do tom de brasa à cor da janela do tema. Marcos, igrejas, lampiões e bancas ficam na luz cheia e viram o foco. É um material a mais (`house`, só paredes e telhados): +1 programa de shader.
- **Sombra fria, focos quentes** (`NIGHT_GRADE`): à noite a gradação esfria as sombras e esquenta os realces. A força é inteira nos temas de prado quente (Egito, Brasil), onde a noite saía parda, e 40% nos de prado verde ou branco, que já saem azulados.
- O teste de legibilidade não mudou (a luz do luar e do céu é a mesma; o Inverno segue em ΔE 2,4). `?noite=base` volta.

![Noite em Chamonix](09-noite-chamonix.jpg)
![Noite no Brasil](10-noite-brasil.jpg)

## Item 7: acabamento da Holanda

- **Detalhes vivos** (`Theme.details`): jardins de tulipa em vaso e canteiro nos quintais, mercado de toldos laranja, branco e azul na praça, redes, barris e tinas na margem do canal, lavrador e cestos da colheita entre os canteiros de tulipa, rebanho, galinhas, cão, pescador. Só kits que já existiam.
- **Vila e telhados na regra**: o chão da aldeia foi a L* 75 (12 acima do pôlder; `?chao=base` volta) e a ardósia azulada dos telhados virou telha esfumada em antracite morno (unidade de matiz de 0,34 a 0,97). A Holanda saiu de `VILLA_PENDING`.
- Custo no caso de orçamento do smoke (Holanda, 61 peças, Alta), contra a `main` na mesma máquina: 150 draw calls (iguais), 339 mil triângulos (+1%), 6,2 mil instâncias (+4%) e 54 programas de shader (+1, o material das casas), dentro dos tetos. De perto, com gente e bichos à vista, uma captura da vila foi de 93 a 102 draw calls.
- Não feito: `trimStyle` de tijolo para as casas (pede desenho novo em `lib.ts`).

![Holanda](11-holanda.jpg)
![Holanda de perto](12-holanda-perto.jpg)
