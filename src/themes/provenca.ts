import { T } from '../core/tiles';
import type { HouseKind, Theme } from './types';

// Provença (estudo "Novos temas para o Retalhos", 03/12/2026): o sul da França da Belle Époque, de Daudet a Pagnol, entre
// 1880 e 1935, quando a lavanda deixa de ser colhida no mato e passa a ser plantada em fileiras para as destilarias de
// Grasse. A lavoura é o campo de lavanda em faixas (`tulipFields`, o mesmo campo contínuo das tulipas da Holanda), a mata é
// olival com cipreste e pinheiro-manso, o casario é de pedra e reboco ocre com telha-canal baixa e persianas pintadas, e a
// garrigue (o prado) tem as bories de pedra seca dos pastores. O entorno é a chapada de capim seco com manchas de ocre
// (Roussillon), as serras são de calcário claro (os Alpilles), e o ar tem cigarras. Segredos causados: a abadia de Sénanque e o lavadouro da aldeia.

/** Os detalhes vivos de antes do estudo da arquitetura; o tema os usa com os enfeites de rua novos (`?arquitetura=base` volta a estes). */
const DETAILS_BEFORE: NonNullable<Theme['details']> = {
  scatter: [
    { kit: 'vasos', where: 'quintal', weight: 1, colors: ['#c47448', '#b5643c', '#d08a5a'] },
    { kit: 'varal', where: 'quintal', weight: 0.7, colors: ['#f2ead8', '#6f7faf', '#c8362a'] },
    { kit: 'lenha', where: 'quintal', weight: 0.6, colors: ['#6a5040', '#5a4638'] },
    { kit: 'anforas', where: 'quintal', tier: 1, weight: 0.6, colors: ['#c47448', '#b06a44'] },
    { kit: 'canteiro', where: 'quintal', tier: 1, weight: 0.5, colors: ['#6e7f55', '#8a9670'] },
    { kit: 'barris', where: 'quintal', tier: 2, weight: 0.4, colors: ['#8a6a4a', '#6f5a40'] },
    // A lavanda colhida secando de cabeça para baixo, à porta e na beira do campo.
    { kit: 'lavanda', where: 'quintal', tier: 1, weight: 0.6, colors: ['#8a78c0', '#7b6bb5'] },
    { kit: 'bebedouro', where: 'praca', tier: 1, weight: 1, colors: ['#d6ccb4', '#c8bc9e'] },
    { kit: 'vasos', where: 'praca', tier: 2, weight: 0.8, colors: ['#c47448', '#8a7fae'] },
    { kit: 'marco', where: 'rua', tier: 1, weight: 1, colors: ['#d6ccb4', '#c8bc9e'] },
    { kit: 'sacos', where: 'rua', tier: 2, weight: 0.5, colors: ['#d8ccb0', '#c8bc9c'] },
    // Colheita da lavanda: os feixes atados e os sacos para a destilaria.
    { kit: 'feixes', where: 'lavoura', tier: 1, weight: 1, colors: ['#8574bd', '#7b6bb5'] },
    { kit: 'cestos', where: 'lavoura', tier: 1, weight: 0.8, colors: ['#8a7cc2', '#c8a86a'] },
    { kit: 'lavanda', where: 'lavoura', tier: 2, weight: 0.6, colors: ['#8a78c0', '#7b6bb5'] },
    { kit: 'sacos', where: 'lavoura', tier: 2, weight: 0.6, colors: ['#d8ccb0', '#c8bc9c'] },
    { kit: 'feno', where: 'prado', tier: 1, weight: 0.8, colors: ['#d0b870', '#c0a860'] },
    { kit: 'bebedouro', where: 'prado', tier: 1, weight: 0.7, colors: ['#d6ccb4', '#c8bc9e'] },
    { kit: 'cerca', where: 'prado', tier: 2, weight: 0.4, colors: ['#8a6a4a'] },
    { kit: 'lenha', where: 'mata', tier: 1, weight: 1, colors: ['#6a5040', '#5a4638'] },
    { kit: 'cestos', where: 'mata', tier: 2, weight: 0.6, colors: ['#3a4a2a', '#5a6a3a'] },
    { kit: 'tina', where: 'margem', tier: 1, weight: 0.6, colors: ['#f0ead8', '#6f7faf'] },
    { kit: 'rede', where: 'margem', tier: 2, weight: 0.4, colors: ['#7a8070', '#9a9a7a'] },
  ],
  stalls: ['#6f7faf', '#c8362a', '#e8c84a'],
  wares: ['lavanda', 'melao', 'azeite', 'uva', 'pao'],
  farmer: 0.45,
  scarecrow: { chance: 0.2, colors: ['#6f7faf', '#c8362a', '#8a6a4a'] },
  herd: { chance: 0.45, size: [3, 5], shepherd: 0.6 },
  washer: 0.45,
  hens: { chance: 0.35, colors: ['#f4efe4', '#c8743a', '#3a3430'] },
  dog: { chance: 0.35, colors: ['#e8dcc8', '#a8643a', '#3a3430'] },
  fisher: 0.35,
  woodcutter: 0.25,
  campfire: 0.45,
  bonfire: 0.35,
  bunting: ['#c8362a', '#f2ead8', '#e8c84a'],
  garden: 0.3,
  meadow: 0.45,
  // Muretes de pedra seca de calcário, como os das bories e dos terraços da garrigue.
  fence: ['#d6ccb4', '#cbbfa2', '#ddd2ba'],
  fenceKit: 'muro',
};

/** As casas de antes do estudo da arquitetura (`?arquitetura=base`): casario caiado de cunhais pintados, soltas. */
const HOUSES_BEFORE: HouseKind[] = [
  // Casa de aldeia: dois ou três andares de reboco ocre, persianas verdes ou azul-lavanda, telha-canal.
  { weight: 0.42, body: 'tall', roof: 'canal', walls: ['#e8cfa6', '#dcb27e', '#e9c9a0', '#c98a5a', '#e0b07a'], roofs: ['#b5643c', '#c47448', '#a85a36', '#bd7a52'], trim: '#5f7f6a', trimStyle: 'caiado', chimney: true },
  // Mas: a casa de fazenda comprida de pedra, de costas para o mistral.
  { weight: 0.36, body: 'long', roof: 'canal', walls: ['#d8c7a6', '#cdb894', '#c9b08a', '#d6c4a0'], roofs: ['#b5643c', '#a85a36', '#c47448'], trim: '#6f7faf', trimStyle: 'caiado', chimney: true },
  // Cabanon: a casinha de pedra da vinha e do olival.
  { weight: 0.22, body: 'cottage', roof: 'canal', walls: ['#d6c4a0', '#cbb68e', '#bfa27a'], roofs: ['#b06a44', '#a85a36'], trim: '#8a7fae', trimStyle: 'caiado', minor: true },
];

export const provenca: Theme = {
  id: 'provenca',
  name: 'Provença',
  era: 'Sul da França · 1880 a 1935',
  period: 'contemporanea',
  tagline: 'Lavanda em fileiras, olivais e ciprestes, aldeias de pedra ocre e o canto das cigarras.',
  terrainNames: ['Garrigue', 'Olival', 'Lavanda', 'Aldeia', 'Rio', 'Caminho'],
  terrainColors: ['#b5ad7a', '#6e7f55', '#7b6bb5', '#d8c7a6', '#4f8fa0', '#b9a888'],
  bg: '#ece2cc',
  voidFill: '#e4d9c0',
  voidLine: '#f2ead8',
  surround: 'chapada',
  surroundLook: { relief: 0.18, scale: 3.8, stretch: 2.2, angle: -30, tint: '#b9a6b4', patch: 0.35, tint2: '#a9ad86', trail: 0.1, detail: 0.9, night: 0.6 },
  surroundGrid: '#8d7a64',
  // Sol do Midi: alto, branco e duro, sombras curtas e azuladas.
  sun: '#fff3dc',
  sunIntensity: 2.55,
  sunDir: [-0.42, 0.82, -0.38],
  hemiSky: '#dfeeff',
  hemiGround: '#8a845a',
  hemiIntensity: 1.5,
  // O planalto de Valensole em volta: calcário claro com bruma de lavanda ao longe e tufos de sálvia de perto. A sálvia fria de antes
  // lia como fundo de mar em volta da ilha.
  surroundColors: ['#e4d6bd', '#cbb39c'],
  paletteBefore: { surroundColors: undefined },
  tomBefore: {
    roadLook: undefined,
    surroundGrid: undefined,
    surroundLook: { relief: 0.24, scale: 3.8, stretch: 1.7, angle: -30, tint: '#b3a071', patch: 0.4, tint2: '#c2b08e', trail: 0.15, detail: 0.6 },
    surroundColors: ['#9dab92', '#ab9a80'],
  },
  // Vila clara (pedra e cal) acima da garrigue; o chão da lavoura é a terra que aparece entre as fileiras.
  ground: ['#b3a876', '#6e7a50', '#9a8a68', '#efe6d2', '#9ab0a0', '#cdbd98'],
  side: '#b09a78',
  sideDark: '#6e5a44',
  water: '#4f8fa0',
  bank: '#cdc6ae',
  road: 'dirt',
  roadBed: '#dccaa2',
  roadDetail: '#a8946e',
  roadLook: { kind: 'terra', bed: '#efe6d0', alt: '#d9cba6', detail: '#a48f6c', litter: ['#fbf6e8', '#d8ccb0', '#c4b594'], stones: ['#f4ecd8', '#e2d6bc'], wander: 1 },
  sleeper: '#5f4939',
  vehicle: 'cart',
  // Na era do Burgo do mercado chega a linha métrica de Nice a Digne (1892 a 1911), a do Trem das Pinhas.
  railway: { era: 2, min: [4, 3], train: 'pinhas', bed: '#c3b594', rail: '#75716a', sleeper: '#6b5236', colors: ['#33543f', '#1f2422', '#6f8f86'], depot: ['#ecd9ae', '#7f9c9a', '#c47a4e'] },
  terminus: 'relais',
  platform: { deck: 'laje', wall: '#ecd9ae', wood: '#5f8583', roof: '#c47a4e', trim: '#f6edd6' },
  epoch: { well: { kit: 'fonte-praca', both: true }, station: { kit: 'bebedouro' }, ruin: { kit: 'aqueduto' }, watermill: { kit: 'moinho-calcario' }, lighthouse: { kit: 'torre-sinal', both: true } },
  vehicleColors: ['#6f7faf', '#b5643c'],
  // Mata do estudo da vegetação: a oliveira velha de tronco torcido e copa prateada, o pinheiro-de-alepo deitado pelo mistral, o
  // cipreste de quebra-vento e o plátano podado da praça e da estrada; o pinheiro-manso fica de resto.
  forest: [
    { geo: 'oldolive', weight: 0.34, colors: ['#8a9670', '#97a27a', '#7c8a62'] },
    { geo: 'aleppo', weight: 0.22, colors: ['#6f8a48', '#7a9450', '#62803f'] },
    { geo: 'cypress', weight: 0.2, colors: ['#2f4a32', '#38553a', '#2a4430'], near: 'campo' },
    { geo: 'plane', weight: 0.14, colors: ['#7f9a4a', '#8aa552', '#718c40'] },
    { geo: 'umbrella', weight: 0.1, colors: ['#4f6a3e', '#5a7444'] },
  ],
  // A vegetação de antes do estudo (docs/propostas/vegetacao/): `?vegetacao=base` a devolve.
  floraBefore: {
    forest: [
      { geo: 'olive', weight: 0.5, colors: ['#8a9670', '#97a27a', '#7c8a62'] },
      { geo: 'cypress', weight: 0.28, colors: ['#2f4a32', '#38553a', '#2a4430'] },
      { geo: 'umbrella', weight: 0.22, colors: ['#4f6a3e', '#5a7444'] },
    ],
    slopeTrees: ['cypress', 'olive'],
    crops: [{ style: 'lavender', weight: 1, colors: ['#7b6bb5', '#8574bd', '#6f60aa', '#8a7cc2', '#7766b0', '#9283c6'], soil: '#a89676' }],
  },
  trunk: '#5e4a36',
  treesPerSector: [6, 9],
  // Estudo da arquitetura (docs/propostas/arquitetura/PROVENCA.md): a cor da casa provençal está nas persianas de madeira e na
  // porta, não em cunhais pintados; a moldura das janelas é de pedra clara (`trimStyle: 'persiana'`). Tons de persiana pela época:
  // verde-acinzentado, cinza-azulado e castanho-avermelhado (o azul-lavanda é raro, mais do turismo do século XX).
  streetHouses: 'provencais',
  houses: [
    // Casa de aldeia (village perché): três andares estreitos de reboco ocre, uma janela por andar, a trave da polia no sótão, em
    // fileira parede com parede (`rows`).
    { weight: 0.22, body: 'tall', roof: 'canal', walls: ['#e8cfa6', '#dcb27e', '#e9c9a0', '#e0b07a'], roofs: ['#b5643c', '#c47448', '#a85a36', '#bd7a52'], trim: '#6f8a78', door: '#4a5a40', trimStyle: 'persiana', chimney: true },
    { weight: 0.16, body: 'tall', roof: 'canal', walls: ['#d8c3a0', '#e6d2b0', '#c98a5a', '#d9a86e'], roofs: ['#b06a44', '#c47448', '#a85a36'], trim: '#7e8e9a', door: '#4e4a44', trimStyle: 'persiana', chimney: true },
    // Mas: a casa de fazenda comprida de pedra, de costas para o mistral, com a parreira armada na frente da porta.
    { weight: 0.36, body: 'long', roof: 'canal', walls: ['#d8c7a6', '#cdb894', '#c9b08a', '#d6c4a0'], roofs: ['#b5643c', '#a85a36', '#c47448'], trim: '#8a5a44', door: '#5a3e30', trimStyle: 'persiana', chimney: true },
    // Casa térrea de aldeia, a que ganha o segundo andar no Burgo do mercado (`risingKind`).
    { weight: 0.12, body: 'cottage', roof: 'canal', walls: ['#e0c49a', '#e8d2ae', '#d4b48a'], roofs: ['#bd7a52', '#b5643c'], trim: '#8c9ab8', door: '#4a4a5a', trimStyle: 'persiana', chimney: true },
    // Bastide: a casa senhorial quadrada de dois andares e três vãos, quatro águas de telha-canal e génoise de três fiadas.
    { weight: 0.08, body: 'sobrado', roof: 'canal4', walls: ['#ece0c8', '#e6d4b4', '#efe2c6'], roofs: ['#b5643c', '#c47448'], trim: '#9aa6a4', door: '#5a6458', trimStyle: 'persiana', chimney: true },
    // Cabanon: a casinha de pedra da vinha e do olival, de persianas sem tinta.
    { weight: 0.06, body: 'cottage', roof: 'canal', walls: ['#d6c4a0', '#cbb68e', '#bfa27a'], roofs: ['#b06a44', '#a85a36'], trim: '#8a7660', trimStyle: 'persiana', minor: true },
  ],
  // As aldeias empoleiradas: as casas de cada rua encostam parede com parede, como em Gordes e Roussillon.
  rows: { scale: [0.82, 0.98] },
  // O Mas: pedra crua sem o reboco ocre e persianas de madeira sem tinta; a telha-canal já é a do lugar (não vira palha), e a
  // bastide ainda não existe: a casa dela é de duas águas.
  early: { tone: '#ece2cc', trim: '#7a6450', roof: 'canal', scale: 0.85 },
  // As casas de antes do estudo da arquitetura: `?arquitetura=base` as devolve, com os enfeites de rua de antes.
  archBefore: { houses: HOUSES_BEFORE, rows: undefined, details: DETAILS_BEFORE },
  // Marco: a igreja românica de pedra com o campanário de parede de dois sinos (Saint-Gabriel, Gordes), em escala e esculpida.
  jardim: 'provenca',
  landmark: 'romanica',
  // Em parte das vilas, o pombal de torre do campo, com a faixa de azulejo verde contra os ratos.
  landmarks: [{ kind: 'pigeonnier', weight: 0.35, colors: ['#dccfb2', '#b5643c', '#4f7d66'] }],
  landmarkScale: 1.5,
  landmarkChance: 0.12,
  landmarkColors: ['#dccfb2', '#b5643c', '#7a6a52'],
  window: '#ffd59b',
  // O moinho de torre de pedra (Fontvieille, as "Cartas do meu moinho").
  mill: 'tower',
  gate: { style: 'portail', colors: ['#e0d5bc', '#2c2a28'] },
  bridge: { style: 'stone', colors: ['#c8bc9e', '#dcd2bc'] },
  barn: { style: 'bergerie', colors: ['#d8c7a6', '#b5643c', '#8a7a62'] },
  // Campo em faixas: a lavanda de Grasse em fileiras que atravessam as peças, em tons quase iguais (a faixa de cor é sutil).
  tulipFields: true,
  // Lavoura mista (D4 do estudo da vegetação): a lavanda em faixas é a assinatura e a cultura mais comum, mas divide o campo com a
  // vinha em taça (cepa baixa, sem estaca nem arame) e o trigo, como a Provença de antes do lavandim em fileiras contínuas.
  crops: [
    { style: 'lavender', weight: 0.5, colors: ['#7b6bb5', '#8574bd', '#6f60aa', '#8a7cc2', '#7766b0', '#9283c6'], soil: '#a89676' },
    { style: 'gobelet', weight: 0.28, colors: ['#6f8a3e', '#7c9446', '#667f38'], soil: '#b39c78' },
    { style: 'wheat', weight: 0.22, colors: ['#d8b868', '#cfa956'], soil: '#bba47e' },
  ],
  grass: ['#b2aa70', '#c0b47c', '#a09a62'],
  bush: ['#6e7f55', '#7f8a5e'],
  flowers: ['#c8362a', '#e8c84a', '#8a6fc0'],
  // Garrigue: almofadas baixas de tomilho e alecrim, e a flor em haste (a papoula, o íris).
  undergrowth: { bush: 'cushion', flower: 'stalk' },
  // Arrumação (onda 4 do estudo da vegetação): ciprestes na beira da estrada, como na entrada dos mas e das vilas toscanas (pedido do
  // Roger em 04/12/2026; na Provença o cipreste em fileira é o quebra-vento do mistral, e os de Van Gogh são de Saint-Rémy). Em grupos
  // soltos de 2 a 5, aqui e ali, de alturas diferentes, e não ladeando a estrada inteira (o Roger pediu: "pontuais, de modo que não
  // fique repetitivo"). Os plátanos sorteiam à parte, também em trechos, e só ocupam o chão que os ciprestes deixaram livre. O plátano
  // grande fica na praça.
  hedgerows: [
    { geo: 'cypress', colors: ['#2f4a32', '#38553a', '#2a4430'], along: 'via', chance: 0.7, gap: 0.15, scale: 1.15, both: true, clumps: { trees: [2, 5], pause: [3, 8] } },
    { geo: 'plane', colors: ['#7f9a4a', '#8aa552', '#718c40'], along: 'via', chance: 0.6, gap: 0.24, both: true, clumps: { trees: [2, 5], pause: [2, 5] } },
  ],
  squareTree: { geo: 'plane', colors: ['#7f9a4a', '#8aa552'], scale: 2.0 },
  // O olival em grade, junto do mas e da lavoura (onda 4).
  orchard: { geo: 'oldolive', colors: ['#8a9670', '#97a27a', '#9aa486'], chance: 0.35, pitch: 0.19, scale: 0.6 },
  rock: '#d6ccb4',
  // Detalhes vivos: jarras de barro e varal nos quintais, a fonte de pedra na praça, medas na garrigue, cestos da colheita
  // da lavanda; o rebanho com o pastor, a lavadeira no rio e as bandeirolas da festa da aldeia.
  // Os enfeites de rua do estudo da arquitetura: o marco de légua caiado no lugar do marco genérico, o oratório na beira do
  // caminho e do campo, o calvário de missão na entrada da vila e, do Burgo do mercado em diante, a fonte de praça de fuste.
  details: {
    ...DETAILS_BEFORE,
    scatter: [
      ...(DETAILS_BEFORE.scatter ?? []).filter((s) => s.kit !== 'marco'),
      { kit: 'borne', where: 'rua', tier: 1, weight: 1, colors: ['#d6ccb4', '#c8bc9e'] },
      { kit: 'oratorio', where: 'rua', tier: 1, weight: 0.5, colors: ['#ddd2ba', '#d0c4a8'] },
      { kit: 'calvario', where: 'rua', tier: 2, weight: 0.35, colors: ['#e0d6c0', '#d2c6ac'] },
      { kit: 'fonte', where: 'praca', tier: 2, weight: 1.2, colors: ['#ddd2ba', '#d6ccb4'] },
      { kit: 'oratorio', where: 'prado', tier: 1, weight: 0.3, colors: ['#ddd2ba', '#d0c4a8'] },
    ],
  },
  // A transumância (tabuleiro vivo, leva 3): em junho os rebanhos da Crau sobem a pé para os Alpes.
  fete: { kind: 'transumancia', coats: ['#efe2c6', '#e5d4b2', '#f4ead4', '#dbc8a2'] },
  animals: { kind: 'sheep', colors: ['#ffffff', '#f8f2e4', '#fffaf0'] },
  // Aves do lugar no céu (estudo das aves, dezembro de 2026): ver `SkyBirdKit` e `MigrantKit` em types.ts.
  skyBirds: { kit: 'andorinhao', colors: ['#2c2723', '#1f1c19', '#d2cabd'] },
  birdsAdded: ['skyBirds'],
  fauna: [
    // Cabras na garrigue e os cavalos brancos da Camargue na beira d'água.
    { kind: 'goat', weight: 1, colors: ['#4a2818', '#241a14', '#5c3420'], time: 'dia', where: 'prado', chance: 0.2 },
    { kind: 'horse', weight: 1, colors: ['#ece8e0', '#dcd6cc', '#f2eee6'], time: 'dia', where: 'margem', chance: 0.2 },
  ],
  // A borie: a cabana de pedra seca dos pastores, solta na garrigue.
  groundKits: [{ kit: 'borie', chance: 0.32, colors: ['#9c8e74', '#8c7e66', '#a6987e'], count: [1, 2] }],
  // Bichos e marcos que sumiam no chão na vista de jogo (leva 4); `?bichos=base` repõe estas cores de antes.
  coresBefore: {
    animals: ['#ece4d2', '#d8ccb4', '#e4dccb'], fauna: { goat: ['#d8ccb4', '#6a5a4a', '#ece4d2'] }, ground: { borie: ['#d6ccb4', '#cbbfa2', '#ddd2ba'] },
  },
  ambience: [{ kind: 'cigarras', weight: 1 }, { kind: 'vento', weight: 0.35 }, { kind: 'sinos', weight: 0.3 }],
  boat: 'rowboat',
  boatColors: ['#6f7faf', '#e8dcc4'],
  lily: '#9ab07a',
  smoke: '#e8e4dc',
  dust: '#dcc294',
  weather: { kind: 'pollen', colors: ['#fff2ca', '#e8dcf2'], density: 0.3 },
  sparkle: '#fff6dc',
  // O ouro e o sangue da Provença, em palas.
  flag: { cut: 'palas', field: '#e3b23a', colors: ['#b3302a'], roof: 'grimpa' },
  ui: { accent: '#5e4f96', panel: '#f6f1e6', ink: '#2e2a38', soft: '#6a6478', frame: 'pedra', emblem: 'lavanda' },
  // Luz do Midi pintada por Cézanne: sombras violeta, realces de ocre claro.
  // Pacote de arte (A1, `?arte`): a receita dos temas secos (proposta 6): a chapada em volta mais escura, sem tabela de cor.
  art: { land: 0.75, lutK: 0 },
  grade: { shadow: '#6a6aa0', light: '#f6e2b2', saturation: 1.04 },
  atmos: { haze: 0.9, hazeColor: '#d8e2e8', wind: 1.2, filter: [1.0, 0.995, 1.02] },
  season: 1,
  // Os Alpilles: serras baixas de calcário claro, com pinheiros-de-alepo e ciprestes subindo a encosta.
  relief: { amp: 0.55, style: 'serra', peaksOutOfTown: true, form: 'cuesta', canopy: ['#7d8a52', '#5d7044'], levels: 1, villageStep: 0.11, rock: '#ddd3bd', slopeTrees: ['cypress', 'aleppo'], range: { height: 2.8, density: 0.5, spread: 1.5, treeline: 1.25, pasture: 0, snowline: 99, forest: '#56683f', stone: '#e6d7b3' } },
  // Flamingos da Camargue indo e vindo do delta do Ródano, rosa com as rêmiges pretas.
  migration: { kit: 'flamingo', colors: ['#f4b8bc', '#1c1a18', '#e0606e'], n: [7, 11] },
  // Luz de rua (estudo da luz, onda 2): a lanterna de ferro batido em pilar de calcário.
  streetLight: { kit: 'ferragem', color: '#d6c9ae' },
  synergy: { lumber: 'Oficina do tanoeiro', mill: 'Moinho de óleo', pasture: 'Aprisco de pedra', apiary: 'Colmeias da lavanda' },
  blessingNames: { cartographers: 'Felibres', builders: 'Mestres pedreiros', pilgrims: 'Romeiros de Saintes-Maries' },
  folk: { skin: '#dcb896', hat: 'straw', hatColor: '#d8c088', dress: 'provencal' },
  music: { scale: [0, 2, 4, 5, 7, 9, 10], timbre: 'reed' },
  wonder: { name: 'Palácio dos Papas', core: 'papas', colors: ['#dccfb2', '#8a7a62', '#b5643c'] },
  levels: ['Mas', 'Lugarejo', 'Aldeia', 'Aldeia do campanário', 'Burgo do mercado', 'Burgo das oliveiras', 'Cidade das fontes', 'Cidade dos plátanos', 'Cidade das feiras', 'Capital da Provença'],
  // Centro da vila: a praça dos plátanos, da fonte entre cabanons à prefeitura com a torre do relógio (kits/provenca.ts).
  center: 'praca',
  centerScale: 2,
  eggs: [
    {
      // Segredo causado: quem junta um campo grande de lavanda que encosta no olival ganha a abadia cisterciense no meio da
      // lavoura, com as fileiras roxas na frente, e o canto dos monges.
      id: 'abadia-da-lavanda',
      name: 'Abadia da lavanda',
      note: 'O campo de lavanda chegou ao vale do olival: os monges cistercienses erguem a abadia de pedra, e se ouve o canto das vésperas.',
      lore: 'Sénanque foi fundada em 1148 por monges de Cister num vale estreito do planalto de Vaucluse. A regra de São Bernardo pedia pedra nua, sem pintura nem escultura, e o telhado é de lajes de pedra. A lavanda em fileiras na frente da igreja é bem mais nova que ela: veio no século XX, quando a Provença inteira passou a plantar lavanda para as destilarias de Grasse.',
      hint: 'Faça um campo grande de lavanda chegar ao olival.',
      when: [{ kind: 'grupo', terrain: T.Field, min: 6 }, { kind: 'bordas', terrain: T.Forest, min: 1 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'abadia', scale: 2.6, size: 0.13, where: 'campo' }, { kind: 'som', sound: 'coro' }],
    },
    {
      // Segredo causado: um rio comprido que chega à aldeia ganha o lavadouro de pedra na margem, com a roupa estendida e os
      // patos na água. O rio só encosta nele mesmo, então quem o leva até a vila o faz de propósito.
      id: 'lavadouro',
      name: 'O lavadouro da aldeia',
      note: 'O rio chegou à aldeia: os moradores cobrem um tanque de pedra na margem, e a roupa já está no varal.',
      lore: 'Quase toda aldeia da Provença tem o seu lavoir, um tanque de pedra coberto, cheio por uma bica e com a borda inclinada onde se esfregava e batia a roupa. A maior parte foi construída no século XIX, depois das epidemias de cólera, quando a lei francesa de 1851 passou a pagar parte da obra dos lavadouros públicos. As lavadeiras iam de joelhos, num caixote forrado de palha, e o lavadouro era o lugar das notícias da aldeia.',
      hint: 'Leve um rio comprido até a aldeia.',
      when: [{ kind: 'grupo', terrain: T.Water, min: 4 }, { kind: 'bordas', terrain: T.Village, min: 1 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'lavoir', scale: 2.6, size: 0.1, where: 'margem' }, { kind: 'bichos', animal: 'duck', n: 2, colors: ['#f2eee4', '#7a6a52'] }, { kind: 'som', sound: 'sinos' }],
    },
    {
      id: 'noite-de-sao-joao',
      name: 'Noite de São João',
      note: 'Noite de São João: a aldeia desce com lanternas para acender a fogueira na praça.',
      lore: 'Na Provença a véspera de São João, 23 de junho, é a noite das fogueiras: acende-se uma em cada praça, pula-se por cima dela e se colhem as ervas da sorte, a lavanda, o alecrim e a artemísia, que só nessa noite teriam força.',
      when: [{ kind: 'data' }],
      holidays: [{ month: 6, day: 23, until: { month: 6, day: 24 } }],
      effect: [{ kind: 'evento', event: 'procissao' }, { kind: 'ceu', tint: '#ffb070', strength: 0.22, seconds: 0 }, { kind: 'som', sound: 'sinos' }],
    },
    {
      // Segredo causado (onda 4 do estudo de vegetação, kits/ancias.ts): a mata que cresce ganha no coração a oliveira milenar, de várias pernas retorcidas, oca e prateada, sobre o restanque.
      id: 'oliveira-milenar',
      name: 'A oliveira milenar',
      note: 'O olival cresceu: no coração dele uma oliveira milenar, de tronco oco e retorcido em várias pernas, prateia sobre o muro de pedra seca.',
      lore: 'A oliveira vive séculos e, quando o tronco apodrece por dentro, rebrota em várias pernas retorcidas. A de Roquebrune-Cap-Martin, na Costa Azul, é estimada em cerca de dois mil anos. Na Provença os olivais ficam em terraços de pedra seca, os restanques, e o óleo, o fruto e a madeira sustentaram as aldeias.',
      when: [{ kind: 'grupo', terrain: T.Forest, min: 9 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'oliveira-ancia', scale: 2.1, size: 0.07, where: 'floresta', color: '#9fb28c' }, { kind: 'ceu', tint: '#e4ecd2', strength: 0.3, seconds: 12 }, { kind: 'som', sound: 'brilho' }],
    },
  ],
};
