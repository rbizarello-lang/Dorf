import type { BlessingId } from '../core/blessings';
import type { Rules } from '../core/board';
import type { DayPhase, EggSpec } from '../core/eggs';
import type { MassifForm } from '../core/massif';
import type { FeteKind } from '../render/fete';
import type { BushGeo, FloraGeo, FlowerGeo, GrassGeo, LilyGeo, ReedGeo } from '../render/kits/flora';
import type { LutSpec } from '../render/lut';

// Esquema de tema. Um tema é só dado: paleta, nomes e a escolha de "kits"
// (formas de árvore, casa, plantação, animal, barco, estrada e veículo).
// O renderizador sabe desenhar cada kit; o tema escolhe e colore.
// Índices de terreno (enum T): 0 Prado, 1 Floresta, 2 Plantação, 3 Vila, 4 Rio, 5 Estrada/trilhos.

type Period = 'antiguidade' | 'medieval' | 'moderna' | 'contemporanea' | 'futuro' | 'fantasia';

export type TreeGeo =
  | 'conifer' // pinheiro em camadas
  | 'round' // copa redonda genérica
  | 'atlantic' // copa arredondada e irregular da Mata Atlântica
  | 'blossom' // copa florida em cachos (cerejeira, ipê)
  | 'palm' // palmeira / buriti / tamareira
  | 'crystal' // cristais (ficção)
  | 'cypress' // cipreste estreito e alto (quina marcada)
  | 'puff' // copa gorda e baixa em um bloco só (o contraste da mata contra o cipreste e o abeto)
  | 'spire' // abeto estreito e alto, de ponta
  | 'olive' // oliveira: copa larga e baixa, tronco retorcido
  | 'oak' // carvalho: copa grande em vários blocos
  | 'birch' // bétula: tronco branco, copa pequena
  | 'cactus' // cacto saguaro
  | 'bamboo' // touceira de bambu
  | 'araucaria' // araucária em "candelabro"
  | 'willow' // salgueiro-chorão: ramos pendentes
  | 'umbrella' // pinheiro-manso: tronco alto e copa chata em guarda-sol
  | 'waxpalm' // palmeira-de-cera: tronco muito alto e claro, copa pequena
  | 'poplar' // álamo: coluna estreita e alta de três blocos (alamedas e cortinados de pôlder)
  | 'niwaki' // pinheiro podado de jardim: tronco torcido e nuvens de agulhas achatadas (perene)
  | FloraGeo; // árvores-assinatura do estudo da vegetação, cada uma comentada em render/kits/flora.ts

/** A cara de uma estação num tema (`Theme.seasonLook`). */
export interface SeasonLook {
  /** Nome da estação no tema ("Seca" no lugar de "Inverno"). */
  name?: string;
  /** Neve (0 a 1). */
  snow?: number;
  /** Mantém a tinta padrão das copas nesta estação. */
  std?: boolean;
  /** Copas de folha caduca: a cor para onde puxam, quanto (0 a 1) e a parte das árvores que vira (padrão 1). As perenes não mudam. */
  leaf?: { color: string; amount: number; share?: number };
  /** Prado, capim e plantas rasteiras: a cor para onde puxam e quanto (0 a 1). */
  ground?: { color: string; amount: number };
  /**
   * Folhas no chão da mata: as duas cores entre as quais cada folha cai e quanto do chão elas cobrem (0 a 1). Densas debaixo das árvores e
   * ralas no prado; algumas soltas correm com a rajada. A neve as cobre.
   */
  fallen?: { colors: [string, string]; amount: number };
  /**
   * O campo em faixas (`Theme.tulipFields`) repousa nesta estação: os canteiros ficam cobertos (a cor é a da cobertura, a palha
   * dos campos de bulbos no inverno), sem flor, e a neve fica nos corredores. Só aparência. O tema que tem este campo ganha também o
   * material das pétalas foscas nas faixas (`cropRest`).
   */
  fieldRest?: string;
  /** Neve soprada em manchas sobre a cobertura do campo em repouso (0 a 1; padrão 0). */
  fieldDrift?: number;
  /**
   * A luz do dia nesta estação: a cor para onde o sol puxa e quanto (`sun`, `sunK`, 0 a 1), a força do sol (`key`, padrão 1) e quanto
   * da tabela de cor quente fica (`lut`, padrão 1). A neve não tem cor própria: sob o sol dourado do tema ela lê como areia.
   * Some à noite. Tema que neva por estação precisa da sua (`tests/themes.ts`).
   */
  light?: { sun: string; sunK: number; key?: number; lut?: number };
}

/** Corpo da casa (as proporções mudam o caráter da vila). */
export type BodyStyle =
  | 'cottage' // casa comum de dois águas
  | 'long' // casa comprida (viking, rancho)
  | 'cube' // cubo de adobe/pedra (Egito, Mediterrâneo)
  | 'terrace' // adobe em dois níveis: sala em cima, escada externa e terraço (Egito)
  | 'tall' // sobrado estreito de 2-3 andares (Holanda, colonial)
  | 'sobrado' // sobrado largo de 2 andares, mais largo que alto, com sacada de ferro (casario mineiro)
  | 'round' // cilíndrica (cabana andina, módulo marciano)
  | 'annex'; // corpo principal com um volume baixo encostado ao lado (celeiro, cozinha, estábulo)

export type RoofStyle =
  | 'gable' // duas águas
  | 'hip' // quatro águas
  | 'flat' // laje com mureta
  | 'dome' // cúpula
  | 'pagoda' // beirais curvos em camadas
  | 'thatch' // palha grossa e arredondada
  | 'turf' // grama sobre o telhado (use cor verde)
  | 'stepgable' // empena escalonada holandesa
  | 'bell' // empena de sino (barroca holandesa): cintura estreita, remate arredondado, em arenito claro
  | 'neck' // empena de pescoço: ombros em rampa e pescoço reto e alto, de tijolo, com viga de içamento
  | 'steep' // duas águas muito íngreme, com beiral curto (empena alta e estreita)
  | 'spout' // empena de bico (tuitgevel): triângulo de tijolo com um remate quadrado no alto, a do armazém de canal
  | 'chalet' // chalé alpino: duas águas de pouca inclinação, cumeeira para o fundo, beiral largo dos quatro lados, empena de madeira para a rua e pedras segurando a cobertura
  | 'lajes' // lajes de pedra (piode, lose): duas águas baixas em fiadas grossas, cumeeira para o fundo, beiral curto; a empena é de alvenaria, na cor da parede (casa de pedra e casa engadina dos Alpes)
  | 'reed' // duas águas de junco, íngremes, com a empena de tábua voltada para a rua (a casa de madeira de antes do tijolo)
  | 'cross' // cumeeira cruzada: dois telhados de duas águas em cruz
  | 'cone' // cônico (cabanas redondas)
  | 'awning' // laje com toldo de cana listrado sobre o terraço (use com `terrace`)
  | 'terraco' // terraço egípcio: piso de barro batido rebaixado, com o parapeito da própria parede nos quatro lados (desenhado com a parede, na cor dela) e um abrigo de esteira num canto; no corpo `terrace`, o toldo liso de esteira no lugar do listrado
  | 'berco' // abóbadas de berço de tijolo de barro, duas lado a lado ao comprido (os armazéns do Ramesseum); use com `long`
  | 'canal' // telha-canal provençal: duas águas baixas (~22°), fiadas de telha em sulcos e a génoise clara sob o beiral
  | 'canal4' // quatro águas de telha-canal da bastide: cumeeira curta, espigões de telha de capa e a génoise de três fiadas nos quatro lados
  | 'sape' // sapé: duas águas grossas de capim, com a cumeeira ao comprido (a casa de pau a pique das primeiras lavras)
  | 'kirizuma' // machiya do Japão de Edo: duas águas de telha cinza levemente côncavas, cumeeira paralela à rua e beiral fundo para ela; a empena é da parede, na cor dela
  | 'irimoya' // quatro águas com empena (Japão): a saia de quatro águas e, por cima, as duas águas com a empena de reboco claro
  | 'kayabuki' // colmo japonês: quatro águas grossas e íngremes de capim, com a capa de casca na cumeeira (a casa de lavrador e a primeira era)
  | 'cape' // casa Cape da Nova Inglaterra: um andar e meio, duas águas íngremes paralelas à rua, beiral curto e chaminé de tijolo no meio da cumeeira; a empena é da parede
  | 'grega' // Revival Grego (Nova Inglaterra, 1830 a 1860): a empena virada para a rua como frontão, águas baixas, cornija horizontal e tábuas de beirada brancas; a empena é da parede
  | 'saltbox' // saltbox: cumeeira adiantada, água da frente curta e íngreme e a de trás comprida; chaminé central; a empena é da parede
  | 'federal' // sobrado Federal: quatro águas baixas com cumeeira, cimalha branca larga e as chaminés de tijolo nas duas pontas
  | 'rocha' // casa escavada da Capadócia: o morrote de tufo com a fachada talhada a prumo, porta em arco e cruz de ocre (kits/escavadas.ts); o corpo inteiro sai do kit
  | 'patio' // conjunto de pátio escavado da Capadócia: a fachada alta de arcos cegos em ferradura entre as alas de rocha (use com `long`)
  | 'chamine' // cela escavada numa chaminé de fada, com o chapéu de basalto no lugar do telhado (use com `round`)
  | 'colonial'; // colonial brasileiro: quatro águas de cumeeira comprida, tacaniças curtas, contrafeito baixo, beiral curto e cachorrada

export type TrimStyle = 'laft' | 'enxaimel' | 'caiado' | 'faixa' | 'tabuado' | 'koshi' | 'tijolo' | 'chale' | 'esgrafito' | 'pedra' | 'batente' | 'rotula' | 'machiya' | 'persiana' | 'ianque' | 'troncos';

/** Famílias de casas de perto do passeio (`Theme.streetHouses`). */
export type StreetHousesStyle = 'holandesas' | 'egipcias' | 'japonesas' | 'mineiras' | 'nordicas' | 'alpinas' | 'provencais' | 'ianques' | 'escavadas';

export interface HouseKind {
  weight: number;
  body: BodyStyle;
  roof: RoofStyle;
  /** Silhueta e acabamento do estudo de aldeias. Conserva o corpo e as dimensões usadas na implantação. */
  architecture?: 'saltbox' | 'frontgable' | 'federal' | 'ashlar' | 'stepped' | 'drum';
  /** Cores de parede (sorteadas por casa). */
  walls: string[];
  /** Cores de telhado (sorteadas por casa). */
  roofs: string[];
  /** Madeira aparente/enxaimel, molduras ou faixas. Omitir = sem detalhe. */
  trim?: string;
  /**
   * Como o `trim` é desenhado: 'enxaimel' (padrão) = vigas e escoras aparentes nos painéis; 'caiado' = parede lisa
   * de cal com cunhais, cinta entre os andares e molduras de janela e porta na cor do `trim` (casario mineiro);
   * 'faixa' = friso pintado sob a laje e verga sobre a porta, sem madeira (adobe do Egito); 'tabuado' = tábuas
   * verticais na cor da parede, cunhais e testeira de madeira na cor do `trim` (casa nórdica); 'koshi' = esteios e
   * vigas sem escoras e a treliça de ripas no térreo da frente (machiya); 'chale' = balcão de madeira corrido na fachada, com a
   * floreira de gerânios (o chalé alpino; use com `base`); 'esgrafito' = parede de cal riscada na cor do `trim`: cunhais de blocos
   * alternados, friso de losangos, portão em arco e, no sobrado, o balcão fechado (a casa engadina); 'pedra' = pedra aparente,
   * com verga clara e o balcão de madeira aberto com o milho a secar (a casa do Vale de Aosta e do Ticino). 'batente' = a casa caiada de
   * Deir el-Medina: só o batente e a verga da porta na cor do `trim`, um friso ocre fino sob o parapeito e as janelas pequenas e altas, em fenda. 'rotula' = o casario mineiro: cunhais e cimalha de madeira pintada e, no sobrado, o balcão de madeira de peitoril em treliça. 'machiya' = a casa de comerciante do Japão de Edo: treliça de ripas e cortina de pano no térreo, alpendre de telha entre os andares e o andar de cima baixo, de reboco claro com janelas de fenda; no corpo `cube`, o armazém caiado de rodapé escuro. 'persiana' = a casa provençal: reboco sem cunhais pintados, moldura de pedra clara nas janelas e na porta, e a cor do `trim` nas persianas de madeira abertas dos dois lados de cada janela; na casa de aldeia alta, a trave de polia do sótão; no mas comprido, a parreira armada na frente; no sobrado (a bastide), os cunhais de pedra e o patamar de dois degraus. 'laft' = a casa de troncos deitados nórdica: a parede é de
   * madeira natural (a cor sorteada não a tinge), com as juntas escuras entre os troncos, as cabeças cruzadas nos cantos e a esquadria
   * de madeira, sem moldura pintada (a cor do `trim` fica para a tábua pintada das eras seguintes). 'ianque' = a casa de tábuas da Nova Inglaterra: tábuas sobrepostas marcadas, cunhais e cimalha na cor do `trim` (branco; pilastras no Revival Grego), persianas na cor da `door` e a bandeira de vidro sobre a porta, num alicerce baixo de pedra. 'troncos' = a cabana de troncos da fronteira: juntas escuras entre os troncos e as cabeças das toras nos cantos, na cor do `trim`. O estilo também decide o sobrado que
   * sobe na terceira era (`src/themes/progress.ts`).
   */
  trimStyle?: TrimStyle;
  /**
   * Casa de dois materiais: a cor da base de alvenaria (o térreo, ou os 40% de baixo da casa térrea), que a cor sorteada da parede
   * não tinge; `walls` passa a ser só a madeira de cima. Omitir = parede de um material só. A primeira era não a usa.
   */
  base?: string;
  /** Cor da porta. Omitir = a madeira do `trim` escurecida (ou marrom, sem `trim`). */
  door?: string;
  /**
   * Chaminé com fumaça. `'pedra'` = chaminé de pedra cinza com a laje por cima (a casa de tábua nórdica). Sob telhado de turfa
   * (`roof: 'turf'`) não há chaminé: a fumaça sai da abertura na cumeeira (o *ljore* da casa longa).
   */
  chimney?: boolean | 'pedra';
  /** Variante rara de silhueta: fica de fora da escolha do sobrado da terceira era (`risingKind`). */
  minor?: boolean;
  /**
   * O telhado deste tipo nas eras em que o dele ainda não existia: `{ 1: 'stepgable', 2: 'neck' }` = escalonada na segunda era,
   * de pescoço na terceira e o `roof` do tipo só na última (a empena holandesa pela época). Era sem entrada = o `roof`. A primeira
   * era fica com `Theme.early`. Só a geometria muda (`housesAtEra`): lugar, cor e número de casas ficam.
   */
  roofAt?: Partial<Record<1 | 2 | 3, RoofStyle>>;
  /**
   * O acabamento deste tipo nas eras em que o dele ainda não existia, como o `roofAt`: `{ 1: 'laft' }` = casa de troncos na segunda
   * era e o `trimStyle` do tipo (a tábua pintada) da terceira em diante. Só a geometria muda.
   */
  trimAt?: Partial<Record<1 | 2 | 3, TrimStyle>>;
  // Os campos abaixo vêm da era da vila (src/themes/progress.ts); o tema não precisa escrevê-los.
  /** Escala da casa inteira (padrão 1). */
  scale?: number;
  /** Tom multiplicado na parede, por cima da cor sorteada (taipa na primeira era). */
  tone?: string;
  /** Flâmula na cumeeira, nesta cor. */
  pennant?: string;
  /** O pano da flâmula (`Theme.flag`); sem ele, o triângulo liso de antes. */
  flag?: FlagStyle;
  /** Grimpa na cumeeira, no lugar da flâmula (`FlagStyle.roof`). */
  vane?: boolean;
  /** Brilho das janelas à noite (padrão 1). */
  bright?: number;
}

/** Remate do palácio no Centro da vila, na última era. */
/** Timbre da melodia do tema (sintetizado em src/audio.ts). */
type MusicTimbre =
  | 'flute' // seno com sopro (padrão)
  | 'reed' // palheta: dente-de-serra abafado
  | 'pluck' // corda dedilhada (Karplus-Strong)
  | 'bell' // sino ou carrilhão: parciais inarmônicas
  | 'glass'; // vidro: seno com parcial aguda

/** Forma da maravilha do tema (geometria paramétrica em lib.ts). */
type WonderCore =
  | 'castle' // torre de menagem e 4 torres de conto
  | 'civic' // paço municipal: bloco com frontão e lanterna
  | 'stadhuis' // prefeitura clássica de arenito (Van Campen): corpo largo com avanço central, frontão, telhado de ardósia e cúpula
  | 'church' // igreja colonial de duas torres
  | 'ice' // palácio de blocos de gelo que brilham
  | 'tree' // árvore milenar com torii
  | 'elevator' // elevador espacial: cabo alto com anéis de luz
  | 'pylon' // pilone, obeliscos e avenida de esfinges
  | 'pagoda' // pagode octogonal de `stories` andares
  | 'porcelana' // Torre de Porcelana de Nanquim: pagode octogonal de nove andares, de porcelana branca e beirais vidrados, esculpido
  | 'hall' // grande salão com cumeeiras de dragão
  | 'dome' // cúpula de gomos com lanterna e campanário
  | 'trestle' // ponte ferroviária de cavalete
  | 'landwasser' // viaduto ferroviário de seis arcos de pedra, em curva, com a boca do túnel no paredão
  | 'rings' // terraços circulares em degraus
  | 'stave' // grande stavkirke: nave, três torres escalonadas, galeria e cabeças de dragão
  | 'heddal' // stavkirke de Heddal, esculpida: nave e coro em cascata de telhados de ripas, três torres de agulha, galeria de arcadas em volta e as cabeças de dragão nas empenas
  | 'roundbarn' // celeiro redondo de pedra dos Shakers: tambor, telhado cônico, lanternim e rampa
  | 'papas' // Palácio dos Papas de Avignon: fachada de arcos ogivais, portal entre torrinhas, torres de ameias e a catedral com a Virgem dourada
  | 'matosinhos' // santuário do Bom Jesus de Matosinhos (Congonhas): igreja de duas torres no alto do adro murado, a escadaria com os doze profetas e as capelas dos Passos na ladeira
  | 'uchisar'; // mosteiro-fortaleza escavado num pico de tufo: fileiras de celas, igreja na base, escada e cruz

/** Roupa da gente no passeio na rua, do lugar e da época do tema. */
export type FolkDress = 'flamengo' | 'nilo' | 'edo' | 'sertao' | 'nordico' | 'alpino' | 'provencal' | 'colonial' | 'bizantino';
/** Chapéu dos aldeões. */
export type HatStyle =
  | 'straw' // palha de aba larga
  | 'cap' // barrete ou boné baixo
  | 'scarf' // lenço amarrado na cabeça
  | 'hood' // capuz pontudo
  | 'helmet' // capacete de vidro
  | 'none';

export type CenterCrown =
  | 'spire' // torre quadrada com flecha
  | 'dome' // tambor e cúpula
  | 'pagoda' // três beirais empilhados
  | 'pyramid' // pirâmide com piramídio dourado
  | 'stepped' // plataforma em degraus com disco do sol
  | 'hall' // salão de telhado íngreme com tábuas cruzadas
  | 'joka' // a sequência do Japão de Edo: aldeia de colmo em volta do poço, santuário com torii e casa de chá, estalagem oficial murada com a torre de vigia de incêndio e a torre do castelo sobre a base de pedra
  | 'camara' // a sequência das Minas: rancho de tropeiros, capela do arraial com o pouso, Casa de Câmara com o pelourinho e a Casa de Câmara e Cadeia de torre do relógio, escadaria e chafariz
  | 'templo' // a sequência do Nilo: santuário de junco com os mastros, capela de tijolo no pátio murado, templo de pórtico de colunas e o templo de pilone com obeliscos
  | 'alpe' // a sequência dos Alpes: cabanas de tronco em volta do bebedouro, capela de tabuinhas, casa comunal de arcada e esgrafito e o grande hotel de mansarda
  | 'tufo' // a sequência da Capadócia: as chaminés de fada com as celas de eremitas, a casa de cantaria encostada na rocha com o forno e a parreira, o pombal pintado com o sobrado de arcos e a fonte, e a igreja escavada com o casarão de balcão fechado
  | 'patio' // a mesma sequência pelo rigor da época (séculos X e XI, docs/propostas/arquitetura/): o pombal sem a pintura de cal, o lagar escavado e a cisterna, e o mosteiro de pátio talhado na rocha, de fachada em arcadas de ferradura, no lugar do casarão otomano
  | 'green' // a sequência da Nova Inglaterra: a cabana de troncos com o poço de vara, o armazém de tábua vermelha, a casa da câmara de colunas no gramado cercado e a cidade do moinho, com o coreto e a fiação de tijolo
  | 'praca' // a sequência da Provença: a fonte entre cabanons sob os plátanos, o mercado coberto, a prefeitura de aldeia com o campanário de ferro e a prefeitura grande com a torre do relógio, a fonte de quatro bicas e o café
  | 'tun' // a sequência do Norte: o sítio de casas longas de turfa em volta do fogo, o salão do chefe em forma de barco com as cabeças de dragão, o entreposto de armazéns de tábua sobre o cais com o guindaste e a fileira de casas de empena de Bryggen com a igreja branca
  | 'waag'; // a sequência das cidades de canal: casas de tábua em volta do poço, casa da balança, prefeitura de empena e a Waag de torreões

export type Landmark =
  | 'church' // igreja com torre e agulha
  | 'baroque' // igreja barroca de duas torres (colonial)
  | 'matriz' // igreja do rococó mineiro, esculpida: nave caiada, frontão sinuoso, duas torres cilíndricas recuadas de coruchéu em bulbo e o adro murado com o cruzeiro
  | 'gojunoto' // pagode budista japonês de cinco andares, esculpido: planta quadrada, beirais fundos de cantos arrebitados e a agulha de bronze dos nove anéis
  | 'jinja' // santuário xintoísta, esculpido: salão de vermelhão sobre a plataforma de pedra, telhado de casca com as tesouras na cumeeira, o grande torii, lanternas de pedra e flâmulas
  | 'ermida' // capela de arraial, esculpida: nave pequena de esquadria pintada, uma torre quadrada de coruchéu de telha e o cruzeiro de madeira
  | 'tower' // torre de pedra alta (Toscana, castelo)
  | 'pagoda' // pagode de 3 andares
  | 'pyramid' // pirâmide
  | 'obelisk' // obelisco
  | 'windmill' // moinho de vento como marco
  | 'stellingmolen' // moinho de torre com galeria (o da cidade, mais alto que as casas), esculpido
  | 'bulbo' // igreja alpina de torre de bulbo (Saboia, Tirol): nave caiada e torre com sineira, relógio e bulbo de cobre, esculpida
  | 'campanile' // campanário românico de pedra (Aosta, Ticino): torre esguia de vãos em arco e pirâmide de lajes, ao lado da igreja baixa com abside, esculpido
  | 'kerk' // torre de igreja de tijolo com coroa de madeira e chumbo (De Keyser), esculpida
  | 'temple' // templo de colunas
  | 'stave' // igreja de madeira escalonada (nórdica)
  | 'dome' // cúpula grande (Marte)
  | 'watertower' // caixa d'água de ferrovia sobre cavalete de madeira
  | 'hall' // salão comprido nórdico com cabeças de dragão nas cumeeiras
  | 'pylon' // templo egípcio: pilone trapezoidal com dois obeliscos
  | 'pilone' // templo de pilone em escala, esculpido: duas torres em talude com cornija de gola, mastros com flâmulas, o portal com o disco alado, o par de obeliscos e o pátio murado atrás
  | 'capela' // capela de túmulo de Deir el-Medina, esculpida: pátio murado com portal e a capela caiada com a pirâmide de tijolo por cima
  | 'romanica' // igreja românica da Provença em escala, esculpida: nave baixa de pedra com abside, telha-canal e o campanário de parede de dois sinos, com dois ciprestes
  | 'meetinghouse' // casa de reunião congregacional da Nova Inglaterra em escala, esculpida: nave de tábuas brancas e torre de andares (campanário, lanterna, agulha)
  | 'pigeonnier' // pombal de torre da Provença em escala, esculpido: torre quadrada de pedra com telhado de uma água, a parede da frente com os buracos e o peitoril, a faixa de azulejo contra os ratos e um cipreste
  | 'schoolhouse' // escola de uma sala da Nova Inglaterra em escala, esculpida: tábuas vermelhas, empena para a frente, duas portas, campanário branco com o sino
  | 'kilise' // igreja escavada numa chaminé de fada da Capadócia em escala, esculpida: fachada talhada com arcos, colunas e afresco, celas dos monges e duas chaminés menores
  | 'bizantina' // igreja bizantina de cruz inscrita em escala, esculpida: cantaria de tufo em faixas, braços da cruz, tambor com cúpula, absides e nártex
  | 'kancha' // templo inca de pedra, paredes inclinadas e nichos trapezoidais
  | 'none';

export type CropStyle =
  | 'wheat' // trigo dourado, balança com o vento
  | 'barley' // cevada, espiga curvada
  | 'spelt' // espelta: a seara baixa de montanha, de colmo fino e espiga dourada
  | 'corn' // milho alto com pendão
  | 'rice' // arroz baixo sobre lâmina d'água
  | 'tulip' // tulipas em faixas de cor
  | 'lavender' // lavanda em fileiras de tufos
  | 'sunflower' // girassol
  | 'vineyard' // vinha em espaldeira
  | 'gobelet' // vinha em taça: cepa baixa sem estaca nem arame, em grade (Provença, Capadócia)
  | 'cassava' // mandioca: hastes finas com estrelas de folhas palmadas (a roça mineira)
  | 'sugarcane' // cana-de-açúcar alta
  | 'papyrus' // papiro
  | 'tea' // chá em sebes arredondadas
  | 'coffee' // café, arbustos escuros com frutos vermelhos
  | 'cotton' // algodão, arbustos com pontos brancos
  | 'quinoa' // quinoa com panículas coloridas
  | 'potato' // batata: touceira baixa com flores (cor da planta = folhagem)
  | 'flax' // linho: hastes finas com flor azul (cor da planta = flor)
  | 'mulberry' // amoreira podada baixa, para a seda
  | 'coffeebloom' // cafezal em florada: o café com a copa coberta de flores brancas
  | 'icefield' // lago congelado: rachaduras claras e buracos de pesca no gelo (o campo do Inverno Nórdico)
  | 'hydro' // hidroponia luminosa (ficção)
  | 'bulb' // jacinto: espiga cônica de florzinhas em fileiras de cor
  | 'shock' // meda de milho: os pés cortados amarrados em cone para secar no campo, com abóboras ao pé (cor = palha)
  | 'pumpkin'; // abóbora gomada sobre a rama baixa do fim do outono (cor = abóbora)

export interface CropKind {
  style: CropStyle;
  weight: number;
  /** Cores da planta; em tulipas/quinoa cada fileira usa uma cor. */
  colors: string[];
  /** Cor da terra da parcela (em arroz, a lâmina d'água). */
  soil: string;
  /** Plantação drenada: nos terraços alagados (`Theme.terraces.flooded`) fica sem lâmina d'água (o arroz maduro, dourado sobre lama). */
  dry?: boolean;
  /** Margem dura da parcela: o bisel acaba nesta cor (e com o peso cheio da plantação, sem a neve do `fieldSnow`) em vez de se fundir ao chão. */
  rim?: string;
  /** Lâmina rasa e espelhada sobre a parcela inteira (o gelo do lago congelado), no material da água; esta é a cor do leito. As parcelas ficam na mesma altura, para se emendarem numa mancha só. */
  glaze?: string;
  /** Coluna d'água da lâmina (padrão 0,014): menos fica mais branco (a água rasa congela no inverno), mais fica mais azul e escura. */
  glazeDepth?: number;
}

/**
 * Bichos do pasto. Um tipo novo (renas, ema, crocodilo...) entra só com um `case` em `animalGeometry` (render/lib.ts):
 * o compilador cobra a entrada, e `Theme.animals` e `Theme.fauna` já o aceitam.
 */
/** Construção de fazenda de `Theme.farmstead` (kits `barn`, `farm:tank`, `fence` com bichos, `farm:silo`, `farm:cart`, `farm:house`). */
export type FarmsteadKind = 'barn' | 'tank' | 'pen' | 'silo' | 'cart' | 'house';
export type AnimalKind = 'sheep' | 'cow' | 'goat' | 'horse' | 'donkey' | 'buffalo' | 'llama' | 'camel' | 'deer' | 'rover' | 'duck' | 'ibis' | 'crocodile' | 'ox' | 'heron' | 'zebu' | 'rhea' | 'maned' | 'anteater' | 'reindeer' | 'moose' | 'fox' | 'crab' | 'mule' | 'scribe' | 'ibex' | 'marmot';

/** Peças de chão do prado (`Theme.groundKits`). */
type GroundKit = 'cupinzeiro' | 'borie' | 'chamine'; // borie: cabana de pedra seca da garrigue (Provença), esculpida; chamine: agulhas de tufo soltas (Capadócia)
/**
 * Enfeites desenhados em código (`Theme.details.scatter`). Um kit novo entra com o valor aqui e o `case` em `propGeometry`
 * (render/kits/vila.ts): o compilador cobra a entrada.
 */
export type PropKit =
  | 'varal' // esteios, fio e panos (dois na cor da instância)
  | 'banca' // banca de feira com toldo listrado
  | 'barris' // barris, um deitado, e um saco
  | 'lenha' // lenha empilhada sob uma água de telhado
  | 'canteiro' // horta com cerquinha
  | 'anforas' // ânforas de barro sobre uma esteira
  | 'toro' // lanterna de pedra, acende à noite
  | 'secador' // secador de peixe em cavaletes
  | 'rede' // rede de pesca secando em varas
  | 'feno' // meda de feno
  | 'bebedouro' // cocho de pedra com bica
  | 'vasos' // três vasos de barro com planta
  | 'cestos' // cestos de palha cheios e um tombado
  | 'sacos' // sacos de aniagem empilhados
  | 'feixes' // meda de feixes de pé
  | 'tina' // tina de lavar com pano e balde
  | 'marco' // marco de pedra de beira de caminho
  | 'cerca' // cercado de quintal em L
  | 'bandeirolas' // dois mastros e um fio de bandeirolas (praça em festa)
  | 'divisa' // lance reto de cerca de divisa entre dois terrenos (`ThemeDetails.fence`)
  | 'muro' // lance de muro de pedra seca, a divisa de `ThemeDetails.fenceKit: 'muro'`
  | 'tapetes' // kilims pendurados numa vara e um enrolado no chão (Capadócia)
  | 'damascos' // cavalete com bandejas de frutas secando ao sol (Capadócia)
  | 'lavanda' // secador com ramos de lavanda de cabeça para baixo e o cesto (Provença)
  | 'sidra' // barris de sidra e o engradado de maçãs (Nova Inglaterra)
  | 'oratorio' // oratório de beira de estrada: pilar de pedra, nicho em arco com a santa e teto em pirâmide (Provença)
  | 'fonte' // fonte de praça de fuste: bacia redonda, coluna com quatro bicas e urna (Provença)
  | 'calvario' // calvário de missão: degraus, plinto e cruz de ferro com pontas em trevo (Provença)
  | 'borne'; // marco de légua caiado com a faixa vermelha das rotas nacionais (Provença)

/**
 * Luz de rua (`Theme.streetLight`, `kits/luzes.ts`), todas de pé no chão e com a frente (+z) virada para a rua:
 * `lampiao` = poste de madeira com lanterna de quatro vidros e capelo com chaminé (Amsterdã, século XVII); `braseiro` = tigela
 * de barro com fogo sobre tripé; `andon` = lanterna de papel em caixa de madeira com telhadinho, sobre poste (o tsuji-andon de
 * Edo); `braco` = poste de ferro com braço em voluta e lanterna sextavada pendurada; `tocha` = cesto de ferro com fogo sobre
 * estaca; `alpina` = poste de madeira com braço, telhadinho de tabuinhas e lanterna pendurada; `ferragem` = pilar de pedra com
 * braço de ferro batido e lanterna; `poste` = poste torneado pintado com lanterna de quatro vidros e capelo em pirâmide;
 * `nicho` = pedra de tufo com a lamparina acesa num nicho em arco.
 */
export type StreetLight = 'lampiao' | 'braseiro' | 'andon' | 'braco' | 'tocha' | 'alpina' | 'ferragem' | 'poste' | 'nicho';

/** Lugar da peça onde um detalhe parado pode ficar (`DetailSpec.where`). */
export type DetailWhere =
  | 'quintal' // encostado num lado de uma casa, de frente para fora
  | 'praca' // em volta do poço da pracinha, de frente para ele
  | 'rua' // na beira da estrada (não da ferrovia), de frente para ela
  | 'lavoura' // na beira de uma parcela de plantação
  | 'prado' // solto num setor de prado
  | 'mata' // na orla de um setor de floresta
  | 'margem'; // na margem da água, de frente para ela

/**
 * Um detalhe parado: o kit (desenhado em código, `PropKit`), onde fica, a partir de que
 * camada aparece e as cores (a da instância tinge o pano, a planta, o barro ou a pedra do kit). No `Lib` a chave é `prop:<kit>`.
 */
export interface DetailSpec {
  kit: PropKit;
  where: DetailWhere;
  /** Camada a partir da qual entra no sorteio do lugar (0 a 3, padrão 0): ver `ThemeDetails`. */
  tier?: number;
  /** Peso no sorteio entre os detalhes do mesmo lugar. */
  weight: number;
  colors: string[];
  /** Escala (padrão 1). */
  scale?: number;
}

/** Mercadoria de banca de feira (`ThemeDetails.wares`). `seco` = peixe seco. */
export type Ware = 'queijo' | 'tulipa' | 'peixe' | 'seco' | 'pao' | 'repolho' | 'maca' | 'laranja' | 'roma' | 'caqui' | 'damasco' | 'cebola' | 'tamara' | 'especiaria' | 'banana' | 'manga' | 'abacaxi' | 'milho' | 'abobora' | 'melao' | 'uva' | 'nabo' | 'louca' | 'lavanda' | 'azeite' | 'mel' | 'la';

/**
 * Detalhes vivos (onda V do plano visual). Tudo opcional e só aparência: sai de geradores à parte da semente da peça, depois de
 * tudo o mais, então o resto da peça não muda e o tema sem `details` fica como sempre foi.
 *
 * **O cenário cresce com o mapa.** Cada peça tem uma camada de 0 a 3 (`core/settled.ts`: quantas das 18 casas a até 2
 * passos dela estão ocupadas; 9, 13 e 16 abrem as camadas 1, 2 e 3). A peça da fronteira mostra só a camada 0; cada camada a mais ACRESCENTA detalhes (nada some nem muda de
 * lugar), até o miolo do mapa, com tudo. Camada 0: um enfeite em parte das casas, uma banca na praça, lavrador, espantalho,
 * rebanho e lavadeira. Camada 1: mais enfeites e os primeiros nos outros lugares (`scatter`), o vendedor e a segunda banca,
 * galinhas, flores na porta, arbustos de quintal e flores no pasto. Camada 2: o cão, o pescador, o lenhador, a fogueira do pastor,
 * árvores de quintal, a cerca de divisa, as bandeirolas da praça e a colheita em fileira. Camada 3: o segundo lavrador, outra
 * divisa, outro fio de bandeirolas e mais uma rodada de tudo.
 */
interface ThemeDetails {
  /** Detalhes parados por lugar. Em cada camada, cada lugar da peça sorteia mais um entre os que já valem nela. */
  scatter?: DetailSpec[];
  /** Bancas na pracinha (peça com vila em 3 ou mais bordas e o poço no meio): as cores dos toldos. Uma na camada 0, outra e o vendedor na 1. */
  stalls?: string[];
  /** O que essas bancas vendem, visto de perto no passeio na rua (`kits/feiraDaRua.ts`): três por banca, na ordem da lista. Todo tema do catálogo tem ao menos quatro (`tests/street-things.ts`); sem o campo, maçã, pão e repolho. */
  wares?: readonly Ware[];
  /** Lavrador de enxada na lavoura: chance por peça com plantação (um segundo na camada 3). */
  farmer?: number;
  /** Espantalho na lavoura: chance por peça com plantação e as cores da camisa. */
  scarecrow?: { chance: number; colors: string[] };
  /** Rebanho que pasta junto: chance por peça com 2 ou mais bordas de prado, tamanho e a chance de um pastor de cajado ao lado. */
  herd?: { chance: number; size: [number, number]; shepherd?: number };
  /** Lavadeira ajoelhada na margem: chance por peça com vila e água. */
  washer?: number;
  /** Galinhas ciscando ao lado de uma casa (camada 1): chance por peça com vila e as cores da plumagem. */
  hens?: { chance: number; colors: string[] };
  /** Cão sentado à porta (camada 2): chance por peça com vila e as cores do pelo. */
  dog?: { chance: number; colors: string[] };
  /** Pescador de vara na margem (camada 2): chance por peça com água. */
  fisher?: number;
  /** Lenhador na orla da mata (camada 2): chance por peça com floresta. */
  woodcutter?: number;
  /** Fogueira do pastor ao lado do rebanho, acesa à noite (camada 2): chance por rebanho com pastor. */
  campfire?: number;
  /** Fogueira na pracinha da vila grande, com a roda de pedras, acesa à noite e com a poça de luz dela (camada 3): chance por peça com pracinha. */
  bonfire?: number;
  /** Bandeirolas na pracinha (um fio na camada 2, outro na 3): as cores. */
  bunting?: string[];
  /**
   * Verde de quintal: chance, por casa e por camada a partir da 1, de ganhar um arbusto (camada 1) ou uma árvore pequena da mata do
   * tema (camadas 2 e 3) ao lado dela. São cópias de kits que o tema já tem: nenhum lote novo.
   */
  garden?: number;
  /** Canteiro de flores no prado: chance, por peça com prado e por camada a partir da 1, de um tufo de flores do tema (`flowers`). */
  meadow?: number;
  /**
   * Cerca de divisa (`prop:divisa`, cores da madeira): na camada 2 uma divisa entre dois terrenos da peça (vila ou lavoura de um
   * lado, outro terreno do outro) ganha dois lances de cerca; na 3, outra divisa.
   */
  fence?: string[];
  /** Kit da divisa (padrão `divisa`, a cerca de madeira): `muro` = muro de pedra seca, e `fence` passa a dar as cores da pedra. */
  fenceKit?: 'divisa' | 'muro';
}
/**
 * Bandos de pássaros do céu (`Theme.skyBirds`), as aves do lugar (`kits/aves.ts`; a arara em `kits/brasil.ts`). Cada uma voa
 * do seu jeito (`SKY_STYLE` em `life.ts`): `kievit` (abibe dos pôlderes, bando solto e bater mole), `abutre` (abutre-do-egito)
 * e `milhafre` (o tobi das gravuras de Edo) planam em círculos na térmica, `corvo` bate devagar e sem pressa, `gralha`
 * (gralha-de-bico-amarelo dos Alpes) faz acrobacia em bando, `andorinhao` corta o céu baixo e rápido, `pombo` dá voltas em
 * bando cerrado.
 */
export type SkyBirdKit = 'arara' | 'kievit' | 'abutre' | 'milhafre' | 'corvo' | 'gralha' | 'andorinhao' | 'pombo';
/**
 * Ave de arribação do bando em V (`Theme.migration`, `kits/aves.ts`): `ganso` (ganso-do-canadá), `ganso-bravo` (o ganso-bravo
 * cinzento que inverna na Holanda), `cegonha`, `flamingo`, `ibis` (íbis-sagrado), `tancho` (grou-japonês), `grou` (grou-comum),
 * `bigua` (o biguá dos rios brasileiros) e `cisne` (cisne-bravo do Norte).
 */
export type MigrantKit = 'ganso' | 'ganso-bravo' | 'cegonha' | 'flamingo' | 'ibis' | 'tancho' | 'grou' | 'bigua' | 'cisne';

/** Onde uma espécie de `Theme.fauna` aparece: no prado, na mata, no campo de cultivo, na beira do rio ou dentro da água. */
type FaunaWhere = 'prado' | 'floresta' | 'campo' | 'margem' | 'agua';

/** Uma espécie extra do tema (além de `animals`, que fica como o bicho de pasto da vila e das cercas). */
interface FaunaSpec {
  kind: AnimalKind;
  /** Peso no sorteio entre as espécies do tema (a espécie sorteada vira o bicho da peça). */
  weight: number;
  /** Cores do corpo (sorteadas por bicho). */
  colors: string[];
  /** Quando aparece: 'dia' (amanhecer ao pleno dia), 'tarde' (hora dourada e entardecer) ou 'noite', ou uma lista. Omitir = sempre. A tarde é só a passagem entre dia e noite (um ou dois minutos): sozinha, o bicho quase não é visto. Fora da hora o bicho some (escala 0) e volta sozinho. */
  time?: DayPhase | readonly DayPhase[];
  /** Onde aparece. Padrão: 'prado'. */
  where?: FaunaWhere;
  /** Chance de a peça elegível ganhar a espécie (0 a 1; padrão 0,25). */
  chance?: number;
}

/** Sons de ambiente sintetizados que um tema pode pedir (audio.ts, `Sfx.setThemeAmbience`). */
type AmbienceKind = 'aves' | 'sapos' | 'grilos' | 'cigarras' | 'vento' | 'gelo' | 'sinos' | 'agua';

export interface AmbienceSpec {
  kind: AmbienceKind;
  /** Quanto o som pesa (1 = o volume de referência; 0,5 = metade). Soma-se ao ambiente por proximidade que já existe. */
  weight: number;
}
export type BoatKind =
  | 'rowboat'
  | 'sailboat'
  | 'felucca'
  | 'junk'
  | 'longship'
  | 'barge'
  | 'canoe'
  | 'reedboat'
  | 'nile' // barco do Nilo: pontas recurvadas e vela quadrada larga
  | 'tjalk' // tjalk holandês: fundo chato, quilhas laterais em pá e vela de gávea marrom
  | 'paddle' // vapor de roda de pás na popa
  | 'hover';
/** Como a borda "linha" (índice 5) é desenhada. */
type RoadStyle = 'rail' | 'dirt' | 'stone' | 'sand' | 'maglev' | 'dike' | 'stepstone'; // stepstone: terra batida com lajes de passo (tobiishi), sem trilhos nem sulcos paralelos
/** Paiol da beira da estrada: teto de palha que corre em mastros (Holanda), cúpulas de tijolo cru, espigueiro de ripas ou tábuas sobre pés de pedra. */
export type StoreStyle = 'hooiberg' | 'barro' | 'espigueiro' | 'paiol';
/** Colmeias: cortiços de palha sob telheiro, troncos ocos em pé ou tubos de barro empilhados. */
export type HiveStyle = 'palha' | 'tronco' | 'tubos';
/** O que anda pela linha: trem, carroça, caravana de animais, maglev. */
export type VehicleKind = 'steam' | 'cart' | 'caravan' | 'maglev' | 'oxcart' | 'sled';
/**
 * O corte da bandeira (`kits/bandeiras.ts`): `faixas` três listras deitadas (a do Príncipe, na República holandesa); `fitas` duas fitas de
 * linho compridas (os mastros do pilone); `nobori` o pano estreito que pende de uma vara, com o brasão num círculo; `divino` a bandeira da
 * folia, com a pomba e as fitas; `nordica` rabo de andorinha com a cruz deitada; `cruz` quadrada, com a cruz no meio; `palas` listras em pé;
 * `listras` as listras com o quartel da estrela; `labaro` o bandon bizantino, com a cruz e três pontas.
 */
export type FlagCut = 'faixas' | 'fitas' | 'nobori' | 'divino' | 'nordica' | 'cruz' | 'palas' | 'listras' | 'labaro';
export interface FlagStyle {
  cut: FlagCut;
  /** Cor do campo; quem escolheu a cor da casa (`dress`) põe a dela. */
  field: string;
  /** Cores do desenho por cima do campo. */
  colors: string[];
  /** O que vai na cumeeira dos sobrados da última era: a bandeira, a grimpa (cata-vento de metal) ou, sem o campo, nada. */
  roof?: 'pano' | 'grimpa';
}
/** O trem de cada ferrovia (`Theme.railway`, `kits/trens.ts`): a bitolinha do Oeste de Minas, a linha métrica de Nice a Digne e o trem dos anos 1840 e 1850 da Nova Inglaterra. */
export type TrainStyle = 'mineira' | 'pinhas' | 'ianque';
/** Estrutura construída quando vila encosta em plantação. */
type MillStyle =
  | 'windmill' // moinho de vento com pás de pano
  | 'granary' // celeiro de silos redondos
  | 'windpump' // moinho-bomba americano: torre de treliça, rotor de aço e caixa d'água
  | 'stilt' // armazém sobre estacas (estabur, celeiro elevado)
  | 'raccard' // celeiro de troncos dos Alpes sobre pilares com disco de pedra contra os ratos (raccard, mazot, Stadel)
  | 'tower' // moinho de torre de pedra (Provença): torre redonda caiada, boné cônico e rabo de orientação; as mesmas pás do `windmill`
  | 'engenho'; // engenho de açúcar: casa caiada com roda d'água, chaminé de tijolo e cana empilhada

/** Construção do fim de linha (peça com uma só borda de estrada ou trilho): `dikeinn` estalagem de dique, `khan` caravançarai de adobe, `chaya` casa de chá do Tokaido, `venda` venda de beira de estrada, `sleighshed` abrigo de trenó, `chalet` estação de chalé, `relais` posto de muda de pedra, `store` armazém geral, `seljukhan` han seljúcida. */
export type TerminusStyle = 'dikeinn' | 'khan' | 'chaya' | 'venda' | 'sleighshed' | 'chalet' | 'relais' | 'store' | 'seljukhan';

/** Jardim da casa especial (`Theme.jardim`), um por paisagem: `kits/jardins/`. A casa é uma das do tema (`Jardim.casa`). */
export type GardenKit =
  | 'oriente' // lago de carpas, ponte em arco, corredor coberto e pavilhão
  | 'holanda' // lago de espelho, parterre de buxo e tulipas, casa de chá e laranjeiras em caixa (Het Loo)
  | 'egito' // tanque em T de lótus e tilápias, tamareiras, sicômoros e parreira (Nebamun)
  | 'brasil' // chafariz de pedra-sabão, jabuticabeira, bananeiras e primavera
  | 'inverno' // poça de água quente em anel de pedra, fumegando na neve (Snorralaug), e horto de angélica
  | 'alpes' // Bauerngarten: canteiros em cruz e tronco escavado com bica
  | 'provenca' // tanque com carranca, lavanda, buxo em bola e ciprestes
  | 'novainglaterra' // lago de ninfeias com ponte e píer, cerca de estacas e hortênsias
  | 'capadocia'; // pátio bizantino murado com a fíale de pinha, quatro canais, romãzeiras e rosas

/** O que era igual em todos os temas e pode ter o desenho do lugar (`Theme.epoch`). */
export type EpochPiece = 'well' | 'station' | 'terminus' | 'ruin' | 'treasure' | 'coin' | 'watermill' | 'lighthouse';
/** Os desenhos (`kits/epoca/`). */
export type EpochKit =
  // poços e fontes
  | 'cisterna-adobe' | 'poco-ido' | 'chafariz' | 'cocho' | 'fonte-praca' | 'cisterna-tufo'
  // o que brilha sobre quem parou no mercado, e os baús
  | 'anel-espiral' | 'moeda-furada' | 'argola' | 'alabastro' | 'senryobako' | 'cofre-bizantino'
  // paradas de estrada (`pedagio` casa de pedágio com a cancela) e o posto fortificado do Egito (fim de linha)
  | 'pedagio' | 'toldo' | 'kosatsu' | 'rancho' | 'abrigo-toras' | 'bebedouro' | 'diligencia' | 'fonte-arco' | 'migdol'
  // ruínas
  | 'muralha-tijolo' | 'obelisco' | 'torii' | 'lavra' | 'pedra-runica' | 'torre-medieval' | 'aqueduto' | 'porao' | 'abside'
  // no lugar do moinho de água: `wipmolen` moinho de vento de drenagem, `suisha` casa de roda japonesa, `fuba` moinho de fubá com monjolo, `naust` casa de barcos, `kvernhus` moinho de toras norueguês
  | 'wipmolen' | 'shaduf-duplo' | 'suisha' | 'fuba' | 'naust' | 'kvernhus' | 'moinho-calcario' | 'moinho-tabuas' | 'moinho-tufo'
  // no lugar do farol
  | 'torre-arenito' | 'lanterna-edo' | 'pira' | 'mirante' | 'mirante-alpino' | 'torre-sinal' | 'torre-bizantina';
export interface EpochChoice {
  kit: EpochKit;
  /** As duas aparecem, sorteadas pela semente da peça. Omitir = a nova no lugar da de hoje. */
  both?: true;
  /** Com `both`: a de hoje também ganha este desenho (o enxaimel que não cabia no lugar). */
  base?: EpochKit;
  /** Nome da peça especial nos avisos, quando só a nova aparece (`watermill`, `lighthouse`). */
  name?: string;
}
/** A plataforma da parada (`Theme.platform`): o piso e as cores. */
export interface PlatformLook {
  deck: 'laje' | 'tabua';
  wall: string;
  wood: string;
  roof: string;
  trim: string;
}

/** Portal sobre a estrada na entrada da vila. */
export type GateStyle =
  | 'torii' // dois pilares e duas travessas, a de cima recurvada
  | 'paifang' // três vãos com telhadinhos
  | 'inca' // portal trapezoidal de pedra
  | 'brick' // portão de cidade de tijolo (stadspoort): arco entre duas torres, empena de degraus e torrezinha com relógio
  | 'pylon' // pilone egípcio: duas torres de paredes inclinadas, cornija e travessa
  | 'porteira' // porteira de fazenda: mourões, travessa com tabuleta e uma folha aberta
  | 'dragon' // pórtico de madeira escura com cabeças de dragão nos pilares (nórdico)
  | 'portail' // portal de aldeia provençal: arco pleno de calcário e campanário de ferro batido com o sino
  | 'arbor' // arco de treliça branco com cercas de estacas e hera vermelha de outono (Nova Inglaterra)
  | 'kervansaray'; // portal de caravançarai seljúcida: pishtaq de pedra, arco quebrado, muqarnas e faixas lavradas
/** Ponte de pedestres sobre o rio, entre a vila e a outra margem. */
export type BridgeStyle =
  | 'stone' // arco de pedra com parapeito
  | 'wood' // arco alto de madeira com guarda-corpo (ponte arco-íris, taikobashi)
  | 'rope' // ponte de corda pênsil, tabuado e cabos
  | 'draw' // ponte levadiça de contrapeso (fechada): tabuleiro baixo, pórticos e correntes
  | 'covered'; // ponte coberta de tábuas (Nova Inglaterra): caixa comprida com telhado, portais claros e boca escura

/** Material dos painéis: o tema escolhe, o CSS desenha sem arquivo. */
export type FrameKind = 'papel' | 'pergaminho' | 'papiro' | 'madeira' | 'seda' | 'washi' | 'metal' | 'pedra';
/** Emblema do tema no placar (um SVG simples, em src/ui/frames.ts). */
export type EmblemId =
  | 'sol'
  | 'lirio'
  | 'tulipa'
  | 'ipe'
  | 'floco'
  | 'planeta'
  | 'selo'
  | 'crisantemo'
  | 'corvo'
  | 'trigo'
  | 'sakura'
  | 'caravela'
  | 'estrela'
  | 'condor'
  | 'lavanda'
  | 'bordo'
  | 'pomba';
/** Bruma, vento e filtro de cor do tema, por cima da hora do dia. */
interface Atmos {
  /** Multiplica a densidade da bruma da hora. 1 deixa a hora como está. */
  haze: number;
  /** Cor para onde a bruma puxa. */
  hazeColor: string;
  /** Força do vento nas copas e nas plantações. 1 é o de sempre. */
  wind: number;
  /** Multiplica a imagem final, canal a canal (vermelho, verde, azul). */
  filter: [number, number, number];
}

/**
 * Pacote de arte da vista de jogo (`Theme.art`, `?arte=`; A1 da direção de arte). Tudo opcional: o que falta vem de `ART_DEFAULT`
 * (`render/arte.ts`). Os multiplicadores valem de dia e se desfazem com a noite funda, que já escurece o entorno à parte.
 */
interface ThemeArt {
  /** Mar do entorno de dia (1 = como sempre; o padrão 0,62 faz a ilha ser a massa clara da tela). Só nos temas de mar. */
  sea?: number;
  /** Entorno seco (areia, chapada, pergaminho) de dia: 1 = como sempre. A receita dos temas secos (proposta 6) fica perto de 0,75. */
  land?: number;
  /** Tom que multiplica o entorno seco junto com `land` (RGB 0 a ~1,1): tira o oliva da chapada sem mudar a paleta do chão. */
  landTint?: [number, number, number];
  /** Quanto a névoa do horizonte vai para o azul do largo (0 = o fundo claro de sempre). Só nos temas de mar. */
  horizon?: number;
  /** Tabela de cor da tela (gerada em código, `render/lut.ts`): só os números que mudam sobre a padrão (`LUT_BASE`). E a força dela de dia (0 = sem tabela; à noite cai pela metade). */
  lut?: LutSpec;
  lutK?: number;
  /** Cor que a sombra devolve, linear (0 a 1 por canal): sombra fria de quadro. [0, 0, 0] = a sombra de sempre. */
  shadow?: [number, number, number];
  /** Força do reflexo das nuvens no mar (1 = padrão). Sobre mar claro e neve, menos: o júri viu brilho demais no Inverno. */
  cloudGlint?: number;
  /** Fundo da lagoa do poço (a casa vazia fechada no mar); sem ele, a água rasa do tema clareada. */
  lagoon?: string;
}

/** O que flutua no ar, desenhado pelo shader (sem custo de CPU). */
export type WeatherKind =
  | 'none'
  | 'snow' // flocos redondos caindo devagar
  | 'petals' // pétalas ovais que giram e viram no ar
  | 'leaves' // folhas alongadas, caem rodopiando
  | 'dust' // poeira fina levada pelo vento, quase na horizontal
  | 'pollen' // penugem e pólen flutuando, brilham contra a luz
  | 'rain'; // riscos finos e rápidos: só o clima tocável usa (nenhum tema escolhe)

/**
 * Clima próprio do lugar no botão de clima (src/render/front.ts): atravessa a ilha como a chuva e a neve. `blizzard` = nevasca,
 * `sand` = vento de areia, `fog` = neblina rasteira. Cores opcionais: o véu [escuro, claro], o que assenta no chão e o ar dentro da frente.
 */
export interface OwnWeather {
  kind: 'blizzard' | 'sand' | 'fog';
  veil?: [string, string];
  coat?: string;
  air?: string;
}

/** Vida no arrozal: chance de quem planta curvado, a garça parada na água (chance e cores) e o varal de secagem do arroz maduro [madeira, palha]. */
type PaddyLife = { planter?: number; heron?: { chance: number; colors: string[] }; racks?: [string, string] };

/**
 * Quadro de fim de partida (C5 da direção de arte, `src/ui/quadroFim.ts`): a foto da ilha inteira, pintada no
 * jeito do lugar e posta na folha do tema. Só na imagem parada; o jogo não muda.
 */
export interface QuadroSpec {
  /** 'woodblock' = xilogravura (cartela vertical do título e selo da pontuação); 'poster' = cartaz de litografia (faixas em cima e embaixo). */
  style: 'woodblock' | 'poster';
  /** As cores da pintura (#rrggbb, de 8 a 32). No cartaz, a 2ª e a 3ª fazem o degradê do céu e a última é o traço. */
  colors: readonly string[];
  /** Xilogravura: quantas cores do começo de `colors` são água (nelas entra o degradê que escurece para o alto). */
  water?: number;
  /** Título curto da cartela ou da faixa de cima. */
  title: string;
  /** Linha da faixa de baixo do cartaz, depois de "RETALHOS · ". */
  motto?: string;
  /** Cores da folha e da tinta da escrita. */
  sheet: string;
  ink: string;
  /** Selo (xilogravura) ou faixa de cima (cartaz). */
  accent: string;
  /** Faixa de baixo do cartaz e fundo da cartela da xilogravura. */
  second: string;
}

/**
 * O chão em volta pintado (`makeVoidMaterial`, `?campo=base` volta ao liso): relevo de luz e sombra pelo sol e textura do lugar, tudo
 * por posição de mundo, sem malha nem textura nova. As cores são multiplicadas sobre o chão do entorno (cor ÷ `voidFill` no
 * pergaminho, ÷ areia ou capim no seco), então acompanham a hora do dia.
 */
interface SurroundLook {
  /** Força do claro e escuro do relevo (0,1 = ±10% de dia). */
  relief: number;
  /** Tamanho das formas, em unidades do mundo (a peça tem raio 1). */
  scale: number;
  /** Alonga as formas na direção atravessada ao rumo `angle` (1 = redondas). */
  stretch?: number;
  /** Rumo das formas em graus (o vento das dunas, o vale). */
  angle?: number;
  /** > 0 cristas de duna (com ondulação do vento de perto); < 0 sulcos de erosão. De -1 a 1. */
  ridge?: number;
  /** Cor das manchas e quanto delas (0 a 1). */
  tint?: string;
  patch?: number;
  /** As manchas seguem a altura (bancos de névoa, fundo de vale) em vez de um ruído à parte. */
  byHeight?: boolean;
  /** Segunda cor: tufos e folhas de perto (`detail`), trilhas (`trail`) e estratos nas curvas de nível (`layers`), cada um de 0 a 1. */
  tint2?: string;
  detail?: number;
  trail?: number;
  layers?: number;
  /** O detalhe de perto são folhas caídas na `tint2`; sem isso, tufos (o próprio chão mais escuro). */
  leaves?: boolean;
  /** Quanto as formas rolam, em formas por segundo (bancos de névoa). */
  drift?: number;
  /** Quanto o entorno escurece à noite além do resto (1 = como sempre): chão claro de dia ficava claro demais ao luar. */
  night?: number;
  /** Só no pergaminho: a cor do lugar que o papel ganha em aquarela longe da costa. */
  wash?: string;
}

/** Cargas dos ofícios em cadeia (`render/trade.ts`). */
export type Trade = 'lenha' | 'colheita' | 'peixe';

export interface Theme {
  id: string;
  name: string;
  /** País/região e época, ex.: "Países Baixos · século XVII". */
  era: string;
  period: Period;
  tagline: string;
  terrainNames: [string, string, string, string, string, string];
  /** Cores de legenda/ícone dos 6 terrenos (HUD). */
  terrainColors: [string, string, string, string, string, string];

  // --- ambiente e luz
  bg: string;
  voidFill: string;
  voidLine: string;
  /** O que cerca o tabuleiro: 'mar' (água funda, espuma e faixa de areia nas bordas), 'areia' (dunas, a cor sai do chão do tema), 'chapada' (mar de capim seco com manchas de terra vermelha, a cor sai do chão do tema) ou 'pergaminho' (a terra incógnita; o padrão). */
  surround?: 'mar' | 'pergaminho' | 'areia' | 'chapada';
  /** O lugar pintado no entorno seco (areia, chapada e pergaminho); sem o campo, o chão liso de antes. O mar não lê. */
  surroundLook?: SurroundLook;
  /**
   * Traço da grade das casas vazias sobre um entorno claro (só fora do mar): esta cor de dia, escurecida no amanhecer e no pôr do
   * sol, e um traço claro de luar à noite. Sem o campo, a grade sai do `voidFill` da hora, que some num chão mais claro que ele.
   */
  surroundGrid?: string;
  sun: string;
  sunIntensity: number;
  sunDir: [number, number, number];
  /**
   * Luz de diorama (padrão; `?luz=base` desliga): força da luz direta e do céu só deste tema (padrão em `LUZ`, world.ts). Tema claro
   * (neve) pede menos luz direta. `lamps` multiplica as poças de luz das casas à noite (estudo da luz): sobre a neve, que é quase
   * branca, a poça que serve aos outros temas estoura.
   */
  diorama?: { key?: number; fill?: number; lamps?: number };
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;

  // --- chão
  /** Cor do chão de cada terreno (índice = T). */
  ground: [string, string, string, string, string, string];
  /**
   * A vegetação de antes do estudo da vegetação (docs/propostas/vegetacao/): os campos que a onda mudou, como eram (a mata, o
   * capim, as flores e, onde as decisões D3 e D4 mexeram, a lavoura).
   * `?vegetacao=base` os devolve ao tema, para capturas antes e depois com o mesmo build. Do relevo só vale `slopeTrees`
   * (as árvores que sobem a encosta), posto por cima do `relief` de agora: uma cópia da linha inteira desfaria, na chave, o que
   * outra frente mudasse no relevo depois.
   */
  floraBefore?: Partial<Pick<Theme, 'forest' | 'treesPerSector' | 'forestRows' | 'grass' | 'bush' | 'flowers' | 'berry' | 'crops' | 'terraces'>> & { slopeTrees?: TreeGeo[] };
  /** O `ground` de antes da onda 2 do visual (vila como foco de valor): `?chao=base` o devolve, para capturas antes e depois. */
  groundBefore?: [string, string, string, string, string, string];
  /**
   * Cores do entorno seco (`surround` 'areia' ou 'chapada'): [areia ou capim, terra das manchas]. Sem o campo elas saem do chão do
   * tema (`ground[0]` e `ground[2]`), e a ilha se confunde com o plano em volta.
   */
  surroundColors?: [string, string];
  /** Troca de cor nos marcos esculpidos, que têm as cores do ateliê (`kits/marcos-oficina.ts`): {cor de lá, cor nova}, hex sem `#`. */
  markTints?: Record<string, string>;
  /**
   * O que o tema troca no chão da vila habitada (`U.vilaChao`; `?vilachao=base` desliga tudo). Sem o campo, o desenho padrão. `base`
   * é o chão entre os quintais; `yard`, `path` e `pave`, a cor do quintal, dos caminhos e do calçado; `litter`, as duas cores do que
   * fica junto das casas (terra e palha, ou folhas soltas com `leaves: true`); `cover` alarga os quintais (soma ao ruído, ~0,05); `tuft`, a força da
   * variação do quintal; `tread`, quanto a neve sai dos lugares pisados (só no inverno); `beds: false` tira as hortas.
   */
  villageGround?: { base?: string; yard?: string; path?: string; pave?: string; litter?: [string, string]; leaves?: boolean; cover?: number; tuft?: number; tread?: number; beds?: boolean };
  /** Os valores de antes da separação de cor da vista de jogo; `?paleta=base` os repõe (`main.ts`). */
  paletteBefore?: Partial<Pick<Theme, 'ground' | 'grass' | 'floodplain' | 'relief' | 'atmos' | 'houses' | 'landmarkColors' | 'landmarks' | 'surroundColors' | 'markTints'>>;
  /**
   * As cores de bichos, marcos e soltos do chão de antes de se separarem do terreno na vista de jogo; `?bichos=base` as repõe
   * (`restoreColors`). `fauna` é por espécie, `ground` por kit de `groundKits`, `racks` são as do varal do arroz, e `markTints: null`
   * tira a troca de cor dos marcos que o tema não tinha.
   */
  coresBefore?: { animals?: string[]; fauna?: Partial<Record<AnimalKind, string[]>>; ground?: Partial<Record<GroundKit, string[]>>; racks?: [string, string]; markTints?: null };
  /** O que o tema usava antes da leva 5 do estudo visual 4 (neve e telhados do Inverno); `?neve=base` o devolve (`restoreSnow`). */
  neveBefore?: Partial<Pick<Theme, 'diorama' | 'houses' | 'villageGround' | 'roofSnow'>>;
  /** O que o tema usava antes do acerto de tom (cor, luz e material: telhados, pé das montanhas); `?tom=base` o devolve (`restoreTones`). */
  tomBefore?: Partial<Theme>;
  side: string;
  sideDark: string;
  water: string;
  bank: string;

  // --- estrada/trilho (terreno 5)
  road: RoadStyle;
  roadBed: string;
  /** Trilho, sulco ou pedra, conforme o estilo. */
  roadDetail: string;
  /**
   * De que a via é feita, para ela se ler no mapa e de perto (sem isto, sai o leito liso com `roadBed` e `roadDetail`, que ainda tinge a vila):
   *  - `klinker` (sobre `road: 'dike'`): tijolo em espinha de peixe com fiada de borda. `bed` e `alt` são os dois tons do tijolo; `detail`, a junta;
   *  - `terra` (sobre `road: 'dirt'`): terra batida que se desfaz no chão, com dois sulcos de roda (`detail`), a crista de capim no meio (`alt`) e
   *    folhas ou lascas de pedra na beira (`litter`), e montinhos de pedra solta na margem (`stones`).
   *    `wander` (0 a 1) tira a régua dos sulcos e da beira: serpenteiam, somem aos trechos, mudam de largura e ganham desvios.
   */
  roadLook?: { kind: 'klinker' | 'terra'; bed: string; alt: string; detail: string; litter?: string[]; stones?: string[]; wander?: number };
  /** Dormente (só em 'rail'). */
  sleeper: string;
  vehicle: VehicleKind;
  /** [corpo, detalhe]. Em 'caravan' os animais usam `animals`. */
  vehicleColors: [string, string];

  // --- floresta
  /**
   * Espécies da mata, sorteadas pelo peso. `near: 'agua'` é a espécie de beira d'água: pesa bem mais na peça que tem rio ou
   * lago e quase some na peça seca (o salgueiro das valas, o buriti da vereda). `'via'`, `'vila'` e `'campo'` fazem o mesmo com a
   * peça que tem estrada ou trilho, vila ou plantação (o plátano da aldeia, o cipreste de quebra-vento da lavoura).
   * `alt` são as faixas de altitude (onda 4): o peso da espécie multiplicado por `alt[n]` na casa de nível `n` (0 a 2, os platôs de
   * `relief.levels`): a faia embaixo, o abeto no meio e o cembro no alto. A peça sem nível (pilha, galeria) usa o peso de sempre.
   * `rim` é a espécie de beira de mata (a cerejeira do Oriente): junto do setor que não é mata pesa bem mais e não encolhe; no miolo quase some.
   */
  forest: { geo: TreeGeo; weight: number; colors: string[]; near?: 'agua' | 'via' | 'vila' | 'campo'; rim?: boolean; alt?: [number, number, number] }[];
  /**
   * Densidade da mata por bioma (onda 4 do estudo): multiplica o número de árvores de cada setor de mata na peça seca (`dry`) e
   * na peça com rio ou lago (`wet`, padrão 1). O cerrado é ralo e a mata ciliar, fechada. Omitir = 1 nas duas.
   */
  forestOpen?: { dry: number; wet?: number };
  /**
   * Árvores em fileira (onda 4 do estudo): com chance `chance` por peça, uma fila de `geo` acompanha a beira da água (`along:
   * 'agua'`) ou da via (`'via'`), de `gap` em `gap` (padrão 0,16), de um lado só ou dos dois (`both`). O salgueiro-de-cabeça na
   * vala, o cedro na estrada do santuário, a palmeira na margem. Gerador à parte: o resto da peça não muda. Com `clumps`, a fila
   * vira grupos soltos: de `trees[0]` a `trees[1]` vagas seguidas (a vaga sem chão livre fica vazia, e o grupo sai menor), depois
   * uma pausa de `pause[0]` a `pause[1]` vagas, cada lado por conta própria, com o passo, a distância da beira e a altura variando
   * um pouco (os ciprestes da Provença, que marcam a estrada aqui e ali, sem fechar a alameda). Sem `clumps`, a fila corre a beira
   * inteira.
   */
  hedgerows?: {
    geo: TreeGeo;
    colors: string[];
    along: 'agua' | 'via';
    chance: number;
    gap?: number;
    scale?: number;
    both?: boolean;
    clumps?: { trees: [number, number]; pause: [number, number] };
  }[];
  /** A árvore da praça (onda 4 do estudo): uma árvore grande ao lado do poço, na peça de vila com pracinha (a tília, o plátano, o olmo). */
  squareTree?: { geo: TreeGeo; colors: string[]; scale?: number };
  /**
   * Pomar em grade (onda 4 do estudo): com chance `chance` por peça, um setor de prado ao lado da vila ou da lavoura da mesma peça
   * vira pomar, árvores baixas de `geo` (`scale`, padrão 0,62) em fileiras retas a cada `pitch` (padrão 0,18), viradas para a borda do
   * setor. O passo é maior que a copa: com as copas coladas o pomar lia como um capão de mata. A macieira holandesa, alpina e da Nova
   * Inglaterra, a laranjeira mineira, o olival provençal, o damasqueiro da Capadócia, o tamareiral do Nilo. Gerador à parte, depois
   * das fileiras e da árvore da praça: o resto da peça não muda.
   */
  orchard?: { geo: TreeGeo; colors: string[]; chance: number; pitch?: number; scale?: number };
  trunk: string;
  /** Força (0 a 1) dos tufos de folha na copa vista de longe: claro e escuro dentro da copa e a base mais fechada (`decoMaterial`). Ausente = copa lisa. */
  leafClumps?: number;
  treesPerSector: [number, number];
  /**
   * Mata em fileiras: as árvores de uma peça de floresta se alinham em 2 ou 3 fileiras retas e paralelas (alamedas e
   * cortinados de pôlder), em vez de se espalharem. Omitir = espalhadas, como sempre foram.
   */
  forestRows?: boolean;

  // --- vila
  houses: HouseKind[];
  /** A família das casas de perto no passeio na rua (`kits/casasDaRua.ts`). Omitir = as mesmas do mapa. */
  streetHouses?: StreetHousesStyle;
  /** Máximo de casas adicionais nas esquinas livres ao redor do marco central. */
  cornerHomes?: number;
  landmark: Landmark;
  /**
   * Outros marcos do tema, além do `landmark`: cada peça com marco sorteia um pela própria semente (gerador à parte, o resto da
   * peça não muda), com o `landmark` valendo o peso que sobra até 1. O marco da era continua sendo o `landmark`. Lote `landmark:<i>`.
   */
  landmarks?: { kind: Landmark; weight: number; colors: [string, string, string] }[];
  /** Tamanho do marco sobre o padrão (1). O moinho de cidade e a torre de igreja passam das casas. */
  landmarkScale?: number;
  /**
   * Marco do miolo da vila (A6), quando não é o mais alto do tema: o centro que o ateliê da A7 desenhou para a paisagem. Tem de ser o
   * `landmark` ou um dos `landmarks`. Sem ele, o miolo leva o marco mais alto.
   */
  coreMark?: Landmark;
  /** Chance de uma peça com 3+ setores de vila ganhar o marco no centro. */
  landmarkChance: number;
  /** Paleta do marco: [parede, telhado, detalhe]. */
  landmarkColors: [string, string, string];
  /** Cor das janelas (de dia) e do brilho à noite. */
  window: string;
  mill: MillStyle;
  /**
   * Moinho de grão movido a água: onde a peça da interação vila + plantação tem rio (com caminho, não lago), o moinho vira uma casa
   * (cores do marco) encostada na margem, com a roda grande girando na corrente (`mill:water` e `wheel:mill`). Sem rio na peça vale `mill`.
   * Omitir = só o `mill` de sempre. Não gasta o gerador da peça.
   */
  millByWater?: true;
  /** Portal sobre a estrada onde ela encosta na vila: [estrutura, topo]. Omitir = sem portal. Atalho de `gates` com um estilo só. */
  gate?: { style: GateStyle; colors: [string, string] };
  /**
   * Vários estilos de portal no mesmo tema (torii e paifang convivem): cada peça com portal sorteia um pela semente dela
   * (sem gastar o gerador da peça). Omitir = vale `gate`.
   */
  gates?: { style: GateStyle; colors: [string, string] }[];
  /** Construção do fim de linha no lugar do kit genérico `station`. Omitir = a `station` de sempre. Sem sorteio; cores do tema (`houses[0]`, `houses[1]`, `rock`, `trunk`, `window`). */
  terminus?: TerminusStyle;
  /**
   * Peças de época: o desenho do lugar para o que era igual em todos os temas. Só aparência, sem mexer no sorteio do resto da peça. A parada
   * (`station`) vale na estrada; onde a via é de trilho fica a plataforma. Omitir uma peça = a de sempre. `?epoca=base` volta.
   */
  epoch?: Partial<Record<EpochPiece, EpochChoice>>;
  /** Casa especial com jardim, água e as plantas do lugar no meio de algumas peças de vila (`core/gardens.ts` diz quais). */
  jardim?: GardenKit;
  /** Plataforma da parada com o desenho do lugar, onde a via é de trilho. Omitir = a laje com cobertura chata. */
  platform?: PlatformLook;
  /** Paiol da lavoura na beira da estrada, no lugar do silo de aduelas (fim do século XIX). Omitir = o silo. `barro` troca também o celeiro da interação (`mill: 'granary'`). */
  store?: StoreStyle;
  /** Colmeias da interação de antes da caixa de quadros. Omitir = caixas pintadas e cortiços. */
  hives?: HiveStyle;
  /** `false` = terra sem roda d'água: a casa da margem fica, sem a roda. */
  waterwheels?: boolean;
  /** `false` = água fria demais para vitórias-régias. */
  lilies?: boolean;
  /** Ponte sobre rio de 2 bordas com vila numa margem: [estrutura, detalhe]. Omitir = sem ponte. */
  bridge?: { style: BridgeStyle; colors: [string, string] };

  // --- plantação e prado
  crops: CropKind[];
  /**
   * Campo em faixas contínuas que atravessam as peças: a primeira cultura de estilo `tulip` (Holanda, faixas de cor) ou
   * `lavender` (Provença, fileiras de lavanda) vira o campo inteiro (`bandCrop` em `lib.ts`). Sem uma delas, nada.
   */
  tulipFields?: boolean;
  /**
   * Fileiras da lavoura pintadas no chão (`U.fieldRows`), no rumo das plantas da peça: leiras claras e sulcos escuros a cada `pitch`
   * (padrão 0,15), com força `depth` (0 a 1), em eitos de tom alternado. Sem elas a lavoura vista de longe é uma mancha borrada. Não
   * vale com `tulipFields`, `paddyFields` nem `iceFields`, que usam o mesmo alfa. Sem geometria.
   */
  fieldRows?: { depth: number; pitch?: number };
  /**
   * Arrozal alagado no campo grande (pedido do Roger em 04/12/2026: a lavoura do Oriente como a dos outros temas, sem patamares
   * nem lâminas soltas): a peça cuja lavoura é de arroz de lâmina (`rice` sem `dry`) leva a água no PRÓPRIO chão, desenhada pelo
   * material (`U.paddyField`): o chão do campo vira `water` (fosco de longe, com o brilho do céu pela rugosidade baixa) e as
   * taipas são fios de `bund` numa grade do mundo, a `pitch` (padrão 0,34) por talhão, que atravessam as emendas. Sem geometria.
   * `life` é a vida do arrozal, como em `terraces.paddy`: quem planta e a garça no alagado, o varal de secagem no maduro.
   * `steps` (pedido do Roger em 25/12/2026): na encosta o arrozal vira patamares em curva de nível; no plano, segue o campo alagado.
   */
  paddyFields?: {
    water: string;
    bund: string;
    pitch?: number;
    life?: PaddyLife;
    /** Patamares na encosta, só em campo largo (`stepSeams`). As cores: a terra do barranco, o capim que o cobre e o topo da taipa. */
    steps?: { bank: string; grass: string; bund: string };
  };
  /**
   * Lago congelado no campo grande (pedido do Roger em 05/12/2026: a lâmina plana do `glaze` aparecia em lóbulos azuis de piscina
   * onde o chão curvo descia, e os buracos de pesca carimbavam o lago inteiro): a peça cuja lavoura é `icefield` leva o gelo no
   * PRÓPRIO chão, desenhado pelo material (`U.iceField`): gelo limpo e escuro (`deep`) e leitoso (`milk`) em manchas largas do
   * mundo, rachaduras finas e línguas de neve soprada (`snow`) no rumo do vento, tudo contínuo de peça em peça e sem lâmina. Os
   * buracos de pesca são poucos (`holes` é a chance de um talhão sem tenda ganhar um, com o pescador ao lado) e ficam em volta das
   * tendas. Sem o campo, o lago de antes (`glaze`, `rim` e o buraco em cada planta).
   */
  iceFields?: { deep: string; milk: string; snow: string; shore?: string; holes?: number };
  /** As cores do gelo de antes da segunda rodada (`?lago=base`). */
  lakeBefore?: Partial<Theme>;
  /**
   * Armazém do cultivo desenvolvido, com paleta [parede, cobertura, detalhe]; o anexo do quintal (`kits/anexos.ts`) segue o mesmo estilo. `bergerie` é o aprisco de pedra do mas provençal,
   * `gambrel` o celeiro vermelho de telhado de duas inclinações da Nova Inglaterra e `ahir` o depósito escavado num morrote de
   * tufo da Capadócia (paleta [tufo, madeira, pedra escura]).
   */
  barn: { style: 'schuur' | 'silos' | 'kura' | 'paiol' | 'stabbur' | 'stolp' | 'fenil' | 'bergerie' | 'gambrel' | 'ahir'; colors: [string, string, string] };
  /**
   * Sítios de lavoura (opcional, só paisagem): a peça com 2 ou mais bordas de plantação ganha, com chance `chance`, uma construção de
   * fazenda dentro da plantação, escolhida pelo que a peça toca: caixa-d'água com rio, curral com bichos com prado, carroça com estrada,
   * sede com vila; senão silo ou celeiro. Peça com 4 ou mais bordas de plantação pode ganhar uma segunda (`second`). Cada construção
   * tem um aldeão trabalhando ao lado. Gerador à parte: o resto da peça não muda. Sem o campo, nada.
   */
  farmstead?: { chance: number; second?: number };
  grass: string[];
  bush: string[];
  flowers: string[];
  /**
   * Sub-bosque com forma por tema (estudo da vegetação, onda 3): o arbusto, o capim, a flor, a planta de margem e a planta d'água
   * deixam de ser os mesmos em todo tema. Cada lugar é opcional (omitido = a forma de sempre) e continua no mesmo lote, então trocar
   * a forma não custa draw call. As cores seguem vindo de `bush`, `grass`, `flowers` e `lily`; aqui só entram as cores fixas da forma:
   * `bushAccent` (a flor do `bloom`, a espiga do `sumac`), `reedHead` (a espiga da taboa, o penacho do papiro, a palha do caniço
   * seco) e `lilyFlower` (a flor do lótus).
   */
  undergrowth?: { bush?: BushGeo; bushAccent?: string; grass?: GrassGeo; flower?: FlowerGeo; reed?: ReedGeo; reedHead?: string; lily?: LilyGeo; lilyFlower?: string };
  rock: string;
  /** Jazida no prado: cor do minério e chance por setor; com vila encostada na peça, vira mina. Omitir = sem jazidas. */
  ore?: { color: string; chance: number };
  /** Cor das frutas dos arbustos do prado (6% por setor). Omitir = sem frutas. */
  berry?: string;
  animals: { kind: AnimalKind; colors: string[]; coat?: 'friesian' };
  /**
   * Fauna extra: 2 a 3 espécies que aparecem por peça (gerador à parte da semente, então as peças dos temas sem `fauna`
   * ficam como sempre foram), andam pelo mesmo passeio dos `animals` e respeitam a hora do dia e o lugar (`FaunaSpec`).
   */
  fauna?: FaunaSpec[];
  /**
   * Peças de chão do prado (cupinzeiros, formigueiros...): tufos de 1 a 3 do kit, por um gerador à parte da semente da
   * peça (as peças dos temas sem `groundKits` ficam como sempre foram). A cor da instância tinge o kit.
   */
  groundKits?: { kit: GroundKit; chance: number; colors: string[]; count?: [number, number] }[];
  /** Detalhes vivos: enfeites de vila, gente no campo e na margem, rebanho no pasto (`ThemeDetails`). */
  details?: ThemeDetails;
  /**
   * Bandos do céu no lugar dos pássaros escuros de sempre (os bandos que dão voltas sobre o tabuleiro): o kit e as
   * cores [corpo, asa, ponta da asa]; `n` é o tamanho do bando (padrão: o do jeito de voar da ave, `SKY_STYLE` em `life.ts`;
   * araras voam em pares, 2 a 4). As aves do lugar se recolhem à noite.
   */
  skyBirds?: { kit: SkyBirdKit; colors: [string, string, string]; n?: [number, number] };
  /** O que o estudo das aves (dezembro de 2026) acrescentou ao tema: `?aves=base` tira esses campos, para capturas antes e depois. */
  birdsAdded?: ('migration' | 'skyBirds')[];
  /**
   * Balões de ar quente à deriva sobre o tabuleiro (kit `balloon`, `kits/capadocia.ts`): de dia e na hora dourada, todos
   * no mesmo vento, devagar, e somem à noite. `colors` são as cores dos gomos (uma por balão, em rodízio); `n` é quantos
   * (padrão 3 a 5). Só aparência: andam pelo `dt` do mundo, fora do save e do replay.
   */
  balloons?: { colors: string[]; n?: [number, number] };
  /**
   * Aves de arribação: de tempos em tempos (`every` segundos, padrão 50, com sorteio em volta) um bando grande em V atravessa o
   * céu de um lado do tabuleiro ao outro, em linha reta e alto, de dia e na hora dourada (kit `migrant`, `kits/aves.ts`).
   * `colors` = [corpo, pescoço ou rêmiges, bico e pernas ou mancha], como em `migrantGeometry`; `n` é o tamanho do bando
   * (padrão 7 a 11). Só aparência: anda pelo `dt` do mundo, com sorteio passageiro, fora do save e do replay.
   */
  migration?: { kit: MigrantKit; colors: [string, string, string]; n?: [number, number]; every?: number };
  /**
   * Degraus nas parcelas de plantação: cada parcela vira 2 ou 3 patamares concêntricos baixos, com mureta, e as plantas
   * sobem com eles. A borda da peça fica na altura 0 (a emenda com a vizinha não muda). `styles` limita às culturas
   * listadas (omitir = todas). A parcela cresce em altura até `levels` × 0,012.
   */
  terraces?: {
    levels: number;
    styles?: CropStyle[];
    /** Multiplica a altura de cada patamar e do beiral (padrão 1 = 12 mm por degrau; o arrozal oriental sobe mais para o degrau ler de longe). */
    rise?: number;
    /**
     * Curvas de nível: em vez de anéis concêntricos, a parcela vira 2 ou 3 faixas largas e contínuas, paralelas a uma
     * direção sorteada pela peça (e levemente curvas), cada uma com uma mureta fina de terra na frente e as fileiras
     * seguindo a curva. A faixa sobe de frente para o fundo; o miolo fica longe da borda da peça. Padrão: desligado.
     */
    contour?: boolean;
    /**
     * Só com `contour`: lâmina d'água rasa sobre cada patamar das culturas `rice` (menos as `dry`), no material da água
     * (reflexo do céu, brilho do sol, cáusticas), com o arroz saindo dela. Padrão: desligado.
     */
    flooded?: boolean;
    /**
     * Vida no arrozal em curvas de nível (só aparência, gerador à parte): `planter` é a chance de uma parcela alagada ganhar alguém
     * plantando, curvado na lâmina (`folk:plant`); `heron` põe uma garça parada na água (`wade:heron`, que vira a cabeça devagar);
     * `racks` ([madeira, palha]) faz das culturas `dry` uma colheita: um patamar já cortado, em restolho, com o varal de secagem
     * (`hazakake`) e quem colhe ao lado. `?arrozal=base` desliga tudo isto (e o resto do polimento do arrozal); `?arrozal=patamar` o mantém. No campo grande alagado, a vida vem de `paddyFields.life`.
     */
    paddy?: PaddyLife;
  };
  /**
   * Comporta entre arrozais (Terraços do Oriente): onde uma borda de plantação encaixa noutra de plantação e as duas casas estão
   * em platôs de níveis diferentes (`relief.levels`), a peça de cima abre uma comporta na taipa da aba da emenda e um fio de água
   * desce o paredão até a aba da peça de baixo, que alaga e ganha espuma no pé. As duas abas ganham lâmina d'água (reflexo do céu).
   * Cada lado sai só dos dois níveis, então a emenda é a mesma em qualquer ordem de jogada. Só aparência: sem regra nem save.
   * `colors` = [postes e travessa, prancha da comporta]; `glaze` = cor do leito sob a lâmina das abas (padrão: a terra do arrozal).
   */
  sluice?: { colors: [string, string]; glaze?: string };
  /**
   * Cordada (Chamonix): onde uma borda de vila encosta numa borda de prado, mata ou vila de uma peça com serra (`relief.style: 'serra'`), a
   * serra ganha um marco de pedras no alto do ombro virado para a vila, e quando o encontro acontece numa jogada, dois montanhistas
   * presos a uma corda saem de um chalé e sobem até o marco pela face da serra (os pés seguem as facetas da malha). O marco fica; a
   * subida é passageira. Cada encontro sai só das duas bordas, então o resultado é o mesmo em qualquer ordem. Só aparência.
   * `colors` = [casaco do guia da frente, casaco do segundo, corda]; `cairn` = cor das pedras do marco.
   */
  ascent?: { colors: [string, string, string]; cairn: string };
  /**
   * Chão pela distância ao rio (várzea): o prado e a plantação perto da água ganham a cor `color`, e a cor volta ao normal
   * a `reach` unidades do rio (1,7 ≈ uma peça de ponta a ponta). Vem de um mapa de distância (render/riverMap.ts) lido pelo
   * shader do chão, então não importa a ordem das peças: um rio posto depois também fertiliza o campo que já estava lá.
   */
  floodplain?: { reach: number; color: string; /** Quanto da cor a lavoura leva (1 = tanto quanto o prado). */ field?: number };
  /**
   * Irrigação (Egito): o shaduf na margem de todo campo que toca o rio. Os canais de água que cortavam as parcelas saíram em
   * 05/12/2026 (pedido do Roger: liam como faixas chapadas cor de piscina sobre a lavoura).
   */
  irrigation?: boolean;
  /** Efeito de céu: 'aurora' = cortina boreal verde e violeta animada por `U.time`, só à noite: refletida no mar (`surround: 'mar'`), como brilho no fundo da névoa e na cúpula do céu quando o horizonte entra na tela (câmera baixa). O nível Baixo não a desenha. */
  skyFx?: 'aurora';
  /** Sons de ambiente do tema (aves, sapos, grilos, cigarras, vento, gelo, sinos, água), sintetizados. */
  ambience?: AmbienceSpec[];
  /** Easter eggs do tema (src/core/eggs.ts): gatilhos puros (peças, grupo, bordas, sorte, hora, data) e efeitos (kit, evento, céu, som). */
  eggs?: EggSpec[];
  // --- água
  boat: BoatKind;
  /** [casco, vela/detalhe]. */
  boatColors: [string, string];
  /**
   * Barca de passageiros puxada a cavalo (tabuleiro vivo, leva 3): os canais que passam por vila ganham o caminho de sirga numa margem
   * (`core/towpath.ts`) e a barca anda por eles. [casco, faixa da borda, toldo].
   */
  towboat?: [string, string, string];
  /** Ofícios em cadeia (tabuleiro vivo, leva 3): a carga que sai do trabalho para a oficina e dali, de carrinho, para a feira. */
  trades?: Trade[];
  /**
   * Cortejo (tabuleiro vivo, leva 3): sai de um templo (`landmark`) ou do Centro, vai em fila até a margem do rio, para e volta (`parade.ts`).
   * `barca` = a barca sagrada nos ombros dos sacerdotes; `linen` = a cor da roupa deles e de quem leva as oferendas.
   */
  parade?: { kind: 'barca'; linen: string[] };
  /**
   * Fila de carga (tabuleiro vivo, leva 3): em cada rede de estrada, até três no mapa, anda uma, com o guia na frente, `beasts` animais
   * carregados (mín, máx; menos na rede curta) e quem fecha a fila atrás (`kits/tropa.ts`). `mulas` = a tropa de mulas, da madrinha ao
   * arrieiro; `camelos` = a caravana da Rota da Seda, de camelos atrás de um jumento; `daimio` = o cortejo do senhor a caminho de Edo, em que cada
   * lugar são dois homens a pé, ou o palanquim; `renas` = a fila dos sámi, uma rena e um trenó de cada vez. `coats` = os pelos (no
   * cortejo, os quimonos).
   */
  drove?: { kind: 'mulas' | 'camelos' | 'daimio' | 'renas'; beasts: [number, number]; coats: string[] };
  /**
   * A ferrovia que chega (`core/railway.ts`, só aparência): da era `era` em diante, a rede de estrada com `min[0]` peças ou mais
   * (`min[1]` na era seguinte) vira trilho, com
   * o trem `train` no lugar da carroça. `bed`, `rail` e `sleeper` = lastro, trilho e dormente; `colors` = a locomotiva (caldeira e destaque)
   * e o carro de passageiros; `depot` = parede, madeira e telhado da estação.
   */
  railway?: { era: number; min: number[]; train: TrainStyle; bed: string; rail: string; sleeper: string; colors: [string, string, string]; depot: [string, string, string] };
  /**
   * Rebanho em festa (tabuleiro vivo, leva 3): um dos rebanhos que andam de prado em prado vai enfeitado, um por vez no mapa (`fete.ts`,
   * `kits/desalpe.ts`, `kits/transumancia.ts`). `desalpe` = a descida do alpe, com a vaca-guia de coroa de flores e sino grande;
   * `transumancia` = a subida das ovelhas, com os bodes de chocalho, os carneiros de pompom e o burro dos cordeiros;
   * `perus` = o bando tocado para o mercado, com o peru velho de sino e o cavalo do milho; `coats` = o pelo do rebanho.
   */
  fete?: { kind: FeteKind; coats: string[] };
  lily: string;

  // --- efeitos e interface
  smoke: string;
  /** A terra seca e solta do lugar: a cor do pó que a obra, a peça que pousa e a roda levantam (`looseRoad.ts` a mistura com o chão do ponto). */
  dust: string;
  /** Partículas no ar e sua densidade (1 = padrão). */
  weather: { kind: WeatherKind; colors: [string, string]; density: number };
  /** O clima do lugar, primeiro no botão de clima (sem ele: chuva, neve e sol). */
  ownWeather?: OwnWeather;
  sparkle: string;
  /**
   * Cores da interface. `thread` (opcional) é a linha do pesponto da interface costurada (padrão; `?ui=base` desliga; src/ui/inks.ts):
   * sem ela a linha sai do acento. Deve passar 3:1 sobre o painel do material (tests/inks.ts).
   */
  ui: { accent: string; panel: string; ink: string; soft: string; frame: FrameKind; emblem: EmblemId; thread?: string };
  /** Quadro de fim de partida (atrás de `?quadro`). Ausente = o tema não mostra o botão "Guardar o quadro". */
  quadro?: QuadroSpec;
  /** Gradação de cor do tema na imagem final: matiz puxado nas sombras e nos realces (só o tom conta, não o brilho) e saturação (1 = neutra). */
  grade: { shadow: string; light: string; saturation: number };
  /**
   * Pacote de arte da vista de jogo (A1 da direção de arte, ligado por padrão; `?arte=base` desliga e nada disto vale). Campo ausente = o padrão
   * (`ART_DEFAULT` em `render/arte.ts`), que serve aos temas de mar e aos de pergaminho úmido. A tabela de cor SOMA à gradação de
   * sempre: o `grade` e o `atmos.filter` continuam valendo antes dela, no espaço linear, e a tabela vem depois, já em sRGB.
   */
  art?: ThemeArt;
  /** Atmosfera por cima da hora: bruma, vento e um filtro leve na imagem. */
  atmos?: Atmos;
  /**
   * Relevo decorativo (R1): serras e morros dentro das peças de prado e floresta, sem mudar regra nem
   * replay (só a aparência). `amp` é a quantidade (0 ou omitido = sem relevo, como antes; ~0,6 = cerca
   * de uma em cada três peças elegíveis). Peças com vila, plantação, marco, sítio ou peça especial ficam
   * de fora, e rios e estradas são respeitados. `style`: 'serra' = serras de rocha e morros; 'suave' = só
   * morros gramados; 'terraco', 'falesia' e 'dique' são reservados para as próximas etapas e, por ora,
   * valem como 'suave'. `snow` põe neve nos cumes; `rock` troca a cor da rocha (padrão: `rock` do tema); `crown` põe
   * mata (essa cor, em facetas) no alto da serra em vez de neve: o chapadão de rocha com a mata no topo.
   */
  relief?: {
    amp: number;
    /** 'chamine': chaminés de fada de tufo com chapéu de basalto (Capadócia), no pool `peak`, sem morros. */
    style: 'suave' | 'serra' | 'terraco' | 'falesia' | 'dique' | 'chamine';
    /** Para 'serra', domo costeiro com dois tons de rocha e a cor da mata no pé. */
    granite?: [string, string, string];
    snow?: boolean;
    rock?: string;
    /** Mata (essa cor, em facetas) no alto da serra em vez de neve: o chapadão de rocha com a mata no topo. */
    crown?: string;
    /**
     * Família da serra das peças ('serra' sem `granite`; `render/serra.ts`): 'alpina' (crista longa de vários cumes, com calhas), 'mesa'
     * (chapada de paredão e topo plano), 'cuesta' (crista de calcário, encosta de um lado e paredão do outro), 'velha' (lombadas
     * redondas) e 'pilares' (torres de pedra em tinta). Omitido = o maciço único de antes, que `?macico=base` também traz.
     */
    form?: 'alpina' | 'mesa' | 'cuesta' | 'velha' | 'pilares';
    /** Com `form` e sem `snow`: mata nos topos da serra, em dois tons, com a borda recortada pelo material. */
    canopy?: [string, string];
    /** Cor da rocha de antes de `form`, para `?macico=base`. */
    before?: { rock: string };
    /** Névoa de pintura em tinta no pé das serras: a rocha desbota para esta cor a partir da base (omitir = rocha cheia até o chão). */
    mist?: string;
    /** Serras mais altas e estreitas (multiplica a altura; a largura cai na raiz): picos de tinta. Padrão 1. */
    tall?: number;
    /** Árvores que sobem a encosta (as `geo` da mata do tema); omitir = a mata inteira. Pinheiros nas serras do Oriente. */
    slopeTrees?: TreeGeo[];
    /**
     * Só com 'serra': a parte das peças com relevo que ganha serra de rocha (0 a 1; padrão 0,55); o resto ganha morro. Não gasta
     * sorteio: a peça só troca a serra pelo morro, e o morro que já era morro não muda. O morro cabe onde a serra não cabia, então
     * um valor menor dá mais peças com relevo, nunca menos. O país de morros de mata usa um valor baixo.
     */
    peaks?: number;
    /** Só com 'serra': a serra sorteada numa peça que tem vila não nasce (ao lado das casas ficava menor que a igreja). O morro fica. */
    peaksOutOfTown?: boolean;
    /**
     * O morro do tema: `tall` multiplica a altura (padrão 1) e `trees` é o arvoredo que sobe por ele mesmo, com ou sem borda
     * de mata na peça (padrão 0: sem mata, só moitas, como sempre), com as árvores de `slopeTrees`. Vale para todo morro da peça,
     * de qualquer estilo. Os morros de mata do Oriente.
     */
    knoll?: { tall?: number; trees?: number };
    /**
     * Níveis de altura do tabuleiro (R2): 0 ou omitido = plano (como antes); 1 ou 2 = platôs de até esse nível (`core/relief.ts`,
     * função só da semente), a peça assenta na altura da casa e a parede de rocha (`rock`) desce até o fundo comum.
     * Estrada e trilho descem em rampa até a vizinha mais baixa e o rio cai em cachoeira (`fall`). Só aparência: regras e replay não mudam.
     */
    levels?: 0 | 1 | 2;
    /**
     * Cachoeira (R3) onde o rio passa de uma casa alta para uma mais baixa (só com `levels`): `tint` = cor da água que cai
     * (padrão: a água do tema, mais clara), `foam` = cor das faixas e da espuma da bacia (padrão: branco azulado) e `mist` =
     * cor da névoa do pé da queda (padrão: a da espuma). Tudo opcional.
     */
    fall?: { tint?: string; foam?: string; mist?: string };
    /**
     * Ondulado do relevo suave (D60): altura do alto das colinas largas que a semente espalha pelo tabuleiro (`swellAt` em
     * `core/relief.ts`), com planícies entre elas. Omitido: 0 nos temas com `levels` (os platôs já fazem as colinas) e
     * `SWELL_DEFAULT` (`tileContext.ts`) nos outros. Só aparência.
     */
    swell?: number;
    /** Desnível entre as faixas de lotes da vila nas encostas rasas regionais, em unidades do mundo. */
    villageStep?: number;
    /**
     * Relevo pela altitude (0 a 1; só com `levels`): a serra e o morro da peça crescem com o platô da casa, de 1 - 0,35·crest no
     * fundo do vale (nível 0) a 1 + 0,35·crest no nível 2 (largura e altura). Omitido = o mesmo tamanho em todo nível. Não muda
     * quem tem serra (a peça da pilha e a assentada mostram a mesma coisa) nem gasta sorteio.
     */
    crest?: number;
    /**
     * Cordilheira do entorno (`core/ranges.ts`, `render/rangeLayer.ts`): maciços grandes EM VOLTA do tabuleiro, numa grade da semente,
     * que recuam quando o tabuleiro cresce para perto (o pé nunca entra nas casas vazias da fronteira e nenhum ponto do maciço tapa uma casa nas
     * inclinações do jogo). `height` = altura dos maiores cumes, em unidades do mundo (a peça tem raio 1); `density` = fração das casas
     * da grade com maciço (0 a 1); `spread` = largura da base sobre a altura (padrão 1,1). Andares da montanha, em cota do mundo:
     * `treeline` (fim da mata), `pasture` (fim do pasto) e `snowline` (começo da neve); cores `forest`, `meadow` e `stone` (padrão:
     * a mata e o prado do tema e a rocha do relevo). O pé de cada maciço acompanha o entorno do tema (`surround`): some na névoa do
     * pergaminho, afunda na areia ou entra direto no mar. Só aparência: nada disto entra em regra, save ou replay.
     * `form` é a forma dos maciços (`core/massif.ts`; padrão `serra`): `serra` (cristas e grotas), `domo` (morros redondos que se
     * encostam), `mesa` (chapada de topo chato com paredão e talude) ou `vulcao` (um cone só, de flancos côncavos). `giant` troca a
     * forma dos maciços mais altos do sorteio (`share`, a fração deles, padrão 0,08) e os faz `scale` vezes maiores (padrão 1,5): o
     * vulcão solitário no horizonte de morros, a serra de rocha acima do mar de morros. `forest2` é uma segunda cor de mata, em
     * manchas largas (a folhagem de outono).
     */
    range?: {
      height: number;
      density: number;
      spread?: number;
      form?: MassifForm;
      giant?: { form: MassifForm; scale?: number; share?: number };
      forest2?: string;
      treeline?: number;
      pasture?: number;
      snowline?: number;
      forest?: string;
      meadow?: string;
      stone?: string;
      /** Quanto a encosta é lisa (0 = facetada, 1 = só a curva do campo; sem o campo, 0,6). */
      soft?: number;
      /** Arvoredo solto no pasto (0 a 1, na cor da mata); sem o campo, pasto liso. */
      copses?: number;
      /** Névoa no pé dos maciços, desta cor, em qualquer entorno (os picos de tinta do Oriente saem da bruma sobre o mar). */
      veil?: string;
      /**
       * No mar e com `veil`: em vez do véu fechado até a linha d'água, o pé volta à cor do mar, com rocha molhada, espuma quebrada e
       * a bruma solta um pouco acima. `?tom=base` volta ao véu.
       */
      shore?: boolean;
    };
    /**
     * Só com 'chamine': a chance (0 a 1) de a peça com relevo ganhar, no lugar das chaminés, um mosteiro escavado na rocha
     * (kit `mosteiro`, `kits/capadocia.ts`: o maciço de tufo com a fachada esculpida), por um sorteio à parte da semente.
     */
    monastery?: number;
  };
  /** Quanto da neve de inverno cobre as parcelas de plantação (1 = tudo, o padrão; 0 = nada). O lago congelado usa um valor baixo: o gelo azul não some sob a neve. */
  fieldSnow?: number;
  /** Neve contida nos telhados (0 a 1; ausente = 0, o véu branco de sempre): no tema que vive no inverno, a cor da telha é que separa a casa da neve. */
  roofSnow?: number;
  /** Trava a paisagem numa estação (0 primavera, 1 verão, 2 outono, 3 inverno). A pontuação usa `rules.seasonLock`. */
  season?: 0 | 1 | 2 | 3;
  /**
   * Estação com cara própria (estudo da vegetação): por estação (0 a 3), o nome que o jogo mostra, quanta neve cai (padrão: 1 no
   * inverno, 0 nas outras), para onde puxam as copas que perdem a folha e para onde puxam o prado e as plantas rasteiras. A
   * estação que tem entrada aqui não leva a tinta padrão das copas (primavera clara, outono ocre), a menos de `std`. Só
   * aparência: a pontuação da estação não muda. Omitir = as quatro estações de sempre (nevava no cerrado).
   */
  seasonLook?: Partial<Record<0 | 1 | 2 | 3, SeasonLook>>;
  /** Lanternas ao longo da estrada, acesas à noite. */
  roadLamps?: boolean;
  /**
   * Luz de rua do tema (estudo da luz, onda 2): o lampião, o braseiro ou a tocha do lugar, com a poça de luz no chão ao pé dele.
   * Um por rua de vila (com chance `lane`, padrão 0,36), um na pracinha, um na beira da água da peça de vila (`bank`, padrão 0,6:
   * é ele que o reflexo da água mostra) e um na estrada da peça de vila, no máximo três por peça; com `roadLamps`, ao longo de toda estrada, no lugar da
   * lanterna comum. `color` tinge o corpo (poste, estaca, pilar ou rocha); o ferro e a chama são do kit. É um enfeite parado
   * (`prop:luz`): não custa draw call e some de longe com os outros, mas a poça fica. Gerador à parte, antes dos detalhes vivos e
   * sem depender da camada nem da encosta: o lampião fica onde está quando o mapa cresce. `?luz=diorama` e `?luz=base` voltam ao de antes.
   */
  streetLight?: { kit: StreetLight; color: string; lane?: number; bank?: number };
  /** Nomes das interações entre bordas neste tema. */
  synergy: { lumber: string; mill: string; pasture: string; apiary: string };
  rules?: Partial<Rules>;
  /** Nomes dos dez níveis da vila (`core/levels.ts`). O 1º, o 3º, o 5º e o 7º abrem uma era e dão o nome dela. Sem isto, os de `levelNames`. */
  levels?: readonly string[];
  /** Nomes próprios do tema para as cartas da virada de era (src/core/blessings.ts). */
  blessingNames?: Partial<Record<BlessingId, string>>;
  /**
   * `false` = as casas não mudam com a era (módulos pré-fabricados não começam como taipa e palha). Com `early`, só a primeira
   * era muda (a cabana do começo) e da segunda em diante as casas são as do tema.
   */
  eraHouses?: false;
  /** A bandeira do lugar e da época: Centro, marco da era, remate da maravilha, barcos e telhados. Ausente = a flâmula lisa. */
  flag?: FlagStyle;
  /** `false` = sem a flâmula no telhado dos sobrados da última era (bandeira em casa não é de todo lugar). */
  pennants?: false;
  /**
   * A arquitetura do tema de antes do estudo de dezembro de 2026 (docs/propostas/arquitetura/): o que `?arquitetura=base`
   * põe de volta, para capturas antes e depois com o mesmo build. Só os campos que o estudo mudou (no tema redesenhado por
   * inteiro, como os Alpes, também o nome, a paleta e as eras).
   */
  archBefore?: Partial<Omit<Theme, 'id' | 'archBefore'>>;
  /** O arrozal em patamares de antes do campo grande alagado (`paddyFields`): `?arrozal=base` e `?arrozal=patamar` o põem de volta. */
  arrozalBefore?: Partial<Pick<Theme, 'terraces' | 'paddyFields' | 'crops'>>;
  /** O lago congelado de antes do gelo no chão (`iceFields`) e a moita de antes: `?gelo=base` os põe de volta. */
  iceBefore?: Partial<Pick<Theme, 'iceFields' | 'bush' | 'undergrowth'>>;
  /**
   * A primeira era do tema, no lugar da taipa e palha de todos: o tom que multiplica a parede, o telhado que toma o lugar dos
   * telhados trabalhados, o acabamento (e a cor dele) e a escala. Omitir = taipa clara e palha em meio cilindro, sem acabamento.
   */
  early?: { tone?: string; roof?: RoofStyle; trim?: string; trimStyle?: TrimStyle; scale?: number };
  /**
   * Casas em fileira (a casa de canal): as casas extras de cada rua encostam na casa dominante, parede com parede e na mesma
   * linha de fachada, todas de frente para a rua, e podem ser dos tipos altos. `scale` é o tamanho delas sobre o da dominante
   * [mínimo, máximo] e `extra`, quantas a mais por rua. Omitir = casas soltas, como sempre. Só implantação (`tileBuilder`).
   */
  rows?: { scale: [number, number]; extra?: number };
  /** Remate do Centro da vila na última era (padrão: 'spire'); 'waag' troca as quatro eras do Centro. */
  center?: CenterCrown;
  /**
   * Tamanho do Centro da vila sobre o padrão (1): o prédio da praça passa das casas em volta. A praça, a reserva de chão da peça
   * inicial e o anel dos monumentos crescem junto. Só aparência.
   */
  centerScale?: number;
  /**
   * Maravilha da última era: nome, forma, cores [principal, telhado, detalhe] e andares (pagode). `span` faz dela uma maravilha de
   * paisagem: a regra é a mesma (o canteiro é uma peça e a obra cresce uma etapa por jogada), mas o desenho sai do canteiro e passa
   * pelas peças vizinhas mais velhas, escolhidas pelo terreno (`core/wonderSpan.ts`). `'viaduto'`: o viaduto atravessa o vale até a
   * rocha da ponta, onde a via entra num túnel, com a estação no canteiro e o trem indo e vindo (Alpes). `'muralha'`: o kit `core`
   * fica no canteiro e, ao lado dele, nasce uma segunda obra em outro ponto do mapa, a muralha com a passagem fortificada num vale e
   * os braços pelos altos das peças mais velhas, que continua crescendo pelas peças postas depois junto das pontas (Oriente; cores
   * em `spanColors`: [tijolo, telha, laca]). Sem o campo, o kit `core` no canteiro, como sempre (`?maravilha=base` o devolve).
   */
  wonder?: { name: string; core: WonderCore; colors: [string, string, string]; stories?: number; span?: 'viaduto' | 'muralha'; spanColors?: [string, string, string] };
  /** Escala da música (semitons a partir da tônica, em ordem) e timbre da melodia; a fanfarra de era também usa. */
  music?: { scale: number[]; timbre: MusicTimbre };
  /** Aldeões: cor da pele, chapéu e cor do chapéu (padrão: sem chapéu). A camisa usa as cores dos telhados. */
  folk?: { skin: string; hat: HatStyle; hatColor: string; /** A roupa vista de perto, no passeio na rua (`kits/genteDeRua.ts`). */ dress?: FolkDress };
  ruleNote?: string;
}

/** Portais do tema: `gates` se houver, senão o `gate` sozinho, senão nenhum. */
export const gatesOf = (t: Pick<Theme, 'gate' | 'gates'>) => t.gates ?? (t.gate ? [t.gate] : []);
