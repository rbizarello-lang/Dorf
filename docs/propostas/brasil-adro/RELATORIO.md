# Brasil Dourado: o adro da matriz e a feira ocasional

Proposta do Astra (alternativa B como padrão, C ocasional), integrada sobre a `main` b8bd4ca (#430). É só aparência: pontuação e save não mudam.

![Antes e depois: o largo diante da matriz, a feira e a noite](antes-depois.jpg)

## Como conferir

`#webgl&theme=brasil&quality=high&time=day&segue=0&auto=70&zoom=3.6` mais:

- `&seed=23&at=-3,-4&yaw=0`: as casas da frente saem e as duas bancas ficam nos ombros do largo (alternativa C);
- `&seed=9&at=-1,-3&yaw=0` e `&seed=16&at=2,0&yaw=1.05`: o adro sem feira (alternativa B);
- `&seed=19&at=-2,2&yaw=2.09`: o caso do Astra com a igreja da peça vizinha na frente. O largo abre, mas a vizinha continua a encobrir parte da chegada nessa direção.

## Regra

`Theme.churchyard` vale no miolo da vila com marco, sem jardim nem fileira. As casas nascem como sempre; as que estreitam a faixa entre a borda de entrada e a porta recuam e giram para os lados. Procura-se primeiro a faixa mais larga (0,28 de cada lado do eixo) e por fim a de 0,13. Se alguma casa não couber, a peça fica como era. A feira pede vila de seis peças e o primeiro degrau de detalhe vivo, sai em metade dos sorteios, e só quando as duas bancas cabem fora da faixa central.

Em 75 partidas de 70 peças, o adro moveu casas em 83 vilas e a feira saiu em 12. Nas 30 primeiras, 40 dos 68 miolos têm adro.

## O que mudou em relação ao protótipo (para a auditoria do Astra)

1. **O adro cabe em mais vilas.** No protótipo ele entrava em cerca de um miolo em quatro, pouco para ser o padrão. Agora entra em mais da metade: a casa pode atravessar para o outro lado da rua, há faixas de 0,16 e 0,13, e a folga é o crescimento real da casa naquele ponto, não 15% para todas.
2. **Nada encosta na igreja.** O protótipo media a frente dela por um retângulo mais estreito que o círculo reservado de sempre, e um beiral podia entrar nele. O teste `village-mark` acusou.
3. **Bancas sem repetição.** O quintal já sorteava uma banca; com a feira, ela sai e ficam só as duas.
4. **Chance da feira de 0,33 para 0,5**, porque metade das que saem no sorteio não cabe. A semente 11 em (−1, 4), do pacote, tem o adro e não tem feira: com a folga certa as duas bancas não cabem ali.
5. A fumaça, a porta e o lugar reservado acompanham a casa que recua.

## Conferido

`tests/churchyard.ts`, em nove partidas: mesmas casas, cores e tamanhos; marco no lugar; nenhuma casa recuada por cima de outra, nem com o crescimento inteiro da Paisagem viva; chegada livre de beirais, plantas, bancas e lampiões; 145 peças fora do miolo idênticas; remontar dá a mesma peça.

Custo por software (Alta, 1000 × 600), na semente 39, com a feira: 157 chamadas nas duas, 1.157.456 para 1.158.639 triângulos.

Pacote: 3.429.539 bytes, 1.189.723 comprimidos (tetos de 3.430 e 1.190 KB). Para caber, saiu o CSS de três molduras que nenhum tema usa; o corte é idêntico ao do #432. Junto com a Capadócia e a Provença, precisa do #432.

## De fora

Medida na RTX 3060. Mover a casa ou a igreja da peça vizinha que encobre a chegada.
