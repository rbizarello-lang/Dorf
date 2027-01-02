# Chalés dos Alpes pelo relevo

Pedido do Roger (02/01/2027), pelo pacote `Chamonix-para-Claude.zip`: a vila com torre dos Alpes se implanta conforme a encosta que a segura, em três variantes (A, B e C), e fica como está onde é plano ou não cabe. É só aparência: `src/core` não muda, nem o save nem a pontuação.

![Quatro casos naturais, antes e depois](antes-depois.jpg)

## Como a vila escolhe

O declive é lido no mesmo chão que segura as casas, com as vizinhas e sem os arrimos, na faixa entre a torre e 0,75 do centro. A borda da peça, as falésias e o leito dos rios ficam de fora. Modo, era, qualidade e sorteio não entram. Os limiares ficam no tema (`alpineVillage`, em `chamonix.ts`):

| Situação | Medida | O que sai |
|---|---|---|
| Plano | declive médio abaixo de 0,045 | a vila de sempre |
| B, patamares | quedas concordam em 0,75 ou mais | dois largos, escada de frente para a torre, arrimos baixos interrompidos nas ruas |
| C, orgânica | quedas concordam menos que isso e a chegada sobe 0,025 ou mais | chegada em curva, largo de baixo deslocado, escada curta, pedra só no corte |
| A, encosta | B ou C não couberam e as quedas concordam em 0,5 ou mais | chegada em curva que acompanha a encosta, sem arrimo e sem escada |

Em todas a torre vira para a chegada, que é por baixo, e a vista dela fica livre da divisa à porta. A implantação cabe inteira (todas as casas, ruas, escada) ou a vila fica como era. As casas são as que o jogo já gerava ali, com o mesmo tamanho e a mesma cor; telhado, chaminé, porta, anexos e enfeites de perto andam e giram junto.

## Casos naturais

No build local (a página publicada não lê estes parâmetros), abra `?theme=chamonix&quality=high&time=day&segue=0&auto=70&zoom=3.6`, com `&webgl` se for sem placa de vídeo, mais:

| Caso | Endereço | Giro da peça |
|---|---|---|
| Plano | `&seed=2&at=4,0&yaw=-2.1` | 4 |
| A | `&seed=1&at=9,-2&yaw=-4.189` | 1 |
| B | `&seed=16&at=2,0&yaw=-2.094` | 2 |
| C | `&seed=28&at=3,1&yaw=-4.189` | 2 |

As jogadas são as 70 da jogada automática daquela semente. De longe (zoom 9): [de-longe.jpg](de-longe.jpg).

![As três variantes na mesma vila](tres-variantes.jpg)

Na prancha acima a vila é uma só (semente 2, peça 4,-1). Ali o jogo escolhe B sozinho; A e C foram dirigidas na bancada e **o relevo daquela peça as recusa**. Nenhum controle disso vai no jogo.

## Com que frequência

Em 30 partidas de 70 jogadas há 191 vilas com torre de três ou mais bordas de vila: 15 saem em A, 7 em B e 4 em C. As outras 165 ficam como eram, por serem planas ou porque alguma casa não caberia.

## Conferido

`tests/alpine-village.ts`, com contas próprias, em 34 partidas de 70 jogadas (1.149 peças com vila, 36 implantações), cada peça contra o controle da mesma era e qualidade:

- nenhuma casa, anexo ou torre a menos, nem menor, nem de outra cor; telhado e fumaça seguem a casa;
- nenhum encontro novo de beirais, na peça ou com a vizinha; nenhuma parede nas ruas do plano; nenhuma saída mais fechada que antes;
- cada casa no lugar e no giro do plano;
- a escada vence um desnível de verdade, os braços da rua não têm degrau, e as ruas das outras bordas não descem mais arrimo do que desciam;
- peça sem implantação sai idêntica, casa por casa e chão por chão;
- seis giros, troca de qualidade e de detalhe vivo, partida cinco jogadas mais curta e reconstrução, nos quatro casos;
- feno: nas 5 peças mistas, plantas (lugar, giro, cor) e desenho do chão idênticos ao controle na Alta e na Baixa; 3 delas ficam no meio de um campo com duas divisas de feno seguidas.

Cena incremental contra reconstrução, com desfazer (`npm run scene`): `regional-alpes` e `cordada-chamonix` iguais.

## Custo

- **Montagem da peça:** a vila em encosta é montada duas vezes, a de sempre e a implantada, e a busca do lugar soma. Nas vilas de três ou mais bordas de 8 partidas (Node, máquina ocupada com os testes): média de 4,9 para 7,9 ms, 95% abaixo de 27 ms (eram 9) e a pior em 45 ms (era 28). A primeira versão chegava a 102 ms.
- **Quadro:** semente 16 inteira, Alta, WebGL2 por software: 111 chamadas nas duas, 401.830 para 404.034 triângulos (+0,5%).
- **Pacote:** 3.375,6 KB e 1.184,1 KB comprimidos, abaixo da `main` (3.388,3 e 1.189,5) e dos tetos, que não subiram. O código novo soma 3,9 KB; para caber, o build ganhou uma segunda compressão (terser, dependência só de desenvolvimento, ~18 s a mais por build) e as fontes embutidas perderam os caracteres que só apareciam em comentários.

## Limites

- Peça com lavoura só aceita a A: a malha fina da escada mudaria o chão do feno.
- Vila com jardim, estrada, água, serra ou fileira de casas fica como era.
- Os arrimos de outras vilas que já cortavam ruas antes, sem implantação, continuam como estavam.
- As ruas das bordas que ficam fora do plano seguem o traçado de sempre: onde já havia um degrau sem escada, ele pode continuar, sem ficar maior.

## De fora

A conferência na RTX 3060, que é do Roger: a vila de longe, a subida em ângulo baixo e o passeio da chegada à torre.
