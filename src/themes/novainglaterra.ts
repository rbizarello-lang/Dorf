import { T } from '../core/tiles';
import type { HouseKind, Theme } from './types';

const WHITE = '#f4f1e8';
/** Telha de madeira (shingle) de cedro ou pinho, cinza do tempo ou parda. */
const SHINGLE = ['#6e655c', '#6e6558', '#5e5852', '#6a5a4a'];

// As casas e a primeira era de antes da rodada de arquitetura (`?arquitetura=base`).
const HOUSES_BEFORE: HouseKind[] = [
  { weight: 0.45, body: 'cottage', roof: 'gable', architecture: 'saltbox', walls: ['#f2eee4', '#f6f2ea', '#ebe5d6'], roofs: ['#6e655c', '#7a6e62', '#5e5852'], trim: '#2f4a3a', trimStyle: 'caiado', chimney: true },
  { weight: 0.35, body: 'long', roof: 'gable', architecture: 'frontgable', walls: ['#8e2f22', '#9a3626', '#7e2a1e'], roofs: ['#5e5852', '#6e655c'], trim: '#ede8dc', trimStyle: 'tabuado' },
  { weight: 0.2, body: 'tall', roof: 'hip', architecture: 'federal', walls: ['#ede8dc', '#e8e0cc'], roofs: ['#4e4c50', '#5a5654'], trim: '#2f4a3a', trimStyle: 'caiado', chimney: true },
];
const EARLY_BEFORE: Theme['early'] = { tone: '#8f7c66', roof: 'reed', trim: '#5a4a3a', trimStyle: 'tabuado', scale: 0.85 };

// Nova Inglaterra no outono (estudo "Novos temas para o Retalhos", 03/12/2026): Vermont e New Hampshire entre 1820 e
// 1860, a era de ouro dos muros de pedra e das pontes cobertas, antes da guerra e das fábricas. O ano fica travado no
// outono (`season: 2`): a mata é de bordos em vermelho, laranja e ouro com o pinheiro-branco escuro de contraste, a lavoura
// está na colheita (medas de milho e abóboras), o casario é de tábuas brancas com celeiros vermelhos, a torre branca da
// meeting house marca a vila e o rio passa sob a ponte coberta. Fecha o ciclo das estações: Oriente na primavera, Egito no
// verão, Nova Inglaterra no outono e Inverno no inverno. Segredos causados: a cabana de açúcar de bordo dos Abenaki e o redil das merinos.

/**
 * Telhados: cedro novo e pardo, cedro grisalho do tempo, tábua pintada de pardo-espanhol (o óxido de ferro que se passava no telhado
 * contra a chuva) e ardósia azulada. Tudo grisalho, a vila era uma mancha cinza na vista de jogo.
 */
const CEDAR = ['#9a7550', '#ab8a62', '#9c9284', '#864636'];
const SLATE = ['#76808e', '#868d97'];
const GREY_SHINGLE = ['#938a7e', '#9d9385', '#857c72', '#90816e'];
const HOUSES: HouseKind[] = [
  // Cape: um andar e meio, chaminé no meio da cumeeira.
  { weight: 0.3, body: 'cottage', roof: 'cape', walls: ['#ece4d2', '#f2eee4', '#d9b96a', '#8f8778'], roofs: CEDAR, trim: WHITE, trimStyle: 'ianque', door: '#1f3a2c', chimney: true },
  // Revival Grego: o frontão para a rua; no Povoado ainda é Cape, e é o tipo que sobe para o sobrado de frontão.
  { weight: 0.25, body: 'cottage', roof: 'grega', roofAt: { 1: 'cape' }, walls: ['#f6f2ea', '#f2eee4', '#efe9dc'], roofs: CEDAR, trim: WHITE, trimStyle: 'ianque', door: '#26282a', chimney: true },
  // Saltbox: a casa colonial que a vila herdou do século XVIII, de tábua sem pintura, vermelho-terra ou branca.
  { weight: 0.12, body: 'sobrado', roof: 'saltbox', walls: ['#8f8778', '#7d3327', '#ece4d2'], roofs: CEDAR, trim: WHITE, trimStyle: 'ianque', door: '#1f3a2c', chimney: true },
  // Sobrado Federal: fachada simétrica, quatro águas baixas e o par de chaminés internas; branco, amarelo-Federal ou tijolo.
  { weight: 0.13, body: 'sobrado', roof: 'federal', walls: ['#ece4d2', '#d9b96a', '#9a4a36'], roofs: SLATE, trim: WHITE, trimStyle: 'ianque', door: '#1f3a2c', chimney: true },
  // Celeiro comprido de tábuas verticais vermelhas (óxido de ferro, leite e cal), com os cunhais brancos; não vira sobrado.
  { weight: 0.2, body: 'long', roof: 'gable', walls: ['#8e2f22', '#9a3626', '#7e2a1e'], roofs: ['#a08058', '#9c9284'], trim: '#ede8dc', trimStyle: 'tabuado', minor: true },
];
/** Os telhados da leva 2, na ordem de `HOUSES` (`?tom=base`). */
const ROOFS_GREY = [GREY_SHINGLE, GREY_SHINGLE, GREY_SHINGLE, ['#7c7874', '#89837c'], ['#857f78', '#958b7e']];
/** Os telhados de antes, na ordem de `HOUSES` (`?paleta=base`). */
const ROOFS_BEFORE = [SHINGLE, SHINGLE, SHINGLE, ['#4e4c50', '#5a5654'], ['#5e5852', '#6e655c']];

const CROPS: Theme['crops'] = [
  { style: 'shock', weight: 0.45, colors: ['#d2b46a', '#c4a55a', '#dcc078'], soil: '#8a6e48' },
  { style: 'pumpkin', weight: 0.35, colors: ['#d9721f', '#e08030', '#c86418', '#e89a3a'], soil: '#66682e' },
  { style: 'wheat', weight: 0.2, colors: ['#c8a85a', '#d8b86a'], soil: '#8a7048' },
];

const GROUND_BEFORE: Theme['ground'] = ['#a89a5a', '#7a5a38', '#b89050', '#c6bca0', '#8a9a8a', '#9a8a6a'];

export const novainglaterra: Theme = {
  id: 'novainglaterra',
  name: 'Nova Inglaterra',
  era: 'Vermont e New Hampshire · 1820 a 1860, no outono',
  period: 'contemporanea',
  tagline: 'Bordos em fogo, celeiros vermelhos, a torre branca da igreja e muros de pedra entre os campos.',
  terrainNames: ['Pasto', 'Bosque de bordos', 'Lavoura', 'Vila', 'Riacho', 'Estrada de terra'],
  terrainColors: ['#b9a261', '#b3421f', '#c98a3a', '#ede8dc', '#3f5e6c', '#8c7a62'],
  bg: '#d9cdb8',
  voidFill: '#d8cbb2',
  voidLine: '#ebe2d0',
  // Em volta, a névoa fria da manhã de outubro: o bege de antes era o mesmo da Provença e do Egito e apagava as copas.
  surroundLook: { relief: 0.2, scale: 3.4, stretch: 1.4, angle: 35, tint: '#b3bfb4', patch: 0.38, tint2: '#b47a48', detail: 0.4, leaves: true, wash: '#cdd5d3', night: 0.7 },
  surroundGrid: '#6f7a7a',
  tomBefore: {
    roadLook: undefined,
    // A mata de um amarelo só e a copa lisa de longe.
    forest: [
      { geo: 'sugarmaple', weight: 0.34, colors: ['#e08a2a', '#d9741e', '#e0b02b', '#c8521f'] },
      { geo: 'whitepine', weight: 0.24, colors: ['#2f4a3a', '#38553f', '#2a4436'] },
      { geo: 'elm', weight: 0.14, colors: ['#e0b02b', '#d9a02b', '#e8c040'] },
      { geo: 'oak', weight: 0.16, colors: ['#b3321f', '#c8421f', '#a82a1a'] },
      { geo: 'birch', weight: 0.12, colors: ['#e0b02b', '#e8c040'] },
    ],
    squareTree: { geo: 'oldelm', colors: ['#e0b02b', '#d9a02b'], scale: 2.1 },
    leafClumps: undefined,
    ground: GROUND_BEFORE,
    fieldRows: undefined,
    crops: CROPS.map((c) => (c.style === 'pumpkin' ? { ...c, soil: '#5e4a34' } : c)),
    surroundGrid: undefined,
    surroundLook: { relief: 0.2, scale: 3.4, stretch: 1.4, angle: 35, tint: '#cdb283', patch: 0.38, tint2: '#b47a48', detail: 0.4, leaves: true, wash: '#d6cbb0' },
    houses: HOUSES.map((h, i) => ({ ...h, roofs: ROOFS_GREY[i] })),
    villageGround: { yard: '#77782c', path: '#d8ac6c', pave: '#b39164', litter: ['#d09024', '#a4421a'], cover: 0.07 },
  },
  sun: '#fff1d6',
  sunIntensity: 2.45,
  sunDir: [-0.48, 0.76, -0.4],
  hemiSky: '#e5f0ff',
  hemiGround: '#8a7a58',
  hemiIntensity: 1.55,
  // O chão da mata é o tapete de folhas do bordo: no pardo escuro de antes, a encosta na sombra ficava quase preta no Relevo.
  // Vila clara (tábuas e cascalho) acima do pasto seco; o chão da lavoura é o restolho da colheita.
  ground: GROUND_BEFORE.map((c, i) => (i === 1 ? '#a4683a' : c)) as Theme['ground'],
  // A vila no outono: gramado verde-oliva queimado, terra clara nos caminhos e folhas de bordo (ocre e ferrugem) junto das casas.
  villageGround: { yard: '#7d8440', path: '#d8ac6c', pave: '#b39164', litter: ['#d8972c', '#b04a20'], leaves: true, cover: 0.07 },
  side: '#717573',
  sideDark: '#454b4e',
  water: '#3f5e6c',
  bank: '#c2c5b6',
  road: 'dirt',
  roadBed: '#9a8a6a',
  roadDetail: '#6a5a46',
  // Estrada de condado: terra e cascalho, com o meio abaulado, os sulcos das carroças e as folhas do bordo varridas para a beira.
  roadLook: { kind: 'terra', bed: '#bba486', alt: '#8f8644', detail: '#6b5038', litter: ['#c8641f', '#a8321c', '#d8972c'], wander: 1 },
  sleeper: '#5f4939',
  vehicle: 'oxcart',
  // Na era da Vila da praça chega a ferrovia, como em Vermont em 1848: locomotiva de chaminé em balão e carros amarelos.
  railway: { era: 2, min: [3, 3], train: 'ianque', bed: '#8f8473', rail: '#6b6864', sleeper: '#5a4636', colors: ['#24405c', '#b5332a', '#d9a93c'], depot: ['#c9a25a', '#7a3b2a', '#5a5550'] },
  terminus: 'store',
  platform: { deck: 'tabua', wall: '#c9a25a', wood: '#7a3b2a', roof: '#5a5550', trim: '#f4efe2' },
  epoch: { station: { kit: 'diligencia' }, ruin: { kit: 'porao' }, watermill: { kit: 'moinho-tabuas' } },
  store: 'espigueiro',
  vehicleColors: ['#8e2f22', '#6a5f55'],
  // Mata do estudo da vegetação: o bordo-açucareiro com o outono subindo pela copa (a base na cor da instância, o alto já
  // vermelho), o pinheiro-branco de bandejas escuras, o olmo em vaso do largo da vila, o carvalho e a bétula.
  forest: [
    { geo: 'sugarmaple', weight: 0.34, colors: ['#cf7f34', '#c26a2c', '#c79a38', '#b4501f'] },
    { geo: 'whitepine', weight: 0.24, colors: ['#2f4a3a', '#38553f', '#2a4436'] },
    // O olmo e a bétula têm a copa mais larga e clara: ouro queimado, âmbar, ferrugem e um verde que ainda não virou.
    { geo: 'elm', weight: 0.14, colors: ['#c29a3c', '#b5802f', '#a9602c', '#878c40'] },
    { geo: 'oak', weight: 0.16, colors: ['#b3321f', '#c8421f', '#a82a1a'] },
    { geo: 'birch', weight: 0.12, colors: ['#cfa63c', '#d4b450', '#a3a046'] },
  ],
  leafClumps: 1,
  // A vegetação de antes do estudo (docs/propostas/vegetacao/): `?vegetacao=base` a devolve.
  floraBefore: {
    forest: [
      { geo: 'round', weight: 0.4, colors: ['#b3321f', '#c8421f', '#a82a1a'] },
      { geo: 'oak', weight: 0.25, colors: ['#d9741e', '#c8641a', '#e08a2a'] },
      { geo: 'birch', weight: 0.15, colors: ['#e0b02b', '#e8c040'] },
      { geo: 'conifer', weight: 0.2, colors: ['#2f4a3a', '#38553f'] },
    ],
    slopeTrees: ['conifer', 'round'],
  },
  trunk: '#584936',
  treesPerSector: [6, 9],
  // Rodada própria de arquitetura (21/12/2026, docs/propostas/arquitetura/NOVAINGLATERRA.md): a casa de tábuas com as
  // persianas (`trimStyle: 'ianque'`) em quatro plantas da época, e o celeiro de tábuas vermelhas. Antes de 1830 muita casa
  // ficava sem pintura ou em cor de terra; o branco veio com o Revival Grego, então a Cape e a saltbox têm a paleta mais
  // velha e o frontão, a nova. Molduras e cunhais brancos; persianas e porta verde-escuras ou pretas.
  streetHouses: 'ianques',
  houses: HOUSES,
  paletteBefore: {
    houses: HOUSES.map((h, i) => ({ ...h, roofs: ROOFS_BEFORE[i] })),
    landmarkColors: ['#ede8dc', '#6a5f55', '#2f4a3a'],
    landmarks: [{ kind: 'schoolhouse', weight: 0.35, colors: ['#8e2f22', '#5e5852', '#ede8dc'] }],
  },
  // Sem a flâmula da última era nos sobrados: bandeira no telhado de casa não é da vila ianque.
  pennants: false,
  archBefore: { houses: HOUSES_BEFORE, early: EARLY_BEFORE, eraHouses: false, pennants: undefined },

  // Marco: a casa de reunião congregacional de tábuas brancas, com a torre de campanário, lanterna e agulha, em escala e esculpida.
  jardim: 'novainglaterra',
  landmark: 'meetinghouse',
  // Em parte das vilas, a escola vermelha de uma sala, com o campanário.
  landmarks: [{ kind: 'schoolhouse', weight: 0.35, colors: ['#8e2f22', '#857f78', '#ede8dc'] }],
  landmarkScale: 1.5,
  landmarkChance: 0.18,
  landmarkColors: ['#ede8dc', '#858b93', '#2f4a3a'],
  window: '#ffd59b',
  mill: 'granary',
  millByWater: true,
  // Ponte coberta de tábuas vermelhas (a treliça de Ithiel Town é de 1820).
  gate: { style: 'arbor', colors: ['#f2eee4', '#b5332a'] },
  bridge: { style: 'covered', colors: ['#8e2f22', '#5a5048'] },
  // A lavoura na colheita: medas de milho de pé no restolho, abóboras na rama seca e a aveia madura.
  fieldRows: { depth: 0.7 },
  crops: CROPS,
  barn: { style: 'gambrel', colors: ['#8e2f22', '#5e5852', '#ede8dc'] },
  grass: ['#b9a261', '#a89450', '#c4ae6a'],
  bush: ['#9a5a2a', '#b3421f', '#c98a3a'],
  flowers: ['#7b5aa6', '#d8b21f', '#d9721f'],
  // Beira de mata de outono: o sumagre de espigas vermelhas e a samambaia.
  undergrowth: { bush: 'sumac', bushAccent: '#a02a22', grass: 'tussock' },
  // Clareiras na folhagem de outono em terra seca. A faixa de mata junto da água permanece fechada.
  forestOpen: { dry: 0.86, wet: 1 },
  // Arrumação (onda 4 do estudo da vegetação): os bordos na beira da estrada e o olmo do largo da vila.
  hedgerows: [{ geo: 'sugarmaple', colors: ['#e08a2a', '#d9741e', '#c8521f'], along: 'via', chance: 0.45, gap: 0.22 }],
  squareTree: { geo: 'oldelm', colors: ['#c9992f', '#bd8630'], scale: 2.1 },
  // Pomar de macieiras da fazenda, já amarelando no outono, com as maçãs à vista.
  orchard: { geo: 'apple', colors: ['#9aae52', '#a8a84a', '#8aa24a'], chance: 0.35, pitch: 0.19, scale: 0.6 },
  rock: '#8c8a82',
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
      // A sidra do outono: os barris e o engradado de maçãs vermelhas e amarelas.
      { kit: 'sidra', where: 'quintal', tier: 1, weight: 0.6, colors: ['#b5332a', '#c8442a', '#d8a030'] },
      { kit: 'sacos', where: 'quintal', tier: 2, weight: 0.4, colors: ['#d8ccb0', '#c8bc9c'] },
      // Pracinha.
      { kit: 'bebedouro', where: 'praca', tier: 2, weight: 1, colors: ['#a8a49a', '#98948a'] },
      { kit: 'vasos', where: 'praca', tier: 2, weight: 0.8, colors: ['#c8322a', '#e86a5a'] },
      // Beira do caminho.
      { kit: 'marco', where: 'rua', tier: 1, weight: 1, colors: ['#a8a49a', '#98948a'] },
      { kit: 'lenha', where: 'rua', tier: 2, weight: 0.5, colors: ['#5a4638', '#6a5040'] },
      // Lavoura.
      { kit: 'feixes', where: 'lavoura', tier: 1, weight: 1, colors: ['#d0b870', '#c0a860'] },
      { kit: 'sidra', where: 'lavoura', tier: 2, weight: 0.5, colors: ['#b5332a', '#d8a030'] },
      { kit: 'sacos', where: 'lavoura', tier: 2, weight: 0.5, colors: ['#d8ccb0', '#c8bc9c'] },
      { kit: 'cestos', where: 'lavoura', tier: 2, weight: 0.4, colors: ['#c8452f', '#e8c86a'] },
      // Prado.
      { kit: 'bebedouro', where: 'prado', tier: 1, weight: 0.8, colors: ['#a8a49a', '#98948a'] },
      { kit: 'feno', where: 'prado', tier: 1, weight: 0.8, colors: ['#d0b870', '#c0a860'] },
      { kit: 'muro', where: 'prado', tier: 1, weight: 0.9, colors: ['#9a978e', '#8a877e', '#a6a199'] },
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
    wares: ['abobora', 'maca', 'milho', 'mel', 'pao'],
    farmer: 0.4,
    scarecrow: { chance: 0.3, colors: ['#a83a2f', '#3f5f8a', '#8a6a4a'] },
    herd: { chance: 0.4, size: [3, 5], shepherd: 0.6 },
    washer: 0.45,
    hens: { chance: 0.4, colors: ['#f4efe4', '#c8743a', '#3a3430'] },
    dog: { chance: 0.4, colors: ['#e8dcc8', '#a8643a'] },
    fisher: 0.45,
    woodcutter: 0.45,
    campfire: 0.5,
    bonfire: 0.4,
    bunting: ['#a83a2f', '#f0ead8', '#2f5f4a'],
    garden: 0.35,
    meadow: 0.5,
    // Divisas de pedra seca: as pedras que o arado tirava do campo viravam os muros baixos que cortam os pastos da região.
    fence: ['#9a978e', '#8a877e', '#a6a199'],
    fenceKit: 'muro',
  },
  // Os perus a caminho do mercado (tabuleiro vivo, leva 3): bronzeados, com um ou outro pardo ou branco.
  fete: { kind: 'perus', coats: ['#9a6238', '#7d4f33', '#b0713c', '#6a4632', '#c08a52', '#efe6d6'] },
  animals: { kind: 'cow', colors: ['#141110', '#ffffff', '#4e2a18'] },
  // Bichos e marcos que sumiam no chão na vista de jogo (leva 4); `?bichos=base` repõe estas cores de antes.
  coresBefore: { animals: ['#1e1a18', '#efe8dc', '#8a5a3a'] },
  // Aves do lugar no céu (estudo das aves, dezembro de 2026): ver `SkyBirdKit` e `MigrantKit` em types.ts.
  skyBirds: { kit: 'corvo', colors: ['#141519', '#1e1f25', '#0e0f12'] },
  birdsAdded: ['skyBirds'],
  fauna: [
    { kind: 'deer', weight: 1, colors: ['#8a6247', '#aa7c58'], where: 'floresta', chance: 0.2 },
    { kind: 'moose', weight: 0.5, colors: ['#4a3a2a', '#5a4434'], where: 'agua', chance: 0.12 },
  ],
  ambience: [{ kind: 'agua', weight: 0.75 }, { kind: 'aves', weight: 0.6 }, { kind: 'sinos', weight: 0.28 }],
  boat: 'rowboat',
  boatColors: ['#76563e', '#b19571'],
  lily: '#dce6d6',
  smoke: '#d6dad7',
  dust: '#a98560',
  weather: { kind: 'leaves', colors: ['#c8421f', '#e0a02b'], density: 0.35 },
  ownWeather: { kind: 'fog' },
  sparkle: '#f4f5de',
  // As listras e a estrela no quartel azul (em miniatura, uma só).
  flag: { cut: 'listras', field: '#b0342e', colors: ['#f4efe4', '#2c3f6e'] },
  ui: { accent: '#8e2f22', panel: '#f4eee2', ink: '#2e2420', soft: '#6a5a50', frame: 'madeira', emblem: 'bordo', thread: '#f2b866' },
  // Pacote de arte (A1, `?arte`): o pergaminho em volta, claro demais contra a ilha, desce como o dos temas secos; a tabela fica.
  art: { land: 0.75 },
  grade: { shadow: '#5a6a8a', light: '#f8d8a0', saturation: 1.05 },
  atmos: { haze: 1.1, hazeColor: '#c8d8df', wind: 0.68, filter: [0.99, 1, 1.05] },
  season: 2,
  // As copas ficam com a tinta de sempre (`std`); só o chão da mata muda.
  seasonLook: { 2: { std: true, fallen: { colors: ['#dc9a2e', '#ac3a1e'], amount: 0.9 } } },
  relief: { amp: 0.5, style: 'serra', form: 'velha', canopy: ['#a85a28', '#7a6a34'], tall: 0.9, rock: '#8c8a82', slopeTrees: ['whitepine', 'sugarmaple'], peaks: 0.2, knoll: { tall: 1.35, trees: 4 }, range: { height: 3, density: 0.75, spread: 1.6, form: 'domo', treeline: 99, pasture: 0, snowline: 99, forest: '#b5532e', forest2: '#d39a3a', stone: '#8c8a82' } },
  // Gansos-do-canadá em V descendo para o sul: a cena do outono na Nova Inglaterra.
  migration: { kit: 'ganso', colors: ['#8a7a66', '#1e1c1a', '#f2efe8'], n: [9, 13], every: 45 },
  // Luz de rua (estudo da luz, onda 2): o poste branco de lampião de óleo.
  streetLight: { kit: 'poste', color: '#f0ece2' },
  synergy: { lumber: 'Serraria do riacho', mill: 'Moinho de cidra', pasture: 'Pasto murado', apiary: 'Colmeias do pomar' },
  blessingNames: { cartographers: 'Agrimensores', builders: 'Mestres carpinteiros', pilgrims: 'Viajantes da diligência' },
  folk: { skin: '#daba9d', hat: 'cap', hatColor: '#4f5558', dress: 'colonial' },
  music: { scale: [0, 2, 4, 5, 7, 9, 11], timbre: 'bell' },
  // Maravilha: o Celeiro Redondo de Pedra dos Shakers (Hancock, 1826).
  wonder: { name: 'Celeiro Redondo dos Shakers', core: 'roundbarn', colors: ['#aaa496', '#5a5048', '#ede8dc'] },
  levels: ['Clareira', 'Colônia', 'Povoado', 'Povoado da capela', 'Vila da praça', 'Vila do correio', 'Cidade do moinho', 'Cidade da estação', 'Cidade do colégio', 'Cidade na colina'],
  // Centro da vila: da clareira de troncos ao "green" da cidade do moinho, o dobro das casas.
  center: 'green',
  centerScale: 2,
  // A Clareira: a cabana de troncos da fronteira de Vermont (1760 a 1790), com as toras cruzadas nos cantos; as casas de
  // tábua chegam no Povoado. A vila muda com a era: na Vila da praça a Cape de frontão vira Revival Grego.
  early: { tone: '#8a6a4c', roof: 'cape', trim: '#5a4030', trimStyle: 'troncos', scale: 0.85 },
  eggs: [
    {
      // Segredo causado: uma mata grande de bordos que encosta na vila ganha a cabana de açúcar no meio das árvores, com o
      // vapor saindo do lanternim e os baldes nos troncos.
      id: 'cabana-de-acucar',
      name: 'Cabana de açúcar',
      note: 'A mata de bordos chegou à vila: os vizinhos furam os troncos, penduram os baldes e fervem a seiva na cabana de açúcar.',
      lore: 'O açúcar de bordo é técnica dos Abenaki e de outros povos da floresta do nordeste: talhar o tronco no degelo, recolher a seiva e ferver até virar xarope e açúcar. Os colonos a aprenderam com eles e a registraram em 1704 e em 1722. A colheita é em março, quando as noites ainda gelam e os dias já esquentam; no outono o bordo só pinta a mata.',
      hint: 'Faça uma mata grande de bordos chegar até a vila.',
      when: [{ kind: 'grupo', terrain: T.Forest, min: 7 }, { kind: 'bordas', terrain: T.Village, min: 1 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'acucar', scale: 2.6, size: 0.1, where: 'floresta' }, { kind: 'bichos', animal: 'deer', n: 2, colors: ['#8a6247', '#aa7c58'] }, { kind: 'som', sound: 'sinos' }],
    },
    {
      // Segredo causado: um pasto grande que chega à vila vira o redil das merinos, com o muro de pedra seca, o telheiro de
      // tosquia e os fardos de lã, e as ovelhas passam a pastar em volta.
      id: 'merinos',
      name: 'A febre das merinos',
      note: 'O pasto chegou à vila: os vizinhos fecham um redil de pedra seca, armam o telheiro de tosquia e as merinas pastam em volta.',
      lore: 'Quando a guerra de Napoleão na Espanha acabou com o monopólio espanhol das merinas, William Jarvis, cônsul americano em Lisboa, mandou milhares delas para a sua fazenda em Vermont, em 1810 e 1811. Veio a febre da lã: a mata virou pasto e os muros de pedra seca que cortam a Nova Inglaterra foram erguidos, em boa parte, para segurar as ovelhas. Nos anos 1840 a lã do Oeste e o fim das tarifas derrubaram o preço, e muitos pastos voltaram a ser mata.',
      hint: 'Faça um pasto grande chegar até a vila.',
      when: [{ kind: 'grupo', terrain: T.Grass, min: 10 }, { kind: 'bordas', terrain: T.Village, min: 1 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'merinos', scale: 2.4, size: 0.09, where: 'prado' }, { kind: 'bichos', animal: 'sheep', n: 3, colors: ['#ece6d4', '#e2dac6'] }, { kind: 'som', sound: 'sinos' }],
    },
    {
      id: 'feira-do-condado',
      name: 'Feira do condado',
      note: 'Primeira semana de outubro: a vila desce para a feira do condado, com o gado enfeitado e as abóboras na balança.',
      lore: 'Elkanah Watson levou duas ovelhas merino para a praça de Pittsfield, Massachusetts, em 1807, e em 1811 organizou ali a primeira feira agrícola do condado de Berkshire, com prêmios para o melhor gado e a melhor colheita. Nos anos de 1820 cada condado da Nova Inglaterra tinha a sua, sempre no começo do outono.',
      when: [{ kind: 'data' }],
      holidays: [{ month: 10, day: 1, until: { month: 10, day: 7 } }],
      effect: [{ kind: 'evento', event: 'procissao' }, { kind: 'ceu', tint: '#ffb060', strength: 0.18, seconds: 0 }, { kind: 'som', sound: 'sinos' }],
    },
    {
      // Segredo causado (onda 4 do estudo de vegetação, kits/ancias.ts): a mata que cresce ganha no coração o Charter Oak de Hartford, de galhos largos e horizontais, com o oco e o muro de pedra.
      id: 'charter-oak',
      name: 'O Charter Oak',
      note: 'A mata chegou à beira do vale: no coração dela um carvalho-branco enorme abre os galhos largos sobre o muro, como o Charter Oak de Hartford.',
      lore: 'Segundo a tradição, em 1687 a carta colonial de Connecticut foi escondida no oco de um carvalho-branco em Hartford, quando o governador Andros veio tomá-la; o Charter Oak virou símbolo da liberdade da colônia. Caiu numa tempestade em 21 de agosto de 1856, e a madeira virou cadeiras, molduras e lembranças.',
      when: [{ kind: 'grupo', terrain: T.Forest, min: 11 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'carvalho-ancia', scale: 1.8, size: 0.07, where: 'floresta', color: '#628f3c' }, { kind: 'ceu', tint: '#e2edb4', strength: 0.3, seconds: 12 }, { kind: 'som', sound: 'brilho' }],
    },
  ],
};
