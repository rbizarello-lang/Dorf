import type { Theme } from './types';

// O fundo do vale fica verde no verão. A neve pertence aos cumes, acima da faixa de abetos.
export const chamonix: Theme = {
  id: 'chamonix',
  name: 'Chamonix',
  era: 'Alpes franceses · início do século XX',
  period: 'contemporanea',
  tagline: 'Chalés e hospedarias de telhado cinza, prados de feno e o Arve aos pés do Mont Blanc.',
  terrainNames: ['Prado alpino', 'Mata de abetos', 'Campo de feno', 'Vila', 'Arve', 'Ferrovia do vale'],
  terrainColors: ['#8bad62', '#295840', '#d0b25f', '#87665a', '#568397', '#594d46'],
  bg: '#bfcdd3',
  voidFill: '#d9dfd4',
  voidLine: '#edf0e8',
  sun: '#fff1d6',
  sunIntensity: 2.45,
  sunDir: [-0.48, 0.76, -0.4],
  hemiSky: '#e5f0ff',
  hemiGround: '#7b825c',
  hemiIntensity: 1.55,
  // Vila um pouco mais clara que a lavoura e 10 acima do prado (item 2.1; era '#b2ad94', L* 71).
  ground: ['#84a35d', '#516c45', '#a2a155', '#bab59c', '#9ca9a4', '#90917f'],
  groundBefore: ['#84a35d', '#516c45', '#a2a155', '#b2ad94', '#9ca9a4', '#90917f'],
  side: '#717573',
  sideDark: '#454b4e',
  water: '#709eaa',
  bank: '#c2c5b6',
  road: 'rail',
  roadBed: '#8b8d83',
  roadDetail: '#555d62',
  sleeper: '#5f4939',
  vehicle: 'steam',
  vehicleColors: ['#9e3d32', '#34373c'],
  forest: [
    // Andares dos Alpes (estudo da vegetação): o lariço claro e ralo, a única conífera que perde as agulhas; o abeto-vermelho
    // escuro; o pinheiro-cembro no limite das árvores; e o bordo de copa cheia junto dos chalés, no lugar da bétula.
    { geo: 'larch', weight: 0.38, colors: ['#7fa052', '#8cab5a', '#739848'] },
    { geo: 'spire', weight: 0.3, colors: ['#254e37', '#315c40', '#3c6342'] },
    { geo: 'arolla', weight: 0.16, colors: ['#2c5044', '#345c4c', '#28483e'] },
    { geo: 'round', weight: 0.16, colors: ['#5f8f4a', '#6f9c52', '#55843f'] },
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
    relief: { amp: 0.83, style: 'serra', levels: 2, crest: 0.4, tall: 1.3, snow: true, rock: '#727c83', slopeTrees: ['spire', 'conifer'], range: { height: 6.4, density: 0.72, treeline: 1.0, pasture: 1.55, snowline: 2.15, forest: '#3d5a40', stone: '#8d949a' } },
  },
  trunk: '#584936',
  treesPerSector: [6, 9],
  houses: [
    { weight: 0.51, body: 'cottage', roof: 'gable', walls: ['#65452f', '#78533b', '#87634a', '#5d4032'], roofs: ['#3c4855', '#4d5964', '#485560'], trim: '#53392b', door: '#455e41', chimney: true, scale: 1.08 },
    { weight: 0.32, body: 'sobrado', roof: 'hip', walls: ['#ded6bf', '#e5dcc8', '#d6c8b1', '#ddd0bf'], roofs: ['#424b55', '#56616a', '#505660'], trim: '#6c685a', door: '#694638', chimney: true, scale: 1.13 },
    { weight: 0.17, body: 'annex', roof: 'gable', walls: ['#785d48', '#927b60', '#a09078'], roofs: ['#455360', '#50565d', '#614a40'], trim: '#543d2e', minor: true },
  ],
  landmark: 'church',
  landmarkChance: 0.12,
  landmarkColors: ['#e0dac8', '#535d68', '#ad946e'],
  window: '#ffd59b',
  mill: 'granary',
  bridge: { style: 'stone', colors: ['#9b9e98', '#c0bfb3'] },
  // As hastes baixas e os tons do capim maduro representam as parcelas de feno.
  crops: [
    { style: 'barley', weight: 1, colors: ['#c8b267', '#d7bf7a', '#b3ad63', '#cfc383'], soil: '#9da15c' },
  ],
  barn: { style: 'schuur', colors: ['#79573e', '#474f58', '#9a876d'] },
  grass: ['#769453', '#97af63', '#afbb71'],
  // Arbustos: o verde do amieiro e o escuro do pinheiro-mugo. Onda 3: a alpenrose (rododendro-ferrugíneo) é a moita baixa coberta
  // de flor, não mais uma bola rosa inteira; e o prado de feno floresce em tapete.
  bush: ['#507044', '#6c8a4f', '#2f4a3a'],
  undergrowth: { bush: 'bloom', bushAccent: '#d8527a', flower: 'carpet' },
  // Arrumação (onda 4 do estudo da vegetação): a tília da praça da aldeia.
  squareTree: { geo: 'round', colors: ['#5f8f4a', '#6c9a52'], scale: 1.9 },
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
    farmer: 0.4,
    scarecrow: { chance: 0.3, colors: ['#a83a2f', '#3f5f8a', '#8a6a4a'] },
    herd: { chance: 0.4, size: [3, 5], shepherd: 0.6 },
    washer: 0.45,
    hens: { chance: 0.4, colors: ['#f4efe4', '#c8743a', '#3a3430'] },
    dog: { chance: 0.4, colors: ['#e8dcc8', '#a8643a'] },
    fisher: 0.45,
    woodcutter: 0.45,
    campfire: 0.5,
    bunting: ['#a83a2f', '#f0ead8', '#2f5f4a'],
    garden: 0.35,
    meadow: 0.5,
    fence: ['#7a5a3e', '#8a6a4a'],
  },
  animals: { kind: 'cow', colors: ['#643e2e', '#825c45', '#e1d8c7'] },
  fauna: [
    { kind: 'deer', weight: 1, colors: ['#8a6247', '#aa7c58'], time: 'tarde', where: 'floresta', chance: 0.14 },
    { kind: 'fox', weight: 1, colors: ['#a45b33', '#bb7341'], time: 'tarde', where: 'prado', chance: 0.12 },
    { kind: 'duck', weight: 1, colors: ['#f1ece0', '#8a7a62', '#6a7458'], time: 'dia', where: 'agua', chance: 0.35 },
  ],
  ambience: [{ kind: 'agua', weight: 0.75 }, { kind: 'aves', weight: 0.6 }, { kind: 'sinos', weight: 0.28 }],
  boat: 'rowboat',
  boatColors: ['#76563e', '#b19571'],
  lily: '#dce6d6',
  smoke: '#d6dad7',
  weather: { kind: 'pollen', colors: ['#fff2ca', '#ebefd2'], density: 0.32 },
  sparkle: '#f4f5de',
  ui: { accent: '#315d55', panel: '#f2efe2', ink: '#293531', soft: '#596761', frame: 'pedra', emblem: 'lirio' },
  grade: { shadow: '#6a82a0', light: '#f0dfb9', saturation: 0.95 },
  atmos: { haze: 1.1, hazeColor: '#c8d8df', wind: 0.68, filter: [0.99, 1, 1.05] },
  season: 1,
  // Na encosta só sobem o cembro e o lariço (o andar subalpino); o abeto fica na mata de baixo.
  relief: { amp: 0.83, style: 'serra', tall: 1.3, snow: true, rock: '#727c83', levels: 2, crest: 0.4, slopeTrees: ['arolla', 'larch'], range: { height: 6.4, density: 0.72, treeline: 1.0, pasture: 1.55, snowline: 2.15, forest: '#3d5a40', stone: '#8d949a' } },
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
  ],
  synergy: { lumber: 'Serraria do vale', mill: 'Celeiro de feno', pasture: 'Pasto de verão', apiary: 'Colmeias do prado' },
  blessingNames: { cartographers: 'Guias do maciço', builders: 'Mestres carpinteiros', pilgrims: 'Hospedeiros do vale' },
  folk: { skin: '#daba9d', hat: 'cap', hatColor: '#4f5558' },
  music: { scale: [0, 2, 4, 5, 7, 9, 11], timbre: 'bell' },
  wonder: { name: 'Ponte do Montenvers', core: 'trestle', colors: ['#827163', '#424c54', '#9e3d32'] },
  eras: ['Povoado', 'Vila do vale', 'Estação alpina', 'Chamonix'],
  center: 'spire',
  eraHouses: false,
};
