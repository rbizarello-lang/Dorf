import { T } from '../core/tiles';
import type { HouseKind, Theme } from './types';

// Egito do Nilo: Novo Império, c. 1300 a.C. A Dádiva do Nilo (borda de rio encaixada vale +5) é a regra do tema.
// Peça-assinatura (T2): a várzea. O chão perto do rio é a terra fértil (Kemet), coberta de verde, e o resto é duna dourada (Deshret):
// a faixa verde acompanha o Nilo e o deserto cerca tudo. Falésias de arenito longe do rio, canais de irrigação com shaduf,
// casas caiadas de terraço com abrigo de esteira, o templo de pilone dominando a vila, ibis e crocodilo na margem, gado de chifres de lira.

/** Cal sobre tijolo de barro: brancos quentes, um deles mais gasto. */
const WALLS = ['#f6f1e4', '#f2ead8', '#f8f4ea', '#efe6d0', '#f4eede'];
/** Barro batido do terraço. */
const MUD = ['#c7ad7c', '#bfa372', '#cbb284', '#b89c6c'];

// As casas de antes do estudo da arquitetura (`?arquitetura=base`): a faixa azul sob a laje, a laje escura e a casa de cúpula.
const HOUSES_BEFORE: HouseKind[] = [
  // Terraço de adobe com toldo listrado: o corpo de duas camadas, escada externa e sala em cima.
  { weight: 0.3, body: 'terrace', roof: 'awning', walls: ['#eadbb8', '#e0c898', '#f0e4c4', '#e8d8b4', '#fbf4e0', '#f6eed8'], roofs: ['#8e6e46', '#7e6040', '#7a5a38', '#6f8f7a', '#a8704a', '#6b5a44'], trim: '#2a4b8d', trimStyle: 'faixa', door: '#3a2a1e' },
  { weight: 0.29, body: 'cube', roof: 'flat', walls: ['#eadbb8', '#e0c898', '#f0e4c4', '#e8d8b4', '#fbf4e0', '#f6eed8'], roofs: ['#8e6e46', '#7e6040', '#7a5a38', '#6f8f7a', '#a8704a', '#6b5a44'], trim: '#2a4b8d', trimStyle: 'faixa' },
  { weight: 0.2, body: 'cottage', roof: 'flat', walls: ['#e6d3a8', '#dcc59a', '#efe0bc', '#fff6e0', '#f2e8cc'], roofs: ['#8a6a44', '#7e6040', '#7a5a38', '#a8704a', '#6f8f7a'] },
  { weight: 0.12, body: 'cube', roof: 'dome', walls: ['#e8d6b0', '#dcc596', '#f2e6c8', '#fff4dc'], roofs: ['#f4e8c0', '#6f9ab0', '#e8cc90', '#8a5a3a', '#a8c0b8'] },
  { weight: 0.07, body: 'annex', roof: 'flat', walls: ['#e6d3a8', '#dcc59a', '#efe0bc', '#fff6e0', '#f2e8cc'], roofs: ['#8a6a44', '#7e6040', '#7a5a38', '#a8704a', '#6f8f7a'], minor: true },
];

export const EGITO_GROUND_BASE: Theme['ground'] = ['#c4aa74', '#7d8f52', '#b08a48', '#ccc4b2', '#d2c48c', '#deb066'];
const EGITO_GROUND: Theme['ground'] = [...EGITO_GROUND_BASE];
// O lodo entre os sulcos separa o trigo dourado da várzea, inclusive sob a luz quente.
EGITO_GROUND[T.Field] = '#856333';
const RELIEF_BEFORE: NonNullable<Theme['relief']> = { amp: 0.4, style: 'falesia', levels: 1, rock: '#c9a26a', range: { height: 3.2, density: 0.55, spread: 1.5, form: 'mesa', treeline: 0, pasture: 0, snowline: 99, stone: '#cfa870' } };

const CROPS: Theme['crops'] = [
  { style: 'wheat', weight: 0.35, colors: ['#e6b84a', '#d9a93c', '#efc65a'], soil: '#9a7440' },
  { style: 'barley', weight: 0.3, colors: ['#cfb85a', '#c2aa4c', '#d8c266'], soil: '#8f6e3e' },
  { style: 'papyrus', weight: 0.2, colors: ['#6f9a48', '#7fae55', '#5c8a3e'], soil: '#6f7a45' },
  { style: 'flax', weight: 0.15, colors: ['#86a266', '#8aa6d8', '#7896cc', '#9db6e2'], soil: '#7d8f4c' },
];

export const egito: Theme = {
  id: 'egito',
  name: 'Egito do Nilo',
  era: 'Egito Antigo · Novo Império, c. 1300 a.C.',
  period: 'antiguidade',
  tagline: 'Barcas de vela no Nilo turquesa, tamareiras e casas de adobe sob o sol dourado.',
  terrainNames: ['Várzea', 'Palmeiral', 'Campo da cheia', 'Aldeia', 'Nilo', 'Trilha'],
  terrainColors: ['#4f4326', '#5f8a3f', '#dcb04e', '#e0cfa0', '#2fb0aa', '#deb066'],
  bg: '#efdfa8',
  voidFill: '#f3e5bb',
  voidLine: '#f9efd2',
  surround: 'areia',
  surroundLook: { relief: 0.26, scale: 4, stretch: 1.7, angle: 24, ridge: 1, tint: '#c3a283', patch: 0.3, byHeight: true, tint2: '#a98a70', detail: 0.35 },
  sun: '#fff0c4',
  sunIntensity: 2.6,
  // Luz de diorama mais contida: a areia já é clara e estourava no sol de lado (D58, revisão crítica).
  diorama: { key: 1.45 },
  sunDir: [-0.3, 1, 0.25],
  hemiSky: '#fff6dc',
  hemiGround: '#b8965a',
  hemiIntensity: 1.3,
  // Areia do prado um pouco mais escura (L* 77 -> 71) e vila em pó de calcário claro e frio (67 -> 79): a vila
  // vira a mancha clara da ilha sem apagar as paredes caiadas, que são a assinatura do tema (item 2.1).
  ground: EGITO_GROUND,
  groundBefore: ['#d4bc86', '#7d8f52', '#b08a48', '#b8a274', '#d2c48c', '#deb066'],
  side: '#a67c4a',
  sideDark: '#5e4128',
  water: '#2fb0aa',
  bank: '#7a6038',
  road: 'sand',
  roadBed: '#ecd49a',
  roadDetail: '#b8925a',
  roadLook: { kind: 'terra', bed: '#efd8a2', alt: '#dcb878', detail: '#a67a45', litter: ['#f8ecc8', '#cfa66a', '#b98c52'], stones: ['#f0dcae', '#d2ae76'], wander: 1 },
  sleeper: '#8a6a3e',
  vehicle: 'caravan',
  terminus: 'khan',
  epoch: { well: { kit: 'cisterna-adobe' }, station: { kit: 'toldo' }, terminus: { kit: 'migdol', both: true }, ruin: { kit: 'obelisco' }, treasure: { kit: 'alabastro' }, coin: { kit: 'anel-espiral' }, watermill: { kit: 'shaduf-duplo', name: 'Shaduf' }, lighthouse: { kit: 'torre-arenito', name: 'Torre do braseiro' } },
  store: 'barro',
  hives: 'tubos',
  waterwheels: false,
  vehicleColors: ['#b5533a', '#2a4b8d'],
  forest: [
    // Tamareira e palmeira-dum (a do tronco em forquilha, sagrada, de frutos achados nas tumbas) junto da água; o sicômoro
    // de copa redonda e escura, a "árvore da vida" dos jardins; e a acácia do Nilo, de copa cheia e verde-acinzentada (a copa
    // chata em guarda-sol é das acácias de savana).
    { geo: 'palm', weight: 0.36, colors: ['#5f8f3c', '#6ea044', '#4f8238'] },
    { geo: 'doum', weight: 0.2, colors: ['#7a9a52', '#6c8f4a', '#86a45c'] },
    { geo: 'round', weight: 0.24, colors: ['#5f8a3f', '#6b9646', '#527c38'] },
    { geo: 'puff', weight: 0.1, colors: ['#8fa060', '#9caa68', '#7f9256'] },
    // Onda 2: a tamargueira, moita alta de plumas rosadas que fecha a margem (dela era a madeira miúda do dia a dia).
    { geo: 'tamarisk', weight: 0.1, colors: ['#d8a8a2', '#cfa0a8', '#e0b8ac'], near: 'agua' },
  ],
  // A vegetação de antes do estudo (docs/propostas/vegetacao/): `?vegetacao=base` a devolve.
  floraBefore: {
    forest: [
      { geo: 'palm', weight: 0.63, colors: ['#5f8f3c', '#6ea044', '#4f8238'] },
      { geo: 'round', weight: 0.25, colors: ['#7a9c46', '#8aaa4e', '#6f9040'] },
      { geo: 'umbrella', weight: 0.12, colors: ['#8fa060', '#9caa68', '#7f9256'] },
    ],
  },
  trunk: '#7a5a3a',
  treesPerSector: [3, 5],
  streetHouses: 'egipcias',
  houses: [
    // Casa de Deir el-Medina: tijolo de barro caiado, a cor só na porta (vermelha, com o batente azul), janelas em fenda e o
    // terraço de barro batido com o parapeito em volta. A de dois corpos tem a escada externa, a sala de cima e o toldo de esteira.
    { weight: 0.3, body: 'terrace', roof: 'terraco', walls: WALLS, roofs: MUD, trim: '#2a4b8d', trimStyle: 'batente', door: '#a8432e' },
    { weight: 0.3, body: 'cube', roof: 'terraco', walls: WALLS, roofs: MUD, trim: '#2a4b8d', trimStyle: 'batente', door: '#a8432e' },
    { weight: 0.21, body: 'cottage', roof: 'terraco', walls: WALLS, roofs: MUD, trim: '#a8432e', trimStyle: 'batente', door: '#2f5f96' },
    // Armazém de abóbadas de berço, de tijolo de barro sem cal (os do Ramesseum): toma o lugar da casa de cúpula, que não tem fonte.
    { weight: 0.1, body: 'long', roof: 'berco', walls: ['#d6bf94', '#ccb488', '#dcc8a0'], roofs: ['#c7ad7c', '#bfa372', '#cbb284'], trim: '#8a5a3a', trimStyle: 'batente', door: '#6a4a2a', minor: true },
    { weight: 0.09, body: 'annex', roof: 'terraco', walls: WALLS, roofs: MUD, trim: '#2a4b8d', trimStyle: 'batente', door: '#a8432e', minor: true },
  ],
  // A primeira era é a aldeia de antes da cal: o mesmo terraço, em tijolo de barro cru.
  early: { tone: '#d9c296', scale: 0.85 },
  archBefore: {
    houses: HOUSES_BEFORE, early: undefined,
    landmark: 'pylon', landmarks: undefined, landmarkScale: undefined,
    center: 'pyramid', centerScale: undefined,
  },
  // O templo de pilone em escala domina a vila; em parte das vilas, a capela de túmulo com a pirâmide de tijolo (Deir el-Medina).
  jardim: 'egito',
  landmark: 'pilone',
  landmarks: [{ kind: 'capela', weight: 0.35, colors: ['#f4eede', '#c9ad7c', '#3a3632'] }],
  landmarkScale: 1.7,
  landmarkChance: 0.12,
  landmarkColors: ['#e8d3a0', '#c9a24a', '#2a4b8d'],
  // Pilone caiado, como os do Novo Império: o arenito cor de areia sumia na duna. As faixas pintadas seguem em ocre e lápis-lazúli.
  markTints: { e6bd80: 'fffaee' },
  window: '#ffcf7a',
  mill: 'granary',
  // Portal de pilone onde a trilha encosta na vila (não pontua). Sem ponte: o Egito antigo cruzava o Nilo de barco.
  gate: { style: 'pylon', colors: ['#e6d2a0', '#2a4b8d'] },
  barn: { style: 'silos', colors: ['#c08b52', '#edbc79', '#8e603e'] },
  fieldRows: { depth: 0.7 },
  // O linho abre pela cor da haste, que é a que tinge o chão: com a flor azul na frente, a terra parda dava um cinza de fumaça e a terra
  // clara lia como água, ainda mais à noite.
  crops: CROPS,
  grass: ['#a8a85c', '#b8b66a', '#98984e'],
  bush: ['#7f9a4e', '#8fa85a'],
  flowers: ['#fbf6ee', '#f4d35a', '#e9b25c', '#9ccbe0'],
  // Onda 3: o papiro (caule nu com o penacho em estrela) e o lótus azul, as duas plantas do Nilo; fora da várzea, mato de espinho.
  undergrowth: { reed: 'papyrus', reedHead: '#b4c46a', lily: 'lotus', lilyFlower: '#8fb0ea', bush: 'thorn' },
  // Arrumação (onda 4 do estudo da vegetação): fora da beira do Nilo quase não há árvore; na margem, as tamareiras em fila; e o sicômoro da praça.
  forestOpen: { dry: 0.55, wet: 1.2 },
  hedgerows: [{ geo: 'palm', colors: ['#5f8a3a', '#6a9440'], along: 'agua', chance: 0.6, gap: 0.2 }],
  squareTree: { geo: 'round', colors: ['#5a8a3a', '#668f40'], scale: 2.0 },
  // O tamareiral em grade junto da aldeia e da lavoura (onda 4).
  orchard: { geo: 'palm', colors: ['#5f8f3c', '#6ea044', '#4f8238'], chance: 0.3, pitch: 0.2, scale: 0.75 },
  rock: '#b8a482',
  ore: { color: '#b87333', chance: 0.04 },
  berry: '#8a4a1a',
  // Detalhes vivos: ânforas e redes do Nilo nos quintais, banca de toldo na praça, o camponês na beira do campo, a tropa de jumentos e a lavadeira no rio.
  details: {
    // Detalhes parados por lugar; `tier` é a camada da peça em que entram (o cenário cresce com o mapa).
    scatter: [
      // Quintal.
      { kit: 'anforas', where: 'quintal', weight: 1, colors: ['#b8683c', '#c47a48', '#a85a34'] },
      { kit: 'canteiro', where: 'quintal', weight: 0.6, colors: ['#5f8a3a', '#6f9a44'] },
      { kit: 'banca', where: 'quintal', weight: 0.45, colors: ['#2f6f8f', '#b8452f', '#d9a53a'] },
      { kit: 'rede', where: 'quintal', weight: 0.4, colors: ['#8a7a5a', '#9a8a62'] },
      { kit: 'vasos', where: 'quintal', tier: 1, weight: 0.7, colors: ['#5f8a3a', '#7a9a44', '#8aa84e'] },
      { kit: 'cestos', where: 'quintal', tier: 1, weight: 0.6, colors: ['#c98a3a', '#8a5a2a', '#d9b04a'] },
      { kit: 'sacos', where: 'quintal', tier: 2, weight: 0.5, colors: ['#d8c8a0', '#c8b88c'] },
      { kit: 'tina', where: 'quintal', tier: 2, weight: 0.3, colors: ['#e8dcc0', '#2f6f8f'] },
      { kit: 'cerca', where: 'quintal', tier: 2, weight: 0.4, colors: ['#ffffff'] },
      // Pracinha.
      { kit: 'vasos', where: 'praca', tier: 2, weight: 1, colors: ['#5f8a3a', '#7a9a44'] },
      { kit: 'anforas', where: 'praca', tier: 2, weight: 0.8, colors: ['#b8683c', '#c47a48'] },
      // Beira do caminho.
      { kit: 'marco', where: 'rua', tier: 1, weight: 1, colors: ['#d8c090', '#c9a26a'] },
      { kit: 'anforas', where: 'rua', tier: 2, weight: 0.5, colors: ['#b8683c', '#a85a34'] },
      // Lavoura.
      { kit: 'feixes', where: 'lavoura', tier: 1, weight: 1, colors: ['#d9c06a', '#c8ae58'] },
      { kit: 'cestos', where: 'lavoura', tier: 1, weight: 0.7, colors: ['#d9b04a', '#c98a3a'] },
      { kit: 'sacos', where: 'lavoura', tier: 2, weight: 0.6, colors: ['#d8c8a0', '#c8b88c'] },
      // Prado.
      { kit: 'bebedouro', where: 'prado', tier: 1, weight: 0.6, colors: ['#c9b48a', '#b8a482'] },
      { kit: 'feno', where: 'prado', tier: 1, weight: 0.6, colors: ['#d0b060', '#c0a050'] },
      { kit: 'cestos', where: 'prado', tier: 2, weight: 0.3, colors: ['#c98a3a'] },
      // Orla da mata.
      { kit: 'cestos', where: 'mata', tier: 1, weight: 1, colors: ['#8a5a2a', '#c98a3a'] },
      { kit: 'lenha', where: 'mata', tier: 2, weight: 0.5, colors: ['#8a6a4a', '#7a5a40'] },
      // Margem.
      { kit: 'rede', where: 'margem', tier: 1, weight: 1, colors: ['#8a7a5a', '#9a8a62'] },
      { kit: 'anforas', where: 'margem', tier: 1, weight: 0.7, colors: ['#b8683c', '#c47a48'] },
      { kit: 'cestos', where: 'margem', tier: 2, weight: 0.5, colors: ['#9ab0b8', '#b8c4c8'] },
    ],
    stalls: ['#2f6f8f', '#b8452f', '#d9a53a'],
    wares: ['tamara', 'roma', 'pao', 'cebola', 'peixe', 'uva'],
    farmer: 0.45,
    herd: { chance: 0.3, size: [3, 4], shepherd: 0.6 },
    washer: 0.55,
    hens: { chance: 0.4, colors: ['#f0e6d0', '#b8743a', '#5a4638'] },
    dog: { chance: 0.3, colors: ['#d8b070', '#a8845a', '#e8dcc0'] },
    fisher: 0.45,
    campfire: 0.5,
    bonfire: 0.5,
    bunting: ['#2f6f8f', '#b8452f', '#d9a53a'],
    garden: 0.3,
    meadow: 0.3,
    fence: ['#c9a86a', '#b8935a'],
  },
  animals: { kind: 'donkey', colors: ['#4e4036', '#3c3028', '#5e5044'] },
  // Gado de chifres de lira nos pastos de várzea, ibis e crocodilo na margem do Nilo (só de dia, o crocodilo toma sol).
  // Aves do lugar no céu (estudo das aves, dezembro de 2026): ver `SkyBirdKit` e `MigrantKit` em types.ts.
  migration: { kit: 'ibis', colors: ['#f1ede4', '#1d1a18', '#2a2522'], n: [7, 11] },
  skyBirds: { kit: 'abutre', colors: ['#eee6d6', '#1e1b18', '#e8b83a'] },
  birdsAdded: ['migration', 'skyBirds'],
  fauna: [
    { kind: 'ox', weight: 1, colors: ['#f0e8d8', '#7a4a2a', '#2f2a28', '#c8a070'], where: 'prado', chance: 0.25 },
    { kind: 'ibis', weight: 0.65, colors: ['#f4f0e6', '#ece6d8'], time: 'dia', where: 'margem', chance: 0.4 },
    { kind: 'crocodile', weight: 0.35, colors: ['#5f7a4a', '#6b8452', '#586a40'], time: 'dia', where: 'margem', chance: 0.4 },
  ],
  // Bichos e marcos que sumiam no chão na vista de jogo (leva 4); `?bichos=base` repõe estas cores de antes.
  coresBefore: { animals: ['#8a7a68', '#7a6a5a', '#9a8a76'], markTints: null },
  // Shaduf na margem: a água do Nilo levada ao campo.
  irrigation: true,
  // Várzea: o chão perto do Nilo fica verde, e a lavoura guarda parte da cor da terra; longe do rio vale a duna de `ground`. Até 22/12/2026
  // era terra negra (`paletteBefore`), que de longe lia como mancha queimada.
  floodplain: { reach: 1.7, color: '#4d7a2c', field: 0.5 },
  // Falésias de arenito (estilo 'falesia') longe do rio, sem neve.
  relief: { ...RELIEF_BEFORE, range: { ...RELIEF_BEFORE.range!, stone: '#ae8a74' } },
  // O deserto em volta: areia pálida ao sol, para a ilha dourada e a várzea verde serem a massa forte. O traço da grade das casas vazias é
  // próprio, porque o do `voidFill` some na areia clara.
  surroundGrid: '#a08058',
  surroundColors: ['#f2e2c4', '#b08c78'],
  // `?tom=base`: a areia marrom-rosada de antes, com a grade quase invisível de dia.
  tomBefore: { surroundGrid: undefined, surroundColors: ['#d2b8a0', '#b08c78'], fieldRows: undefined, crops: CROPS.map((c) => (c.style === 'flax' ? { ...c, colors: c.colors.slice(1), soil: '#8f7444' } : c)) },
  // O Egito não tem inverno de neve: a paisagem fica em verão (Shemu, a seca e a colheita).
  season: 1,
  ambience: [
    { kind: 'cigarras', weight: 0.6 },
    { kind: 'grilos', weight: 0.9 },
    { kind: 'agua', weight: 0.5 },
    { kind: 'vento', weight: 0.35 },
  ],
  // A Bela Festa de Opet: a barca de Amon sai do templo nos ombros dos sacerdotes e vai até o Nilo.
  parade: { kind: 'barca', linen: ['#fbf6ea', '#f3e8cf', '#ffffff'] },
  boat: 'nile',
  boatColors: ['#8a6238', '#f4ecd8'],
  lily: '#5aa070',
  smoke: '#efe6d0',
  weather: { kind: 'dust', colors: ['#e8cf9a', '#d9b874'], density: 0.55 },
  ownWeather: { kind: 'sand' },
  sparkle: '#fff2b8',
  // As fitas de linho dos mastros do pilone.
  flag: { cut: 'fitas', field: '#b5432e', colors: ['#f3ead2'] },
  ui: { accent: '#88580e', panel: '#fbf5e6', ink: '#3a2a14', soft: '#7d6640', frame: 'papiro', emblem: 'sol', thread: '#1f4e8c' },
  // Pacote de arte (A1, `?arte`): a receita dos temas secos (proposta 6): o deserto em volta mais escuro, sem tabela de cor.
  art: { land: 0.75, lutK: 0, shadow: [0.09, 0.14, 0.32] },
  grade: { shadow: '#4a6a9a', light: '#ffc86a', saturation: 1.04 },
  atmos: { haze: 1.2, hazeColor: '#dccbb2', wind: 0.65, filter: [1.02, 1, 0.95] },
  paletteBefore: {
    floodplain: { reach: 1.7, color: '#4f4326' },
    surroundColors: undefined,
    relief: RELIEF_BEFORE,
    atmos: { haze: 1.45, hazeColor: '#e6d2a4', wind: 0.65, filter: [1.05, 1, 0.9] },
  },
  // Luz de rua (estudo da luz, onda 2): o braseiro de barro sobre tripé de madeira.
  streetLight: { kit: 'braseiro', color: '#7a5a3a' },
  synergy: { lumber: 'Oficina de palmeira', mill: 'Celeiro real', pasture: 'Curral de gado', apiary: 'Colmeias de barro' },
  blessingNames: { cartographers: 'Escribas do faraó', builders: 'Construtores de pirâmides', pilgrims: 'Peregrinos de Karnak' },
  folk: { skin: '#a8714a', hat: 'scarf', hatColor: '#f2ead6', dress: 'nilo' },
  music: { scale: [0, 1, 4, 5, 7, 8, 10], timbre: 'flute' },
  wonder: { name: 'Pilone de Karnak', core: 'pylon', colors: ['#e8d3a0', '#c9b088', '#3a5a8a'] },
  levels: ['Pré-dinástico', 'Primeiras Dinastias', 'Antigo Império', 'Nomos do Nilo', 'Médio Império', 'Celeiros do Faium', 'Novo Império', 'Cidade dos templos', 'Cidade dos obeliscos', 'Tebas das cem portas'],
  // O centro da vila é o templo, não um castelo: do santuário de junco ao templo de pilone.
  center: 'templo',
  centerScale: 2,
  // Easter eggs (src/core/eggs.ts), sem data inventada: dois por contagem de peças, um por combinação de bordas, um por
  // sorte da peça e um pela hora do aparelho (meio-dia).
  eggs: [
    {
      id: 'esfinge',
      name: 'Esfinge',
      note: 'A aldeia grande chegou à várzea aberta: uma esfinge desperta na areia para guardá-la, e dois íbis vêm morar aos pés dela.',
      lore: 'A Grande Esfinge de Gizé foi talhada na própria rocha do planalto, há cerca de 4.500 anos, e olha para o nascente. O íbis era a ave de Thoth, o deus da escrita e da sabedoria.',
      hint: 'Leve a Aldeia grande até a Várzea aberta.',
      // J5.2: nasce do que quem joga monta (uma aldeia de oito peças), e não mais da contagem (era a 38ª peça).
      // Os íbis ficam na peça, andando em volta dela: o vestígio vivo da descoberta. A peça tem de trazer duas bordas
      // de várzea: a esfinge é um monumento (`size`) e precisa de chão aberto, que uma peça só de casas não tem.
      when: [{ kind: 'grupo', terrain: T.Village, min: 8 }, { kind: 'bordas', terrain: T.Grass, min: 2 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'esfinge', scale: 1.6, size: 0.17, color: '#d8c08a' }, { kind: 'bichos', animal: 'ibis', n: 2, colors: ['#f4f0e6', '#ece6d8'] }, { kind: 'som', sound: 'brilho' }],
    },
    {
      id: 'cheia-perfeita',
      name: 'Cheia perfeita',
      note: 'Cheia perfeita: o campo inteiro bebe do Nilo e um íbis desce para pescar.',
      when: [{ kind: 'bordas', terrain: T.Field, min: 3 }, { kind: 'bordas', terrain: T.Water, min: 1 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'ibis', scale: 2.6, where: 'margem' }, { kind: 'som', sound: 'brilho' }],
    },
    {
      id: 'gato-de-bastet',
      name: 'Gato de Bastet',
      note: 'Um gato preto se senta entre as casas, vigiando o grão.',
      when: [{ kind: 'bordas', terrain: T.Village, min: 3 }, { kind: 'sorte', chance: 0.1 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'gato', scale: 2.8, size: 0.035 }],
    },
    {
      id: 'piramide-de-gize',
      name: 'Pirâmide',
      note: 'O campo da cheia cresceu longe do rio e das casas e já alimenta os construtores: uma pirâmide de piramídio dourado se ergue no descampado, com o templo e os bois de arrasto ao pé.',
      lore: 'Quem ergueu as pirâmides recebia pão e cerveja, e era a colheita da várzea do Nilo que enchia os celeiros. Os blocos vinham em trenós de madeira, puxados por homens e por bois.',
      hint: 'Faça o Campo da cheia crescer, longe do Nilo, da Trilha e das casas.',
      // J5.2: nasce de um campo da cheia de doze peças (era a centésima peça, que uma partida comum nem alcança).
      // A pirâmide é um monumento (`size`): a peça precisa de dois lados de campo e não pode ter rio, trilha nem aldeia,
      // senão não sobra chão para ela.
      when: [{ kind: 'grupo', terrain: T.Field, min: 12 }, { kind: 'bordas', terrain: T.Field, min: 2 }, { kind: 'bordas', terrain: T.Water, min: 0, max: 0 }, { kind: 'bordas', terrain: T.Rail, min: 0, max: 0 }, { kind: 'bordas', terrain: T.Village, min: 0, max: 0 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'piramide', scale: 1.22, size: 0.33, color: '#ead6a0' }, { kind: 'bichos', animal: 'ox', n: 2, colors: ['#f0e8d8', '#7a4a2a', '#c8a070'] }, { kind: 'som', sound: 'sinos' }],
    },
    {
      id: 'nilometro',
      name: 'Nilômetro',
      note: 'O Nilo comprido chegou ao campo da cheia: os escribas erguem o nilômetro na margem, um barco encosta ao pé da escada e a cheia começa a ser medida, côvado a côvado.',
      lore: 'Na ilha de Elefantina, degraus de pedra marcados em côvados desciam até o Nilo. A altura da cheia dizia se o ano seria de fartura ou de fome, e era por ela que os escribas calculavam o imposto da colheita.',
      hint: 'Leve um Nilo comprido até o Campo da cheia.',
      // Causado por quem joga: o rio de quatro peças que chega a uma peça com campo. O nilômetro é um monumento (`size`):
      // o terraço fica em terra e a escada desce para a água, a coluna de capitel dourado da altura de uma casa. Ficam
      // vivos ali dois escribas andando com o papiro, um íbis de dia e o barco do Nilo ancorado ao lado da escada.
      when: [{ kind: 'grupo', terrain: T.Water, min: 4 }, { kind: 'bordas', terrain: T.Field, min: 1 }],
      once: true,
      effect: [
        { kind: 'kit', kit: 'nilometro', scale: 1.3, size: 0.15, where: 'margem' },
        { kind: 'bichos', animal: 'scribe', n: 2, colors: ['#f6f1e2', '#e6d8b4'] },
        { kind: 'bichos', animal: 'ibis', n: 1, colors: ['#f4f0e6'], time: 'dia' },
        { kind: 'barco' },
        { kind: 'evento', event: 'cheia' },
        { kind: 'som', sound: 'sinos' },
      ],
    },
    {
      id: 'ra-a-pino',
      name: 'Rá a pino',
      note: 'Meio-dia: Rá cruza o céu e o deserto arde em ouro.',
      when: [{ kind: 'hora', from: 11.75, to: 12.25 }],
      effect: [{ kind: 'ceu', tint: '#ffd566', strength: 0.35, seconds: 0 }, { kind: 'evento', event: 'bando-dourado' }, { kind: 'som', sound: 'brilho' }],
    },
    {
      // Segredo causado (onda 4 do estudo de vegetação, kits/ancias.ts): a mata que cresce ganha no coração o sicômoro de Hátor, de tronco curto e largo, raízes à vista e copa baixa.
      id: 'sicomoro-de-hator',
      name: 'O sicômoro de Hátor',
      note: 'A mata da várzea cresceu: no coração dela um sicômoro enorme abre a copa baixa, e alguém deixa uma jarra de oferenda à sombra.',
      lore: 'No Egito antigo o sicômoro (Ficus sycomorus) era a árvore de Hátor, a "Senhora do Sicômoro do Sul": nos textos funerários ela oferecia água e figos aos mortos. Crescia à beira das aldeias, dava sombra, figos baratos e madeira para caixões, e à sombra dele se deixavam oferendas.',
      when: [{ kind: 'grupo', terrain: T.Forest, min: 9 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'sicomoro-ancia', scale: 1.9, size: 0.07, where: 'floresta', color: '#5a9440' }, { kind: 'ceu', tint: '#d9e8a8', strength: 0.3, seconds: 12 }, { kind: 'som', sound: 'brilho' }],
    },
  ],
  rules: { startTiles: 48, matchBonus: { [T.Water]: 5 }, seasonLock: 1 },
  ruleNote: 'Dádiva do Nilo: cada borda de rio encaixada vale 5 pontos a mais. Começa com 48 peças. A paisagem fica no verão, e o moinho rende +3.',
};
