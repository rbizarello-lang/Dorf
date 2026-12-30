import { T } from '../core/tiles';
import type { HouseKind, Theme } from './types';

// Holanda Dourada: o tema padrão e o modelo histórico dos demais (pôlderes, canais, moinhos e tulipas, século XVII).
// T1 (rodada 3): terra ganha da água, plana e medida a régua. A Estrada é um dique (aterro gramado com caminho de tijolo),
// o Bosque é alameda de álamos em fileira reta, as casas ganham empenas de sino e de pescoço, o canal é turvo e o barco é
// o tjalk. Luz de Vermeer: sombras frias e realces âmbar. Chuva fina pelo clima tocável (sem pólen no ar).

/** As casas de antes do estudo da arquitetura (`?arquitetura=base`, docs/propostas/arquitetura/). */
const HOUSES_BEFORE: HouseKind[] = [
    // Casas de empena: tijolo vermelho e alaranjado, creme e arenito; o preto-alcatroado fica nos celeiros (anexos).
    // Telhados em famílias de terracota e ardósia quente; a ardósia se concentra nas casas de canal.
    // A empena escalonada é a principal; a de pescoço e a de sino são as das ruas ricas do canal.
    { weight: 0.3, body: 'tall', roof: 'stepgable', walls: ['#d8a888', '#e8dcc4', '#c66a44', '#a85a3c', '#9a4a32', '#f1e6d2', '#e2c9a8'], roofs: ['#a94f34', '#b65b3d', '#87422f', '#74402f', '#9c6548'], trim: '#f1e6d2', chimney: true },
    { weight: 0.2, body: 'tall', roof: 'neck', walls: ['#e8dcc4', '#d8a888', '#c66a44', '#e2c9a8', '#a85a3c', '#f1e6d2'], roofs: ['#6b6560', '#585755', '#8e4935', '#a45438'], trim: '#f1e6d2', chimney: true },
    { weight: 0.14, body: 'tall', roof: 'bell', walls: ['#c66a44', '#b8643e', '#d8a888', '#a85a3c', '#e2c9a8', '#9a4a32'], roofs: ['#675e56', '#7b4434', '#a2563b', '#594f49'], trim: '#e4d8bc', chimney: true },
    { weight: 0.28, body: 'cottage', roof: 'gable', walls: ['#f1e6d2', '#e8dcc4', '#d99a74', '#c66a44', '#b0563a', '#fbf3e6'], roofs: ['#aa5338', '#995036', '#bd704b', '#85432f'], trim: '#f1e6d2', chimney: true },
    { weight: 0.1, body: 'tall', roof: 'steep', walls: ['#d8a888', '#e8dcc4', '#c66a44', '#a85a3c', '#9a4a32', '#f1e6d2', '#e2c9a8'], roofs: ['#a94f34', '#b65b3d', '#87422f', '#74402f', '#9c6548'], trim: '#f1e6d2', chimney: true, minor: true },
    { weight: 0.08, body: 'annex', roof: 'gable', walls: ['#2f2a28', '#3e3530', '#4a3a30', '#e8dcc4', '#c66a44'], roofs: ['#975037', '#7e4130', '#685b4f'], trim: '#f1e6d2', chimney: true, minor: true },
];

/** O que o inverno da Holanda muda no tabuleiro; a luz e a neve soprada entram no tema (`?tom=base` fica só com isto). */
const WINTER = { leaf: { color: '#6e5c4a', amount: 0.72, share: 0.85 }, ground: { color: '#a8a27a', amount: 0.3 }, fieldRest: '#bba272' };

export const holanda: Theme = {
  id: 'holanda',
  name: 'Holanda Dourada',
  era: 'Países Baixos · século XVII',
  period: 'moderna',
  tagline: 'Pôlderes, canais, moinhos de vento e faixas de tulipas.',
  terrainNames: ['Pôlder', 'Alameda', 'Tulipas', 'Aldeia', 'Canal', 'Dique'],
  terrainColors: ['#7da64e', '#4f7a3a', '#e63946', '#9a4a32', '#5f8f93', '#a8744e'],
  bg: '#d3cdc3',
  voidFill: '#dbd5cb',
  voidLine: '#ebe6de',
  surround: 'mar',
  sun: '#fff3dc',
  sunIntensity: 2.2,
  sunDir: [-0.6, 0.9, 0.4],
  hemiSky: '#eef3f8',
  hemiGround: '#7e8a6a',
  hemiIntensity: 1.4,
  ground: ['#7da64e', '#5b8a44', '#7a6a48', '#d2c5aa', '#7da64e', '#7da64e'],
  groundBefore: ['#7da64e', '#5b8a44', '#7a6a48', '#a89a86', '#7da64e', '#7da64e'],
  side: '#6e5a48',
  sideDark: '#3c3028',
  water: '#5f8f93',
  bank: '#a2b772',
  road: 'dike',
  roadBed: '#b0644a',
  roadDetail: '#7a4636',
  // O caminho do dique em klinker, o tijolo duro do Reno e do IJssel, do ocre ao arroxeado. Vermelho liso com riscos, não se lia de que era feito.
  roadLook: { kind: 'klinker', bed: '#b28c62', alt: '#83584a', detail: '#5d4a3e' },
  sleeper: '#5a4a3e',
  vehicle: 'cart',
  terminus: 'dikeinn',
  epoch: { station: { kit: 'pedagio' }, ruin: { kit: 'muralha-tijolo' }, watermill: { kit: 'wipmolen', both: true } },
  store: 'hooiberg',
  hives: 'palha',
  vehicleColors: ['#6a4a34', '#c9a24a'],
  forest: [
    // Pôlder do século XVII (estudo da vegetação): a alameda é de amieiros desramados, como a de Middelharnis (Hobbema,
    // 1689), e as valas têm salgueiros de talhadia alta (knotwilg). O álamo em coluna e o salgueiro-chorão só chegaram ao
    // norte da Europa no século XVIII. Cada fileira da peça é de uma espécie só (`forestRows`): o peso é o da fileira.
    { geo: 'alder', weight: 0.36, colors: ['#3a7a4e', '#2f6e48', '#437f50'] },
    { geo: 'pollard', weight: 0.2, colors: ['#8fa878', '#9db386', '#839c6c'], near: 'agua' },
    // Carvalho dos bosques e das quintas; olmo e tília (copa gorda e escura) das praças e dos canais; bétula das areias.
    { geo: 'oak', weight: 0.16, colors: ['#2f7a52', '#3a8454', '#2b6e4e'] },
    { geo: 'puff', weight: 0.2, colors: ['#245a4a', '#2d6a50', '#356f4c'] },
    { geo: 'birch', weight: 0.06, colors: ['#5f8f52', '#6c9d5a'] },
    { geo: 'puff', weight: 0.02, colors: ['#c9803a', '#b8553a'] },
  ],
  // A vegetação de antes do estudo (docs/propostas/vegetacao/): `?vegetacao=base` a devolve.
  floraBefore: {
    forest: [
      { geo: 'poplar', weight: 0.42, colors: ['#3a7a4e', '#2f6e48', '#437f50'] },
      { geo: 'poplar', weight: 0.14, colors: ['#5f8f52', '#6c9d5a'] },
      { geo: 'willow', weight: 0.12, colors: ['#5f8a4a', '#6d9852'] },
      { geo: 'oak', weight: 0.14, colors: ['#2f7a52', '#3a8454', '#2b6e4e'] },
      { geo: 'puff', weight: 0.1, colors: ['#245a4a', '#2d6a50'] },
      { geo: 'birch', weight: 0.06, colors: ['#5f8f52', '#6c9d5a'] },
      { geo: 'puff', weight: 0.02, colors: ['#c9803a', '#b8553a'] },
    ],
  },
  forestRows: true,
  trunk: '#5a4232',
  treesPerSector: [4, 7],
  streetHouses: 'holandesas',
  houses: [
    // Casas de canal de tijolo (`tijolo`: cordões de arenito, janela de cruzeta, porta verde-escura), com uma fachada de
    // arenito de vez em quando; a casa baixa do campo é caiada ou de tijolo; o celeiro (anexo) é de tábua preta ou verde, do Zaan.
    // Telhados em famílias de terracota e ardósia quente; a ardósia se concentra nas casas de canal.
    // A empena pela época (`roofAt`): a escalonada é a da Vila mercante (c. 1600 a 1655), a de pescoço chega com a Cidade das
    // guildas (1640 em diante) e a de sino só no Século de Ouro (1660 em diante); antes disso esses tipos são a escalonada e a
    // de bico. A de bico (`spout`) é a do armazém de canal, em todas as eras.
    { weight: 0.3, body: 'tall', roof: 'stepgable', walls: ['#a85a3c', '#9a4a32', '#b8643e', '#8e4630', '#c66a44', '#7e4034', '#e2c9a8'], roofs: ['#a94f34', '#b65b3d', '#87422f', '#74402f', '#9c6548'], trim: '#f1e6d2', trimStyle: 'tijolo', door: '#263a2e', chimney: true },
    { weight: 0.2, body: 'tall', roof: 'neck', roofAt: { 1: 'spout' }, walls: ['#a85a3c', '#9a4a32', '#8e4630', '#b8643e', '#7e4034', '#e8dcc4'], roofs: ['#6b6560', '#585755', '#8e4935', '#a45438'], trim: '#f1e6d2', trimStyle: 'tijolo', door: '#263a2e', chimney: true },
    { weight: 0.14, body: 'tall', roof: 'bell', roofAt: { 1: 'stepgable', 2: 'neck' }, walls: ['#c66a44', '#b8643e', '#a85a3c', '#9a4a32', '#8e4630', '#e2c9a8'], roofs: ['#675e56', '#7b4434', '#a2563b', '#594f49'], trim: '#e4d8bc', trimStyle: 'tijolo', door: '#263a2e', chimney: true },
    { weight: 0.28, body: 'cottage', roof: 'gable', walls: ['#f1e6d2', '#e8dcc4', '#d99a74', '#c66a44', '#b0563a', '#fbf3e6'], roofs: ['#aa5338', '#995036', '#bd704b', '#85432f'], trim: '#f1e6d2', trimStyle: 'tijolo', chimney: true },
    { weight: 0.1, body: 'tall', roof: 'spout', walls: ['#8e4630', '#7e4034', '#9a4a32', '#a85a3c', '#6f3a30', '#8a4a38'], roofs: ['#a94f34', '#b65b3d', '#87422f', '#74402f', '#9c6548'], trim: '#e4d8bc', trimStyle: 'tijolo', door: '#5a2f26', chimney: true, minor: true },
    { weight: 0.08, body: 'annex', roof: 'gable', walls: ['#2f2a28', '#3e3530', '#4a3a30', '#3f5a44', '#35503e'], roofs: ['#975037', '#7e4130', '#685b4f'], trim: '#f1e6d2', trimStyle: 'tabuado', chimney: true, minor: true },
  ],
  // Era I (Aldeia de pôlder): casa de tábua escura com telhado íngreme de junco e a empena para a rua, a cidade de madeira de
  // antes do tijolo (docs/propostas/arquitetura/ESTUDO.md, H4).
  early: { tone: '#b09a7a', roof: 'reed', trim: '#cdbb96', trimStyle: 'tabuado' },
  // Casas de canal: parede com parede, na mesma linha de fachada (H2).
  rows: { scale: [0.8, 0.98] },
  archBefore: {
    houses: HOUSES_BEFORE, early: undefined, rows: undefined,
    landmark: 'windmill', landmarks: undefined, landmarkScale: undefined, landmarkColors: ['#e6dac0', '#4a3a30', '#5a4030'],
    center: undefined, centerScale: undefined, wonder: { name: 'Paço Municipal', core: 'civic', colors: ['#e9dcc4', '#4a4f5a', '#b8923f'] },
    barn: { style: 'schuur', colors: ['#302a26', '#b3583d', '#e2c89d'] },
  },
  // Marcos em escala (H5): o moinho de galeria da cidade (base de tijolo, corpo e boné de junco escuro) e a torre de igreja
  // de tijolo com a coroa, à maneira de De Keyser; os dois passam das cumeeiras. O moinho baixo do pôlder (`mill`) segue as
  // mesmas cores.
  jardim: 'holanda',
  landmark: 'stellingmolen',
  landmarks: [{ kind: 'kerk', weight: 0.42, colors: ['#9a4a32', '#4d5560', '#e2d6ba'] }],
  landmarkScale: 1.5,
  landmarkChance: 0.2,
  landmarkColors: ['#a2533a', '#6e5b45', '#5a4030'],
  center: 'waag',
  // O prédio da praça em tamanho de prédio público: a torre da Waag passa das cumeeiras das casas de canal (pedido do Roger, 03/12/2026).
  centerScale: 2,
  window: '#ffd98a',
  mill: 'windmill',
  gate: { style: 'brick', colors: ['#a04c34', '#e4d8bc'] },
  bridge: { style: 'draw', colors: ['#2f2a26', '#f1e6d2'] },
  // Stolp (H7): a fazenda de telhado em pirâmide de junco do pôlder, no lugar do galpão de tábua.
  barn: { style: 'stolp', colors: ['#a2533a', '#9a8c6a', '#efe6d2'] },
  tulipFields: true,
  crops: [
    { style: 'tulip', weight: 1, colors: ['#d92b3a', '#f2c230', '#ee7fae', '#f3ecdc', '#8d55d6', '#f2742a'], soil: '#6b5a3e' },
  ],
  grass: ['#6f9a42', '#7da64e', '#86ae55'],
  bush: ['#5b8a44', '#6a9448'],
  flowers: ['#ffffff', '#f4c430', '#e63946'],
  // Onda 3: a taboa na beira do canal e o pasto florido em tapete (margarida, botão-de-ouro), não em pontos soltos.
  undergrowth: { reed: 'cattail', flower: 'carpet' },
  // Arrumação (onda 4 do estudo da vegetação): o salgueiro-de-cabeça em fila na beira da vala e a tília da praça.
  hedgerows: [{ geo: 'pollard', colors: ['#7fa85a', '#8ab562', '#6f9a50'], along: 'agua', chance: 0.7, gap: 0.17 }],
  squareTree: { geo: 'round', colors: ['#5f9a4a', '#6aa552'], scale: 1.9 },
  // Pomar da Betuwe: macieiras baixas em grade no prado ao lado da vila e da lavoura.
  orchard: { geo: 'apple', colors: ['#6f9e48', '#7aa84e', '#679244'], chance: 0.3, pitch: 0.19, scale: 0.6 },
  // O inverno da Pequena Era do Gelo: a neve fica, e as copas de folha caduca viram galharia parda (sem verde sob a neve).
  seasonLook: {
    // Álamos, tílias e olmos: verde novo na primavera e ouro no outono. Com a tinta padrão, de longe as duas saíam iguais ao verão.
    0: { leaf: { color: '#a9cf55', amount: 0.5, share: 0.7 }, ground: { color: '#8fc24e', amount: 0.25 } },
    2: { leaf: { color: '#d6962c', amount: 0.78, share: 0.65 }, ground: { color: '#b9a94c', amount: 0.3 }, fallen: { colors: ['#d9a236', '#a8662a'], amount: 0.7 }, light: { sun: '#ffc27a', sunK: 0.3 } },
    // Os bulbos dormem sob a palha que os cultivadores espalham contra a geada: faixas douradas, a neve nos corredores.
    // O sol de âmbar do tema pintava a neve de amarelo e ela lia como areia: no inverno a luz é clara e fria (Avercamp).
    3: { ...WINTER, fieldDrift: 0.75, light: { sun: '#f1efff', sunK: 0.8, key: 1.08, lut: 0.4 } },
  },
  tomBefore: { roadLook: undefined, seasonLook: { 3: WINTER } },
  rock: '#8a847a',
  berry: '#c0283a',
  // Quintais de canal e feira das guildas: os gestos vêm primeiro; o miolo assentado ganha jardim e carga na margem.
  details: {
    scatter: [
      { kit: 'varal', where: 'quintal', weight: 1, colors: ['#eee5cc', '#315872', '#a64c39'] },
      { kit: 'canteiro', where: 'quintal', weight: 0.8, colors: ['#568049', '#6d914d'] },
      { kit: 'vasos', where: 'quintal', tier: 1, weight: 0.6, colors: ['#b66b47', '#d5aa65'] },
      { kit: 'barris', where: 'quintal', tier: 2, weight: 0.5, colors: ['#93724e', '#785b40'] },
      { kit: 'cestos', where: 'praca', tier: 1, weight: 1, colors: ['#d4ae64', '#ba874c'] },
      { kit: 'vasos', where: 'praca', tier: 2, weight: 0.5, colors: ['#a8583c', '#6a8b4f'] },
      { kit: 'marco', where: 'rua', tier: 1, weight: 1, colors: ['#c5bda9', '#b5ad9a'] },
      { kit: 'sacos', where: 'margem', tier: 1, weight: 0.6, colors: ['#cebd92', '#b5a37c'] },
      { kit: 'cestos', where: 'rua', tier: 2, weight: 0.6, colors: ['#b68b50', '#d2ae70'] },
      { kit: 'bebedouro', where: 'prado', tier: 1, weight: 1, colors: ['#a4a395', '#b4ac98'] },
      { kit: 'feno', where: 'prado', tier: 2, weight: 0.7, colors: ['#b6a064', '#c8b47a'] },
      // Lavoura: a colheita dos bulbos, em cestos das cores das tulipas (o campo de tulipas dá um ponto por setor, `TULIP_SPOT`).
      { kit: 'cestos', where: 'lavoura', tier: 1, weight: 1, colors: ['#d92b3a', '#f2c230', '#ee7fae', '#8d55d6'] },
      { kit: 'sacos', where: 'lavoura', tier: 1, weight: 0.7, colors: ['#cebd92', '#b5a37c'] },
      { kit: 'lenha', where: 'mata', tier: 1, weight: 1, colors: ['#705238', '#896343'] },
      { kit: 'rede', where: 'margem', tier: 1, weight: 1, colors: ['#829182', '#a59e7c'] },
      { kit: 'barris', where: 'margem', tier: 2, weight: 0.8, colors: ['#8e6c46', '#a18357'] },
      { kit: 'tina', where: 'margem', tier: 2, weight: 0.5, colors: ['#dbd2b8', '#52768a'] },
    ],
    stalls: ['#a34c36', '#d1b56d', '#365d72'],
    wares: ['queijo', 'tulipa', 'peixe', 'pao', 'repolho', 'maca'],
    farmer: 0.5,
    scarecrow: { chance: 0.25, colors: ['#365d72', '#a34c36', '#d1b56d'] },
    herd: { chance: 0.2, size: [2, 3], shepherd: 0.45 },
    washer: 0.5,
    hens: { chance: 0.25, colors: ['#eae2cf', '#9a6746', '#393a34'] },
    dog: { chance: 0.25, colors: ['#d6c5a4', '#6e5742', '#383a35'] },
    fisher: 0.5,
    woodcutter: 0.2,
    campfire: 0.25,
    bonfire: 0.25,
    bunting: ['#a64b37', '#e0d3ab', '#395f76'],
    garden: 0.18,
    meadow: 0.25,
    fence: ['#b6a688', '#938467'],
  },
  animals: { kind: 'cow', coat: 'friesian', colors: ['#f2efe8', '#2f2a28', '#f2efe8'] },
  // Aves do lugar no céu (estudo das aves, dezembro de 2026): ver `SkyBirdKit` e `MigrantKit` em types.ts.
  migration: { kit: 'ganso-bravo', colors: ['#8a8378', '#958f85', '#e8893a'], n: [9, 13] },
  skyBirds: { kit: 'kievit', colors: ['#24332c', '#1a241f', '#f2f0e8'] },
  birdsAdded: ['migration', 'skyBirds'],
  fauna: [
    // Ovelhas nos diques e nos pastos, cavalos de tração nas parcelas e patos nos canais.
    { kind: 'sheep', weight: 1, colors: ['#ffffff', '#fbf7ee', '#ffffff'], time: 'dia', where: 'prado', chance: 0.3 },
    { kind: 'horse', weight: 1, colors: ['#ece5d8', '#2a201c', '#ddd2c0'], time: 'dia', where: 'campo', chance: 0.2 },
    { kind: 'duck', weight: 1, colors: ['#f2ecdc', '#d8ccb0', '#ffffff'], time: 'dia', where: 'agua', chance: 0.4 },
  ],
  // Bichos e marcos que sumiam no chão na vista de jogo (leva 4); `?bichos=base` repõe estas cores de antes.
  coresBefore: {
    fauna: {
      sheep: ['#f2efe8', '#e8e2d4', '#f7f4ee'], horse: ['#6a4a34', '#2f2a28', '#8a5a38'], duck: ['#8a7a5a', '#6a5a40', '#f2efe8'],
    },
  },
  boat: 'tjalk',
  boatColors: ['#2f3a34', '#a8562e'],
  trades: ['lenha', 'colheita', 'peixe'],
  towboat: ['#2f5a4a', '#e8dcc0', '#d9c08a'],
  lily: '#5f8a42',
  smoke: '#f4f4f4',
  dust: '#b0946c',
  weather: { kind: 'none', colors: ['#ffffff', '#f3efe0'], density: 0 },
  sparkle: '#fff6d0',
  // A bandeira do Príncipe (laranja, branco e azul), a da República até meados do século XVII.
  flag: { cut: 'faixas', field: '#d9691e', colors: ['#f4efe2', '#2b4f8c'], roof: 'grimpa' },
  ui: { accent: '#c2410c', panel: '#fbfaf6', ink: '#27231f', soft: '#6f6558', frame: 'papel', emblem: 'tulipa', thread: '#2f5d9a' },
  // Luz de Vermeer: sombras frias e azuladas, realces âmbar.
  grade: { shadow: '#5a6a7a', light: '#ffd889', saturation: 1.0 },
  atmos: { haze: 1.35, hazeColor: '#cfe0e8', wind: 1.3, filter: [0.99, 1, 1.03] },
  // Relevo de dique: o prado ganha aterros baixos e compridos (sem serras, o país é plano).
  relief: { amp: 0.9, style: 'dique', levels: 0, swell: 0.12 },
  ambience: [
    { kind: 'vento', weight: 0.7 },
    { kind: 'sinos', weight: 0.45 },
    { kind: 'aves', weight: 0.35 },
    { kind: 'agua', weight: 0.4 },
  ],
  // Luz de rua (estudo da luz, onda 2): o lampião de óleo de Amsterdã, em poste de madeira pintada.
  streetLight: { kit: 'lampiao', color: '#34443c' },
  synergy: { lumber: 'Moinho serrador', mill: 'Moinho de drenagem', pasture: 'Pasto de vacas', apiary: 'Colmeias' },
  blessingNames: { cartographers: 'Cartógrafos de Blaeu', builders: 'Mestres de obra', pilgrims: 'Mercadores da Companhia' },
  folk: { skin: '#e8bfa0', hat: 'cap', hatColor: '#f2efe6', dress: 'flamengo' },
  music: { scale: [0, 2, 4, 5, 7, 9, 11], timbre: 'bell' },
  // A prefeitura de Amsterdã de Van Campen (H6): arenito amarelado, ardósia e bronze.
  wonder: { name: 'Paço Municipal', core: 'stadhuis', colors: ['#e6d6ae', '#4a4f5a', '#b8923f'] },
  levels: ['Aldeia de pôlder', 'Aldeia do dique', 'Vila mercante', 'Vila do porto', 'Cidade das guildas', 'Cidade dos canais', 'Século de Ouro', 'Cidade das tulipas', 'Cidade dos armazéns', 'Veneza do Norte'],
  // Regras v15: o bônus por moinho (+5 por interação) baixava o placar do tema, porque a interação estraga o cerco (docs/propostas/regras/PLANO.md, D2).
  rules: { matchBonus: { [T.Field]: 3 } },
  // Easter eggs (src/core/eggs.ts): três saem da partida (kit na peça), dois do relógio (hora e data).
  eggs: [
    {
      id: 'mil-pecas',
      name: 'Mil peças',
      note: 'Mil peças: um bando dourado levanta voo sobre o Século de Ouro.',
      when: [{ kind: 'pecas', n: 1000 }],
      effect: [{ kind: 'evento', event: 'bando-dourado' }, { kind: 'som', sound: 'sinos' }],
    },
    {
      id: 'tulipomania',
      name: 'Tulipomania',
      // Segredo causado: quem junta sete peças de lavoura num campo só de tulipas ganha a tulipa de ouro no meio dele (fica no mapa) e
      // os moinhos em volta param um tempo na posição de alegria, o jeito holandês de anunciar uma festa à vizinhança.
      note: 'Tulipomania: o campo de tulipas cresceu tanto que ergueram uma tulipa de ouro no meio dele, e os moinhos param na posição de alegria.',
      lore: "Entre 1634 e 1637 os bulbos de tulipa viraram mercadoria de especulação nas Províncias Unidas: um só bulbo da Semper Augustus, branca de chamas vermelhas, chegou a ser oferecido pelo preço de uma casa de canal em Amsterdã, até o mercado desabar em fevereiro de 1637. As chamas vinham de um vírus, o que só se soube no século XX. Os moinhos holandeses ainda falam pelas pás: paradas um pouco antes do alto, na 'vreugdestand', anunciam uma festa; um pouco depois, o luto.",
      when: [{ kind: 'grupo', terrain: T.Field, min: 7 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'tulipa-dourada', scale: 2.1 }, { kind: 'evento', event: 'moinhos-festa' }, { kind: 'som', sound: 'sinos' }],
    },
    {
      id: 'menino-dique',
      name: 'O menino do dedo',
      note: 'Haarlem: um menino segura o dique com o dedo.',
      when: [{ kind: 'bordas', terrain: T.Rail, min: 2 }, { kind: 'bordas', terrain: T.Water, min: 1 }, { kind: 'sorte', chance: 0.35 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'menino-dique', scale: 2, where: 'margem' }],
    },
    {
      id: 'queijo-gigante',
      name: 'Queijo gigante',
      note: 'Um pôlder perfeito, e no meio dele, um queijo do tamanho de uma casa.',
      when: [{ kind: 'bordas', terrain: T.Grass, min: 6 }, { kind: 'sorte', chance: 0.4 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'queijo', scale: 3, size: 0.075 }],
    },
    {
      id: 'ronda-noturna',
      name: 'A Ronda Noturna',
      note: 'A Ronda Noturna: a guarda da cidade passa de lanterna na mão.',
      when: [{ kind: 'hora', from: 22, to: 2 }, { kind: 'pecas', n: 30, min: true }],
      effect: [{ kind: 'evento', event: 'procissao' }],
    },
    {
      id: 'dia-do-rei',
      name: 'Dia do Rei',
      note: 'Koningsdag: a Holanda inteira se veste de laranja.',
      when: [{ kind: 'data' }],
      holidays: [{ month: 4, day: 27 }],
      effect: [{ kind: 'ceu', tint: '#ff8a2a', strength: 0.3, seconds: 0 }, { kind: 'som', sound: 'sinos' }],
    },
    {
      // Segredo causado (onda 4 do estudo de vegetação, kits/ancias.ts): a mata que cresce ganha no coração a tília da vila, oca e de copa podada, com o banco em volta.
      id: 'tilia-da-vila',
      name: 'A tília da vila',
      note: 'A mata de dez peças fechou o bosque: no coração dele uma tília velha e oca abre a copa podada sobre o banco onde os vizinhos se sentam.',
      lore: 'Em muitas aldeias do norte da Europa a tília (dorpslinde, em holandês) era plantada no meio do povoado, junto da igreja ou do largo: à sombra dela os vizinhos se reuniam, se resolviam as questões da aldeia e se dançava nas festas. Os galhos eram podados e escorados para a copa ficar larga e baixa, e as mais velhas engrossavam e ficavam ocas, com um banco redondo em volta.',
      when: [{ kind: 'grupo', terrain: T.Forest, min: 10 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'tilia-ancia', scale: 2, size: 0.07, where: 'floresta', color: '#86b552' }, { kind: 'ceu', tint: '#e9efb8', strength: 0.3, seconds: 12 }, { kind: 'som', sound: 'brilho' }],
    },
  ],
  ruleNote: 'Campos de tulipas: cada borda de tulipas encaixada vale 3 pontos a mais.',
};
