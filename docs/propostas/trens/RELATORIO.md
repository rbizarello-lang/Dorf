# Trens por tema: a ferrovia que chega

Pedido do Roger em 25/12/2026: o trem não é exclusivo dos Alpes; outros temas podem ter o seu, próprio da época, cada um com um trem diferente.

## Que tema tem trem

| Tema | Decisão | Por quê |
|---|---|---|
| Alpes | já tinha | 1860 a 1910; trem desde a primeira peça |
| Brasil Dourado | entra | Estrada de Ferro Oeste de Minas, 1881, bitola de 0,762 m, locomotiva Baldwin a lenha |
| Provença | entra | linha métrica de Nice a Digne, o Trem das Pinhas, 1892 a 1911 |
| Nova Inglaterra | entra | a 4-4-0 "American" de chaminé em balão; Vermont tem trem desde cerca de 1848 |
| Inverno Nórdico | não entra agora | as eras vão do sítio ao burgo e o trem saiu do tema de propósito; a linha do minério de Kiruna a Narvik (1902 e 1903) seria a opção, se o Roger quiser |
| Holanda, Egito, Oriente, Capadócia | não cabe | século XVII, faraós, Edo (o trem japonês é de 1872) e séculos X e XI |

Fontes: [Oeste de Minas](https://en.wikipedia.org/wiki/Estrada_de_Ferro_Oeste_de_Minas), [Train des Pignes](https://en.wikipedia.org/wiki/Train_des_Pignes), [ferrovias de Vermont](https://landscape.uvm.edu/landscape_new/dating/railroads/1840s_to_1870s.php), [Malmbanan](https://en.wikipedia.org/wiki/Malmbanan).

## Como funciona

- **A estrada continua estrada no começo**, com a carroça e a tropa de mulas. Na terceira era, a rede de três peças ou mais vira trilho (eram quatro até 30/12/2026). O trilho anda peça a peça a partir da vila, com o apito e um aviso, e o trem entra quando a linha chega a ele. A peça nova encostada nessa rede já nasce de trilho, e o fantasma mostra isso.
- **É só aparência.** Pontuação, sorteio de peças, replay e partidas salvas não mudam. A regra (`src/core/railway.ts`) lê o tabuleiro final, nunca a ordem das jogadas, e nunca volta atrás (só no desfazer).
- **Três trens e três estações** (`src/render/kits/trens.ts`): locomotiva, carro de gente e vagão de carga de cada linha, e a estação no fim da linha e na peça Estação.
- `?trilho=base` volta à estrada; `?trilho=cedo` traz a ferrovia já na primeira era (capturas e teste de cena).

## Conferência

- `tests/railway.ts`: oráculo próprio da regra, que só cresce; a prévia igual à peça posta; o resto da peça intacto fora da via; trem só na linha pronta.
- `npm run scene -- ferrovia`: a cena jogada peça a peça, com desfazer, igual à refeita do zero.
- Pranchas em `pranchas/`.
- Custo (Brasil, 200 peças, Alta, Zen com a Paisagem viva, WebGL2 por software): 137 chamadas de desenho contra 136, 883 mil triângulos contra 895 mil (o trilho é mais leve que o calçamento de pedra). Nada medido na RTX 3060: a linha `trilho=base` está no roteiro.
