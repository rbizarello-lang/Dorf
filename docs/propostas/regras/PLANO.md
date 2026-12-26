# Plano de aprimoramento das regras (30/11/2026)

Frente de **regras**: encaixes, pontuação, missões, equilíbrio entre modos e temas, profundidade e clareza. As frentes de visual, jogabilidade, otimização e ferramentas têm plano próprio. O diagnóstico e o plano são de 30/11. **Em 01/12 o Roger mandou seguir e decidir por ele: as regras novas estão aplicadas** (`SAVE_VERSION` 15). O que entrou, as decisões e as medidas da conferência estão em [O que foi aplicado](#o-que-foi-aplicado-regras-v15-01122026). As seções de diagnóstico abaixo descrevem as regras de antes.

## Resumo

1. **O placar é a duração da partida.** A correlação entre placar e peças colocadas é 0,985, e os pontos por peça quase não mudam com a habilidade (46 a 54). O que separa um jogador do outro é quantas peças ele ganha de volta. Uma peça na pilha vale cerca de 100 pontos; a tela mostra só os pontos da jogada.
2. **As interações são uma armadilha.** Cada interação rende 5 pontos e estraga para sempre o cerco de duas peças (o cerco vale 30 pontos e 1 peça). Dobrar o valor da interação **baixa** o placar em 9%. O bônus da Holanda (+5 por moinho) baixa o placar do tema em 4% a 11% contra não ter bônus nenhum. O mesmo vale para o pasto do Brasil, a serraria do Inverno, a regra do dia "Interações em dobro" e, em parte, as quatro cartas de interação.
3. **O limite de 4 missões manda na economia, não a chance de missão.** Em 66% a 78% das jogadas as 4 vagas estão ocupadas. Subir a chance de 0,32 para 0,50 não mexe o placar de ninguém; subir o limite de 4 para 6 sobe 22% a 28%. A chance maior do Egito (0,36) não faz nada, e a menor do Inverno (0,28) só tira uns 4% de quem joga pior.
4. **O prêmio da missão não acompanha a dificuldade.** "3 encaixes perfeitos" se cumpre sozinha em 6 jogadas, em 100% dos casos, até pela IA que só conta bordas, e paga 5 peças. "Grupo +9 a +11" se cumpre em 34% dos casos, leva 24 jogadas e paga 7.
5. **Nos Exploradores o objetivo é punido.** Quem acha os 10 sítios o mais rápido possível faz 5.206 pontos; quem ignora o objetivo e joga a pilha toda faz 8.240. A peça que sobra paga 20 e vale 100.
6. **Os temas saem da meta de ±8%.** O Terraços do Oriente fica de +11% a +16% acima das regras padrão com qualquer jogador; a Holanda fica abaixo.
7. **O que está bom e não precisa de mudança:** nenhuma partida travada em nenhum modo, peças com rio e com trilho rendem o mesmo que as de terra, a missão de fechar separa bem quem planeja, as eras chegam em ritmo regular, e a Partida rápida tem pouca sorte de semente.

A ordem proposta está em [Plano priorizado](#plano-priorizado). As decisões estão em [Decisões](#decisões-tomadas-em-01122026).

## O que foi aplicado (regras v15, 01/12/2026)

Tudo o que muda o replay entrou de uma vez, para os saves serem descartados uma vez só (`SAVE_VERSION` 14 → 15; os recordes ficam).

| # | O que mudou | Onde |
|---|---|---|
| R1 | Exploradores: a peça que sobra vale **150** (era 20). Com 100, o valor do plano, quem caçava os sítios ainda fazia 12% a menos; com 150 empata (9.717 contra 9.750). | `modes.ts` |
| R2 | Temas sem bônus de interação. Holanda: borda de tulipas encaixada +3 ("Campos de tulipas"). Brasil: perfeito 23. Oriente: perfeito 22 (era 25). Inverno: borda de taiga +3, 50 peças. Egito: o mesmo, sem a chance de missão. | `src/themes/*.ts` |
| R3 | A missão de encaixes perfeitos só conta os de 3 ou mais vizinhas. A missão diz isso no cartão. | `perfectQuestMin: 3` |
| R4 | A missão de grupo paga 3 peças + 1 a cada 2 pedidas a mais. | `questTilesPer: 2`, `questTilesBase: 3` |
| R5 | Sai a chance de missão do Egito e do Inverno. A regra do dia "Interações em dobro" vira "Prados floridos" (prado encaixado +3). | temas, `DAILY_RULES` |
| R7 | A cada 5 missões cumpridas, as novas pedem 1 a mais. | `questGrowth: 5` |
| R8 | Cartas de interação: além dos +5 pontos, a construção do tipo **conta por 3 na produção**. | `BLESSING.produce: 2` |
| R10 | **As construções produzem:** a cada 10 interações da partida, 1 peça entra na pilha. O aviso de cada interação mostra "produção 5/10". | `synergyTilesEvery: 10`, `Board.production` |

Entrepostos e Terra contínua ficam sem a produção (`synergyTilesEvery: 0`): cada um tem a própria economia de peças, já calibrada. A Partida rápida e o Zen não têm pilha que cresça.

**Conferência** (Clássico, Guanabara, 160 sementes, contra as regras de antes; tabelas em [dados/v15.md](dados/v15.md)):

| Jogador | Placar | Peças por partida | p90 de peças |
|---|---:|---:|---:|
| guloso | −1,0% ± 1,6 | 100 → 99 | 150 → 139 |
| pontos | +8,5% ± 2,0 | 123 → 135 | 171 → 182 |
| economia | +0,6% ± 2,9 | 148 → 157 | 213 → 227 |
| planejador (40 sementes) | −1,3% ± 7,0 | 180 → 191 | 281 → 281 |

- A duração ficou a de antes, em média (decisão 3). Quem segue o "Onde encaixa" ganha uns 8%, porque passa a receber peças pelas interações que já fazia.
- O jogador forte não bateu mais no teto de 400 jogadas (máximo 378; antes, 2 em 40), e a dispersão da duração dele caiu (cv de 0,42 para 0,32). O p90 ficou igual: as missões que crescem cortam a ponta da cauda, não o corpo dela.
- Missões sozinhas (R3, R4) custavam 8% ± 2; com as que crescem (R7), 8,5% a 10,6%. A produção devolve isso.
- **Cartas da era:** antes, preferir as de interação dava −9% e preferir as outras +11% a +16% (20 a 26 pontos percentuais de distância). Agora, contra a mesma base de antes: interação +3,6% (`pontos`) e −2,9% (`economia`); outras +22,1% e +5,3%. Para quem conta as peças (`economia`), a distância caiu de 20 para 8 pontos e virou escolha. Para quem só olha os pontos da jogada, as outras seguem melhores (18 pontos de distância): esse jogador não vai atrás das construções. Contar por 5 em vez de 3 fazia a partida de quem conta peças não acabar (+70%, p90 no teto).
- **Temas** (contra a Guanabara, `guloso` / `pontos` / `economia`): Holanda +3,2 / +3,5 / +1,4; Egito −3,4 / +1,1 / +2,3; Oriente +8,3 / +5,1 / +3,7; Brasil +6,7 / +3,2 / +4,4; Inverno +5,2 / +0,4 / +4,5. Todos na meta de ±8%, com o Oriente no limite para a IA gulosa (+8,3% ± 0,7). O Inverno do plano (52 peças, taiga +2) dava +9,6% e +9,0% com a produção, e por isso ficou em 50 peças com taiga +3.
- **Outros modos:** nenhum descarte e nenhuma partida no teto no Desafio do dia, na Estrada Real, no Relevo, na Terra e na Partida rápida (40 sementes cada).

**O que não entrou e por quê:**

- R6, R9, R11 e R12 entraram em 03/12/2026 (abaixo). A R13 (tirar modos de "Mais modos") entrou em 02/12/2026, com o ok do Roger.

## O que entrou depois (03/12/2026)

Nada disto muda o replay: sem `SAVE_VERSION` novo. Medidas em [dados/r6-r9.md](dados/r6-r9.md).

| # | O que mudou | Onde |
|---|---|---|
| R6 | **O "Onde encaixa" mostra as peças que a jogada devolve** ("1º · +45 · +1 peça"), mas **continua ordenado só pelos pontos**. Ordenar por pontos + 40 por peça foi medido de novo com as regras v15 e não rende: −0,4% a −3,7% pareado com pesos de 15 a 70, e o p90 cai de 10.146 para ~8.200. Com a produção (R10), contar peças leva às interações (62 → 89 por partida) e estraga os cercos (20 → 13). O +5,8% do plano era das regras de antes. | `Game.rankMovesJob` (`tiles`), `main.ts` (`hintTiles`) |
| R9 | **Entrepostos: a peça que sobra vale 30** (era 20). Com 20, segurar a última entrega e jogar a pilha até o fim rendia 9% a mais do que fechar a viagem; o empate fica perto de 26. O laboratório ganhou os jogadores `mercador` e `mercador-apressado` e as opções `--carta-rio=` e `--frete=`. O save é apagado no fim da partida, então a sobra nunca entra num replay; os recordes antigos do modo ficam um pouco mais fáceis de bater. | `modes.ts` |
| R11 | **O encaixe perfeito comemora pelo número de vizinhas:** o arpejo vai de 2 notas (2 vizinhas) a 6 (6 vizinhas), o brilho de 26 a 50 faíscas, o anel cresce até 1,6× e, com as 6 vizinhas, sobe o bando de pássaros; a partir de 4 o texto diz "Perfeito · 5 vizinhas!". Com 2 vizinhas fica como era. O vídeo mostra o mesmo (`World.placeFx`). | `audio.ts`, `world.ts`, `main.ts` |
| R12 | **O placar final diz quanto a IA do jogo fez com as mesmas peças** ("Com as mesmas peças, a IA do jogo fez 942 pontos (30 peças)."). É a gulosa do `?demo` (`Game.bestMove`), com o desempate de um gerador da semente e a primeira carta da era: o número é o mesmo em qualquer máquina. A conta começa quando o placar abre e anda 8 ms por quadro. Não aparece no Zen (não acaba), no Entrepostos (a IA não leva o frete) nem em partida de teste. | `core/rival.ts`, `main.ts` |

Para o Entrepostos fica uma pergunta de desenho, sem mudança: nem o `mercador`, que olha uma peça à frente, entrega os três cais em mais de 12% das partidas (metade para no primeiro), e com pilha de 200 peças ainda não fecha. À mão a viagem fecha em 14 jogadas, então o jogador automático é fraco; mas, se quem joga também tiver dificuldade, a folga está nas peças de canal (`channelTile`), não na pontuação.
- Guanabara e Chamonix seguem com as regras padrão.

## Teto de peças dos cercos (R14, regras v16, 03/12/2026)

**Problema.** Com 8 temas, `tests/logic.ts` passou a ter uma partida do guloso no Brasil (semente 1038389) que não acabava: depois de 5.000 jogadas ainda havia 989 peças na pilha. Com 7 temas a mesma semente não acaba em nenhum tema, só não caía na amostra. A causa é a carta Mestres de obras: cada peça cercada devolve 2 peças em vez de 1, e num tabuleiro compacto o guloso cerca uma peça a cada duas jogadas (1.604 cercos em 3.000 jogadas). Só os cercos já devolvem 1,07 peça por jogada, e a pilha cresce sem fim. Em 2.100 partidas do guloso (300 sementes × 7 temas, carta sorteada, como o teste), 7 não acabavam (todas com a carta) e a mais comprida das que acabavam teve 537 jogadas.

**Regra.** `Rules.closedCap` = 60: os cercos devolvem no máximo 60 peças por partida, contando as da carta. Depois disso o cerco segue pagando os 30 pontos. Quando o teto é alcançado, um aviso diz que daqui em diante os cercos rendem só os pontos, e o número que sobe da peça cercada passa a ser "Cercada +30". O teto vale em todos os modos (é o mesmo campo de `Rules`). Muda o replay das partidas que passam do teto: `SAVE_VERSION` 16.

**Medidas** (média do placar contra sem teto; peças p90):

| Teto | guloso (2.100 partidas) | `pontos` (120, carta "outras") | `economia` (120, "outras") | `planejador` (16, "outras") | jogadas do guloso (p99 / máx.) |
|---|---|---|---|---|---|
| sem teto | 7 partidas não acabam | 7.922 · 216 peças | 8.168 · 242 | 9.386 · 263 | 273 / 537 (as que acabam) |
| 25 | −9,4% | | | | 168 / 197 |
| 40 | −6,0% | −9,4% · 170 | −2,8% · 225 | | 183 / 212 |
| **60** | **−3,5%** | **−4,9% · 188** | **−0,5% · 235** | **−0,1% · 263** | **199 / 233** |
| 80 | −2,3% | −2,4% · 201 | 0,0% · 244 | | 222 / 252 |

A mediana não muda com 60 em nenhum jogador; o teto só corta a cauda das partidas que viram bola de neve. Com 60 nenhuma das 2.100 partidas fica sem fim, e o `tests/logic.ts` com 8 temas passa (sem o teto, falha na semente 1038389). O teto é uma garantia: as outras fontes de peças (missões, produção, eras, sítios) não chegam perto de 1 peça por jogada sozinhas.

**Oráculo.** `tests/logic.ts` reimplementa o teto (soma das peças dos cercos na partida) e as 42 partidas com as regras de antes usam teto 6, para o oráculo passar muitas vezes por ele (contador `cercos_no_teto`). O laboratório conta as peças dos cercos por `PlaceResult.closedBack` (peças de cada cerco, depois do teto).

## Bandeiras (medidas em 25/12/2026, desligadas)

Fechar o grupo de uma missão já cumprida paga peças e pontos. A regra está no código com `flags: false` e não muda o jogo. Quem planeja fecha muito mais bandeiras, e o cerco quase não muda; o ganho de placar de quem planeja ainda cabe no erro. Com 5 peças alonga demais as partidas longas, com 3 fica no limite. Resultado, recomendação e o que falta em [BANDEIRAS.md](BANDEIRAS.md).

Em 26/12 foram medidas duas outras origens, também desligadas: a peça que já chega com a bandeira (`flagPiece`, descartada) e a bandeira a cada virada de era (`flagEras`, a recomendada, com 3 peças). Em [BANDEIRAS-2.md](BANDEIRAS-2.md).

## Como foi medido

- **Painel do repositório** (`npm run balance -- 80`): 80 partidas por modo e por tema, quatro jogadores. Tabela em [dados/painel-base.md](dados/painel-base.md).
- **Laboratório de regras** (novo, `npm run regras`, `tests/regras-lab.ts`): joga partidas inteiras com jogadores de força crescente e mede o que o painel não mede: peças ganhas por origem, missões por tipo (nascem, cumprem, falham, quanto demoram), encaixe perfeito por número de vizinhas, riqueza de decisão, curva da pilha. Aceita `--regras='{...}'` para testar uma variação de `Rules` sem mexer no código.
- **Jogadores do laboratório:**

| Jogador | O que faz | Para que serve |
|---|---|---|
| aleatório | uma jogada válida qualquer | o piso |
| guloso | a IA do jogo (`Game.bestMove`): só conta bordas | quem joga sem ler as regras |
| pontos | a jogada de mais pontos agora | quem aperta `O` ("Onde encaixa") toda jogada |
| peças | pontos + 40 por peça que a jogada devolve | o "Onde encaixa" se ele contasse as peças |
| economia | o anterior + avanço das missões ativas | um bom jogador sem planejamento |
| planejador | o `economia` olhando a peça seguinte, que o jogo mostra | um jogador forte |

- **Comparação pareada:** cada variação joga as mesmas sementes da base, e a diferença é medida semente a semente. Com 160 sementes o erro padrão fica entre 1% e 5% do placar, então diferenças abaixo de ~6% são ruído, salvo indicação.
- **Limites:** são jogadores automáticos. Eles dizem a direção e o tamanho de um efeito, não o que uma pessoa sente. Nenhum deles guarda uma casa para depois nem evita estragar um cerco futuro de propósito; uma pessoa atenta faz as duas coisas. A carta da era é sempre a primeira das duas, como no painel, salvo onde dito.

## Diagnóstico

### D1. O placar é a duração da partida

Clássico, Holanda, sementes 1 a 80 (planejador: 1 a 40).

| Jogador | Placar médio | Peças (p50) | Peças (p90) | Pontos por peça | Peças ganhas a cada 100 jogadas |
|---|---:|---:|---:|---:|---:|
| aleatório | 775 | 59 | 64 | 13,2 | 14 |
| guloso | 4.667 | 103 | 129 | 46,4 | 49 |
| pontos | 5.913 | 109 | 156 | 50,6 | 56 |
| economia | 7.517 | 138 | 220 | 49,9 | 66 |
| planejador | 10.793 | 183 | 336 | 53,5 | 75 |

- A correlação entre placar e peças colocadas é **0,985** nos três jogadores do meio. O coeficiente de variação dos pontos por peça é 0,09 a 0,15; o da duração é 0,27 a 0,34.
- A partida dura `50 / (1 − g)` peças, onde `g` é a fração de peças ganhas de volta por jogada. De `g` = 0,49 para 0,75 a duração quase dobra. É por isso que tudo o que devolve peça pesa muito mais do que parece.
- **Uma peça vale cerca de 100 pontos.** Começar com 55 peças em vez de 50 rende +534 pontos (107 por peça) ao `pontos` e +462 (92 por peça) ao `economia`; começar com 48 tira 104 e 100 por peça.
- De onde vêm as peças (`economia`, por partida): missões 56,8, cercos 22,1, eras 8,9, maravilha 5,5, sítios 4,6. As missões são 58% da renda.
- **Consequência para a clareza:** uma missão que a tela anuncia como "+60 pontos e +5 peças" vale uns 560 pontos. A etiqueta do fantasma e o "Onde encaixa" mostram e ordenam só os pontos da jogada. Trocar a ordem para pontos + 40 por peça (jogador `peças`) rende +5,8% a quem segue a dica (6.112 contra 5.778, 160 sementes).
- **Sorte da semente:** com a mesma estratégia, a partida vai de 60 a 287 peças (`economia`). Isso pesa no recorde por tema; no Desafio do dia a semente é a mesma para todos e o problema some.

### D2. As interações são uma armadilha

A interação paga 5 pontos numa borda que não combina. O cerco (peça com as 6 vizinhas, todas as bordas iguais) paga 30 pontos e 1 peça, ou seja, uns 130 pontos. Uma borda de interação tira para sempre o cerco das duas peças que ela liga, e tira o encaixe perfeito da jogada.

| Variação (sobre as regras padrão, 160 sementes) | `pontos` | `economia` | Cercos por partida (`pontos`) |
|---|---:|---:|---:|
| interação vale 10 em vez de 5 (Clássico, Holanda, 80 sementes) | −9,1% ± 3,4 | −9,1% ± 4,8 | 14,3 → 7,1 |
| +5 por moinho (o bônus da Holanda) | −8,7% ± 3,2 | −3,8% ± 3,6 | 18,2 → 13,9 |
| +5 por pasto (parte do bônus do Brasil) | −3,2% ± 3,3 | −0,2% ± 3,3 | 18,2 → 15,0 |
| +3 por serraria (parte do bônus do Inverno) | −4,5% ± 2,7 | −3,2% ± 3,1 | 18,2 → 15,5 |
| sem o bônus de estação (+3 na interação da vez) | +1,8% ± 3,3 | +3,5% ± 3,3 | 18,2 → 19,3 |
| interação vale 0 (some do placar) | −0,4% ± 3,5 | +6,2% ± 4,3 | 18,2 → 21,4 |
| sem a influência das construções | −4,4% ± 3,3 | −3,3% ± 3,2 | 18,2 → 19,8 |

- Todo incentivo a mais para a interação puxa o placar para baixo, porque troca cercos por 5 a 10 pontos. O sinal é o mesmo nas cinco primeiras linhas (tirar o bônus de estação sobe o placar); nas duas mais fortes passa de dois erros padrão para o `pontos`. Zerar os pontos da interação não custa nada: os 5 pontos de hoje já não pagam o que estragam.
- O `guloso`, que quase não faz interações (5 por partida), não sente nada disso: Holanda e regras padrão dão o mesmo placar para ele. A armadilha pega justamente quem lê os pontos da tela.
- As interações são 0,5% do placar do `guloso` e 5% do `pontos`. É o segundo sistema mais anunciado do jogo (construções, influência, estações, quatro cartas, missão própria, bônus de três temas) e o saldo dele no placar é zero ou negativo.
- A influência, sozinha, é saudável: rende sem estragar nada (tirá-la custa 3% a 4%).
- Testei os dois consertos óbvios e nenhum serve como está ([Protótipos descartados](#protótipos-descartados)): a interação não quebrar o cerco faz a partida não acabar (154 cercos por partida), e não quebrar o perfeito esvazia o cerco.

### D3. Missões: vagas, prêmio e dificuldade

- **As 4 vagas ficam ocupadas** em 66% (`economia`) a 78% (`guloso`) das jogadas. A chance de missão (0,32) só vale quando há vaga, então quase não importa:

| Variação (`pontos` e `economia`: Clássico, Holanda, 80 sementes; `guloso`: regras padrão, 160) | `guloso` | `pontos` | `economia` |
|---|---:|---:|---:|
| chance de missão 0,20 | −6,8% ± 2,4 | −0,6% ± 3,8 | +0,9% ± 5,4 |
| chance de missão 0,28 (a do Inverno) | −4,1% ± 1,6 | | |
| chance de missão 0,36 (a do Egito) | +2,2% ± 2,7 | | |
| chance de missão 0,50 | 0,0% ± 2,4 | +3,8% ± 3,7 | +0,8% ± 5,2 |
| limite de 6 missões em vez de 4 | +22,2% ± 3,3 | +27,6% ± 3,9 | +27,5% ± 5,1 |

  A chance satura em 0,32: acima disso nada muda; abaixo, só o jogador mais fraco sente, e pouco. O botão que manda é o limite.

- **O prêmio não acompanha a dificuldade.** Missões que tiveram ao menos 25 jogadas pela frente, jogador `economia`:

| Missão | Cumpridas | Jogadas até cumprir | Peças do prêmio |
|---|---:|---:|---:|
| encaixes perfeitos (3 a 5) | 100% | 6,1 | 5,0 |
| interações (3 a 6) | 100% | 5,5 | 5,0 |
| fechar o grupo | 86% | 9,4 | 6,0 |
| grupo +3 a +4 | 63% | 15,5 | 5,9 |
| grupo +5 a +6 | 55% | 25,3 | 6,3 |
| grupo +7 a +8 | 43% | 23,7 | 6,5 |
| grupo +9 a +11 | 34% | 23,9 | 6,9 |

- A missão de **encaixes perfeitos** não é desafio: 57% a 76% de todas as jogadas são perfeitas (o encaixe perfeito de 2 vizinhas é a jogada comum: 54% a 59% das jogadas têm 2 vizinhas e 81% a 99% delas são perfeitas). Até o `guloso` a cumpre em 100% dos casos, em 6 jogadas.
- A missão de **fechar** é a que melhor separa os jogadores: 7% no `guloso`, 60% no `pontos`, 86% no `economia`, 94% no `planejador`. É a missão mais bem desenhada.
- A missão de grupo paga pelo **tamanho do alvo** (5 + 1 a cada 6 peças do alvo), não pelo que pede a mais: "+3" num grupo de 20 paga mais que "+11" num grupo novo. As de +9 a +11 ficam abertas dois terços das vezes e seguram uma vaga a partida inteira.
- Missão de trilho quase não aparece (cerca de 0,2 por partida) e o `pontos` quase nunca a cumpre (1 em 14).

### D4. Exploradores (e Entrepostos): o objetivo do modo é punido

O modo diz "ache os 10 sítios com o mínimo de peças: cada uma que sobrar vale 20 pontos". 60 sementes:

| Peça que sobra vale | Caça os sítios e encerra | Ignora o fim e joga a pilha toda | Diferença |
|---:|---:|---:|---:|
| 20 (hoje) | 5.206 | 8.240 | +58% para quem ignora |
| 50 | 6.128 | 8.223 | +34% |
| 80 | 7.051 | 8.109 | +15% |
| 120 | 8.281 | 8.411 | +2% |

- Quem caça acha os 10 em 67% das partidas, em 87 peças (p50). Quem ignora joga 158 peças. O painel do repositório mostra o mesmo com outros jogadores (3.940 contra 7.901).
- A conta fecha com o D1: a peça na pilha vale ~100 e o modo paga 20.
- **Entrepostos** tem a mesma regra (20 por peça que sobra) e rende 28 a 32 pontos por peça jogada, com poucas peças de volta. Pela conta, segurar a terceira entrega até a pilha quase acabar rende mais do que entregar cedo. Não simulei esse jogador; é estimativa, para o Astra conferir.

### D5. Temas fora da meta de ±8%

A meta do `docs/IDEIAS_AOE.md` é cada tema a ±8% das regras padrão. Diferença contra as regras padrão (Guanabara e Chamonix), semente a semente:

| Tema | Regras próprias | `guloso` (80) | `pontos` (80) | `economia` (160) |
|---|---|---:|---:|---:|
| Holanda Dourada | +5 por moinho | 0% | −10,9% ± 4,3 | −3,8% ± 3,6 |
| Egito do Nilo | 48 peças, chance 0,36, rio +5, verão | 0% | −3,4% ± 6,0 | +1,7% ± 4,2 |
| Terraços do Oriente | plantação +3, perfeito 25, primavera | +14% | +10,6% ± 5,8 | +15,5% ± 3,6 |
| Brasil Dourado | perfeito 25, +5 por pasto | +11% | −1,0% ± 4,5 | +4,9% ± 3,4 |
| Inverno Nórdico | 55 peças, chance 0,28, +3 por serraria, inverno | +13% | +2,4% ± 5,0 | +9,9% ± 3,7 |

O preço de cada alavanca, sozinha, sobre as regras padrão (160 sementes):

| Alavanca | `pontos` | `economia` |
|---|---:|---:|
| encaixe perfeito 25 em vez de 20 | +8,9% ± 2,6 | +11,3% ± 3,1 |
| borda de rio encaixada +5 | +6,5% ± 2,7 | +5,7% ± 2,2 |
| borda de plantação encaixada +3 | +3,0% ± 3,1 | +5,6% ± 3,4 |
| borda de floresta encaixada +3 | +2,5% ± 3,4 | +7,2% ± 3,7 |
| pilha de 55 | +8,4% ± 0,6 | +6,2% ± 0,4 |
| pilha de 48 | −3,3% ± 0,3 | −2,7% ± 0,3 |
| +5 por moinho | −8,7% ± 3,2 | −3,8% ± 3,6 |
| +5 por pasto | −3,2% ± 3,3 | −0,2% ± 3,3 |
| +3 por serraria | −4,5% ± 2,7 | −3,2% ± 3,1 |
| estação travada no verão | −0,4% ± 3,6 | +2,1% ± 3,8 |
| sem cartas da era | −17,6% ± 2,5 | −15,4% ± 2,8 |

- Bônus por borda encaixada e por encaixe perfeito funcionam como bônus. Bônus por interação funcionam ao contrário (D2). A chance de missão não funciona (D3).
- O Oriente soma duas alavancas boas e passa da meta com todo jogador. A Holanda tem só uma alavanca, e ela é negativa.

### D6. A partida de quem planeja pode não acabar

- O `planejador` ganha 75 peças a cada 100 jogadas; a mediana é 183 peças, o p90 é 336, e 1 das 40 partidas bateu no teto de 400 jogadas sem acabar. O `economia` tem p90 de 220.
- O sistema fica perto do ponto em que a pilha se repõe sozinha, e por isso é tão sensível: limite de 6 missões dá +28%; uma variação em que a missão velha libera a vaga dobra o placar e 6 em cada 10 partidas do `economia` batem no teto de 400 jogadas.
- No gênero, partida longa para quem joga bem é prêmio, não defeito. O risco é só a cauda (uma partida de 400 peças são horas) e o custo de desempenho com o mapa grande.

### D7. O que está bom

- **Zero partidas travadas** em todos os modos e jogadores (nenhum descarte em mais de 3.000 partidas).
- **Peças equilibradas:** peças só de terra rendem 51 pontos por jogada, com rio 54, com trilho 52. Rio e trilho não são peça morta.
- **Eras em ritmo regular:** a segunda abre na jogada 15, a terceira na 36, a última na 65, e a maravilha fica pronta na 75 (`pontos`, medianas). A maravilha sai em 60% das partidas do `guloso` e em 85% a 100% dos outros.
- **Partida rápida** tem pouca sorte: o p10 e o p90 do `pontos` ficam a ±10% da mediana, e o `planejador` faz 7% a mais que o `pontos` e 19% a mais que o `guloso`. É o modo em que o placar mais mede a jogada.
- **Decisão por jogada:** 28 casas válidas em média, a melhor rende 52 pontos, 10 a mais que a segunda e 37 a mais que a mediana. Há escolha de verdade.
- **Modos em teste:** Estrada Real, Relevo e Terra contínua não travam e têm sua parte nova do placar em bom tamanho (rotas 19% do placar de quem as busca e 2% de quem não busca; água e degraus 16% a 17% no Relevo; manchas e umidade 12% a 19% na Terra). Nada de regra impede que saiam de "Mais modos".
- **Cartas da era** valem 15% a 18% do placar: a escolha importa.

## Plano priorizado

Custo: P (horas), M (um dia), G (vários dias). "Replay" diz se a mudança altera partidas salvas.

### P1: fazer primeiro, juntas, num `SAVE_VERSION` só

| # | Mudança | Evidência | Efeito medido | Custo | Replay |
|---|---|---|---|---|---|
| R1 | **Exploradores: a peça que sobra passa de 20 para 100 pontos.** | D4 | Caçar os sítios passa a empatar com ignorar o fim (2% de diferença com 120; 15% com 80). | P | só o modo |
| R2 | **Trocar os três bônus de tema por interação por bônus de borda encaixada**, e recalibrar o Oriente para dentro de ±8%. Valores conferidos em [Temas propostos](#temas-propostos). | D2, D5 | Holanda sai de −4% a −11% para +3% a +6%; nenhum tema fica negativo nem acima de +8%. | P | os 4 temas |
| R3 | **Missão de encaixes perfeitos conta só os de 3 ou mais vizinhas** (botão `perfectQuestMin: 3`, já no código, desligado). | D3 | A missão passa de 6 para 30 jogadas e de 100% para 91% a 95% de cumprimento. Placar −2% a −4% (ruído). | P | sim |
| R4 | **Prêmio da missão de grupo pelo que ela pede a mais:** 3 peças + 1 a cada 2 pedidas (botões `questTilesPer: 2`, `questTilesBase: 3`, já no código). "+3" paga 4, "+7" paga 6, "+11" paga 8. | D3 | Redistribui sem inflar: placar −1% a −5%. | P | sim |
| R5 | **Tirar a chance de missão das regras do Egito e do Inverno** (a do Egito não faz efeito; a do Inverno só pesa, e pouco, para quem joga pior) e trocar a regra do dia "Interações em dobro", que baixa o placar de quem a segue, por um bônus de borda (por exemplo "Prados floridos: prado encaixado +3"). | D2, D3 | Sem efeito no placar médio; tira duas promessas falsas da interface. | P | Egito, Inverno e o Desafio |

R3 e R4 juntas custam 5% a 9% do placar (medido: −4,8% ± 1,8 e −9,0% ± 3,2). Se a ideia for manter a duração de hoje, o jeito mais limpo é subir a pilha inicial de 50 para 53 a 55 (cada peça vale 1,2% a 1,7%).

### P2: em seguida

| # | Mudança | Evidência | Efeito medido | Custo | Replay |
|---|---|---|---|---|---|
| R6 | **Mostrar as peças na etiqueta do fantasma ("+40 · +5 peças") e ordenar o "Onde encaixa" por pontos + 40 por peça.** É interface, da frente de jogabilidade; fica aqui porque sai do D1. | D1 | +5,8% para quem segue a dica (regras de antes; com as v15, nada: ver [O que entrou depois](#o-que-entrou-depois-03122026)); a etiqueta passa a dizer o que a jogada vale. | P | não |
| R7 | **Missões que crescem:** a cada 5 missões cumpridas, as novas pedem 1 a mais (botão `questGrowth: 5`, já no código). | D6 | `planejador`: p90 de 336 para 268 peças, nenhuma partida no teto, placar −12%. `economia`: −7%, p90 de 217 para 183. `pontos`: −1%. Freia só quem está longe. | P | sim |
| R8 | **Cartas de interação:** as quatro são a metade fraca do baralho; ver [Cartas da era](#cartas-da-era). Reforçar ou trocar. | D2 | Hoje, preferir sempre as outras quatro rende 20 a 26 pontos percentuais a mais do que preferir as de interação: a escolha não é escolha. | P a M | sim |
| R9 | **Entrepostos: conferir a peça que sobra** (20 hoje; a conta pede 35 a 40). É do Astra. | D4 | estimativa, não simulada | P | só o modo |

### P3: decisões de desenho, sem pressa

| # | Ideia | O que se sabe | Custo |
|---|---|---|---|
| R10 | **Dar um propósito às interações: "as construções produzem".** A cada 10 interações da partida, 1 peça entra na pilha (botão `synergyTilesEvery: 10`, já no código). | Rende +11,7% ± 1,0 (`pontos`) e +7,9% ± 3,2 (`economia`), com +12 peças por partida. Compensa a armadilha do D2 sem fazer a partida explodir, mas não a desfaz: com a interação a 10 pontos o ganho cai para +4,8% e +0,8%. Pede contador na interface. | M |
| R11 | **O encaixe perfeito é a jogada comum** (6 em cada 10). A regra pode ficar; o que cabe é a comemoração crescer com o número de vizinhas (som, brilho), na frente de jogabilidade. Pagar por faixas de vizinhas foi testado e descartado. | D3 | P |
| R12 | **Referência para o placar:** no fim da partida, mostrar quanto a IA do jogo fez na mesma semente ("a IA fez 4.670"). A simulação leva 0,1 s. Tira a sorte da semente da leitura do recorde. | D1 | M |
| R13 | **Tirar Estrada Real, Relevo e Terra de "Mais modos".** Pelas regras, estão prontos (D7). | D7 | P |

## Temas propostos

Conferência dos valores do R2 (regras de cada tema aplicadas sobre as mesmas 160 sementes, contra as regras padrão). A Holanda é do Astra neste momento: é só a recomendação, ninguém mexeu no tema.

| Tema | Hoje | Proposta | `guloso` | `pontos` | `economia` |
|---|---|---|---:|---:|---:|
| Holanda Dourada | +5 por moinho | borda de plantação encaixada +3 | +3,6% ± 0,4 | +3,0% ± 3,1 | +5,6% ± 3,4 |
| Egito do Nilo | 48 peças, chance 0,36, rio +5, verão | o mesmo, sem a chance de missão | −2,9% ± 0,5 | −1,7% ± 3,6 | +0,4% ± 3,7 |
| Terraços do Oriente | plantação +3, perfeito 25, primavera | plantação +3, perfeito **22**, primavera | +7,7% ± 0,5 | +5,5% ± 3,3 | +7,9% ± 3,4 |
| Brasil Dourado | perfeito 25, +5 por pasto | perfeito **23**, sem o pasto | +6,3% ± 0,4 | +6,5% ± 2,2 | +3,6% ± 2,4 |
| Inverno Nórdico | 55 peças, chance 0,28, +3 por serraria, inverno | **52** peças, floresta encaixada **+2**, inverno | +8,1% ± 0,6 | +4,4% ± 3,4 | +4,2% ± 3,3 |

- Os cinco ficam entre −3% e +8% com os três jogadores; hoje vão de −11% a +16%.
- Nenhuma proposta usa bônus de interação. O nome do bônus na interface muda junto (por exemplo "Campos de tulipas" na Holanda, "Ouro das Minas" no Brasil, "Mata de abetos" no Inverno).
- Holanda e Oriente ficam com a mesma alavanca (plantação +3). Se a ideia for cada tema ter a sua, a Holanda pode trocar por borda de rio +3 (os canais); o rio +5 mede +6% e o +3 não foi medido.
- Variações que ficaram fora da meta, para referência: Inverno com 54 peças e floresta +2 dá +12,3% ao `guloso`; Brasil com perfeito 23 e prado +2 dá +9,8% ao `economia`; perfeito 25 sozinho dá +9% a +11%.

## Cartas da era

A cada era a vila escolhe 1 de 2 cartas. Sem cartas o placar cai 15% a 18%, então elas pesam. Mas as oito não pesam igual (regras padrão, 160 sementes, contra pegar sempre a primeira das duas):

| Hábito de escolha | `pontos` | `economia` |
|---|---:|---:|
| prefere as de interação (Carpinteiros, Moleiros, Pastores, Apicultores: +5 por interação do tipo) | −9,9% ± 2,2 | −8,9% ± 2,0 |
| prefere as outras (Agrimensores, Mestres de obras, Peregrinos, Cartógrafos) | +16,2% ± 3,3 | +11,1% ± 2,6 |

- Entre um hábito e o outro há 20 a 26 pontos percentuais. Quem descobre isso nunca mais pega uma carta de interação, e a escolha deixa de existir.
- O motivo é o do D2: +5 por interação empurra para a jogada que estraga cercos, enquanto Mestres de obras e Peregrinos dão peças, que é o que vale.
- **Proposta (R8):** as cartas de interação passam a dar algo que não brigue com o cerco. Duas opções: (a) com o R10, "as construções deste tipo contam em dobro para a produção"; (b) sem o R10, "+2 por setor de influência deste tipo" (a influência rende sem estragar nada, D2). Nenhuma das duas foi medida ainda; a primeira depende da decisão sobre o R10.

## Protótipos descartados

Medidos e deixados de fora do código.

| Protótipo | Resultado | Por que não |
|---|---|---|
| Interação não quebra o cerco | +140% a +190%; 154 cercos por partida; mais de um terço das partidas bate no teto de 400 jogadas | quatro dos seis pares de terrenos diferentes conversam, então quase toda peça cercada fecha |
| Interação não quebra o cerco nem o perfeito | +190% a +270% | o mesmo, pior |
| Interação não quebra o perfeito | −4,8% ± 4,0; mais de 90% das jogadas perfeitas; cercos de 14 para 3 | o perfeito vira regra e o cerco some |
| Interação vale 10 | −9,1% | D2 |
| Perfeito pago por vizinhas (10, 25, 45, 70, 100 para 2 a 6) | −20% (`pontos`), −15% (`economia`); cercos de 14 para 10 | com o perfeito de 2 vizinhas valendo menos, a interação fica competitiva e a armadilha do D2 piora; para sair neutro, a faixa de 2 vizinhas teria que ficar em ~18, igual a hoje |
| Perfeito só com 3 ou mais vizinhas | −40% e −35% | é outro jogo |
| Missão velha (30 jogadas) libera a vaga | +100% a +145%; 6 em 10 partidas do `economia` batem no teto | D6 |
| Limite de 6 missões | +28% | a economia fica perto demais do ponto sem fim |
| Maravilha devolve 3 peças em vez de 6 | −3% a −4%, sem mudar a forma da distribuição | a partida curta do `guloso` (31% não chegam à última era) vem do limiar de 3.000 pontos, não da maravilha; é diferença de habilidade, não defeito |

## Como reproduzir

```bash
npm run regras -- --jogador=economia --ate=80                       # base do Clássico
npm run regras -- --jogador=pontos --regras='{"synergyPoints":10}'   # uma variação
npm run regras -- --modo=exploradores --jogador=explorador --regras='{"leftoverPoints":100}'
npm run regras -- --tema=guanabara --regras='{"perfectQuestMin":3,"questTilesPer":2,"questTilesBase":3}' --saida=.cache/a.jsonl
npm run regras -- --resumo=.cache/a.jsonl                            # refaz as tabelas de um arquivo
```

As opções estão no cabeçalho de `tests/regras-lab.ts`. As tabelas completas de cada rodada estão em [dados/](dados/).

Os quatro botões (`perfectQuestMin`, `questTilesPer` com `questTilesBase`, `questGrowth`, `synergyTilesEvery`) nasceram desligados em 30/11 e valem desde as regras v15. O oráculo de `tests/logic.ts` os reimplementa, com a produção e o peso das cartas, e 42 partidas com todos desligados seguem no `npm test` para a regra de antes continuar coberta. Para comparar com as regras de antes:

```bash
npm run regras -- --tema=guanabara --nome=base --regras='{"perfectQuestMin":0,"questTilesPer":0,"questGrowth":0,"synergyTilesEvery":0}' --cartas='{"produce":0}' --saida=.cache/a.jsonl
npm run regras -- --tema=guanabara --nome=v15 --saida=.cache/a.jsonl
```

## Decisões (tomadas em 01/12/2026)

O Roger pediu para seguir conforme o plano e decidir por ele. Ficou assim:

1. **Um `SAVE_VERSION` só, com tudo o que muda o replay** (P1 mais R7, R8 e R10). As partidas salvas são descartadas uma vez, com o aviso de versão anterior. Os recordes ficam, mas foram feitos com as regras de antes: no Oriente e no Inverno, que perderam bônus, o recorde antigo pode ficar um pouco mais difícil de bater; nos Exploradores, bem mais fácil (a sobra vale 150).
2. **Interações: tirar as armadilhas e dar a elas uma função.** Só tirar os bônus deixava a interação valendo 5 pontos por um cerco estragado. Com a produção, 10 interações devolvem uma peça (uns 100 pontos), e as quatro cartas de interação passam a mexer nisso.
3. **Duração do Clássico: a de antes.** A produção repõe o que as missões mais difíceis tiram, sem mexer na pilha de 50.
4. **Holanda: mudou só a regra.** A linha `rules` e a nota do tema em `src/themes/holanda.ts`; nada de desenho. O nome "Campos de tulipas" combina com o PR #140 do Astra, que não toca nessas duas linhas. Se o Astra preferir outro nome ou a borda de canal no lugar da de tulipas, é uma linha.

O que vale o Roger conferir jogando, porque nenhum jogador automático mede: se a produção "5/10" no aviso da interação basta para entender a regra, e se a missão de perfeitos com 3 ou mais vizinhas ficou difícil demais para quem está começando (os jogadores automáticos a cumprem em 91% a 95% dos casos, em 30 jogadas).
