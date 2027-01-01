# Brasil Dourado: o adro da matriz e a feira ocasional

Proposta do Astra (alternativa B como padrão, C ocasional), integrada sobre a `main` b8bd4ca (#430). É só aparência: pontuação e save não mudam.

![Antes e depois: o largo diante da matriz, a feira e a noite](antes-depois.jpg)

## Como conferir

`#webgl&theme=brasil&quality=high&time=day&segue=0&auto=70&zoom=3.6` mais:

- `&seed=53&at=-3,5&yaw=-2.09` e `&seed=37&at=4,-2&yaw=3.14`: as casas da frente saem e as duas bancas ficam dos lados do adro, fora dele (alternativa C);
- `&seed=38&at=-2,2&yaw=-3.14`: o adro sem feira (alternativa B);
- `&seed=11&at=-1,4&yaw=2.09`: a vila do pacote;
- `&seed=19&at=-2,2&yaw=-1.05`: o caso do Astra. A matriz olhava para a ermida da peça vizinha; agora sai por uma borda sem igreja na frente.

## Regra

`Theme.churchyard` vale no miolo da vila com marco, sem jardim nem fileira. As casas nascem como sempre; as que estreitam a faixa entre a borda de entrada e a porta recuam e giram para os lados, sem dar as costas para o largo. Procura-se primeiro a faixa mais larga (0,28 de cada lado do eixo) e por fim a de 0,11. Se alguma casa não couber, a peça fica como era. As ruas das outras bordas da vila também ficam livres. A feira pede vila de seis peças e o primeiro degrau de detalhe vivo, passa em metade dos sorteios, e só sai quando as duas bancas cabem.

Os números de agora estão na seção de acabamento, no fim.

## O que mudou em relação ao protótipo (para a auditoria do Astra)

1. **O adro cabe em mais vilas.** No protótipo ele entrava em cerca de um miolo em quatro, pouco para ser o padrão. Agora entra em quase metade: a casa pode atravessar para o outro lado da rua ou ocupar um canto de prado da peça, há faixas de 0,15 e 0,11, e a folga é o crescimento real da casa naquele ponto, não 15% para todas.
2. **Nada encosta na igreja.** O protótipo media a frente dela por um retângulo mais estreito que o círculo reservado de sempre, e um beiral podia entrar nele. O teste `village-mark` acusou.
3. **Bancas sem repetição.** O quintal já sorteava uma banca; com a feira, ela sai e ficam só as duas.
4. **Chance da feira de 0,33 para 0,5**, porque parte das que saem no sorteio não cabe.
5. A fumaça, a porta e o lugar reservado acompanham a casa que recua. Ela não passa por cima de chafariz, árvore, ponte nem das outras ruas da vila, e a porta fica livre; lenha, pedra e flor que ficariam embaixo saem.

## Conferido

`tests/churchyard.ts`, na época em nove partidas (hoje doze inteiras e três só de um miolo): mesmas casas, cores e tamanhos; marco no lugar; casa recuada dentro da peça, fora da lavoura e da água, longe das outras, mesmo com o crescimento inteiro da Paisagem viva, com a porta livre, voltada para o largo e sem rua nem objeto embaixo; fumaça no mesmo ponto de cada casa; chegada livre de beirais, plantas, bancas e lampiões; as peças fora do miolo idênticas, salvo as bancas e o que existe por causa delas; remontar dá a mesma peça; o chão é o mesmo com e sem a feira. As mesmas conferências passaram, à parte, em 152 partidas de outras sementes.

Custo por software (Alta, 1000 × 600), na semente 6, com a feira: 156 chamadas nas duas, 1.359.141 para 1.355.795 triângulos. Montar um miolo passa de 4,7 para 10,4 ms em média, no Node (pior caso medido, 31 ms); só no momento em que a peça é montada.

Pacote: 3.429.980 bytes, 1.189.897 comprimidos (tetos de 3.430 e 1.190 KB). Para caber, saiu o CSS de três molduras que nenhum tema usa; o corte é idêntico ao do #432. Junto com a Capadócia e a Provença, precisa do #432.

## De fora

Medida na RTX 3060. Mover a casa da peça vizinha que fica na continuação da chegada.

## Acabamento: a entrada sem igreja na frente e o lugar das bancas

![Antes e depois: a semente 19 e duas feiras](acabamento-2027.jpg)

**Entrada.** No miolo, entre as bordas de vila desimpedidas, a matriz prefere uma cuja vizinha não ergue igreja (`TileContext.churchAt` → `BuildOpts.churchAt`). Se o adro não couber na preferida, tenta as outras sem igreja (`openEntry`); se não couber em nenhuma, fica a preferida, sem adro. Se todas têm igreja, vale a escolha de antes. A resposta da vizinha sai de uma montagem dela sem `churchAt` (sem recursão), com o miolo, as interações das bordas e a largura da água dela (função do tabuleiro final, sem save; sem as interações e a largura a resposta invertia em poucas vizinhas), e vai na assinatura de decoração (`vsigOf`, junto do marco do miolo), que refaz o chão: assim a peça muda também quando o marco da vizinha troca de peça longe dela, e o desfazer volta.

**Bancas.** Em qualquer peça do Brasil, a pegada inteira do kit (torta por causa do caixote) fica fora das ruas e da estrada desenhadas, da faixa do adro (de 0,15 do meio até a divisa, mais comprida que o trecho que as casas liberam), das casas crescidas, do marco e do tablado do marco da era; nem entra na água ou na beira rebaixada dela. Com a feira sorteada, o adro procura primeiro guardar o lugar das duas ao lado da faixa, mesmo que fique mais estreito, e as casas desviam. As bancas ficam compridas ao longo da ladeira. A banca de quintal ou de pracinha que pisaria rua, estrada, adro, água, casa ou marco vai para o ponto livre mais perto, em espiral; só se não houver, sai. Os sorteios continuam gastos na mesma ordem e o lugar sorteado fica reservado: o que muda além da banca é quem vendia nela e, em poucas peças, o enfeite que desviou do lugar novo. A praça do Centro já procura lugar livre de rua e casa; o disco de terra batida dela é praça, não rua.

**Rua em lascas.** A rua é um decalque que o `drape` divide uma vez e levanta, triângulo por triângulo, pelo maior desvio do chão. Nos patamares da vila, vizinhos saíam em cotas diferentes: lascas soltas até 26 mm, em leque. Nas ruas do miolo com adro o triângulo agora é recortado pelos do chão e cada pedaço sai rente ao plano do seu (`Buf.lay`). O degrau do patamar continua lá e sombreia a rua onde ela o desce.

Em 60 partidas de 70 peças (144 miolos com marco), `main` → agora:

| | antes | depois |
|---|---|---|
| matriz de frente para igreja vizinha | 25 | 0 |
| miolos com adro | 65 | 106 |
| miolos com feira | 18 | 21 |
| montar um miolo, no Node: média / p95 / pior (ms) | 9 / 16 / 23 | 18 / 33 / 47 |

O custo vem das entradas tentadas e do adro procurado com o lugar das bancas. Cada tentativa de entrada para assim que o adro não cabe. Os tempos são o melhor de cinco em cada miolo.

Bancas fora do miolo nas mesmas partidas: 960 na `main`; 281 ficaram onde estavam, 632 mudaram de lugar e 47 saíram. Com elas, há 79 vendedores a menos (102 saíram, 23 passaram para trás da banca no lugar novo), e em 35 peças algum outro enfeite mudou.

Na semente 19, em (-2, 2), nada fica entre a porta e a borda. Na continuação reta até o meio da vizinha (-3, 3) há uma casa e um lampião, sem igreja.

Rua do miolo com adro, fora das fundações: antes do recorte, em dez partidas do teste, solta a mais de 6 mm do chão em 1495 de 32033 amostras; agora, nas partidas do teste, em nenhuma de 187704, e o chão não passa 2 mm acima dela.

Em 360 partidas de 70 peças (875 miolos, 14625 bancas, nos degraus da peça, 0 e 3): nenhuma banca sobre rua, estrada, adro, água, casa ou marco; nenhuma matriz de frente para igreja com entrada livre; e a resposta sobre a igreja igual à da vizinha montada em 3666 de 3666 bordas.

Pacote: 3.388.274 bytes, 1.189.546 comprimidos (tetos de 3.430 e 1.190 KB). Para abrir folga, saiu a malha do domo de granito da Guanabara (`graniteGeometry`), que nenhum tema do catálogo usava.

Conferir: `npm test -- churchyard` (oráculo próprio: semente 19, bancas fora de rua, estrada, água, adro, casa e marco, igreja vizinha igual à montada, matriz de frente e rua colada no chão). De fora: as ruas das outras peças e dos outros temas continuam levantadas pelo `drape` e podem abrir lascas em patamar; o recorte multiplica por quatro ou cinco os triângulos da rua onde vale, e estendê-lo a tudo pede medida nos orçamentos do smoke.
