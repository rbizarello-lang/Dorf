# Brasil Dourado: o adro da matriz e a feira ocasional

Proposta do Astra (alternativa B como padrão, C ocasional), integrada sobre a `main` b8bd4ca (#430). É só aparência: pontuação e save não mudam.

![Antes e depois: o largo diante da matriz, a feira e a noite](antes-depois.jpg)

## Como conferir

`#webgl&theme=brasil&quality=high&time=day&segue=0&auto=70&zoom=3.6` mais:

- `&seed=6&at=-3,-1&yaw=-3.14` e `&seed=53&at=-3,5&yaw=-2.09`: as casas da frente saem e as duas bancas ficam nas margens do largo (alternativa C);
- `&seed=38&at=-2,2&yaw=-3.14`: o adro sem feira (alternativa B);
- `&seed=11&at=-1,4&yaw=2.09`: a vila do pacote;
- `&seed=19&at=-2,2&yaw=2.09`: o caso do Astra com a igreja da peça vizinha na frente. O largo abre, mas a vizinha continua a encobrir parte da chegada nessa direção.

## Regra

`Theme.churchyard` vale no miolo da vila com marco, sem jardim nem fileira. As casas nascem como sempre; as que estreitam a faixa entre a borda de entrada e a porta recuam e giram para os lados, sem dar as costas para o largo. Procura-se primeiro a faixa mais larga (0,28 de cada lado do eixo) e por fim a de 0,11. Se alguma casa não couber, a peça fica como era. As ruas das outras bordas da vila também ficam livres. A feira pede vila de seis peças e o primeiro degrau de detalhe vivo, passa em metade dos sorteios, e só sai quando as duas bancas cabem nas margens, com 0,1 livre de cada lado do eixo.

Em 75 partidas de 70 peças há 184 miolos com marco: em 83 as casas recuam (45%), e 18 deles têm a feira.

## O que mudou em relação ao protótipo (para a auditoria do Astra)

1. **O adro cabe em mais vilas.** No protótipo ele entrava em cerca de um miolo em quatro, pouco para ser o padrão. Agora entra em quase metade: a casa pode atravessar para o outro lado da rua ou ocupar um canto de prado da peça, há faixas de 0,15 e 0,11, e a folga é o crescimento real da casa naquele ponto, não 15% para todas.
2. **Nada encosta na igreja.** O protótipo media a frente dela por um retângulo mais estreito que o círculo reservado de sempre, e um beiral podia entrar nele. O teste `village-mark` acusou.
3. **Bancas sem repetição.** O quintal já sorteava uma banca; com a feira, ela sai e ficam só as duas.
4. **Chance da feira de 0,33 para 0,5**, porque parte das que saem no sorteio não cabe, e as bancas podem ficar na margem do próprio largo quando ele é largo. Na prática ela aparece em um adro a cada cinco.
5. A fumaça, a porta e o lugar reservado acompanham a casa que recua. Ela não passa por cima de chafariz, árvore, ponte nem das outras ruas da vila, e a porta fica livre; lenha, pedra e flor que ficariam embaixo saem.

## Conferido

`tests/churchyard.ts`, em nove partidas: mesmas casas, cores e tamanhos; marco no lugar; casa recuada dentro da peça, fora da lavoura e da água, longe das outras, mesmo com o crescimento inteiro da Paisagem viva, com a porta livre, voltada para o largo e sem rua nem objeto embaixo; fumaça no mesmo ponto de cada casa; chegada livre de beirais, plantas, bancas e lampiões; 145 peças fora do miolo idênticas; remontar dá a mesma peça; o chão é o mesmo com e sem a feira. As mesmas conferências passaram, à parte, em 152 partidas de outras sementes.

Custo por software (Alta, 1000 × 600), na semente 6, com a feira: 156 chamadas nas duas, 1.359.141 para 1.355.795 triângulos. Montar um miolo passa de 4,7 para 10,4 ms em média, no Node (pior caso medido, 31 ms); só no momento em que a peça é montada.

Pacote: 3.429.980 bytes, 1.189.897 comprimidos (tetos de 3.430 e 1.190 KB). Para caber, saiu o CSS de três molduras que nenhum tema usa; o corte é idêntico ao do #432. Junto com a Capadócia e a Provença, precisa do #432.

## De fora

Medida na RTX 3060. Mover a casa ou a igreja da peça vizinha que encobre a chegada.
