import { T } from '../core/tiles';
import type { HouseKind, Theme } from './types';

// Terraços do Oriente: fusão dos antigos Jardim Sakura, Jade Song e Edo Tranquilo numa paisagem de
// rolo pintado do Leste Asiático, sem data exata. A China Song dá a escala (rio largo, arroz, bambu,
// junco); o Japão Edo dá o desenho da vila (machiya, pagode, torii, estrada de posta, pinheiro); a
// primavera do Sakura fica como estação travada. Saíram o trem-bala (anacrônico), a ferrovia, a barcaça,
// as jazidas, o trigo e a amoreira como lavoura. Os motivos estão em docs/TEMAS.md.
// Estudo da arquitetura (04/12/2026, decisão D3 do Roger): a vila, os marcos e o Centro passam a ser só do Japão de Edo (a
// machiya de cedro e cal sob telha de forno, o pagode de cinco andares, o santuário, a cidade de castelo); da China fica a
// maravilha. A paisagem de antes volta com `?arquitetura=base` (`archBefore`).

// As casas de antes do estudo da arquitetura (`?arquitetura=base`): a mistura de machiya de Edo com a casa de pátio Song.
  // Telhado de uma cor só: a telha cinza-azulada (ibushi) domina, e o cinabre fica na casa de pátio e na casa de chá.
const HOUSES_BEFORE: HouseKind[] = [
    // Machiya (Edo): sobrado de madeira escura com reboco claro nas frestas.
    { weight: 0.35, body: 'tall', roof: 'hip', walls: ['#5b4535', '#4e3c2e', '#6a5240', '#53402f', '#8a6a50', '#a88a68'], roofs: ['#4a5468', '#3e4a5c', '#55607a', '#5e6678', '#46536a', '#2f3848'], trim: '#e2d8c2', trimStyle: 'koshi' },
    // Casa de pátio (Song): gesso claro, beiral curvo e viga cinabre.
    { weight: 0.3, body: 'cottage', roof: 'pagoda', walls: ['#f1ead8', '#e6ddc6', '#efe6d2', '#6e5640', '#8a6a50', '#f6f0e2'], roofs: ['#3e4a5c', '#2f3d4f', '#3e4c64', '#46536a', '#4a5468', '#a85a4a'], trim: '#6b4530', trimStyle: 'koshi' },
    // Nagaya: fileira comprida de madeira.
    { weight: 0.15, body: 'long', roof: 'hip', walls: ['#6a5240', '#5b4535', '#7a6048', '#a88a68', '#e0d4ba'], roofs: ['#4a5468', '#55607a', '#3e4a5c', '#46536a', '#2f3848'], trim: '#d8ceb6', trimStyle: 'koshi' },
    // Casa de chá: sobrado claro de beiral curvo e moldura vermelha.
    { weight: 0.1, body: 'tall', roof: 'pagoda', walls: ['#efe4cc', '#fbf6ea', '#b89a74', '#f6f0e2'], roofs: ['#46536a', '#3e4a5c', '#8a4a3a', '#2f3848'], trim: '#a8482f', trimStyle: 'koshi' },
    // Kura (depósito caiado) e a cumeeira cruzada.
    { weight: 0.08, body: 'annex', roof: 'pagoda', walls: ['#f3ede2', '#e6dccb', '#efe4d3', '#7a5a40', '#8a6a4a'], roofs: ['#3e4a5c', '#2f3d4f', '#46536a', '#3e4c64', '#2f3848'], trim: '#5a3a2e', trimStyle: 'koshi', minor: true },
    { weight: 0.06, body: 'cottage', roof: 'cross', walls: ['#5b4535', '#4e3c2e', '#6a5240', '#8a6a50', '#a88a68'], roofs: ['#4a5468', '#3e4a5c', '#55607a', '#46536a', '#2f3848'], trim: '#e2d8c2', trimStyle: 'koshi', minor: true },
];

// Cedro (envelhecido pelo sol) das fachadas e a telha cinza de forno (`ibushi-gawara`), de brilho prateado: vista de longe,
// a telha quase preta fazia da vila uma mancha.
const SUGI = ['#765a44', '#6a513d', '#84685a', '#66503d', '#72593f', '#ece4d0'];
// A telha cinza de forno domina, mas vai da prateada à escura de fuligem, para a vila não ser uma massa só. Nas ruas de trás, uma
// casa ou outra cobre com tábua ou casca de cedro (itabuki, sugikawabuki), castanha. Seis cores em cada lista: a cor sai
// por índice, e o tamanho mudaria a casa sorteada. Mais castanho que isto tira a cor dominante da vila (`tests/legibility.ts`).
const KAWARA = ['#8592a4', '#adb7c2', '#616c7c', '#7f8c9e', '#9da7b1', '#6d7b8e'];
const BACK_STREET = ['#7f8c9e', '#7f6f63', '#616c7c', '#a7b3c0', '#8592a4', '#939fae'];
const NAGAYA = ['#77869a', '#a3a6a8', '#616c7c', '#7d7873', '#8592a4', '#6d7b8e'];
// As telhas de antes do acerto de tom (`?tom=base`).
const KAWARA_GRAY = ['#8592a4', '#77869a', '#939fae', '#7f8c9e', '#9ca6b2', '#6d7b8e'];

/** As casas, com o cedro das fachadas e a telha como parâmetros (o antes da paleta usa os mesmos corpos). */
const housesWith = (SUGI: string[], KAWARA: string[], back = KAWARA, row = KAWARA): HouseKind[] => [
  // Machiya: o sobrado baixo de treliça no térreo, alpendre de telha e andar de cima de reboco com janelas de fenda.
  { weight: 0.34, body: 'sobrado', roof: 'kirizuma', walls: SUGI, roofs: KAWARA, trim: '#7a3b2a', trimStyle: 'machiya' },
  // A machiya térrea das ruas de trás.
  { weight: 0.26, body: 'cottage', roof: 'kirizuma', walls: ['#5b4535', '#4e3c2e', '#6a5240', '#ece4d0', '#b79d76', '#463527'], roofs: back, trim: '#7a3b2a', trimStyle: 'machiya' },
  // Nagaya: a casa comprida de aluguel, de várias portas.
  { weight: 0.14, body: 'long', roof: 'kirizuma', walls: ['#6a5240', '#5b4535', '#7a6048', '#8a6a50', '#ece4d0'], roofs: row, trim: '#5a3326', trimStyle: 'machiya' },
  // Estalagem (hatago) e casa do chefe da aldeia: reboco de terra e o telhado de quatro águas com empena.
  { weight: 0.12, body: 'cottage', roof: 'irimoya', walls: ['#ece4d0', '#f3ecdc', '#b79d76', '#f1ead8', '#6a5240'], roofs: KAWARA, trim: '#4a3528', trimStyle: 'machiya' },
  // Kura: o armazém de taipa caiada, à prova de fogo.
  { weight: 0.08, body: 'cube', roof: 'kirizuma', walls: ['#f3ede2', '#efe6d6', '#e9e0cc', '#f6f1e6'], roofs: KAWARA, trim: '#3c424c', trimStyle: 'machiya', minor: true },
  // Minka: a casa de lavrador de colmo, que fica na beira da vila.
  { weight: 0.06, body: 'cottage', roof: 'kayabuki', walls: ['#ece4d0', '#b79d76', '#6a5240', '#5b4535'], roofs: ['#b7a26c', '#a8935e', '#c2ad76'], trim: '#4a3528', trimStyle: 'machiya', minor: true },
];

// Serras de névoa em tinta (rocha cinza-azulada, sem neve, pinheiros na encosta) no estilo de rolo pintado.
const RELIEF: NonNullable<Theme['relief']> = { amp: 1.1, style: 'serra', form: 'pilares', canopy: ['#4f7a5c', '#38604c'], levels: 2, rock: '#7d8c99', mist: '#dfe8ea', tall: 1.3, slopeTrees: ['sugi', 'akamatsu'], peaks: 0.18, knoll: { tall: 1.5, trees: 5 }, range: { height: 3, density: 0.6, spread: 1.25, form: 'domo', giant: { form: 'vulcao', scale: 2.3, share: 0.07 }, treeline: 3.2, pasture: 0, snowline: 3.8, forest: '#46705a', stone: '#6f7f95', veil: '#dfe8ea', shore: true } };

export const oriental: Theme = {
  id: 'oriental',
  name: 'Terraços do Oriente',
  era: 'Japão do período Edo · vilas de posta e cidades de castelo',
  period: 'moderna',
  tagline: 'Arrozais em terraço, bambuzais e pinheiros, torii e pagodes numa manhã de névoa.',
  terrainNames: ['Colina', 'Bosque', 'Arrozal', 'Aldeia', 'Rio', 'Via de posta'],
  terrainColors: ['#8fae78', '#4f7a5c', '#8fc07a', '#5b4535', '#4a9aa8', '#c4b48e'],
  bg: '#cfd8ca',
  voidFill: '#d8e0d3',
  voidLine: '#e8eee4',
  surround: 'mar',
  sun: '#fff5e2',
  sunIntensity: 2.1,
  sunDir: [-0.4, 0.9, 0.42],
  hemiSky: '#f1f6f0',
  hemiGround: '#7c8a78',
  hemiIntensity: 1.38,
  // O chão verde fica: a cerejeira rosa contra um chão rosa (o Sakura) e o telhado cinza-esverdeado
  // contra um chão jade (o Song) apertavam o ΔE de tests/legibility.ts. A vila é terra batida clara
  // (masa-do, saibro de granito): a mancha mais clara da ilha, com o telhado escuro por cima, como tinta
  // sobre papel (item 2.1 da rodada 2 do visual; era '#8f8474', L* 56, a mais escura de todas).
  ground: ['#8fae78', '#4f7a5c', '#7aa88a', '#cdc2a8', '#9fb8a8', '#c4b48e'],
  groundBefore: ['#8fae78', '#4f7a5c', '#7aa88a', '#8f8474', '#9fb8a8', '#c4b48e'],
  side: '#6f5d4c',
  sideDark: '#3c2f27',
  water: '#5aa5ad',
  bank: '#d5e0b8',
  // Caminho de posta: terra batida com lajes de passo (o 'dirt' desenhava dois sulcos paralelos e lia como trilho de trem).
  road: 'stepstone',
  roadBed: '#c2b08a',
  roadDetail: '#8b8f8a',
  sleeper: '#5a4a3a',
  vehicle: 'oxcart',
  terminus: 'chaya',
  epoch: { well: { kit: 'poco-ido' }, station: { kit: 'kosatsu' }, ruin: { kit: 'torii' }, treasure: { kit: 'senryobako' }, coin: { kit: 'moeda-furada' }, watermill: { kit: 'suisha' }, lighthouse: { kit: 'lanterna-edo' } },
  store: 'paiol',
  hives: 'tronco',
  vehicleColors: ['#7a5238', '#b23a2e'],
  // Na estrada de posta, o cortejo de um daimiô a caminho de Edo.
  drove: { kind: 'daimio', beasts: [5, 7], coats: ['#6d94c0', '#7ba3b8', '#6d94c0', '#8596c4'] },
  forest: [
    // Japão de Edo (estudo da vegetação): o sugi, chama escura e altíssima das alamedas de santuário, no lugar da conífera
    // genérica; o bordo momiji em camadas baixas no lugar da copa redonda vermelha; o bambu fica como bosque de beira de vila.
    { geo: 'sugi', weight: 0.24, colors: ['#2a4f40', '#31594a', '#25473a'] },
    { geo: 'bamboo', weight: 0.22, colors: ['#6f9f4f', '#82b05c', '#5f9048'] },
    // Onda 2: fora do jardim, o pinheiro é o akamatsu, de tronco vermelho em S e copa em bandejas; o niwaki é o pinheiro podado.
    { geo: 'akamatsu', weight: 0.12, colors: ['#3a6049', '#2f5340', '#45694c'] },
    { geo: 'niwaki', weight: 0.04, colors: ['#2f5340', '#284836', '#3a6049'] },
    // A cerejeira fica na beira da mata, onde a copa larga aparece inteira; no miolo, entre bambu e cedro, sumia ou lia como pompom.
    { geo: 'blossom', weight: 0.15, colors: ['#f7b7cf', '#f4a3c0', '#fbd0de', '#f3c9d2'], rim: true },
    { geo: 'momiji', weight: 0.13, colors: ['#c8583c', '#d9703f', '#86a860', '#7a9e58'] },
    { geo: 'willow', weight: 0.1, colors: ['#8fb86a', '#a0c477', '#7fa85e'], near: 'agua' },
  ],
  // A vegetação de antes do estudo (docs/propostas/vegetacao/): `?vegetacao=base` a devolve.
  floraBefore: {
    forest: [
      { geo: 'bamboo', weight: 0.3, colors: ['#6f9f4f', '#82b05c', '#5f9048'] },
      { geo: 'niwaki', weight: 0.2, colors: ['#2f5340', '#284836', '#3a6049'] },
      { geo: 'conifer', weight: 0.2, colors: ['#30594a', '#3a6757', '#294d3f'] },
      { geo: 'blossom', weight: 0.15, colors: ['#f7b7cf', '#f4a3c0', '#fbd0de', '#f3c9d2'] },
      { geo: 'willow', weight: 0.08, colors: ['#8fb86a', '#a0c477', '#7fa85e'] },
      { geo: 'round', weight: 0.07, colors: ['#c8583c', '#d9703f', '#b84a34'] },
    ],
    slopeTrees: ['conifer', 'niwaki'],
  },
  trunk: '#4e3a30',
  treesPerSector: [4, 7],
  // Japão de Edo (decisão D3 do estudo da arquitetura): a rua de casas de comerciante. Madeira escura de cedro, reboco de terra
  // e a telha cinza de forno, de vários tons; o vermelhão fica no santuário e no pagode. Na primeira era, a aldeia é de colmo.
  streetHouses: 'japonesas',
  houses: housesWith(SUGI, KAWARA, BACK_STREET, NAGAYA),
  // Antes do acerto de tom: a telha cinza-azulada em todas as casas e o véu claro fechado no pé das montanhas.
  tomBefore: { houses: housesWith(SUGI, KAWARA_GRAY), relief: { ...RELIEF, range: { ...RELIEF.range!, shore: false } } },
  paletteBefore: {
    markTints: undefined,
    houses: housesWith(['#5b4535', '#4e3c2e', '#6a5240', '#463527', '#53402f', '#ece4d0'], ['#4a5468', '#3e4a5c', '#55607a', '#46536a', '#5e6678', '#2f3848']),
    landmarkColors: ['#b8402c', '#3f4650', '#d9b45a'],
    landmarks: [{ kind: 'jinja', weight: 0.35, colors: ['#b8402c', '#5b4a3c', '#d9b45a'] }],
  },
  // A aldeia da primeira era: parede de terra e colmo, sem treliça nem telha.
  early: { tone: '#e6d8bc', roof: 'kayabuki', scale: 0.9 },
  archBefore: {
    era: 'Leste Asiático · paisagem de rolo, da China Song ao Japão Edo',
    houses: HOUSES_BEFORE, early: undefined,
    landmark: 'pagoda', landmarks: undefined, landmarkScale: undefined, landmarkColors: ['#9a4a34', '#3f4650', '#d9b45a'],
    gates: [
      { style: 'torii', colors: ['#c8402e', '#2a2624'] },
      { style: 'paifang', colors: ['#a8362a', '#3f6b5a'] },
    ],
    center: 'pagoda', centerScale: undefined,
    wonder: { name: 'Grande Pagode', core: 'pagoda', colors: ['#9a4a34', '#3f4650', '#d9b45a'], stories: 9 },
  },
  // O pagode de cinco andares do templo domina a vila; em parte delas, o santuário xintoísta com o grande torii.
  jardim: 'oriente',
  landmark: 'gojunoto',
  landmarks: [{ kind: 'jinja', weight: 0.35, colors: ['#b8402c', '#86705e', '#d9b45a'] }],
  landmarkScale: 1.5,
  landmarkChance: 0.13,
  // [vermelhão, telha, bronze dourado]
  landmarkColors: ['#b8402c', '#6e7c8e', '#d9b45a'],
  // A telha azul-noite do pagode de cinco andares (cor do ateliê) no mesmo cinza prateado das casas.
  markTints: { '39445a': '677689' },
  window: '#ffdf9a',
  mill: 'stilt',
  // O portal da vila é o torii (o paifang chinês ficou com `?arquitetura=base`).
  gates: [{ style: 'torii', colors: ['#c8402e', '#2a2624'] }],
  bridge: { style: 'wood', colors: ['#8a6a4a', '#c8402e'] },
  barn: { style: 'kura', colors: ['#ece1cb', '#3a4850', '#77423a'] },
  crops: [
    { style: 'rice', weight: 0.5, colors: ['#8fc07a', '#a3ce86', '#7fb26e'], soil: '#5f877a' },
    // Arroz maduro num campo drenado: dourado sobre lama, em vez de lâmina d'água.
    { style: 'rice', weight: 0.1, colors: ['#d9b84a', '#e6c860', '#cfa93e'], soil: '#9a8a5e', dry: true },
    { style: 'tea', weight: 0.4, colors: ['#4f8f4a', '#5f9f55', '#437f44'], soil: '#8a7856' },
  ],
  // Campo grande alagado (04/12/2026, a pedido do Roger: a lavoura do Oriente lia no estilo antigo, de patamares e lâminas soltas,
  // ao lado dos outros oito temas): a água é o chão do próprio campo, com as taipas finas numa grade que atravessa as peças.
  paddyFields: {
    water: '#44706a', bund: '#6c774d',
    // Tanada: na encosta, o arrozal sobe em patamares de curva de nível, com barranco de terra e capim.
    steps: { bank: '#86683f', grass: '#7f9a50', bund: '#93a262' },
    life: { planter: 0.4, heron: { chance: 0.3, colors: ['#f4f6f2', '#eef2ee'] }, racks: ['#46301e', '#744c14'] },
  },
  // Bichos e marcos que sumiam no chão na vista de jogo (leva 4); `?bichos=base` repõe estas cores de antes.
  coresBefore: {
    animals: ['#6d6f6f', '#5c5e5e', '#7d7f7c'], fauna: { buffalo: ['#5c5e5e', '#6d6f6f'] }, racks: ['#8a6a48', '#d6b45a'],
  },
  // Os patamares em curva de nível de antes, para `?arrozal=base` (o de antes do polimento) e `?arrozal=patamar` (o polido).
  arrozalBefore: {
    paddyFields: undefined,
    // O chão verde-água do arroz de lâmina (no campo grande alagado ele é um tom mais fundo, para a beira não clarear).
    crops: [
      { style: 'rice', weight: 0.5, colors: ['#8fc07a', '#a3ce86', '#7fb26e'], soil: '#7fb0ab' },
      // Arroz maduro num campo drenado: dourado sobre lama, em vez de lâmina d'água.
      { style: 'rice', weight: 0.1, colors: ['#d9b84a', '#e6c860', '#cfa93e'], soil: '#9a8a5e', dry: true },
      { style: 'tea', weight: 0.4, colors: ['#4f8f4a', '#5f9f55', '#437f44'], soil: '#8a7856' },
    ],
    // Arrozais em curvas de nível do Sudeste Asiático: a parcela inteira vira 2 ou 3 patamares largos, com mureta fina de terra
    // na frente de cada um e uma lâmina d'água rasa que reflete o céu (o chá sobe os mesmos degraus, sem água).
    // Vida no arrozal: quem planta curvado na lâmina, a garça-branca parada nela e, no arroz maduro, o talhão colhido com o varal
    // de bambu (hazakake) onde os feixes secam.
    terraces: {
      levels: 3, rise: 1.3, contour: true, flooded: true,
      paddy: { planter: 0.4, heron: { chance: 0.3, colors: ['#f4f6f2', '#eef2ee'] }, racks: ['#8a6a48', '#d6b45a'] },
    },
  },
  // Onde dois arrozais se encontram em platôs diferentes, a taipa de cima abre uma comporta e a água desce ao de baixo.
  sluice: { colors: ['#5a4232', '#8a6a4a'] },
  grass: ['#93b080', '#a0c08e', '#86a874'],
  // Onda 3: a azaleia é a moita verde coberta de flor (antes, um terço das moitas era uma bola rosa inteira); samambaia no chão
  // da mata, lírio de haste alta no prado e o lótus rosa nos tanques.
  bush: ['#5f8f5a', '#4f6f52', '#57805a'],
  undergrowth: { bush: 'bloom', bushAccent: '#f4a3c0', grass: 'fern', flower: 'stalk', lily: 'lotus', lilyFlower: '#f3a8c4' },
  // Arrumação (onda 4 do estudo da vegetação): os cedros da estrada do santuário, o chorão na beira d'água e a cerejeira da praça.
  // Os cedros vão em grupos soltos: em alameda fechada, escondiam quem passa na estrada (o cortejo do daimiô).
  hedgerows: [
    { geo: 'sugi', colors: ['#2f5a44', '#356349', '#2a513e'], along: 'via', chance: 0.55, gap: 0.17, both: true, clumps: { trees: [1, 3], pause: [4, 8] } },
    { geo: 'willow', colors: ['#8fb86a', '#a0c477'], along: 'agua', chance: 0.4, gap: 0.24 },
  ],
  squareTree: { geo: 'blossom', colors: ['#f7b7cf', '#f4a3c0'], scale: 1.45 },
  flowers: ['#fbf6ee', '#f3c9d2', '#c9b6e0', '#f0b6c4'],
  rock: '#8f9590',
  // Detalhes vivos: lanterna de pedra, horta, varal de anil e sacos de arroz nos quintais; o lavrador e o espantalho no arrozal; búfalos com o menino que os guarda.
  details: {
    // Detalhes parados por lugar; `tier` é a camada da peça em que entram (o cenário cresce com o mapa).
    scatter: [
      // Quintal.
      { kit: 'toro', where: 'quintal', weight: 1, colors: ['#a8a69c', '#9a9890', '#b4b2a6'] },
      { kit: 'canteiro', where: 'quintal', weight: 0.9, colors: ['#5f9a4a', '#7aa84e'] },
      { kit: 'varal', where: 'quintal', weight: 0.6, colors: ['#3f5f8a', '#b8452f', '#2f4f7a'] },
      { kit: 'barris', where: 'quintal', weight: 0.5, colors: ['#e8dfc8', '#d8cfb4'] },
      { kit: 'vasos', where: 'quintal', tier: 1, weight: 0.8, colors: ['#5f9a4a', '#f0b6c4', '#4a8a52'] },
      { kit: 'cestos', where: 'quintal', tier: 1, weight: 0.5, colors: ['#7aa84e', '#c8a070'] },
      { kit: 'sacos', where: 'quintal', tier: 2, weight: 0.4, colors: ['#e8dfc8', '#d8cfb4'] },
      { kit: 'tina', where: 'quintal', tier: 2, weight: 0.4, colors: ['#3f5f8a', '#e8dfc8'] },
      { kit: 'cerca', where: 'quintal', tier: 2, weight: 0.4, colors: ['#ffffff'] },
      // Pracinha.
      { kit: 'toro', where: 'praca', tier: 2, weight: 1, colors: ['#a8a69c', '#b4b2a6'] },
      { kit: 'vasos', where: 'praca', tier: 2, weight: 0.8, colors: ['#f0b6c4', '#5f9a4a'] },
      // Beira do caminho.
      { kit: 'marco', where: 'rua', tier: 1, weight: 1, colors: ['#a8a69c', '#9a9890'] },
      { kit: 'toro', where: 'rua', tier: 1, weight: 0.8, colors: ['#a8a69c', '#b4b2a6'] },
      // Lavoura.
      { kit: 'feixes', where: 'lavoura', tier: 1, weight: 1, colors: ['#d8c878', '#c8b866'] },
      { kit: 'cestos', where: 'lavoura', tier: 1, weight: 0.6, colors: ['#7aa84e', '#d8c878'] },
      { kit: 'sacos', where: 'lavoura', tier: 2, weight: 0.5, colors: ['#e8dfc8', '#d8cfb4'] },
      // Prado.
      { kit: 'feno', where: 'prado', tier: 1, weight: 0.5, colors: ['#d0c070', '#c0b060'] },
      { kit: 'marco', where: 'prado', tier: 2, weight: 0.4, colors: ['#9a9890', '#8f9590'] },
      // Orla da mata.
      { kit: 'lenha', where: 'mata', tier: 1, weight: 0.8, colors: ['#5a4a3a', '#6a5644'] },
      { kit: 'cestos', where: 'mata', tier: 1, weight: 0.5, colors: ['#c8a070', '#b88a5a'] },
      { kit: 'marco', where: 'mata', tier: 2, weight: 0.4, colors: ['#8f9590', '#9a9890'] },
      // Margem.
      { kit: 'rede', where: 'margem', tier: 1, weight: 0.8, colors: ['#6a7a6a', '#8a8a6a'] },
      { kit: 'cestos', where: 'margem', tier: 1, weight: 0.6, colors: ['#9ab0b8', '#7aa84e'] },
      { kit: 'barris', where: 'margem', tier: 2, weight: 0.4, colors: ['#e8dfc8', '#d8cfb4'] },
    ],
    stalls: ['#b8322a', '#2f4f7a'],
    wares: ['nabo', 'caqui', 'peixe', 'louca', 'cebola'],
    farmer: 0.5,
    scarecrow: { chance: 0.35, colors: ['#3f5f8a', '#8a6a4a', '#b8452f'] },
    herd: { chance: 0.25, size: [2, 3], shepherd: 0.5 },
    washer: 0.5,
    hens: { chance: 0.4, colors: ['#f4efe4', '#c8743a', '#3a3430'] },
    dog: { chance: 0.3, colors: ['#e8dcc0', '#c89a5a'] },
    fisher: 0.5,
    woodcutter: 0.35,
    campfire: 0.4,
    bonfire: 0.3,
    bunting: ['#b8322a', '#2f4f7a', '#e8c85a'],
    garden: 0.35,
    meadow: 0.45,
    fence: ['#8a6a48', '#6f5238'],
  },
  animals: { kind: 'buffalo', colors: ['#383b3e', '#2a2d30', '#46494b'] },
  // Fauna: garça-branca na margem de dia, sika no bosque a qualquer hora, búfalos no arrozal.
  // Aves do lugar no céu (estudo das aves, dezembro de 2026): ver `SkyBirdKit` e `MigrantKit` em types.ts.
  migration: { kit: 'tancho', colors: ['#f4f2ec', '#1a1816', '#c8282c'], n: [5, 9], every: 60 },
  skyBirds: { kit: 'milhafre', colors: ['#5a4434', '#2e241c', '#9a8470'] },
  birdsAdded: ['migration', 'skyBirds'],
  fauna: [
    { kind: 'heron', weight: 1, colors: ['#f4f6f2', '#e8eeea', '#b4bec8'], time: 'dia', where: 'margem', chance: 0.45 },
    { kind: 'deer', weight: 1, colors: ['#a8764a', '#9a6a44', '#b58656'], where: 'floresta', chance: 0.3 },
    { kind: 'buffalo', weight: 1, colors: ['#383b3e', '#46494b'], time: 'dia', where: 'campo', chance: 0.3 },
  ],
  relief: RELIEF,
  ambience: [
    { kind: 'sapos', weight: 0.7 },
    { kind: 'cigarras', weight: 0.6 },
    { kind: 'aves', weight: 0.5 },
    { kind: 'sinos', weight: 0.35 },
    { kind: 'agua', weight: 0.5 },
  ],
  eggs: [
    {
      id: 'cerejeira-milenar',
      name: 'Cerejeira milenar',
      hint: 'Junte muitas peças de Bosque num grupo só, até a mata encontrar a Colina.',
      note: 'Um bosque de oito peças floresce: uma cerejeira milenar brota na beira dele.',
      // Com prado na peça: ela nasce na divisa, com a clareira na frente. No miolo do bosque, o cedro e o bambu a escondiam.
      when: [{ kind: 'grupo', terrain: T.Forest, min: 8 }, { kind: 'bordas', terrain: T.Grass, min: 1 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'cerejeira-milenar', scale: 1.7, size: 0.1, where: 'beira', color: '#f8b6cd' }, { kind: 'ceu', tint: '#f8c3d6', strength: 0.4, seconds: 14 }, { kind: 'som', sound: 'brilho' }],
    },
    {
      id: 'grande-carpa',
      name: 'A Grande Carpa',
      note: 'Num lago do jardim, uma carpa dourada salta e promete boa sorte.',
      when: [{ kind: 'bordas', terrain: T.Grass, min: 4 }, { kind: 'sorte', chance: 0.18 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'lago-carpa', scale: 2, size: 0.125 }, { kind: 'som', sound: 'brilho' }],
    },
    {
      id: 'agua-no-arrozal',
      name: 'A água encontra o arrozal',
      note: 'A comporta se abre: a água desce do arrozal de cima e o de baixo espelha o céu.',
      lore: 'Nos arrozais em terraço do Leste Asiático a água entra pelo patamar mais alto e desce de um para o outro por aberturas na taipa. Abrir e fechar essas passagens na hora certa era um trabalho combinado entre os vizinhos da encosta.',
      // O encaixe de arrozal entre dois platôs. A comporta, o fio de água e a onda valem para todo encaixe assim (`Theme.sluice`);
      // o ovo só dá o aviso e o som, na primeira vez.
      when: [{ kind: 'degrau', terrain: T.Field }],
      once: true,
      effect: [{ kind: 'som', sound: 'brilho' }],
    },
    {
      id: 'gato-da-sorte',
      name: 'Gato da sorte',
      note: 'A via de posta ficou comprida: à beira dela, um maneki-neko acena num santuário e dois cervos vêm morar ali.',
      lore: 'O maneki-neko, o gato que acena, é um amuleto de boa sorte que nasceu no Japão do período Edo. Em Nara, os cervos andam soltos entre os santuários e são tidos como mensageiros dos deuses.',
      // J5.2: nasce de uma via de posta de quatro peças (era a 50ª peça). A via só encosta nela mesma, então quem a
      // estica o faz de propósito; os cervos ficam na peça, andando em volta do santuário.
      when: [{ kind: 'grupo', terrain: T.Rail, min: 4 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'gato-da-sorte', scale: 2.1, size: 0.055, color: '#f4eee2' }, { kind: 'bichos', animal: 'deer', n: 2, colors: ['#a8764a', '#9a6a44', '#b58656'] }, { kind: 'som', sound: 'sinos' }],
    },
    {
      id: 'noite-de-lanternas',
      name: 'Noite das lanternas',
      note: 'Noite de Obon e da Lua da Colheita: aldeões levam lanternas pelo caminho.',
      when: [{ kind: 'hora', from: 19, to: 23 }, { kind: 'data' }],
      holidays: [{ month: 8, day: 13, until: { month: 8, day: 16 } }, { month: 9, day: 15, until: { month: 9, day: 17 } }],
      effect: [{ kind: 'evento', event: 'procissao', color: '#e8553a' }, { kind: 'ceu', tint: '#ffcf8a', strength: 0.35, seconds: 0 }, { kind: 'som', sound: 'sinos' }],
    },
  ],
  boat: 'junk',
  boatColors: ['#5b4030', '#b98a52'],
  lily: '#6fa86a',
  smoke: '#f2f2ee',
  dust: '#b89a70',
  weather: { kind: 'petals', colors: ['#f8c3d6', '#fbe0ea'], density: 0.7 },
  sparkle: '#fff0f6',
  // Nobori: o pano comprido com o brasão.
  flag: { cut: 'nobori', field: '#b23a2e', colors: ['#f4efe4', '#4a3a2e'] },
  ui: { accent: '#b23a2e', panel: '#f6f8f2', ink: '#1e2624', soft: '#66756d', frame: 'seda', emblem: 'sakura' },
  // Pacote de arte (A1, `?arte`): o mar um pouco mais fundo (as serras e a espuma em volta clareiam o entorno), a tabela padrão com
  // os verdes dos arrozais menos contidos e o realce mais rosado.
  art: { sea: 0.45, lut: { greenSat: 0.92, light: '#ffd2a0' } },
  // Xilogravura: as 16 cores de gravura do estudo (o azul da Prússia do mar de Hiroshige, o sumi, o vermelho do selo); as três primeiras são a água.
  quadro: { style: 'woodblock', colors: ['#1f3557', '#3d6488', '#86a7b5', '#d5dbd2', '#efe5cf', '#d9caa6', '#c2ad86', '#2a2522', '#b8432f', '#e2b39b', '#d8b46a', '#9aa25a', '#5d7a45', '#33492f', '#7a4a2e', '#b09878', '#6d747a', '#454c55'], water: 3, title: 'Terraços', sheet: '#efe7d4', ink: '#2a2522', accent: '#b23a2e', second: '#e2c478' },
  grade: { shadow: '#4f7f8a', light: '#f6dcc4', saturation: 0.92 },
  atmos: { haze: 1.1, hazeColor: '#e2ece6', wind: 0.6, filter: [1, 1, 1] },
  season: 0,
  // A primavera daqui já está nas cores do tema: a tinta padrão da estação (`SPRING_LEAF`) por cima delas passaria do ponto.
  seasonLook: { 0: {} },
  roadLamps: true,
  // Luz de rua (estudo da luz, onda 2): o tsuji-andon de Edo, a lanterna de papel da esquina.
  streetLight: { kit: 'andon', color: '#4a3528' },
  synergy: { lumber: 'Oficina de bambu', mill: 'Armazém kura', pasture: 'Curral de búfalos', apiary: 'Colmeias' },
  blessingNames: { surveyors: 'Agrimensores imperiais', cartographers: 'Cartógrafos da corte', pilgrims: 'Monges itinerantes' },
  folk: { skin: '#e3b890', hat: 'straw', hatColor: '#b8975a', dress: 'edo' },
  // Escala iwato (Edo), de som mais escuro; o timbre é a corda dedilhada do koto e do guzheng.
  music: { scale: [0, 1, 5, 7, 8], timbre: 'pluck' },
  // Da China fica só a maravilha (D3): a Torre de Porcelana de Nanquim, o pagode Ming de nove andares. Com ela nasce a Muralha (pedido
  // do Roger em 04/12/2026), em outro ponto do mapa: a passagem fortificada num vale e os braços pelos altos, de tijolo cinza Ming.
  wonder: { name: 'Torre de Porcelana', core: 'porcelana', colors: ['#f3f0e8', '#4f8a64', '#d9b45a'], stories: 9, span: 'muralha', spanColors: ['#8e8a82', '#4b5056', '#9b3326'] },
  levels: ['Mura', 'Aldeia dos arrozais', 'Vila de mercado', 'Vila dos artesãos', 'Vila de posta', 'Vila do templo', 'Cidade de castelo', 'Cidade das pontes', 'Cidade das lanternas', 'Grande Edo'],
  // Da aldeia de colmo à torre do castelo; o prédio da praça passa das casas.
  center: 'joka',
  centerScale: 2.4,
  rules: { matchBonus: { [T.Field]: 3 }, perfectBonus: 22, seasonLock: 0 },
  ruleNote: 'Arrozal em terraço: cada borda de arrozal encaixada vale 3 pontos a mais, e o encaixe perfeito vale 22. A paisagem fica na primavera, e as colmeias rendem +3.',
};
