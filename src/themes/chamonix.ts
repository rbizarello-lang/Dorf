import { T } from '../core/tiles';
import type { HouseKind, Theme } from './types';

// O fundo do vale fica verde no verão. A neve pertence aos cumes, acima da faixa de abetos.
/** As casas de antes do estudo da arquitetura (`?arquitetura=base`, docs/propostas/arquitetura/). */
const HOUSES_BEFORE: HouseKind[] = [
    { weight: 0.51, body: 'cottage', roof: 'gable', walls: ['#65452f', '#78533b', '#87634a', '#5d4032'], roofs: ['#3c4855', '#4d5964', '#485560'], trim: '#53392b', door: '#455e41', chimney: true, scale: 1.08 },
    { weight: 0.32, body: 'sobrado', roof: 'hip', walls: ['#ded6bf', '#e5dcc8', '#d6c8b1', '#ddd0bf'], roofs: ['#424b55', '#56616a', '#505660'], trim: '#6c685a', door: '#694638', chimney: true, scale: 1.13 },
    { weight: 0.17, body: 'annex', roof: 'gable', walls: ['#785d48', '#927b60', '#a09078'], roofs: ['#455360', '#50565d', '#614a40'], trim: '#543d2e', minor: true },
];

// O tema nasceu como Chamonix e virou "Alpes" em dezembro de 2026 (docs/propostas/arquitetura/ALPES.md): o id fica, para
// ninguém perder partida, recorde nem caderno. `?arquitetura=base` põe de volta o nome, a paleta e as casas de antes.
const FAUNA_BEFORE: Theme['fauna'] = [
  { kind: 'deer', weight: 1, colors: ['#8a6247', '#aa7c58'], where: 'floresta', chance: 0.14 },
  { kind: 'fox', weight: 1, colors: ['#a45b33', '#bb7341'], time: ['tarde', 'noite'], where: 'prado', chance: 0.12 },
  { kind: 'duck', weight: 1, colors: ['#f1ece0', '#8a7a62', '#6a7458'], time: 'dia', where: 'agua', chance: 0.35 },
];
const GROUND_BEFORE: Theme['ground'] = ['#84a35d', '#516c45', '#a2a155', '#bab59c', '#9ca9a4', '#90917f'];

const HOUSES: Theme['houses'] = [
  // Chalé: base caiada, madeira em cima, telhado baixo de tabuinhas com pedras e balcão de gerânios.
  { weight: 0.4, body: 'cottage', roof: 'chalet', walls: ['#6f4630', '#7d5238', '#8a6042', '#5f3d2c'], roofs: ['#8a5b3e', '#704932', '#9a6e48', '#7c5338'], base: '#f3eee4', trim: '#4a3324', trimStyle: 'chale', door: '#3f5a40', chimney: true, scale: 1.08 },
  // O chalé grande de fazenda: térreo de alvenaria caiada, andar de madeira clara de lariço e o balcão corrido.
  { weight: 0.22, body: 'sobrado', roof: 'chalet', walls: ['#8a6042', '#96704e', '#7d5238', '#a07a56'], roofs: ['#8a5b3e', '#704932', '#9a6e48'], base: '#f5f0e6', trim: '#4a3324', trimStyle: 'chale', door: '#694638', chimney: true, scale: 1.13 },
  // Casa engadina: bloco largo de cal com os cantos e o friso riscados, portão em arco, balcão fechado e telhado de lajes.
  { weight: 0.2, body: 'sobrado', roof: 'lajes', walls: ['#f6f1e8', '#f3ecdd', '#f0d9b0', '#f7f3ec'], roofs: ['#7c7872', '#8a857d', '#706c67'], trim: '#979185', trimStyle: 'esgrafito', door: '#6b4a33', chimney: true, scale: 1.1 },
  // Casa de pedra do lado italiano: pedra aparente, telhado de lajes, balcão aberto com o milho a secar. Vira sobrado na terceira era.
  { weight: 0.18, body: 'cottage', roof: 'lajes', walls: ['#b0a48f', '#a69a86', '#b3a996', '#9c917f'], roofs: ['#7c7872', '#8a857d', '#706c67'], trim: '#5a4636', trimStyle: 'pedra', door: '#5a4030', chimney: true, scale: 1.06 },
];
/** Os telhados de antes, um terço de tabuinha prateada e lajes no cinza do chão; `?tom=base` os devolve (`restoreTones`). */
const ROOFS_GREY = [['#86583c', '#74492f', '#9a9ea0', '#8b7a6a'], ['#86583c', '#74492f', '#9a9ea0'], ['#8f8a82', '#9c968c', '#847e75'], ['#8a857d', '#958f86', '#7d7870']];
const TOM_BEFORE: Partial<Theme> = { houses: HOUSES.map((h, i) => ({ ...h, roofs: ROOFS_GREY[i] })), villageGround: undefined, fieldRows: undefined };

export const chamonix: Theme = {
  id: 'chamonix',
  name: 'Alpes',
  era: 'Suíça, Saboia e norte da Itália · 1860 a 1910',
  period: 'contemporanea',
  tagline: 'Chalés de base caiada e telhado largo com pedras, gerânios nos balcões, prados de feno e a torrente verde do degelo.',
  terrainNames: ['Prado alpino', 'Mata de abetos', 'Campo de feno', 'Vila', 'Torrente', 'Ferrovia do vale'],
  terrainColors: ['#a3c05c', '#295840', '#d8c25a', '#87665a', '#3fa7ae', '#594d46'],
  bg: '#bfcdd3',
  voidFill: '#d9dfd4',
  voidLine: '#d6dee1',
  surroundLook: { relief: 0.15, scale: 4.5, stretch: 2, angle: 70, tint: '#f4f6f4', patch: 0.9, byHeight: true, drift: 0.006, wash: '#b3c2cc' },
  // Sem a grade no entorno inteiro (`U.grade`), as casas livres precisam se ler sozinhas sobre a névoa clara do vale.
  surroundGrid: '#8593a0',
  sun: '#fff1d6',
  sunIntensity: 2.45,
  sunDir: [-0.48, 0.76, -0.4],
  hemiSky: '#e5f0ff',
  hemiGround: '#7b825c',
  hemiIntensity: 1.55,
  // Prado claro de verão, vila de cal e cascalho claro: longe do chão do Oriente (a paleta medida pela thread de novos temas).
  ground: ['#a0bc5a', '#4a6a42', '#c4b659', '#d0c9b6', '#a9b4ae', '#96968a'],
  groundBefore: ['#84a35d', '#516c45', '#a2a155', '#b2ad94', '#9ca9a4', '#90917f'],
  side: '#717573',
  sideDark: '#454b4e',
  // Água de degelo: turquesa leitosa, com margem de cascalho claro.
  water: '#55bcc0',
  bank: '#d3d3c6',
  road: 'rail',
  roadBed: '#8b8d83',
  roadDetail: '#555d62',
  sleeper: '#5f4939',
  vehicle: 'steam',
  terminus: 'chalet',
  platform: { deck: 'tabua', wall: '#efe4cf', wood: '#6b4630', roof: '#6d6a68', trim: '#b5402f' },
  epoch: { well: { kit: 'cocho' }, ruin: { kit: 'torre-medieval' }, lighthouse: { kit: 'mirante-alpino', name: 'Torre-mirante' } },
  store: 'paiol',
  vehicleColors: ['#9e3d32', '#34373c'],
  forest: [
    // Andares dos Alpes (estudo da vegetação): o lariço claro e ralo, a única conífera que perde as agulhas; o abeto-vermelho
    // escuro; o pinheiro-cembro no limite das árvores; e o bordo de copa cheia junto dos chalés, no lugar da bétula.
    // Faixas de altitude pelo platô (`alt`, onda 4): o bordo embaixo, junto dos chalés; o abeto no meio; o cembro no alto.
    { geo: 'larch', weight: 0.38, colors: ['#7fa052', '#8cab5a', '#739848'], alt: [0.8, 1.2, 1.1] },
    { geo: 'spire', weight: 0.3, colors: ['#254e37', '#315c40', '#3c6342'], alt: [1.1, 1.3, 0.45] },
    { geo: 'arolla', weight: 0.16, colors: ['#2c5044', '#345c4c', '#28483e'], alt: [0.25, 0.8, 2.6] },
    { geo: 'round', weight: 0.16, colors: ['#5f8f4a', '#6f9c52', '#55843f'], alt: [2, 0.6, 0.12] },
  ],
  // A vegetação de antes do estudo (docs/propostas/vegetacao/): `?vegetacao=base` a devolve.
  floraBefore: {
    forest: [
      { geo: 'spire', weight: 0.5, colors: ['#254e37', '#315c40', '#3c6342'] },
      { geo: 'conifer', weight: 0.38, colors: ['#365d3b', '#487348', '#567c4b'] },
      { geo: 'birch', weight: 0.12, colors: ['#75934e', '#87a65c', '#65874f'] },
    ],
    flowers: ['#f6ebc4', '#eac267', '#9a8aaa'],
    bush: ['#507044', '#6c8a4f'],
    slopeTrees: ['spire', 'conifer'],
  },
  trunk: '#584936',
  treesPerSector: [6, 9],
  // Uma casa de cada região (docs/propostas/arquitetura/ALPES.md, opção A): o chalé do Oberland e da Saboia, a casa engadina
  // de esgrafito e a casa de pedra do Vale de Aosta e do Ticino.
  streetHouses: 'alpinas',
  houses: HOUSES,
  // Entre as casas, terra clara de saibro e quintal verde de pasto: com o chão, a rua e metade dos telhados no mesmo cinza, a vila virava uma mancha.
  villageGround: { base: '#e4dac0', yard: '#94b650', path: '#f0e6cc', pave: '#d2c8b0', litter: ['#dccc98', '#cbb68a'], cover: 0.05, tuft: 0.16 },
  tomBefore: TOM_BEFORE,
  // A primeira era é o alpe de verão: cabanas de tronco escurecido pelo sol, sem a base de cal.
  early: { tone: '#8f7a68', trim: '#3e2c22', trimStyle: 'tabuado', scale: 0.9 },
  archBefore: {
    name: 'Chamonix', era: 'Alpes franceses · início do século XX',
    tagline: 'Chalés e hospedarias de telhado cinza, prados de feno e o Arve aos pés do Mont Blanc.',
    terrainNames: ['Prado alpino', 'Mata de abetos', 'Campo de feno', 'Vila', 'Arve', 'Ferrovia do vale'],
    terrainColors: ['#8bad62', '#295840', '#d0b25f', '#87665a', '#568397', '#594d46'],
    ground: GROUND_BEFORE, water: '#709eaa', bank: '#c2c5b6', grass: ['#769453', '#97af63', '#afbb71'],
    houses: HOUSES_BEFORE, villageGround: undefined, early: undefined, eraHouses: false, mill: 'granary',
    center: 'spire', centerScale: undefined, landmark: 'church', landmarks: undefined, landmarkScale: undefined, landmarkColors: ['#e0dac8', '#535d68', '#ad946e'],
    wonder: { name: 'Ponte do Montenvers', core: 'trestle', colors: ['#827163', '#424c54', '#9e3d32'] },
    barn: { style: 'schuur', colors: ['#79573e', '#474f58', '#9a876d'] }, fauna: FAUNA_BEFORE,
  },
  // A igreja de torre de bulbo, em escala: passa de duas vezes a cumeeira de um chalé.
  jardim: 'alpes',
  landmark: 'bulbo',
  cornerHomes: 2,
  // O campanário românico de pedra do lado italiano (Aosta, Ticino) divide as vilas com a torre de bulbo.
  landmarks: [{ kind: 'campanile', weight: 0.4, colors: ['#a9a59a', '#8a8d8e', '#d6d0c0'] }],
  landmarkScale: 1.5,
  landmarkChance: 0.12,
  landmarkColors: ['#f1ece0', '#7a5a44', '#b9b2a4'],
  window: '#ffd59b',
  mill: 'raccard',
  millByWater: true,
  bridge: { style: 'stone', colors: ['#9b9e98', '#c0bfb3'] },
  // As hastes baixas e os tons do capim maduro representam as parcelas de feno.
  fieldRows: { depth: 0.6 },
  crops: [
    { style: 'spelt', weight: 1, colors: ['#e8bc52', '#f0ca66', '#dcae46', '#f2d27c'], soil: '#b5984e' },
  ],
  barn: { style: 'fenil', colors: ['#6f4630', '#9a9ea0', '#a9a69c'] },
  grass: ['#86a653', '#a3bd62', '#bccb74'],
  // Arbustos: o verde do amieiro e o escuro do pinheiro-mugo. Onda 3: a alpenrose (rododendro-ferrugíneo) é a moita baixa coberta
  // de flor, não mais uma bola rosa inteira; e o prado de feno floresce em tapete.
  bush: ['#507044', '#6c8a4f', '#2f4a3a'],
  undergrowth: { bush: 'bloom', bushAccent: '#d8527a', flower: 'carpet' },
  // Arrumação (onda 4 do estudo da vegetação): a tília da praça da aldeia.
  squareTree: { geo: 'round', colors: ['#5f8f4a', '#6c9a52'], scale: 1.9 },
  // Pomar de macieiras altas junto à aldeia (Obstgarten), com o capim do pasto por baixo.
  orchard: { geo: 'apple', colors: ['#6f9a4a', '#7ca552', '#668f44'], chance: 0.25, pitch: 0.21, scale: 0.68 },
  // Prado de feno florido: leontodo e botão-de-ouro, margarida, alpenrose e o azul da genciana.
  flowers: ['#f6ebc4', '#eac267', '#d8527a', '#3f5fc4', '#9a8aaa'],
  rock: '#81898a',
  // Detalhes vivos: lenha sob telhado, bebedouro de pedra, medas de feno e varal nos quintais; o lavrador e o espantalho; as vacas com o pastor; a lavadeira no riacho.
  details: {
    // Detalhes parados por lugar; `tier` é a camada da peça em que entram (o cenário cresce com o mapa).
    scatter: [
      // Quintal.
      { kit: 'lenha', where: 'quintal', weight: 1, colors: ['#5a4638', '#6a5040', '#4a3a30'] },
      { kit: 'feno', where: 'quintal', weight: 0.7, colors: ['#d0b870', '#c0a860'] },
      { kit: 'bebedouro', where: 'quintal', weight: 0.6, colors: ['#a8a49a', '#98948a'] },
      { kit: 'varal', where: 'quintal', weight: 0.6, colors: ['#a83a2f', '#3f5f8a', '#d8b84a'] },
      { kit: 'vasos', where: 'quintal', tier: 1, weight: 0.8, colors: ['#c8322a', '#e86a5a', '#d8443a'] },
      { kit: 'cerca', where: 'quintal', tier: 1, weight: 0.6, colors: ['#ffffff'] },
      { kit: 'cestos', where: 'quintal', tier: 1, weight: 0.5, colors: ['#c8452f', '#e8c86a'] },
      { kit: 'tina', where: 'quintal', tier: 1, weight: 0.4, colors: ['#f0ead8', '#3f5f8a'] },
      { kit: 'sacos', where: 'quintal', tier: 2, weight: 0.4, colors: ['#d8ccb0', '#c8bc9c'] },
      // Pracinha.
      { kit: 'bebedouro', where: 'praca', tier: 2, weight: 1, colors: ['#a8a49a', '#98948a'] },
      { kit: 'vasos', where: 'praca', tier: 2, weight: 0.8, colors: ['#c8322a', '#e86a5a'] },
      // Beira do caminho.
      { kit: 'marco', where: 'rua', tier: 1, weight: 1, colors: ['#a8a49a', '#98948a'] },
      { kit: 'lenha', where: 'rua', tier: 2, weight: 0.5, colors: ['#5a4638', '#6a5040'] },
      // Lavoura.
      { kit: 'feixes', where: 'lavoura', tier: 1, weight: 1, colors: ['#d0b870', '#c0a860'] },
      { kit: 'sacos', where: 'lavoura', tier: 2, weight: 0.5, colors: ['#d8ccb0', '#c8bc9c'] },
      { kit: 'cestos', where: 'lavoura', tier: 2, weight: 0.4, colors: ['#c8452f', '#e8c86a'] },
      // Prado.
      { kit: 'bebedouro', where: 'prado', tier: 1, weight: 0.8, colors: ['#a8a49a', '#98948a'] },
      { kit: 'feno', where: 'prado', tier: 1, weight: 0.8, colors: ['#d0b870', '#c0a860'] },
      { kit: 'cerca', where: 'prado', tier: 2, weight: 0.5, colors: ['#ffffff'] },
      { kit: 'marco', where: 'prado', tier: 2, weight: 0.3, colors: ['#98948a', '#81898a'] },
      // Orla da mata.
      { kit: 'lenha', where: 'mata', tier: 1, weight: 1, colors: ['#5a4638', '#6a5040', '#4a3a30'] },
      { kit: 'cestos', where: 'mata', tier: 2, weight: 0.4, colors: ['#b88a5a', '#c8452f'] },
      // Margem.
      { kit: 'tina', where: 'margem', tier: 1, weight: 0.5, colors: ['#f0ead8', '#a83a2f'] },
      { kit: 'cestos', where: 'margem', tier: 1, weight: 0.5, colors: ['#9ab0b8', '#c8452f'] },
      { kit: 'rede', where: 'margem', tier: 2, weight: 0.4, colors: ['#6a7468', '#8a8a6a'] },
    ],
    stalls: ['#a83a2f', '#2f5f4a'],
    wares: ['queijo', 'pao', 'mel', 'maca', 'la'],
    farmer: 0.4,
    scarecrow: { chance: 0.3, colors: ['#a83a2f', '#3f5f8a', '#8a6a4a'] },
    herd: { chance: 0.4, size: [3, 5], shepherd: 0.6 },
    washer: 0.45,
    hens: { chance: 0.4, colors: ['#f4efe4', '#c8743a', '#3a3430'] },
    dog: { chance: 0.4, colors: ['#e8dcc8', '#a8643a'] },
    fisher: 0.45,
    woodcutter: 0.45,
    campfire: 0.5,
    bonfire: 0.5,
    bunting: ['#a83a2f', '#f0ead8', '#2f5f4a'],
    garden: 0.35,
    meadow: 0.5,
    fence: ['#7a5a3e', '#8a6a4a'],
  },
  animals: { kind: 'cow', colors: ['#643e2e', '#825c45', '#e1d8c7'] },
  // Bichos e marcos que sumiam no chão na vista de jogo (leva 4); `?bichos=base` repõe estas cores de antes.
  coresBefore: {
    fauna: { duck: ['#f1ece0', '#8a7a62', '#6a7458'], ibex: ['#8a6a4c', '#9a7a58', '#7a5c44'] },
  },
  // Aves do lugar no céu (estudo das aves, dezembro de 2026): ver `SkyBirdKit` e `MigrantKit` em types.ts.
  migration: { kit: 'grou', colors: ['#9fa1a1', '#2a2826', '#b8302a'], n: [9, 15], every: 60 },
  skyBirds: { kit: 'gralha', colors: ['#15161a', '#1f2026', '#f0cc3c'] },
  birdsAdded: ['migration', 'skyBirds'],
  fauna: [
    { kind: 'deer', weight: 1, colors: ['#8a6247', '#aa7c58'], where: 'floresta', chance: 0.14 },
    { kind: 'fox', weight: 1, colors: ['#a45b33', '#bb7341'], time: ['tarde', 'noite'], where: 'prado', chance: 0.12 },
    { kind: 'duck', weight: 1, colors: ['#473524', '#30241a', '#54422e'], time: 'dia', where: 'agua', chance: 0.35 },
    // A cabra-montês e a marmota de sentinela, de dia no prado alpino (a raposa fica com a tarde e a noite).
    { kind: 'ibex', weight: 1, colors: ['#5c4432', '#6a503a', '#4e382a'], time: 'dia', where: 'prado', chance: 0.2 },
    { kind: 'marmot', weight: 1.2, colors: ['#9a7650', '#876443', '#a88860'], time: 'dia', where: 'prado', chance: 0.2 },
  ],
  ambience: [{ kind: 'agua', weight: 0.75 }, { kind: 'aves', weight: 0.6 }, { kind: 'sinos', weight: 0.28 }],
  boat: 'rowboat',
  boatColors: ['#76563e', '#b19571'],
  lily: '#dce6d6',
  smoke: '#d6dad7',
  dust: '#a8977a',
  weather: { kind: 'pollen', colors: ['#fff2ca', '#ebefd2'], density: 0.32 },
  sparkle: '#f4f5de',
  // A cruz branca no vermelho, que é da Suíça e da Saboia.
  flag: { cut: 'cruz', field: '#c02f2a', colors: ['#f7f4ea'], roof: 'pano' },
  ui: { accent: '#315d55', panel: '#f2efe2', ink: '#293531', soft: '#596761', frame: 'pedra', emblem: 'lirio', thread: '#a5423a' },
  // Pacote de arte (A1, `?arte`): o pergaminho em volta, claro demais contra a ilha, desce como o dos temas secos; a tabela fica.
  art: { land: 0.75 },
  // Cartaz de turismo em litografia: cobalto, verde-pinho, ocre, vermelho de telhado e o marinho do traço.
  quadro: { style: 'poster', colors: ['#1d3f8f', '#4f86c6', '#a9cbe6', '#f4f1e6', '#23452f', '#3f7a3a', '#9cbf3b', '#e0c35a', '#b4472f', '#6e3b26', '#d9cfc0', '#8f8a86', '#1b2233'], title: 'Alpes', motto: 'Vale, alpe e viaduto', sheet: '#f4f1e6', ink: '#f6f1e4', accent: '#1d3f8f', second: '#b4472f' },
  grade: { shadow: '#6a82a0', light: '#f0dfb9', saturation: 0.95 },
  atmos: { haze: 1.1, hazeColor: '#c8d8df', wind: 0.68, filter: [0.99, 1, 1.05] },
  season: 1,
  // Na encosta só sobem o cembro e o lariço (o andar subalpino); o abeto fica na mata de baixo.
  relief: { amp: 0.83, style: 'serra', peaksOutOfTown: true, form: 'alpina', tall: 1.3, snow: true, rock: '#727c83', levels: 2, villageStep: 0.19, crest: 0.4, slopeTrees: ['arolla', 'larch'], range: { height: 6.4, density: 0.72, treeline: 1.0, pasture: 1.55, snowline: 2.15, forest: '#3d5a40', stone: '#8d949a' } },
  // Onde a vila encosta no pé de uma serra, o ombro dela ganha um marco de pedras e uma cordada sobe do chalé até ele.
  ascent: { colors: ['#e8341c', '#f5c518', '#f08a24'], cairn: '#7d817f' },
  eggs: [
    {
      id: 'cordada',
      name: 'A cordada',
      note: 'Dois montanhistas saem do chalé presos à mesma corda e sobem até o ombro da serra.',
      lore: 'Em 8 de agosto de 1786, Jacques Balmat, caçador de cristais de Chamonix, e o médico Michel-Gabriel Paccard chegaram ao alto do Mont Blanc. Em 1821 os guias do vale fundaram a Compagnie des Guides de Chamonix: o cliente subia preso ao guia pela mesma corda, e marcos de pedras empilhadas mostravam a trilha a quem viesse depois.',
      // A pista do Almanaque (J5.1): o gatilho `cena` não diz nada por si, então o tema a escreve.
      hint: 'Leve a vila até o pé de uma serra.',
      // O marco e a subida valem para todo encontro de vila com o pé de uma serra (`ascent`); o ovo só dá o aviso e o som, na primeira vez.
      when: [{ kind: 'cena', scene: 'cordada' }],
      effect: [{ kind: 'som', sound: 'sinos' }],
    },
    {
      // Segredo causado (onda 4 do estudo de vegetação, kits/ancias.ts): a mata que cresce ganha no coração o lariço milenar, de casca fendida e copa rala e alta, com o muro do pasto.
      id: 'larico-milenar',
      name: 'O lariço milenar',
      note: 'O bosque fechou: no coração dele um lariço milenar, de casca fendida, estende os galhos caídos sobre o muro do pasto.',
      lore: 'O lariço (Larix decidua) é a conífera dos Alpes que troca as agulhas no outono, e os velhos passam de oitocentos anos: a casca grossa e fendida o protege do fogo e do frio. Os Urlärchen perto da capela de Santa Gertrudes, no Val d’Ultimo, no Sul do Tirol, são tidos como os mais velhos dos Alpes. Nas pastagens de altitude, os lariços grandes eram deixados em pé para a sombra do gado.',
      when: [{ kind: 'grupo', terrain: T.Forest, min: 10 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'larico-ancia', scale: 1.5, size: 0.07, where: 'floresta', color: '#a9b246' }, { kind: 'ceu', tint: '#e6efc4', strength: 0.3, seconds: 12 }, { kind: 'som', sound: 'brilho' }],
    },
  ],
  // Luz de rua (estudo da luz, onda 2): a lanterna de ferro em poste de lariço, com telhadinho.
  streetLight: { kit: 'alpina', color: '#6b4a32' },
  synergy: { lumber: 'Serraria do vale', mill: 'Celeiro de feno', pasture: 'Pasto de verão', apiary: 'Colmeias do prado' },
  blessingNames: { cartographers: 'Guias do maciço', builders: 'Mestres carpinteiros', pilgrims: 'Hospedeiros do vale' },
  // A désalpe: no meio dos rebanhos, um desce do alpe enfeitado, de vacas ruças, malhadas e pardas.
  fete: { kind: 'desalpe', coats: ['#e6d8c0', '#9a6a48', '#cdb08a', '#6b5245', '#efe4d0', '#a8825f', '#8a7a6c'] },
  folk: { skin: '#daba9d', hat: 'cap', hatColor: '#4f5558', dress: 'alpino' },
  music: { scale: [0, 2, 4, 5, 7, 9, 11], timbre: 'bell' },
  wonder: { name: 'Viaduto de Landwasser', core: 'landwasser', colors: ['#857f76', '#5a5e62', '#b3352b'], span: 'viaduto' },
  levels: ['Alpe de verão', 'Aldeia dos pastores', 'Vila do vale', 'Vila dos guias', 'Estação alpina', 'Estação dos hotéis', 'Grande hotel', 'Estação de inverno', 'Cidade da montanha', 'Capital do alpinismo'],
  center: 'alpe',
  centerScale: 2,
};
