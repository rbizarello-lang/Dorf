import { T } from '../core/tiles';
import type { Theme } from './types';

// Terraços do Oriente: fusão dos antigos Jardim Sakura, Jade Song e Edo Tranquilo numa paisagem de
// rolo pintado do Leste Asiático, sem data exata. A China Song dá a escala (rio largo, arroz, bambu,
// junco, pagode); o Japão Edo dá o desenho da vila (machiya, torii, estrada de posta, pinheiro); a
// primavera do Sakura fica como estação travada. Saíram o trem-bala (anacrônico), a ferrovia, a barcaça,
// as jazidas, o trigo e a amoreira como lavoura. Os motivos estão em docs/TEMAS.md.

export const oriental: Theme = {
  id: 'oriental',
  name: 'Terraços do Oriente',
  era: 'Leste Asiático · paisagem de rolo, da China Song ao Japão Edo',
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
  vehicle: 'cart',
  vehicleColors: ['#7a5238', '#b23a2e'],
  forest: [
    // Japão de Edo (estudo da vegetação): o sugi, chama escura e altíssima das alamedas de santuário, no lugar da conífera
    // genérica; o bordo momiji em camadas baixas no lugar da copa redonda vermelha; o bambu fica como bosque de beira de vila.
    { geo: 'sugi', weight: 0.24, colors: ['#2a4f40', '#31594a', '#25473a'] },
    { geo: 'bamboo', weight: 0.22, colors: ['#6f9f4f', '#82b05c', '#5f9048'] },
    // Onda 2: fora do jardim, o pinheiro é o akamatsu, de tronco vermelho em S e copa em bandejas; o niwaki é o pinheiro podado.
    { geo: 'akamatsu', weight: 0.12, colors: ['#3a6049', '#2f5340', '#45694c'] },
    { geo: 'niwaki', weight: 0.04, colors: ['#2f5340', '#284836', '#3a6049'] },
    { geo: 'blossom', weight: 0.15, colors: ['#f7b7cf', '#f4a3c0', '#fbd0de', '#f3c9d2'] },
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
    relief: { amp: 1.1, style: 'serra', levels: 2, rock: '#7d8c99', mist: '#dfe8ea', tall: 1.3, slopeTrees: ['conifer', 'niwaki'], range: { height: 5.8, density: 0.5, spread: 0.55, treeline: 99, pasture: 0, snowline: 99, forest: '#46705a', stone: '#8b98a2', veil: '#dfe8ea' } },
  },
  trunk: '#4e3a30',
  treesPerSector: [4, 7],
  // Telhado de uma cor só: a telha cinza-azulada (ibushi) domina, e o cinabre fica na casa de pátio e na casa de chá.
  houses: [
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
  ],
  landmark: 'pagoda',
  landmarkChance: 0.13,
  landmarkColors: ['#9a4a34', '#3f4650', '#d9b45a'],
  window: '#ffdf9a',
  mill: 'stilt',
  // Torii (Edo) e paifang (Song) convivem: cada portal sorteia o seu estilo pela semente da peça.
  gates: [
    { style: 'torii', colors: ['#c8402e', '#2a2624'] },
    { style: 'paifang', colors: ['#a8362a', '#3f6b5a'] },
  ],
  bridge: { style: 'wood', colors: ['#8a6a4a', '#c8402e'] },
  barn: { style: 'kura', colors: ['#ece1cb', '#3a4850', '#77423a'] },
  crops: [
    { style: 'rice', weight: 0.5, colors: ['#8fc07a', '#a3ce86', '#7fb26e'], soil: '#7fb0ab' },
    // Arroz maduro num campo drenado: dourado sobre lama, em vez de lâmina d'água.
    { style: 'rice', weight: 0.1, colors: ['#d9b84a', '#e6c860', '#cfa93e'], soil: '#9a8a5e', dry: true },
    { style: 'tea', weight: 0.4, colors: ['#4f8f4a', '#5f9f55', '#437f44'], soil: '#8a7856' },
  ],
  // Arrozais em curvas de nível do Sudeste Asiático: a parcela inteira vira 2 ou 3 patamares largos, com mureta fina de terra
  // na frente de cada um e uma lâmina d'água rasa que reflete o céu (o chá sobe os mesmos degraus, sem água).
  terraces: { levels: 3, rise: 1.3, contour: true, flooded: true },
  // Onde dois arrozais se encontram em platôs diferentes, a taipa de cima abre uma comporta e a água desce ao de baixo.
  sluice: { colors: ['#5a4232', '#8a6a4a'] },
  grass: ['#93b080', '#a0c08e', '#86a874'],
  // Onda 3: a azaleia é a moita verde coberta de flor (antes, um terço das moitas era uma bola rosa inteira); samambaia no chão
  // da mata, lírio de haste alta no prado e o lótus rosa nos tanques.
  bush: ['#5f8f5a', '#4f6f52', '#57805a'],
  undergrowth: { bush: 'bloom', bushAccent: '#f4a3c0', grass: 'fern', flower: 'stalk', lily: 'lotus', lilyFlower: '#f3a8c4' },
  // Arrumação (onda 4 do estudo da vegetação): a alameda de cedros da estrada do santuário, o chorão na beira d'água e a cerejeira da praça.
  hedgerows: [
    { geo: 'sugi', colors: ['#2f5a44', '#356349', '#2a513e'], along: 'via', chance: 0.55, gap: 0.15, both: true },
    { geo: 'willow', colors: ['#8fb86a', '#a0c477'], along: 'agua', chance: 0.4, gap: 0.24 },
  ],
  squareTree: { geo: 'blossom', colors: ['#f7b7cf', '#f4a3c0'], scale: 1.3 },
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
    farmer: 0.5,
    scarecrow: { chance: 0.35, colors: ['#3f5f8a', '#8a6a4a', '#b8452f'] },
    herd: { chance: 0.25, size: [2, 3], shepherd: 0.5 },
    washer: 0.5,
    hens: { chance: 0.4, colors: ['#f4efe4', '#c8743a', '#3a3430'] },
    dog: { chance: 0.3, colors: ['#e8dcc0', '#c89a5a'] },
    fisher: 0.5,
    woodcutter: 0.35,
    campfire: 0.4,
    bunting: ['#b8322a', '#2f4f7a', '#e8c85a'],
    garden: 0.35,
    meadow: 0.45,
    fence: ['#8a6a48', '#6f5238'],
  },
  animals: { kind: 'buffalo', colors: ['#6d6f6f', '#5c5e5e', '#7d7f7c'] },
  // Fauna: garça-branca na margem de dia, sika no bosque ao fim da tarde, búfalos no arrozal.
  fauna: [
    { kind: 'heron', weight: 1, colors: ['#f4f6f2', '#e8eeea', '#b4bec8'], time: 'dia', where: 'margem', chance: 0.45 },
    { kind: 'deer', weight: 1, colors: ['#a8764a', '#9a6a44', '#b58656'], time: 'tarde', where: 'floresta', chance: 0.3 },
    { kind: 'buffalo', weight: 1, colors: ['#5c5e5e', '#6d6f6f'], time: 'dia', where: 'campo', chance: 0.3 },
  ],
  // Serras de névoa em tinta (rocha cinza-azulada, sem neve, pinheiros na encosta) no estilo de rolo pintado.
  relief: { amp: 1.1, style: 'serra', levels: 2, rock: '#7d8c99', mist: '#dfe8ea', tall: 1.3, slopeTrees: ['sugi', 'akamatsu'], range: { height: 5.8, density: 0.5, spread: 0.55, treeline: 99, pasture: 0, snowline: 99, forest: '#46705a', stone: '#8b98a2', veil: '#dfe8ea' } },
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
      note: 'Um bosque de oito peças floresce: uma cerejeira milenar brota no coração dele.',
      when: [{ kind: 'grupo', terrain: T.Forest, min: 8 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'cerejeira-milenar', scale: 1.7, size: 0.1, color: '#f4a3c0' }, { kind: 'ceu', tint: '#f8c3d6', strength: 0.4, seconds: 14 }, { kind: 'som', sound: 'brilho' }],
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
  weather: { kind: 'petals', colors: ['#f8c3d6', '#fbe0ea'], density: 0.7 },
  sparkle: '#fff0f6',
  ui: { accent: '#b23a2e', panel: '#f6f8f2', ink: '#1e2624', soft: '#66756d', frame: 'seda', emblem: 'sakura' },
  grade: { shadow: '#4f7f8a', light: '#f6dcc4', saturation: 0.92 },
  atmos: { haze: 1.1, hazeColor: '#e2ece6', wind: 0.6, filter: [1, 1, 1] },
  season: 0,
  roadLamps: true,
  synergy: { lumber: 'Oficina de bambu', mill: 'Armazém kura', pasture: 'Curral de búfalos', apiary: 'Colmeias' },
  blessingNames: { surveyors: 'Agrimensores imperiais', cartographers: 'Cartógrafos da corte', pilgrims: 'Monges itinerantes' },
  folk: { skin: '#e3b890', hat: 'straw', hatColor: '#b8975a' },
  // Escala iwato (Edo), de som mais escuro; o timbre é a corda dedilhada do koto e do guzheng.
  music: { scale: [0, 1, 5, 7, 8], timbre: 'pluck' },
  wonder: { name: 'Grande Pagode', core: 'pagoda', colors: ['#9a4a34', '#3f4650', '#d9b45a'], stories: 9 },
  eras: ['Mura', 'Vila de mercado', 'Cidade murada', 'Capital'],
  center: 'pagoda',
  rules: { matchBonus: { [T.Field]: 3 }, perfectBonus: 22, seasonLock: 0 },
  ruleNote: 'Arrozal em terraço: cada borda de arrozal encaixada vale 3 pontos a mais, e o encaixe perfeito vale 22. A paisagem fica na primavera, e as colmeias rendem +3.',
};
