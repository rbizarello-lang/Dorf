# Fachadas e ramais das vilas

A fachada de cada lote solto usa o lado de acesso à rua. A meia-volta acontece depois dos ajustes de implantação em encosta, conservando a pegada. O ramal cruza a soleira nominal em +Z, segue para fora antes de curvar e termina num segmento pavimentado do eixo da rua. Um recuo pavimentado sob o corpo alcança a porta das casas menores da primeira era. O traçado usa as mesmas restrições de pavimento da rua para água, via e construções reservadas. A implantação e o calçamento de fileira continuam pelo caminho próprio de Holanda e Provença.

## Ensaio pareado

O controle é `092f041`, com as casas de jardim incorporadas ao jogo. Para comparar com o diagnóstico de implantação, o ensaio geométrico desliga os jardins e usa os nove temas, oito padrões de borda e as mesmas 40 sementes por padrão, ou 2.880 peças por terreno e revisão. A semente de índice `i` é `Math.imul(i, 2654435761) >>> 0`, de 1 a 40. Os padrões são `VVPPPP`, `VPPVPP`, `VVVPPP`, `VPVPVP`, `VVAPPA`, `VVTPPT`, `VVCPFP` e `VVVVVV` (vila, prado, água, trilho, plantação e floresta). O cosseno do ângulo entre o eixo +Z da parede e a direção para o ramal nominal determina a faixa de orientação. A ligação efetiva é medida separadamente.

| Tema | Ramais nominais pelos fundos no controle | Ramais nominais pelos fundos com o ajuste | Casas soltas sem ramal contínuo |
|---|---:|---:|---:|
| Holanda | 0 / 1.574 | 0 / 1.574 | — |
| Egito | 865 / 1.551 | 0 / 1.551 | 4 |
| Oriental | 864 / 1.593 | 0 / 1.593 | 5 |
| Brasil | 906 / 1.616 | 0 / 1.616 | 5 |
| Inverno | 923 / 1.659 | 0 / 1.659 | 6 |
| Chamonix | 798 / 1.456 | 0 / 1.456 | 5 |
| Provença | 0 / 1.447 | 0 / 1.447 | — |
| Nova Inglaterra | 874 / 1.606 | 0 / 1.606 | 5 |
| Capadócia | 908 / 1.649 | 0 / 1.649 | 7 |
| **Total** | **6.138 / 14.151** | **0 / 14.151** | **37 / 11.130** |

As assinaturas pareadas de eixos, chaves, centros e escalas das construções coincidiram nos nove temas. Para Holanda e Provença, a assinatura também incluiu o giro das fachadas. Das 37 casas sem ramal contínuo, 8 tinham a soleira bloqueada, 5 tinham o recuo sob o volume bloqueado, 3 ficavam junto ao eixo e 21 ficaram sem trajeto que respeitasse os limites de distância, direção da fachada e piso livre. A medição de orientação abrange peças isoladas. Ela não mede a navegabilidade pelo tabuleiro inteiro.

Sobre `fe2e207`, os dois padrões secos `VVPPPP` e `VVVVVV`, com seis sementes cada e relevo regional produzido pelo jogo, renderizaram 658 casas elegíveis. O controle tinha 326 ramais nominais pelos fundos, e a revisão teve zero. Todas as 524 casas soltas receberam ramal contínuo na amostra em encosta. A planta das 134 casas em fileira coincidiu no controle e na revisão.

## Inspeção visual

![Comparação de Brasil Dourado em Relevo na mesma câmera](brasil-antes-e-depois.jpg)

Brasil Dourado em Relevo, controle `fe2e207`, semente 42, foco em vila, zoom 5,5, rotação 0,55, inclinação 48, dia e qualidade Alta. Chromium isolado com WebGL2 por software, 1.440 × 860. As duas imagens tiveram a mesma posição e orientação da câmera, 57 peças assentadas, 2.687 pontos e 19 peças restantes. Nenhuma registrou erro de console. O jardim especial e o adro continuam visíveis à direita. Em lotes preservados junto à rua superior, as portas e os toldos mudam para o lado da passagem. A vegetação junto a algumas fachadas e os animais na cena variam com a orientação e com o tempo da simulação. A taxa de quadros por software não foi usada como medida de desempenho.

O teste `npm test -- village-entrances` lê a faixa do piso diretamente da malha de terreno em plano e em encosta. Os testes próprios de jardins, marcos, casas de rua e replay complementam a medição.

O ensaio exploratório com um perfil de encosta montado à mão (Egito, bordas `VVPPPP`, semente 2654435761) excedeu o limite de 18 segundos por peça tanto no controle `fe2e207` quanto na revisão. O teste automatizado usa os perfis produzidos pelo terreno do jogo, que concluíram dentro do tempo da suíte. Também verifica se o piso alcança a projeção da porta dos kits da primeira era.

Na primeira revisão, a meia-volta deslocava acessórios de quintal que servem de obstáculos à navegação. Na Nova Inglaterra, semente 11, isso deixou animais longe do rebanho em 6% do tempo. O quintal passou a usar a ordem original dos lados do lote, e o teste voltou às métricas do controle.

## Tamanho do pacote

Em `7848ddb`, com o mesmo `npm ci` e Node 22.24.0, o gzip padrão subiu de 1.153.046 para 1.153.352 bytes (+306 bytes). `scripts/tamanho.mjs` manteve os 775 módulos e localizou o crescimento no montador da peça, de 288,5 para 290,3 KB antes de minificar. O teto do pacote comprimido passaria a 1.154 KB (superado: ver a atualização no fim). O teto do HTML sem compressão e os orçamentos de renderização mantêm os mesmos valores.


## Atualização de 1º de janeiro de 2027

A revisão foi refeita sobre a `main` b8bd4ca com o urbanismo dos PRs #431 a #434. O pátio de tufo da Capadócia e o adro do Brasil recuam casas soltas depois de montadas: a soleira guardada no lote passa a ser recalculada pela parede já no lugar, e a casa recuada procura a rua mais próxima de qualquer borda, até 0,6, sem passar por dentro das vizinhas (com a regra das outras casas, 18 das 66 recuadas de 40 partidas do Brasil ficavam sem ramal; agora são 2). A Provença é toda em fileira e segue como estava. Os números das tabelas acima são os da base original e medem a porta nominal do lote; em partidas inteiras sobram umas poucas casas soltas de costas para a rua desenhada (9 em cerca de 6.600), onde a rua desvia por trás de uma casa que já tinha escolhido o lado. Os tetos do pacote ficam como estão na `main`: a soma cabe neles sem a folga de 1 KB pedida antes.

![Brasil e Egito, semente 4, antes e depois](atualizacao-2027.jpg)
