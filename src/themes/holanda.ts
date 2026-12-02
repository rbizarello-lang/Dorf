import { T } from '../core/tiles';
import type { Theme } from './types';

// Holanda Dourada: o tema padrão e o modelo histórico dos demais (pôlderes, canais, moinhos e tulipas, século XVII).
// T1 (rodada 3): terra ganha da água, plana e medida a régua. A Estrada é um dique (aterro gramado com caminho de tijolo),
// o Bosque é alameda de álamos em fileira reta, as casas ganham empenas de sino e de pescoço, o canal é turvo e o barco é
// o tjalk. Luz de Vermeer: sombras frias e realces âmbar. Chuva fina pelo clima tocável (sem pólen no ar).

export const holanda: Theme = {
  id: 'holanda',
  name: 'Holanda Dourada',
  era: 'Países Baixos · século XVII',
  period: 'moderna',
  tagline: 'Pôlderes, canais, moinhos de vento e faixas de tulipas.',
  terrainNames: ['Pôlder', 'Alameda', 'Tulipas', 'Aldeia', 'Canal', 'Dique'],
  terrainColors: ['#7da64e', '#4f7a3a', '#e63946', '#9a4a32', '#5f8f93', '#a8744e'],
  bg: '#d3cdc3',
  voidFill: '#dbd5cb',
  voidLine: '#ebe6de',
  surround: 'mar',
  sun: '#fff3dc',
  sunIntensity: 2.2,
  sunDir: [-0.6, 0.9, 0.4],
  hemiSky: '#eef3f8',
  hemiGround: '#7e8a6a',
  hemiIntensity: 1.4,
  // Chão da aldeia claro (L* 75, 12 acima do pôlder): a vila é o foco de valor, como nos outros temas (rodada 3 do visual, item 7).
  ground: ['#7da64e', '#5b8a44', '#7a6a48', '#c6b8a0', '#7da64e', '#7da64e'],
  groundBefore: ['#7da64e', '#5b8a44', '#7a6a48', '#a89a86', '#7da64e', '#7da64e'],
  side: '#6e5a48',
  sideDark: '#3c3028',
  water: '#5f8f93',
  bank: '#a2b772',
  road: 'dike',
  roadBed: '#b0644a',
  roadDetail: '#7a4636',
  sleeper: '#5a4a3e',
  vehicle: 'cart',
  vehicleColors: ['#6a4a34', '#c9a24a'],
  forest: [
    // Alameda: cada fileira da peça é de uma espécie só (`forestRows`), então o peso é o da fileira. O álamo domina
    // (a linha de horizonte holandesa); salgueiro, carvalho e bétula quebram a monotonia e o amarelo-outono é raro.
    { geo: 'poplar', weight: 0.42, colors: ['#3a7a4e', '#2f6e48', '#437f50'] },
    { geo: 'poplar', weight: 0.14, colors: ['#5f8f52', '#6c9d5a'] },
    { geo: 'willow', weight: 0.12, colors: ['#5f8a4a', '#6d9852'] },
    { geo: 'oak', weight: 0.14, colors: ['#2f7a52', '#3a8454', '#2b6e4e'] },
    { geo: 'puff', weight: 0.1, colors: ['#245a4a', '#2d6a50'] },
    { geo: 'birch', weight: 0.06, colors: ['#5f8f52', '#6c9d5a'] },
    { geo: 'puff', weight: 0.02, colors: ['#c9803a', '#b8553a'] },
  ],
  forestRows: true,
  trunk: '#5a4232',
  treesPerSector: [4, 7],
  houses: [
    // Casas de empena: tijolo vermelho e alaranjado, creme e arenito; o preto-alcatroado fica nos celeiros (anexos).
    // A empena escalonada é a principal; a de pescoço e a de sino são as das ruas ricas do canal.
    // Telhados num matiz só (unidade 0,75 ou mais, `tests/legibility.ts`): telha de barro laranja e vermelha, e a telha esfumada
    // holandesa em antracite morno no lugar da ardósia azulada, que puxava o conjunto para dois matizes opostos.
    { weight: 0.3, body: 'tall', roof: 'stepgable', walls: ['#d8a888', '#e8dcc4', '#c66a44', '#a85a3c', '#9a4a32', '#f1e6d2', '#e2c9a8'], roofs: ['#d9693c', '#b8442f', '#6e6862', '#5e5a58', '#c98a4a', '#8a8580', '#7a3a2a'], trim: '#f1e6d2', chimney: true },
    { weight: 0.2, body: 'tall', roof: 'neck', walls: ['#e8dcc4', '#d8a888', '#c66a44', '#e2c9a8', '#a85a3c', '#f1e6d2'], roofs: ['#6e6862', '#5e5a58', '#8a8580', '#d9693c', '#b8442f', '#4c4846'], trim: '#f1e6d2', chimney: true },
    { weight: 0.14, body: 'tall', roof: 'bell', walls: ['#c66a44', '#b8643e', '#d8a888', '#a85a3c', '#e2c9a8', '#9a4a32'], roofs: ['#5e5a58', '#6e6862', '#7a3a2a', '#d9693c', '#8a8580'], trim: '#e4d8bc', chimney: true },
    { weight: 0.28, body: 'cottage', roof: 'gable', walls: ['#f1e6d2', '#e8dcc4', '#d99a74', '#c66a44', '#b0563a', '#fbf3e6'], roofs: ['#d9693c', '#b8442f', '#6e6862', '#5e5a58', '#c98a4a', '#8a8580'], trim: '#f1e6d2', chimney: true },
    { weight: 0.1, body: 'tall', roof: 'steep', walls: ['#d8a888', '#e8dcc4', '#c66a44', '#a85a3c', '#9a4a32', '#f1e6d2', '#e2c9a8'], roofs: ['#d9693c', '#b8442f', '#6e6862', '#5e5a58', '#c98a4a', '#8a8580', '#7a3a2a'], trim: '#f1e6d2', chimney: true, minor: true },
    { weight: 0.08, body: 'annex', roof: 'gable', walls: ['#2f2a28', '#3e3530', '#4a3a30', '#e8dcc4', '#c66a44'], roofs: ['#d9693c', '#b8442f', '#8a3a2a', '#4c4846'], trim: '#f1e6d2', chimney: true, minor: true },
  ],
  landmark: 'windmill',
  landmarkChance: 0.2,
  landmarkColors: ['#e6dac0', '#4a3a30', '#5a4030'],
  window: '#ffd98a',
  mill: 'windmill',
  gate: { style: 'brick', colors: ['#a04c34', '#e4d8bc'] },
  bridge: { style: 'draw', colors: ['#2f2a26', '#f1e6d2'] },
  barn: { style: 'schuur', colors: ['#302a26', '#b3583d', '#e2c89d'] },
  details: {
    // Detalhes parados por lugar; `tier` é a camada da peça em que entram (o cenário cresce com o mapa). Jardins de tulipas em
    // vaso e canteiro nos quintais, mercado de queijo e flores na praça, e a vida do canal na margem (redes, barris, tinas).
    scatter: [
      // Quintal: o jardim holandês.
      { kit: 'canteiro', where: 'quintal', weight: 1, colors: ['#4f8a3a', '#5f9a44'] },
      { kit: 'vasos', where: 'quintal', weight: 0.9, colors: ['#d92b3a', '#f2c230', '#ee7fae', '#f2742a'] },
      { kit: 'varal', where: 'quintal', weight: 0.6, colors: ['#f1e6d2', '#3f6f9a', '#c66a44'] },
      { kit: 'lenha', where: 'quintal', weight: 0.5, colors: ['#6a4a34', '#5a4030'] },
      { kit: 'cerca', where: 'quintal', tier: 1, weight: 0.7, colors: ['#f1e6d2'] },
      { kit: 'barris', where: 'quintal', tier: 1, weight: 0.6, colors: ['#e2c89d', '#d8c8a0'] },
      { kit: 'tina', where: 'quintal', tier: 1, weight: 0.5, colors: ['#f1e6d2', '#3f6f9a'] },
      { kit: 'cestos', where: 'quintal', tier: 2, weight: 0.5, colors: ['#f2c230', '#d92b3a', '#ee7fae'] },
      // Pracinha: o mercado.
      { kit: 'cestos', where: 'praca', tier: 1, weight: 1, colors: ['#f2c230', '#e8b83a'] },
      { kit: 'barris', where: 'praca', tier: 1, weight: 0.8, colors: ['#e2c89d', '#d8c8a0'] },
      { kit: 'vasos', where: 'praca', tier: 2, weight: 0.9, colors: ['#d92b3a', '#f2c230', '#ee7fae'] },
      { kit: 'sacos', where: 'praca', tier: 2, weight: 0.5, colors: ['#d8ccb0', '#c8bc9c'] },
      // Beira do dique.
      { kit: 'marco', where: 'rua', tier: 1, weight: 1, colors: ['#b8b0a0', '#a8a090'] },
      { kit: 'barris', where: 'rua', tier: 2, weight: 0.5, colors: ['#e2c89d', '#d8c8a0'] },
      { kit: 'cestos', where: 'rua', tier: 2, weight: 0.4, colors: ['#f2c230', '#f2742a'] },
      // Lavoura: a colheita dos bulbos.
      { kit: 'cestos', where: 'lavoura', tier: 1, weight: 1, colors: ['#d92b3a', '#f2c230', '#ee7fae', '#8d55d6'] },
      { kit: 'sacos', where: 'lavoura', tier: 1, weight: 0.7, colors: ['#d8ccb0', '#c8bc9c'] },
      // Pôlder.
      { kit: 'feno', where: 'prado', tier: 1, weight: 1, colors: ['#d0b868', '#c0a858'] },
      { kit: 'bebedouro', where: 'prado', tier: 1, weight: 0.7, colors: ['#b8b0a0', '#a8a090'] },
      { kit: 'cerca', where: 'prado', tier: 2, weight: 0.5, colors: ['#f1e6d2'] },
      // Orla da alameda.
      { kit: 'lenha', where: 'mata', tier: 1, weight: 1, colors: ['#6a4a34', '#5a4030'] },
      // Margem do canal.
      { kit: 'rede', where: 'margem', tier: 1, weight: 0.8, colors: ['#8a7a5a', '#6a8a7a'] },
      { kit: 'barris', where: 'margem', tier: 1, weight: 0.7, colors: ['#e2c89d', '#d8c8a0'] },
      { kit: 'tina', where: 'margem', tier: 1, weight: 0.5, colors: ['#f1e6d2', '#3f6f9a'] },
      { kit: 'cestos', where: 'margem', tier: 2, weight: 0.5, colors: ['#9ab0b8', '#f2c230'] },
    ],
    // Toldos do mercado: laranja, branco e azul (as cores da bandeira do príncipe).
    stalls: ['#e8742a', '#f1e6d2', '#3f6f9a'],
    farmer: 0.5,
    scarecrow: { chance: 0.25, colors: ['#3f6f9a', '#c66a44', '#e2c89d'] },
    herd: { chance: 0.35, size: [3, 5], shepherd: 0.4 },
    washer: 0.5,
    hens: { chance: 0.45, colors: ['#f4efe4', '#c8743a', '#3a3430', '#d8b070'] },
    dog: { chance: 0.35, colors: ['#f0e8d8', '#6a4a34', '#2f2a28'] },
    fisher: 0.6,
    woodcutter: 0.2,
    campfire: 0.3,
    bunting: ['#e8742a', '#f1e6d2', '#3f6f9a'],
    garden: 0.55,
    meadow: 0.45,
    fence: ['#e8dcc4', '#d8ccb0'],
  },
  tulipFields: true,
  crops: [
    { style: 'tulip', weight: 1, colors: ['#d92b3a', '#f2c230', '#ee7fae', '#f3ecdc', '#8d55d6', '#f2742a'], soil: '#6b5a3e' },
  ],
  grass: ['#6f9a42', '#7da64e', '#86ae55'],
  bush: ['#5b8a44', '#6a9448'],
  flowers: ['#ffffff', '#f4c430', '#e63946'],
  rock: '#8a847a',
  berry: '#c0283a',
  animals: { kind: 'cow', colors: ['#f2efe8', '#2f2a28', '#f2efe8'] },
  fauna: [
    // Ovelhas nos diques e nos pastos, cavalos de tração nas parcelas e patos nos canais.
    { kind: 'sheep', weight: 1, colors: ['#f2efe8', '#e8e2d4', '#f7f4ee'], time: 'dia', where: 'prado', chance: 0.3 },
    { kind: 'horse', weight: 1, colors: ['#6a4a34', '#2f2a28', '#8a5a38'], time: 'dia', where: 'campo', chance: 0.2 },
    { kind: 'duck', weight: 1, colors: ['#8a7a5a', '#6a5a40', '#f2efe8'], time: 'dia', where: 'agua', chance: 0.4 },
  ],
  boat: 'tjalk',
  boatColors: ['#2f3a34', '#a8562e'],
  lily: '#5f8a42',
  smoke: '#f4f4f4',
  weather: { kind: 'none', colors: ['#ffffff', '#f3efe0'], density: 0 },
  sparkle: '#fff6d0',
  ui: { accent: '#c2410c', panel: '#fbfaf6', ink: '#27231f', soft: '#6f6558', frame: 'papel', emblem: 'tulipa' },
  // Luz de Vermeer: sombras frias e azuladas, realces âmbar.
  grade: { shadow: '#5a6a7a', light: '#ffd889', saturation: 1.0 },
  atmos: { haze: 1.35, hazeColor: '#cfe0e8', wind: 1.3, filter: [0.99, 1, 1.03] },
  // Relevo de dique: o prado ganha aterros baixos e compridos (sem serras, o país é plano).
  relief: { amp: 0.9, style: 'dique', levels: 0 },
  ambience: [
    { kind: 'vento', weight: 0.7 },
    { kind: 'sinos', weight: 0.45 },
    { kind: 'aves', weight: 0.35 },
    { kind: 'agua', weight: 0.4 },
  ],
  synergy: { lumber: 'Moinho serrador', mill: 'Moinho de drenagem', pasture: 'Pasto de vacas', apiary: 'Colmeias' },
  blessingNames: { cartographers: 'Cartógrafos de Blaeu', builders: 'Mestres de obra', pilgrims: 'Mercadores da Companhia' },
  folk: { skin: '#e8bfa0', hat: 'cap', hatColor: '#f2efe6' },
  music: { scale: [0, 2, 4, 5, 7, 9, 11], timbre: 'bell' },
  wonder: { name: 'Paço Municipal', core: 'civic', colors: ['#e9dcc4', '#4a4f5a', '#b8923f'] },
  eras: ['Aldeia de pôlder', 'Vila mercante', 'Cidade das guildas', 'Século de Ouro'],
  // Regras v15: o bônus por moinho (+5 por interação) baixava o placar do tema, porque a interação estraga o cerco (docs/propostas/regras/PLANO.md, D2).
  rules: { matchBonus: { [T.Field]: 3 } },
  // Easter eggs (src/core/eggs.ts): três saem da partida (kit na peça), dois do relógio (hora e data).
  eggs: [
    {
      id: 'mil-pecas',
      name: 'Mil peças',
      note: 'Mil peças: um bando dourado levanta voo sobre o Século de Ouro.',
      when: [{ kind: 'pecas', n: 1000 }],
      effect: [{ kind: 'evento', event: 'bando-dourado' }, { kind: 'som', sound: 'sinos' }],
    },
    {
      id: 'tulipomania',
      name: 'Tulipomania',
      // Segredo causado: quem junta sete peças de lavoura num campo só de tulipas ganha a tulipa de ouro no meio dele (fica no mapa) e
      // os moinhos em volta param um tempo na posição de alegria, o jeito holandês de anunciar uma festa à vizinhança.
      note: 'Tulipomania: o campo de tulipas cresceu tanto que ergueram uma tulipa de ouro no meio dele, e os moinhos param na posição de alegria.',
      lore: "Entre 1634 e 1637 os bulbos de tulipa viraram mercadoria de especulação nas Províncias Unidas: um só bulbo da Semper Augustus, branca de chamas vermelhas, chegou a ser oferecido pelo preço de uma casa de canal em Amsterdã, até o mercado desabar em fevereiro de 1637. As chamas vinham de um vírus, o que só se soube no século XX. Os moinhos holandeses ainda falam pelas pás: paradas um pouco antes do alto, na 'vreugdestand', anunciam uma festa; um pouco depois, o luto.",
      when: [{ kind: 'grupo', terrain: T.Field, min: 7 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'tulipa-dourada', scale: 1.5 }, { kind: 'evento', event: 'moinhos-festa' }, { kind: 'som', sound: 'sinos' }],
    },
    {
      id: 'menino-dique',
      name: 'O menino do dedo',
      note: 'Haarlem: um menino segura o dique com o dedo.',
      when: [{ kind: 'bordas', terrain: T.Rail, min: 2 }, { kind: 'bordas', terrain: T.Water, min: 1 }, { kind: 'sorte', chance: 0.35 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'menino-dique', scale: 1.5 }],
    },
    {
      id: 'queijo-gigante',
      name: 'Queijo gigante',
      note: 'Um pôlder perfeito, e no meio dele, um queijo do tamanho de uma casa.',
      when: [{ kind: 'bordas', terrain: T.Grass, min: 6 }, { kind: 'sorte', chance: 0.4 }],
      once: true,
      effect: [{ kind: 'kit', kit: 'queijo', scale: 1.6 }],
    },
    {
      id: 'ronda-noturna',
      name: 'A Ronda Noturna',
      note: 'A Ronda Noturna: a guarda da cidade passa de lanterna na mão.',
      when: [{ kind: 'hora', from: 22, to: 2 }, { kind: 'pecas', n: 30, min: true }],
      effect: [{ kind: 'evento', event: 'procissao' }],
    },
    {
      id: 'dia-do-rei',
      name: 'Dia do Rei',
      note: 'Koningsdag: a Holanda inteira se veste de laranja.',
      when: [{ kind: 'data' }],
      holidays: [{ month: 4, day: 27 }],
      effect: [{ kind: 'ceu', tint: '#ff8a2a', strength: 0.3, seconds: 0 }, { kind: 'som', sound: 'sinos' }],
    },
  ],
  ruleNote: 'Campos de tulipas: cada borda de tulipas encaixada vale 3 pontos a mais.',
};
