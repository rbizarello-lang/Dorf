# Efeitos de chão e de tempo

Pedido do Roger (28/12/2026): avaliar barro, movimento na neve, poeira de terra e de areia, tempestade de areia, tempestade e as folhas das
árvores no chão no outono. A avaliação está em https://claude.ai/artifact/3bm6mbr5KassYMdqa2WVUC. Em 29/12 ele escolheu, no cartão, "Tudo,
começando pelo chão": três PRs, na ordem folhas, barro e poeira; rastros na neve e na areia; tempestades.

## Etapa 1: o chão que reage (`?solo=base` volta)

| O que era | O que passou a ser |
|---|---|
| Mata de outono com chão pardo e liso (Nova Inglaterra) ou verde de verão (Holanda) | Folhas caídas na cor das copas (`SeasonLook.fallen`): densas na mata, ralas no prado, uma a uma de perto e em média de longe; algumas soltas correm na rajada. Entram com a estação e ficam por baixo da neve. No Brasil, ralas, na Estiagem e na Seca |
| Poça da chuva como placa clara, de beira dura, com um filete branco do sol | Barro: beira mole e marrom, água só no meio, primeiro no sulco das rodas; o brilho sai do rasante. Só nas vias de terra e de areia; na via calçada, pedra molhada sem barro |
| Poeira da roda na cor da fumaça, também no calçamento, e de volta com o chão ainda molhado | Poeira na cor da via, um pouco mais clara, levada pelo vento; nenhuma no calçamento, no trilho nem no chão molhado ou coberto pela frente. Na trilha nevada do Inverno continua a neve solta, branca, e a chuva não faz barro nela |

Sem malha, passe ou draw call novos: folhas e barro são contas do material do chão, e as das folhas só rodam no tema e na estação que as têm.

### Armadilhas

- O barro não pode ser liso no material: com a beira mole, a rugosidade intermediária pegava o sol num contorno branco em volta da poça. Ele fica
  fosco e o brilho vem do céu, somado à parte (`shine`).
- A margem da via tem peso de terreno pela metade; a poça precisa sumir antes dela, senão termina na reta do triângulo.
- Pó na cor exata da via some contra ela: ele é 30% mais claro.

### Pranchas

- `folhas.jpg`, `barro-e-poeira.jpg`: antes (`?solo=base`) e depois, mesma semente e mesma câmera, por software.
- `nove-temas-seco.jpg`: os nove temas a seco, antes e depois, para conferir que o chão dos outros não mudou.

### Falta

Medir na RTX 3060, quando o Roger quiser: o custo das folhas de perto na Nova Inglaterra, e o ritmo das folhas soltas na rajada, que por software
só se julga parado.

## Etapa 2: rastros e areia rente ao chão (`?rastros=base` volta)

| Onde | O que aparece |
|---|---|
| Neve (Inverno, e qualquer tema com neve no chão) | Sulcos dos esquis do trenó, cascos das renas e dos bichos, passos da gente, na sombra azulada da neve. Duram até um minuto, menos num mapa grande e cheio de gente, onde a fila de marcas dá a volta antes; a neve que cai e a nevasca os enchem antes |
| Areia (vias e vilas do Egito) | Cascos da caravana e passos, que o vento apaga em uns vinte segundos |
| Barro (vias de terra e de areia ainda molhadas) | Sulcos das rodas, cascos e passos, até secar |
| Egito e Capadócia, a seco | Fiapos de areia que correm rente ao chão dentro da rajada, só na via e no chão da vila |

Uma malha de até 1.600 marcas (3.200 triângulos, um draw call). Uma marca só escreve no buffer quando alguém dá um passo; a idade e o sumiço são do shader.

### Armadilhas

- Ruído esticado no rumo do vento de cada instante gira em volta da origem quando o vento vira; esticado no rumo médio (`windAngle`), não.
- A média do ruído em vários pontos ao longo do vento passa do período da textura e desenha tracinhos repetidos: duas leituras em grades sem múltiplo comum.
- `tc()` devolve a cor guardada em cache: clonar antes de multiplicar, senão a cor da via muda no jogo inteiro.
- `__weather` seguido de `__elenco` na mesma chamada não molha o chão: a frente só anda no quadro seguinte.

### Pranchas

- `rastros.jpg`: neve, areia e barro, antes (`?rastros=base`) e depois.

### Falta

Na RTX 3060, quando o Roger quiser: o ritmo dos fiapos de areia e o sumiço das marcas, que por software só se julgam parados.

## Etapa 3: tempestades (`?tempestade=base` volta)

| O que era | O que passou a ser |
|---|---|
| Só chuva | Tempestade no botão de clima, logo depois da chuva, em todos os temas menos o Inverno: céu de chumbo, chuva mais densa e inclinada, copas que dobram mais, mar picado, relâmpago lento dentro da nuvem e trovão distante; termina em arco-íris |
| Tempestade de areia em véu ralo, com grãos que de perto liam como bolinhas amarelas | Parede baixa e densa, mais fechada na dianteira, fiapos no rumo do vento e mais areia assentada depois |
| Nevasca com riscos duros sobre o mar | Massa mais macia e mais rala |

O relâmpago nunca pisca a tela: é um clarão local no véu, um a cada 12 s em média (nunca menos de 9), com meio segundo para acender e dois para apagar (`tests/clima-ar.ts` confere o
intervalo e o salto por quadro). Com movimento reduzido não há clarão, também quando a opção é ligada no meio da tempestade.

Trocar de clima nunca salta: tudo o que o clima faz à luz, à copa, às nuvens e à areia solta é um valor só (`SkyDriver.stepCast`), que persegue
o clima de agora com velocidade limitada, e a frente que sai manda até deixar a ilha. Antes a cena clareava ou escurecia num quadro, inclusive
da tempestade para o sol, que não é frente. `tests/clima-ar.ts` troca cada clima por cada outro, sol incluído, e testa cliques seguidos. Cada
clima sozinho segue a curva de antes (diferença abaixo de 0,3%).

### Pranchas

- `tempestades.jpg`: antes (`?tempestade=base`) e depois.

### Falta

Na RTX 3060, quando o Roger quiser: o ritmo do relâmpago, o volume do trovão e a leitura do tabuleiro com a tempestade em cima.

## Poeira na cor do solo (`?po=base` volta)

Pedido do Roger em 30/12/2026, depois de jogar: a cor da poeira deve ser condizente com a do solo; unificada em cinza, parece fumaça.

A causa: o pó do pouso, das obras e da virada de era usava `Theme.smoke`, a cor da fumaça das chaminés, e todo pó levava a luz do céu (`FX.ambient`),
azulada. A forma também era de vapor: bola macia que sobe e incha, cortada em linha reta onde o cartão entrava no chão.

| O que era | O que passou a ser |
|---|---|
| Cor da fumaça, igual em todo o mapa | Cor do chão debaixo de cada partícula: a terra do tema (`Theme.dust`), puxada para a da rua ou da via; neve onde há neve; nada na água nem no chão molhado |
| Luz do céu | Luz que o chão recebe, só com parte do sol: com o sol inteiro o pó acendia laranja na rua à sombra |
| Bola que sobe e incha | Nuvem baixa e achatada, com grão, que corre para fora, freia e se rasga em fiapos |

Medida (a mesma cena parada, com e sem pó; cor na tela em Lab, no contorno da peça): antes o pó clareava o chão de 4 a 7 pontos e lhe tirava cor (de 3 a 10
pontos no amarelo) em oito temas; agora fica a até 5 pontos da claridade e do amarelo do chão, um pouco mais para o vermelho da terra. No
Inverno a neve levantada some contra a neve, como antes. À noite ele não acende. `tests/solo.ts` recusa pó cinza em qualquer terreno de qualquer tema.

O pó nasce na altura do chão de cada ponto (a peça que cai conta com a encosta dela, ainda fora das assentadas) e acompanha a ladeira: a primeira versão
o soltava na cota da casa, e na encosta ele ficava enterrado. O das obras sai do pé da parede, pelo tamanho de cada construção; antes saía num anel
de 0,82 em volta, longe dela. `tests/solo.ts` confere as três coisas: cor do chão, fora da parede e nunca debaixo da terra.

- `poeira.jpg`: o anel do pouso nos nove temas e o pó em volta da casa em três, antes e depois.

Falta julgar com o jogo andando: o ritmo com que o pó corre e assenta.
