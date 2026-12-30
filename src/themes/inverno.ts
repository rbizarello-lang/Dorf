import { T } from '../core/tiles';
import type { HouseKind, Theme } from './types';

// Inverno Nórdico: o Inverno de antes, agora com o melhor da Terra dos Vikings, que saiu da lista. Ficam
// a casa longa de turfa, o estabur, o drakkar, o capuz, a moldura de madeira com o corvo e os nomes das
// cartas. Saem o verde de verão, o carvalho, a data do século X e o trem a vapor. As regras ficam como
// eram, então uma partida salva deste tema continua valendo.
//
// Um fiorde no meio do inverno, sem data: o campo de cultivo virou LAGO CONGELADO (rachaduras, buracos de
// pesca, tenda e varal de peixe seco), a trilha é de trenó puxado por rena, a noite tem aurora boreal e
// a maravilha é a stavkirke de Heddal. Os kits estão em src/render/kits/inverno.ts, nordico.ts (o Centro da vila) e
// heddal.ts (a maravilha); a arquitetura, em docs/propostas/arquitetura/. O que ainda falta (casa de sauna, segundo
// marco) está em docs/TEMAS.md.

/** As casas de antes do estudo da arquitetura (`?arquitetura=base`, docs/propostas/arquitetura/). */
const HOUSES_BEFORE: HouseKind[] = [
    // Stuga vermelha (falu) de moldura branca. Pelo menos três cores de telhado escuras: telhado branco
    // sobre chão branco é o risco de legibilidade do tema (a neve de telhado virá do shader). Telhado de
    // uma família só, quente contra a neve fria: telha de madeira alcatroada (marrom quase preto), um
    // vermelho de chapa e a turfa seca; o azul-ardósia e o verde se anulavam com o marrom (item 2.1).
    { weight: 0.32, body: 'cottage', roof: 'gable', walls: ['#9a3b2e', '#8c4a2c', '#6b3a2e', '#b8863a', '#2f4a5c', '#d8c8a8', '#c9a77c'], roofs: ['#4a3c32', '#3c3029', '#56463a', '#8a3a2a', '#4e3e34', '#f4f7fb'], trim: '#f4f7fb', trimStyle: 'tabuado', chimney: true },
    // Casa longa de turfa (Vikings): telhado de grama seca, com um toque de neve.
    { weight: 0.3, body: 'long', roof: 'turf', walls: ['#8a6a48', '#7a5a3e', '#96744e', '#a8845a', '#5e4630', '#b89870'], roofs: ['#6e6a48', '#7a7450', '#625e40', '#74704c', '#cfdbe3'], trim: '#4a3626', trimStyle: 'tabuado', chimney: true },
    { weight: 0.16, body: 'long', roof: 'gable', walls: ['#9a3b2e', '#7a2e24', '#d8c8a8', '#b8863a', '#2f4a5c'], roofs: ['#4a3c32', '#8a3a2a', '#3c3029', '#5a4a3c', '#56463a'], trim: '#f4f7fb', trimStyle: 'tabuado', chimney: true },
    // Estabur e celeiro de turfa; casa de mercador de Bergen, estreita e alta.
    { weight: 0.1, body: 'annex', roof: 'turf', walls: ['#8a6a48', '#7a5a3e', '#96744e', '#a8845a', '#5e4630'], roofs: ['#6e6a48', '#7a7450', '#625e40', '#74704c'], trim: '#4a3626', trimStyle: 'tabuado', chimney: true, minor: true },
    { weight: 0.08, body: 'tall', roof: 'steep', walls: ['#9a3b2e', '#b8863a', '#2f4a5c', '#d8c8a8', '#6b3a2e'], roofs: ['#4a3c32', '#8a3a2a', '#3c3029', '#56463a'], trim: '#f4f7fb', trimStyle: 'tabuado', chimney: true, minor: true },
];

/**
 * Telhas de madeira avermelhada, telha de barro e turfa cor de palha: o que separa a casa da neve de longe é o matiz quente. Os quase
 * pretos (`ROOFS_BEFORE`) faziam da vila uma mancha, e os grisalhos (`ROOFS_GRAY`) sumiam no azul da sombra.
 */
const HOUSES: HouseKind[] = [
  // Stuga: troncos e turfa no Vilarejo, depois a tábua vermelha (falu) de moldura branca. Telhado de uma família só, quente
  // contra a neve fria: tabuinha alcatroada (marrom quase preto), um vermelho de telha e o branco raro.
  { weight: 0.32, body: 'cottage', roof: 'gable', roofAt: { 1: 'turf' }, trimAt: { 1: 'laft' }, walls: ['#9a3b2e', '#8c4a2c', '#6b3a2e', '#b8863a', '#d6ad55', '#d8c8a8', '#c9a77c'], roofs: ['#9c6448', '#855442', '#ab7450', '#b04a34', '#905a44', '#f4f7fb'], trim: '#f4f7fb', trimStyle: 'tabuado', chimney: 'pedra' },
  // Casa longa de troncos e turfa (dos vikings ao século XIX): relva no telhado inteiro e a fumaça pela cumeeira.
  { weight: 0.3, body: 'long', roof: 'turf', walls: ['#8a6a48', '#7a5a3e', '#96744e', '#a8845a', '#5e4630', '#b89870'], roofs: ['#a8935a', '#b5a066', '#9a8650', '#ae9a5e'], trim: '#4a3626', trimStyle: 'laft', chimney: true },
  { weight: 0.16, body: 'long', roof: 'gable', roofAt: { 1: 'turf' }, trimAt: { 1: 'laft' }, walls: ['#9a3b2e', '#7a2e24', '#d8c8a8', '#b8863a', '#d6ad55'], roofs: ['#9c6448', '#b04a34', '#855442', '#a46c4e', '#ab7450'], trim: '#f4f7fb', trimStyle: 'tabuado', chimney: 'pedra' },
  // Casa de troncos e turfa com o estabur encostado; a casa de mercador de Bergen, estreita e alta, que no Vilarejo é o loft de
  // troncos. (A chaminé fica: tirá-la mudaria os sorteios da peça e o antes e depois de `?arquitetura=base` sairia em outra vila.)
  { weight: 0.1, body: 'annex', roof: 'turf', walls: ['#8a6a48', '#7a5a3e', '#96744e', '#a8845a', '#5e4630'], roofs: ['#a8935a', '#b5a066', '#9a8650', '#ae9a5e'], trim: '#4a3626', trimStyle: 'laft', chimney: true, minor: true },
  { weight: 0.08, body: 'tall', roof: 'steep', roofAt: { 1: 'turf' }, trimAt: { 1: 'laft' }, walls: ['#9a3b2e', '#b8863a', '#d6ad55', '#d8c8a8', '#6b3a2e'], roofs: ['#9c6448', '#b04a34', '#855442', '#ab7450'], trim: '#f4f7fb', trimStyle: 'tabuado', chimney: 'pedra', minor: true },
];
/** Os telhados grisalhos da leva 2 (`?neve=base`). */
const ROOFS_GRAY = [['#877b6e', '#75706a', '#968a7a', '#9c5444', '#857466', '#f4f7fb'], ['#96906a', '#a49c72', '#878260', '#9a946e'], ['#877b6e', '#9c5444', '#75706a', '#94887a', '#968a7a'], ['#96906a', '#a49c72', '#878260', '#9a946e'], ['#877b6e', '#9c5444', '#75706a', '#968a7a']];
/** O chão da vila na neve: pisado azulado entre as casas, caminhos e ruas mais fundos, neve fofa nos quintais e terra e palha à porta. No inverno não há horta. */
const VILLAGE_GROUND: NonNullable<Theme['villageGround']> = { base: '#d3dde8', yard: '#fbfdff', path: '#8ea3c0', pave: '#c0cddc', litter: ['#7d6450', '#b79a5c'], cover: 0.02, tuft: 0.12, tread: 0.95, beds: false };
/** Os mesmos tipos com os telhados escuros de antes (`?paleta=base`). */
const ROOFS_BEFORE = [['#4a3c32', '#3c3029', '#56463a', '#8a3a2a', '#4e3e34', '#f4f7fb'], ['#6e6a48', '#7a7450', '#625e40', '#74704c'], ['#4a3c32', '#8a3a2a', '#3c3029', '#5a4a3c', '#56463a'], ['#6e6a48', '#7a7450', '#625e40', '#74704c'], ['#4a3c32', '#8a3a2a', '#3c3029', '#56463a']];

export const inverno: Theme = {
  id: 'inverno',
  name: 'Inverno Nórdico',
  era: 'Escandinávia · no inverno, sem data',
  period: 'contemporanea',
  tagline: 'Casas longas de turfa, cabanas vermelhas, drakkars no fiorde e pinhais sob a neve.',
  terrainNames: ['Neve', 'Taiga', 'Lago gelado', 'Aldeia', 'Fiorde', 'Trilha de trenó'],
  terrainColors: ['#e6eef5', '#2e5a4c', '#a9cfe3', '#9a3b2e', '#2e5f78', '#8c7a5c'],
  bg: '#cdd2d8',
  voidFill: '#d6dbe0',
  voidLine: '#e6eaee',
  surround: 'mar',
  sun: '#fff1e0',
  sunIntensity: 2.0,
  sunDir: [-0.4, 0.75, -0.55],
  // Sol forte: com 1,15 a neve saía cinza (L* 72); com 1,7 ela chega a L* 80. Com 1,95 a encosta de frente para o sol estourava.
  diorama: { key: 1.7, fill: 1, lamps: 0.5 },
  hemiSky: '#eef4ff',
  hemiGround: '#8f9aa8',
  hemiIntensity: 1.45,
  ground: ['#eef3f7', '#dfe7ee', '#d2e0ea', '#e4e7ea', '#e6eef4', '#eef3f7'],
  villageGround: VILLAGE_GROUND,
  side: '#6b7a8a',
  sideDark: '#3b4654',
  water: '#2e5f78',
  bank: '#ffffff',
  road: 'dirt',
  roadBed: '#a9b3bf',
  roadDetail: '#6d7886',
  sleeper: '#5b4a3e',
  // Trilha de trenó: sulcos de patins na neve e um trenó de rena (o trem a vapor saiu).
  vehicle: 'sled',
  terminus: 'sleighshed',
  epoch: { station: { kit: 'abrigo-toras' }, ruin: { kit: 'pedra-runica' }, coin: { kit: 'argola' }, watermill: { kit: 'naust', both: true, base: 'kvernhus' }, lighthouse: { kit: 'pira', both: true } },
  store: 'paiol',
  hives: 'tronco',
  lilies: false,
  vehicleColors: ['#6a4a34', '#a83a2e'],
  // Na trilha, a raide dos sámi: renas em fila, cada uma com o seu trenó de carga.
  drove: { kind: 'renas', beasts: [6, 8], coats: ['#6e5e4e', '#7d6a56', '#8a7862', '#5c4c3e'] },
  forest: [
    // Taiga no inverno (estudo da vegetação): o abeto-da-noruega estreito e escuro, o pinheiro-silvestre de tronco
    // alaranjado e copa só no alto (a árvore dos morros de pedra e da turfa), a bétula sem folhas, de tronco branco e ramos
    // arroxeados, e uma parte das coníferas carregada de neve.
    // Faixas de altitude pelo platô (`alt`, onda 4): no alto a taiga rareia em pinheiro solto e bétula torta de montanha, e as
    // coníferas carregam mais neve.
    { geo: 'conifer', weight: 0.3, colors: ['#2e5a4c', '#3b6b58', '#24493f', '#355f52'], alt: [1.2, 1, 0.7] },
    { geo: 'spire', weight: 0.2, colors: ['#24493f', '#2a5446', '#1f4238'], alt: [1.2, 1, 0.6] },
    { geo: 'scots', weight: 0.2, colors: ['#3f6a5c', '#356052', '#477462'], alt: [0.8, 1, 1.5] },
    { geo: 'birchbare', weight: 0.16, colors: ['#7a5a62', '#6a4c58', '#8a6a6a'], alt: [0.7, 1, 1.8] },
    { geo: 'conifer', weight: 0.06, colors: ['#dfe9ee', '#cfdde4'], alt: [0.5, 1, 2] },
    // Onda 2: a sorveira, que guarda os cachos de bagas vermelhas no inverno (a árvore plantada junto das casas, contra o azar).
    { geo: 'rowan', weight: 0.08, colors: ['#6a4c58', '#7a5a62'], alt: [1.8, 0.8, 0.3] },
  ],
  // A vegetação de antes do estudo (docs/propostas/vegetacao/): `?vegetacao=base` a devolve.
  floraBefore: {
    forest: [
      { geo: 'conifer', weight: 0.48, colors: ['#2e5a4c', '#3b6b58', '#24493f', '#355f52'] },
      { geo: 'spire', weight: 0.17, colors: ['#24493f', '#2a5446', '#1f4238'] },
      { geo: 'birch', weight: 0.2, colors: ['#dfe9ee', '#cfdde4'] },
      { geo: 'conifer', weight: 0.15, colors: ['#dfe9ee', '#cfdde4'] },
    ],
  },
  trunk: '#4b3a30',
  treesPerSector: [5, 8],
  // Estudo da arquitetura (docs/propostas/arquitetura/): as eras contam a história. No Sítio, só casas longas de troncos e turfa
  // (`early`); no Vilarejo, as casas de troncos com turfa e a abertura de fumaça na cumeeira (`trimAt`, `roofAt`); no Entreposto
  // chega a tábua pintada de vermelho de Falun, ocre, branco e amarelo, com o telhado de tabuinha alcatroada ou de telha e a
  // chaminé de pedra (o tijolo é de outro lugar), e a casa comprida de tábua sobe para sobrado. A casa longa de turfa fica em todas.
  streetHouses: 'nordicas',
  houses: HOUSES,
  paletteBefore: { houses: HOUSES.map((h, i) => ({ ...h, roofs: ROOFS_BEFORE[i] })) },
  // O Sítio: casas longas de troncos sob a turfa, um pouco menores, a madeira ainda crua.
  early: { roof: 'turf', trimStyle: 'laft', trim: '#4a3626', tone: '#e6dccb', scale: 0.88 },
  archBefore: { houses: HOUSES_BEFORE, early: undefined, center: 'hall', centerScale: undefined, wonder: { name: 'Grande Stavkirke', core: 'stave', colors: ['#4a3226', '#3d4652', '#c9a24a'] } },
  jardim: 'inverno',
  landmark: 'stave',
  landmarkChance: 0.1,
  landmarkColors: ['#4a2e22', '#2e2420', '#c9a24a'],
  window: '#ffcf7a',
  mill: 'stilt',
  // Pórtico de dragões na entrada da vila (madeira escura e neve na travessa).
  gate: { style: 'dragon', colors: ['#4a2e22', '#e6eef5'] },
  bridge: { style: 'wood', colors: ['#5a3a26', '#cfd6dc'] },
  barn: { style: 'stabbur', colors: ['#995137', '#dce8ec', '#47342c'] },
  crops: [
    // O lago congelado no lugar da lavoura: gelo azulado com rachaduras e buracos de pesca, e um pesqueiro
    // (tenda, varal) em muitas parcelas. É a primeira cultura: a aba da emenda herda a cor dela.
    { style: 'icefield', weight: 0.78, colors: ['#d4ebf8', '#c2e0f2', '#e4f3fb'], soil: '#3f7fb0', rim: '#2b5578', glaze: '#4c8cbc' },
    // Um campo em cada quatro continua de cevada sob a neve (o laço com a economia dos vikings).
    { style: 'barley', weight: 0.22, colors: ['#d9c9a0', '#e6dbc0', '#cbbb92'], soil: '#dfe6ec' },
  ],
  grass: ['#e9f0f5', '#d9e3ea', '#f4f8fb'],
  // Zimbro e urze escuros: a neve do topo vem do material (a moita quase branca de antes sumia na neve como uma placa).
  bush: ['#3b6b58', '#45604c', '#5b5a46'],
  flowers: ['#ffffff', '#cfe3ff'],
  // Onda 3: o que aparece acima da neve. Urze e zimbro em almofada rasteira, hastes de palha seca e o caniço cor de palha.
  undergrowth: { bush: 'tufts', grass: 'straw', flower: 'bell', reed: 'dry' },
  // Arrumação (onda 4 do estudo da vegetação): as bétulas na beira do caminho e a sorveira do terreiro (a árvore da casa).
  hedgerows: [{ geo: 'birchbare', colors: ['#dfe9ee', '#cfdde4'], along: 'via', chance: 0.4, gap: 0.2 }],
  squareTree: { geo: 'rowan', colors: ['#6a4c58', '#7a5a62'], scale: 1.9 },
  rock: '#8c96a3',
  ore: { color: '#8a5a3a', chance: 0.04 },
  berry: '#b0202a',
  // Detalhes vivos: secador de bacalhau, lenha sob telhado, barris e medas de feno nos quintais; o rebanho de renas com o pastor.
  details: {
    // Detalhes parados por lugar; `tier` é a camada da peça em que entram (o cenário cresce com o mapa).
    scatter: [
      // Quintal.
      { kit: 'secador', where: 'quintal', weight: 1, colors: ['#ffffff'] },
      { kit: 'lenha', where: 'quintal', weight: 1, colors: ['#6a4a3a', '#7a5a44', '#5a4034'] },
      { kit: 'barris', where: 'quintal', weight: 0.5, colors: ['#c8bca8', '#b8ac98'] },
      { kit: 'feno', where: 'quintal', weight: 0.5, colors: ['#c9b072', '#b8a060'] },
      { kit: 'sacos', where: 'quintal', tier: 1, weight: 0.5, colors: ['#c8bca8', '#b8ac98'] },
      { kit: 'cestos', where: 'quintal', tier: 1, weight: 0.5, colors: ['#9ab0b8', '#a83a4a'] },
      { kit: 'tina', where: 'quintal', tier: 2, weight: 0.3, colors: ['#e8e0d0', '#a8322a'] },
      { kit: 'cerca', where: 'quintal', tier: 2, weight: 0.5, colors: ['#ffffff'] },
      // Pracinha.
      { kit: 'barris', where: 'praca', tier: 2, weight: 1, colors: ['#c8bca8', '#b8ac98'] },
      { kit: 'lenha', where: 'praca', tier: 2, weight: 0.6, colors: ['#6a4a3a', '#5a4034'] },
      // Beira do caminho.
      { kit: 'marco', where: 'rua', tier: 1, weight: 1, colors: ['#8c96a3', '#7a8490'] },
      { kit: 'lenha', where: 'rua', tier: 2, weight: 0.5, colors: ['#6a4a3a', '#7a5a44'] },
      // Lavoura.
      { kit: 'cestos', where: 'lavoura', tier: 1, weight: 1, colors: ['#9ab0b8', '#b8c4c8'] },
      { kit: 'secador', where: 'lavoura', tier: 2, weight: 0.6, colors: ['#ffffff'] },
      // Prado.
      { kit: 'feno', where: 'prado', tier: 1, weight: 1, colors: ['#c9b072', '#b8a060'] },
      { kit: 'marco', where: 'prado', tier: 2, weight: 0.5, colors: ['#8c96a3', '#7a8490'] },
      { kit: 'lenha', where: 'prado', tier: 2, weight: 0.4, colors: ['#6a4a3a', '#5a4034'] },
      // Orla da mata.
      { kit: 'lenha', where: 'mata', tier: 1, weight: 1, colors: ['#6a4a3a', '#7a5a44', '#5a4034'] },
      { kit: 'cestos', where: 'mata', tier: 2, weight: 0.4, colors: ['#a83a4a', '#5a3a6a'] },
      // Margem.
      { kit: 'secador', where: 'margem', tier: 1, weight: 1, colors: ['#ffffff'] },
      { kit: 'rede', where: 'margem', tier: 1, weight: 0.8, colors: ['#6a7480', '#8a8a7a'] },
      { kit: 'barris', where: 'margem', tier: 2, weight: 0.5, colors: ['#c8bca8', '#b8ac98'] },
    ],
    stalls: ['#a8322a', '#2f4f6f'],
    wares: ['seco', 'la', 'pao', 'queijo', 'mel'],
    herd: { chance: 0.3, size: [3, 5], shepherd: 0.5 },
    hens: { chance: 0.3, colors: ['#f4efe4', '#8a5a3a', '#4a4038'] },
    dog: { chance: 0.4, colors: ['#e8e8e8', '#8a8f96', '#5a5048'] },
    fisher: 0.5,
    woodcutter: 0.45,
    campfire: 0.6,
    bonfire: 0.7,
    bunting: ['#a8322a', '#2f4f6f', '#e8e0d0'],
    garden: 0.3,
    meadow: 0.25,
    fence: ['#6a5442', '#7a6450'],
  },
  animals: { kind: 'reindeer', colors: ['#5c4c3e', '#48392c', '#6e5e4e'] },
  // Bichos de passagem: o alce (raro e solitário, na mata) e a raposa-do-ártico no campo nevado, do fim da tarde à noite: branca, "azul" (cinzenta) ou castanha, para se ler na neve.
  // Aves do lugar no céu (estudo das aves, dezembro de 2026): ver `SkyBirdKit` e `MigrantKit` em types.ts.
  migration: { kit: 'cisne', colors: ['#f6f4ee', '#1a1816', '#e8c43a'], n: [5, 9], every: 60 },
  skyBirds: { kit: 'corvo', colors: ['#17181c', '#22232a', '#101114'] },
  birdsAdded: ['migration', 'skyBirds'],
  fauna: [
    { kind: 'moose', weight: 1, colors: ['#5a4636', '#4a3a2e', '#68503c'], where: 'floresta', chance: 0.14 },
    { kind: 'fox', weight: 1, colors: ['#f2f6f9', '#6f7986', '#b89c78'], time: ['tarde', 'noite'], where: 'prado', chance: 0.18 },
  ],
  // Bichos e marcos que sumiam no chão na vista de jogo (leva 4; a raposa, leva 10); `?bichos=base` repõe estas cores de antes.
  coresBefore: { animals: ['#a39482', '#8c7c69', '#b8aa97'], fauna: { fox: ['#f2f6f9', '#dfe6ec', '#d6c8b4'] } },
  // Vento uivando, gelo que estala e, ao longe, o sino da vila.
  ambience: [
    { kind: 'vento', weight: 0.8 },
    { kind: 'gelo', weight: 0.55 },
    { kind: 'sinos', weight: 0.3 },
  ],
  // Aurora boreal à noite (U.aurora, só no céu e no reflexo do mar).
  skyFx: 'aurora',
  boat: 'longship',
  boatColors: ['#5f4530', '#a9392c'],
  lily: '#f4f9fc',
  smoke: '#ffffff',
  dust: '#ab9572',
  weather: { kind: 'snow', colors: ['#ffffff', '#e8f0fb'], density: 1.0 },
  ownWeather: { kind: 'blizzard' },
  sparkle: '#ffffff',
  // Rabo de andorinha com a cruz nórdica; nos telhados, a grimpa dourada.
  flag: { cut: 'nordica', field: '#a8322e', colors: ['#f4f1e8'], roof: 'grimpa' },
  ui: { accent: '#9a3b2e', panel: '#f7fafd', ink: '#1f2a36', soft: '#5f6f80', frame: 'madeira', emblem: 'corvo', thread: '#dfe8f0' },
  // Pacote de arte (A1, `?arte`): sobre a neve a tabela pesa menos e o reflexo das nuvens no mar quase some (o júri cego viu neve
  // estourada e brilho demais na água); o mar fica tão escuro quanto o dos outros temas de mar.
  art: { lut: { light: '#ffd6a8', shadowK: 0.12, mid: 0.96 }, lutK: 0.6, shadow: [0.08, 0.13, 0.3], cloudGlint: 0.35 },
  grade: { shadow: '#4a78b8', light: '#cfe3ff', saturation: 0.92 },
  atmos: { haze: 1.4, hazeColor: '#d5e4f2', wind: 0.9, filter: [0.94, 0.98, 1.06] },
  season: 3,
  fieldSnow: 0.03,
  roofSnow: 1,
  neveBefore: { diorama: { key: 1.15, fill: 0.85, lamps: 0.5 }, houses: HOUSES.map((h, i) => ({ ...h, roofs: ROOFS_GRAY[i] })), villageGround: { ...VILLAGE_GROUND, base: '#c3d0de', path: '#7e93b0', pave: '#b4c2d2' }, roofSnow: undefined },
  // Gelo no próprio chão do lago (05/12/2026): manchas de gelo limpo e leitoso, rachaduras e neve soprada, contínuas de peça em
  // peça; poucos buracos, em volta das tendas, com o pescador ao lado. `?gelo=base` volta ao lago de lâmina e à moita de antes.
  // Segunda rodada (22/12/2026): azul-turquesa médio, sempre um degrau mais claro que o rio (água é borda estrita: os dois não se confundem).
  iceFields: { deep: '#3f83ab', milk: '#86bcd6', snow: '#eef3f7', shore: '#b2dedd', holes: 0.45 },
  lakeBefore: { iceFields: { deep: '#1f5b86', milk: '#6fa9cf', snow: '#eef3f7', holes: 0.45 } },
  iceBefore: { iceFields: undefined, bush: ['#3b6b58', '#dfe9ee'], undergrowth: { bush: 'cushion', grass: 'straw', reed: 'dry' } },
  relief: { amp: 0.9, style: 'serra', peaksOutOfTown: true, form: 'alpina', levels: 2, snow: true, rock: '#56616f', range: { height: 5.2, density: 0.6, spread: 0.85, treeline: 0.45, pasture: 0.45, snowline: 1.1, forest: '#3c4f4a', meadow: '#dfe7ee', stone: '#5f6a78' } },
  // Luz de rua (estudo da luz, onda 2): o cesto de ferro com fogo sobre a estaca alcatroada.
  streetLight: { kit: 'tocha', color: '#3a2e26' },
  synergy: { lumber: 'Lenhadores e serraria', mill: 'Estabur de peixe', pasture: 'Curral de renas', apiary: 'Colmeias de hidromel' },
  blessingNames: { cartographers: 'Navegadores', builders: 'Construtores de salões', pilgrims: 'Escaldos' },
  folk: { skin: '#e8c4a8', hat: 'hood', hatColor: '#a83a2e', dress: 'nordico' },
  music: { scale: [0, 2, 3, 5, 7, 8, 10], timbre: 'pluck' },
  wonder: { name: 'Stavkirke de Heddal', core: 'heddal', colors: ['#4a3226', '#3d4652', '#c9a24a'] },
  levels: ['Sítio', 'Casario', 'Vilarejo', 'Aldeia do fiorde', 'Entreposto', 'Porto mercante', 'Burgo', 'Burgo do bispo', 'Burgo do rei', 'Capital do Norte'],
  center: 'tun',
  centerScale: 2,
  // Regras v15: saem as 55 peças, a chance menor de missão e o +3 por serraria (bônus de interação baixa o placar); com a
  // produção das construções, 52 peças e taiga +2 passavam da meta de ±8% (docs/propostas/regras/PLANO.md).
  rules: { matchBonus: { [T.Forest]: 3 }, seasonLock: 3 },
  // Easter eggs: só cosméticos (data e hora do aparelho) ou decididos pela partida (peças, grupos, bordas, sorte).
  eggs: [
    {
      id: 'aurora-solsticio',
      name: 'Aurora do solstício',
      note: 'Solstício de inverno: a aurora boreal acorda mesmo de dia.',
      // A pista que sai do gatilho ("em dezembro") seria a mesma do trenó de Natal.
      hint: 'Só acontece nos dias mais curtos do ano.',
      when: [{ kind: 'data' }],
      holidays: [{ month: 12, day: 20, until: { month: 12, day: 22 } }],
      effect: [{ kind: 'ceu', tint: '#7fe6c0', strength: 0.3, seconds: 0, aurora: 0.55 }, { kind: 'som', sound: 'coro' }],
    },
    {
      id: 'treno-do-natal',
      name: 'Trenó de rena',
      note: 'Uma luz vermelha cruza o céu: é o trenó de rena.',
      when: [{ kind: 'data' }],
      holidays: [{ month: 12, day: 24, until: { month: 12, day: 25 } }],
      once: true,
      effect: [{ kind: 'evento', event: 'treno' }, { kind: 'som', sound: 'sinos' }],
    },
    {
      id: 'hugin-e-munin',
      name: 'Hugin e Munin',
      note: 'Hugin e Munin, os corvos de Odin, sobrevoam o lago congelado.',
      when: [{ kind: 'grupo', terrain: T.Field, min: 5 }],
      effect: [{ kind: 'evento', event: 'corvos' }, { kind: 'som', sound: 'brilho' }],
    },
    {
      // J5.2: a neve aberta que cresce num campo só ganha a toca da raposa-do-ártico, com o rastro de pegadas que
      // chega até ela, e duas raposas passam a viver ali (a qualquer hora, não só da tarde ao amanhecer): a branca e a "azul",
      // a variedade cinzenta da espécie, que é a que se vê de longe sobre a neve.
      id: 'raposa-branca',
      name: 'A raposa branca',
      note: 'A neve ficou larga e quieta: um rastro de pegadas leva a uma toca entre as pedras, e duas raposas-do-ártico passam a viver ali.',
      lore: "A raposa-do-ártico troca o pelo castanho do verão por um branco espesso no inverno; a variedade 'azul' fica cinzenta o ano inteiro. Nos contos finlandeses é a cauda de uma raposa, varrendo a neve dos montes, que acende a aurora boreal: 'revontulet', os fogos da raposa.",
      when: [{ kind: 'grupo', terrain: T.Grass, min: 12 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'toca', scale: 1.2, where: 'prado' }, { kind: 'rastro', kit: 'pegada', n: 9, scale: 1.6, color: '#6483b0' }, { kind: 'bichos', animal: 'fox', n: 2, colors: ['#f6f9fb', '#8f9db3'] }, { kind: 'som', sound: 'brilho' }],
    },
    {
      id: 'troll-da-ponte',
      name: 'Troll da ponte',
      note: 'Um troll de pedra espreita ao lado da ponte.',
      when: [{ kind: 'bordas', terrain: T.Water, min: 2, max: 2 }, { kind: 'bordas', terrain: T.Village, min: 1 }, { kind: 'sorte', chance: 0.2 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'troll', scale: 2.8, where: 'margem', color: '#6a7480' }],
    },
    {
      // Segredo causado (onda 4 do estudo de vegetação, kits/ancias.ts): a mata que cresce ganha no coração o freixo da fazenda (o tuntre), nodoso, nu, com neve nos galhos e corvos.
      id: 'freixo-da-fazenda',
      name: 'O freixo da fazenda',
      note: 'A mata fechou a ponta da fazenda: um freixo velho e nodoso estende os galhos nus, com corvos pousados, e alguém deixou leite ao pé dele.',
      lore: 'Nas fazendas da Escandinávia o tuntre (vårdträd, a árvore guardiã) ficava junto da casa e protegia a família e o gado: não se cortava um galho dele, e se derramava leite ou cerveja nas raízes. Muitos eram freixos, olmos ou tílias. Na mitologia nórdica o freixo é Yggdrasil, a árvore que sustenta os mundos.',
      when: [{ kind: 'grupo', terrain: T.Forest, min: 10 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'freixo-ancia', scale: 1.6, size: 0.07, where: 'floresta' }, { kind: 'ceu', tint: '#dfeaf5', strength: 0.3, seconds: 12 }, { kind: 'som', sound: 'brilho' }],
    },
  ],
  ruleNote: 'Taiga cerrada: cada borda de taiga encaixada vale 3 pontos a mais. A paisagem fica no inverno, e o pasto rende +3.',
};
