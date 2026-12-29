# Retalhos

Puzzle relaxante de peças hexagonais, no gênero de Dorfromantik, com **9 temas de países e épocas**, **interações entre tipos de borda** e um mundo que se mexe: trigo ondulando ao vento, barcos descendo os rios, carroças e caravanas nas estradas, moinhos girando, animais pastando e janelas que acendem à noite. Feito com Three.js (WebGPU, com WebGL2 automático onde não houver WebGPU), TypeScript e Vite, sem nenhum arquivo de arte: peças, casas, plantações, animais e sons são gerados em código.

![Holanda Dourada](docs/screens/holanda.png)

- **Estudo de viabilidade:** [docs/VIABILIDADE.md](docs/VIABILIDADE.md)
- **Pesquisa de mecânicas, stacks, mercado e aspectos legais:** [docs/PESQUISA.md](docs/PESQUISA.md)
- **Pesquisa dos temas históricos:** [docs/TEMAS.md](docs/TEMAS.md)
- **Para agentes de IA e quem vai mexer no código:** [AGENTS.md](AGENTS.md) (arquitetura, invariantes, como estender e verificar)
- **Jogar no celular:** [rbizarello-lang.github.io/Dorf](https://rbizarello-lang.github.io/Dorf/)

## Rodar

```bash
npm install        # Node 22.12 ou mais novo
npm run dev        # servidor de desenvolvimento
npm run build      # gera dist/index.html (arquivo único)
npm run typecheck
npm test           # simula 600 partidas e confere regras, interações, missões e replay
npm run check      # typecheck + testes + build (o mesmo que a CI roda em cada pull request)
```

## Como jogar

Na **Paisagem viva**, espere um instante sobre uma casa para ver a prévia completa. O verde mostra crescimento, o dourado indica mudança na encosta e a borda dourada sobre o verde sinaliza os dois efeitos na mesma peça. Em **Aa**, use **Usar o padrão de cada modo** para voltar ao crescimento automático no Zen e na Terra contínua.

Coloque peças encostadas no mapa. A pilha começa com 50 peças. Cada borda que combina com a vizinha vale 10 pontos. O que conta é o terreno, não a espécie: trigo ao lado de papiro encaixa e pontua como trigo com trigo, e entra no mesmo grupo. **Rio e estrada** precisam continuar: só encostam neles mesmos. Os rios mudam de largura de peça em peça; peças com várias bordas de água vizinhas trazem um lago, e lagos encostados pela boca viram um lago só. Quando a peça encosta em 2 ou mais vizinhas e todas as bordas combinam, o encaixe é **perfeito**. Cercar uma peça com 6 vizinhas encaixadas devolve uma peça à pilha, até 60 peças por partida (depois o cerco rende só os pontos). Com o fantasma sobre uma casa válida, a etiqueta mostra os pontos daquela jogada antes de soltar a peça e de onde eles vêm ("+110 · perfeito · cumpre missão · +6 peças"); uma segunda linha, menor, diz o que muda só na paisagem ("2 sobem"). A partida acaba quando a pilha esvazia.

**Missões** chegam em algumas peças (marcadas com "!") e dão peças extras:

| Missão | O que pede | Recompensa |
|---|---|---|
| Grupo ("9 ou mais", "exatamente 8") | o grupo do terreno chegar ao tamanho; "exatamente" falha se passar | 10 pontos por peça pedida e +3 peças, mais 1 a cada 2 peças que a missão pede além do tamanho do grupo (pedir 3 a mais paga 4, pedir 7 paga 6, pedir 11 paga 8); a exata paga 2 a mais |
| Fechar | nenhuma borda do grupo virada para o vazio | 10 pontos por peça do grupo e +6 peças |
| Encaixes perfeitos | N encaixes perfeitos com 3 ou mais vizinhas a partir dali (o de 2 vizinhas é a jogada comum e não conta) | 20 pontos por encaixe pedido e +5 peças |
| Interação ("3× Serraria") | N interações daquele tipo a partir dali | 15 pontos por interação pedida e +5 peças |

A cada 5 missões cumpridas, as novas pedem 1 a mais (no grupo e nas de contagem): a partida de quem joga bem continua longa, mas acaba.

Na primeira partida, três jogadas guiadas mostram onde encaixar (um anel no mapa), como girar e onde ler os pontos; dá para pular a qualquer momento. Na primeira vez que um modo abre, um cartão de três linhas diz o que ele muda. Nas primeiras partidas, um cartão curto explica cada coisa na primeira vez que ela acontece (encaixe perfeito, missão, interação, sítio, era, maravilha). Ao longo de toda partida, cartões de marco contam o que ela alcançou e o que falta: o nível da vila, 25, 50 e 100 peças encaixadas (e depois a cada 100), o maior grupo com 10, 25 e 50 peças e a primeira peça que as construções produzem. Sai no máximo uma dica a cada três jogadas, e a que fala da pilha, das missões ou da era aparece ao lado do cartão dela. A ajuda (`?`) tem abas por assunto, a aba "Dicas" com as que já apareceram, para reler, e um botão para rever as dicas no jogo. No placar, a linha da era diz só a era; o modo e a estação aparecem ao passar o mouse nela.

O recorde é guardado por modo e por tema, com a semente; no fim da partida, "Repetir a semente" joga a mesma sequência de peças de novo. A linha do recorde no placar só aparece quando já existe um recorde de outra partida, e passa a dizer "novo recorde · antes N" quando a partida o supera. "Ver a paisagem" fecha o placar final, e o botão "Placar final" o reabre. O placar final também diz quanto a IA do jogo (a mesma do `?demo`) fez com as mesmas peças, para separar a sorte da semente do que foi jogado (menos no Zen e no Entrepostos), com os pontos por peça dos dois lados: o placar cresce com o tamanho da partida, e a média por peça compara jogos de durações diferentes. Sem a linha da IA, os pontos por peça vão na linha de resumo.

**Estações:** a cada 20 jogadas a paisagem muda — primavera, verão, outono e inverno — e uma interação passa a valer +3: colmeias, moinho, serraria e pasto, nessa ordem. A paisagem passa de uma para a outra aos poucos, ao longo de umas dez jogadas (a neve chega em manchas que se juntam); o bônus vira na jogada certa, no meio da passagem. No inverno a neve pousa nas faces de cima e a beira dos rios congela. O Inverno Nórdico fica no inverno, o Terraços do Oriente na primavera e o Egito do Nilo no verão. No Desafio do dia a pontuação da estação gira igual para todos; esses dois temas continuam com a paisagem da estação deles. À noite, as construções têm fogueira e, em alguns temas, a estrada ganha lanternas. O botão de hora também tem a aurora, com sol baixo e rosado.

**Obras:** os pontos entram na hora, mas o que a peça traz leva até meio minuto para ficar pronto. As casas, os moinhos e as pontes sobem aos poucos dentro do andaime, a lavoura nasce atrás de quem semeia e as árvores partem de mudas. Dá para seguir jogando enquanto isso. Partida aberta de novo, *Menos movimento* e o vídeo da partida mostram tudo pronto.

**Eras da vila:** com 500, 1.500 e 3.000 pontos a vila muda de era (os nomes mudam por tema, como Mura → Vila de mercado → Vila de posta → Cidade de castelo no Terraços do Oriente) e ganha +3 peças. A cada era, o Centro da vila (no meio da primeira peça) muda de forma, de fogueira com cabanas a palácio, e uma onda dourada corre pelo mapa. As casas do mapa inteiro acompanham, conforme o tema: na primeira era são menores, de taipa e palha; na segunda, o tema como ele é; na terceira ganham enxaimel ou molduras e o tipo de casa mais raro vira sobrado; na última, os sobrados de alguns temas ganham flâmula ou grimpa, e as janelas acendem mais forte à noite. Quando vários tipos mudam entre duas eras, uma parte deles muda antes, no nível do meio. A próxima peça com vila ergue o marco da era, que o fantasma já mostra antes de colocar.

**Níveis da vila:** a vila tem dez níveis, que se abrem com 200, 500, 900, 1.500, 2.200, 3.000, 4.000, 5.500 e 7.000 pontos. O 3º, o 5º e o 7º são as viradas de era, com as +3 peças delas; cada um dos outros seis traz +1 peça (menos onde a pilha não cresce e no Entrepostos). Nos outros a praça do Centro cresce: a feira, as árvores, a luz de rua, a feira grande e, no último, as bandeiras chegam e ficam, e a obra do próximo Centro aparece antes de cada era; antes de uma era que muda vários tipos de casa, até metade deles já muda. O placar mostra o nível, o nome dele e quanto falta para o próximo. Nas eras e no nível 10 a câmera vai ao Centro, que muda com uma onda dourada, sobe devagar em volta da ilha e tira uma foto, que dá para guardar (*Guardar a foto*). Um clique ou uma tecla pula o passeio (e a foto); com *Menos movimento*, em Acessibilidade, a câmera fica parada e sai só a foto.

**Lavouras:** toda plantação encaixa e pontua igual, qualquer que seja a cultura. A peça que encosta num campo já posto toma a cultura dele, e a paisagem emenda.

**Influência:** cada interação marca as casas vazias em volta da peça onde nasceu, que ganham um contorno dourado tracejado. Uma peça colocada numa delas ganha pontos por setor do terreno que a construção trabalha: floresta para a serraria, plantação para o moinho, prado para o pasto e os dois para as colmeias. Vale +1 por setor na primeira era, +2 na segunda e na terceira e +3 na última (as colmeias, +1 e, na última era, +2). Cada tipo conta uma vez por casa, e o bônus vai até +8 por peça. Com o fantasma numa casa contornada, a etiqueta mostra o ganho.

**Escolha da era:** a cada era nova a vila escolhe 1 de 2 cartas (clique ou teclas `1` e `2`), e a carta vale até o fim da partida. As escolhidas ficam em ícones no placar; clicar neles diz o que cada uma faz. São 8: Guilda dos carpinteiros, Moleiros, Pastores e Apicultores (+5 por interação do tipo, e cada construção do tipo conta por 3 na produção), Agrimensores (+10 por encaixe perfeito), Mestres de obras (+1 peça por peça cercada, dentro do teto de 60), Peregrinos (+2 peças por missão cumprida) e Cartógrafos (próximas peças à vista por 10 jogadas e +1 peça por sítio). Alguns temas dão nomes próprios, como os Escribas do faraó no Egito. A próxima peça espera a escolha.

**Maravilha:** na última era, a próxima peça com 2 ou mais bordas de vila vira o canteiro da maravilha do tema (Paço Municipal na Holanda, Pilone de Karnak no Egito, Torre de Porcelana no Terraços do Oriente, Santuário do Bom Jesus no Brasil Dourado, Stavkirke de Heddal no Inverno Nórdico). Cada peça colocada depois avança uma etapa da obra, que sobe dentro do andaime; com as 6 etapas ela fica pronta e rende +300 pontos e +6 peças.

**Sua casa:** no topo do menu de temas, escolha uma das 8 cores da casa (ou a do tema) e monte o brasão (metal, peça e móvel). O caderno de campo libera mais cores e móveis, um de cada por paisagem. A cor aparece no placar, nos estandartes das missões (pequenos, só aparecem com a câmera perto ou com a lista de missões aberta), nas bandeiras do Centro, dos marcos e dos barcos e nas camisas de metade dos aldeões.

**Moldura do tema:** os painéis mudam de material com o lugar (papiro no Egito, tábuas no Inverno Nórdico, seda no Terraços do Oriente, papel na Holanda e no Brasil). O emblema ao lado do nome diz o tema antes do texto.

**Monumentos:** conquistas enfeitam a praça do Centro e ficam para as partidas seguintes. Dez serrarias numa partida erguem uma tora entalhada, a primeira maravilha uma estátua dourada, e vinte relíquias no total um relicário. O almanaque mostra quais já estão na praça.

**Sítios escondidos:** carimbos no mapa marcam ruínas (+60 pontos), tesouros (+2 peças), relíquias (+100 pontos e +1 peça) e mirantes (+20 pontos e as próximas 3 peças à vista por 10 jogadas). Com a peça em cima, uma etiqueta mostra a recompensa (o minimapa os traz só no contorno, e na borda os que estão fora dele); coloque para descobrir, e o sítio vira uma ruína, um baú, um relicário ou uma torre de vigia na peça. Ficam em anéis cada vez mais longe do centro. O vazio é um mapa antigo: a tinta desbota longe das peças e uma névoa clara cobre o desconhecido. No começo da partida, um batedor sai do Centro na direção do sítio mais perto.

**Peças especiais:** liberadas jogando, valem para as partidas seguintes e entram duas vezes em cada uma (menos no Desafio do dia, que é igual para todos). A **Estação** (8 missões cumpridas no total) vale +12 por peça com trilho a até 2 casas e +2 peças; o **Moinho d'água** (30 interações) vale +20 por vizinha com plantação e +1 peça; o **Farol** (6 sítios descobertos) vale +10 por peça com rio a até 2 casas e mostra as próximas peças por 5 jogadas. O fim da partida mostra quanto falta para a próxima.

**Almanaque:** a tecla `I`, o menu ⋯, o botão "Almanaque" da ajuda ou o do fim da partida abrem o que já se fez entre as partidas, em cinco abas. **Paisagens** soma peças, missões e interações e diz, por tema, partidas, maior nível da vila, maravilha e recorde. **Caderno** traz o caderno de campo (abaixo), as peças especiais (liberadas e quanto falta para as outras), os monumentos e os sítios por tipo. **Segredos** lista os segredos de cada paisagem: o achado com o contexto, e o que falta como "?" com uma pista de uma frase; o segredo que está no mapa da partida aberta tem "ver no mapa", que leva a câmera até ele. Os segredos do mapa nascem do que se monta (uma aldeia grande, um campo, uma via comprida), não de quantas peças já foram postas, e alguns trazem bichos que passam a viver ali. **Recordes** mostra, por modo, o recorde em cada paisagem, as marcas pessoais e os dias do Desafio do dia. **Cópia** exporta e importa o progresso. O menu de temas diz quantos segredos de cada paisagem já foram achados ("2 de 5 segredos").

**Caderno de campo:** cada paisagem tem sete ou oito marcos, todos alcançados numa partida só: chegar à última era, erguer a maravilha, uma vila de 16 peças, uma mata de 20, um rio de 8, todas as interações na mesma partida, achar todos os sítios e achar um segredo (onde a paisagem tem segredos). O jogo avisa quando um marco é alcançado, e o desfazer não o tira. Os marcos liberam enfeites da paisagem: com dois, o emblema dela vira um móvel do brasão; com quatro, as fotos dela ganham uma moldura (o botão "Moldura" do modo foto); com todos, a cor dela entra nas cores da casa. Nada disso mexe em regra ou pontuação. Ele guarda também a cena de cada paisagem, como a barca puxada a cavalo da Holanda ou a caravana de camelos da Capadócia: quando ela aparece no mapa, um som e um aviso convidam a acompanhá-la, com um botão que leva a câmera até ela.

**Bônus de cada tema:** cada época tem uma regra curta, como a Dádiva do Nilo (borda de rio encaixada vale +5) no Egito ou os Campos de tulipas (borda de tulipas encaixada vale +3) na Holanda. Nenhum tema paga a mais por interação: a interação tira o cerco das duas peças que ela liga, e o bônus fazia o placar do tema cair. Aparece no menu de temas.

**Desfazer:** `U` ou o botão desfaz a última jogada (3 vezes no Clássico). A câmera fica onde estava, e o recorde batido pela jogada desfeita volta ao valor de antes.

**Modos:** o diálogo "Nova partida" mostra na frente o Clássico, o Zen e o Desafio do dia; os outros seis ficam em **Variações**, logo abaixo.

| Modo | Como é |
|---|---|
| Clássico | missões, eras e sítios; acaba quando a pilha esvazia |
| Zen | peças sem fim; pontos e eras por gosto. "Encerrar e ver o resumo" (no diálogo "Nova partida" e no menu ⋯) fecha a partida com o placar final; o desfazer a retoma |
| Desafio do dia | semente do dia e **regra do dia**, iguais para todo mundo; sem desfazer. A regra (uma de oito, como prados floridos, rios valorizados ou pilha curta) sai da data local AAAA-MM-DD e aparece ao começar e no topo da tela. No fim, **Compartilhar** copia `Retalhos 14/10 · 1.240 · 🌲🌾🏘` (os três terrenos com mais pontos de encaixe) e um link `?mode=diario&seed=AAAAMMDD` que reproduz o mesmo desafio; quem usou o "Onde encaixa" na partida leva a marca no texto. O placar final mostra os dias seguidos de desafio e os últimos 14 dias (quebrar a sequência não tira nada) |
| Exploradores | 10 sítios (a metade da distância do Clássico, no máximo 8 casas do Centro) e 60 peças; achar o último encerra, e cada peça que sobrou vale 150 pontos (o que uma peça na pilha rende no resto da partida a quem joga bem) |
| Entrepostos | Comece com 24 peças e ligue os três cais à vila pela água. Escolha a carta e o frete antes da primeira jogada. Cinco desfazeres |
| Estrada Real | mais trilhos; mercados (estação, trilho de uma borda ou vila no trilho) e portos (vila no rio) da mesma rede rendem pela distância, uma vez por par. A 2 casas são 22 pontos, a 4 são 54, a 6 são 96 e uma peça, e assim por diante. As etiquetas marcam mercados e portos, e a prévia mostra o valor antes de colocar. Quatro postos aparecem no mapa |
| Partida rápida | 30 peças e nada mais: sem missões, sítios, maravilha nem cartas, e nenhuma jogada devolve peças. Uma partida inteira em 10 a 12 minutos, com recorde próprio |
| Relevo | Cada peça traz a sua altura: baixa, alta, em rampa, com morro. A altura das bordas também precisa encaixar: 1 degrau vale (+3 pontos; +5 a mais se for de rio, a cachoeira), 2 degraus não. O chão é uma colina contínua e ondulada por cima do tabuleiro todo: sem paredões na borda de fora nem nas casas vazias entre platôs, só encostas em curva que descem até o mar; rocha só onde a encosta é íngreme. Águas que descem: algumas peças de rio são nascentes (poça brilhante), e outras ficam escondidas no mapa: uma peça de água ao lado revela a casa (uma gota no mapa), e um rio que pouse nela rende +30; o rio que só desce rende +8 por peça, e chegar ao mar (lago ou nível 0) rende +60 e 2 peças; rio que sobe fica parado e vale 0. Sem maravilha. Parâmetro `?mode=relevo` |
| Terra contínua | É o Relevo (altura por peça, encostas, águas que descem, nascentes escondidas, encaixe fluido) com a pontuação nova, em que a paisagem é um campo só: a emenda paga pela continuidade (até 12 pontos; o perfeito vale 28 e o cerco da peça 30 e 1 peça; o degrau vale 2 e a cachoeira 3), cada mancha de terreno paga ao crescer e **de uma vez ao ser fechada**, cercada de outros terrenos, sem borda aberta (até 200 pontos, mais 1 peça de volta): fechar é o contrário de casar. A água que chega faz render a umidade das terras que já estavam lá. O fantasma mostra a paisagem: o contorno da mancha a que a peça se junta, as bordas que ainda dão para o vazio (pulsam devagar: é o que falta para fechar), um laço dourado quando a jogada fecha e as terras antigas que a água vai molhar esverdeando de leve; a etiqueta leva só o total e "fecha". No pouso que fecha, o laço corre pelo contorno, o chão respira e uma peça sobe da mancha até a pilha. Parâmetros `?mode=terra` ou, na prévia publicada, `#mode=terra`. Regra e números em `docs/TERRA.md` |

**Entrepostos.** Em **Nova → Entrepostos**, escolha Confluência, Rio bifurcado ou Cais da enseada. Cada baliza marca uma casa que só aceita peças com rio. O cais é construído no assentamento. Leve água desde a vila no centro. Um trecho isolado só abastece o cais quando se ligar à rede da vila. Use os botões dos cais para aproximar a câmera e **Enquadrar a carta** para ver os três destinos.

| Frete | Feira | Serraria | Estaleiro |
|---|---|---|---|
| Entrega direta | Grãos, +4 peças | Madeira, +6 peças | Ferragens, +8 peças |
| Madeira para a Feira | +10 peças se a Serraria se ligar antes ou no mesmo turno. Se a Feira se ligar antes, espera pela Serraria e recebe +4 peças | Madeira, +6 peças | Ferragens, +8 peças |

A terceira entrega encerra a viagem e cada peça restante vale 30 pontos. A viagem também acaba se a pilha esvaziar. Cada carta e frete têm recorde próprio por tema.

**Encostas (em todos os modos e temas):** o chão de cada peça tem um morro suave ou uma serra baixa, e as casas, as árvores e as plantações acompanham a subida. É só aparência: não muda pontos, peças nem partidas salvas. Dá para voltar ao desenho de antes com `?encostas=0` (na prévia publicada, `#encostas=0`).

**Paisagem viva (opção em Aa):** conforme você encaixa peças, as casas sobem de tamanho, a mata fica mais cheia e o cultivo ganha um celeiro próprio do tema a partir do segundo estágio. Onde dois rios se ligam, a abertura cresce dos dois lados. Essas mudanças são visuais. A Paisagem viva vem ligada no Zen e na Terra contínua e desligada nos outros modos. Você pode mudar em Aa ou com `?viva=1` e `?viva=0`.

**Interações:** algumas bordas diferentes também "conversam". Quando se encostam, rendem +5 e erguem uma construção na borda. A prévia acende em dourado antes de você colocar a peça. **As construções produzem:** a cada 10 interações da partida, de qualquer tipo, 1 peça entra na pilha; o aviso de cada interação mostra a produção ("produção 5/10"). Vale no Clássico, no Desafio do dia, nos Exploradores, na Estrada Real e no Relevo.

| Encontro | Construção (nome muda por tema) |
|---|---|
| vila + floresta | serraria / carpintaria |
| vila + plantação | moinho de vento ou celeiro |
| vila + prado | pasto com animais |
| plantação + prado | colmeias |

Algumas construções aparecem sozinhas dentro das peças, sem pontuar: vila à beira do rio ganha roda d'água (menos no Egito), plantação irrigada fica mais verde e alta, vila junto à ferrovia ganha estação e plantação junto dela ganha o paiol da época do tema. No Brasil, na Provença e na Nova Inglaterra a ferrovia chega com a vila: na terceira era, a estrada de quatro peças ou mais (três, na quarta) vira trilho, peça a peça, com o trem da época e a estação no fim da linha.

| Ação | Mouse / teclado | Toque |
|---|---|---|
| Colocar | clique, ou `Enter` com a peça na casa | toque no espaço, depois toque de novo ou ✓ |
| Escolher a casa pelo teclado | setas: a peça vai para a casa vazia na direção da seta, na tela, e a câmera desliza se ela estiver fora da vista; o leitor de tela ouve se encaixa e quanto rende | (não tem) |
| Girar peça | para a direita, `R`, Espaço ou botão direito; para a esquerda, `Shift+R`, `T` ou apertar a roda do mouse; para os dois lados, segurar o botão direito e rolar a roda; a roda lateral do mouse gira para os dois lados, um giro por empurrão (no Logitech MX, o Logi Options+ usa essa roda para trocar de aba no Chrome e no Edge: escolha a rolagem horizontal para o navegador) | botões ⟲ ⟳ |
| Mover câmera | arrastar, `WASD`, ou setas com `Shift` (sem peça na mão, as setas sozinhas) | arrastar |
| Botões e menus pelo teclado | `Tab` passa pelos botões e pelo tabuleiro; com o foco num botão, Espaço e `Enter` o apertam (não giram nem colocam a peça); nos menus as setas andam entre as opções e `Esc` fecha e devolve o foco ao botão; sem nada aberto, `Esc` devolve o teclado ao tabuleiro | (não tem) |
| Zoom | roda do mouse, `+` / `-` | pinça |
| Girar câmera | `Q` / `E`, ou arrastar com o botão direito | dois dedos de lado, ou torcer dois dedos |
| Enquadrar a ilha inteira | `C`, ou menu ⋯ | menu ⋯, "Enquadrar a ilha" |
| Acompanhar uma pessoa, um rebanho, um barco ou uma carroça | clique na figura; arrastar o mapa ou `Esc` solta | toque na figura; arrastar solta |
| Passear na rua: a câmera desce até a altura dos olhos e você anda pela ilha. `WASD` ou um clique no chão anda, arrastar olha em volta, `Shift` corre, `L` troca a hora, `P` tira foto, `Esc` volta ao tabuleiro. Pede a qualidade Alta | botão com a figura andando, `G`, ou dois cliques numa peça posta | (ainda não tem) |
| Inclinar câmera (do horizonte à vista de mapa) | arrastar com o botão direito para cima ou para baixo, `PgUp` / `PgDn`; `Home` volta ao ângulo padrão | dois dedos para cima ou para baixo |
| Hora: passa sozinha (padrão: um dia inteiro a cada 10 minutos, pelo entardecer e pelo amanhecer) ou fica no dia ou na noite. O botão alterna: noite fixa, dia fixo, automático | `L` ou o botão da hora, na barra | "Dia ou noite" no ⋯ |
| Clima passageiro: o do lugar, chuva, tempestade, neve e sol, um depois do outro | botão Clima, ou clique no céu (fora do chão) | botão Clima (no ⋯), ou toque no céu |
| Som: música e efeitos, só efeitos, mudo | botão Som (cada clique alterna) | botão ♫ |
| Volume da música, dos efeitos e do ambiente | Aa, "Volume": três controles de 0 a 100% | o mesmo |
| Onde encaixa: as 3 melhores casas da peça. A partida começa com 3 ajudas, e cada missão cumprida e cada era nova da vila trazem mais uma; pedir de novo ou girar na mesma peça não gasta outra. Cada casa vem com os pontos, as peças que a jogada devolve e o giro; a câmera desliza o mínimo para as três ficarem à vista, e a que sair da janela depois vira uma seta na borda (clicar leva até ela) | `O` ou botão "Onde encaixa" (a ajuda já usa `H` e `?`); o botão mostra quantas ajudas sobram; some ao colocar | botão no menu ⋯ |
| Minimapa | `M` abre ou fecha; clique leva a câmera | o mesmo; começa fechado (também no computador, com a interface mínima) |
| Almanaque | `I`, ou o botão "Almanaque" da ajuda | menu ⋯ |
| Missões | cartão no canto com a missão mais perto de terminar ("Mata 5/7") e quantas mais há: abre a lista; clicar numa missão leva a câmera até ela. O estandarte no mapa mostra o progresso | o mesmo |
| Interface mínima (ligada por padrão) | Aa, "Interface mínima": esconde o brasão do placar, começa com o minimapa fechado e apaga a faixa de dicas depois da 1ª jogada | o mesmo |
| Câmera que acompanha a ilha (ligada por padrão) | Aa, "Câmera acompanha a ilha": depois de cada jogada a câmera desliza o mínimo para a peça e as casas vazias em volta ficarem à vista, sem mudar o zoom; espera 6 s depois de você mexer na câmera | o mesmo |
| Maquete (desligada por padrão) | Aa, "Maquete": a ilha fica numa moldura de madeira sobre uma bancada, com pincel, potes de tinta e uma joaninha; o foco vira o de uma lente de perto e as cores ficam mais cheias. Só a aparência | o mesmo |
| Avisos | no máximo dois à vista; os outros esperam a vez e nenhum se perde. Peça especial liberada, monumento e recorde ficam num cartão até o clique em "Entendi" | o mesmo |
| Ajuda, nova partida, estatísticas | `H`, `N`, `F` | botões no topo |
| Cor da casa e brasão | menu de temas, seção "Sua casa" | o mesmo |
| Foto sem a interface | `P` (a hora para de passar sozinha enquanto você fotografa; `L` troca dia e noite, e Espaço pausa o mundo e a luz no instante que você quiser do entardecer ou do amanhecer, Enter salva, Esc sai) | botão Câmera |
| Gravar vídeo (até 2 minutos) | `V` começa e para | botão Câmera |

**Clima tocável:** o botão Clima ou um clique no céu, acima do horizonte do tabuleiro, chama o próximo tempo da fila. A chuva, a tempestade e a neve atravessam a ilha no rumo do vento, em cerca de um minuto: a chuva escurece e molha o chão, deixa barro e poças nos caminhos de terra e termina em arco-íris; a tempestade escurece o céu, dobra as copas, pica o mar e traz relâmpagos lentos dentro da nuvem, com trovão distante (sem clarões para quem usa movimento reduzido); a neve assenta e derrete. Quatro paisagens têm um clima próprio, o primeiro da fila: tempestade de areia no Egito e na Capadócia, nevasca no Inverno Nórdico (no lugar da neve e da tempestade) e neblina na Nova Inglaterra. O sol limpa as nuvens e esquenta tudo por 30 segundos. O som sintetizado (chiado de chuva, vento, acorde curto) chega e vai embora com a frente. É só enfeite: não entra no save e funciona em todos os temas.

**Som de ambiente:** vem da paisagem em volta do foco da câmera: vento nos campos abertos (mais forte de longe), água correndo perto dos rios, pássaros nas florestas de dia, grilos e coruja à noite, sinos da vila e apito de trem. Colocar a peça também soa pelo terreno (respingo, folhas, trilho), e sítios, peças especiais e o desfazer têm som próprio; a peça ganha (produção das construções e cercos) soa como peças de madeira empilhando, uma batida por peça. Fica ligado em "só efeitos". O volume de cada parte (música, efeitos, ambiente) fica em Aa, e um limitador no fim segura os picos quando muitos sons tocam juntos.

**Floração, no computador.** No cartão da primeira jogada ou no menu **Nova**, escolha **Floração** para praticar oito jogadas na Holanda Dourada. Passe a peça pelo anel e experimente girar com R. No giro inicial a peça une as duas lavouras vizinhas. Veja quantas peças mudam e compare com os pontos antes de clicar. A prática usa a Terra contínua e não grava partidas, recordes ou preferências. **Voltar ao jogo** devolve a partida guardada. Também é possível abrir a prática com `?floracao=1`. Use `?floracao=0` para ocultar os dois atalhos.

## Instalar e guardar o progresso

- **Instalar:** na versão publicada (https), o Chrome e o Edge mostram "Instalar" na barra de endereço, e no celular o menu oferece "Adicionar à tela inicial". Depois da primeira visita o jogo abre também sem internet (um service worker guarda a página; com rede, ele sempre busca a versão mais nova primeiro). O build gera `manifest.webmanifest`, os ícones e `sw.js` ao lado do `index.html`, então publique a pasta `dist/` inteira. Aberto de um arquivo avulso ou em outra página, o jogo funciona igual, só sem a instalação.
- **Não perder nada:** depois da primeira partida acabada, o jogo pede ao navegador armazenamento persistente (para o progresso não ser apagado quando faltar espaço).
- **Exportar e importar:** no Almanaque (tecla `I`, aba "Cópia"), "Exportar progresso" baixa `retalhos-AAAA-MM-DD.json` com a partida salva, o progresso e as preferências; "Importar progresso" lê esse arquivo em outro aparelho ou navegador, confere tudo campo a campo, pede confirmação e recarrega. Arquivo com qualquer dado inválido é recusado sem gravar nada.

## Foto e vídeo

O botão **Câmera** abre três opções:

- **Foto** (`P`): a interface some, o mundo pode ficar parado ou continuar animado, e a imagem sai em PNG no tamanho da tela, em 4K ou em 8K. A foto sempre sai em qualidade Cinema, mesmo com o jogo na Alta: o jogo liga o Cinema só para tirar, desenha 1,5× acima do tamanho final, reduz e volta ao nível anterior (a troca leva alguns segundos). **Copiar** põe a foto na área de transferência, para colar em outro lugar. No iPhone ela sai do tamanho da tela, na Alta.
- **Gravar vídeo** (`V`): grava até 2 minutos do que você fizer. Ao parar, você escolhe o tamanho (1080p, 1440p ou 4K), a qualidade (Cinema, Ultra ou Alta) e a câmera: como foi gravada, suave ou cinematográfica. O diálogo já vem em 1080p na Alta, o mais rápido; 4K no Cinema leva bem mais tempo. No iPhone o vídeo sai em até 1080p, na Alta.
- **Filme da partida**: a partida inteira refeita peça por peça, com a câmera se afastando conforme o mapa cresce, de dia ou de noite, como você escolher.

Durante a gravação, o jogo anota só a câmera e as jogadas, então não fica mais pesado. O vídeo é desenhado depois, quadro a quadro, a 60 quadros por segundo, e sai em MP4 (H.264, ou VP9 onde não houver H.264). Por isso ele sai liso mesmo numa placa que não roda o Cinema em tempo real; só demora mais para exportar. Precisa de um navegador com WebCodecs, como o Chrome e o Edge; nos outros, o jogo avisa.

## Qualidade gráfica

O botão de qualidade abre a lista: **Auto**, **Ultra**, **Alta**, **Média** e **Baixa**, cada uma com uma linha dizendo para que placa serve.

- **Auto** escolhe o começo pelo nome da placa de vídeo (por exemplo, Alta numa RX 580 ou numa RTX 3060; gráficos integrados Intel e Ryzen começam na Média, e uma placa desconhecida no computador começa na Alta, enquanto as telas de toque começam na Média; o iPhone começa na Alta). O Auto nunca começa no Ultra: ele é escolha sua, para placas bem acima da RTX 3060. A meta do Auto é 60 quadros por segundo: se o quadro ficar lento, primeiro baixa a resolução interna, em degraus até 60%, e só depois desce de nível; com folga, devolve a resolução. Num monitor de 120 Hz ou mais, o Auto desenha a cada 2 ou 3 atualizações (144 Hz → 72 quadros por segundo) para a placa não ficar a 100% à toa. O nome da placa e o nível escolhido aparecem no título do botão.
- **Celular e tablet:** com a tela parada (sem toque e sem peça caindo), o jogo desenha a 30 quadros e, depois de 15 s, a 20, para poupar bateria; o mundo continua animado. No computador nada muda. No toque, o topo fica com o tema, o desfazer e o menu ⋯, e as missões cabem num botão que abre a lista (no computador também). Os botões e os itens dos menus têm alvo de 44 px, e a faixa do pé da tela mostra os gestos no lugar das teclas. Com o celular deitado (ou o zoom do navegador em 200%), as dicas e a guia das primeiras jogadas descem para o pé da tela e deixam a ilha à vista. Torcer dois dedos gira a câmera. No iPhone o jogo começa na qualidade Alta, com a imagem reconstruída até os pixels da tela, e cede nitidez sozinho se o aparelho não acompanhar (`?celular=0` no endereço desliga isso; `?celular=1` liga em outro aparelho). O botão Aa (dentro do ⋯) muda o tamanho do texto, liga cores que se separam para quem não distingue verde de vermelho, e o "menos movimento", que também para a onda dourada, os voos da câmera e o quique da peça. Uma vibração curta ao encaixar só acontece nos navegadores que aceitam.
- **Cinema** não está na lista: é o nível das fotos e dos vídeos, que o jogo liga sozinho só na hora de tirar a foto ou desenhar o vídeo. Desenha 1,5× acima da tela, com mais amostras de luz e de reflexo, sombras mais finas e mais vegetação. O Auto nunca escolhe o Cinema.
- **Ultra** e **Alta** usam o mesmo grão de filme e a mesma aberração de lente do Cinema. O que não desce de nível é o que pesa: no Ultra ficam a oclusão com mais amostras e a luz rebatida reforçada, as três cascatas de sombra e a vegetação extra (a luz indireta SSGI, o reflexo na água e os raios de sol são só do Cinema, nas fotos e nos vídeos); na Alta ficam a oclusão em meia resolução, o bloom, o desfoque e uma sombra só.

## Temas

| Época | Tema | O que é |
|---|---|---|
| Séculos XVI a XVIII | **Holanda Dourada** (padrão) | Países Baixos, século XVII: diques de tijolo e grama, alamedas de álamos, canais com tjalks, casas de empena de sino e de pescoço, moinhos de vento e campos de tulipas em faixas largas de uma cor que atravessam as peças. Com a Paisagem viva, os brotos florescem a cada encaixe de lavoura |
| Antiguidade | **Egito do Nilo** | Novo Império, c. 1300 a.C.: a faixa de terra negra do Nilo cercada de duna dourada, falésias de arenito, canais de irrigação e shaduf, casas caiadas de porta vermelha com terraço de barro e abrigo de esteira, o templo de pilone dominando a vila, íbis e crocodilo na margem, boi de chifres de lira. Fica em verão o tempo todo (Shemu) |
| Séculos V a XV | **Capadócia** | Anatólia bizantina, séculos X e XI: chaminés de fada de tufo com chapéu de basalto escuro, casas cúbicas de tufo rosado com terraço e capela de cúpula, vinhas na terra vermelha e trigo no planalto, álamos na beira do riacho, cabras com o pastor, burros e, na estrada, uma caravana de camelos da Rota da Seda. Maciços de tufo com a fachada de um mosteiro escavada na rocha e, de dia, balões de ar quente à deriva (anacronismo de propósito: são a imagem da Capadócia de hoje). Maravilha: o mosteiro-fortaleza escavado num pico de tufo, como Uçhisar. Segredos: o pombal pintado de ocre e cal, que adubava as vinhas, e o dia de São Basílio de Cesareia (1/1) |
| Séculos XVI a XVIII | **Terraços do Oriente** | O Japão do período Edo em paisagem de rolo: arrozais em terraço de três degraus, serras de névoa em tinta com pinheiros, caminho de posta de lajes de passo, com o cortejo de um daimiô a caminho de Edo, casas de cedro e cal sob telha cinza, torii, o pagode de cinco andares do templo, o santuário, a cidade de castelo, garças e cerejeiras; da China fica a maravilha, a Torre de Porcelana de Nanquim. Easter eggs: cerejeira milenar, a Grande Carpa, gato da sorte e a noite das lanternas (Obon e Lua da Colheita) |
| Séculos XVI a XVIII | **Brasil Dourado** | Brasil interior, Minas e Cerrado: casario caiado de branco com a madeira pintada (azul, verde, ocre, vermelho-óxido), balcão de treliça e telhado colonial, a igreja de torres redondas no adro alto e a Casa de Câmara na praça, café em terraço (com florada) e canavial com engenho, cerrado de árvores tortas e cupinzeiros, ema, lobo-guará, tamanduá e araras, carro de boi e tropa de mulas no caminho de pedra, até a vila crescer e o trem mineiro de bitola estreita chegar às estradas compridas, serras de rocha vermelha com mata no topo, a chapada de capim em volta |
| Séculos XIX a XXI | **Inverno Nórdico** | Escandinávia no inverno, sem data: casas longas de turfa, cabanas vermelhas, drakkars no fiorde, lago congelado com pesca no gelo no lugar da lavoura, trenó de rena na trilha, com a raide dos sámi (renas em fila, cada uma com o seu trenó de carga), alce e raposa-do-ártico, pórtico de dragões, aurora boreal à noite e a stavkirke de Heddal. Ovos: a aurora do solstício (20 a 22/12), o trenó de rena (24 e 25/12), Hugin e Munin sobre o lago e o troll da ponte |
| Séculos XIX a XXI | **Alpes** (antes Chamonix; o endereço `?theme=chamonix` continua) | Suíça, Saboia e norte da Itália entre 1860 e 1910, com neve nos cumes, abetos no vale verde, chalés de base caiada e telhado largo com pedras, gerânios nos balcões, campos de feno, torrente de degelo, trem a vapor e a désalpe, a descida das vacas enfeitadas de flores e sinos. Paisagem de verão e regras padrão |
| Séculos XIX a XXI | **Provença** | Sul da França, de 1880 a 1935: lavanda em faixas roxas que atravessam as peças (com a Paisagem viva, as fileiras crescem a cada encaixe de lavoura), garrigue seca, olivais, ciprestes e pinheiros-mansos, aldeias de pedra ocre com telha-canal, moinhos de torre, bories de pedra seca, o Trem das Pinhas quando a vila cresce e serras de calcário claro. Cigarras de dia, e a transumância, a subida das ovelhas para a montanha com os bodes de chocalho e o burro dos cordeiros. Segredos: a abadia cisterciense no meio da lavanda e a Noite de São João (23 e 24/6) |
| Séculos XIX a XXI | **Nova Inglaterra** | Vermont e New Hampshire de 1820 a 1860, sempre no outono: mata de bordos vermelhos, laranja e dourados com pinheiros escuros, casas de tábuas brancas com persianas verdes, celeiros vermelhos, a torre branca da meeting house, a locomotiva de chaminé em balão quando a vila cresce, ponte coberta sobre o riacho e a lavoura na colheita (medas de milho e abóboras). No prado, um bando de perus vai a pé para o mercado de Boston, atrás do peru velho de sino. Maravilha: o Celeiro Redondo dos Shakers. Segredos: a cabana de açúcar de bordo, que conta a técnica dos Abenaki, e a feira do condado (1 a 7/10) |

Na consolidação de 14 para 5 temas, o Jardim Sakura, o Jade Song e o Edo Tranquilo viraram o Terraços do Oriente, o Cerrado Dourado e a Minas Colonial viraram o Brasil Dourado e a Terra dos Vikings foi para o Inverno Nórdico. Vale Pastel, Colônia Marciana, Toscana, Velho Oeste e Andes saíram. Links com `?theme=` antigo, o tema escolhido e os recordes dos temas fundidos passam para o tema novo. A partida salva de um tema que saiu é descartada. O que veio de cada tema está em [docs/TEMAS.md](docs/TEMAS.md).

Em dezembro de 2026 a Guanabara (parecida demais com o Brasil Dourado) saiu para abrir lugar a temas novos: os links, o tema escolhido e os recordes dela passam para o Brasil Dourado. Os três temas novos são a Provença, a Nova Inglaterra no outono e a Capadócia bizantina.

## Parâmetros de URL

| Parâmetro | Efeito |
|---|---|
| `?theme=egito` | tema inicial: `holanda` (padrão), `egito`, `oriental`, `brasil`, `inverno`, `chamonix`, `provenca`, `novainglaterra` ou `capadocia` (ids antigos como `sakura`, `viking` e `guanabara` continuam funcionando) |
| `?seed=123` | partida reproduzível: a mesma semente dá a mesma sequência de peças. "Copiar o link" (no placar final, no diálogo "Nova partida" e no menu ⋯) monta o endereço com `?mode=`, `?theme=` e `?seed=` da partida aberta |
| `?time=night` | `dawn`, `aurora`, `day`, `golden`, `dusk` ou `night` |
| `?quality=high` | `auto`, `ultra`, `high`, `medium` ou `low` (`cinema` vira `ultra`; só vale junto de `?debug`, `?perf`, `?stress`, `?auto` ou `?demo`, para medir) |
| `?webgl` | força o WebGL2 em vez do WebGPU |
| `?mode=zen` | modo inicial: `classico`, `zen`, `diario`, `exploradores`, `entrepostos`, `rotas`, `rapida`, `relevo` ou `terra`; o `#mode=terra` (hash) vale igual e chega à prévia publicada |
| `?mode=entrepostos&layout=confluencia&freight=madeira` | `layout` escolhe a carta (`confluencia`, `forquilha` ou `enseada`), `freight` escolhe o frete (`direto` ou `madeira`). Os parâmetros também funcionam no hash |
| `?encostas=0` (ou `#encostas=0`) | desliga as Encostas e volta ao desenho de antes, com o chão plano por peça (serve para comparar capturas) |
| `?viva=1` / `?viva=0` (ou `#viva=1`) | força a Paisagem viva ligada ou desligada. Sem o parâmetro vale a opção em Aa ("Paisagem viva"); sem opção gravada, vem ligada no Zen e na Terra contínua (e em todos os modos na prévia publicada) e desligada nos outros |
| `?segue=0` / `?segue=1` | força desligada ou ligada a câmera que acompanha a ilha. Sem o parâmetro vale a opção em Aa ("Câmera acompanha a ilha"), ligada por padrão |
| `?luz=base` (ou `#luz=base`) | volta à luz de antes da D58, para comparar. A luz padrão é a de diorama: de dia o sol fica atrás e de lado da câmera e pesa mais que o céu; na hora dourada é quente e baixo, com o céu frio; à noite as janelas e os lampiões brilham mais e os telhados pegam luar |
| `?luzes=base` (ou `#luzes=base`) | tira as luzes de cada lugar (a luz de rua de cada paisagem, a fogueira da praça, o facho do farol, o vigia da noite e as luzes dos templos), para comparar |
| `?valor` / `?calcada` (ou no hash) | `valor` mostra a imagem em cinza (conferência de claro e escuro); `calcada` liga o calçamento de pedra no chão das vilas (protótipo) |
| `?miniatura` (ou `#miniatura`) | mundo em miniatura: a ilha sobre uma base de maquete com moldura de madeira, numa bancada com pincel, potes de tinta e uma joaninha; foco de lente macro e cor de maquete. Sem o parâmetro vale a opção em Aa ("Maquete"), que vem desligada. `?miniatura=base.foco.tinta.lente.inclinado` escolhe as partes (a lente de 30° e o foco inclinado só entram pedidos) e `?miniatura=0` força desligada |
| `?ui=base` (ou `#ui=base`) | a interface de antes da costurada. O padrão desde 21/12/2026 é a interface costurada (painéis de tecido com pesponto, barra de ícones, etiqueta da próxima peça e o fim de partida como cartaz, com o mapa à vista) |
| `?debug` | mostra FPS, draw calls, triângulos e instâncias |
| `?bench` (ou `#bench` no fim do endereço, para a prévia publicada, que não recebe parâmetros) | mede o desempenho do seu aparelho: o Clássico na Alta e o Relevo em Baixa, Média, Alta e Ultra (cerca de 3 minutos), e mostra uma tabela que dá para copiar: resolução interna, FPS mediano e médio, 1% low (inverso da média dos 1% de quadros mais lentos), p95, pior quadro, tempo de CPU e, onde o navegador oferece, o de GPU por quadro, o custo de trocar o fantasma de casa e de pôr uma peça, e a folga contra os 16,7 ms de 60 qps. `?bench=classico` e `?bench=relevo` medem os quatro níveis de um modo só, e `?bench=grande` mede um mapa de 1.000 peças na Alta e no Ultra (leva mais tempo para montar); `?bench=chaves` repete a mesma cena desligando uma mudança visual por vez (uns 14 minutos, a página recarrega sozinha; só com `?`); a tabela traz também o pior quadro ao aproximar e afastar a câmera e a GPU de perto; `&benchtiles=60` escolhe o número de peças (45, 60, 300 ou 1000); `&benchlevel=high` limita a uma qualidade (`low`, `medium`, `high` ou `ultra`). Sem `&theme=` a medida usa o último tema jogado naquele navegador; `window.__bench.rows` guarda também as amostras de intervalos e de GPU por passe |
| `?gpu` | liga o medidor de GPU (consulta de tempo do WebGPU ou do WebGL2) sem rodar o `?bench`; `window.__gpu()` devolve o tempo por quadro e por passe |
| `?auto=40` | a IA coloca 40 peças de uma vez (tabuleiro de exemplo) |
| `?demo` | a IA joga sozinha, com animação |
| `?stress=1000` | teste de carga com 1.000 peças |
| `?gallery` | mostra todos os kits do tema lado a lado (depuração visual); `?gallery=casas` mostra só as casas |
| `?specials=all` | põe as peças especiais na partida sem liberá-las (`station`, `watermill`, `lighthouse`, separadas por ponto) |
| `?zoom=12` `?yaw=0.5` | distância e giro iniciais da câmera |
| [Ensaios de paisagem](docs/propostas/retalhos-fluxo/RELATORIO.md) | Experimentos de computador. Use `?mesa=clara` para ajustar a leitura e o enquadramento inicial da Maquete (`&enquadra=0` mantém a câmera). `?jardins=vivos` ativa as variantes de vilas, plantas e tulipas. `?blocos=faixas` recorta também por faixa. `?preparo=zoom` reserva o outro nível de detalhe. `?lotes=talhoes` regionaliza tulipas permanentes e `?lotes=verdes` estende a divisão aos cultivos e à vegetação baixa. Combine as opções com `&`. No toque e sem chaves os ensaios ficam desligados. Já são padrão no computador, desde 21/12/2026, a água com vértices compartilhados (`?agua=base` volta) e o recorte justo de cada bloco (`?blocos=base` volta). |
| `?magra=rasa` ou `?magra=base` | Em Relevo e Terra contínua, compara a peça rasa (padrão com mouse) com a anterior. Em terra seca, o litoral pode ter um corte curto, dois patamares ou uma descida suave. A mata pode subir de um lado da peça. O encaixe e a pontuação são iguais. |
| `?magra=regional` | Experimento nos modos Relevo e Terra contínua (`?mode=relevo&magra=regional` ou `?mode=terra&magra=regional`). Algumas encostas mostram a rocha do lugar. Chamonix e Provença ganham vilas em dois níveis nas peças secas sem plantação. Os campos seguem contínuos. [Comparações e cenas para jogar](docs/propostas/relevo-regional/RELATORIO.md). |
| `?pitch=25` | inclinação inicial em graus acima do chão, de 18 a 75 (fora disso, ignorado) |

## Estrutura

```
src/core/      regras puras (não importa three.js): hex, peças, tabuleiro, missões, interações, IA
src/themes/    temas como dados: types.ts (esquema), themes.ts (base), eras.ts (históricos)
src/render/    lib.ts (kits e shaders), tileBuilder.ts (peça procedural), world.ts (cena, luz,
               blocos estáticos, fantasma), life.ts (barcos, veículos, animais, moinhos, pássaros)
src/video/     gravação, filme da partida e exportação em MP4 (WebCodecs)
src/ui/        HUD em HTML/CSS; storage.ts: armazenamento persistente e exportar/importar (isolado)
src/main.ts    entrada, fluxo da partida, salvamento, modos de teste
scripts/       capturas de tela e teste de carga com Playwright
tests/         simulação de partidas com oráculos independentes
```

## Criar um tema

Um tema é um objeto de dados (`Theme`, em `src/themes/types.ts`, com comentários em cada campo). Copie um tema de `eras.ts` e troque:

- **nomes e cores** dos 6 terrenos, do chão, da água, do fundo e da luz;
- **floresta:** formas de árvore (`conifer`, `oak`, `cypress`, `olive`, `palm`, `bamboo`, `araucaria`, `cactus`, `birch`, `blossom`, `round`, `willow`, `umbrella`, `waxpalm`, `crystal`) com peso e cores;
- **vila:** tipos de casa (corpo `cottage`/`long`/`cube`/`tall`/`round` + telhado `gable`/`hip`/`flat`/`dome`/`pagoda`/`thatch`/`turf`/`stepgable`/`cone`, com enxaimel e chaminé opcionais) e um marco (`church`, `baroque`, `tower`, `pagoda`, `pyramid`, `obelisk`, `windmill`, `temple`, `stave`, `hall`, `pylon`, `kancha`, `watertower`, `dome`);
- **construções opcionais:** a da interação vila + plantação (`windmill`, `granary`, `windpump`, `stilt`), um portal sobre a estrada na entrada da vila (`torii`, `paifang`, `inca`) e uma ponte sobre o rio (`stone`, `wood`, `rope`);
- **plantações:** `wheat`, `barley`, `spelt`, `corn`, `rice`, `tulip`, `lavender`, `sunflower`, `vineyard`, `sugarcane`, `papyrus`, `tea`, `coffee`, `cotton`, `quinoa`, `potato`, `flax`, `mulberry`, `hydro`;
- **aldeões** (`folk`: pele, chapéu `straw`/`cap`/`scarf`/`hood`/`helmet`/`none` e cor do chapéu) e **música** (`music`: a escala em semitons e o timbre `flute`/`reed`/`pluck`/`bell`/`glass`; a fanfarra de nova era usa a mesma escala, e a música ganha bordão, cordas e sinos a cada era);
- **animais, barco, estilo de estrada e veículo**, nomes das interações e, se quiser, regras próprias (`rules`).

O tema aparece sozinho no menu, agrupado pela época. Para conferir as formas, abra `?gallery&theme=<id>`.

## Medições

```bash
npm run build
(cd dist && python3 -m http.server 4173) &
node scripts/screenshots.mjs   # docs/screens/*.png (SHOTS=egito,noite para escolher)
node scripts/stress.mjs        # tabela de desempenho (RUNS=300:high para um caso)
npm run smoke                  # abre o build em WebGPU e WebGL2 e falha com erro no console (roda na CI)
```

Os scripts usam o Chromium com renderização por software. Para medir FPS de verdade, abra `?stress=1000&debug` num navegador com GPU. Para escolher o navegador, defina `CHROMIUM_PATH`; sem ele, os scripts usam o Chromium do Playwright (`npx playwright-core install chromium`).

## Licença

© 2026 rbizarello-lang. Todos os direitos reservados.

O código, os textos e a arte gerada em código deste repositório não têm licença aberta: o repositório é público para o jogo ser publicado no GitHub Pages, não para reuso. Ler o código no GitHub e jogar a versão publicada pode; copiar, modificar ou redistribuir pede autorização. As bibliotecas de terceiros embutidas no build mantêm as licenças delas (o three.js é MIT, e o aviso vai no fim do `dist/index.html`).
