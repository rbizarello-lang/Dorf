import { T } from '../core/tiles';
import type { HouseKind, Theme } from './types';

// Brasil Dourado: fusão dos antigos Cerrado Dourado e Minas Colonial num Brasil interior, entre os
// séculos XVIII e XIX e sem ano exato (o café em larga escala e a maria-fumaça mineira são do XIX).
// Do Cerrado vêm os ipês, os buritis, a cana, o café, a luz de fim de tarde e o pólen; do Colonial,
// o casario caiado, o barroco, a tropa de mulas no caminho de pedra e a ponte de pedra. Saíram a
// ferrovia desde o começo (o caminho de pedra é a espinha; o trem só chega na terceira era, `railway`), a araucária dominante, o mar e o azul-acinzentado frio do fundo.
//
// Etapa T4, o aprofundamento: o café em terraço (com cafezal em florada) e o canavial com engenho são a assinatura
// dos campos; o prado é de cerrado (árvores tortas, cupinzeiros); a fauna é ema, lobo-guará e tamanduá, com bandos de
// araras no céu; o carro de boi e a tropa de mulas andam pelo caminho de pedra ("Estrada Real" é o nome de um modo de
// jogo, por isso nenhum elemento do tema usa esse nome); serras de rocha vermelha com mata no topo; o entorno é a chapada de capim.

/** Cal das paredes: brancos quentes. */
const CAL = ['#fbf7ee', '#f7f2e6', '#fffaf0', '#f4eedd', '#f9f4e8', '#f6f0e0', '#fbf7ee'];
/** Telha de barro, sempre vermelha. */
const TELHA = ['#b5542f', '#c4623a', '#a44a2c', '#8a4a32', '#d07a48', '#b86a44'];

/** As casas de antes do estudo da arquitetura (`?arquitetura=base`, docs/propostas/arquitetura/). */
const HOUSES_BEFORE: HouseKind[] = [
    // Sobrado caiado de esquadria azul-colonial (Ouro Preto, Tiradentes): dois andares mais largos que altos, com sacada de ferro.
    { weight: 0.35, body: 'sobrado', trimStyle: 'caiado', roof: 'colonial', walls: ['#fbf7ee', '#f4eedd', '#fffaf0', '#f1e3c0', '#f2a888', '#bfd8e0'], roofs: ['#b5542f', '#c4623a', '#a44a2c', '#8a4a32', '#d07a48', '#6f8f7a'], trim: '#2f6fa8' },
    // Casa térrea de cores do Cerrado, numa gama menor que a de antes.
    { weight: 0.35, body: 'cottage', trimStyle: 'caiado', roof: 'colonial', walls: ['#fbf7ee', '#f6e27a', '#8ec3e6', '#f19b8a', '#b9e1a4', '#f1e3c0'], roofs: ['#b5502f', '#c4623a', '#a8452a', '#8a4a32', '#6f9e8e'], trim: '#d19a2e' },
    // Fazenda: casa comprida com varanda.
    { weight: 0.2, body: 'long', trimStyle: 'caiado', roof: 'colonial', walls: ['#fbf7ee', '#eee6d6', '#f2a888', '#9fc0d0'], roofs: ['#b5542f', '#c4623a', '#8a4a32', '#d07a48'], trim: '#a8402f' },
    // Paiol e cumeeira cruzada, raros.
    { weight: 0.08, body: 'annex', trimStyle: 'caiado', roof: 'colonial', walls: ['#fbf7ee', '#eee6d6', '#f2a888', '#9fc0d0'], roofs: ['#b5542f', '#c4623a', '#8a4a32', '#d07a48'], trim: '#a8402f', minor: true },
    { weight: 0.06, body: 'cottage', trimStyle: 'caiado', roof: 'cross', walls: ['#fbf7ee', '#f1e3c0', '#f2a888', '#f2c88a', '#bfd8e0'], roofs: ['#b5542f', '#c4623a', '#a44a2c', '#8a4a32'], trim: '#2f7a52', minor: true },
];

/** `?marco=brasil-base`: as ermidas e a chance de marco de antes das ermidas térreas (ver `main.ts`). */
export const BRASIL_LANDMARK_BASE = {
  landmarks: [{ kind: 'ermida', weight: 0.35, colors: ['#fbf7ee', '#b5542f', '#2f6fa8'] }],
  landmarkChance: 0.13,
} satisfies Partial<Theme>;

/** Serras e chapadões do entorno de antes (`?paleta=base`). */
const RELIEF_BEFORE: NonNullable<Theme['relief']> = { amp: 0.75, style: 'serra', levels: 2, rock: '#b0583a', crown: '#3f7a44', range: { height: 3.2, density: 0.7, spread: 1.45, form: 'domo', giant: { form: 'serra', scale: 1.45, share: 0.14 }, treeline: 0.9, pasture: 99, snowline: 99, forest: '#3f7a44', meadow: '#b9ad5c', stone: '#b0603f' } };

const CROPS: Theme['crops'] = [
  // A roça do ciclo do ouro (D3 do estudo da vegetação): milho, mandioca e cana são a maioria; o café, que só pesa em Minas
  // depois de 1860, fica com menos de um quinto e sem patamar (no Brasil as ruas do cafezal seguem a curva de nível, sem terraço).
  { style: 'corn', weight: 0.26, colors: ['#93b84a', '#a3c455'], soil: '#a06a44' },
  { style: 'cassava', weight: 0.2, colors: ['#5f8f46', '#6a9a4e', '#58853f'], soil: '#9a5a36' },
  { style: 'sugarcane', weight: 0.24, colors: ['#86b04a', '#9cc457', '#78a442'], soil: '#a5603a' },
  { style: 'coffee', weight: 0.12, colors: ['#3f7a3a', '#4a8a40'], soil: '#8a4a30' },
  { style: 'coffeebloom', weight: 0.06, colors: ['#3f7a3a', '#4a8a40'], soil: '#8a4a30' },
  { style: 'cotton', weight: 0.12, colors: ['#f8f6f0'], soil: '#6f7f3a' },
];

export const brasil: Theme = {
  id: 'brasil',
  name: 'Brasil Dourado',
  era: 'Brasil interior · Minas Gerais e Cerrado, séculos XVIII e XIX',
  period: 'moderna',
  tagline: 'Casario caiado, ipês floridos, buritis e o caminho de pedra dos tropeiros entre as serras.',
  terrainNames: ['Cerrado', 'Grota', 'Lavoura', 'Arraial', 'Ribeirão', 'Caminho de Pedra'],
  terrainColors: ['#c2b25a', '#387a4a', '#86b04a', '#fbf7ee', '#4f9fa8', '#b9ab94'],
  bg: '#f1dcb4',
  voidFill: '#f5e4c0',
  voidLine: '#faeed6',
  surround: 'chapada',
  surroundLook: { relief: 0.26, scale: 3.6, stretch: 1.8, angle: 15, tint: '#e4eadb', patch: 0.38, byHeight: true, tint2: '#b89a72', detail: 0.6, night: 0.75 },
  surroundGrid: '#646440',
  sun: '#ffe0b0',
  sunIntensity: 2.5,
  sunDir: [-0.55, 0.8, 0.4],
  hemiSky: '#f2f6fb',
  hemiGround: '#a8653e',
  hemiIntensity: 1.3,
  // Cerrado aberto, no verde das águas, contra a grota verde-escura; a vila fica no tom claro e frio do casario caiado,
  // 8 de L* acima do cerrado (item 2.1: era '#cdb98f', L* 76, só 4 acima).
  ground: ['#9cb450', '#4a7d45', '#a5663f', '#e2d2ac', '#a8b88a', '#c3ae96'],
  // O mar de morros em volta: capim de serra verde e frio com a neblina da manhã parada nos vales, contra o cerrado claro, os
  // telhados e a terra vermelha da ilha. O oliva fechado de antes pesava em volta dela.
  surroundColors: ['#a6bd8a', '#96705a'],
  groundBefore: ['#c4b05a', '#4a7d45', '#a5663f', '#cdb98f', '#a8b88a', '#bba690'],
  side: '#9a5a38',
  sideDark: '#57301f',
  water: '#4f9fa8',
  bank: '#e6cfa8',
  road: 'stone',
  roadBed: '#b9ab94',
  roadDetail: '#8a7c68',
  sleeper: '#5a4a3a',
  // Carro de boi com a mula de tropa atrás: [corda e jugo, palha da coberta e bruacas da mula].
  vehicle: 'oxcart',
  drove: { kind: 'mulas', beasts: [7, 9], coats: ['#7a5a42', '#5e4a3a', '#8c7a68', '#a3683f', '#4a3a32'] },
  // Na era da Vila Rica chega a bitolinha: a Estrada de Ferro Oeste de Minas (1881), de 0,762 m, com locomotiva Baldwin a lenha.
  railway: { era: 2, min: [3, 3], train: 'mineira', bed: '#a8835f', rail: '#6d6a66', sleeper: '#5c432f', colors: ['#2f4a3a', '#a8432c', '#7a2f28'], depot: ['#f7f1e3', '#2f5d7c', '#b5542f'] },
  terminus: 'venda',
  platform: { deck: 'laje', wall: '#f7f1e3', wood: '#2f5d7c', roof: '#b5542f', trim: '#f3dfae' },
  epoch: { well: { kit: 'chafariz', both: true }, station: { kit: 'rancho' }, ruin: { kit: 'lavra' }, watermill: { kit: 'fuba', name: 'Moinho de fubá' }, lighthouse: { kit: 'mirante', name: 'Mirante' } },
  store: 'paiol',
  hives: 'tronco',
  vehicleColors: ['#7a5238', '#d9c08a'],
  forest: [
    // Cerrado (estudo da vegetação): a árvore torta de casca grossa e copa rala (pequi, pau-terra, lixeira) e os ipês de
    // quatro cores, que florescem sem folha na seca.
    { geo: 'tortuosa', weight: 0.26, colors: ['#7a9a4a', '#869f55', '#6a8a40'] },
    // Onda 2: o ipê em flor não tem folha. A forma é a galharia escura com um cacho de cor na ponta de cada galho, e não a
    // copa cheia da cerejeira, que o Brasil dividia com o Oriente.
    { geo: 'ipe', weight: 0.14, colors: ['#f2c12e', '#f5cf3a', '#e8b21e'] },
    { geo: 'ipe', weight: 0.09, colors: ['#e96fae', '#d85c9e', '#f18cc0'] },
    { geo: 'ipe', weight: 0.04, colors: ['#f6efe4', '#efe4d2'] },
    { geo: 'ipe', weight: 0.05, colors: ['#c58ad0', '#b872c8', '#d9a0d8'] },
    // Grota e quintal: a mangueira, cúpula larga e escura que desce quase ao chão (a copa redonda era a mesma do Egito). O buriti, palmeira de leque, só anda em fila pela vereda (peça com água); a macaúba e
    // o jerivá, de folha em pena, ficam no pasto e no quintal. A palmeira-de-cera que havia aqui é dos Andes.
    { geo: 'mango', weight: 0.2, colors: ['#35683c', '#3f7a44', '#2f5e38'] },
    { geo: 'buriti', weight: 0.1, colors: ['#5f9a40', '#6aa545', '#548c3a'], near: 'agua' },
    { geo: 'palm', weight: 0.12, colors: ['#4f8a3a', '#5f9a40'] },
  ],
  // A vegetação de antes do estudo (docs/propostas/vegetacao/): `?vegetacao=base` a devolve.
  floraBefore: {
    forest: [
      { geo: 'olive', weight: 0.24, colors: ['#7a9a4a', '#869f55', '#6a8a40'] },
      { geo: 'blossom', weight: 0.14, colors: ['#f2c12e', '#f5cf3a', '#e8b21e'] },
      { geo: 'blossom', weight: 0.09, colors: ['#e96fae', '#d85c9e', '#f18cc0'] },
      { geo: 'blossom', weight: 0.04, colors: ['#f6efe4', '#efe4d2'] },
      { geo: 'blossom', weight: 0.05, colors: ['#c58ad0', '#b872c8', '#d9a0d8'] },
      { geo: 'round', weight: 0.2, colors: ['#3f7a44', '#4f8a48', '#35683c'] },
      { geo: 'waxpalm', weight: 0.1, colors: ['#5f9a40', '#6aa545'] },
      { geo: 'palm', weight: 0.12, colors: ['#4f8a3a', '#5f9a40'] },
    ],
    crops: [
      { style: 'coffee', weight: 0.3, colors: ['#3f7a3a', '#4a8a40'], soil: '#8a4a30' },
      { style: 'coffeebloom', weight: 0.14, colors: ['#3f7a3a', '#4a8a40'], soil: '#8a4a30' },
      { style: 'sugarcane', weight: 0.3, colors: ['#86b04a', '#9cc457', '#78a442'], soil: '#a5603a' },
      { style: 'corn', weight: 0.13, colors: ['#93b84a', '#a3c455'], soil: '#a06a44' },
      { style: 'cotton', weight: 0.13, colors: ['#f8f6f0'], soil: '#a86a44' },
    ],
    terraces: { levels: 3, styles: ['coffee', 'coffeebloom'] },
  },
  trunk: '#5a3b2a',
  treesPerSector: [3, 6],
  streetHouses: 'mineiras',
  houses: [
    // Casario mineiro (D2 do estudo da arquitetura): a parede é caiada e a cor fica na esquadria, nos cunhais e na cimalha de
    // madeira pintada (azul, verde, sangue-de-boi, ocre). De vez em quando uma casa ocre ou rosa.
    // Sobrado de balcão de treliça, azul-colonial ou verde.
    { weight: 0.22, body: 'sobrado', trimStyle: 'rotula', roof: 'colonial', walls: [...CAL, '#f1d9a0'], roofs: TELHA, trim: '#2f6fa8', door: '#28598a' },
    { weight: 0.13, body: 'sobrado', trimStyle: 'rotula', roof: 'colonial', walls: CAL, roofs: TELHA, trim: '#2f7a52', door: '#276544' },
    // Casa térrea de porta e janela, de esquadria ocre ou sangue-de-boi.
    { weight: 0.22, body: 'cottage', trimStyle: 'rotula', roof: 'colonial', walls: [...CAL, '#f0c8b4'], roofs: TELHA, trim: '#d19a2e', door: '#8a5a2a' },
    { weight: 0.15, body: 'cottage', trimStyle: 'rotula', roof: 'colonial', walls: CAL, roofs: TELHA, trim: '#a8402f', door: '#8c3526' },
    // Fazenda: casa comprida com varanda.
    { weight: 0.2, body: 'long', trimStyle: 'rotula', roof: 'colonial', walls: [...CAL, '#f1d9a0'], roofs: TELHA, trim: '#2f6fa8', door: '#28598a' },
    // Paiol, raro.
    { weight: 0.08, body: 'annex', trimStyle: 'rotula', roof: 'colonial', walls: CAL, roofs: TELHA, trim: '#2f7a52', door: '#276544', minor: true },
  ],
  // A primeira era é o arraial das lavras: pau a pique sem cal, coberto de sapé.
  early: { tone: '#d2b48c', roof: 'sape', scale: 0.88 },
  archBefore: {
    houses: HOUSES_BEFORE, early: undefined,
    landmark: 'baroque', landmarks: undefined, landmarkScale: undefined, landmarkColors: ['#fbf7ee', '#b5542f', '#c9962e'],
    center: undefined, centerScale: undefined,
    wonder: { name: 'Santuário do Bom Jesus', core: 'church', colors: ['#fbf7ee', '#8a4a32', '#c9962e'] },
  },
  // A igreja de irmandade, de torres cilíndricas e frontão sinuoso, domina o arraial; em parte das vilas, a capela das primeiras lavras.
  jardim: 'brasil',
  landmark: 'matriz',
  // Nos povoados, mais ermidas térreas. A silhueta da matriz passa a pontuar a vila em vez de se repetir no horizonte.
  landmarks: [{ kind: 'ermida', weight: 0.64, colors: ['#fbf7ee', '#b5542f', '#2f6fa8'] }],
  landmarkScale: 1.5,
  landmarkChance: 0.10,
  // [cal, telha, cantaria]
  landmarkColors: ['#fbf7ee', '#b5542f', '#c9bfa6'],
  // Do rancho de tropeiros à Casa de Câmara e Cadeia.
  center: 'camara',
  centerScale: 2.3,
  window: '#ffd98a',
  mill: 'engenho',
  // Porteira da fazenda onde a estrada entra na vila.
  gates: [{ style: 'porteira', colors: ['#7a5238', '#d8b24a'] }],
  bridge: { style: 'stone', colors: ['#b8b0a0', '#9a9284'] },
  barn: { style: 'paiol', colors: ['#94704c', '#b85437', '#553a28'] },
  // Sítios de cafezal: caixa-d'água junto ao rio, curral de zebus no pasto, carroça na estrada, sede perto da vila.
  farmstead: { chance: 0.45, second: 0.35 },
  fieldRows: { depth: 0.7 },
  crops: CROPS,
  // Cupinzeiros de terra vermelha pelo cerrado.
  groundKits: [{ kit: 'cupinzeiro', chance: 0.55, colors: ['#a55a38', '#b06a42', '#94502e', '#bf7448'], count: [1, 3] }],
  grass: ['#8ba842', '#a8b64c', '#769c40'],
  bush: ['#7a8a3e', '#8e9540', '#5f8a44'],
  flowers: ['#f2c12e', '#e96fae', '#ffffff', '#c58ad0'],
  // Onda 3: o chão do cerrado. Capim em touceira alta, a canela-de-ema (caule escuro com a roseta no alto) no lugar da moita
  // redonda, a sempre-viva de haste comprida e a taboa no brejo.
  undergrowth: { grass: 'tussock', bush: 'rosette', flower: 'stalk', reed: 'cattail' },
  // Arrumação (onda 4 do estudo da vegetação): o cerrado é ralo e a mata ciliar, fechada; os buritis em fila na vereda; e a mangueira da praça.
  forestOpen: { dry: 0.62, wet: 1.3 },
  hedgerows: [{ geo: 'buriti', colors: ['#5f9a40', '#6aa545', '#548c3a'], along: 'agua', chance: 0.65, gap: 0.19 }],
  squareTree: { geo: 'mango', colors: ['#35683c', '#3f7a44'], scale: 2.0 },
  // Laranjal do quintal mineiro: laranjeiras de copa fechada em grade, ao lado das casas e da roça.
  orchard: { geo: 'orange', colors: ['#2f6a34', '#3a7a3c', '#2a5e30'], chance: 0.3, pitch: 0.18, scale: 0.6 },
  // No cerrado o ano tem duas estações: as águas (o capim verde e alto) e a seca (o capim vira palha dourada e parte das árvores
  // perde a folha). Não neva: a estação fria é a "Seca".
  seasonLook: {
    0: { name: 'Chuvas', ground: { color: '#86a843', amount: 0.42 } },
    1: { name: 'Verão', ground: { color: '#9aa84a', amount: 0.2 } },
    2: { name: 'Estiagem', ground: { color: '#d2b04e', amount: 0.35 }, leaf: { color: '#b89a4e', amount: 0.3, share: 0.3 }, fallen: { colors: ['#c09a54', '#8a5e36'], amount: 0.3 } },
    3: { name: 'Seca', snow: 0, ground: { color: '#d8b458', amount: 0.6 }, leaf: { color: '#a8875a', amount: 0.5, share: 0.45 }, fallen: { colors: ['#b8905a', '#84583a'], amount: 0.4 } },
  },
  rock: '#b8805c',
  ore: { color: '#e8c04a', chance: 0.05 },
  berry: '#e8a020',
  // O zebu do pasto (e dos bois do carro): branco-acinzentado. A mula da tropa tem pelo próprio.
  // Detalhes vivos: varal colorido, horta, barris e sacas e a quitanda nos quintais; o lavrador e o espantalho no cafezal; a boiada com o boiadeiro; a lavadeira no rio.
  details: {
    // Detalhes parados por lugar; `tier` é a camada da peça em que entram (o cenário cresce com o mapa).
    scatter: [
      // Quintal.
      { kit: 'varal', where: 'quintal', weight: 1, colors: ['#d94f3a', '#e8b83a', '#3f7fb8'] },
      { kit: 'canteiro', where: 'quintal', weight: 0.8, colors: ['#4f8a3a', '#6a9a3e'] },
      { kit: 'barris', where: 'quintal', weight: 0.7, colors: ['#d8c8a0', '#c8b88c'] },
      { kit: 'banca', where: 'quintal', weight: 0.4, colors: ['#c8452f', '#2f7f5f'] },
      { kit: 'vasos', where: 'quintal', tier: 1, weight: 0.8, colors: ['#4f8a3a', '#d94f3a', '#e8b83a'] },
      { kit: 'cestos', where: 'quintal', tier: 1, weight: 0.6, colors: ['#b8322a', '#e8943a', '#e4c84a'] },
      { kit: 'sacos', where: 'quintal', tier: 1, weight: 0.6, colors: ['#d8c8a0', '#c8b88c'] },
      { kit: 'tina', where: 'quintal', tier: 2, weight: 0.5, colors: ['#f0e8d8', '#3f7fb8'] },
      { kit: 'cerca', where: 'quintal', tier: 2, weight: 0.5, colors: ['#ffffff'] },
      // Pracinha.
      { kit: 'vasos', where: 'praca', tier: 2, weight: 1, colors: ['#d94f3a', '#e8b83a', '#4f8a3a'] },
      { kit: 'marco', where: 'praca', tier: 2, weight: 0.5, colors: ['#e8e0d0', '#d8cfc0'] },
      // Beira do caminho.
      { kit: 'marco', where: 'rua', tier: 1, weight: 1, colors: ['#e8e0d0', '#d8cfc0'] },
      { kit: 'cestos', where: 'rua', tier: 2, weight: 0.4, colors: ['#e8943a', '#b8322a'] },
      // Lavoura.
      { kit: 'sacos', where: 'lavoura', tier: 1, weight: 1, colors: ['#d8c8a0', '#c8b88c'] },
      { kit: 'cestos', where: 'lavoura', tier: 1, weight: 0.8, colors: ['#b8322a', '#a82a24'] },
      { kit: 'feixes', where: 'lavoura', tier: 2, weight: 0.5, colors: ['#d8c070', '#c8b060'] },
      // Prado.
      { kit: 'bebedouro', where: 'prado', tier: 1, weight: 0.8, colors: ['#b8b0a0', '#a8a090'] },
      { kit: 'feno', where: 'prado', tier: 1, weight: 0.5, colors: ['#d0b868', '#c0a858'] },
      { kit: 'cerca', where: 'prado', tier: 2, weight: 0.4, colors: ['#ffffff'] },
      // Orla da mata.
      { kit: 'lenha', where: 'mata', tier: 1, weight: 1, colors: ['#7a5a44', '#6a4a38'] },
      { kit: 'cestos', where: 'mata', tier: 2, weight: 0.4, colors: ['#e4c84a', '#e8943a'] },
      // Margem.
      { kit: 'rede', where: 'margem', tier: 1, weight: 0.7, colors: ['#8a7a5a', '#6a8a7a'] },
      { kit: 'tina', where: 'margem', tier: 1, weight: 0.5, colors: ['#f0e8d8', '#d94f3a'] },
      { kit: 'cestos', where: 'margem', tier: 2, weight: 0.5, colors: ['#9ab0b8', '#e8943a'] },
    ],
    stalls: ['#c8452f', '#2f7f5f', '#e8b83a'],
    wares: ['banana', 'abacaxi', 'manga', 'milho', 'laranja'],
    farmer: 0.45,
    scarecrow: { chance: 0.3, colors: ['#c8452f', '#3f6f9a', '#d8c8a0'] },
    herd: { chance: 0.35, size: [3, 5], shepherd: 0.6 },
    washer: 0.6,
    hens: { chance: 0.45, colors: ['#f4efe4', '#c8743a', '#3a3430', '#d8b070'] },
    dog: { chance: 0.35, colors: ['#d8b070', '#f0e8d8', '#5a4636'] },
    fisher: 0.5,
    woodcutter: 0.3,
    campfire: 0.5,
    bonfire: 0.5,
    bunting: ['#d94f3a', '#e8b83a', '#3f7fb8', '#2f7f5f'],
    garden: 0.4,
    meadow: 0.45,
    fence: ['#8a6444', '#a07a52'],
  },
  animals: { kind: 'zebu', colors: ['#fbf9f4', '#f1ede4', '#ffffff'] },
  // Fauna do cerrado: a ema de dia, o lobo-guará do fim da tarde ao amanhecer e o tamanduá-bandeira de dia.
  // Aves do lugar no céu (estudo das aves, dezembro de 2026): ver `SkyBirdKit` e `MigrantKit` em types.ts.
  migration: { kit: 'bigua', colors: ['#23211f', '#3b332c', '#c9b48a'], n: [9, 15], every: 45 },
  birdsAdded: ['migration'],
  fauna: [
    { kind: 'rhea', weight: 0.4, colors: ['#423a32', '#50473d', '#362f29'], time: 'dia', chance: 0.22 },
    { kind: 'maned', weight: 0.3, colors: ['#d4692a', '#c85a24', '#dc7a34'], time: ['tarde', 'noite'], chance: 0.22 },
    { kind: 'anteater', weight: 0.3, colors: ['#4a423c', '#584e46', '#3c3632'], time: 'dia', chance: 0.22 },
    { kind: 'heron', weight: 1, colors: ['#f4f2ea', '#e8ece8'], time: 'dia', where: 'margem', chance: 0.35 },
  ],
  // Bichos e marcos que sumiam no chão na vista de jogo (leva 4); `?bichos=base` repõe estas cores de antes.
  coresBefore: {
    animals: ['#d8d0c4', '#c8bdac', '#e4ddd0'], fauna: { rhea: ['#8a7d6c', '#9a8c78', '#7a6e60'], anteater: ['#7a6e62', '#8a7e70', '#6a6056'] },
  },
  // Os bandos de pássaros do céu são de araras, em pares: [corpo vermelho, asa amarela, ponta azul].
  skyBirds: { kit: 'arara', colors: ['#d8262c', '#f2c12e', '#2a5fc4'], n: [2, 4] },
  // Serras e chapadões de rocha avermelhada com mata no topo (sem neve).
  relief: { ...RELIEF_BEFORE, rock: '#a5644a', before: { rock: RELIEF_BEFORE.rock! }, form: 'mesa', canopy: ['#5a9450', '#35713f'], range: { ...RELIEF_BEFORE.range!, forest: '#4c7055', meadow: '#86a066', stone: '#94705c', soft: 0.95, copses: 0.9 } },
  ambience: [
    { kind: 'cigarras', weight: 0.8 },
    { kind: 'aves', weight: 0.55 },
    { kind: 'agua', weight: 0.4 },
    { kind: 'sinos', weight: 0.35 },
  ],
  boat: 'canoe',
  boatColors: ['#7a5238', '#d9c08a'],
  lily: '#5f9a4a',
  smoke: '#f6f2ea',
  dust: '#bb8259',
  weather: { kind: 'pollen', colors: ['#fff3cf', '#f2c94c'], density: 0.6 },
  sparkle: '#fff1b0',
  // A bandeira da folia do Divino, com a pomba e as fitas.
  flag: { cut: 'divino', field: '#b8322c', colors: ['#fbf6ea', '#e6b93c'] },
  ui: { accent: '#b5502f', panel: '#fff8ec', ink: '#3a2418', soft: '#8a6248', frame: 'papel', emblem: 'ipe', thread: '#2d7a46' },
  // Pacote de arte (A1, `?arte`): a receita dos temas secos (proposta 6): a chapada em volta mais escura e um pouco mais quente (só
  // escurecida ela puxava para o oliva), sem tabela de cor.
  art: { land: 0.75, landTint: [1.04, 0.97, 0.9], lutK: 0 },
  grade: { shadow: '#5a5a8c', light: '#ffc070', saturation: 1.06 },
  atmos: { haze: 0.9, hazeColor: '#dfe6d6', wind: 0.85, filter: [1.02, 1, 0.97] },
  tomBefore: {
    fieldRows: undefined,
    crops: CROPS.map((c) => (c.style === 'cotton' ? { ...c, soil: '#a86a44' } : c)),
    surroundGrid: undefined,
    surroundLook: { relief: 0.28, scale: 3.6, stretch: 1.8, angle: 15, tint: '#9a8a58', patch: 0.32, tint2: '#b89a72', detail: 0.6 },
    surroundColors: ['#8b9a6c', '#96705a'],
    relief: { ...RELIEF_BEFORE, rock: '#a5644a', before: { rock: RELIEF_BEFORE.rock! }, form: 'mesa', canopy: ['#5a9450', '#35713f'], range: { ...RELIEF_BEFORE.range!, forest: '#4a6650', meadow: '#8c9068', stone: '#94705c' } },
  },
  paletteBefore: {
    ground: ['#c4b05a', '#4a7d45', '#a5663f', '#d9c69e', '#a8b88a', '#bba690'],
    surroundColors: undefined,
    grass: ['#b9ad52', '#c9bc60', '#a89c48'],
    relief: RELIEF_BEFORE,
    atmos: { haze: 0.9, hazeColor: '#f0e2c0', wind: 0.85, filter: [1.04, 1, 0.94] },
  },
  roadLamps: true,
  // Luz de rua (estudo da luz, onda 2): o lampião de braço de ferro das vilas do ouro.
  streetLight: { kit: 'braco', color: '#2f3a36' },
  synergy: { lumber: 'Serraria', mill: 'Engenho', pasture: 'Pouso de tropa', apiary: 'Apiário de jataí' },
  blessingNames: { cartographers: 'Bandeirantes', pilgrims: 'Romeiros' },
  folk: { skin: '#a8714a', hat: 'straw', hatColor: '#d8c9a0', dress: 'sertao' },
  music: { scale: [0, 2, 4, 5, 7, 9, 10], timbre: 'pluck' },
  wonder: { name: 'Santuário do Bom Jesus', core: 'matosinhos', colors: ['#fbf7ee', '#a44a2c', '#d9b44a'] },
  levels: ['Pouso', 'Capela', 'Arraial', 'Freguesia', 'Vila Rica', 'Vila dos sobrados', 'Cidade', 'Cidade das ladeiras', 'Cidade das igrejas', 'Imperial Cidade'],
  rules: { perfectBonus: 23 },
  // Easter eggs: a festa de São João (data), a maria-fumaça, os Doze Profetas, a onça na vereda e a revoada de araras.
  eggs: [
    {
      id: 'sao-joao',
      name: 'São João',
      note: 'É junho: balões de papel sobem do arraial e a fogueira estala.',
      when: [{ kind: 'data' }],
      holidays: [{ month: 6, day: 12, until: { month: 6, day: 30 } }],
      effect: [{ kind: 'evento', event: 'festa-junina' }, { kind: 'ceu', tint: '#ff9a3c', strength: 0.22, seconds: 25 }, { kind: 'som', sound: 'brilho' }],
    },
    {
      id: 'maria-fumaca',
      name: 'Maria-fumaça',
      note: 'Apita a maria-fumaça: a primeira ferrovia da Estrada cruza o arraial.',
      when: [{ kind: 'bordas', terrain: T.Rail, min: 2, max: 2 }, { kind: 'grupo', terrain: T.Rail, min: 5 }],
      once: true,
      effect: [{ kind: 'evento', event: 'maria-fumaca' }, { kind: 'som', sound: 'sinos' }],
    },
    {
      id: 'doze-profetas',
      name: 'Doze Profetas',
      note: 'O arraial cresceu até o cerrado aberto: no alto do morro sobe o santuário, com doze profetas de pedra-sabão no adro (o sétimo traz chapéu de tropeiro).',
      lore: 'Em Congonhas, o Aleijadinho esculpiu em pedra-sabão os doze profetas do adro do Santuário do Bom Jesus de Matosinhos, no começo do século XIX. O santuário fica no alto de um morro, de frente para a cidade.',
      hint: 'Faça um arraial grande chegar ao cerrado aberto.',
      // O santuário é um monumento e pede chão: nasce na primeira peça do arraial já grande que tem cerrado aberto
      // (antes saía espremido entre as casas, do tamanho de uma porta).
      when: [{ kind: 'grupo', terrain: T.Village, min: 12 }, { kind: 'bordas', terrain: T.Grass, min: 2 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'profetas', scale: 2.8, size: 0.12, where: 'prado' }, { kind: 'som', sound: 'sinos' }],
    },
    {
      // J5.2: o Caminho de Pedra que chega ao cerrado aberto ganha o pouso da tropa, e as mulas soltas ficam pastando
      // em volta do rancho. O caminho só encosta nele mesmo, então quem o estica o faz de propósito.
      id: 'pouso-de-tropa',
      name: 'Pouso de tropa',
      note: 'O caminho chegou ao cerrado aberto: os tropeiros armam o rancho, acendem o fogo e soltam as mulas para pastar.',
      lore: 'Por mais de dois séculos as tropas de mulas levaram ouro, sal, toucinho e notícias pelos caminhos das Minas. Paravam para a noite nos pousos, e de muitos deles nasceram cidades. O feijão-tropeiro vem dessa cozinha de beira de estrada.',
      hint: 'Leve o Caminho de Pedra ao cerrado aberto.',
      when: [{ kind: 'grupo', terrain: T.Rail, min: 3 }, { kind: 'bordas', terrain: T.Grass, min: 2 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'pouso', scale: 1.7, size: 0.125, where: 'prado' }, { kind: 'bichos', animal: 'mule', n: 3, colors: ['#7a5a42', '#5e4a3a', '#8c7a68'] }, { kind: 'som', sound: 'sinos' }],
    },
    {
      id: 'onca-na-vereda',
      name: 'Onça na vereda',
      note: 'Uma onça-pintada cochila num tronco, à beira do ribeirão.',
      when: [{ kind: 'bordas', terrain: T.Forest, min: 1 }, { kind: 'bordas', terrain: T.Water, min: 1 }, { kind: 'sorte', chance: 0.05 }],
      effect: [{ kind: 'kit', kit: 'onca', scale: 2, where: 'margem' }],
    },
    {
      id: 'revoada-das-araras',
      name: 'Revoada das araras',
      note: 'A grota é tão grande que as araras levantam voo, gritando.',
      // A pista que sai do gatilho seria a mesma do jequitibá-rosa (grupo de mata): esta fala do céu.
      hint: 'Uma grota sem fim faz o céu se encher de asas e de gritos.',
      when: [{ kind: 'grupo', terrain: T.Forest, min: 14 }],
      effect: [{ kind: 'evento', event: 'revoada' }, { kind: 'som', sound: 'brilho' }],
    },
    {
      // Segredo causado (onda 4 do estudo de vegetação, kits/ancias.ts): a mata que cresce ganha no coração o jequitibá-rosa, de fuste altíssimo sobre sapopemas e copa em guarda-chuva.
      id: 'jequitiba-rosa',
      name: 'O jequitibá-rosa',
      note: 'A mata fechou: no coração dela um jequitibá-rosa ergue o fuste reto sobre as sapopemas e abre a copa acima de todas as árvores.',
      lore: 'O jequitibá-rosa (Cariniana legalis) é uma das maiores árvores da Mata Atlântica: passa de 40 metros, tem troncos de mais de 3 metros de diâmetro e pode viver mais de mil anos. As raízes tabulares, as sapopemas, o escoram no solo raso. A madeira clara foi muito cortada nos séculos XVIII e XIX, e os exemplares velhos que sobraram viraram marcos de beira de estrada e de fazenda.',
      when: [{ kind: 'grupo', terrain: T.Forest, min: 10 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'jequitiba-ancia', scale: 1.4, size: 0.07, where: 'floresta', color: '#3b8a50' }, { kind: 'ceu', tint: '#cfe8b0', strength: 0.3, seconds: 12 }, { kind: 'som', sound: 'brilho' }],
    },
  ],
  ruleNote: 'Ouro das Minas: o encaixe perfeito vale 23 pontos em vez de 20.',
};
