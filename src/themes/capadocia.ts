import { T } from '../core/tiles';
import type { Theme } from './types';

// Capadócia bizantina (estudo "Novos temas para o Retalhos", 03/12/2026): a Anatólia central nos séculos X e XI, quando
// os vales de Göreme, Ihlara e Soğanlı se encheram de igrejas e mosteiros escavados no tufo vulcânico. O relevo do tema
// são as chaminés de fada (cones de tufo claro com chapéu de basalto, `relief.style: 'chamine'`) e, em parte das peças,
// um maciço de tufo com a fachada de um mosteiro escavada (`relief.monastery`, pedido do Roger em 03/12/2026), a vila é de casas
// cúbicas de pedra de tufo com terraço, a lavoura é de vinhas e trigo no fundo dos vales, e os pombais pintados de ocre
// adubam as vinhas. A maravilha é o mosteiro-fortaleza num pico furado de celas (como Uçhisar). Cuidados do estudo: sem
// caricatura de monge e sem números fixos sobre as cidades subterrâneas. Os balões de ar quente (`balloons`) são um
// anacronismo de propósito, pedido do Roger em 03/12/2026: só existem lá desde os anos 1990, mas são a imagem da
// Capadócia de hoje.

// A cor de antes da leva 6 do estudo visual, quando casa, chão da vila, falésia e deserto eram o mesmo rosa-bege;
// `?tom=base` a devolve (`restoreTones`).
const TOM_BEFORE: Partial<Theme> = {
  roadLook: undefined,
  fieldRows: undefined,
  bg: '#ead8c4',
  voidFill: '#e2c8aa',
  voidLine: '#f0e0cc',
  surroundLook: { relief: 0.22, scale: 4.5, stretch: 3, angle: 40, ridge: -1, tint: '#d8ab94', patch: 0.22, byHeight: true, tint2: '#c79e88', layers: 0.14, detail: 0.5, wash: '#dcbb9e' },
  ground: ['#b8a474', '#7a8a52', '#9a6a52', '#d6cfc0', '#a8b0a0', '#c8aa88'],
  side: '#c8a088',
  sideDark: '#8a5a44',
  grass: ['#b8a474', '#aa9868', '#a8a06a'],
  houses: [
    { weight: 0.42, body: 'cube', roof: 'rocha', walls: ['#dcae8c', '#d6a684', '#e2b896', '#d2a080'], roofs: ['#e4bc9c', '#dcb090', '#e8c4a6'], trim: '#a8442f', door: '#5e4636' },
    { weight: 0.22, body: 'long', roof: 'patio', walls: ['#d6a684', '#dcae8c', '#e2b896'], roofs: ['#e4bc9c', '#dcb090'], trim: '#a8442f', door: '#5e4636' },
    { weight: 0.14, body: 'round', roof: 'chamine', walls: ['#e6c4a4', '#ecd0b4', '#e0bc9a'], roofs: ['#5e4c42', '#6a564a', '#54443a'], trim: '#a8442f', door: '#5e4636', minor: true },
    { weight: 0.22, body: 'cube', roof: 'flat', architecture: 'ashlar', walls: ['#e8c4a4', '#e2b896', '#e6bc98'], roofs: ['#d2ae8c', '#c8a080'], trim: '#8a5a44', trimStyle: 'faixa' },
  ],
  crops: [
    { style: 'gobelet', weight: 0.6, colors: ['#6e8a3c', '#7a9444', '#647e38'], soil: '#a8805e' },
    { style: 'wheat', weight: 0.4, colors: ['#d3b063', '#c8a050'], soil: '#c4a880' },
  ],
  relief: { amp: 0.9, style: 'chamine', rock: '#dcaa82', monastery: 0.4, range: { height: 2.4, density: 0.55, spread: 1.7, form: 'mesa', treeline: 0, pasture: 0, snowline: 99, stone: '#dcaa82' } },
  art: { land: 0.75, lutK: 0 },
  villageGround: undefined,
};

export const capadocia: Theme = {
  id: 'capadocia',
  name: 'Capadócia',
  era: 'Anatólia bizantina · séculos X e XI',
  period: 'medieval',
  tagline: 'Igrejas e pombais escavados no tufo rosado, vinhas nos vales e chaminés de pedra com chapéu escuro.',
  terrainNames: ['Planalto', 'Vale de álamos', 'Vinhedo', 'Vila de tufo', 'Riacho do vale', 'Trilha de caravana'],
  terrainColors: ['#c9b27c', '#7f9150', '#8e4a3a', '#d8cfbe', '#6a9aa8', '#b89a7a'],
  bg: '#ecd8ca',
  voidFill: '#f2d4c6',
  voidLine: '#fbe8dc',
  surroundLook: { relief: 0.22, scale: 4.5, stretch: 3, angle: 40, ridge: -1, tint: '#e6bcae', patch: 0.3, byHeight: true, tint2: '#d6a898', layers: 0.18, detail: 0.5, wash: '#e8c2b2' },
  sun: '#fff1d6',
  sunIntensity: 2.45,
  sunDir: [-0.48, 0.76, -0.4],
  hemiSky: '#e5f0ff',
  hemiGround: '#8a7a5c',
  hemiIntensity: 1.55,
  // A estepe dourada, o vale verde de álamos, a terra vermelha das vinhas e as ruas da vila, de tufo pisado.
  ground: ['#b9974b', '#6e8648', '#9a5038', '#d6b092', '#a8b0a0', '#c8aa88'],
  // Entre as ruas, terra de barro cozido: escura e quente, ela solta as casas de tufo creme. A horta em canteiro sai (`beds`): sobre o barro ela lia como remendo. O
  // cinza com quintal verde-oliva de antes punha casa, chão e quintal no mesmo claro.
  villageGround: { base: '#c68e68', yard: '#ae9450', path: '#e6c8a0', pave: '#cc9870', litter: ['#b67c5a', '#d6a680'], cover: 0, tuft: 0.14, beds: false },
  tomBefore: TOM_BEFORE,
  side: '#c47c58',
  sideDark: '#7e4434',
  water: '#5a8f9a',
  bank: '#c2c5b6',
  road: 'dirt',
  roadBed: '#d8bc98',
  roadDetail: '#a88a6a',
  roadLook: { kind: 'terra', bed: '#e8b997', alt: '#f0d2b2', detail: '#a0604a', litter: ['#f6dcc0', '#c98662', '#a85a40'], stones: ['#f0cba8', '#d89a78'], wander: 1 },
  sleeper: '#5f4939',
  vehicle: 'oxcart',
  // A caravana da Rota da Seda, de um caravançarai seljúcida ao outro: camelos de carga atrás do jumento do guia.
  drove: { kind: 'camelos', beasts: [5, 7], coats: ['#b98d5e', '#a57a4c', '#c9a373', '#8a6240', '#d4b588'] },
  terminus: 'seljukhan',
  epoch: { well: { kit: 'cisterna-tufo' }, station: { kit: 'fonte-arco' }, ruin: { kit: 'abside' }, treasure: { kit: 'cofre-bizantino' }, watermill: { kit: 'moinho-tufo' }, lighthouse: { kit: 'torre-bizantina', name: 'Torre de sinal' } },
  store: 'barro',
  hives: 'tubos',
  vehicleColors: ['#8a5a44', '#5e4c42'],
  // O fundo dos vales: álamos em fila na beira do riacho, nogueiras e damasqueiros de copa redonda e salgueiros.
  // Mata do estudo da vegetação: o álamo de copa aberta dos vales (o colunar é do século XVIII), o damasqueiro em flor dos
  // pomares, a oliveira-do-paraíso prateada (a forma da oliveira velha) e a nogueira de copa redonda.
  forest: [
    { geo: 'openpoplar', weight: 0.38, colors: ['#7f9150', '#8a9a5a', '#6f8a48'] },
    { geo: 'apricot', weight: 0.26, colors: ['#f2d8d8', '#f6e4de', '#eec6cc'], near: 'campo' },
    { geo: 'oldolive', weight: 0.2, colors: ['#a8b094', '#b4ba9c', '#9aa486'] },
    { geo: 'round', weight: 0.16, colors: ['#8a9a5a', '#9aa86a'] },
  ],
  // A vegetação de antes do estudo (docs/propostas/vegetacao/): `?vegetacao=base` a devolve.
  floraBefore: {
    forest: [
      { geo: 'poplar', weight: 0.5, colors: ['#7f9150', '#8a9a5a', '#6f8a48'] },
      { geo: 'round', weight: 0.3, colors: ['#8a9a5a', '#9aa86a'] },
      { geo: 'willow', weight: 0.2, colors: ['#8aa060', '#7a9050'] },
    ],
    crops: [
      { style: 'vineyard', weight: 0.6, colors: ['#6e8a3c', '#7a9444', '#647e38'], soil: '#a8805e' },
      { style: 'wheat', weight: 0.4, colors: ['#d3b063', '#c8a050'], soil: '#c4a880' },
    ],
  },
  trunk: '#584936',
  treesPerSector: [5, 8],
  // Casas escavadas (estudo da arquitetura, docs/propostas/arquitetura/): nos séculos X e XI a vila mora na rocha. O morrote de
  // tufo com a fachada talhada, a porta em arco com a moldura e a cruz de ocre e a fileira de buracos de pombo; o conjunto de
  // pátio de fachada em arcos cegos de ferradura (Çanlı Kilise, Selime, Açıksaray); a cela numa chaminé de fada; e a casa de
  // cantaria de terraço, a única construída (de fonte não conferida, [C] no estudo). O casario de pedra lavrada de Ürgüp e
  // Mustafapaşa é dos séculos XVIII e XIX e ficou de fora, como a casa de cúpula, que não tem fonte.
  streetHouses: 'escavadas',
  houses: [
    { weight: 0.42, body: 'cube', roof: 'rocha', walls: ['#f2dab0', '#ecd0a4', '#f4e0b8', '#ecbc9c'], roofs: ['#f4dcb0', '#f0d8ac', '#f6e2ba'], trim: '#a83a24', door: '#84382a' },
    { weight: 0.22, body: 'long', roof: 'patio', walls: ['#ecd2a8', '#f2dab0', '#ecc0a0'], roofs: ['#f4dcb0', '#f0d8ac'], trim: '#a83a24', door: '#84382a' },
    { weight: 0.14, body: 'round', roof: 'chamine', walls: ['#f2debc', '#f4e4c6', '#ebd2aa'], roofs: ['#4e3c34', '#5a463c', '#44342e'], trim: '#a83a24', door: '#84382a', minor: true },
    { weight: 0.22, body: 'cube', roof: 'flat', architecture: 'ashlar', walls: ['#f4e4c4', '#efd8b8', '#f2e0c2'], roofs: ['#b4664a', '#a65a42'], trim: '#9a4a32', trimStyle: 'faixa' },
  ],
  // As casas e o Centro de antes do estudo da arquitetura: `?arquitetura=base` os devolve.
  archBefore: {
    center: 'tufo',
    houses: [
      { weight: 0.5, body: 'cube', roof: 'flat', architecture: 'ashlar', walls: ['#e8c4a4', '#e2b896', '#e6bc98', '#dcb08e'], roofs: ['#d2ae8c', '#c8a080'], trim: '#8a5a44', trimStyle: 'faixa' },
      { weight: 0.32, body: 'terrace', roof: 'flat', architecture: 'stepped', walls: ['#e2b896', '#e8c4a4', '#d8aa88'], roofs: ['#c8a080'], trim: '#8a5a44', trimStyle: 'faixa' },
      { weight: 0.18, body: 'cube', roof: 'dome', architecture: 'drum', walls: ['#e6bc98', '#e2b896'], roofs: ['#d2ae8c', '#c8a080'], trim: '#5e4c42', trimStyle: 'faixa', minor: true },
    ],
  },
  // Marco: a igreja bizantina de cruz inscrita, de cantaria de tufo com tambor e cúpula (Karagedik, Çanlı Kilise), em escala e esculpida.
  jardim: 'capadocia',
  landmark: 'bizantina',
  // Em parte das vilas, a igreja que se cavava em vez de se construir, na chaminé de fada.
  landmarks: [{ kind: 'kilise', weight: 0.4, colors: ['#e2c4a2', '#8a5a44', '#2f4c8c'] }],
  // O centro da vila é a igreja escavada na chaminé (A7); a de cúpula, da mesma altura, segue como o marco da era.
  coreMark: 'kilise',
  landmarkScale: 1.5,
  landmarkChance: 0.1,
  landmarkColors: ['#e2c4a2', '#8a5a44', '#2f4c8c'],
  window: '#ffd59b',
  mill: 'stilt',
  gate: { style: 'kervansaray', colors: ['#dcb894', '#9a5a44'] },
  bridge: { style: 'stone', colors: ['#d9b99b', '#8a5a44'] },
  // Vinhas baixas no solo vulcânico (o vinho da Capadócia já era famoso em Bizâncio) e trigo no planalto. A folha é verde de
  // verão em três tons próximos: com o vermelho e o ocre de antes, as fileiras sobre a terra vermelha liam como confete.
  fieldRows: { depth: 0.6 },
  crops: [
    // A vinha rasteira do tufo vulcânico, sem estaca nem arame (C3 do estudo da vegetação), no lugar da espaldeira.
    { style: 'gobelet', weight: 0.6, colors: ['#527c33', '#64903c', '#769f48'], soil: '#b4432e' },
    { style: 'wheat', weight: 0.4, colors: ['#d3b063', '#c8a050'], soil: '#c4a880' },
  ],
  barn: { style: 'ahir', colors: ['#e2c4a2', '#7a5438', '#5e4c42'] },
  grass: ['#bf9d4b', '#ae8e43', '#a69850'],
  bush: ['#7f9150', '#8a9a5a'],
  flowers: ['#c8362a', '#e8d8c8', '#9a6ab0'],
  // Estepe: moita de espinhos e capim de palha.
  undergrowth: { bush: 'thorn', grass: 'straw' },
  // Arrumação (onda 4 do estudo da vegetação): a estepe é rala e o vale, fechado; os álamos em fila na beira do riacho; o damasqueiro é do pomar; e a nogueira da praça.
  forestOpen: { dry: 0.6, wet: 1.25 },
  hedgerows: [{ geo: 'openpoplar', colors: ['#7f9150', '#8a9a5a', '#6f8a48'], along: 'agua', chance: 0.65, gap: 0.15 }],
  squareTree: { geo: 'round', colors: ['#8a9a5a', '#9aa86a'], scale: 2.0 },
  // O pomar de damasqueiros no fundo do vale, junto da aldeia e da lavoura (onda 4).
  orchard: { geo: 'apricot', colors: ['#f2d8d8', '#f6e4de', '#eec6cc'], chance: 0.35, pitch: 0.17, scale: 0.7 },
  rock: '#d9b99b',
  // Detalhes vivos: jarros de barro, lenha, cestos de uva e sacos de trigo nos quintais; o lavrador e o espantalho nas
  // vinhas; as cabras com o pastor; a lavadeira no riacho.
  details: {
    scatter: [
      // Quintal.
      { kit: 'lenha', where: 'quintal', weight: 1, colors: ['#5a4638', '#6a5040', '#4a3a30'] },
      { kit: 'vasos', where: 'quintal', weight: 0.9, colors: ['#b8643a', '#a8583a', '#c87a4a'] },
      { kit: 'varal', where: 'quintal', weight: 0.5, colors: ['#a83a2f', '#2f4c8c', '#d8b84a'] },
      { kit: 'cestos', where: 'quintal', tier: 1, weight: 0.7, colors: ['#7a3a4a', '#c8a050'] },
      { kit: 'tina', where: 'quintal', tier: 1, weight: 0.4, colors: ['#e8dcc8', '#8a5a44'] },
      { kit: 'sacos', where: 'quintal', tier: 2, weight: 0.5, colors: ['#d8ccb0', '#c8bc9c'] },
      // Os kilims arejando na vara e os damascos secando ao sol, na cor da fruta (ou a uva roxa das vinhas).
      { kit: 'tapetes', where: 'quintal', tier: 1, weight: 0.6, colors: ['#a83a2f', '#2f4c8c', '#c8803a'] },
      { kit: 'damascos', where: 'quintal', weight: 0.6, colors: ['#e8902a', '#d87a20', '#6a3a5a'] },
      // Pracinha.
      { kit: 'bebedouro', where: 'praca', tier: 2, weight: 1, colors: ['#d2b896', '#c8a888'] },
      { kit: 'vasos', where: 'praca', tier: 2, weight: 0.8, colors: ['#b8643a', '#c87a4a'] },
      // Beira do caminho.
      { kit: 'marco', where: 'rua', tier: 1, weight: 1, colors: ['#d2b896', '#c8a888'] },
      { kit: 'sacos', where: 'rua', tier: 2, weight: 0.5, colors: ['#d8ccb0', '#c8bc9c'] },
      // Lavoura.
      { kit: 'cestos', where: 'lavoura', tier: 1, weight: 1, colors: ['#7a3a4a', '#8e4a3a'] },
      { kit: 'feixes', where: 'lavoura', tier: 1, weight: 0.6, colors: ['#d0b870', '#c0a860'] },
      { kit: 'damascos', where: 'lavoura', tier: 2, weight: 0.6, colors: ['#e8902a', '#6a3a5a'] },
      { kit: 'sacos', where: 'lavoura', tier: 2, weight: 0.5, colors: ['#d8ccb0', '#c8bc9c'] },
      // Planalto.
      { kit: 'bebedouro', where: 'prado', tier: 1, weight: 0.8, colors: ['#d2b896', '#c8a888'] },
      { kit: 'marco', where: 'prado', tier: 2, weight: 0.5, colors: ['#d2b896', '#b8a080'] },
      // Orla da mata.
      { kit: 'lenha', where: 'mata', tier: 1, weight: 1, colors: ['#5a4638', '#6a5040', '#4a3a30'] },
      { kit: 'cestos', where: 'mata', tier: 2, weight: 0.4, colors: ['#b88a5a', '#7a3a4a'] },
      // Margem.
      { kit: 'tina', where: 'margem', tier: 1, weight: 0.5, colors: ['#e8dcc8', '#8a5a44'] },
      { kit: 'vasos', where: 'margem', tier: 1, weight: 0.5, colors: ['#b8643a', '#a8583a'] },
      { kit: 'rede', where: 'margem', tier: 2, weight: 0.3, colors: ['#6a7468', '#8a8a6a'] },
    ],
    stalls: ['#8e4a3a', '#2f4c8c'],
    wares: ['uva', 'especiaria', 'louca', 'damasco', 'roma'],
    farmer: 0.4,
    scarecrow: { chance: 0.25, colors: ['#8e4a3a', '#2f4c8c', '#8a6a4a'] },
    herd: { chance: 0.4, size: [3, 5], shepherd: 0.6 },
    washer: 0.45,
    hens: { chance: 0.35, colors: ['#f4efe4', '#c8743a', '#3a3430'] },
    dog: { chance: 0.35, colors: ['#e8dcc8', '#a8843a'] },
    fisher: 0.3,
    woodcutter: 0.35,
    campfire: 0.5,
    bonfire: 0.5,
    bunting: ['#8e4a3a', '#f0e4d0', '#2f4c8c'],
    garden: 0.3,
    meadow: 0.45,
    fence: ['#a8907a', '#9a8068'],
  },
  animals: { kind: 'goat', colors: ['#221a16', '#fbf3e2', '#543420'] },
  // Igrejas de tufo claro com o capuz escuro de basalto, como as de Göreme: no tom do chão elas se perdiam na vista de jogo.
  markTints: { bb805a: 'd4aa82', d5a276: 'f0d6b0', e3ba84: 'fae4be', e9bd8e: 'fdeac8', d8ad83: 'f4dcb8', '714334': '48281e', '92583b': '6a3a2a' },
  // Bichos e marcos que sumiam no chão na vista de jogo (leva 4); `?bichos=base` repõe estas cores de antes.
  coresBefore: {
    animals: ['#3a302a', '#e8dcc8', '#8a6a4a'], fauna: { donkey: ['#8a7a6a', '#6a5a4a', '#a89a8a'] }, ground: { chamine: ['#e2bc98', '#dcaa82', '#e8c8a8'] }, markTints: null,
  },
  // Agulhas de tufo soltas no prado: a paisagem das chaminés de fada vai além das peças com relevo.
  groundKits: [{ kit: 'chamine', chance: 0.45, colors: ['#c18c69', '#b67f5d', '#ca9774'], count: [1, 1] }],
  // Anacronismo pedido pelo Roger: os balões da Capadócia de hoje, à deriva no vento da manhã.
  balloons: { colors: ['#d23a2a', '#e8a62b', '#2f6fb8', '#3f9a5a', '#9a4ea8', '#e46a2a'], n: [4, 6] },
  // Aves do lugar no céu (estudo das aves, dezembro de 2026): ver `SkyBirdKit` e `MigrantKit` em types.ts.
  skyBirds: { kit: 'pombo', colors: ['#8e939c', '#3c3e44', '#5d7c6c'] },
  birdsAdded: ['skyBirds'],
  fauna: [
    { kind: 'donkey', weight: 1, colors: ['#4c4036', '#3a3028', '#5e5248'], time: 'dia', where: 'prado', chance: 0.18 },
    { kind: 'camel', weight: 0.4, colors: ['#b8946a', '#a8845a'], where: 'prado', chance: 0.1 },
  ],
  ambience: [{ kind: 'vento', weight: 0.4 }, { kind: 'aves', weight: 0.6 }, { kind: 'cigarras', weight: 0.5 }, { kind: 'sinos', weight: 0.22 }],
  boat: 'rowboat',
  boatColors: ['#76563e', '#b19571'],
  lily: '#dce6d6',
  smoke: '#d6dad7',
  dust: '#dba07a',
  weather: { kind: 'dust', colors: ['#ecdcc4', '#e0c8a8'], density: 0.22 },
  ownWeather: { kind: 'sand', veil: ['#b98a68', '#ead0b2'], coat: '#dfc6a8', air: '#e8cfb2' },
  sparkle: '#f4ecd8',
  // O bandon bizantino, de três pontas, com a cruz de ouro.
  flag: { cut: 'labaro', field: '#8a2436', colors: ['#e0b04a'] },
  ui: { accent: '#8a4a3a', panel: '#f6ece0', ink: '#3a2a24', soft: '#7a6258', frame: 'pedra', emblem: 'pomba', thread: '#2f7187' },
  // Pacote de arte (A1, `?arte`): a receita dos temas secos (proposta 6), sem tabela de cor. O entorno escurece pouco: é um
  // creme rosado claro, e a ilha, mais funda, é que se destaca dele.
  art: { land: 0.86, lutK: 0 },
  grade: { shadow: '#7a6a9a', light: '#f8dcc0', saturation: 1.0 },
  atmos: { haze: 1.05, hazeColor: '#d8d8d8', wind: 0.6, filter: [1.01, 1, 1.02] },
  season: 1,
  // O relevo são as chaminés de fada: tufo claro com chapéu de basalto, em grupos sobre um talude comum.
  relief: { amp: 0.9, style: 'chamine', rock: '#ecd2ae', monastery: 0.4, range: { height: 2.4, density: 0.55, spread: 1.7, form: 'mesa', treeline: 0, pasture: 0, snowline: 99, stone: '#dca88a' } },
  // Cegonhas-brancas de passagem pela Anatólia, planando em bando entre a Europa e a África.
  migration: { kit: 'cegonha', colors: ['#f4f1ea', '#1c1a18', '#d0442c'], n: [6, 10], every: 60 },
  // Luz de rua (estudo da luz, onda 2): a lamparina no nicho de uma pedra de tufo.
  streetLight: { kit: 'nicho', color: '#d9c4a0' },
  synergy: { lumber: 'Carpintaria do vale', mill: 'Lagar de pedra', pasture: 'Pasto das cabras', apiary: 'Colmeias do vale' },
  blessingNames: { cartographers: 'Guias de caravana', builders: 'Talhadores de tufo', pilgrims: 'Hospedeiros dos peregrinos' },
  folk: { skin: '#cfa888', hat: 'scarf', hatColor: '#8e4a3a', dress: 'bizantino' },
  // Modo frígio com a terça maior (o som das melodias da Anatólia), na flauta.
  music: { scale: [0, 1, 4, 5, 7, 8, 10], timbre: 'flute' },
  // Maravilha: o mosteiro-fortaleza escavado num pico de tufo, como o de Uçhisar.
  wonder: { name: 'Mosteiro de Uçhisar', core: 'uchisar', colors: ['#e2c4a2', '#8a5a44', '#2f4c8c'] },
  levels: ['Celas de eremitas', 'Refúgio escavado', 'Aldeia de tufo', 'Aldeia dos vinhedos', 'Vila dos pombais', 'Vila dos mosteiros', 'Cidade das igrejas', 'Cidade subterrânea', 'Cidade dos afrescos', 'Metrópole bizantina'],
  // Centro da vila: das celas escavadas nas chaminés de fada à cidade das igrejas, o dobro das casas.
  center: 'patio',
  centerScale: 2,
  // A pedra é a mesma desde as celas de eremita: a vila cresce, não troca de material.
  eraHouses: false,
  // Celas de eremitas: casinhas de tufo cru, sem a faixa pintada e menores; a aldeia de cantaria vem na segunda era.
  early: { tone: '#e4d0b4', scale: 0.8 },
  eggs: [
    {
      // Segredo causado: um vinhedo grande que chega ao planalto aberto ganha o pombal pintado, com os pombos pousados e no
      // ar. O esterco dos pombos adubava as vinhas do solo vulcânico.
      id: 'pombal',
      name: 'O pombal pintado',
      note: 'O vinhedo cresceu até o planalto: os vizinhos escavam um pombal na rocha e pintam a fachada de ocre e cal para chamar os pombos.',
      lore: 'Os vales da Capadócia têm centenas de pombais escavados no tufo, com as fachadas pintadas de ocre vermelho e cal em volta dos buracos de pouso. O esterco recolhido uma vez por ano adubava as vinhas e os pomares do solo vulcânico, pobre em matéria orgânica. Muitos dos que estão de pé são dos séculos XVIII e XIX, mas a técnica vem de muito antes.',
      hint: 'Faça um vinhedo grande chegar até o planalto aberto.',
      when: [{ kind: 'grupo', terrain: T.Field, min: 6 }, { kind: 'bordas', terrain: T.Grass, min: 2 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'pombal', scale: 2.6, size: 0.09, where: 'prado' }, { kind: 'evento', event: 'revoada' }, { kind: 'som', sound: 'brilho' }],
    },
    {
      // Segredo causado: uma vila grande que chega ao planalto aberto abre a entrada da cidade subterrânea, com a mó de pedra
      // que fecha a passagem rolada para o lado, os respiros em volta e os burros que levam as talhas para baixo.
      id: 'cidade-subterranea',
      name: 'A cidade subterrânea',
      note: 'A vila cresceu até o planalto: os moradores abrem na rocha a entrada da cidade de baixo, com a mó de pedra pronta para fechar a passagem.',
      lore: 'Debaixo das vilas da Capadócia há cidades inteiras escavadas no tufo, como Derinkuyu e Kaymaklı, com muitos andares, poços de ventilação, estábulos, adegas, capelas e lugar para a aldeia inteira e os seus animais. Serviam de refúgio nas guerras e nas incursões: cada andar se fechava por dentro com uma mó de pedra enorme, rolada num nicho ao lado da passagem. Derinkuyu foi redescoberta no século XX, quando um morador derrubou a parede de casa e deu com um túnel.',
      hint: 'Faça uma vila grande chegar até o planalto aberto.',
      when: [{ kind: 'grupo', terrain: T.Village, min: 8 }, { kind: 'bordas', terrain: T.Grass, min: 2 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'cidade-subterranea', scale: 2.2, size: 0.14, where: 'prado' }, { kind: 'bichos', animal: 'donkey', n: 2, colors: ['#8a7a6a', '#6a5a4a'] }, { kind: 'som', sound: 'sinos' }],
    },
    {
      id: 'sao-basilio',
      name: 'Dia de São Basílio',
      note: 'Primeiro de janeiro: dia de São Basílio, bispo de Cesareia, e os sinos das igrejas escavadas tocam pelo vale.',
      lore: 'Basílio de Cesareia (c. 330 a 379), bispo da capital da Capadócia, escreveu as regras da vida monástica que o Oriente cristão segue até hoje e fundou, às portas da cidade, um conjunto de hospital, albergue e asilo. Com Gregório de Nazianzo e Gregório de Nissa forma os Padres Capadócios. A Igreja do Oriente o festeja em 1º de janeiro, o dia da sua morte.',
      when: [{ kind: 'data' }],
      holidays: [{ month: 1, day: 1 }],
      effect: [{ kind: 'evento', event: 'procissao' }, { kind: 'ceu', tint: '#ffd8a0', strength: 0.15, seconds: 0 }, { kind: 'som', sound: 'coro' }],
    },
    {
      // Segredo causado (onda 4 do estudo de vegetação, kits/ancias.ts): a mata que cresce ganha no coração o plátano milenar (çınar), de tronco colossal e oco, com o cocho de água.
      id: 'cinar-milenar',
      name: 'O plátano milenar',
      note: 'O bosque cresceu junto ao vale: um plátano milenar, de tronco colossal e oco, abre a copa larga sobre o cocho de água.',
      lore: 'O plátano-oriental (çınar, Platanus orientalis) é a árvore das fontes e das praças da Anatólia: plantado junto da água, dá sombra larga ao pé das igrejas, dos mosteiros e dos caravançarais. Vive séculos, o tronco se abre em ocos onde cabem pessoas, e a casca se solta em placas e deixa manchas claras.',
      when: [{ kind: 'grupo', terrain: T.Forest, min: 9 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'cinar-ancia', scale: 1.9, size: 0.07, where: 'floresta', color: '#74a043' }, { kind: 'ceu', tint: '#e2edb4', strength: 0.3, seconds: 12 }, { kind: 'som', sound: 'brilho' }],
    },
  ],
};
