# Temas históricos: pesquisa de referência

> **Consolidação (rodada 3, etapa T0, 22/10/2026): os 14 temas viraram 5.** O que está abaixo é a pesquisa histórica dos 8 temas de época de antes, mantida como referência dos kits e das fontes; os temas ficam hoje um por arquivo em `src/themes/<id>.ts` (o índice é `src/themes/themes.ts`, o padrão é a Holanda). Saíram sem herdeiro Vale Pastel, Colônia Marciana, Toscana Renascentista, Velho Oeste e Andes Incas; as seções 3, 4, 7 e 8 e os kits que só eles usavam (`crystal`, `cactus`, `hydro`, `rover`, `maglev`, `windpump`, `inca`, `rope`, `kancha`, `temple`, `dome`, `castle`, `elevator` etc.) continuam no motor, sem uso, para serem reaproveitados.
>
> | Tema | Origem | O que veio de cada uma |
> |---|---|---|
> | `holanda` Holanda Dourada (padrão) | Holanda, sem mudança | tudo, é o modelo histórico |
> | `egito` Egito do Nilo | Egito, sem mudança | tudo |
> | `oriental` Terraços do Oriente | Jardim Sakura + Jade Song + Edo Tranquilo | do Sakura, a cerejeira, as pétalas, a primavera travada (`season: 0`), o emblema; do Song, o arroz, o salgueiro, o junco (`junk`), a casa de pátio e a casa de chá, o búfalo; do Edo, a machiya, o torii, a estrada de posta, o pinheiro (`umbrella`), os nomes das eras, o encaixe perfeito de 25. Saíram o trem-bala, a ferrovia, a barcaça, as jazidas, o trigo e a amoreira |
> | `brasil` Brasil Dourado | Cerrado Dourado + Minas Colonial | do Cerrado, os ipês, o buriti, o café, a cana, a luz de fim de tarde, o pólen, a pluck mixolídia; do Colonial, o casario caiado, o barroco, a mula da Estrada Real (`caravan`), a ponte de pedra, o ouro (`ore`), as eras Pouso → Cidade. Saíram a ferrovia e o trem, a araucária, o mar e o fundo azul-acinzentado |
> | `inverno` Inverno Nórdico | Inverno Nórdico + Terra dos Vikings | do Viking, a casa longa de turfa, o estabur, o drakkar, a cevada e o linho, o capuz, a moldura de madeira com o corvo, os nomes das cartas, o ferro dos pântanos; saíram o verde de verão, o carvalho, a data do século X e o trem a vapor (a trilha é de terra batida) |
>
> **Regras dos temas fundidos.** Oriental: `matchBonus` de arrozal 3 (Song) + encaixe perfeito 25 (Edo) + primavera travada (Sakura); a regra de missões raras do Edo e o bônus de ferrovia do Sakura saíram. Brasil: encaixe perfeito 25 (Cerrado) + pouso de tropa 5 (Colonial). Inverno: as regras do Inverno ficaram como eram (55 peças, missões raras, lenhadores +3, inverno travado), então uma partida salva do Inverno continua valendo; o `synergyBonus` de carpintaria naval (5) do Viking saiu.
>
> **Regras v15 (01/12/2026).** Os bônus por interação saíram de todos os temas, porque baixavam o placar (`docs/propostas/regras/PLANO.md`). Hoje: Holanda, borda de tulipas +3; Egito, 48 peças, rio +5 e verão; Oriente, arrozal +3, perfeito 22 e primavera; Brasil, perfeito 23; Inverno, taiga +3 e inverno. Guanabara e Chamonix usam as regras padrão. Como as regras mudaram, o `SAVE_VERSION` subiu para 15.
>
> **Migração.** `?theme=` e o tema escolhido guardados com um id antigo levam ao tema novo (`sakura`, `song`, `edo` → `oriental`; `cerrado`, `colonial` → `brasil`; `viking` → `inverno`; desde 03/12/2026, `guanabara` → `brasil`; os demais → `holanda`). O recorde `best.<modo>.<tema>` dos temas fundidos passa para o tema novo, ficando o maior, uma vez, na leitura (`src/themes/legacy.ts`). A partida salva de um tema que saiu ou foi fundido é descartada com o aviso de versão anterior (sem mudar `SAVE_VERSION`: a regra do tema muda, mas as dos temas que ficaram não). O registro de `retalhos.progress` dos temas removidos fica guardado, sem uso.
>
> **Anacronismos declarados.** O Brasil Dourado junta o Cerrado de hoje e as Minas do século XVIII sem ano exato: o café em larga escala e a maria-fumaça mineira são do século XIX; o tema trata tudo como "Brasil interior". O Terraços do Oriente é uma paisagem de rolo pintado (da China Song ao Japão Edo), com torii e casa de pátio na mesma vila. O Inverno Nórdico é atemporal (casa longa de turfa, stuga vermelha e drakkar convivem). O que ainda falta de cada fusão (terraços de arroz, rena, trenó, lago congelado, aurora, cachoeira, cupinzeiro, fauna do cerrado, telhado colonial, portais em lista) está nos relatórios da rodada 3 e entra nas etapas seguintes.

## Guanabara (fora do catálogo desde 03/12/2026)

Saiu por decisão do Roger, para abrir lugar à Provença, à Nova Inglaterra no outono e à Capadócia bizantina (estudo "Novos temas para o Retalhos", 03/12/2026). A medida foi a distância de cor (ΔE em CIELAB, metade chão, 20% telhado, 15% água, 15% parede) até o tema mais parecido: a Guanabara ficava a 9,8 do Brasil Dourado, quando os outros pares passam de 16 (o Chamonix ficava a 10,0 do Terraços do Oriente, mas fica e vira "Alpes", redesenhado pela thread de arquitetura para se afastar dele).

- `guanabara` → `brasil` em `MERGED_THEMES`: `?theme=`, o tema escolhido e os recordes passam para o Brasil Dourado; a partida salva dela é descartada com o aviso.
- O arquivo `src/themes/guanabara.ts` fica, fora de `THEMES`, porque `tests/eggs.ts` (o mangue na margem) o lê. O mangue e o caranguejo-uçá seguem no motor (`kits/segredos.ts`), para um tema novo usar.
- O que ela tinha: fundo de mar, morros de granito, restinga, casario de telha e laje, veleiros e garças, o Paço da Baía e o segredo *Mangue do uçá*.

## Chamonix

- **Chamonix (`chamonix`).** Vale verde com floresta de abetos, neve nos cumes e prados de feno. Chalés escuros e hospedarias claras distinguem o casario. A ferrovia leva a locomotiva a vapor pelo vale e a Ponte do Montenvers é a maravilha.

## Provença (`provenca`), desde 03/12/2026

Primeiro dos três temas novos do estudo "Novos temas para o Retalhos". Sul da França entre 1880 e 1935, quando a lavanda deixou de ser colhida no mato e passou a ser plantada em fileiras para as destilarias de Grasse. A paleta foi escolhida para não encostar em nenhum tema do catálogo: roxo da lavanda, ocre de Roussillon, verde-prata do olival e o branco-creme do calcário.

- **Lavanda em faixas.** O campo de faixas da Holanda (`tulipFields`) ficou genérico: `bandCrop(theme)` (`tulipFields.ts`) acha a cultura do campo (tulipa ou lavanda), e a Provença usa o mesmo mecanismo com fileiras roxas que atravessam as emendas. As plantas são moitas arredondadas com as espigas por cima (`lavenderRowGeometry`, `kits/provenca.ts`); com a Paisagem viva elas crescem e escurecem a cada encaixe de lavoura. A folha de longe vem de `U.tulipLeaf` (verde-cinza na lavanda, verde no tulipa).
- **Aldeia de pedra ocre.** Três tipos de casa com o telhado novo `canal` (telha-canal romana, com as calhas em relevo e o beiral de génoise), paredes do creme ao ocre de Roussillon e janelas de venezianas pintadas. O chão da vila é claro (`#efe6d2`) para as paredes lerem contra ele (`tests/legibility.ts`).
- **Garrigue, olival e ciprestes.** O prado é a garrigue seca, a mata mistura oliveira, cipreste e pinheiro-manso, e as serras são calcário claro (os Alpilles), com ciprestes e oliveiras na encosta. O entorno é a `chapada` (capim seco com terra ocre).
- **Moinho de torre** (`mill: 'tower'`): torre de pedra com boné cônico que gira com as pás e o rabo de orientação atrás, como os de Fontvieille.
- **Bories** (`groundKits`, kit `borie`): cabanas de pedra seca em falsa abóbada, de uma a duas na garrigue.
- **Detalhes vivos:** vasos de barro, varal, ânforas, barris, bebedouro de pedra na praça, feixes e cestos de lavanda na lavoura, cabras e cavalos da Camargue, cigarras de dia e o sino da aldeia ao longe.
- **Segredos.** *Abadia da lavanda* (causado: um campo de lavanda de 6 peças ou mais que encoste no olival ergue a abadia cisterciense de pedra no meio da lavoura, com as fileiras na frente e o canto dos monges; kit esculpido `abadia`, inspirado em Sénanque) e *Noite de São João* (23 e 24 de junho: procissão, céu quente e sinos).
- **Anacronismos assumidos:** a maravilha é o Palácio dos Papas de Avignon (século XIV), seis séculos antes da lavanda em fileiras; o celeiro usa o kit genérico `schuur`; a lavanda na frente da abadia é do século XX, como o próprio Almanaque conta.

## Nova Inglaterra (`novainglaterra`), desde 03/12/2026

Segundo dos três temas novos. Vermont e New Hampshire entre 1820 e 1860: a era de ouro dos muros de pedra (1775 a 1825), a treliça de madeira patenteada por Ithiel Town em 1820 e as pontes cobertas, antes da guerra e das fábricas. O ano fica travado no outono (`season: 2`), e com isso cada estação tem o seu tema: Oriente na primavera, Egito no verão, Nova Inglaterra no outono e Inverno no inverno.

- **Mata em fogo.** Bordos em vermelho, laranja e ouro (`round`, `oak`, `birch`) com o pinheiro escuro de contraste; folhas caindo no ar (`weather: 'leaves'`).
- **Vila de tábuas.** Casa Cape de tábuas brancas com molduras e persianas verdes (`trimStyle: 'caiado'`), celeiro comprido de tábuas verticais vermelhas (`'tabuado'`; o vermelho vinha da tinta caseira de óxido de ferro, leite e cal) e o sobrado Federal de quatro águas. As casas não mudam de material com a era (`eraHouses: false`): a vila cresce em número. O chão da vila foi escurecido para as paredes brancas lerem (`tests/legibility.ts`). O marco é a igreja de torre fina e o remate do Centro é a agulha.
- **Ponte coberta** (`bridge: 'covered'`, `kits/novainglaterra.ts`): caixa comprida de tábuas vermelhas com telhado, portais claros e boca escura, sobre cabeceiras de pedra.
- **Lavoura na colheita.** Duas culturas novas: `shock` (medas de milho amarradas de pé no restolho, com abóboras ao pé) e `pumpkin` (abóbora gomada na rama seca), mais a aveia madura (`wheat`).
- **Maravilha:** o Celeiro Redondo dos Shakers (Hancock, 1826), núcleo novo `roundbarn`: tambor de pedra, telhado cônico, lanternim de doze lados e a rampa até a porta de cima.
- **Detalhes vivos:** lenha, feno, varal e bebedouro nos quintais, gado com pastor, lenhador, pescador, veado e alce ao entardecer, barco a remo no lago, carro de bois na estrada.
- **Segredos.** *Cabana de açúcar* (causado: mata de 7 peças ou mais que encoste na vila; a cabana de tábuas com o vapor saindo do lanternim, a fornalha, a lenha e os baldes nos troncos, com dois veados em volta) e *Feira do condado* (1 a 7 de outubro). O Almanaque dá o crédito da técnica do açúcar de bordo aos Abenaki e diz que a colheita da seiva é em março.
- **Anacronismos e cuidados:** nem todo celeiro era vermelho (muitos ficavam sem pintura); o vapor da cabana é de março, não do outono, e o texto do segredo assume isso.

## Capadócia (`capadocia`), desde 03/12/2026

Terceiro dos três temas novos. A Anatólia central nos séculos X e XI, quando os vales de Göreme, Ihlara e Soğanlı se encheram de igrejas e mosteiros escavados no tufo vulcânico. É o primeiro tema do período medieval do catálogo.

- **Chaminés de fada** (`relief: { style: 'chamine' }`, `kits/capadocia.ts`): no pool `peak`, como a falésia do Egito, um grupo de cinco cones de tufo sobre um talude comum, cada um afinando até o pescoço e coberto por um chapéu de basalto escuro mais largo que ele. Sulcos verticais de erosão, tufo mais escuro no pé e, nas duas maiores, porta e janelas escavadas (uma acende à noite). A versão de longe tem a mesma silhueta, sem os vãos. A cor do tufo vem de `relief.rock`; o material da rocha esfria as faces íngremes, por isso a cor do tema é mais quente do que o tufo real.
- **Vila de tufo.** Casas cúbicas e de terraço de blocos de tufo rosado, com moldura de pedra mais escura (`trimStyle: 'faixa'`), e a capela de cúpula baixa como variante. O chão da vila é a poeira de tufo, mais clara e mais fria que as paredes (`tests/legibility.ts`). Sem mudança de material com a era; o remate do Centro é a cúpula.
- **Lavoura e vale.** Vinhas na terra vermelha (o vinho da Capadócia já era famoso em Bizâncio) e trigo no planalto; álamos, nogueiras e salgueiros no fundo do vale; cabras com o pastor, burros e camelos de caravana ao entardecer. Poeira no ar e cigarras.
- **Maravilha:** o mosteiro-fortaleza num pico de tufo (núcleo novo `uchisar`): o pico largo furado de fileiras de celas (as da frente acendem à noite), o ombro baixo com chapéu escuro, a igreja escavada na base com três arcos e a faixa de afresco azul, a escada cortada na rocha e a cruz no alto.
- **Segredos.** *O pombal pintado* (causado: um vinhedo de 6 peças ou mais que chegue a uma peça com duas bordas de planalto; o pombal escavado com a fachada de ocre e cal, os buracos de pouso, a escada de mão e os pombos pousados e no ar, e um bando levanta voo) e *Dia de São Basílio* (1º de janeiro: Basílio de Cesareia, bispo da capital da Capadócia e autor das regras monásticas do Oriente). Nas partidas do guloso de 70 peças, o pombal aparece em metade das sementes.
- **Anacronismos e cuidados:** sem balões (são do fim do século XX), sem caricatura de monge e sem números fixos sobre as cidades subterrâneas. Muitos pombais de pé são dos séculos XVIII e XIX; o texto do segredo diz isso.

## Terraços do Oriente (`oriental`): etapa T3 da rodada 3

O que o tema tem hoje, depois do aprofundamento (as seções de `song`, `edo` e `sakura` mais abaixo são a pesquisa histórica de origem):

- **Peça-assinatura: o arrozal em terraço.** `terraces: { levels: 3, rise: 2.4 }`: cada parcela de arroz ou chá sobe em três patamares com mureta de pedra e beiral, e as mudas sobem junto (geometria do chão, sem draw call novo). Há arroz alagado, arroz dourado e chá.
- **Portais em lista.** `gates`: torii (cinabre e nanquim) e paifang (vermelho e telha jade); cada portal sorteia o estilo pela semente da peça.
- **Caminho de posta.** `road: 'stepstone'`: terra batida com lajes de passo e tufos nas beiras, mais lanternas de papel. O antigo `dirt` desenhava dois sulcos paralelos e parecia trilho de trem.
- **Serras de névoa em tinta.** `relief: { amp: 1.1, style: 'serra', rock: '#7d8c99', mist: '#dfe8ea', tall: 1.3, slopeTrees: ['conifer', 'niwaki'] }`: rocha cinza-azulada sem neve, pé perdido na bruma, cume escuro e pinheiros nas encostas.
- **Pinheiro de jardim.** `niwaki` (tronco torcido e três nuvens de agulhas) no lugar do `umbrella`, mais o `conifer`; ambos são perenes.
- **Primavera sem copas cinza.** As copas perenes (conífera, abeto, cipreste, pinheiro-manso, araucária e `niwaki`) usam o material `evergreen`, que não recebe o tom de primavera nem o de outono. A cerejeira, o bambu e o salgueiro continuam com o tom da estação. A correção vale para todos os temas.
- **Fauna.** Garça-branca na margem (dia), sika no bosque (fim da tarde) e búfalo no arrozal (dia).
- **Sons.** Sapos, cigarras, aves, sinos de templo e água.
- **Easter eggs.** `cerejeira-milenar` (um grupo de 8 peças de bosque faz nascer uma cerejeira milenar com torii miúdo), `grande-carpa` (peça com 4 ou mais bordas de prado e 18% de sorte ganha um lago de jade com carpa dourada), `gato-da-sorte` (uma via de posta de 4 peças num grupo só ganha um santuário com maneki-neko, e dois cervos passam a viver em volta dele; era a 50ª peça até a J5.2) e `noite-de-lanternas` (de 13 a 16 de agosto, Obon, e de 15 a 17 de setembro, Lua da Colheita, das 19h às 23h: procissão de lanternas e céu dourado).

**Fica para depois** (da lista da seção 8 do relatório `scratchpad/temas/oriental.md`): roda-d'água como `MillStyle` (a peça especial `watermill` já existe), telhado `irimoya`, marco `pagoda8` de tijolo, `sampan`, chapéu cônico (`HatStyle: 'conical'`), lótus, carpas em cardume por dado, o torii submerso, o sino de templo ao subir de era e o ambiente de shishi-odoshi.

---

Pesquisa de apoio aos 8 temas de época que existiam em `src/themes/eras.ts` (hoje dissolvido, ver acima) · 30/09/2026 · PT-BR

**Nota de método.** O WebFetch está bloqueado pelo proxy de saída; toda a evidência vem de resumos do WebSearch (nenhuma página foi lida na íntegra). Onde a busca não confirmou um detalhe, ele vem de conhecimento geral e está marcado **[C]**. Anacronismos e aproximações de kit estão sempre explicitados. Em todos os temas o renderizador só conhece os kits de `src/themes/types.ts`; onde o kit ideal não existe, usei o mais próximo e listei o que faltaria.

**Validação feita nos dados** (script local, fora do repositório): `tsc --noEmit | grep eras.ts` sai vazio; contraste `ui.ink` × `ui.panel` entre 12,7:1 e 14,7:1 (meta era ≥ 7:1); `ui.accent` × `ui.panel` ≥ 4,9:1 e `ui.accent` × branco ≥ 5,3:1; os 6 `ground` de cada tema têm ΔE (CIELAB) mínimo entre si de 12,1 a 18,4; a água fica a ΔE ≥ 21 de qualquer chão; `bg`, `voidFill` e `voidLine` sobem de luminosidade nessa ordem.

## Visão geral

| id | Tema | Época | Assinatura de cor (miniatura) | Regras |
|---|---|---|---|---|
| `egito` | Egito do Nilo | Novo Império, c. 1300 a.C. (antiguidade) | areia dourada + Nilo turquesa | 38 peças, missões 0,28 |
| `song` | Jade Song | China Song, séc. XII (medieval) | jade + tinta nanquim, selo vermelho | padrão |
| `viking` | Terra dos Vikings | Escandinávia, séc. X (medieval) | verde-pinho frio, azul-ardósia | padrão |
| `toscana` | Toscana Renascentista | séc. XV (medieval) | ocre, verde-oliva, terracota, vinho | padrão |
| `edo` | Edo Tranquilo | Japão, séc. XVIII (moderna) | madeira escura, papel claro, índigo | encaixe perfeito 25, missões 0,2 |
| `colonial` | Minas Colonial | Minas Gerais, séc. XVIII (moderna) | branco-cal, azul, ocre, terra vermelha | padrão |
| `oeste` | Velho Oeste | EUA, c. 1880 (contemporânea) | deserto avermelhado, sol baixo | missões 0,3 |
| `andes` | Andes Incas | séc. XV (medieval) | verde de altitude, pedra cinza, céu lilás | padrão |

Os três temas com `rules` variam pouco, de forma coerente com a narrativa: o Egito começa com 2 peças a menos e o faraó pede mais obras; o Edo premia o encaixe perfeito (jardim zen) e tem missões mais raras; o Oeste tem mais missões (encomendas da ferrovia).

---

## 0. Holanda Dourada (`holanda`): aprofundamento T1 (rodada 3)

Países Baixos, 1600 a 1670: terra ganha da água, plana e medida a régua. A pessoa deve sentir ordem, riqueza tranquila e a cor das flores contra um céu pálido. O tema é dado em `src/themes/holanda.ts`; a geometria nova está em `src/render/kits/holanda.ts` (chamada por um `case` em `lib.ts`).

- **Terrenos.** Prado = *Pôlder* (relevo `dique`: aterros baixos e compridos, sem serras; ovelhas de dia); Floresta = *Alameda* (`forestRows`: 2 ou 3 fileiras retas de uma espécie só, álamo na maioria, com salgueiro, carvalho e bétula); Plantação = *Tulipas* (tulipa, jacinto `bulb`, trigo e cevada, em fileiras de cor); Vila = *Aldeia*; Rio = *Canal* (água verde-turva `#5f8f93`, junco, patos de dia); Estrada = *Dique* (`road: 'dike'`: aterro gramado em dois degraus com caminho de tijolo no topo, estacas na base e um montículo nas junções; os veículos andam em cima).
- **Casas.** Empena escalonada (a principal), de **pescoço** (`neck`, tijolo, com viga de içamento) e de **sino** (`bell`, arenito claro) como `RoofStyle` novos; casas baixas de duas águas, o celeiro preto-alcatroado (anexo) e o sobrado de empena alta. Tijolo, creme e arenito; nada de parede branca pura. Eras: Aldeia de pôlder, Vila mercante, Cidade das guildas, Século de Ouro (o Paço Municipal).
- **Marcos.** Moinho de vento novo (torre octogonal afunilada, galeria, boné redondo e rabo; as pás giram no mesmo cubo de antes), portão de cidade de tijolo (`gate: 'brick'`, stadspoort com torrezinha e relógio, nas vias que tocam a vila) e **ponte levadiça de contrapeso** (`bridge: 'draw'`, fechada; a animação de abrir fica para depois).
- **Bichos e barcos.** Vaca frísia (assinatura), ovelhas, cavalo de tração nas lavouras, patos nos canais (`duck`); barco de carga `tjalk` (fundo chato, quilhas laterais em pá, vela de gávea marrom).
- **Luz.** Vermeer: sombras frias (`#5a6a7a`), realces âmbar, bruma de canal; sem pólen no ar (a chuva é o clima tocável, `window.__weather('rain')`). Ambiente: vento, sinos ao longe, aves e água.
- **Easter eggs** (`Theme.eggs`): Tulipomania 1637 (grupo de 7 peças de tulipa: tulipa de ouro), o menino do dedo no dique (peça com 2+ bordas de dique e água, 1 em 5), o queijo gigante (pôlder perfeito, 6 bordas de prado), a Ronda Noturna (22h às 2h, a partir da 30ª peça: fila de aldeões com lanterna) e o Dia do Rei (27 de abril: céu laranja e sinos); a milésima peça solta o bando dourado.
- **Ficou para depois.** Ponte que abre quando passa um barco (precisa do `Life`); casas geminadas em fita e cais de pedra na aldeia; valas retas pintadas no prado; moinho serrador (paltrok) e de drenagem com parafuso como kits próprios; carrilhão na era III; ciclista no dique (ovo do anacronismo, precisa de evento novo no `Life`); cisnes e garças; estufa de bulbos na sinergia das colmeias; trenó no gelo.

---

## 1. Egito do Nilo (`egito`)

- **Terrenos.** Prado = *Várzea* (a "Terra Negra" irrigada pela cheia); Floresta = *Palmeiral* (tamareiras, sicômoros e acácias); Plantação = *Lavoura* (trigo-emmer, cevada, papiro, linho); Vila = *Aldeia*; Rio = *Nilo*; Estrada = *Trilha* de areia.
- **Kits.** Casas `cube` + `flat` (adobe de teto plano, terraço como área de convivência), `cottage` + `flat` para as mais baixas e `cube` + `dome` para silos abobadados; `pyramid` como marco (já era antiga em 1300 a.C., mas é o ícone mais legível numa miniatura; o obelisco de Karnak seria mais fiel ao Novo Império); `granary` como celeiro real; `palm` (tamareira), `round` (sicômoro) e `olive` (acácia, copa larga e baixa). Linho = `lavender` (fileiras de tufos com flor azul-pálida, aproximação visual); papiro = `papyrus`.
- **Animais e transporte.** `caravan` + `camel` em rota `sand`, como pedido. **Anacronismo:** o camelo só virou animal de carga comum no período ptolomaico/romano; no Novo Império as caravanas eram de burros. Barco `felucca` (vela latina é posterior; barcos do Novo Império tinham vela quadrada e havia esquifes de papiro, então `reedboat` seria historicamente mais próximo, mas a falua é o que o jogador reconhece).
- **Sinergias.** Colmeias de barro: tubos de barro empilhados aparecem na tumba de Rekhmire (séc. XV a.C.), então a apicultura egípcia é bem documentada. Lótus branco e azul entram como `flowers`.
- **Paleta.** Ouro/areia (`bg`, chão da trilha e da vila), turquesa do Nilo (`water` `#2fb0aa`) e verde-papiro; o Egito antigo pensava em seis grupos de cor (verde, vermelho, azul, amarelo, branco, preto), e azul/turquesa significavam fertilidade e renascimento. Luz forte (`sunIntensity` 2.6, sol alto).
- **Atualização (01/10/2026).** O marco virou `pylon` (pilone com dois obeliscos, como Karnak e Luxor), o linho tem kit próprio (`flax`) e o barco é `nile` (pontas recurvadas e vela quadrada larga).
- **Rodada 3, etapa T2 (22/10/2026).** O Egito foi aprofundado em torno da **várzea**, a peça-assinatura:
  - *Terra negra x duna.* `floodplain` (`reach` 1,7, `#4f4326`): o prado e o campo a menos de uma peça do Nilo viram terra negra e fértil (Kemet); mais longe vale a duna dourada de `ground` (Deshret). A faixa escura acompanha qualquer rio, inclusive o que chega depois. `season: 1` e `seasonLock: 1` travam o verão (Shemu, sem neve nas palmeiras).
  - *Campo da cheia.* `irrigation` (campo novo de `Theme`): cada parcela ganha um canal de água turquesa no sentido das fileiras e, em 55% delas, outro cruzado, e as plantas abrem espaço; o shaduf (`shaduf`, estático) fica na margem de todo campo que toca o rio. Os dois só mudam o desenho (invariante 11).
  - *Falésias de arenito.* `relief` com estilo `falesia`: mesas de topo chato em estratos claros e escuros (`src/render/kits/egito.ts`, `mesaGeometry`, no pool `peak`; `amp` 0,4), só em peças sem água. Sem outeiros no estilo `falesia`, para não gastar um pool a mais.
  - *Casas.* Corpo `terrace` (adobe em dois níveis, sala em cima, escada externa) com telhado `awning` (toldo de cana listrado em lápis-lazúli, marfim e ocre) em 30% das casas (a casa comprida saiu para caber no orçamento de draw calls); o lápis-lazúli virou a cor de moldura (`trim`) e de detalhe do pilone.
  - *Entrada.* Portal `pylon` (duas torres de paredes inclinadas, cornija, disco solar alado e mastros) onde a trilha encosta na vila; sem ponte, porque o Nilo antigo se cruzava de barco.  - *Fauna.* O burro assumiu a caravana (`animals`), e `fauna` traz o boi de chifres de lira no prado, o íbis e o crocodilo na margem do Nilo (só de dia; o crocodilo toma sol).
  - *Som.* `ambience` de cigarras, grilos, água e vento; timbre `flute`.
  - *Easter eggs* (`eggs`, sem data inventada): **Esfinge** quando uma aldeia de 8 peças chega a uma peça com duas bordas de várzea (o monumento pede chão livre), esculpida de corpo inteiro e maior que as casas, com dois íbis que passam a viver aos pés dela; **Pirâmide** de piramídio dourado quando um campo da cheia de 12 peças chega a uma peça sem rio, trilha nem casas, do tamanho de um monumento (mais alta que as palmeiras), com o templo, a pirâmide satélite e dois bois de arrasto (até a J5.2 eram a 38ª e a 100ª peça); **Nilômetro** quando um Nilo de 4 peças chega a uma peça com campo da cheia: um monumento na margem, de frente para a água, com o terraço de calcário, o poço, a coluna graduada em côvados da altura de uma casa e de capitel de lótus dourado, o mastro de templo com a flâmula e a escada larga que desce para o rio com as marcas da cheia nas muretas; dois escribas passam a andar em volta dele com o papiro, um íbis aparece de dia e o barco do Nilo fica ancorado ao lado da escada, e a descoberta solta a onda da cheia (kits em `kits/segredos.ts`); **Cheia perfeita** (peça com 3 ou mais bordas de campo e 1 ou mais de rio) com um íbis em pé; **Gato de Bastet** (peça de vila com 3 ou mais bordas e 10% de sorte pela semente da peça); **Rá a pino** (11h45 às 12h15 do aparelho: céu dourado e bando dourado).
- **Orçamento.** Cada pool novo (pilone, shaduf, boi, íbis, crocodilo, mesa, casa de terraço) soma um draw call onde aparece; por isso saíram a cabra, o outeiro, a casa comprida e as lanternas da trilha. Números do stress no relatório da etapa T2.
- **Falta no motor.** Shaduf com o braço balançando, crocodilo que mergulha ao ver o barco, íbis que levanta voo, barco solar cerimonial, silhueta das pirâmides no horizonte (`surround`), tamareira em tufo, obelisco isolado, cheia como lâmina de água dentro do campo, toldo e terraço com gente, sistro na música e o ovo da chuva no deserto (clima tocável).
- **Fontes.** [Ancient Egyptian agriculture (Wikipedia)](https://en.wikipedia.org/wiki/Ancient_Egyptian_agriculture) · [Egypt's Golden Empire: farming (PBS)](https://www.pbs.org/empires/egypt/newkingdom/farming.html) · [Colour in Ancient Egypt](https://ancientegyptonline.co.uk/colour/) · [Tears of Re: beekeeping in Ancient Egypt](https://www.apicultural.co.uk/tears-of-re-beekeeping-in-ancient-egypt) · [The Camel in African History](https://www.africanhistoryextra.com/p/the-camel-in-african-history-ancient)

## 2. Jade Song (`song`)

- **Terrenos.** Prado = *Campina*; Floresta = *Bambuzal* (bambu, pinheiros, salgueiros/cânforas e ameixeiras em flor, um tema clássico da pintura Song **[C]**); Plantação = *Arrozal* (arroz de lâmina d'água, chá, trigo do norte); Vila = *Aldeia*; Rio = *Rio Yangzi*; Estrada = *Calçada* de pedra.
- **Kits.** Casas `cottage` + `pagoda` (beiral curvo), `long` + `hip` e um sobrado `tall` + `pagoda` (casa de chá), telhas cinza-esverdeadas e madeira escura, um detalhe vermelho-vermilion no sobrado; `pagoda` como marco (os pagodes octogonais de tijolo e pedra são o símbolo do período); `junk` no rio; `cart` na calçada. A Song tinha o arroz Champa (colheitas rápidas e duplas), por isso arroz é a lavoura principal (0,5).
- **Aproximações.** O búfalo-d'água (animal de tração típico) não existe: usei `cow` em cinza-ardósia. Apicultura existia na Song (registro textual mais forte que nas dinastias anteriores), então `Colmeias` é plausível.
- **Paleta.** Jade/celadon e "seda em branco" nas névoas do vazio (`bg` `#d3e8dc`), tinta nanquim no `ui.ink` e nos telhados, e vermelho-selo (`#b23a2e`) como acento, como os carimbos dos rolos pintados **[C]**. Luz suave (`sunIntensity` 2.1).
- **Atualização (01/10/2026).** Ponte de madeira em arco alto (`bridge: wood`, inspirada na Hongqiao) onde o rio passa pela aldeia, portal `paifang` na calçada, salgueiro (`willow`) no lugar da copa redonda e amoreira (`mulberry`, 15%) entre as lavouras.
- **Falta no motor.** Casa sobre estacas nas margens.
- **Fontes.** [Architecture of the Song dynasty (Wikipedia)](https://en.wikipedia.org/wiki/Architecture_of_the_Song_dynasty) · [Along the River During the Qingming Festival (Wikipedia)](https://en.wikipedia.org/wiki/Along_the_River_During_the_Qingming_Festival) · [Pagoda (Wikipedia)](https://en.wikipedia.org/wiki/Pagoda) · [The Song Dynasty (arroz Champa)](https://everything-everywhere.com/the-song-dynasty/) · [Bees in China (Univ. de Leeds)](https://eprints.whiterose.ac.uk/140918/1/bees_in_china.pdf)

## 3. Terra dos Vikings (`viking`)

- **Terrenos.** Prado = *Pastagem*; Floresta = *Pinhal* (pinheiros, bétulas, carvalhos); Plantação = *Cevadal* (cevada, centeio/aveia, linho); Vila = *Aldeia*; Rio = *Fiorde*; Estrada = *Trilha* de terra.
- **Kits.** Casas `long` + `turf` (metade das casas), `long` + `gable` de tábuas escuras e `cottage` + `turf`; chaminé com fumaça representa o fogo central da casa longa. `stave` como marco; `longship` no fiorde; `cart` (o carro de Oseberg, único veículo completo da era, existiu); ovelhas em tons de lã natural (branco, cinza, pardo). Centeio/aveia = `wheat` em tom apagado; linho = `lavender` azul-acinzentado.
- **Anacronismo.** A igreja de madeira escalonada (stave) é dos séc. XI–XII, posterior ao séc. X; foi o kit nórdico mais reconhecível. O ideal seria um *salão* (hof/hall) com cumeeiras de dragão. A cobertura de turfa era mais típica da Islândia e do Atlântico Norte; na Noruega e na Dinamarca a madeira foi substituindo a turfa ao longo da era, por isso um terço das casas usa telhado de tábuas.
- **Paleta.** Verde-escuro e azul-ardósia frios (luz `sunIntensity` 1.95, a mais baixa do conjunto); as cores vivas ficam para o tingimento: vermelho (garança), azul (pastel-dos-tintureiros) e amarelo (uva-de-tintureiro) aparecem nas velas e no carro, e as flores de urze roxa em `bush`/`flowers`.
- **Atualização (01/10/2026).** O marco virou `hall` (salão com tábuas cruzadas e cabeças de dragão nas empenas), resolvendo o anacronismo da igreja stave; a interação vila + plantação ergue um estabur (`mill: stilt`); linho com kit próprio (`flax`).
- **Falta no motor.** Casa longa com fileira de estábulo, runestone, ovelhas de chifre, rede de peixe secando.
- **Inverno Nórdico (rodada 3, etapa T5).** O que virou do Viking dentro do `inverno`: a Plantação é o **lago congelado** (`icefield`: gelo azulado em placas, rachaduras claras e buracos de pesca; muitas parcelas ganham um pesqueiro com tenda de lona, varal de bacalhau e banquinho; 1 parcela em 4 segue de cevada sob a neve; `Theme.fieldSnow` e o material `ice` tiram a neve do gelo); a estrada é **trilha de trenó** puxado por **rena** (`sled`, `reindeer`, no lugar da carroça e do cervo); fauna de **alce** (mata, tarde) e **raposa-do-ártico** (campo, tarde); **pórtico de dragões** na entrada da vila (`gates`, `dragon`); **aurora boreal** à noite (`skyFx`); maravilha **Grande Stavkirke** (`stave`); ambiente de vento, gelo e sino. Ovos: `aurora-solsticio` (20 a 22/12, aurora pálida mesmo de dia), `treno-do-natal` (24 e 25/12, trenó de rena com luz vermelha cruza o céu), `hugin-e-munin` (lago congelado de 5+ peças: dois corvos), `raposa-branca` (campo de neve de 12 peças: uma toca entre pedras, com uma tramazeira de bagas vermelhas, um rastro de nove passos de pegadas que chega à boca dela, efeito `rastro`, e duas raposas-do-ártico que passam a viver ali, a branca e a "azul") e `troll-da-ponte` (peça de rio com vila, sorteada pela semente: troll de pedra ao lado da ponte). Kits em `src/render/kits/inverno.ts` (a toca e a pegada, em `kits/segredos.ts`).
- **Falta no Inverno Nórdico.** Segundo marco (`hall`) por sorteio, `BodyStyle: 'sauna'` e a synergy de sauna, curral de renas e tenda de pesca como construções próprias (hoje a interação de pasto usa a cerca e o animal do tema e a de vila + lago o estabur), neve de telhado por shader, varas-guia na trilha, barco de pesca (`boat2`), aldeão que pula no buraco, `runestone`.
- **Fontes.** [Medieval Scandinavian architecture (Wikipedia)](https://en.wikipedia.org/wiki/Medieval_Scandinavian_architecture) · [Viking houses (Skjalden)](https://skjalden.com/viking-houses/) · [Life on a Viking farm (History on the Net)](https://www.historyonthenet.com/life-on-a-viking-farm) · [Oseberg ship (Wikipedia)](https://en.wikipedia.org/wiki/Oseberg_ship) · [The Oseberg Wagon](https://www.worldtreeproject.org/items/show/2097) · [Plant dye colors in the Viking Age](https://skjalden.com/plant-dye-colors-in-the-viking-age/)

## 4. Toscana Renascentista (`toscana`)

- **Terrenos.** Prado = *Campina*; Floresta = *Oliveiral* (ciprestes, oliveiras, azinheiras); Plantação = *Vinhedo* (vinha, trigo, cevada, ervas); Vila = *Borgo*; Rio = *Arno*; Estrada = *Via* de pedra clara.
- **Kits.** `cypress` (40%) e `olive` (35%) dominam a floresta; casas `cube` + `hip` (casa colonica de pedra), `tall` + `hip` (palazzetto) e `cottage` + `gable`, todas com telha de terracota; `tower` como marco (São Gimignano chegou a ter 72 torres de famílias no auge); `cart` na estrada de pedra; `barge` no Arno (barcaça de fundo chato, como os navicelli); `cow` branca = boi Chianina, raça toscana com mais de 2.200 anos.
- **Decisão de historicidade.** O pedido incluía girassol, mas ele só chegou à Europa no séc. XVI, depois do Renascimento quatrocentista; troquei por trigo, vinha, cevada e um pouco de lavanda (ervas dos conventos). Basta mudar um item de `crops` para `sunflower` se o ícone visual valer mais que a exatidão.
- **Paleta.** A da própria paisagem: amarelo-trigo, verde-oliva, laranja-terracota e o vermelho profundo do Chianti (vira `ui.accent` `#8a2f3f`). Luz âmbar quente (`sunIntensity` 2.4, sol vindo da direita). Pinheiro-manso (guarda-sol) não existe como kit; `round` faz as vezes.
- **Atualização (01/10/2026).** Pinheiro-manso (`umbrella`) no lugar da copa redonda e ponte de pedra em arco (`bridge: stone`) onde o Arno passa pelo borgo.
- **Falta no motor.** Cipreste em alameda (fileira ao longo da estrada), muros de contenção (terraços de oliveira), castelo com muralha e ameias.
- **Fontes.** [Cypress trees and rolling hills: the landscapes of Tuscany](https://artisansofleisure.com/luxury-travel-blog/2023/03/cypress-trees-and-rolling-hills-the-landscapes-of-tuscany-italy) · [Chianina (Wikipedia)](https://en.wikipedia.org/wiki/Chianina) · [How the sunflower transformed from a garden novelty (Popular Science)](https://www.popsci.com/sunflowers-brief-history/) · [Chianti e San Gimignano (torres)](https://www.througheternity.com/en/tuscany-tours/Chianti-San-Gimignano.html)

## 5. Edo Tranquilo (`edo`)

- **Terrenos.** Prado = *Campo*; Floresta = *Bosque* (pinheiros, bambu, cerejeiras e bordos); Plantação = *Arrozal* (arroz, chá, cevada de inverno); Vila = *Machiya*; Rio = *Rio*; Estrada = *Tōkaidō* de terra.
- **Kits.** Machiya = `tall` + `hip` em madeira escura com reboco claro nas molduras (casas de comerciantes e artesãos, estreitas, de madeira e gesso); `cottage` + `pagoda` em gesso claro e `long` + `hip` (fileira de nagaya); `pagoda` como marco em marrom-avermelhado (madeira laqueada) e telhado cinza; `caravan` + `horse` na estrada (posta de cavalos de carga e carregadores, com pinheiros, cedros e ciprestes plantados ao longo da via); `barge` = *takasebune*, barco de fundo chato e pouco calado dos rios e canais; arroz em terraço (tanada, já praticado no início do Edo) e chá (Uji, perto de Quioto **[C]**; a expansão do chá em Shizuoka é posterior ao período), com cevada como cultura de inverno **[C]**.
- **Diferença para o tema `sakura`.** Aquele é o Japão de hoje, na primavera (rosa, trem-bala); este é sóbrio: madeira, papel, indigo (`water` `#40709a`, `ui.accent` `#34507a`), bordo em pequena proporção.
- **Paleta.** Cinza-washi no vazio, madeira escura nas paredes, telha cinza-azulada, verde-musgo; vermilion só no marco.
- **Atualização (01/10/2026).** Torii vermelhão sobre a Tōkaidō na entrada das vilas (`gate: torii`) e ponte de madeira arqueada com guarda-corpo vermelho (`bridge: wood`, como as taikobashi).
- **Falta no motor.** Casa de fazenda com telhado de palha (gasshō), sala de chá, lanternas de pedra, carregadores/palanquim na estrada, muro de gesso branco.
- **Fontes.** [Machiya (JAANUS)](https://projects.mcah.columbia.edu/jaanus/node/2637) · [The Fifty-three Stations of the Tōkaidō (Wikipedia)](https://en.wikipedia.org/wiki/The_Fifty-three_Stations_of_the_T%C5%8Dkaid%C5%8D) · [Shimada, posto da Tōkaidō e chá](https://kupi.com/en/explore/japan/shimada/history) · [Takase River (Wikipedia)](https://en.wikipedia.org/wiki/Takase_River) · [Take no Tanada, arrozais em terraço (MLIT)](https://www.mlit.go.jp/tagengo-db/en/R2-01967.html)

## 6. Minas Colonial (`colonial`)

- **Terrenos.** Prado = *Pasto*; Floresta = *Mata Atlântica*; Plantação = *Canavial* (cana, milho, algodão, café); Vila = *Arraial* (assentamento minerador); Rio = *Ribeirão*; Estrada = *Estrada Real* de pedra.
- **Kits.** Sobrado `tall` + `hip` com esquadrias azuis, casa `cottage` + `hip` com esquadrias ocre e `long` + `gable` com esquadrias vermelho-óxido: as três compartilham paredes brancas de cal e telha de barro, de modo que "janelas coloridas" vem da troca de `trim` entre os tipos de casa (o esquema só tem uma cor por tipo). `baroque` como marco; `caravan` + `horse` (a tropa de mulas, ver abaixo); `canoe`; `granary` chamado *Paiol* (paiol de milho, típico de Minas); floresta com `round`, `araucaria`, ipê amarelo e roxo (`blossom`) e `palm` (jerivá, palmito).
- **Aproximações e anacronismos.** A mula não existe como animal: `horse` em tons de castanho. O café só chegou a Minas no fim do séc. XVIII e virou o motor da economia no séc. XIX; deixei-o pequeno (0,15) por pedido. Cana (aguardente das engenhocas) e milho são os cultivos dominantes no séc. XVIII; algodão é plausível (tecidos mineiros). Diferente do tema `cerrado` (Brasil de hoje, vilas coloridas, ferrovia), este é branco-cal com pedra e tropa.
- **Paleta.** Branco-cal, azul, ocre e terra vermelha (`ground[2]`, `side`), o vazio em azul-céu de montanha (`bg` `#cfe4ee`) para não brigar com os temas quentes. O casario histórico de Ouro Preto é branco com cor nas portas, janelas e balcões; estudos recentes recuperaram as camadas originais de cor.
- **Atualização (01/10/2026).** Ponte de pedra em arco (`bridge: stone`) onde o ribeirão corta o arraial, como as pontes de Tiradentes e Ouro Preto.
- **Falta no motor.** Chafariz de pedra-sabão, sobrado com balcão de ferro, mineração (monjolo, cata), engenho de cana com roda-d'água, telha capa e canal em faixas.
- **Fontes.** [Estrada Real (InfoEscola)](https://www.infoescola.com/brasil-colonia/estrada-real) · [The Original Colors: A Study on Ouro Preto (ArchDaily)](https://www.archdaily.com/1044354/the-original-colors-a-study-on-ouro-preto) · [Sabará: roteiro pela cidade histórica (Estado de Minas)](https://www.em.com.br/cidades/sabara/2025/06/amp/7183843-sabara-roteiro-pela-cidade-historica-onde-o-passado-segue-vivo.html) · [Os caminhos que cortam Ouro Preto](https://www.tribunapr.com.br/arquivo/viagem-turismo/os-caminhos-que-cortam-ouro-preto/) · [Cana e aguardente em Minas (UFMG/Cedeplar)](https://diamantina.cedeplar.ufmg.br/portal/download/diamantina-2000/godoy.pdf) · [História de Minas Gerais (governo de MG)](https://www.mg.gov.br/conheca-minas/historia)

### Brasil Dourado (`brasil`): aprofundamento da etapa T4 (22/10/2026)

O tema fundido ganhou identidade própria em tudo o que se vê de longe. Os nomes dos terrenos são **Cerrado, Grota, Lavoura, Arraial, Ribeirão e Caminho de Pedra**: "Estrada Real" é o nome de um modo de jogo, então nenhum elemento do tema usa esse nome.

- **Lavoura (peça-assinatura).** O café sobe a encosta em **terraços** (`terraces`, 3 patamares com mureta de pedra, só no café); uma parte dos cafezais está em **florada** (`CropStyle: 'coffeebloom'`, a copa salpicada de flores brancas). O canavial fica no plano e, quando a vila encosta nele, ergue o **engenho** (`MillStyle: 'engenho'`: casa caiada, chaminé de tijolo da caldeira, roda d'água no flanco e feixes de cana empilhados).
- **Cerrado.** Árvores tortas (oliveira = pequi e lixeira), **cupinzeiros** (`Theme.groundKits`, kit torneado de terra vermelha, 1 a 3 por tufo), flores-do-campo e touceiras de capim. Contra a Grota de copa redonda, ipê e jerivá.
- **Fauna** (`Theme.fauna`, `AnimalKind` novos `rhea`, `maned`, `anteater`): **ema** de dia, **lobo-guará** na hora dourada, **tamanduá-bandeira** de dia; o gado do pasto é o **zebu** (`zebu`: giba, orelhas caídas). No céu, **araras** em pares no lugar dos pássaros escuros (`Theme.skyBirds`).
- **Estrada.** O caminho de pedra leva o **carro de boi** (`VehicleKind: 'oxcart'`: junta de zebus sob a canga, cabeçalho, rodas maciças, carga de cana) seguido da **mula de tropa** com bruacas. A ferrovia e o trem saíram do tema; a locomotiva só aparece no ovo da maria-fumaça.
- **Casario.** Telhado **colonial** (`RoofStyle: 'colonial'`: quatro águas de duas inclinações, aba mais baixa e aberta, friso escuro na frente), nos quatro tipos de casa; **porteira** de fazenda onde a estrada entra na vila (`GateStyle: 'porteira'`).
- **Relevo.** `relief: serra` de rocha avermelhada com **mata no topo** (`relief.crown`), sem neve. **Entorno:** `surround: 'chapada'`, um mar de capim seco com manchas de terra vermelha (mesmo `makeVoidMaterial`, sem malha nem draw call; a cor sai do chão do tema).
- **Easter eggs** (`Theme.eggs`): *São João* (de 12 a 30 de junho, pelo relógio local: balões de papel sobem à deriva e a fogueira faísca), *Maria-fumaça* (o primeiro trilho de 5 peças ganha uma locomotiva que o atravessa soltando fumaça), *Doze Profetas* (um arraial de 12 peças ergue os doze profetas de pedra-sabão na escadaria, o sétimo de chapéu de tropeiro), *Onça na vereda* (rara: onça-pintada deitada num tronco, em peça de grota com ribeirão) *Revoada das araras* (a grota de 14 peças levanta um bando) e *Pouso de tropa* (o Caminho de Pedra de 3 peças que chega a uma peça com 2 bordas de cerrado ganha o rancho de sapé dos tropeiros, com o fogo de trempe, as bruacas e três mulas soltas pastando em volta).
- **Som.** Cigarras, aves (bem-te-vi), água e sinos ao longe (`ambience`).
- **Ficou para depois.** Bandeirinhas e a fogueira fixa do São João nas ruas, cachoeira (etapa R3 do relevo), `FrameKind: 'azulejo'`, apiário de jataí e curral como kits próprios, balsa no rio largo, capela de uma torre só, tucano, serras azuis ao longe na chapada, `MillStyle` do engenho com a roda girando (hoje é estática), beiral duplo em "cachorrada" com cada cabeça de viga.

---

## 7. Velho Oeste (`oeste`)

- **Terrenos.** Prado = *Pradaria*; Floresta = *Chaparral* (cactos, pinheiros, choupos, mesquite); Plantação = *Milharal* (milho, trigo, girassol, planta nativa); Vila = *Povoado*; Rio = *Rio*; Estrada = *Ferrovia*.
- **Kits.** Casas `long` + `gable` (rancho de madeira envelhecida), `cottage` + `gable` (casa de tábuas caiadas) e `tall` + `flat` (fachada falsa das ruas principais, típica de cidades de fronteira), com molduras brancas e chaminé; `church` como marco (o ideal seria a torre d'água, ver abaixo); `rail` + `steam` com locomotiva preta e detalhes vermelhos; `windmill` como moinho da sinergia (os moinhos-bomba americanos alimentavam as caixas d'água das ferrovias); vacas longhorn (`cow` em ferrugem e branco); `canoe` no rio.
- **Paleta.** Deserto avermelhado: vazio salmão (`bg` `#e8c8ae`), laterais em vermelho-rosado de rocha (`side`), chão de pradaria em palha, milharal em terra vermelha; sol baixo e quente (`sunDir` `[-0.7, 0.75, 0.45]`, `sunIntensity` 2.55), com sombras longas. Identidade separada do `cerrado` por sombra e pelo rosa do vazio.
- **Ferrovia real.** As locomotivas paravam para tomar água a cada ~20 milhas, daí as torres d'água com moinho-bomba no meio do nada; o trem chegou a Holbrook (Arizona) em 1881, o que ancora "c. 1880".
- **Atualização (01/10/2026).** O marco virou `watertower` (tonel de madeira com aros de ferro e bica, sobre cavalete), a interação vila + plantação ergue o moinho-bomba (`mill: windpump`, torre de treliça, rotor de aço que gira, leme e caixa d'água) e o barco é o vapor de roda na popa (`paddle`).
- **Falta no motor.** Estação de madeira com plataforma, celeiro vermelho, caixa de correio e cerca de arame, cavalo com sela, cabana de troncos.
- **Fontes.** [Lusk Water Tower (Wikipedia)](https://en.wikipedia.org/wiki/Lusk_Water_Tower) · [Railroad water tanks (True West)](https://truewestmagazine.com/railroad-water-tanks/) · [How windmills won the West](https://ouramericanstories.com/podcast/history/how-windmills-won-the-west/) · [1880 Town (South Dakota Magazine)](https://southdakotamagazine.com/1880-town) · [Holbrook e a chegada da ferrovia (Arizona Highways)](https://www.arizonahighways.com/archive/issues/chapter/Doc.913.Chapter.10)

## 8. Andes Incas (`andes`)

- **Terrenos.** Prado = *Puna* (altiplano de ichu); Floresta = *Bosque andino* (queñua/Polylepis, o bosque mais alto do mundo, aliso, palmeira-de-cera e a cantuta, flor sagrada dos incas); Plantação = *Andenes* (terraços de milho, quinoa e batata); Vila = *Aldeia*; Rio = *Rio Sagrado* (o vale do Urubamba); Estrada = *Caminho Inca* (Qhapaq Ñan, pavimentado com pedra).
- **Kits.** `round` + `cone` (palha de ichu) e `cottage` + `thatch` (o edifício retangular inca de telhado de palha em duas águas é o mais comum), `long` + `thatch` para as qollqas (depósitos); `temple` como marco (aproximação: o kit tem colunas, e o templo inca usa pedra talhada com nichos trapezoidais); `granary` = *Qollqa*; `caravan` + `llama`; `reedboat` para as balsas de totora do Titicaca; milho = `corn`, quinoa = `quinoa` (cinco cores por fileira), batata = `lavender` (aproximação: fileira de tufos com flor branca e lilás, já que não há kit de batata). Queñua = `olive` (copa larga, tronco retorcido e avermelhado); cantuta = `blossom` em magenta.
- **Paleta.** Verde de altitude amarelado (ichu) contra pedra cinza, água turquesa profundo do lago, céu lilás-acinzentado no vazio (`bg` `#d8d3e4`, tom único entre os temas), lã em vermelho e amarelo nos animais e na caravana. Luz clara de altitude (`sunIntensity` 2.3).
- **Atualização (01/10/2026).** O marco virou `kancha` (pedra sem colunas, paredes inclinadas, porta e nichos trapezoidais, palha alta), portal trapezoidal de pedra no Caminho Inca (`gate: inca`, como o Inti Punku), ponte de corda (`bridge: rope`, como a Q'eswachaka), batata (`potato`) no lugar da lavanda e palmeira-de-cera (`waxpalm`) no lugar da palmeira genérica.
- **Falta no motor.** Paredes curvas (Coricancha, Templo do Sol de Machu Picchu), canal de irrigação de pedra, escadas de terraço visíveis, oca, alpaca, cuy (porquinho-da-índia), chasqui (corredor).
- **Fontes.** [Inca Food and Agriculture (World History Encyclopedia)](https://www.worldhistory.org/article/792/inca-food--agriculture/) · [The Inca Road System (World History Encyclopedia)](https://www.worldhistory.org/article/757/the-inca-road-system/) · [Inca kancha (Wikipedia)](https://en.wikipedia.org/wiki/Inca_kancha) · [Inca architecture (Wikipedia)](https://en.wikipedia.org/wiki/Inca_architecture) · [Cantua buxifolia (Wikipedia)](https://en.wikipedia.org/wiki/Cantua_buxifolia)

---

## Kits que valeriam a pena adicionar ao motor (por prioridade)

Critério: quantos dos 8 temas (e dos temas base) melhoram, quanto o kit muda a leitura da miniatura e o custo provável (variar um kit existente é mais barato que um kit novo).

**Situação em 01/10/2026:** feitos os itens 1, 3, 4, 5, 6, 7, 8, 9, 10 e 11. Ficam pendentes o 2 (a roda-d'água já existe como construção interna da vila na beira do rio, mas não como `MillStyle`), o cipreste em alameda do 10 e o 12.

Como os novos kits entram num tema:

- **Portal** (`Theme.gate`, opcional): sobre a estrada, na primeira borda de linha vizinha de um setor de vila. Estilos `torii`, `paifang` e `inca`.
- **Ponte** (`Theme.bridge`, opcional): no meio de um rio de 2 bordas que tem vila numa margem e terra na outra. Estilos `stone`, `wood` e `rope`. Não consome sorteio, então o resto da peça não muda.
- **Marcos** `watertower`, `hall`, `pylon` e `kancha`; **construções** `windpump` (com rotor que gira) e `stilt`; **culturas** `potato`, `flax` e `mulberry`; **árvores** `willow`, `umbrella` e `waxpalm`; **barcos** `nile` e `paddle`.

1. ✓ **Burro/mula e búfalo (`AnimalKind`: `donkey`, `mule`, `buffalo`).** Corrige três anacronismos ou aproximações de uma vez: Egito (caravana de burros em vez de camelos), Colonial (a tropa de mulas da Estrada Real) e Song (búfalo-d'água). Custo baixo: variante do corpo de `horse`/`cow` com orelhas maiores ou chifres.
2. **Roda-d'água / moinho d'água (`MillStyle`: `watermill`).** A sinergia vila + plantação em Song, Toscana, Edo, Viking e Colonial é hoje um "celeiro" quando historicamente seria um moinho de rio. Serve também ao engenho de cana.
3. ✓ **Ponte de pedra ou madeira em arco (decoração sobre o rio).** Aparece em Song (ponte arco-íris), Edo, Toscana, Colonial e como ponte de corda nos Andes; dá vida ao rio e à estrada juntos.
4. ✓ **Torre d'água e moinho-bomba (`Landmark`: `watertower`; `MillStyle`: `windpump`).** Marco central do Velho Oeste e conexão direta com a ferrovia a vapor; também útil a qualquer tema do séc. XIX-XX.
5. ✓ **Portão marco (`Landmark`: `gate`) com três estilos.** Torii (Edo), paifang (Song) e portal trapezoidal (Andes); barato (poucos volumes) e muito reconhecível.
6. ✓ **Estilo de templo por cultura (feito como os marcos `pylon` e `kancha`; `temple` segue com colunas).** Hoje `temple` só tem colunas: um pilone com obelisco resolve o Egito (Novo Império) e um templo de pedra sem colunas resolve os Andes.
7. ✓ **Armazém sobre estacas (`MillStyle`: `stilt`).** Estabur viking, kura japonês, qollqa inca e celeiro egípcio; palafitas ribeirinhas (Song do sul) entram como variação.
8. ✓ **Salão comprido com dragões (`Landmark`: `hall`).** Marco fiel à Era Viking, no lugar da igreja stave (séc. XI–XII).
9. ✓ **Culturas: batata, linho, amoreira (`CropStyle`: `potato`, `flax`, `mulberry`).** Substituem aproximações com `lavender` (Egito, Viking, Andes) e completam a Song (seda).
10. ✓ **Árvores: salgueiro, pinheiro-manso, palmeira-de-cera (`TreeGeo`: `willow`, `umbrella`, `waxpalm`).** Melhoram a silhueta da Song, da Toscana e dos Andes; cipreste em alameda (fileira ao longo da estrada) é um extra de layout.
11. ✓ **Barcos: vela quadrada do Nilo e vapor de pás (`BoatKind`: `nile`, `paddle`).** Deixam Egito e Velho Oeste fiéis à época; o primeiro tira a dependência da falua, de vela latina.
12. **Estação de fim de linha por tema.** Se ainda não houver, uma plataforma de madeira com caixa d'água no Oeste e um pouso de tropa na Estrada Real reforçariam a identidade da linha (terreno 5) em cada época.
