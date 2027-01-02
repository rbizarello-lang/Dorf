import type { Via, ViaKind } from './laying';
import { flagField } from './kits/bandeiras';
import { CHIM } from './chimneys';
import { dairyHerd, epochPieces, figures, gardenStudy, lakeStudy } from './boardClarity';
import { EPOCH_ALT, EPOCH_KEY, epochFlame, NO_WHEEL } from './kits/epoca';
import { JARDIM_KEY, VERDE_KEY, jardimEscala, jardimRaio, JARDINS, jardinsLigados } from './kits/jardins';
import { RAIL_GAUGE } from './kits/veiculos';
import { spaceHerd, penHerd } from './kits/dairyCow';
import * as THREE from 'three/webgpu';
import { corner as corner0, edgeMid as edgeMid0, INR } from '../core/hex';
import { gardenTile } from '../core/gardens';
import { hillFlat, hillHeight, hillRiser, STEP_SEAM, stepStrength, type HillProfile, type StepSeams } from '../core/hills';
import { onPaddyBank, PADDY_SHAPE, VILLAGE } from './villageTerraces';
import { TIER_MAX } from '../core/settled';
import { HillSurface } from './hillSurface';
import * as rice from './kits/arrozal';
import { houseGrowth } from './livingBuild';
import { churchyard, clipped, clipRing, cornersOf, offMark, onTriangle, stallLot, type Churchyard, type Stall } from './churchyard';
import { courtApproach, roofLot, separateLots, villageAccess, villagePath, villageTurn, type VillageEntrance, type VillageLane } from './villageAccess';
import { BAY_RADIUS, bayBlend } from './bay';
import type { DayPhase, EggAnimal, EggBed, EggKit, EggWhere } from '../core/eggs';
import { mulberry32, pick, randInt, randRange, type Rng, weighted } from '../core/rng';
import { MOUND_RINGS, MOUND_SEGS, moundOf, moundPoint, skirtLow, type ReliefSpot } from './mound';
import { FALL_D, HILL, hillProfile, PEAK, PEAK_CONES, PEAK_REACH, peakOutline, peakPerches, peakRim, peakTop, reliefBase } from './relief';
import { serraReach } from './serra';
import { MAGRA, onMagra } from './magra';
import { bankDrop, dryRelief, isFlat, makeTerrain, skirtDrop, skirtEnd, skirtWidth, type TerrainSpec } from './terrain';
import type { SynKind } from '../core/synergy';
import type { SiteKind } from '../core/sites';
import type { SpecialKind } from '../core/specials';
import { isStrict, T, type TileDef } from '../core/tiles';
import { housesAtEra } from '../themes/progress';
import { gatesOf, type CropKind, type CropStyle, type DetailSpec, type DetailWhere, type EpochPiece, type FarmsteadKind, type Landmark, type Theme } from '../themes/types';
import { BODY, CROP_LAYOUT, MURETA_LEN, STREET_LIGHT, type HouseMeta, type Lib } from './lib';
import { alpineVillage, alpineWall, nearStreets, type AlpinePlan } from './alpineVillage';
import { coreBase, HOUSE_HEIGHT_MAX, HOUSE_LOT_MAX, MARK_SPAN, rhythm, SAIL_HUB, type CoreMark } from './villageMark';
import { CLIFF_DEPTH_MAX, ICE_SPLAT, PADDY_STAGE } from './groundMesh';
import { bandCrop, NO_BAND, pieceBand, TULIP_AXIS_X, TULIP_AXIS_Z, TULIP_CLUSTER_PITCH, TULIP_PITCH, TULIP_ROW_PITCH, TULIP_ROWS, tulipBandColor } from './tulipFields';
import { plazaItems, type PlazaSpec } from './plaza';
import { TRACK, trackDist, towTrack, type TowTrack } from './towTrack';
import { SPECIAL_TERMINUS, TERMINUS_RESERVE, TERMINUS_SCALE, TERMINUS_SIDE } from './kits/terminus';
import { fruitBush } from './kits/flora';

// `corner` e `edgeMid` fazem seno e cosseno a cada chamada e entram nos laços de cada vértice (distância à borda, arrimos): guarda por índice.
/** Comporta no relevo suave: o espelho do arrozal de baixo cresce este tanto e mede a altura da água a esta distância do centro. */
const SLUICE_LOW_GROW = 1.3, SLUICE_LOW_AT = INR - 0.17;
/** Lâmina do arrozal de baixo no relevo suave acima do chão nesse ponto: a encosta é suave (~0,02 por 0,1), e com isso o espelho
 * sobe uns 7 cm de mapa na direção da borda antes de o chão o cobrir. */
const SLUICE_LOW_DEPTH = 0.014;
/** Rego da comporta no relevo suave: meia largura, quanto a lâmina corre acima do chão e o passo ao longo da encosta. */
const REGO_HW = 0.02, REGO_UP = 0.004, REGO_STEP = 0.01;
/** Tufos de capim nas taipas e nos barrancos de cada setor em patamares. */
const STEP_TUFTS = 16;
/** Arrozal em patamares: até onde, de cada lado da divisa, desce o fio de água que verte de um degrau ao outro, e a meia largura dele. */
const STEP_SPILL = 0.36, STEP_SPILL_HW = 0.013;

const cornerMemo: ([number, number] | undefined)[] = [];
/** Campo de tulipas: a que fração do caminho do centro ao meio da borda fica o ponto que serve de parcela aos detalhes vivos. */
const TULIP_SPOT = 0.6;
const edgeMidMemo: ([number, number] | undefined)[] = [];
const corner = (i: number): [number, number] => (cornerMemo[i + 8] ??= corner0(i));
const edgeMid = (i: number): [number, number] => (edgeMidMemo[i + 8] ??= edgeMid0(i));

// Gera a peça na orientação de origem (rotação 0), em coordenadas locais.
// O mesmo resultado serve para o fantasma, a animação de queda e o "cozimento"
// no bloco estático: só muda a matriz. Tudo é determinístico pela semente.

/** Culturas mais altas que uma pessoa (arbusto, cana, parreira): o espantalho dos detalhes vivos some no meio delas e vai para a beira da parcela. */
const TALL_CROPS: ReadonlySet<CropStyle> = new Set<CropStyle>(['corn', 'sugarcane', 'papyrus', 'tea', 'coffee', 'coffeebloom', 'cotton']);
/** Distância da lavadeira à casa mais próxima que o sorteio procura (centro a centro). */
const WASH_HOME = 0.24;
/** Detalhes vivos: chance de cada casa ganhar mais um enfeite de quintal em cada camada (0 a 3). */
const YARD_CHANCE = [0.32, 0.36, 0.36, 0.36];
/** Raio, na altura das pernas, das árvores de copa ou saia até o chão (`Lib.foot`); as outras são só o tronco, até 0,055. */
const WIDE_FOOT: Record<string, number> = { 'tree:mango': 0.165, 'tree:willow': 0.146, 'tree:orange': 0.128, 'tree:arolla': 0.117, 'tree:conifer': 0.117, 'tree:larch': 0.102, 'tree:bamboo': 0.07, 'tree:spire': 0.06 };
/** Detalhes vivos: chance, por camada a partir da 1, de o lugar da peça ganhar mais um detalhe parado (`Theme.details.scatter`). */
const SCATTER_CHANCE = { rua: 0.6, lavoura: 0.65, prado: 0.55, mata: 0.6, margem: 0.6 };
/** Detalhes vivos: chance, por casa e por camada (0 a 3), de flores à porta. */
const BLOOM_CHANCE = [0, 0.4, 0.3, 0.3];

export let TILE_T = 0.28;
/** Altura de um nível de relevo (R2): `Theme.relief.levels` e `core/relief.ts`. Vizinhos diferem 1 nível, então o degrau é 0,3. */
export let LEVEL_STEP = 0.3;
onMagra((m) => {
  TILE_T = m.tileT;
  LEVEL_STEP = m.levelStep;
});
/**
 * Mata como mancha escura (item 2.3 da rodada 2 do visual): no zoom de jogo mata e prado eram o mesmo verde.
 * O chão do setor de mata escurece (`FOREST_DARK`), as copas do miolo crescem (`FOREST_CORE`, as da franja
 * não) e o chão escuro sob cada árvore fica mais largo (`FOREST_FLOOR`), então as manchas se unem. Mesmo
 * número de árvores e de instâncias: só escala e cor.
 */
/** Fator do chão da mata (o campo de terreno da Terra contínua, `U.landCol`, usa o mesmo). */
export const FOREST_DARK = 0.66;
const FOREST_CORE = 1.15;
const FOREST_FLOOR = 1.35;
/**
 * Quintais da vila (item 3.1 da rodada 2 do visual): com o relevo suave a vila virou uma chapa de terra lisa. Atrás de cada
 * casa, do lado de fora da rua, um quintal de grama com tufos, flores ou horta e uma mureta baixa de pedra na divisa.
 * Gerador à parte (`YARD_SEED`): o resto da peça sai igual. `?vila=base` volta à vila sem quintais (`setYardBase`).
 */
const YARD_SEED = 0x9a4d3e;
let yardBase = false;
export const setYardBase = (on: boolean) => {
  yardBase = on;
};

/**
 * Luz de rua do tema (estudo da luz, onda 2, `Theme.streetLight`): `?luzes=base`, `?luz=diorama` e `?luz=base` voltam ao de antes (sem ela, e
 * com a lanterna comum na estrada dos temas com `roadLamps`). Gerador à parte (`STREET_SEED`): o resto da peça sai igual.
 */
let streetBase = false;
export const setStreetBase = (on: boolean) => {
  streetBase = on;
};
const STREET_SEED = 0x1a47e5;
const BONFIRE_SEED = 0xb0f17e;
/** Chance de cada rua de vila ganhar a sua luz, e da peça de vila com água ganhar a da margem (o tema pode dar as dele). */
const STREET_LANE = 0.36;
const STREET_BANK = 0.6;
/** Teto de luzes de rua postas pela vila numa peça (as da estrada dos temas com `roadLamps` não contam). */
const STREET_MAX = 3;
/** Passo das luzes ao longo da estrada (`roadLamps`), em lados alternados: entre uma poça e outra sobra chão escuro. */
const STREET_ROAD_STEP = 0.5;
/**
 * Vila em quadras (item 2 da rodada 3 do visual): as casas de uma rua ficam de frente para ela, na mesma linha de fachada,
 * lado a lado com a casa dominante ou do outro lado da rua (os lotes extras não caem mais em qualquer ponto do setor), a
 * rua é mais larga e, onde duas ruas de vila se encontram sem pracinha, abre-se um largo. Só as casas extras mudam de
 * lugar (gerador `r4`, à parte); a casa dominante e o resto da peça saem iguais. `?quadra=base` volta à vila de antes.
 */
const ROW_FRONT = 0.085;
const ROW_LANE = 0.048;
/** Do eixo da rua de meia encosta ao beiral da casa (`Theme.hillsideStreet`). */
const HILLSIDE_ROOM = 0.12;
/** Recuo da fachada das casas em fileira (`Theme.rows`): a rua (ou o cais do canal) entre duas fileiras fica com o dobro disto. */
const ROW_LINE = 0.115;
/** Tangente do ângulo que uma casa em fileira pode abrir a partir da própria rua quando a vizinha desse lado também é de vila (as ruas ficam a 60°). */
const ROW_WEDGE = 0.56;
/** Meia largura de uma casa ao longo da rua, na escala 1 (o corpo `annex` soma o volume baixo ao lado): mede a fileira (`Theme.rows`). */
const rowHalf = (b: keyof typeof BODY) => (b === 'annex' ? 0.096 : BODY[b].w / 2);
/**
 * Meia largura e meia profundidade de cada tipo de casa na fileira: as maiores entre a segunda e a última era (a casa baixa
 * vira sobrado largo na terceira, `housesAtEra`), senão a que cresce entra na vizinha. Na primeira era as casas altas são
 * cabanas um pouco mais largas e ficam geminadas, de propósito.
 */
const ROW_BODY = new WeakMap<Theme, [number, number][]>();
function rowBodies(theme: Theme) {
  let out = ROW_BODY.get(theme);
  if (!out) {
    const eras = [1, 2, 3].map((era) => housesAtEra(theme, era));
    out = theme.houses.map((_, i) => [Math.max(...eras.map((e) => rowHalf(e[i].body))), Math.max(...eras.map((e) => BODY[e[i].body].d / 2))]);
    ROW_BODY.set(theme, out);
  }
  return out;
}
let rowBase = false;
export const setRowBase = (on: boolean) => {
  rowBase = on;
};
/** Inclinação (altura por distância) acima da qual a decoração não assenta: ~17°, o resto é encosta de rocha. */
const STEEP_MAX = 0.3;
/**
 * Segredos (`Theme.eggs`): até que distância do que já ocupa a peça um lugar conta como mais aberto, o raio da clareira
 * sem árvores em volta do kit e o raio, menor, sem plantas miúdas (`EGG_PLANT`, pela chave do kit).
 */
const EGG_OPEN = 0.3;
const EGG_GLADE = 0.17;
/** O raio sem árvores em volta de um sítio: a copa da mata passa de 0,15 do tronco. */
const SITE_GLADE = 0.3;
/** Até onde a clareira do kit da beira da mata (`where: 'beira'`) segue aberta na frente dele. */
const EGG_VIEW = 0.5;
const EGG_FOOT = 0.1;
/** Faixa da beira (distância à água) em que fica o kit de `where: 'margem'`, e o passo do rastro (efeito 'rastro'). */
const EGG_BANK: [number, number] = [0.035, 0.085];
/** A faixa da beira do monumento da margem, em partes do raio dele (o meio em terra, a frente na linha d'água), e a meia-casca do barco do ovo (efeito 'barco'). */
const EGG_BANK_BIG: [number, number] = [0.55, 0.95];
const EGG_HULL = 0.068;
const EGG_STEP = 0.045;
/** Trecho de fileira do canteiro de um segredo: o tufo tem 0,086, e os vizinhos se encostam. */
const EGG_BED_STEP = 0.062;
const EGG_PLANT = /^(crop:|grass|flower|bush|reed)/;
/** Monumento (`size` no efeito 'kit'): o que é construção e ele não pode cobrir; o que é solto e sai do chão dele; e o quanto ele encolhe, no máximo, para caber. */
const EGG_SOLID = /^(wall:|well|landmark|station|terminus|depot|special:|mill|silo|gate:|bridge|pier|site:|peak|hill|shaduf|apiary|egg:|icecamp|icehole|moored|mine|ore)/;
// A mureta do quintal da casa (rodada 2 do visual) é solta: sem isso ela atravessava o lavadouro no quintal da casa da
// margem. Ela é comprida (esticada em x), então sai pela ponta mais perto, não pelo centro; o disco de grama do quintal fica.
const EGG_LOOSE = /^(rock|stump|berry|logs|ground:|animal|fauna:|lily|fence|mureta)/;
const EGG_FIT_MIN = 0.55;
/** Raio de chão que uma casa tira do monumento de segredo (meia diagonal da casa mais larga, com folga). */
const EGG_HOUSE = 0.2;
/** Encostas: inclinação (altura por distância) a partir da qual árvores, plantas e casas fogem. */
const HILL_STEEP = 0.75;
/** Quanto a saia afunda (em níveis) abaixo da curva que a peça vizinha segue, para não ficar no mesmo plano que o chão dela. */
const SKIRT_UNDER = 0.1;
/** Comprimento da rampa de estrada e trilho na peça alta, contado da borda para dentro. */
export const RAMP_ROAD = 0.62;
/**
 * Quanto o barranco do corte se abre por altura descida: sem isso o corte mais fundo cabia em duas divisões da malha e saía quase a prumo,
 * em dentes, com o lado da sombra lendo como um buraco no chão. Ele acaba antes do canto da peça (`CUT_REACH`, da beira da via; o canto
 * fica a 0,4): a vizinha de lá não sabe da rampa, e o canto rebaixado abria um degrau na emenda.
 */
const CUT_SLOPE = 0.8;
const CUT_REACH = 0.39;
/**
 * Cachoeira (R3): onde o rio passa para uma casa mais baixa, a peça alta termina o leito num lábio de pedra na borda
 * (o fundo sobe até `LIP_Y` nos últimos `FALL_LIP`) e a lâmina cai até o nível da vizinha, `FALL_D` (relief.ts) além da borda; a peça
 * baixa abre a bacia de espuma no pé. As duas metades saem dos níveis (da semente), então não dependem da ordem das jogadas.
 */
const FALL_LIP = 0.16;
/** Largura (da borda para dentro) em que o fundo de uma boca aberta sobe até o lábio. */
const OPEN_LIP = 0.1;
/** Superfície da água: abaixo do chão, dentro do leito escavado. */
export const WATER_Y = -0.02;
/** Corredeira: até onde a espuma sobe e desce o rio a partir da borda, e a distância média entre as pedras da soleira. */
const RAPID_UP = 0.1, RAPID_DOWN = 0.42, RAPID_PITCH = 0.085;
/** Fundo do rio no lábio da cachoeira: 12 mm de água por cima. */
const LIP_Y = WATER_Y - 0.012;
const BED_Y = 0.004;
const RIVER_HW = 0.19;
/** Meia-largura do rio na borda (estreito, normal, largo), com o peso de cada uma. */
const RIVER_WIDTHS: ReadonlyArray<readonly [number, number]> = [
  [0.13, 0.3],
  [0.19, 0.45],
  [0.25, 0.25],
];
/**
 * Meia-largura da boca de um lago: quase a borda inteira, para lagos vizinhos virarem um só.
 * Sobra terra perto dos cantos (com a margem inclinada), então a emenda nunca chega ao canto.
 */
const LAKE_MOUTH = 0.36;
/** Raio do lago no fim de um rio. */
const LAKE_R = 0.3;
/** Fundo extra no meio dos lagos e dos rios largos (a cor da água escurece com a coluna). */
const LAKE_DEEP = 0.035;
/** Faixa junto à borda em que o perfil da água vira o da borda (é o que casa com a vizinha). */
const SEAM_W = 0.16;
/** Água no canto alagado, onde três peças de rio se encontram (distância até a margem, com sinal trocado): rasa, mas sem terra. */
const WELL_DEPTH = 0.14;
/** Faixa junto à borda em que a correnteza vira a da borda, a mesma da vizinha. */
const FLOW_SEAM = 0.3;
/**
 * Rio contínuo entre peças: a correnteza casa na emenda e o canto onde três peças de rio se encontram fica debaixo d'água, sem a
 * ilhota de margem que sobrava ali. `?rio=base` volta ao de antes. Só aparência.
 */
export const RIO = { continuo: true };
/** Afastamento extra que a decoração guarda dos lagos. */
const BANK_EXTRA = 0.055;
/** Profundidade do leito e largura da margem inclinada (a partir da linha d'água nominal). */
const BED_DEPTH = 0.048;
const BANK_W = 0.075;
/** Raio do cercado em escala 1 (o anel do kit `fence`) e as escalas dele, da de sempre à menor em que os três bichos ainda cabem. */
const PEN_R = 0.125;
const PEN_SCALES = [1.5, 1.35, 1.2, 1.1];
/** Relevo suave abaixo do platô: até que distância além da margem a terra fica na cota da água antes de descer (ver `rawHill`). */
const BANK_HOLD = 0.05;
/**
 * Relevo suave: na divisa, até que distância da borda a água da vizinha do outro lado entra na conta da margem (`BuildOpts.nbWater`).
 * Abaixo de `INR` (0,866): dali em diante um ponto da borda leria a água de uma casa que a peça do outro lado não vê. No miolo não há
 * corte: com ele, a colina mais alta que a margem saltava de volta à cota dela num paredão reto.
 */
const NB_BANK_SEAM = 0.86;
/** De quanto o teto se solta além do declive da margem, de 0,4 ao fim da conta na divisa. */
const NB_BANK_FREE = 0.15;
/** Relevo suave: do canto preso por uma vizinha, em quanto a borda aberta da peça com rio ou via desce até a cota do miolo. */
const OPEN_RIM = 0.4;
const ROAD_HW = 0.1;
/** A parada da estrada e do trilho, na escala da estação especial: a cobertura passa da cabeça de quem espera. `STOP_OUT` = do meio da parada à beira da via. */
const STOP_SCALE = 1.4, STOP_OUT = 0.06;
/** Do meio da parada ao portal da vila, ao longo da via: a meia largura dela (0,17) e a meia espessura dele. */
const STOP_GATE = 0.23;
/** Paiol de época (`Theme.store`): a escala da instância e o quanto ela recua da via, além do lugar do silo de aduelas. */
const STORE_SCALE = 1.25, STORE_BACK = 0.04;
/**
 * Fundação das casas nas Encostas: metade da largura da fundação em frações da parede (a Paisagem viva alarga a casa até 15% depois
 * da montagem, então a pedra já nasce larga o bastante), a grade e a fileira de lado com que se mede o chão sob ela, o desnível
 * abaixo do qual a casa dispensa a fundação, a folga do piso sobre o ponto mais alto do chão e quanto a parede afunda sob o mais baixo.
 */
export const FOOT_HALF = 0.58;
/** Cordada: folga da trilha em volta das paredes (meia largura de um montanhista e um tanto) e as saídas tentadas ao longo da borda. */
const ASCENT_CLEAR = 0.025;
const ASCENT_OFFSETS = [0, 0.12, -0.12, 0.24, -0.24];
/** O que sai de cima da terra batida do caminho de sirga. */
const TOW_CLEARS = /^(grass|flower|bush|reed|berry|crop:|row:|tree:|ground:|prop:|scarecrow)|~$/;
/** O que cresce do chão (capim, flores, plantas, árvores, tufos do tema): não nasce sobre a fundação. */
const FOOT_PLANTS = /^(grass|flower|bush|reed|berry|crop:|row:|tree:|ground:)|~$/;
/** Casa `long` em encosta: desnível terraçado sob a pegada acima do qual ela é rearranjada (o bloco de pedra), o ganho mínimo que vale o rearranjo e os recuos de lote que tenta. */
const LONG_BLOCK = 0.12, LONG_GAIN = 0.03, LONG_MOVE = [0.04, 0.08, 0.12, 0.16];
/** Cota de uma altura `y` depois do recorte em patamares de `villageTerraces` (força 1): o degrau de cada faixa de 0,11 como lá. */
function terraceLevel(y: number) {
  const step = 0.11, band = Math.floor(y / step), ph = y / step - band;
  const f = ph < 0.4 ? 0.04 * (ph / 0.4) : ph < 0.49 ? 0.04 + 0.9 * ((ph - 0.4) / 0.09) : ph < 0.66 ? 0.94 + 0.03 * ((ph - 0.49) / 0.17) : 0.97 + 0.03 * ((ph - 0.66) / 0.34);
  return (band + f) * step;
}
const FOOT_GRID = 16, FOOT_EDGE = 20, FOOT_MIN = 0.012, FOOT_MARGIN = 0.004, FOOT_SINK = 0.02;
/** Altura em que veículos andam. */
export const ROAD_Y = { rail: 0.03, dirt: 0.006, stone: 0.008, sand: 0.006, dike: 0.054, stepstone: 0.007 } as const;
/** Altura do topo do dique (`road: 'dike'`): aterro gramado com o caminho de tijolo por cima. */
const DIKE_H = 0.05;
/** Topo do tijolo do dique: um fio acima da grama, para a coroa de um ramo não cobrir o caminho do outro na junção. */
const DIKE_TOP = DIKE_H + 0.004;

/** spin: pás e rodas; wander: animais; chop/tend/carry: aldeões (golpe de machado, capina, vai e vem);
 * swim: peixe de cardume (gira em volta de um centro, com o raio em `orbit`); bob: barco ancorado. */
type Anim = 'spin-z' | 'spin-x' | 'wander' | 'chop' | 'tend' | 'carry' | 'swim' | 'bob' | 'watch' | 'scrub' | 'cast' | 'plant';

export interface Deco {
  /** Meia abertura para virar o focinho em torno de ry, quando há uma parede perto. */
  herdArc?: number;
  key: string;
  x: number;
  y: number;
  z: number;
  ry: number;
  sx: number;
  sy: number;
  sz: number;
  color: THREE.Color;
  anim?: Anim;
  /** Peixe: raio do círculo que ele nada (negativo = sentido horário). O centro fica à esquerda (ou à direita) da direção da peça. */
  orbit?: number;
  /** Só existe na peça viva (andaime de obra): o World não o grava nos blocos. */
  transient?: boolean;
  /** Pedrisco abaixo do joelho, que se pula: não barra gente nem rebanho (`walkGrid.ts`). */
  low?: boolean;
  /** Lote do anexo do quintal, reservado e assentado como uma casa pequena: vira o kit `shed` no fim (`raiseSheds`). Meia largura e meio fundo do bloco dele. */
  shed?: readonly [number, number];
  /** Maciço de tufo: os lados (-1, 1) em que a rocha segue até a moradia de trás (`walkGrid.ts`). */
  rock?: number[];
  /** O marco do miolo da vila (A6): a Paisagem viva o faz subir com as casas. */
  core?: boolean;
  /** As pás do marco do miolo: sobem junto com ele (o cubo fica no eixo do corpo crescido). */
  coreHub?: boolean;
  /** Bicho da fauna do tema: só aparece nesta fase do dia (`Theme.fauna[].time`). */
  when?: DayPhase | readonly DayPhase[];
  /**
   * Eixo de moinho: as pás acompanham a base do edifício (a `Life` lê a altura do chão ali). Num item parado, o ponto cuja cota de
   * chão o levanta nas Encostas: a árvore e a moita em cima do morro decorativo sobem com o centro do morro.
   */
  support?: readonly [number, number];
  /** Encaixe fluido: o item anda com o ponto (x, z) do chão em vez do próprio (o marco da cordada fica no ombro da serra deslocada). */
  anchor?: readonly [number, number];
  /** Faz parte do jardim da casa especial: fica na cota dele e, na Terra contínua, anda inteiro com o meio da peça. */
  garden?: boolean;
  /** Casa do jardim: cresce e se levanta com o chão como as outras da vila, mas no encaixe fluido anda com o meio da peça, como o jardim. */
  yard?: boolean;
  /** Planta numa prateleira da serra: a cota dela é a da rocha, não a do sopé. */
  perch?: boolean;
}

/** Água de uma vizinha assentada, na conta da margem do relevo suave (`BuildOpts.nbWater`). */
export interface NbWater {
  reach: (x: number, z: number) => number;
  edge: number;
  turn: number;
  ox: number;
  oz: number;
  /**
   * Quanto a água da vizinha fica acima desta peça (platôs da semente: nível dela menos o daqui, vezes `LEVEL_STEP`). A margem dela
   * vale na altura dela: sem isso a peça baixa ficava presa à cota da própria água ao lado do rio da vizinha alta, e a emenda
   * abria um degrau (a encosta da alta descia até a cota certa, a baixa não subia).
   */
  rise?: number;
}

export interface TileBuild {
  /** Encostas: a superfície da peça (null sem relevo). A `Life` e os ganchos leem a altura do chão daqui. */
  hill?: HillSurface;
  /** Setores de lavoura em patamares (`Theme.paddyFields.steps`), por borda de origem. */
  stepped?: boolean[];
  /** Onde começa, em `water`, o lago do jardim da casa especial (o que vem antes é rio e arrozal). */
  pond?: number;
  /** Floração holandesa, de 0 (broto) a 3 (canteiro maduro). */
  tulipStage?: number;
  /** Rumo local através das fileiras da lavoura (`Theme.fieldRows`): vai no alfa da cor do chão (`packGround`). */
  rowAcross?: readonly [number, number];
  pos: Float32Array;
  col: Float32Array;
  /** Por vértice do chão: pesos de detalhe [prado, floresta, plantação, vila] (0 nas laterais). */
  splat: Float32Array;
  /** Quantos números de `pos` são o chão em si (topo, saia e laterais); o que vem depois são decalques (estradas, parcelas) sobre ele. */
  groundEnd: number;
  /** Faixa de `pos` (início e fim) da malha do morro ou do sopé da serra (`mound.ts`), depois dos decalques: também é chão no mapa de alturas. */
  mound?: [number, number];
  /**
   * Faixa de `pos` da saia da serra (18 números por aresta da beira), o contorno da rocha visto de cima (x, z) e o centro dela com a cota
   * do pé: no encaixe fluido a rocha procura o lugar dela na peça deslocada e a saia é refeita (`warpBuild`).
   */
  crag?: { span: [number, number]; outline: number[]; anchor: [number, number, number] };
  /** A serra ou o morro da peça (`Theme.relief`), se houver. */
  relief?: ReliefSpot;
  /** Início das bancadas, faces e capas de arrimo, no fim do chão. Elas também pintam as cotas íngremes no mapa. */
  terraceStart?: number;
  /** Triângulos de origem dos arrimos e seus offsets em `pos`, relativos a `terraceStart`, para o encaixe fluido. */
  terracePatches?: { offset: number; source: readonly [V3, V3, V3] }[];
  water: Float32Array;
  /** Por vértice da água: correnteza (x, z, em unidades/s relativas). */
  wflow: Float32Array;
  /**
   * Por vértice da água: cor do leito logo abaixo (r, g, b) e profundidade da coluna
   * (superfície menos leito; negativa onde o barranco já saiu da água).
   */
  /** Onde começa, em `pos`, cada pano do corte da água na lateral da peça (dois triângulos): ele sobe com a água (`laying.ts`). */
  glass?: number[];
  /** Faixa de `pos` das bolhas da nascente, que boiam. */
  bubbles?: [number, number];
  wbed: Float32Array;
  decos: Deco[];
  /** A implantação pelo relevo que coube na vila (`Theme.alpineVillage`). */
  alpine?: AlpinePlan;
  /** Quantos degraus tem a escada da rua da vila. */
  stairs?: number;
  /** Meia-largura do adro aberto na frente do marco do miolo (`Theme.churchyard`); sem adro, indefinido. */
  churchyard?: number;
  /** A entrada (borda de origem) onde o adro foi tentado, caiba ou não. */
  yardEntry?: number;
  /** Eixo das ruas de terra da vila, por borda (local, sem o encaixe fluido): por onde os moradores andam (`walkGrid.ts`). */
  streets: V2[][];
  /** Caminho de sirga (`BuildOpts.tow`), da borda `a` à borda `b`, como as ruas: na orientação de origem e sem o encaixe fluido. */
  towpath?: { a: number; pts: V2[] };
  /** A estrada desta peça: que trecho de `pos` é o quê e por onde ela passa (`laying.ts`). */
  via?: Via;
  /** A estrada saiu de trilho (`BuildOpts.railway`). */
  railway?: boolean;
  /** Pontos de onde sai fumaça de chaminé, de `CHIM` em `CHIM`: x, y, z, o tipo de casa e quanto da altura é da casa (a era só muda essa parte: `Lib.chimTop`). */
  chimneys: number[];
  /** Onde começam, em `chimneys`, as fumaças do jardim (a da casa e a da água quente), que andam com o meio da peça. */
  yardSmoke?: number[];
  /**
   * Cachoeira (R3). `fall` = lâmina d'água vertical das quedas desta peça (opaca, posição, normal e `fdat` = [altura 0 a 1
   * do lábio ao nível da vizinha (passa de 1 na extensão até o chão), lado em unidades do mundo, semente, altura total] por vértice); `foam` = anel de espuma da bacia, na água desta peça
   * (transparente; `fdat` = [distância à borda, lado, meia-largura, semente], com 2 somado à semente na corredeira); `falls` = de 6 em 6, por queda: x e z do lábio,
   * saída (nx, nz), meia-largura e altura da queda (névoa, som e câmera).
   */
  fall: { pos: Float32Array; nrm: Float32Array; dat: Float32Array };
  foam: { pos: Float32Array; dat: Float32Array };
  falls: number[];
  /**
   * Cordada (`Theme.ascent`): por borda (origem) de onde parte uma subida, a trilha até o marco de pedras, de 4 em 4 números:
   * x, y, z (local, altura final do chão ou da face da serra) e 1 onde pisa na serra (0 no chão), para o encaixe fluido; `anchor` é o
   * centro da serra (no fluido, o `warpBuild` leva com ela o trecho sobre a rocha, como o marco; o do chão anda no `AscentLayer`).
   */
  ascents?: { edge: number; path: number[]; anchor: [number, number] }[];
}

export interface BuildOpts {
  /** Centro no tabuleiro e giro lógico, para semear nas faixas mundiais. Na pilha vale a orientação da peça. */
  fieldPose?: { x: number; z: number; turn: number; stage?: number; inverse?: (x: number, z: number) => readonly [number, number] };
  bandMargins?: number;
  /** A semente que decide a cultura da lavoura, quando a peça toma a do campo a que se une (`core/cropKin.ts`). Sem isto, a da peça. */
  cropSeed?: number;
  /** Só de dentro do `buildTile` (troca de cultura): recebe o gerador da peça no fim da lavoura, e a montagem para ali, sem devolver nada. */
  afterCrops?: (rng: () => number) => void;
  /** Encostas (`core/hills.ts`): o perfil da peça nesta casa e giro, com as vizinhas assentadas. Sem isto o chão é plano, como sempre. */
  hill?: HillProfile;
  /**
   * O perfil da peça "na mão" (sem vizinhas): decide onde cada casa assenta, então ela não pula quando um encaixe sobe a encosta.
   * Exceção: a casa `long` em encosta forte lê a encosta da hora para girar, encurtar ou recuar (`addHouse`); uma vizinha nova que
   * mude o chão pode refazê-la no `rebakeHill`, sempre igual na jogada, no replay e na reconstrução (docs/propostas/d47).
   */
  hand?: HillProfile;
  /**
   * Relevo e Terra com as Encostas: borda (origem) virada para o vazio. Em vez do paredão, a peça ganha a costa da base: a encosta
   * desce curta, do lado de fora, até a areia no nível do mar (a saia de `skirtFor`, rente porque a borda aberta fica em 0).
   * Quando a vizinha chega, a peça é refeita sem a saia desse lado.
   */
  skirt?: readonly boolean[];
  /** Saia de uma baía estreita. Por setor: -1 se fechada, ou a direção da boca na orientação da peça. */
  bay?: readonly (number | undefined)[];
  /**
   * Corredeira no vale (Relevo e Terra com as Encostas, onde o desenho não tem platô por peça): borda (origem) de água em que a água
   * pontuada desce de nível para a vizinha, qualquer que seja a ordem das jogadas. Valor = quantos níveis desce, só na peça ALTA (a baixa
   * recebe 0 e não desenha nada ali): ela põe a soleira de pedra, a espuma e a névoa, uma corredeira completa por borda; a água não muda.
   */
  rapids?: readonly number[];
  /**
   * Clássico com as Encostas: borda (origem) sem peça assentada do outro lado. Onde o rio cai para uma casa vazia mais baixa, a peça
   * termina a água no lábio de pedra e não desce a lâmina (uma fita branca vertical até o mar); a lâmina e a espuma entram quando a
   * vizinha chega, porque `lone` está na assinatura e a peça alta é refeita. A peça baixa também
   * espera a vizinha para desenhar a espuma da bacia. Na terra, o talude curto sai ao receber a vizinha.
   */
  lone?: readonly boolean[];
  /**
   * Comporta entre arrozais (`Theme.sluice`): por borda (origem) de plantação encaixada noutra de plantação em outro platô, quantos
   * níveis a vizinha está abaixo (> 0: esta peça é a de cima, abre a comporta e solta o fio de água) ou acima (< 0: esta peça recebe a
   * água na aba). 0 = nada. Sai só dos dois níveis: a emenda casa em qualquer ordem.
   */
  sluice?: readonly number[];
  /** Arrozal em patamares (`Theme.paddyFields.steps`): a força dos degraus nas bordas e nos cantos (origem), igual na peça do outro lado. */
  steps?: StepSeams;
  /**
   * Cordada (`Theme.ascent`): bordas (origem) de prado, mata ou vila com a vila de uma peça assentada ao pé (`villageBy`). Se a peça tem serra, o
   * ombro virado para cada uma ganha o marco de pedras e a trilha da subida (`TileBuild.ascents`); sem serra, nada muda.
   */
  ascent?: readonly boolean[];
  /**
   * Detalhes vivos (`Theme.details`): a camada da casa (0 a 3, `core/settled.ts`), que cresce conforme o mapa a cerca. Cada camada
   * acrescenta detalhes aos da anterior. Sem isto (pilha, galeria), vale 0: a peça recém-chegada.
   */
  tier?: number;
  /** Só na peça inicial: a praça do Centro no nível da vila (`plaza.ts`). */
  plaza?: PlazaSpec;
  /**
   * Relevo suave: a água das vizinhas assentadas, para a margem valer dos dois lados da emenda. `reach` é a distância até a água dela
   * (`waterReach`) no ponto local da vizinha; o ponto local desta peça vai para lá por um giro de `turn` sextos de volta e o
   * deslocamento (`ox`, `oz`); `edge` é a borda (origem) desta peça virada para ela. Sem isto a borda seca seguia o perfil cheio até
   * o canto, e onde três lagos se encontram o canto ficava na altura da terra: uma ponta fina de chão em pé sobre a água.
   */
  nbWater?: readonly NbWater[];
  /** Caminho de sirga (`Theme.towboat`, `core/towpath.ts`): a margem do rio perde as árvores e ganha a terra batida do cavalo da barca. */
  tow?: TowTrack;
  /** A estrada desta peça já é ferrovia (`Theme.railway`, `core/railway.ts`). */
  railway?: boolean;
  /** 1 = densidade total de plantas e capim; menor em qualidade baixa. */
  detail: number;
  /** Interações nas bordas (setor na orientação de origem). */
  synergies?: { sector: number; kind: SynKind }[];
  houses: HouseMeta[];
  /**
   * Vila com centro (A6, `render/villageMark.ts`): o tamanho da vila, em peças, quando esta peça leva o marco do miolo (a regra pura de
   * `core/villageCore.ts`, função do tabuleiro final; o fantasma recebe a prévia). 0 ou ausente: sem marco do miolo.
   */
  villageCore?: number;
  /**
   * `Theme.churchyard`, só no miolo: bordas (origem) de vila cuja vizinha ergue igreja (`TileContext.churchAt`). A matriz prefere outra
   * entrada, para a igreja da frente não lhe tapar a chegada.
   */
  churchAt?: readonly boolean[];
  /**
   * Só de dentro do `buildTile`: a entrada já está sendo escolhida por `openEntry`. Com 2, se o adro tentado não couber, a montagem para ali
   * e devolve só a entrada (`yardEntry`); com 3, o adro da entrada preferida já não coube e não é procurado de novo.
   */
  entry?: 1 | 2 | 3;
  /**
   * Implantação pelo relevo (`Theme.alpineVillage`): só o `buildTile` a passa, para si mesmo, depois de medir a vila montada do jeito de sempre;
   * `null` guarda a vila de sempre (o controle dos testes) e uma letra dirige a variante (bancada).
   */
  alpine?: AlpinePlan | AlpinePlan['kind'] | null;
  /** O marco do miolo do tema (`Lib.coreMark`): kit e escala. */
  coreMark?: CoreMark | null;
  /** A pegada do kit de um enfeite (`Lib.kitBox`), que quem procura lugar para banca ou vendedor contorna. */
  kitBox?: Lib['kitBox'];
  /**
   * Sentido da correnteza em cada borda de rio, na orientação de origem: +1 a água sai
   * da peça, -1 entra. Sem isso (pilha), vale a regra padrão de `resolveFlow`.
   */
  flow?: readonly number[];
  /**
   * Meia-largura da água em cada borda, na orientação de origem: a da peça vizinha onde ela
   * já existe. Sem isso (pilha), vale a de `waterShape`. As posições 6 a 11, quando vêm, dizem que canto está alagado (1): o que fica
   * entre as bordas `i` e `i + 1` e onde as três peças têm rio nas três divisas (`TileContext.widthsAt`).
   */
  widths?: readonly number[];
  /** Nascente (modo Relevo, águas que descem): uma poça clara no meio da água, com junco em volta. */
  spring?: boolean;
  /** Peça inicial: o meio fica livre para o Centro da vila (objeto à parte, no World). */
  center?: boolean;
  /** Uma obra de paisagem passa por esta peça (viaduto, muralha): sem casa de jardim, que ficaria debaixo dela. */
  spanned?: boolean;
  /** Marco da era erguido nesta peça (índice da era: uma flâmula por era). */
  eraMark?: number;
  /** Sítio descoberto nesta peça: ruína, baú, relicário ou torre de vigia. */
  site?: SiteKind;
  /** Peça especial: a construção dela (estação, moinho d'água ou farol). */
  special?: SpecialKind;
  /** Canteiro da maravilha: o meio da peça fica livre (a maravilha é um objeto à parte, no World). */
  wonder?: boolean;
  /**
   * Relevo (R2): nível desta casa e o das 6 vizinhas, na orientação de origem. A peça é desenhada na altura 0 local
   * (o World a levanta `own · LEVEL_STEP`); aqui ela só ganha a parede até o fundo comum, as rampas de estrada rumo à
   * vizinha mais baixa e a cachoeira onde o rio muda de nível. Sem isto (pilha, galeria) ou com `own` 0, a peça sai como sempre.
   */
  levels?: {
    own: number;
    nb: readonly number[];
    /** Relevo por peça (modo Relevo): nível-alvo de cada setor acima de `own` (níveis inteiros, ≥ 0): só a água (cachoeira) e a parede lêem isto. */
    sec?: readonly number[];
    /** Relevo por peça: vizinhas já assentadas ANTES desta (só elas contam para queda e emenda; `nb` das outras é a borda). */
    placed?: readonly boolean[];
    /**
     * Campo de altura contínuo da peça (`terrain.ts`), em níveis relativos a `own`: alvo de cada borda (`h`), do meio (`c`) e o perfil da
     * emenda (`he`: meio da borda; `co`: canto `k` = começo da borda `k`), que é o da vizinha onde ela já estava assentada.
     */
    terrain?: { h: readonly number[]; c: number; he: readonly number[]; co: readonly number[]; world?: { x: number; z: number; rot: number; seed: number } };
  };
  /**
   * Terra contínua (encaixe fluido): o terreno é um campo do mundo, lido pelo material do chão no mapa. A peça deixa de sortear o
   * tom do prado por conta própria (o degrau de tom entre vizinhas lia como hexágono) e a decoração das bordas invade um pouco o vizinho.
   */
  continuous?: boolean;
  /**
   * Easter eggs desta peça (`Theme.eggs`): decididos pelo jogo, pela partida, nunca pelo relógio. Cada entrada é um kit
   * (efeito 'kit', com o lugar preferido em `where`), bichos que passam a viver na peça (efeito 'bichos', `life`) ou um
   * rastro de `trail` cópias do kit até o kit do mesmo ovo (efeito 'rastro'), na ordem dos efeitos do ovo.
   */
  eggs?: { id: string; kit?: EggKit; scale?: number; color?: string; where?: EggWhere; size?: number; bed?: EggBed; trail?: number; life?: { animal: EggAnimal; n: number; colors: string[]; time?: DayPhase }; boat?: boolean }[];
}

type V2 = [number, number];
type V3 = [number, number, number];

const colorCache = new Map<string, THREE.Color>();
export function tc(hex: string): THREE.Color {
  let c = colorCache.get(hex);
  if (!c) {
    c = new THREE.Color(hex);
    colorCache.set(hex, c);
  }
  return c;
}

/** Pesos de detalhe do chão por vértice: [prado, floresta, plantação, vila]. */
type Splat = readonly [number, number, number, number];
const NO_SPLAT: Splat = [0, 0, 0, 0];
/**
 * Marca do piso da estrada: a costura de cor quase não o mistura com a grama na divisa entre peças (`via`, `materials.ts`). Um peso tão baixo que o campo de
 * terreno do Relevo e da Terra continua a ignorar a estrada (`hasLand`, `groundMap.ts`); com o das ruas (0,99) ela virava chão de vila ali.
 */
const PAVED: Splat = [0, 0, 0, 0.001];
/**
 * Marca do piso de tijolo (`Theme.roadLook`): mata e plantação cheias ao mesmo tempo, que no chão nunca acontece. O prado e a vila levam o ponto no desenho
 * (através e ao longo da via, de -1 a 1), sem passar de 1,4 somados (a falésia soma 2); a plantação, de 0,9 a 1, a distância do eixo à fiada de borda.
 */
const laid = (u: number, v: number, near: number): Splat => [(u / 2 + 0.5) * 0.7, 1, 0.9 + 0.1 * Math.min(1, near), (v / 2 + 0.5) * 0.7];
/** Pesos do prado inteiro. */
const TURF: Splat = [1, 0, 0, 0];

/** Vetor de números que cresce (Float64Array): muito mais barato que `number[]` com `push` nas centenas de milhares de triângulos do chão. */
class Vec {
  a = new Float64Array(2048);
  n = 0;
  get length() {
    return this.n;
  }
  /** Esvazia mantendo a memória (o `Buf` de trabalho do `buildTile` é reaproveitado entre peças: o resultado sai copiado em `f32`). */
  clear() {
    this.n = 0;
  }
  private room(k: number) {
    if (this.n + k <= this.a.length) return;
    const b = new Float64Array(Math.max(this.a.length * 2, this.n + k));
    b.set(this.a.subarray(0, this.n));
    this.a = b;
  }
  push3(x: number, y: number, z: number) {
    this.room(3);
    const a = this.a, n = this.n;
    a[n] = x;
    a[n + 1] = y;
    a[n + 2] = z;
    this.n = n + 3;
  }
  push4(x: number, y: number, z: number, w: number) {
    this.room(4);
    const a = this.a, n = this.n;
    a[n] = x; a[n + 1] = y; a[n + 2] = z; a[n + 3] = w;
    this.n = n + 4;
  }
  push9(a0: number, a1: number, a2: number, a3: number, a4: number, a5: number, a6: number, a7: number, a8: number) {
    this.room(9);
    const a = this.a, n = this.n;
    a[n] = a0; a[n + 1] = a1; a[n + 2] = a2; a[n + 3] = a3; a[n + 4] = a4; a[n + 5] = a5; a[n + 6] = a6; a[n + 7] = a7; a[n + 8] = a8;
    this.n = n + 9;
  }
  push12(a0: number, a1: number, a2: number, a3: number, a4: number, a5: number, a6: number, a7: number, a8: number, a9: number, a10: number, a11: number) {
    this.room(12);
    const a = this.a, n = this.n;
    a[n] = a0; a[n + 1] = a1; a[n + 2] = a2; a[n + 3] = a3; a[n + 4] = a4; a[n + 5] = a5; a[n + 6] = a6; a[n + 7] = a7; a[n + 8] = a8; a[n + 9] = a9; a[n + 10] = a10; a[n + 11] = a11;
    this.n = n + 12;
  }
  append(o: Vec) {
    this.room(o.n);
    this.a.set(o.a.subarray(0, o.n), this.n);
    this.n += o.n;
  }
  /** Tira tudo a partir de `start` e devolve (uma cópia). */
  take(start: number) {
    const out = this.a.slice(start, this.n);
    this.n = start;
    return out;
  }
  f32() {
    return new Float32Array(this.a.subarray(0, this.n));
  }
}

class Buf {
  /** Esvazia os três vetores e devolve o próprio `Buf`. */
  reset() {
    this.pos.clear();
    this.col.clear();
    this.spl.clear();
    return this;
  }
  pos = new Vec();
  col = new Vec();
  spl = new Vec();
  constructor(readonly withColor: boolean) {}

  tri(a: V3, b: V3, c: V3, ca: THREE.Color, cb: THREE.Color, cc: THREE.Color, n: V3, sa: Splat = NO_SPLAT, sb: Splat = sa, sc: Splat = sa) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * n[0] + ny * n[1] + nz * n[2] < 0) {
      const t = b, tc = cb, ts = sb;
      b = c;
      c = t;
      cb = cc;
      cc = tc;
      sb = sc;
      sc = ts;
    }
    // Sem espalhar (`push(...a)`): é o laço mais quente do `buildTile` (centenas de milhares de triângulos por partida).
    this.pos.push9(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    if (this.withColor) this.col.push9(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    this.spl.push12(sa[0], sa[1], sa[2], sa[3], sb[0], sb[1], sb[2], sb[3], sc[0], sc[1], sc[2], sc[3]);
  }

  quad(a: V3, b: V3, c: V3, d: V3, ca: THREE.Color, cb: THREE.Color, cc: THREE.Color, cd: THREE.Color, n: V3, sp: Splat = NO_SPLAT) {
    this.tri(a, b, c, ca, cb, cc, n, sp);
    this.tri(a, c, d, ca, cc, cd, n, sp);
  }

  /**
   * Encostas: a partir do vértice `start`, cada triângulo (estrada, parcela, praça) passa a seguir a malha do chão. Um polígono
   * grande atravessaria o topo convexo (a terra do vinhedo sumiria entre as fileiras), então o triângulo é dividido em quatro,
   * recursivamente, onde o chão se afasta do plano dele (no meio das arestas e no centro) mais que `DRAPE_TOL`, e cada vértice
   * sobe pela altura do chão naquele ponto. Onde o chão é quase plano o triângulo fica inteiro (poucos triângulos a mais).
   * `even` (grupos de faixas de `pos`): em cada grupo os triângulos se dividem todos ou nenhum, e o mesmo ponto sobe o mesmo tanto em todos, então a superfície fecha:
   * no gelo do lago, liso e escuro, as frestas entre triângulos vizinhos apareciam como fios pontilhados.
   * `solid` (faixas de `pos`): corpo com altura própria, o dique. O chão não chega ao topo dele, então nada se divide nem ganha folga: com uma folga por
   * triângulo a coroa de grama cobria o tijolo e abria degraus na borda.
   * Devolve onde cada triângulo de antes começa em `pos` depois da divisão (e, no fim, onde o último acaba).
   */
  drape(start: number, hill: HillSurface, steepSkip?: (x: number, z: number) => boolean, even: readonly (readonly [number, number][])[] = [], solid: readonly [number, number][] = [], laid: readonly [number, number][] = []) {
    const pos = this.pos.take(start), col = this.col.take(start), spl = this.spl.take((start / 3) * 4);
    // Vértice = [x, y, z, r, g, b, s0..s3]; o ponto do meio de uma aresta é a média dos dez valores.
    const mid = (a: number[], b: number[]) => {
      const m = new Array<number>(10);
      for (let k = 0; k < 10; k++) m[k] = (a[k] + b[k]) / 2;
      return m;
    };
    const above = (t0: number[], t1: number[], t2: number[], r0: number, r1: number, r2: number) => Math.max(
      hill.at((t0[0] + t1[0]) / 2, (t0[2] + t1[2]) / 2) - (r0 + r1) / 2,
      hill.at((t1[0] + t2[0]) / 2, (t1[2] + t2[2]) / 2) - (r1 + r2) / 2,
      hill.at((t2[0] + t0[0]) / 2, (t2[2] + t0[2]) / 2) - (r2 + r0) / 2,
      hill.at((t0[0] + t1[0] + t2[0]) / 3, (t0[2] + t1[2] + t2[2]) / 3) - (r0 + r1 + r2) / 3,
    );
    let flat = false, split = false, firm = false;
    const emit = (t0: number[], t1: number[], t2: number[], depth: number) => {
      const r0 = hill.at(t0[0], t0[2]), r1 = hill.at(t1[0], t1[2]), r2 = hill.at(t2[0], t2[2]);
      // O quanto o chão passa ACIMA do plano do triângulo (no meio das arestas e no centro): o decalque sobe esse tanto para não afundar.
      const dev = firm ? 0 : above(t0, t1, t2, r0, r1, r2);
      if (firm || (flat ? !split : dev < DRAPE_TOL) || depth >= DRAPE_DEPTH) {
        const up = flat ? EVEN_LIFT : Math.max(0, dev);
        // Um triângulo que escala um arrimo inteiro vira uma lasca em pé: onde `steepSkip` manda, o decalque não é desenhado ali (a face
        // de pedra do arrimo aparece no lugar).
        if (steepSkip && Math.max(r0, r1, r2) - Math.min(r0, r1, r2) > DRAPE_STEP && steepSkip((t0[0] + t1[0] + t2[0]) / 3, (t0[2] + t1[2] + t2[2]) / 3)) return;
        this.put(t0, r0 + up);
        this.put(t1, r1 + up);
        this.put(t2, r2 + up);
        return;
      }
      const m01 = mid(t0, t1), m12 = mid(t1, t2), m20 = mid(t2, t0);
      emit(t0, m01, m20, depth + 1);
      emit(m01, t1, m12, depth + 1);
      emit(m20, m12, t2, depth + 1);
      emit(m01, m12, m20, depth + 1);
    };
    const vert = (k: number) => {
      const j = (k / 3) | 0;
      return [pos[k], pos[k + 1], pos[k + 2], col[k], col[k + 1], col[k + 2], spl[j * 4], spl[j * 4 + 1], spl[j * 4 + 2], spl[j * 4 + 3]];
    };
    const within = (spans: readonly [number, number][], i: number) => spans.some(([a, b]) => start + i >= a && start + i < b);
    const splits = even.map((group) => {
      for (let i = 0; i < pos.length && group.length; i += 9) {
        if (!within(group, i)) continue;
        const [a, b, c] = [vert(i), vert(i + 3), vert(i + 6)];
        if (above(a, b, c, hill.at(a[0], a[2]), hill.at(b[0], b[2]), hill.at(c[0], c[2])) > EVEN_TOL) return true;
      }
      return false;
    });
    const moved = new Uint32Array(pos.length / 9 + 1);
    this.boxes = undefined;
    for (let i = 0; i < pos.length; i += 9) {
      moved[i / 9] = this.pos.length;
      if (within(laid, i)) {
        this.lay([vert(i), vert(i + 3), vert(i + 6)], start);
        continue;
      }
      const group = even.findIndex((spans) => within(spans, i));
      flat = group >= 0;
      split = flat && splits[group];
      firm = within(solid, i);
      emit(vert(i), vert(i + 3), vert(i + 6), 0);
    }
    moved[pos.length / 9] = this.pos.length;
    return moved;
  }

  /**
   * Rua colada no chão: o triângulo é recortado pelos do chão (os de antes de `floor`) e cada pedaço sai rente ao plano do seu. Levantado
   * inteiro pelo maior desvio, num patamar de vila ele rasgava a rua em lascas soltas, cada uma numa cota.
   */
  private lay(tri: number[][], floor: number) {
    const p = this.pos.a, [a, b, c] = tri;
    const x0 = Math.min(a[0], b[0], c[0]), x1 = Math.max(a[0], b[0], c[0]), z0 = Math.min(a[2], b[2], c[2]), z1 = Math.max(a[2], b[2], c[2]);
    // A caixa de cada triângulo do chão sai uma vez só: quase todos passam longe.
    const box = (this.boxes ??= floorBoxes(p, floor));
    for (let g = 0, n = 0; g < floor; g += 9, n += 4) {
      if (box[n + 1] < x0 || box[n] > x1 || box[n + 3] < z0 || box[n + 2] > z1) continue;
      const x = p[g], y = p[g + 1], z = p[g + 2], ux = p[g + 3] - x, uz = p[g + 5] - z, vx = p[g + 6] - x, vz = p[g + 8] - z;
      const den = ux * vz - uz * vx;
      // Parede: sem área vista de cima.
      if (Math.abs(den) < 1e-9) continue;
      // Vértice = [x, y, z, r, g, b, s0..s3].
      for (let v = 0; v < 3; v++) clipped.set(tri[v], v * 10);
      RING[0] = x;
      RING[1] = z;
      RING[2] = p[g + 3];
      RING[3] = p[g + 5];
      RING[4] = p[g + 6];
      RING[5] = p[g + 8];
      const sides = clipRing(3, 10, RING, den);
      for (let v = 0; v < sides * 10; v += 10) {
        const dx = clipped[v] - x, dz = clipped[v + 2] - z;
        clipped[v + 1] = y + ((dx * vz - dz * vx) * (p[g + 4] - y) + (dz * ux - dx * uz) * (p[g + 7] - y)) / den + LANE_LIFT;
      }
      // Em leque a partir do primeiro.
      for (let v = 2; v < sides; v++) {
        this.putAt(0);
        this.putAt((v - 1) * 10);
        this.putAt(v * 10);
      }
    }
  }

  /** As caixas [x0, x1, z0, z1] dos triângulos do chão, de uma chamada do `drape`. */
  private boxes: Float64Array | undefined;

  private putAt(i: number) {
    this.pos.push3(clipped[i], clipped[i + 1], clipped[i + 2]);
    this.col.push3(clipped[i + 3], clipped[i + 4], clipped[i + 5]);
    this.spl.push4(clipped[i + 6], clipped[i + 7], clipped[i + 8], clipped[i + 9]);
  }

  private put(p: number[], rise: number) {
    this.pos.push3(p[0], p[1] + rise, p[2]);
    this.col.push3(p[3], p[4], p[5]);
    this.spl.push4(p[6], p[7], p[8], p[9]);
  }
}

/** `Buf` do chão reaproveitado a cada `buildTile` (a função é síncrona): sem alocar e crescer vetores a cada peça. A montagem de referência, pedida no meio de outra, usa um próprio. */
const SCRATCH = new Buf(true);

/** Encostas: desvio máximo (altura) entre o decalque e o chão antes de dividir o triângulo, e a profundidade máxima da divisão. */
const DRAPE_TOL = 0.016;
/** Folga fixa do gelo sobre o chão curvo, no lugar da de cada triângulo, e o desvio a partir do qual o gelo da peça inteira se divide. */
const EVEN_LIFT = 0.0025, EVEN_TOL = 0.004;
/** Chão de mata nas Encostas: quanto o chão pode se afastar do plano de cada triângulo do disco, e onde isso é medido (pesos de dois vértices da borda; o resto é do centro). */
const DISC_TOL = 0.004;
const DISC_PROBE: readonly (readonly [number, number])[] = [[1 / 3, 1 / 3], [0.5, 0], [0, 0.5], [0.5, 0.5], [0.25, 0.25], [0.75, 0], [0, 0.75], [0.5, 0.25], [0.25, 0.5], [0.375, 0.375]];
/** Lados do chão escuro sob cada árvore, e o terreno do meio dele (mata). */
const FLOOR_SEG = 6;
const FLOOR_SPLAT: Splat = [0, 1, 0, 0];
const DRAPE_DEPTH = 1;
/** `edgeMid` das seis bordas, para as contas de dentro da peça que se repetem aos milhares. */
const EDGE_MIDS = [0, 1, 2, 3, 4, 5].map(edgeMid);
/** O triângulo do chão que recorta a rua, para o `clipRing`. */
const RING = new Float64Array(6);
function floorBoxes(p: ArrayLike<number>, floor: number) {
  const out = new Float64Array((floor / 9) * 4);
  for (let g = 0, n = 0; g < floor; g += 9, n += 4) {
    out[n] = Math.min(p[g], p[g + 3], p[g + 6]);
    out[n + 1] = Math.max(p[g], p[g + 3], p[g + 6]);
    out[n + 2] = Math.min(p[g + 2], p[g + 5], p[g + 8]);
    out[n + 3] = Math.max(p[g + 2], p[g + 5], p[g + 8]);
  }
  return out;
}
/** Quanto a rua fica acima do chão. */
const LANE_LIFT = 0.0045;
/** Desnível (entre os vértices) a partir do qual um decalque sobre o arrimo de uma casa é descartado, e o anel em volta da fundação onde vale. */
export const DRAPE_STEP = 0.05, DRAPE_RING = 0.12;
const UP: V3 = [0, 1, 0];
const WHITE = new THREE.Color(1, 1, 1);
/** Menor escala de altura de uma casa: com ela a porta do kit (0,05) dá passagem a uma pessoa (0,07). */
const DOOR_SCALE = 1.42;
const SPLAT_WALL: Splat = [0, 0, 0.2, 0];
/**
 * Falésia (a parede da beira em corte de maquete, `makeGroundMaterial`): prado 1 e vila 1 ao mesmo tempo marcam a parede (no chão os
 * pesos nunca somam mais de 1) e o peso da mata leva a fundura do vértice abaixo da beira, em `CLIFF_DEPTH_MAX`. A cor do vértice é a
 * da beira: a relva que pende, a terra, os estratos e o pé saem por pixel. `?falesia=base` (main.ts) volta às faixas de vértice.
 */
export const CLIFF = { on: true };
const cliffSplat = (depth: number, field: number): Splat => [1, Math.max(0, Math.min(1, depth / CLIFF_DEPTH_MAX)), Math.min(1, field * 4), 1];
/**
 * Árvores do tamanho de uma casa (no máximo ~1,3× a altura dela), como na referência: a mata lê como
 * massa fechada de muitas copas pequenas, não como árvores soltas sobre grama, e a vila não some
 * atrás de uma copa. A leitura de longe vem da mancha escura da mata inteira (valor e quantidade),
 * não do tamanho de cada árvore. Os marcos seguem maiores que o natural (`LANDMARK_SCALE`).
 */
const TREE_SCALE = 0.85;
/** Peso da espécie de beira d'água (`forest[].near`) na peça com água e na peça sem ela. */
const NEAR_WET = 3.2, NEAR_DRY = 0.12;
/** Mistura no `mulberry32(seed ^ …)` que sorteia as árvores das peças de mata, para o resto da peça não depender da quantidade delas. */
const FOREST_SEED = 0x5f0e5;
/** Mistura no gerador do relevo decorativo (`Theme.relief`): serra ou morro, posição, tamanho e o que sobe a encosta. */
const RELIEF_SEED = 0x3d9a1c7;
/** Onde fica o maciço de tufo na rua de chegada, em fração do caminho do centro à borda. */
const GATE_AT = 0.672;
/** O poço de sempre ou o de época (`Theme.epoch.well`), que têm lotes diferentes. */
const isWell = (key: string) => key === 'well' || key === 'well' + EPOCH_ALT;
/** Das duas peças que convivem, a parte da nova: no poço da praça ela é a mais comum; nos quintais, a de hoje. */
const EPOCH_SHARE = 0.5, EPOCH_PLAZA = 0.65, EPOCH_YARD = 0.3;
/** Parte das peças com relevo que ganha serra de rocha no estilo 'serra' (o resto ganha morro), sem `Theme.relief.peaks`. */
const PEAK_SHARE = 0.55;
/** Peso da espécie de beira de mata (`forest[].rim`) na franja e no miolo. */
const RIM_FRINGE = 5, RIM_CORE = 0.12;
/** Folga mínima da água e da via para as árvores do morro com arvoredo (`Theme.relief.knoll.trees`). */
const GROVE_BANK = 0.07;
/** O arvoredo do morro fica a esta folga da planta das casas (`GROVE_WALL`) e a este meio lado do marco, do poço e das outras construções (`GROVE_MARK`). */
const GROVE_WALL = 0.03, GROVE_MARK = 0.1;
const GROVE_SOLID = /^(landmark|well($|:)|mill($|:)|farm:|barn$|gate|special:|syn:)/;
/** Chance de um arbusto de frutas por setor de prado (nos temas com `berry`). */
const BERRY_CHANCE = 0.06;
const LANDMARK_SCALE = 1.25;
const LUSH = new THREE.Color('#5fa83a');

interface Path {
  pts: V2[];
  hw: number;
  /** Meia-largura em cada ponto (rios de largura variável); sem isso, vale `hw`. */
  hws?: number[];
}

function bezier(a: V2, c: V2, b: V2, n: number): V2[] {
  const out: V2[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
  }
  return out;
}

function line(a: V2, b: V2, n: number): V2[] {
  const out: V2[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

/** Peso de cada terreno ao escolher para que lado a via se curva: ela foge da vila e da mata. */
const CROWD: Record<number, number> = { [T.Grass]: 0, [T.Field]: 1, [T.Forest]: 2, [T.Village]: 3, [T.Water]: 3, [T.Rail]: 3 };

/**
 * Traçado da via entre as bordas a e b, em coordenadas locais. Nas duas pontas a via sai
 * no meio da borda e perpendicular a ela, então emenda com a vizinha sem quebra. Entre bordas
 * vizinhas e a 120° é um arco de círculo (com raio sorteado em ±15%); entre bordas opostas,
 * em vez da reta, um arco que se desvia para o lado mais aberto (prado, plantação) ou, se os
 * dois lados pesam igual, um S (`straight` mantém a reta: a plataforma da peça estação é reta).
 * Não gasta o rng da peça: o Life refaz o mesmo traçado para os
 * trens. A ordem (a, b) só inverte o sentido dos pontos.
 */
export function railCurve(edges: readonly T[], seed: number, a: number, b: number, straight = false, n = 20): V2[] {
  if (a > b) return railCurve(edges, seed, b, a, straight, n).reverse();
  const rng = mulberry32(((seed ^ 0x2c1b3c6d) + a * 7 + b * 131) >>> 0);
  const A = edgeMid(a), B = edgeMid(b);
  const sep = Math.min(b - a, 6 - (b - a));
  const out: V2[] = [];
  if (sep < 3) {
    // Alça do arco cúbico: 4/3·tan(θ/4)·raio, com θ = 120° (raio 0,5) ou 60° (raio 1,5).
    const h = (sep === 1 ? 0.385 : 0.536) * randRange(rng, 0.85, 1.15);
    const k = 1 - h / INR;
    const c1: V2 = [A[0] * k, A[1] * k], c2: V2 = [B[0] * k, B[1] * k];
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      const w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
      out.push([w0 * A[0] + w1 * c1[0] + w2 * c2[0] + w3 * B[0], w0 * A[1] + w1 * c1[1] + w2 * c2[1] + w3 * B[1]]);
    }
    return out;
  }
  // Bordas opostas: lado 1 são os setores a+1 e a+2; a normal (nx, nz) aponta para ele.
  let nx = -(B[1] - A[1]), nz = B[0] - A[0];
  const l = Math.hypot(nx, nz);
  nx /= l;
  nz /= l;
  const [sx, sz] = edgeMid(a + 1);
  if (nx * sx + nz * sz < 0) {
    nx = -nx;
    nz = -nz;
  }
  const side1 = CROWD[edges[(a + 1) % 6]] + CROWD[edges[(a + 2) % 6]];
  const side2 = CROWD[edges[(a + 4) % 6]] + CROWD[edges[(a + 5) % 6]];
  const amp = straight ? 0 : randRange(rng, 0.12, 0.2);
  const sign = side1 === side2 ? (rng() < 0.5 ? -1 : 1) : side1 < side2 ? 1 : -1;
  const s = side1 === side2 && rng() < 0.6;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const sp = Math.sin(Math.PI * t);
    // sen²: derivada nula nas pontas (sai perpendicular à borda).
    const f = sign * amp * (s ? 1.3 * Math.sin(2 * Math.PI * t) * sp : sp * sp);
    out.push([A[0] + (B[0] - A[0]) * t + nx * f, A[1] + (B[1] - A[1]) * t + nz * f]);
  }
  return out;
}

/** Vias da peça: uma curva entre duas bordas; com 3 ou mais, um triângulo de curvas (como uma
 * triangular de manobra) ligando cada borda à seguinte; com uma só, reta até a estação. */
export function railPaths(edges: readonly T[], seed: number, straight = false): { paths: Path[]; idx: number[] } {
  const idx: number[] = [];
  for (let i = 0; i < 6; i++) if (edges[i] === T.Rail) idx.push(i);
  if (idx.length < 2) return { paths: idx.map((i) => ({ pts: line(edgeMid(i), [0, 0], 8), hw: ROAD_HW })), idx };
  const pairs = idx.length === 2 ? [[idx[0], idx[1]]] : idx.map((i, j) => [i, idx[(j + 1) % idx.length]]);
  return { paths: pairs.map(([a, b]) => ({ pts: railCurve(edges, seed, a, b, straight), hw: ROAD_HW })), idx };
}

function nearestOnPaths(x: number, z: number, paths: Path[]) {
  let best = { d: Infinity, p: [0, 0] as V2, t: [1, 0] as V2, hw: 0 };
  for (const p of paths) {
    for (let k = 0; k < p.pts.length - 1; k++) {
      const [ax, az] = p.pts[k];
      const [bx, bz] = p.pts[k + 1];
      const dx = bx - ax, dz = bz - az;
      const len2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
      const px = ax + dx * t, pz = az + dz * t;
      const hw = p.hws ? p.hws[k] + (p.hws[k + 1] - p.hws[k]) * t : p.hw;
      const d = Math.hypot(x - px, z - pz) - hw;
      if (d < best.d) {
        const l = Math.sqrt(len2);
        best = { d, p: [px, pz], t: [dx / l, dz / l], hw };
      }
    }
  }
  return best;
}

/**
 * Ponto da via mais perto de (x, z) que deixa `away` de distância de `gate`, na mesma beira. A parada cresce para os dois lados dela
 * e entrava no pilar do portal. Só das coordenadas, sem sorteio; `null` quando a beira não tem lugar.
 */
function besideGate(x: number, z: number, paths: Path[], gate: V2, away: number, out: number) {
  const n = nearestOnPaths(x, z, paths), side = (p: V2, t: V2) => (x - p[0]) * -t[1] + (z - p[1]) * t[0];
  if (Math.hypot(n.p[0] - gate[0], n.p[1] - gate[1]) >= away) return n;
  let best: typeof n | null = null, bd = Infinity;
  for (const path of paths) for (let k = 0; k < path.pts.length - 1; k++) for (let u = 0; u < 4; u++) {
    const [ax, az] = path.pts[k], [bx, bz] = path.pts[k + 1], l = Math.hypot(bx - ax, bz - az);
    if (l < 1e-6) continue;
    const p: V2 = [ax + ((bx - ax) * u) / 4, az + ((bz - az) * u) / 4], t: V2 = [(bx - ax) / l, (bz - az) / l], d = Math.hypot(p[0] - n.p[0], p[1] - n.p[1]);
    if (d >= bd || Math.hypot(p[0] - gate[0], p[1] - gate[1]) < away) continue;
    const s = Math.sign(side(p, t)) || 1, q: V2 = [p[0] - t[1] * s * (path.hw + out), p[1] + t[0] * s * (path.hw + out)];
    // Na curva fechada e no cruzamento, a beira de um trecho cai em cima do outro: confere o meio e as duas pontas do eixo dela (a quina da frente ainda pode passar uns 0,04 da beira).
    if ([-0.15, 0, 0.15].some((k) => nearestOnPaths(q[0] + t[0] * k, q[1] + t[1] * k, paths).d < (k ? 0.015 : out * 0.8))) continue;
    bd = d;
    best = { d: n.d, p, t, hw: path.hw };
  }
  return best;
}

/**
 * Onde o moinho d'água da interação fica: a margem do rio mais perto do ponto (x, z) do setor. A casa encosta na margem, com a parede
 * da roda (+x local) para a água, e a roda (eixo ao longo da normal da margem, plano paralelo à correnteza) fica entre a parede e a
 * água, meio dentro dela. `null` quando a casa não cabe na peça. Tudo das coordenadas, sem sorteio.
 */
function waterMillSpot(x: number, z: number, paths: Path[], s: number, field: { e: (x: number, z: number) => number } | null) {
  const n = nearestOnPaths(x, z, paths);
  let nx = x - n.p[0], nz = z - n.p[1];
  const l = Math.hypot(nx, nz);
  if (l < 1e-3) { nx = -n.t[1]; nz = n.t[0]; } else { nx /= l; nz /= l; }
  // A margem desenhada (o campo da água) não coincide com a meia largura do leito: a roda procura a linha d'água de verdade
  // (`shoreFrom`, cuja normal aponta para a água) e fica com o centro um pouco dentro dela; sem campo, vale a meia largura.
  let wx = n.p[0] + nx * (n.hw - 0.01), wz = n.p[1] + nz * (n.hw - 0.01);
  const sh = field ? shoreFrom(field, wx, wz) : null;
  if (sh && Math.hypot(sh.x - wx, sh.z - wz) < 0.2) {
    nx = -sh.nx;
    nz = -sh.nz;
    wx = sh.x - nx * 0.022;
    wz = sh.z - nz * 0.022;
  }
  const hx = wx + nx * 0.068 * s, hz = wz + nz * 0.068 * s; // centro da casa, terra adentro
  if (Math.hypot(hx, hz) > INR - 0.13) return null;
  // +z local (a porta) corre ao longo da margem.
  const ry = yawTo(-nx, -nz);
  return { hx, hz, wx, wz, ry, tx: -nz, tz: nx };
}

const distToPaths = (x: number, z: number, paths: Path[]) => nearestOnPaths(x, z, paths).d;

/**
 * Completa o sentido da correnteza nas bordas de rio sem vizinho conhecido (0). Se a água
 * já entra por alguma borda, as demais são saídas, e vice-versa. Sem nada conhecido:
 * rio de 2 bordas entra pela de menor índice; lago recebe a água; junção de 3+ é uma
 * confluência (sai pela de menor índice). Usada pelo World (com os vizinhos) e pela pilha.
 */
export function resolveFlow(edges: readonly T[], known?: readonly number[]): number[] {
  const out = [0, 0, 0, 0, 0, 0];
  const idx: number[] = [];
  for (let i = 0; i < 6; i++) if (edges[i] === T.Water) idx.push(i);
  if (!idx.length) return out;
  let ins = 0, outs = 0;
  for (const i of idx) {
    const k = known?.[i] ?? 0;
    out[i] = k;
    if (k < 0) ins++;
    else if (k > 0) outs++;
  }
  const fill = ins ? 1 : outs ? -1 : 0;
  idx.forEach((i, j) => {
    if (out[i]) return;
    if (fill) out[i] = fill;
    else if (idx.length === 1) out[i] = -1;
    else if (idx.length === 2) out[i] = j === 0 ? -1 : 1;
    else out[i] = j === 0 ? 1 : -1;
  });
  return out;
}

/**
 * Ponto do caminho mais perto da margem: d é a distância até a linha d'água (negativa dentro),
 * com o parâmetro t (0 no início, 1 no fim) e a tangente.
 */
function nearestParam(x: number, z: number, p: Path) {
  const pts = p.pts;
  let bd = Infinity, bt = 0, btx = 1, btz = 0;
  const n = pts.length - 1;
  for (let k = 0; k < n; k++) {
    const a = pts[k], b = pts[k + 1];
    const ax = a[0], az = a[1];
    const dx = b[0] - ax, dz = b[1] - az;
    const len2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
    const hw = p.hws ? p.hws[k] + (p.hws[k + 1] - p.hws[k]) * u : p.hw;
    const d = Math.hypot(x - ax - dx * u, z - az - dz * u) - hw;
    if (d < bd) {
      const l = Math.sqrt(len2);
      bd = d;
      bt = (k + u) / n;
      btx = dx / l;
      btz = dz / l;
    }
  }
  return { d: bd, t: bt, tx: btx, tz: btz };
}
/** Faixa em volta da rocha em que a mata cresce baixa (no molde do kit). */
const CLEARING = 0.3;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Ruído de valor em (x, z), determinístico pela semente (sem Math.random): 0..1, célula ~0,3. */
function bNoise(seed: number, x: number, z: number): number {
  const h = (ix: number, iz: number) => {
    let n = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed | 0, 2246822519)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const fx = Math.floor(x / 0.3), fz = Math.floor(z / 0.3);
  const u = x / 0.3 - fx, v = z / 0.3 - fz;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const a = h(fx, fz) + (h(fx + 1, fz) - h(fx, fz)) * su;
  const b = h(fx, fz + 1) + (h(fx + 1, fz + 1) - h(fx, fz + 1)) * su;
  return a + (b - a) * sv;
}

/** Distância de (x, z) à aresta mais próxima do polígono. */
function polyEdgeDist(x: number, z: number, pts: V2[]) {
  let best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    const dx = xj - xi, dz = zj - zi;
    const t = Math.max(0, Math.min(1, ((x - xi) * dx + (z - zi) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - xi - dx * t, z - zi - dz * t));
  }
  return best;
}

/**
 * Lavoura (docs/propostas/lavoura/, escolha do Roger em 01/12/2026: "campo grande"): a lavoura de cada peça é uma só, uma
 * cultura com as fileiras numa direção, repartida em células de Voronoi coladas que cobrem os setores de plantação inteiros. O
 * contorno é arredondado (Chaikin) e o limite com os outros terrenos sai de sementes que bloqueiam (setores vizinhos, rio,
 * estrada), não da fatia do hexágono; o chão da lavoura toma a cor da cultura.
 * Só aparência (gerador à parte, `seed ^ LAV_SEED`).
 *
 * A peça toma a cultura do campo a que se une (`core/cropKin.ts`, pedido do Roger em 26/12/2026): `BuildOpts.cropSeed` é a semente que
 * decide a cultura, e só ela; o resto da peça segue a semente da peça.
 */
/**
 * Chão da lavoura contínuo: no campo grande a célula simples não desenha o próprio remendo, fica o chão do setor (já na cor da
 * cultura, com as fileiras). O leque de triângulos grandes, levantado um a um pelo `drape`, saía das Encostas em polígonos
 * escuros de beira reta, e a ponta dele sobrava como um triângulo solto na beira do rio. `?arte=base` volta às células desenhadas.
 */
export const CHAO_CAMPO = { continuo: true };
/** Sebe do chá: o trecho mede `TEA_ROW_LEN` e é esticado até o passo mais a sobra que o emenda ao próximo. */
const TEA_ROW_OVER = 1.55;
/** Arrozal alagado no campo grande (Theme.paddyFields): quanto as mudas se abrem (passo e fileira) e o tamanho delas, para a água aparecer. */
const PADDY_OPEN = 1.25, PADDY_SEEDLING = 0.85;
/** Lago congelado com o gelo no chão (Theme.iceFields): distância dos buracos à tenda e do pescador ao buraco (a ponta da vara de `folk:rod`). */
const ICE_HOLE_NEAR = 0.15, ICE_ROD = 0.062;
/** Divisões de cada triângulo do leque do talhão de gelo (ver o laço das parcelas). */
const ICE_GRID = 3;
/** Largura da margem do lago (o raso turquesa e o banco de neve), da beira para dentro. */
const ICE_SHORE = 0.2;
/** Faixa, da borda com outro lago para dentro, em que a margem passa a depender só da borda. */
const ICE_JOIN = 0.45;
/** Altura do dique (relief.style 'dique') sobre a do morro: com 0,2 ele era quase um decalque, e na neve lia como uma película. */
const DIKE_TALL = 0.28;
/** Afastamento das plantas nas células do campo (fileira e passo), contra a parcela de antes: o campo cobre a lavoura inteira,
 *  e sem o corte a peça de plantação ganhava ~20% de triângulos. As plantas crescem um pouco para o campo não ralear. */
const CAMPO_SPREAD = 1.3, CAMPO_GROW = 1.12;
/** O mesmo afastamento na seara (`CropLayout.dense`): o trigal se vê fechado, de cima e de lado. */
const SEARA_SPREAD = 1.2;
/** Chão livre de trigo em volta do que nasce depois dele: dentro do campo e na faixa da divisa. */
const SEARA_ROOM: [RegExp, number, number][] = [
  [/^wall:/, 0.07, 0.17], [/^(shed|well|barn|silo|station|terminus|depot|site:|special:)/, 0.07, 0.13], [/^(mureta|fence)/, 0.03, 0.06], [/^(flower|bush|tree:)/, 0, 0.045],
];
const LAV_SEED = 0x1a7c01;
/** `sharp`: o mesmo contorno com os cantos de dentro da lavoura vivos (só os que dão para fora arredondados), para os talhões
 * de arrozal se encostarem sem o buraco que o arredondado abre onde três células se encontram. */
interface LavCell { pts: V2[]; sector: number; crop: CropKind; out: boolean[]; sharp: V2[] }

/** Recorta o polígono convexo `poly` pelo semiplano n·p ≤ c (Sutherland-Hodgman), marcando a aresta nova com `tag`. */
function clipHalf(poly: V2[], tags: boolean[], nx: number, nz: number, c: number, tag: boolean): { pts: V2[]; tags: boolean[] } {
  const pts: V2[] = [], out: boolean[] = [];
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k], b = poly[(k + 1) % poly.length];
    const da = a[0] * nx + a[1] * nz - c, db = b[0] * nx + b[1] * nz - c;
    if (da <= 0) {
      pts.push(a);
      out.push(db <= 0 ? tags[k] : tags[k]);
    }
    if ((da <= 0) !== (db <= 0)) {
      const t = da / (da - db);
      pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      out.push(da <= 0 ? tag : tags[k]);
    }
  }
  return { pts, tags: out };
}

/** Chaikin: arredonda o polígono (cada vértice vira dois, a 1/4 e 3/4 das arestas). `tags` acompanha as arestas. */
function chaikin(pts: V2[], tags: boolean[], n: number): { pts: V2[]; tags: boolean[] } {
  for (let it = 0; it < n; it++) {
    const np: V2[] = [], nt: boolean[] = [];
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k], b = pts[(k + 1) % pts.length];
      np.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      nt.push(tags[k], tags[k] || tags[(k + 1) % pts.length]);
    }
    pts = np;
    tags = nt;
  }
  return { pts, tags };
}

/** Chaikin que só arredonda o canto que toca uma aresta marcada (a que dá para fora da lavoura): o canto entre arestas de
 * dentro fica vivo, e as células vizinhas, que o dividem, continuam encostadas. */
function chaikinOut(pts: V2[], tags: boolean[], n: number): V2[] {
  for (let it = 0; it < n; it++) {
    const np: V2[] = [], nt: boolean[] = [];
    const m = pts.length;
    for (let k = 0; k < m; k++) {
      const a = pts[k], b = pts[(k + 1) % m];
      const sharpA = !tags[(k + m - 1) % m] && !tags[k], sharpB = !tags[k] && !tags[(k + 1) % m];
      np.push(sharpA ? a : [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      nt.push(tags[k]);
      if (!sharpB) {
        np.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
        nt.push(tags[k] || tags[(k + 1) % m]);
      }
    }
    pts = np;
    tags = nt;
  }
  return pts;
}

/**
 * Células da lavoura da peça: duas sementes de plantação em cada setor de plantação (uma sempre perto do meio
 * da borda, para a borda ler como plantação), sementes que bloqueiam nos outros setores, no meio (se a lavoura não cerca a
 * peça) e ao longo de rio e estrada. Cada semente de plantação vira o recorte do hexágono pelos bissetores, recuado do
 * carreiro (entre plantações) ou da margem (contra o resto), e arredondado. `out[k]` marca as arestas que dão para fora da lavoura.
 */
function lavouraCells(edges: readonly T[], seed: number, crops: readonly CropKind[], paths: Path[], wet: (x: number, z: number) => boolean): LavCell[][] {
  const r = mulberry32((seed ^ LAV_SEED) >>> 0);
  const kinds = crops.map((c) => [c, c.weight] as const);
  const one = weighted(r, kinds);
  type S = { x: number; z: number; field: boolean; sector: number };
  const seeds: S[] = [];
  const fields = edges.filter((e) => e === T.Field).length;
  for (let s = 0; s < 6; s++) {
    const [ax, az] = corner(s), [bx, bz] = corner((s + 1) % 6), [mx, mz] = edgeMid(s);
    const field = edges[s] === T.Field;
    // Perto do meio da borda: o encaixe tem de ler.
    const f = field ? 0.8 + r() * 0.08 : 0.82;
    seeds.push({ x: mx * f + (r() - 0.5) * 0.08 * -mz, z: mz * f + (r() - 0.5) * 0.08 * mx, field, sector: s });
    const want = field ? 1 : 2;
    for (let k = 0, tries = 0; k < want && tries < 30; tries++) {
      let u = r(), v = r();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const x = u * ax + v * bx, z = u * az + v * bz;
      if (Math.hypot(x, z) < (field ? 0.2 : 0.3)) continue;
      if (seeds.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (field ? 0.22 : 0.3) ** 2)) continue;
      seeds.push({ x, z, field, sector: s });
      k++;
    }
  }
  if (fields < 6) seeds.push({ x: 0, z: 0, field: false, sector: -1 });
  // Rio e estrada: uma fileira de sementes que bloqueiam (a lavoura para na margem).
  for (const p of paths)
    for (let k = 0; k < p.pts.length - 1; k++) {
      const [ax, az] = p.pts[k], [bx, bz] = p.pts[k + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.06));
      for (let t = 0; t < n; t++) seeds.push({ x: ax + ((bx - ax) * t) / n, z: az + ((bz - az) * t) / n, field: false, sector: -1 });
    }
  // Água (leito do rio e lago, com a margem): uma grade de sementes que bloqueiam, porque o lago não é caminho.
  // Só nos setores de plantação e nos vizinhos deles (o resto não toca célula nenhuma): a conta da água é a parte cara.
  const near = edges.map((e, k) => e === T.Field || edges[(k + 1) % 6] === T.Field || edges[(k + 5) % 6] === T.Field);
  const mids = [0, 1, 2, 3, 4, 5].map(edgeMid);
  for (let x = -1; x <= 1; x += 0.06)
    for (let z = -INR; z <= INR; z += 0.06) {
      let best = 0, bd = -Infinity;
      for (let k = 0; k < 6; k++) {
        const d = x * mids[k][0] + z * mids[k][1];
        if (d > bd) [bd, best] = [d, k];
      }
      if (bd <= INR * INR && near[best] && wet(x, z)) seeds.push({ x, z, field: false, sector: -1 });
    }
  const hex: V2[] = [];
  for (let k = 0; k < 6; k++) {
    const [x, z] = corner(k);
    hex.push([x, z]);
  }
  // As células de plantação se encostam (sem carreiro); contra os outros terrenos, uma margem.
  const baulk = 0, margin = 0.05;
  const out: LavCell[][] = [[], [], [], [], [], []];
  for (const s of seeds) {
    if (!s.field) continue;
    let poly = hex, tags = hex.map(() => false);
    // Recuo da borda da peça: a vizinha também recua, e o carreiro da emenda fica igual ao de dentro.
    for (let k = 0; k < 6; k++) {
      const [mx, mz] = edgeMid(k);
      const c = clipHalf(poly, tags, mx / INR, mz / INR, INR - (edges[k] === T.Field ? baulk + 0.006 : margin), edges[k] !== T.Field);
      poly = c.pts;
      tags = c.tags;
    }
    for (const o of seeds) {
      if (o === s) continue;
      const dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz);
      if (d < 1e-6) continue;
      const nx = dx / d, nz = dz / d;
      const mid = ((s.x + o.x) / 2) * nx + ((s.z + o.z) / 2) * nz;
      const c = clipHalf(poly, tags, nx, nz, mid - (o.field ? baulk : margin), !o.field);
      poly = c.pts;
      tags = c.tags;
      if (poly.length < 3) break;
    }
    if (poly.length < 3) continue;
    const ch = chaikin(poly, tags, 2);
    out[s.sector].push({ pts: ch.pts, sector: s.sector, crop: one, out: ch.tags, sharp: chaikinOut(poly, tags, 2) });
  }
  return out;
}

/** Como `polyEdgeDist`, só nas arestas marcadas (as que dão para fora da lavoura); sem nenhuma, longe. */
function polyEdgeDistOut(x: number, z: number, pts: V2[], out: boolean[]) {
  let best = 1;
  for (let i = 0; i < pts.length; i++) {
    if (!out[i]) continue;
    const [xi, zi] = pts[i], [xj, zj] = pts[(i + 1) % pts.length];
    const dx = xj - xi, dz = zj - zi;
    const t = Math.max(0, Math.min(1, ((x - xi) * dx + (z - zi) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - xi - dx * t, z - zi - dz * t));
  }
  return best;
}

interface WaterShape {
  /** Bordas de água. */
  idx: number[];
  /** Meia-largura preferida em cada borda (0 onde não há água). */
  widths: number[];
  /** Lago da peça (centro e raio), ou null quando a água é só rio. */
  lake: { x: number; z: number; r: number } | null;
}

/**
 * Forma da água pela semente, com um gerador à parte (não mexe no resto da decoração):
 * se a peça tem lago e a meia-largura de cada borda. Água num trecho só de bordas vizinhas
 * vira lago quase sempre, com bocas largas que emendam com os lagos ao lado; rio que passa
 * de um lado a outro às vezes atravessa um lago no meio da peça. O World troca a largura
 * das bordas que encostam numa peça já colocada pela dela (`BuildOpts.widths`).
 */
export function waterShape(edges: readonly T[], seed: number): WaterShape {
  const idx: number[] = [];
  for (let i = 0; i < 6; i++) if (edges[i] === T.Water) idx.push(i);
  const widths = [0, 0, 0, 0, 0, 0];
  const n = idx.length;
  if (!n) return { idx, widths, lake: null };
  const r = mulberry32(seed ^ 0x1a6e5);
  const runs = idx.filter((i) => edges[(i + 5) % 6] !== T.Water).length;
  const bay = n >= 2 && runs === 1;
  const roll = r();
  let lake: WaterShape['lake'] = null;
  if (n === 1) lake = { x: 0, z: 0, r: LAKE_R };
  else if (bay ? n >= 3 || roll < 0.65 : roll < (n === 2 ? 0.22 : 0.35)) {
    let x = 0, z = 0;
    if (bay) {
      for (const i of idx) {
        const [mx, mz] = edgeMid(i);
        x += mx / n;
        z += mz / n;
      }
      x *= 0.45;
      z *= 0.45;
    }
    lake = { x, z, r: bay ? [0, 0, 0.4, 0.48, 0.54, 0.58][n] + r() * 0.06 : 0.34 + r() * 0.08 };
  }
  for (const i of idx) widths[i] = lake && bay ? LAKE_MOUTH : weighted(r, RIVER_WIDTHS);
  return { idx, widths, lake };
}

/**
 * Meandro: desloca o rio de lado por um ruído de baixa frequência (gerador à parte, derivado da
 * semente). O envelope sin² zera o deslocamento e a inclinação nas duas pontas, então a posição
 * do rio na borda não muda e a emenda com a peça vizinha continua casando. A amplitude é limitada
 * para o raio da curva ficar maior que a largura do rio (sem dobra nem estrangulamento).
 */
function meander(pts: V2[], seed: number): V2[] {
  const r = mulberry32(seed ^ 0x3ea4d);
  const n = pts.length - 1;
  const f1 = 0.9 + r() * 0.5, f2 = 1.8 + r() * 0.8;
  const p1 = r() * 6.3, p2 = r() * 6.3;
  const a1 = (0.15 + r() * 0.1) * (r() < 0.5 ? 1 : -1), a2 = 0.05 + r() * 0.04;
  const off = pts.map((_, k) => {
    const t = k / n;
    const env = Math.sin(Math.PI * t) ** 2;
    return env * (a1 * Math.sin(2 * Math.PI * f1 * t + p1) + a2 * Math.sin(2 * Math.PI * f2 * t + p2));
  });
  return pts.map(([x, z], k) => {
    const [ax, az] = pts[Math.max(0, k - 1)], [bx, bz] = pts[Math.min(n, k + 1)];
    const l = Math.hypot(bx - ax, bz - az) || 1;
    return [x - ((bz - az) / l) * off[k], z + ((bx - ax) / l) * off[k]] as V2;
  });
}

/** Caminhos da água: rio de 2 bordas em curva; lago, nascente e junção com raios até o meio. */
function waterPaths(shape: WaterShape, widths: readonly number[], seed: number): Path[] {
  const { idx, lake } = shape;
  const r = mulberry32(seed ^ 0x77a1);
  if (idx.length === 2 && !lake) {
    const [a, b] = idx;
    const pts = meander(bezier(edgeMid(a), [0, 0], edgeMid(b), 24), seed);
    // Remanso ou estreito no meio da peça: a largura das bordas fica igual à da vizinha.
    const bulge = -0.25 + r() * 0.7;
    const hws = pts.map((_, k) => {
      const t = k / (pts.length - 1);
      return Math.max(0.1, (widths[a] + (widths[b] - widths[a]) * smooth(0, 1, t)) * (1 + bulge * Math.sin(Math.PI * t)));
    });
    return [{ pts, hw: widths[a], hws }];
  }
  const cx = lake ? lake.x : 0, cz = lake ? lake.z : 0;
  const inner = lake ? lake.r * 0.8 : Math.max(...widths) * 1.05;
  return idx.map((i) => {
    const pts = line(edgeMid(i), [cx, cz], 10);
    const hws = pts.map((_, k) => {
      const t = k / (pts.length - 1);
      return widths[i] + (Math.max(widths[i], inner) - widths[i]) * smooth(0.15, 1, t);
    });
    return { pts, hw: widths[i], hws };
  });
}

/**
 * Distância até a água da peça no ponto local (x, z) da orientação de origem, negativa dentro dela: o mesmo campo que o `buildTile`
 * usa para a margem. Null sem água. O `World` mede com ela o canto molhado do relevo suave (`wetCorners`).
 */
export function waterReach(edges: readonly T[], seed: number, widths?: readonly number[], special?: TileDef['special']): ((x: number, z: number) => number) | null {
  const shape = waterShape(edges, seed);
  if (!shape.idx.length) return null;
  if (special === 'watermill') shape.lake = null;
  const w = shape.widths.map((v, i) => (v > 0 ? (widths?.[i] || v) : 0));
  return waterField(shape, waterPaths(shape, w, seed), w, [], seed, widths?.slice(6)).reach;
}

/** Eixo navegável da mesma curva usada para escavar o canal. Bordas na orientação de origem; -1 é o centro do lago. */
export function riverAxis(def: TileDef, all: readonly number[], a: number, b: number): V2[] {
  const widths = all.slice(0, 6);
  const shape = waterShape(def.edges, def.seed);
  if (def.special === 'watermill') shape.lake = null;
  const paths = waterPaths(shape, widths, def.seed);
  if (shape.idx.length === 2 && !shape.lake) {
    const pts = paths[0].pts;
    if (a < 0 || b < 0) {
      const from = a < 0 ? b : a;
      const mid = pts.length >> 1;
      const half = from === shape.idx[0] ? pts.slice(0, mid + 1) : pts.slice(mid).reverse();
      return a < 0 ? half.reverse() : half;
    }
    return a === shape.idx[0] ? pts : pts.slice().reverse();
  }
  const from = a < 0 ? [] : paths[shape.idx.indexOf(a)].pts;
  const to = b < 0 ? [] : paths[shape.idx.indexOf(b)].pts;
  const line = [...from, ...to.slice(0, from.length ? -1 : undefined).reverse()];
  if (!shape.lake) return line;
  const field = waterField(shape, paths, widths, [], def.seed);
  if (!field.islet) return line;
  const wet = ([x, z]: V2) => field.ground(x, z) < WATER_Y - 0.012;
  const segment = (p: V2, q: V2) => {
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const steps = Math.ceil(length / 0.035);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (!wet([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])) return Infinity;
    }
    return length;
  };
  if (line.every((p, i) => wet(p) && (!i || Number.isFinite(segment(line[i - 1], p))))) return line;

  // A ilhota é terra até dentro de um lago largo. Procura uma passagem com folga em volta da margem dela.
  const { x, z, r } = field.islet;
  const ring: V2[] = [];
  for (let i = 0; i < 16; i++) {
    const angle = (i * Math.PI) / 8;
    const radius = r * 1.35 + 0.045;
    const p: V2 = [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius];
    if (wet(p)) ring.push(p);
  }
  if (!ring.length) return [];
  const nearest = (p: V2) => ring.reduce((best, q) =>
    Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(best[0] - p[0], best[1] - p[1]) ? q : best);
  const start = wet(line[0]) ? line[0] : nearest(line[0]);
  const end = wet(line[line.length - 1]) ? line[line.length - 1] : nearest(line[line.length - 1]);
  const nodes = [start, end, ...ring];
  const dist = nodes.map((_, i) => i ? Infinity : 0);
  const parent = nodes.map(() => -1);
  const pending = new Set(nodes.map((_, i) => i));
  while (pending.size) {
    let u = -1;
    for (const i of pending) if (u < 0 || dist[i] < dist[u]) u = i;
    if (!Number.isFinite(dist[u])) break;
    if (u === 1) {
      const out: V2[] = [];
      for (let i = u; i >= 0; i = parent[i]) out.push(nodes[i]);
      return out.reverse();
    }
    pending.delete(u);
    for (const v of pending) {
      const d = dist[u] + segment(nodes[u], nodes[v]);
      if (d < dist[v]) {
        dist[v] = d;
        parent[v] = u;
      }
    }
  }
  return [];
}

/**
 * Campo da água de uma peça: distância assinada até a linha d'água nominal (negativa
 * dentro do rio), perfil do leito e correnteza. Junto a cada borda o campo vira o perfil
 * da própria borda (só a largura dela), então peças vizinhas concordam na emenda.
 */
function waterField(shape: WaterShape, paths: Path[], widths: readonly number[], flow: readonly number[], seed: number, drowned: readonly number[] = []) {
  const { idx, lake } = shape;
  const n = idx.length;
  // Cantos alagados (`BuildOpts.widths`, posições 6 a 11): o rio passa por cima do canto entre as bordas `i` e `i + 1`.
  const wells = drowned.flatMap((v, i) => (v ? [i] : []));
  const junction = n >= 3 && !lake ? Math.max(...widths) * 1.05 : 0;
  // Margem orgânica: ondula no interior da peça; lagos ganham lóbulos.
  const r = mulberry32(seed ^ 0x51ed);
  const o = [r() * 6.3, r() * 6.3, r() * 6.3, r() * 6.3, r() * 6.3, r() * 6.3];
  // Enseadas e ilhota do lago: gerador à parte, que não mexe nas demais ondulações.
  const rl = mulberry32(seed ^ 0x6c4b7);
  const inlets: { a: number; w: number; k: number }[] = [];
  let islet: { x: number; z: number; r: number } | null = null;
  if (lake) {
    const nb = lake.r > 0.33 ? 1 + (rl() < 0.5 ? 1 : 0) : rl() < 0.6 ? 1 : 0;
    for (let k = 0; k < nb; k++) inlets.push({ a: rl() * 6.283, w: 0.3 + rl() * 0.2, k: 0.3 + rl() * 0.25 });
    // Só em lago grande, longe das bocas (que emendam com os vizinhos), e em 1 de cada 3.
    if (lake.r >= 0.38 && n >= 2 && rl() < 0.34) {
      const ia = rl() * 6.283, off = lake.r * (0.1 + rl() * 0.2);
      islet = { x: lake.x + Math.cos(ia) * off, z: lake.z + Math.sin(ia) * off, r: 0.13 + rl() * 0.05 };
    }
  }
  const wiggle = (x: number, z: number) => {
    const w = Math.sin(x * 9.1 + o[0]) * Math.sin(z * 8.3 + o[1]) + Math.sin((x - z) * 15.7 + o[2]) * 0.45 + Math.sin((x + z) * 23 + o[3]) * 0.2;
    return w * 0.026;
  };
  const interior = (x: number, z: number) => {
    let d = Infinity;
    for (const p of paths) d = Math.min(d, nearestParam(x, z, p).d);
    // Antes do lago, para a língua não cortar a ilhota arborizada dele.
    for (const i of wells) {
      // Do miolo até o canto, uma língua de água larga: sem ela sobrava uma meia-lua de terra entre a faixa da emenda e o rio.
      const a = (Math.PI / 3) * (i + 1), u = Math.max(0.35, Math.min(1, x * Math.cos(a) + z * Math.sin(a)));
      d = Math.min(d, Math.hypot(x - Math.cos(a) * u, z - Math.sin(a) * u) - 0.24);
    }
    if (lake) {
      const a = Math.atan2(z - lake.z, x - lake.x);
      const lobes = 1 + 0.1 * Math.sin(3 * a + o[4]) + 0.06 * Math.sin(5 * a + o[5]);
      // Enseadas: uma ou duas línguas de água que avançam além do lóbulo, com a ponta arredondada.
      let bays = 0;
      for (const b of inlets) bays += b.k * Math.exp(-((Math.atan2(Math.sin(a - b.a), Math.cos(a - b.a)) / b.w) ** 2));
      d = Math.min(d, Math.hypot(x - lake.x, z - lake.z) - Math.min(lake.r * (lobes + bays), INR - 0.1));
      // Ilhota: terra firme dentro do lago, de contorno irregular.
      if (islet) {
        const ia = Math.atan2(z - islet.z, x - islet.x);
        d = Math.max(d, islet.r * (1 + 0.18 * Math.sin(3 * ia + o[2]) + 0.1 * Math.sin(2 * ia + o[3])) - Math.hypot(x - islet.x, z - islet.z));
      }
    }
    if (junction) d = Math.min(d, Math.hypot(x, z) - junction);
    return d + wiggle(x, z);
  };
  /**
   * `open` (a margem do relevo suave, `reach`): na borda seca vale a distância de verdade até a água, em vez dos 0,3 fixos. Com eles, a
   * terra ao longo de toda borda seca de uma peça de rio, e a peça vizinha até meia casa dali, lia "água a 0,3" mesmo com o rio do outro
   * lado, ficava presa a uma beira baixa e saltava num paredão para a cota da colina.
   */
  const e0 = (x: number, z: number, open = false) => {
    // Perfil das bordas próximas, misturado pelo inverso do quadrado da distância: na borda
    // vale exatamente o perfil dela (|s| − largura, ou terra), igual ao da vizinha.
    const fi = interior(x, z);
    let A = 0, sw = 0, se = 0;
    for (let i = 0; i < 6; i++) {
      const [mx, mz] = edgeMid(i);
      const b = INR - (x * mx + z * mz) / INR;
      if (b >= SEAM_W) continue;
      const a = 1 - smooth(0, SEAM_W, b);
      const s = (z * mx - x * mz) / INR;
      // O lado de um canto alagado não sobe até a margem: a água segue rasa e contínua até o canto, com a mesma conta nas três peças.
      const well = widths[i] > 0 && drowned[s > 0 ? i : (i + 5) % 6];
      const prof = widths[i] > 0 ? (well ? (Math.abs(s) * (widths[i] - WELL_DEPTH)) / 0.5 : Math.abs(s)) - widths[i] : open ? Math.max(0.3, fi) : 0.3;
      const w = a / Math.max(b, 1e-5) ** 2;
      sw += w;
      se += w * prof;
      A = Math.max(A, a);
    }
    return A > 0 ? A * (se / sw) + (1 - A) * fi : fi;
  };
  // O mesmo ponto é pedido várias vezes seguidas (altura, cor, terraço, margem): guarda o último.
  let ex = NaN, ez = NaN, ev = 0;
  const e = (x: number, z: number) => {
    if (x === ex && z === ez) return ev;
    ev = e0(x, z);
    ex = x;
    ez = z;
    return ev;
  };
  const ground = (x: number, z: number) => {
    const d = e(x, z);
    return d >= BANK_W ? 0 : -BED_DEPTH * smooth(BANK_W, -0.05, d) - LAKE_DEEP * smooth(-0.08, -0.35, d);
  };
  /** Correnteza [fx, fz] num ponto da superfície. */
  const at = (x: number, z: number): [number, number] => {
    let best: ReturnType<typeof nearestParam> | null = null;
    let bi = 0;
    paths.forEach((p, i) => {
      const r = nearestParam(x, z, p);
      if (!best || r.d < best.d) {
        best = r;
        bi = i;
      }
    });
    const b = best as ReturnType<typeof nearestParam> | null;
    if (!b || idx.every((i) => flow[i] === 0)) return [0, 0]; // água parada: sem correnteza
    let dir = 1, speed = 1;
    if (paths.length === 1 && n === 2) {
      const sa = flow[idx[0]], sb = flow[idx[1]];
      if (sa < 0 && sb > 0) dir = 1;
      else if (sa > 0 && sb < 0) dir = -1;
      else {
        // As duas entram (encontro) ou as duas saem (nascente): a água para no meio.
        const toMid = b.t < 0.5 ? 1 : -1;
        dir = sa < 0 ? toMid : -toMid;
        speed = smooth(0, 0.45, Math.abs(b.t - 0.5) * 2);
      }
    } else {
      dir = flow[idx[bi]] < 0 ? 1 : -1; // t cresce da borda para o centro
      speed = smooth(0, 0.5, 1 - b.t);
      // No lago a água quase para.
      if (lake) speed *= 0.15 + 0.85 * smooth(lake.r * 0.4, lake.r * 1.2, Math.hypot(x - lake.x, z - lake.z));
    }
    return [b.tx * dir * speed, b.tz * dir * speed];
  };
  /**
   * Correnteza contínua: dentro da peça os braços se misturam pela distância (antes valia só o mais perto, e o sentido saltava no
   * meio do rio); junto da borda ela vira a da própria borda, reta para fora ou para dentro e parando na beira e no canto, a mesma
   * conta na peça vizinha. A água anda com ela, então onde ela saltava a renda da espuma saía cortada em linha reta na emenda.
   */
  const smoothAt = (x: number, z: number): [number, number] => {
    if (idx.every((i) => flow[i] === 0)) return [0, 0];
    let fx = 0, fz = 0;
    if (paths.length === 1) [fx, fz] = at(x, z);
    else {
      const near = paths.map((p) => nearestParam(x, z, p)), d0 = Math.min(...near.map((b) => b.d));
      let sum = 0;
      near.forEach((b, k) => {
        const w = Math.exp((d0 - b.d) / 0.08), v = w * (flow[idx[k]] < 0 ? 1 : -1) * smooth(0, 0.5, 1 - b.t);
        sum += w;
        fx += b.tx * v;
        fz += b.tz * v;
      });
      const slow = lake ? 0.15 + 0.85 * smooth(lake.r * 0.4, lake.r * 1.2, Math.hypot(x - lake.x, z - lake.z)) : 1;
      fx *= slow / sum;
      fz *= slow / sum;
    }
    let A = 0, sw = 0, ex = 0, ez = 0;
    for (let i = 0; i < 6; i++) {
      const [mx, mz] = edgeMid(i);
      const b = INR - (x * mx + z * mz) / INR;
      if (b >= FLOW_SEAM) continue;
      const a = 1 - smooth(0, FLOW_SEAM, b), w = a / Math.max(b, 1e-5) ** 2;
      const v = widths[i] > 0 ? Math.sign(flow[i]) * (1 - smooth(0.12, 0.48, Math.abs(z * mx - x * mz) / INR)) : 0;
      sw += w;
      ex += w * v * (mx / INR);
      ez += w * v * (mz / INR);
      A = Math.max(A, a);
    }
    return A > 0 ? [(A * ex) / sw + (1 - A) * fx, (A * ez) / sw + (1 - A) * fz] : [fx, fz];
  };
  return { e, reach: (x: number, z: number) => e0(x, z, true), ground, at: RIO.continuo ? smoothAt : at, islet };
}

/**
 * Superfície da água: os mesmos triângulos do leito que ficam abaixo da linha d'água,
 * achatados em WATER_Y. Assim a profundidade interpolada em cada pixel é exatamente a
 * do chão de baixo (zero na beira, onde o barranco corta a água) e a cor do leito
 * acompanha a do barranco.
 */
class WaterBuf {
  pos: number[] = [];
  flow: number[] = [];
  bed: number[] = [];
  private cache = new Map<string, [number, number]>();
  /**
   * `wet` diz se o ponto está no corpo d'água (o leito do rio, do lago ou do poço). Chão que só desce abaixo da linha d'água,
   * como a encosta de uma peça de platô a caminho da vizinha mais baixa (relevo suave), não é água: alagar esse chão punha uma
   * lâmina reta, presa à borda do hexágono, sobre um paredão azul na emenda.
   */
  constructor(private field: { at: (x: number, z: number) => [number, number] }, private wet: (x: number, z: number) => boolean = () => true) {}

  private attr(x: number, z: number) {
    const k = `${x.toFixed(4)},${z.toFixed(4)}`;
    let v = this.cache.get(k);
    if (!v) this.cache.set(k, (v = this.field.at(x, z)));
    return v;
  }

  tri(a: { p: V3; c: THREE.Color }, b: { p: V3; c: THREE.Color }, c: { p: V3; c: THREE.Color }) {
    if (Math.min(a.p[1], b.p[1], c.p[1]) > WATER_Y - 1e-4) return;
    // O mesmo vértice precisa estar no leito e abaixo da linha: a margem de um lado e a encosta que desce para a vizinha do outro
    // somavam as duas condições, e uma lasca de água aparecia no barro, longe do rio (29/12/2026).
    if (![a, b, c].some(({ p }) => p[1] <= WATER_Y - 1e-4 && this.wet(p[0], p[2]))) return;
    // Sempre virado para cima.
    const cross = (b.p[0] - a.p[0]) * (c.p[2] - a.p[2]) - (b.p[2] - a.p[2]) * (c.p[0] - a.p[0]);
    for (const v of cross > 0 ? [a, c, b] : [a, b, c]) {
      const [x, y, z] = v.p;
      const [fx, fz] = this.attr(x, z);
      // No barranco que a encosta afundou, a lâmina mergulha no chão: a água acaba na margem em vez de seguir ladeira abaixo.
      const top = y > WATER_Y || this.wet(x, z) ? WATER_Y : y - 0.02;
      this.pos.push(x, top, z);
      this.flow.push(fx, fz);
      this.bed.push(v.c.r, v.c.g, v.c.b, top - y);
    }
  }
}

function strip(buf: Buf, pts: V2[], hw: number, y: number, color: THREE.Color, sp: Splat = NO_SPLAT) {
  const L: V3[] = [];
  const R: V3[] = [];
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k];
    const a = pts[Math.max(0, k - 1)];
    const b = pts[Math.min(pts.length - 1, k + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1];
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    L.push([p[0] - tz * hw, y, p[1] + tx * hw]);
    R.push([p[0] + tz * hw, y, p[1] - tx * hw]);
  }
  for (let k = 0; k < pts.length - 1; k++) buf.quad(L[k], R[k], R[k + 1], L[k + 1], color, color, color, color, UP, sp);
}

function disc(buf: Buf, cx: number, cz: number, r: number, y: number, color: THREE.Color, seg = 12, sp: Splat = NO_SPLAT) {
  for (let k = 0; k < seg; k++) {
    const a0 = (k / seg) * Math.PI * 2;
    const a1 = ((k + 1) / seg) * Math.PI * 2;
    buf.tri([cx, y, cz], [cx + Math.cos(a0) * r, y, cz + Math.sin(a0) * r], [cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * r], color, color, color, UP, sp);
  }
}

/** Caixa alongada entre dois pontos (trilhos, dormentes, pedras). */
function beam(buf: Buf, a: V2, b: V2, w: number, y0: number, y1: number, color: THREE.Color, dark: THREE.Color) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l = Math.hypot(dx, dz) || 1;
  const px = (-dz / l) * w, pz = (dx / l) * w;
  const a1: V3 = [a[0] + px, y1, a[1] + pz], a2: V3 = [a[0] - px, y1, a[1] - pz];
  const b1: V3 = [b[0] + px, y1, b[1] + pz], b2: V3 = [b[0] - px, y1, b[1] - pz];
  buf.quad(a1, a2, b2, b1, color, color, color, color, UP);
  const n1: V3 = [px, 0, pz], n2: V3 = [-px, 0, -pz];
  buf.quad(a1, b1, [b1[0], y0, b1[2]], [a1[0], y0, a1[2]], color, color, dark, dark, n1);
  buf.quad(a2, b2, [b2[0], y0, b2[2]], [a2[0], y0, a2[2]], color, color, dark, dark, n2);
}

/** Percorre um caminho chamando `fn` a cada `step` de comprimento. */
function alongPath(pts: V2[], start: number, step: number, fn: (x: number, z: number, tx: number, tz: number, k: number) => void) {
  let acc = 0;
  let next = start;
  let k = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (seg === 0) continue;
    const tx = (b[0] - a[0]) / seg, tz = (b[1] - a[1]) / seg;
    while (next <= acc + seg) {
      const t = next - acc;
      fn(a[0] + tx * t, a[1] + tz * t, tx, tz, k++);
      next += step;
    }
    acc += seg;
  }
}

const shade = (c: THREE.Color, f: number) => c.clone().multiplyScalar(f);
const vary = (rng: Rng, c: THREE.Color, amount = 0.07) => c.clone().multiplyScalar(1 + (rng() - 0.5) * 2 * amount);

function samplePoint(rng: Rng, sector: number, minR = 0.13, margin = 0.08): V2 | null {
  const [ax, az] = corner(sector);
  const [bx, bz] = corner((sector + 1) % 6);
  const [mx, mz] = edgeMid(sector);
  for (let tries = 0; tries < 6; tries++) {
    let u = rng(), v = rng();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const x = u * ax + v * bx;
    const z = u * az + v * bz;
    if (Math.hypot(x, z) < minR) continue;
    if ((x * mx + z * mz) / INR > INR - margin) continue;
    return [x, z];
  }
  return null;
}

function insidePoly(x: number, z: number, pts: V2[]) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Água rasa sobre o chão (comporta, tanque de jardim): triângulos da lâmina no mesmo formato da `WaterBuf`, sem correnteza. */
class PaddyBuf {
  pos: number[] = [];
  flow: number[] = [];
  bed: number[] = [];
  /** Leque de um polígono plano em `y`; `depth` é a coluna d'água que o material enxerga (a absorção e a espuma da beira dependem dela). `pond`: tanque de jardim, marcado com 2 a mais no vermelho do leito (nele o material da água reflete menos as luzes). */
  fan(poly: V2[], y: number, bed: THREE.Color, depth: number, pond = false) {
    if (poly.length < 3) return;
    const cx = poly.reduce((s, q) => s + q[0], 0) / poly.length, cz = poly.reduce((s, q) => s + q[1], 0) / poly.length;
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k], b = poly[(k + 1) % poly.length];
      // Sempre virado para cima, como na WaterBuf.
      const cross = (a[0] - cx) * (b[1] - cz) - (a[1] - cz) * (b[0] - cx);
      for (const v of cross > 0 ? [[cx, cz], b, a] : [[cx, cz], a, b]) {
        this.pos.push(v[0], y, v[1]);
        this.flow.push(0, 0);
        this.bed.push(bed.r + (pond ? 2 : 0), bed.g, bed.b, depth);
      }
    }
  }
}

/**
 * Chão reservado em volta do meio da casa do jardim, que passa um pouco do disco dele, para trás. No encaixe fluido ela anda com o meio da
 * peça e a vizinha com o ponto dela: as duas se tocam em 1% a 4% das casas do mapa medidas, menos que casas comuns entre si. Com 0,31 isso
 * cai para perto de zero, mas some uma casa a cada duas peças com jardim em todos os modos, e o jardim fica isolado da vila.
 */
const HOUSE_PLOT = 0.25;
/** Quanto o chão do jardim vai para as cores do chão da vila. */
const GARDEN_BLEND = 0.55;

/** O chão (`lift`) é o mesmo no disco de raio `r`, a menos de uma fresta que a beira do jardim esconde? */
const level = (lift: (x: number, z: number) => number, r: number) => {
  const y = lift(0, 0);
  for (let k = 0; k < 12; k++) for (const f of [0.5, 1]) if (Math.abs(lift(Math.cos(k * 0.5236) * r * f, Math.sin(k * 0.5236) * r * f) - y) > 0.006) return false;
  return true;
};

/** A terra da taipa e da borda do arrozal (a comporta). */
const paddyEarth = (theme: Theme, crop: CropKind) => shade(tc(theme.side).clone().lerp(tc(crop.soil), 0.3), 1.1);

/** A cultura da peça no campo grande: a primeira que `lavouraCells` sorteia. */
const fieldCrop = (seed: number, crops: readonly CropKind[]) => weighted(mulberry32((seed ^ LAV_SEED) >>> 0), crops.map((k) => [k, k.weight] as const));
/** As culturas que `lavouraCells` pode sortear nesta peça: na lavoura mista (`pieceBand`), a peça fora das faixas planta as outras. */
const cropsAt = (theme: Theme, seed: number) => {
  const band = bandCrop(theme);
  return band && !pieceBand(theme, seed) ? theme.crops.filter((c) => c !== band) : theme.crops;
};
/** A cultura que se vê na lavoura da peça de semente `seed`. */
export const tileCrop = (theme: Theme, seed: number): CropKind => pieceBand(theme, seed) ?? fieldCrop(seed, cropsAt(theme, seed));
/** A lavoura desta peça é arroz no campo grande alagado (`Theme.paddyFields`), na água ou já maduro: os dois sobem a encosta em patamares. */
export const riceField = (theme: Theme, def: { edges: readonly T[]; seed: number }) => {
  if (!theme.paddyFields || !def.edges.includes(T.Field)) return false;
  const c = fieldCrop(def.seed, theme.crops);
  return c.style === 'rice';
};

/** Ângulo de rotação em y que leva o eixo x local para a direção (dx, dz). */
const yawTo = (dx: number, dz: number) => Math.atan2(-dz, dx);

/**
 * A matriz com igreja na vizinhança: entre as entradas sem igreja na frente, a primeira em que o adro cabe (as casas só se sabem depois de
 * montadas). Se não couber em nenhuma, vale a preferida. Função só de `opts`, como o resto da peça.
 */
function openEntry(edges: readonly T[], seed: number, theme: Theme, opts: BuildOpts): TileBuild {
  const avoid = [...opts.churchAt!];
  for (let last: 1 | 3 = 1; ; last = 3) {
    const tile = buildTile(edges, seed, theme, { ...opts, churchAt: avoid, entry: 2 }), e = tile.yardEntry;
    // Sem adro a tentar, ou de volta a uma entrada já recusada (a da igreja na frente): vale a preferida.
    if (avoid[e!] !== false) return buildTile(edges, seed, theme, { ...opts, entry: last });
    if (tile.churchyard) return tile;
    avoid[e!] = true;
  }
}

/** Ponto da margem mais perto de (x, z), descendo pela distância até a água, e a direção para dentro dela. */
function shoreFrom(field: { e: (x: number, z: number) => number }, x: number, z: number) {
  const h = 0.008;
  for (let k = 0; k < 24; k++) {
    const e = field.e(x, z);
    const gx = (field.e(x + h, z) - field.e(x - h, z)) / (2 * h), gz = (field.e(x, z + h) - field.e(x, z - h)) / (2 * h);
    const l = Math.hypot(gx, gz);
    if (l < 1e-4) return null;
    const nx = -gx / l, nz = -gz / l;
    if (Math.abs(e - 0.012) < 0.004) return { x, z, nx, nz };
    const step = Math.max(-0.05, Math.min(0.05, e - 0.012));
    x += nx * step;
    z += nz * step;
  }
  return null;
}

/** `reference` monta sem reachar banca nem vendedor: é a peça que quem é reachado tem de contornar. */
export function buildTile(edges: readonly T[], seed: number, theme: Theme, opts: BuildOpts, reference = false): TileBuild {
  if (!opts.entry && opts.churchAt) return openEntry(edges, seed, theme, opts);
  // Trocou de cultura: a peça com a própria cultura corre até o fim da lavoura, só para dizer onde o gerador dela pararia.
  let ownCrops: (() => number) | undefined;
  if (opts.cropSeed !== undefined && edges.includes(T.Field) && tileCrop(theme, opts.cropSeed) !== tileCrop(theme, seed))
    buildTile(edges, seed, theme, { ...opts, cropSeed: undefined, afterCrops: (r) => (ownCrops = r) });
  let rng = mulberry32(seed);
  const frng = mulberry32((seed ^ FOREST_SEED) >>> 0);
  const detail = opts.detail;
  // A qualidade só muda a emissão. A implantação continua após os sorteios da Alta.
  const scatter = (base: number, count: number, salt: number, rng: Rng, sample: (r: Rng, emit: boolean) => void) => {
    for (let k = 0; k < base; k++) sample(rng, k < count);
    if (count <= base) return;
    const extra = mulberry32(seed ^ salt);
    for (let k = base; k < count; k++) sample(extra, true);
  };
  const g = reference ? new Buf(true) : SCRATCH.reset();
  let terraces: Buf | undefined;
  const terracePatches: TileBuild['terracePatches'] = opts.continuous ? [] : undefined;
    const decos: Deco[] = [];
  const chimneys: number[] = [], yardSmoke: number[] = [];
  // Cada peça desloca valor e matiz do prado pela semente (gerador à parte, para não mexer no resto da
  // peça): o prado grande ganha degraus de tom entre as peças, como no original.
  const tone = mulberry32((seed ^ 0x5bd1e995) >>> 0);
  const dL = opts.continuous ? 0 : (tone() - 0.5) * 0.12, dH = opts.continuous ? 0 : ((tone() - 0.5) * 16) / 360;
  // Campo grande: o chão da lavoura deixa de ser terra nua e toma a cor da cultura da peça (a mesma que `lavouraCells` sorteia
  // primeiro); na tulipa e no bulbo, pouco, para as faixas de cor não sumirem.
  // Lavoura mista (`pieceBand`): a peça que não sorteia a cultura das faixas planta as outras culturas, e o chão não desenha o canteiro.
  const cropSeed = opts.cropSeed ?? seed;
  const tulips = pieceBand(theme, cropSeed);
  const offBand = !tulips && !!bandCrop(theme);
  // Com a cultura herdada a escolha já veio feita: a lista de uma só gasta o mesmo sorteio, e o contorno das células não muda.
  const fieldCrops = cropSeed === seed ? cropsAt(theme, seed) : [tileCrop(theme, cropSeed)];
  const lavGround = (() => {
    const c = tileCrop(theme, cropSeed);
    // Sob a seara, a terra na sombra dos colmos: clara, ela aparecia entre os pés e o campo lia ralo.
    if (CROP_LAYOUT[c.style].dense) return tc(c.soil).clone().lerp(tc(c.colors[0]), 0.7).multiplyScalar(0.62);
    // Nas ruas do cafezal o chão é a terra, não o verde da cultura.
    if (CROP_LAYOUT[c.style].lanes) return tc(c.soil).clone().lerp(tc(c.colors[0]), 0.16).multiplyScalar(0.88);
    return tc(c.soil).clone().lerp(tc(c.colors[0]), c.style === 'tulip' || c.style === 'lavender' ? 0.15 : 0.5);
  })();
  const groundCols = edges.map((t) => {
    const c = tc(theme.ground[t]);
    if (t === T.Field) return lavGround.clone();
    if (t === T.Forest) return c.clone().multiplyScalar(FOREST_DARK);
    if (t !== T.Grass) return c;
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    return new THREE.Color().setHSL((hsl.h + dH + 1) % 1, hsl.s, Math.min(0.95, Math.max(0.05, hsl.l + dL)));
  });
  // y = 0 quer dizer "no chão": acompanha o leito e as margens dos rios.
  const D = (key: string, x: number, y: number, z: number, ry: number, s: number | V3, color: THREE.Color, anim?: Anim) => {
    const [sx, sy, sz] = typeof s === 'number' ? [s, s, s] : s;
    decos.push({ key, x, y: y === 0 ? groundY(x, z) : y + rampY(x, z), z, ry, sx, sy, sz, color, anim });
  };
  /** Lote da peça de época (`Theme.epoch`): das duas que convivem, a semente da peça escolhe uma, com gerador à parte (o resto da peça não muda). */
  const epoch = epochPieces ? theme.epoch : undefined;
  const epochKey = (piece: EpochPiece, share = EPOCH_SHARE, salt = 0) => EPOCH_KEY[piece] + (epoch?.[piece]?.both && mulberry32((seed ^ 0x51c3a7 ^ Math.round(salt * 1e4)) >>> 0)() < share ? EPOCH_ALT : '');
  /** Andaime em volta de uma construção que sobe: `w` de largura e `h` de altura. */
  const scaffold = (x: number, z: number, ry: number, w: number, h: number) => {
    D('scaffold', x, 0, z, ry, [w / 0.15, h + 0.03, w / 0.15], WHITE);
    decos[decos.length - 1].transient = true;
  };

  const shape = waterShape(edges, seed);
  // O moinho especial precisa do rio passando reto, sem lago no meio.
  if (opts.special === 'watermill') shape.lake = null;
  const widths = shape.widths.map((w, i) => (w > 0 ? (opts.widths?.[i] || w) : 0));
  const water = { idx: shape.idx, paths: waterPaths(shape, widths, seed) };
  const road = railPaths(edges, seed, opts.special === 'station');
  const hasWater = water.idx.length > 0;
  const flow = opts.flow ?? resolveFlow(edges);
  const field = hasWater ? waterField(shape, water.paths, widths, flow, seed, opts.widths?.slice(6)) : null;
  /** Distância até a água ou a via mais próxima (negativa dentro): a decoração desvia. */
  // Encostas: a decoração foge da subida forte (a mesma ideia do `steep` do campo de altura da base).
  let hillSurf: HillSurface | undefined;
  const hillSteep = (x: number, z: number) => {
    const e = 0.05;
    return Math.hypot(hillSurf!.at(x + e, z, true) - hillSurf!.at(x - e, z, true), hillSurf!.at(x, z + e, true) - hillSurf!.at(x, z - e, true)) / (2 * e);
  };
  const clear = (x: number, z: number) => Math.min(road.paths.length ? distToPaths(x, z, road.paths) : Infinity, field ? field.e(x, z) - (shape.lake ? BANK_EXTRA : 0) : Infinity, terr && steep(x, z) > STEEP_MAX ? -0.05 : Infinity, hillSurf && hillSteep(x, z) > HILL_STEEP ? -0.05 : Infinity);
  // --- Relevo (R2): peça mais alta que a vizinha. Estrada e trilho descem em rampa até a borda, no nível dela
  // (`rampR`: 0 ou negativo, função só da peça, da borda e da vizinha, então a emenda casa em qualquer ordem).
  // O rio não desce em rampa: termina num lábio de pedra e cai (cachoeira, R3).
  const secs = opts.levels?.sec;
  const tspec = opts.levels?.terrain;
  // `env`: bordas de terra cuja vizinha já estava assentada: a saia dela entra nesta peça, e o chão daqui não passa abaixo dela.
  const spec: TerrainSpec | null = tspec ? { ...tspec, vil: edges.map((e) => (e === T.Village ? 1 : 0)), seed, own: opts.levels?.own ?? 0, env: edges.map((e, i) => !!opts.levels?.placed?.[i] && e !== T.Water) } : null;
  const terr = spec && !isFlat(spec) ? makeTerrain(spec) : null;
  const hasSec = !!terr;
  const lv = opts.levels && (opts.levels.own > 0 || hasSec) ? opts.levels : null;
  /** Nível da borda `e` (o do setor): `own` mais o quanto o setor sobe. */
  const edgeLv = (e: number) => (lv ? lv.own + (secs?.[e] ?? 0) : 0);
  const dropOf = (e: number) => (lv && e >= 0 ? Math.max(0, edgeLv(e) - lv.nb[e]) * LEVEL_STEP : 0);
  /** Quanto o chão sobe neste ponto (mundo): o campo de altura da peça, sem mexer no leito dos rios (a água fica onde sempre esteve). */
  const liftAt = (x: number, z: number) => {
    if (!terr) return 0;
    if (!field) return terr.at(x, z) * LEVEL_STEP;
    const e = field.e(x, z);
    const v = terr.at(x, z, smooth(0.02, 0.2, e));
    // O vale do ondulado não afunda a margem abaixo da linha d'água: a água inundaria a margem e a decoração (casas, plantas) ficaria dentro dela.
    const lift = (v < 0 ? v * smooth(0.12, 0.4, e) : v) * LEVEL_STEP;
    // Nem longe da água o vale afunda o chão abaixo da linha d'água: viraria uma poça solta no meio do campo.
    return e > 0.03 ? Math.max(lift, WATER_Y + 0.01 - groundY(x, z)) : lift;
  };
  /** Inclinação do chão (altura por distância): a decoração, as casas principalmente, foge do que é íngreme. */
  // O critério de aceitação da decoração é o da base (0,3 de altura por nível): níveis mais baixos não deixam mais árvore e casa nascer na encosta.
  const steep = (x: number, z: number) => (terr ? terr.slope(x, z) * 0.3 : 0);
  /** Comprimento do traçado e quanto cada ponta desce: a descida acompanha o arco desde a borda (`len` de rampa). */
  const mkRamp = (paths: Path[], ends: number[][], reach: number, fade: number, len: number) => {
    const items = paths
      .map((p, k) => {
        let L = 0;
        for (let j = 1; j < p.pts.length; j++) L += Math.hypot(p.pts[j][0] - p.pts[j - 1][0], p.pts[j][1] - p.pts[j - 1][1]);
        return { p, L, a: dropOf(ends[k][0]), b: dropOf(ends[k][1]) };
      })
      .filter((it) => it.a > 0 || it.b > 0);
    if (!items.length) return null;
    return (x: number, z: number) => {
      let v = 0;
      for (const it of items) {
        const r = nearestParam(x, z, it.p);
        if (r.d > CUT_REACH) continue;
        const s = r.t * it.L;
        const lon = Math.max(it.a * (1 - smooth(0, len, s)), it.b * (1 - smooth(0, len, it.L - s)));
        v = Math.min(v, -lon * (1 - smooth(reach, Math.min(CUT_REACH, reach + fade + CUT_SLOPE * lon), r.d)));
      }
      return v;
    };
  };
  const rampR = lv && road.idx.length ? mkRamp(road.paths, road.idx.length === 2 ? [[road.idx[0], road.idx[1]]] : road.idx.length > 2 ? road.idx.map((i, j) => [i, road.idx[(j + 1) % road.idx.length]]) : road.idx.map((i) => [i, -1]), 0.085, 0.13, RAMP_ROAD) : null;
  const hasRamp = !!rampR;
  /** Quanto o chão desce neste ponto por causa das rampas (0 se não há). */
  const rampY = (x: number, z: number) => (rampR ? rampR(x, z) : 0);
  // --- Cachoeira (R3): bordas de rio que dão numa casa mais baixa (esta peça tem o lábio) ou mais alta (tem a bacia).
  const fallHi: number[] = [], fallLo: number[] = [];
  /** Bordas de água sem vizinha assentada (modo Relevo): a água escorre pela saia em vez de acabar num corte de vidro. */
  const openWater: number[] = [];
  for (let i = 0; i < 6; i++) if (edges[i] === T.Water && (spec ? !opts.levels?.placed?.[i] : !!opts.skirt?.[i])) openWater.push(i);
  if (opts.levels && hasWater) {
    for (const i of water.idx) {
      if (opts.levels.nb[i] < edgeLv(i)) fallHi.push(i);
      else if (opts.levels.nb[i] > edgeLv(i)) fallLo.push(i);
    }
  }
  /** Distância de (x, z) à borda `i` (0 na borda, cresce para dentro). */
  const edgeDist = (i: number, x: number, z: number) => {
    const [mx, mz] = edgeMid(i);
    return INR - (x * mx + z * mz) / INR;
  };
  /** O fundo do rio sobe até o lábio de pedra nos últimos `FALL_LIP` de uma borda de queda. */
  const lipBed = (x: number, z: number, y: number) => {
    if ((!fallHi.length && !openWater.length) || y >= LIP_Y) return y;
    let k = 0;
    for (const i of fallHi) {
      const b = edgeDist(i, x, z);
      if (b < FALL_LIP) k = Math.max(k, 1 - smooth(0.02, FALL_LIP, b));
    }
    // Boca aberta (sem vizinha): o fundo sobe até pouco abaixo da água, então a água termina rasa e o corte de vidro some.
    for (const i of openWater) {
      const b = edgeDist(i, x, z);
      if (b < OPEN_LIP) k = Math.max(k, 1 - smooth(0.0, OPEN_LIP, b));
    }
    return y + (LIP_Y - y) * k;
  };
  /** Altura do chão: 0, exceto no leito e nas margens dos rios, no lábio da cachoeira e nas rampas. */
  const groundY = (x: number, z: number) => lipBed(x, z, (field ? field.ground(x, z) : 0) + rampY(x, z));
  const bank = tc(theme.bank);
  const waterSide = tc(theme.water).clone().lerp(bank, 0.25);
  const waterDeep = shade(tc(theme.water), 0.55);
  // Perto do lábio a água acelera (mais veloz que a do rio, igual à da vizinha longe da borda).
  const wField = field && fallHi.length ? { at: (x: number, z: number): [number, number] => {
    const [fx, fz] = field.at(x, z);
    let k = 1;
    for (const i of fallHi) k = Math.max(k, 1 + 1.6 * (1 - smooth(0, 0.5, edgeDist(i, x, z))));
    return [fx * k, fz * k];
  } } : field;
  /**
   * O ponto está no corpo d'água: só ali a água cobre o chão abaixo da linha d'água e corta a lateral (ver `WaterBuf`). Vale o leito
   * antes da encosta: o barranco seco que ela afunda a caminho da vizinha mais baixa continua seco.
   */
  const inWater = (x: number, z: number) => !!field && field.ground(x, z) < WATER_Y;
  const wb = wField ? new WaterBuf(wField, inWater) : null;
  // Lâminas d'água da peça fora dos rios (a comporta e o tanque do jardim): vai para o mesmo mesh da água dos rios.
  const pad = theme.jardim ? new PaddyBuf() : null;

  // --- Topo: 6 setores subdivididos, com cores misturadas nas divisas. Peças com rio
  // usam uma malha mais fina para o leito e as margens inclinadas.
  // --- Encostas: a superfície da peça (`opts.hill`) por cima da lâmina. Rio e trilho seguem no fundo do vale (altura 0).
  const hillOn = !!opts.hill && !hillFlat(opts.hill);
  // Malha da encosta: 6 divisões onde há divisa ou patamar (as duas peças de uma emenda leem a mesma malha); a peça solta e baixa fica em 4.
  // No relevo suave toda borda tem altura (a emenda é sempre compartilhada), então é sempre 6.
  const fineHill = hillOn && (!!opts.hill!.corners || opts.hill!.stage > 0 || opts.hill!.rims.some((v) => v > 0) || Math.max(...opts.hill!.shoulders) > 0.3);
  const draftN = hasWater || hasRamp || (hillOn && road.paths.length) ? 12 : fineHill ? 6 : hillOn ? 4 : terr ? 8 : 4;
  /** A implantação alpina já decidida. Com escada, a malha fina deixa o arrimo parar nas passagens. */
  const alpine = opts.alpine && typeof opts.alpine !== 'string' ? opts.alpine : undefined;
  const N = alpine?.climb ? 12 : draftN;
  /** O meio da peça fica plano onde há objeto no centro (Centro da vila, canteiro da maravilha, peça especial, marco de era). */
  const busy = !!(opts.center || opts.wonder || opts.special || opts.eraMark || opts.site || opts.spring);
  /** O jardim da casa especial (`Theme.jardim`): só em chão nivelado, porque o lago dele é um espelho só. */
  const plot = theme.jardim && !busy && !opts.spanned && jardinsLigados() && gardenTile(edges, seed) ? JARDINS[theme.jardim] : null;
  const gardenS = plot ? jardimEscala(plot) : 1, gardenR = plot ? jardimRaio(plot) : 0;
  const garden = plot && level(liftAt, gardenR) ? plot : null;
  const flatCore = busy || !!garden;
  // O Centro da vila em escala (`Theme.centerScale`) pede uma praça maior: o miolo plano da peça inicial cresce com ela.
  const centerK = theme.centerScale ?? 1;
  const podiumIn = opts.center ? Math.max(0.43, Math.min(0.64, 0.3 * centerK + 0.03)) : garden ? gardenR + 0.02 : 0.43, podiumOut = podiumIn + 0.22;
  // A praça do Centro cabe no miolo plano: fora dele o decalque pega a encosta, cada triângulo do leque sobe um tanto diferente
  // e a diferença aparece como riscos do meio à beira (Centro com escala acima de 2,1).
  const plazaR = Math.min(0.29 * centerK, podiumIn - 0.02);
  const hand = hillOn ? opts.hand ?? opts.hill : undefined;
  // Margem das vizinhas (relevo suave): cada uma só conta perto da borda virada para ela, onde a água dela pode estar perto.
  const nbs = hillOn && opts.hill!.corners ? (opts.nbWater ?? []).map((n) => {
    const c = Math.cos((n.turn * Math.PI) / 3), sn = Math.sin((n.turn * Math.PI) / 3), [mx, mz] = edgeMid(n.edge);
    return { reach: n.reach, c, sn, ox: n.ox, oz: n.oz, mx, mz, rise: n.rise ?? 0 };
  }) : [];
  // Teto e piso que a água das vizinhas põe na terra, na cota desta peça: o teto é a margem acima da água dela (a mesma conta da
  // água daqui), o piso é o espelho, a água dela menos a margem. Os dois somam a altura da água da vizinha (`NbWater.rise`), então
  // no mundo a conta é a mesma dos dois lados da emenda, também entre platôs.
  let nbCeil = Infinity, nbFloor = -Infinity, nbScarp = -Infinity;
  const nbBanks = (x: number, z: number, boundary: boolean) => {
    nbCeil = Infinity;
    nbFloor = -Infinity;
    nbScarp = -Infinity;
    for (const n of nbs) {
      const away = INR - (x * n.mx + z * n.mz) / INR;
      if (boundary && away >= NB_BANK_SEAM) continue;
      const clear = n.reach(x * n.c - z * n.sn - n.ox, x * n.sn + z * n.c - n.oz) - BANK_W;
      const r = rate(clear, 0.76) + NB_BANK_FREE * smooth(0.4, NB_BANK_SEAM, away);
      nbCeil = Math.min(nbCeil, r + n.rise);
      nbFloor = Math.max(nbFloor, n.rise - r);
      // O barranco que segura o rio da vizinha (o `floor` dela) vale também deste lado da borda, senão a emenda abria a altura dele.
      if (away < 1e-3) nbScarp = Math.max(nbScarp, n.rise - rate(clear - BANK_HOLD, 0.76));
    }
  };
  // Um dique estreito não sustenta um espigão: a altura disponível cresce com a distância livre à margem e à estrada, com declive limitado.
  const rate = (clearance: number, grade: number) => {
    const d = Math.max(0, clearance);
    return d === Infinity ? Infinity : (grade * d * d) / (d + 0.045); // ∞/∞ daria NaN
  };
  // Só o modelo com costa removível aceita um ressalto acima da curva que a malha antiga herdaria.
  const coast = MAGRA.varied && opts.skirt && opts.hill?.corners && !hasWater ? dryRelief(edges, seed, !!opts.center) : undefined;
  // Deixa a peça inteira a cargo do cultivo nas divisas entre rua e lavoura.
  const villageStep = MAGRA.regional && hillOn && opts.hill?.corners && !flatCore && !hasWater && !road.paths.length && edges.includes(T.Village) && !edges.includes(T.Field)
    ? theme.relief?.villageStep ?? 0 : 0;
  // A cota da encosta num ponto, sem o miolo plano (`flatCore`), que entra depois.
  const rawHill = (x: number, z: number, side: number, boundary: boolean): number => {
    const h = hillHeight(opts.hill!, x, z) + (coast && !boundary && !flatCore ? coast.rise(x, z) : 0);
    // Relevo suave: a cota é local e pode ser negativa (a peça de platô fica acima do campo; ver `softHill`).
    const soft = !!opts.hill!.corners;
    if (h <= 0 && !soft) return 0;
    nbBanks(x, z, boundary);
    // A margem das vizinhas só puxa a terra na divisa com outra peça (`HillProfile.seamed`; no canto, qualquer das duas bordas):
    // na borda ainda aberta, ao lado de uma cachoeira para um lago mais baixo, ela abria um buraco que nenhuma peça fechava.
    // Ali ela para na cota 0, como o miolo (`cap`): a borda solta na cota da colina deixava uma lasca em pé junto da água.
    const seamed = opts.hill!.seamed;
    const atCorner = boundary && x * x + z * z > 0.998;
    const joined = !seamed || seamed[side] || (atCorner && seamed[(x * corner(side)[0] + z * corner(side)[1] > 0.999 ? side + 5 : side + 1) % 6]);
    const nbBank = boundary && !joined ? Math.max(0, nbCeil) : nbCeil;
    // Na borda seca as duas peças leem a mesma curva, então a emenda casa. Perto de água (desta peça ou de uma vizinha) ela desce com a
    // margem: as duas leem a menor distância entre as águas das duas (e das que tocam os cantos), e o número sai igual dos dois lados.
    // O canto pertence a duas bordas (e a três peças): se uma delas é seca, vale a curva da borda seca nos dois setores, senão o setor
    // da borda de água leria outra cota e o canto abriria uma fresta.
    const dry = !isStrict(edges[side]) || (soft && boundary && x * x + z * z > 0.998 && !isStrict(edges[(x * corner(side)[0] + z * corner(side)[1] > 0.999 ? side + 5 : side + 1) % 6]));
    // A margem do rio daqui nunca afunda abaixo da água dele (`floor`: fica na cota da água até `BANK_HOLD` além da margem e só
    // depois desce, com o declive dela): onde o rio passa rente a uma divisa com uma vizinha mais baixa sobra ali um barranco
    // curto, a escarpa do rio, em vez da água sem chão por baixo.
    const away = field ? field.reach(x, z) - BANK_W : Infinity;
    const ownBank = field ? rate(away, 0.76) : Infinity;
    const floor = field ? -rate(away - BANK_HOLD, 0.76) : -Infinity;
    const bankHeight = Math.min(ownBank, nbBank);
    const roadHeight = road.paths.length ? rate(distToPaths(x, z, road.paths) - 0.025, 0.8) : Infinity;
    const own = Math.min(ownBank, roadHeight);
    const eased = (limit: number) => (h <= 0.45 * limit ? h : limit - (0.55 * limit) / (1 + (h / limit - 0.45) / 0.55));
    // `held`: quanto a borda deste lado prende a cota da colina. Com vizinha, 1: as duas peças leem a mesma curva. Na borda ainda aberta
    // da peça com rio ou via ela segue o miolo, que o teto da margem deixa mais baixo (senão a peça lia como uma bacia, com a beira em
    // pé), e volta à curva perto do canto que uma vizinha já prende.
    const [mx, mz] = edgeMid(side);
    let held = 1;
    // No canto entre a borda de rio ou via e a seca vale a conta da seca, nos dois setores.
    const rimSide = atCorner && isStrict(edges[side]) ? (x * corner(side)[0] + z * corner(side)[1] > 0.999 ? side + 5 : side + 1) % 6 : side;
    if (seamed && !seamed[rimSide] && soft && own < Infinity && !isStrict(edges[rimSide])) {
      const [ex, ez] = edgeMid(rimSide), along = (z * ex - x * ez) / INR;
      held = 0;
      if (seamed[(rimSide + 5) % 6]) held = Math.max(held, 1 - smooth(0, OPEN_RIM, 0.5 + along));
      if (seamed[(rimSide + 1) % 6]) held = Math.max(held, 1 - smooth(0, OPEN_RIM, 0.5 - along));
    }
    if (boundary && dry) {
      const rim = Math.max(Math.min(h, ownBank, nbBank), floor, joined ? nbScarp : -Infinity);
      return held === 1 || h <= 0 ? rim : Math.max(rim + (Math.min(rim, eased(own)) - rim) * (1 - held), floor);
    }
    const toEdge = Math.max(0, INR - (x * mx + z * mz) / INR);
    // Uma crista que vem da vizinha já tem cota fixada na divisa: dissipa-se por este lado e jamais atravessa o leito ou a pista.
    const shared = Math.min(nbBank, Math.max(0, opts.hill!.rims[side] - toEdge) * Math.max(0, 1 - toEdge / 0.28) * held);
    // A água de uma vizinha mais baixa deixa o teto abaixo de zero. A conta segue com o teto da água e da via daqui, e o da
    // vizinha só entra perto da divisa seca (`toDry`), onde as duas peças precisam chegar à mesma cota; no resto da peça a margem
    // do rio daqui manda (pela borda do rio o degrau é de propósito, e a margem ao lado da queda não afunda na água).
    const nbTop = Math.max(0, nbBank), cap = Math.min(own, nbTop);
    const toDry = !isStrict(edges[side]) && (!seamed || seamed[side]) ? 1 - smooth(0, 0.19, toEdge) : 0;
    const under = (v: number) => (nbBank < v ? v + (nbBank - v) * toDry : v);
    // Abaixo do platô (relevo suave), o espelho do teto: a terra desce do rio e da via com o mesmo declive, nunca abaixo da água.
    if (h < 0) {
      // O espelho da água de uma vizinha mais alta não levanta a terra daqui (perto da divisa a cota volta à da borda, logo abaixo).
      const floored = Math.max(h, floor, -roadHeight, Math.min(0, nbFloor));
      return Math.max(under(floored + (h - floored) * toDry), floor);
    }
    const limit = Math.max(shared, own);
    // A transição suave ainda deixa a margem ganhar altura entre dois estágios. O teto da água da vizinha entra seco, como na borda
    // (`boundary`): amaciado, a colina caía bem abaixo da divisa no primeiro passo para dentro.
    const top = cap === 0 ? 0 : Math.min(eased(limit), Math.max(shared, nbTop));
    const seam = !isStrict(edges[side]) && opts.hill!.rims[side] > 0 ? (1 - smooth(0, 0.19, toEdge)) * smooth(0, 0.07, cap) * held : 0;
    // Perto da divisa a cota volta à da borda, que já desce com a margem: voltar à cota crua levantava uma lâmina de chão ao lado da
    // boca do rio, no canto entre a borda seca e a de água (as lascas da Guanabara).
    return Math.max(under(top + (Math.min(h, bankHeight) - top) * seam), floor);
  };
  // O miolo plano fica na cota do terreno em volta dele (a média de um anel em `podiumOut`), não na cota 0: com a encosta subindo
  // em toda a volta, o patamar no 0 punha a maravilha, o marco, a peça especial e a praça do Centro no fundo de um buraco (o `World`
  // lê a cota com `riseAt` e põe ali o Centro, os monumentos e a maravilha). Fica no 0, como antes, a peça com água ou via (o leito e a
  // pista ficam no fundo do vale) e o relevo de antes (`?relevo=base`).
  let coreH = 0;
  if (hillOn && flatCore && !!opts.hill!.corners && !field && !road.paths.length) {
    const K = 12;
    for (let k = 0; k < K; k++) {
      const a = ((k + 0.5) / K) * Math.PI * 2, x = Math.cos(a) * podiumOut, z = Math.sin(a) * podiumOut;
      coreH += rawHill(x, z, Math.floor((a * 3) / Math.PI) % 6, false) / K;
    }
  }
  let gradeX = 0, gradeZ = 0;
  if (villageStep) {
    // A parte alta fica do lado que já sobe. No plano, dá preferência ao lado povoado.
    const heights = opts.hill!.corners!;
    for (let i = 0; i < 6; i++) {
      const [cx, cz] = corner(i);
      const weight = heights[i] + (edges[i] === T.Village ? 0.02 : 0) + (edges[(i + 5) % 6] === T.Village ? 0.02 : 0);
      gradeX += cx * weight;
      gradeZ += cz * weight;
    }
    const dir = Math.hypot(gradeX, gradeZ) < 0.001 ? (seed % 6) * Math.PI / 3 : Math.atan2(gradeZ, gradeX);
    gradeX = Math.cos(dir);
    gradeZ = Math.sin(dir);
  }
  const villageGrade = (x: number, z: number, side: number, h: number) => {
    if (!villageStep) return h;
    // Uma lomba atravessa a vila inteira, sem os sulcos entre setores. A rua sobe até o
    // largo e continua no patamar alto. A última faixa sempre volta à curva da vizinha.
    const inset = smooth(0, 0.30, edgeDist(side, x, z));
    const bench = smooth(-0.21, 0.21, x * gradeX + z * gradeZ);
    return h + villageStep * inset * (0.14 + 0.86 * bench);
  };
  const hillMesh = (n: number) => new HillSurface(opts.hill!, n, (x, z, side, boundary) => {
    const h = rawHill(x, z, side, boundary);
    if (!flatCore) return boundary ? h : villageGrade(x, z, side, h);
    const podium = smooth(podiumIn, podiumOut, Math.hypot(x, z));
    return h * podium + coreH * (1 - podium);
  });
  const hill = hillOn ? hillMesh(N) : undefined;
  // As casas saem dos mesmos sorteios com ou sem a implantação alpina: quem escolhe o lote lê a malha de antes dela.
  const draft = hill && N !== draftN ? hillMesh(draftN) : hill;
  hillSurf = hill;
  // Campo grande: células que cobrem a lavoura inteira no lugar das parcelas soltas (lavouraCells), todas da mesma cultura e
  // com as fileiras na mesma direção (`lavDir`).
  const lavCells = edges.includes(T.Field) ? lavouraCells(edges, seed, fieldCrops, [...road.paths, ...water.paths], (x, z) => !!field && field.e(x, z) - (shape.lake ? BANK_EXTRA : 0) < 0.03) : null;
  // Arrozal em patamares (`Theme.paddyFields.steps`): onde a encosta é forte, o campo alagado é recortado em curvas de nível.
  const stepC = opts.steps && hill && lavCells && riceField(theme, { edges, seed: cropSeed }) ? theme.paddyFields!.steps : undefined;
  const slopeAt = (x: number, z: number) => {
    const e = 0.05;
    return Math.hypot(hill!.at(x + e, z, true) - hill!.at(x - e, z, true), hill!.at(x, z + e, true) - hill!.at(x, z - e, true)) / (2 * e);
  };
  /** Quanto o ponto está dentro do campo da peça (as células da lavoura): 0 fora, 1 a `margin` da borda dele. */
  const inPaddy = (x: number, z: number, margin = 0.05) => {
    let k = 0;
    for (const cs of lavCells!) for (const c of cs) {
      // A célula para um fio antes da borda da peça: o ponto da borda conta como o de dentro. O vão entre dois talhões também é campo
      // (o contorno arredondado e a taipa deixavam ali manchas redondas de capim), desde que longe da margem de fora.
      const u = x * 0.985, v = z * 0.985, off = polyEdgeDistOut(x, z, c.pts, c.out);
      if (insidePoly(u, v, c.pts) || (off > 0.05 && (insidePoly(u, v, c.sharp) || polyEdgeDist(u, v, c.sharp) < 0.03))) k = Math.max(k, smooth(0, margin, off));
    }
    return k;
  };
  const STEP_MARGIN = 0.24;
  const wideField = stepC && opts.steps!.wide;
  const paddyStrength = (side: number, x: number, z: number) => {
    if (!wideField?.[side]) return 0;
    // Dentro da peça manda a inclinação; os degraus somem junto dos outros terrenos, da água, da via e do miolo.
    let own = stepStrength(slopeAt(x, z));
    for (const j of [side, side + 1]) {
      if (edges[(j === side ? side + 5 : side + 1) % 6] === T.Field) continue;
      const [cx, cz] = corner(j);
      own *= smooth(0.02, 0.16, Math.abs(x * cz - z * cx));
    }
    if (flatCore) own *= smooth(podiumIn + 0.04, podiumOut + 0.01, Math.hypot(x, z));
    if (own > 0 && field) own *= smooth(0.08, 0.2, field.e(x, z));
    if (own > 0 && road.paths.length) own *= smooth(0.14, 0.26, distToPaths(x, z, road.paths));
    // Só onde há campo de verdade, e nascendo aos poucos da margem dele (mais de um nó da malha): senão o degrau lê como caco solto.
    if (own > 0) own *= inPaddy(x, z, STEP_MARGIN);
    // Na divisa, a força combinada com a vizinha: linear do meio da borda a cada canto (os nós da malha caem nos três).
    const [ax, az] = corner(side), [bx, bz] = corner((side + 1) % 6);
    const u = x * bz - z * bx, v = z * ax - x * az, t = u + v > 1e-9 ? v / (u + v) : 0.5;
    const { edges: mids, corners: ends } = opts.steps!;
    const seam = t < 0.5 ? ends[side] + (mids[side] - ends[side]) * t * 2 : mids[side] + (ends[(side + 1) % 6] - mids[side]) * (t * 2 - 1);
    const inset = smooth(0, 0.26, edgeDist(side, x, z));
    return seam + (own - seam) * inset;
  };
  const stepIn = edges.map((_, side) => {
    if (!wideField?.[side]) return false;
    // Divisa com qualquer força de degrau: a vizinha a recorta também, por mais fraca que seja.
    if (opts.steps!.edges[side] || opts.steps!.corners[side] || opts.steps!.corners[(side + 1) % 6]) return true;
    const [ax, az] = corner(side), [bx, bz] = corner((side + 1) % 6);
    for (let a = 0; a <= N; a++) for (let b = 0; b <= N - a; b++) if (paddyStrength(side, (a * ax + b * bx) / N, (a * az + b * bz) / N) > 0.35) return true;
    return false;
  });
  // Neles o campo é pintado na própria malha recortada, sem os decalques das células. Vale o trecho inteiro de lavoura: as células atravessam
  // os setores, e com só um deles pintado o alagado acabava numa reta do centro ao canto.
  const stepped = edges.map((t, side) => {
    if (t !== T.Field) return false;
    for (let k = 0; k < 6 && edges[(side + k) % 6] === T.Field; k++) if (stepIn[(side + k) % 6]) return true;
    for (let k = 1; k < 6 && edges[(side + 6 - k) % 6] === T.Field; k++) if (stepIn[(side + 6 - k) % 6]) return true;
    return false;
  });
  if (hill) hill.stepped = stepped.includes(true);
  /** A divisa com o outro arrozal é toda em degraus. */
  const stepSeam = (side: number) => stepped[side] && opts.steps!.edges[side] > STEP_SEAM;
  const bankC = stepC && tc(stepC.bank), bankGrass = stepC && tc(stepC.grass), bundC = stepC && tc(stepC.bund);
  // Arrimos seguem a cota da encosta. Na faixa da emenda e perto do leito ou da via vale o perfil original.
  const draftStrength = (side: number, x: number, z: number, rise: number) => {
    if (stepped[side]) return paddyStrength(side, x, z);
    if (!hill || edges[side] !== T.Village || rise < 0.035) return 0;
    let strength = smooth(0.12, 0.27, edgeDist(side, x, z));
    for (const j of [side, side + 1]) {
      if (edges[(j === side ? side + 5 : side + 1) % 6] === T.Village) continue;
      const [cx, cz] = corner(j);
      strength *= smooth(0.015, 0.13, Math.abs(x * cz - z * cx));
    }
    if (flatCore) strength *= smooth(podiumIn + 0.04, podiumOut + 0.01, Math.hypot(x, z));
    if (strength > 0 && field) strength *= smooth(0.16, 0.29, field.e(x, z));
    if (strength > 0 && road.paths.length) strength *= smooth(0.21, 0.33, distToPaths(x, z, road.paths));
    return strength;
  };
  /** Distância do ponto ao setor de lavoura mais próximo (zero dentro dele). */
  const hayGap = (x: number, z: number) => Math.min(...edges.map((e, i) => {
    if (e !== T.Field) return Infinity;
    const [ax, az] = corner(i), [bx, bz] = corner((i + 1) % 6), a = ax * z - az * x, b = bz * x - bx * z;
    if (a >= 0 && b >= 0) return 0;
    return Math.min(a < 0 && ax * x + az * z > 0 ? -a : Math.hypot(x, z), b < 0 && bx * x + bz * z > 0 ? -b : Math.hypot(x, z));
  }));
  const terraceStrength = (side: number, x: number, z: number, rise: number, plan = alpine) => {
    const strength = draftStrength(side, x, z, plan?.cut === undefined ? rise : 1);
    if (!plan || !strength || edges[side] !== T.Village) return strength;
    // Junto do feno o chão fica como era: as plantas da beira entram um pouco na vila e leem a mesma cota.
    const open = plan.climb ? 1 : smooth(0.24, 0.34, hayGap(x, z));
    return strength * (1 - open + open * alpineWall(plan, x, z));
  };
  /** Quadrilátero de falésia: `a`-`b` em cima, `c`-`d` embaixo (nas colunas de `b` e de `a`), com a fundura de cada vértice. */
  const cliffQuad = (a: V3, b: V3, c: V3, d: V3, top0: { c: THREE.Color; s: Splat }, top1: { c: THREE.Color; s: Splat }, depth: readonly [number, number, number, number], n: V3) => {
    const { c: ca } = top0, { c: cb } = top1;
    // `a` e `d` descem da beira de `top0`; `b` e `c`, da de `top1`.
    const [sa, sb, sc, sd] = depth.map((h, k) => cliffSplat(h, (k === 1 || k === 2 ? top1 : top0).s[2]));
    g.tri(a, b, c, ca, cb, cb, n, sa, sb, sc);
    g.tri(a, c, d, ca, cb, ca, n, sa, sc, sd);
  };
  const wallC = tc(theme.houses[0]?.walls[0] ?? theme.rock).clone().lerp(tc(theme.rock), alpine ? 1 : 0.35);
  const copingC = shade(wallC, 1.21);
  const center = new THREE.Color(0, 0, 0);
  for (const c of groundCols) center.add(c);
  center.multiplyScalar(1 / 6);
  // Rio e estrada têm chão de prado para o detalhe do shader.
  const landOf = (t: T) => (t === T.Forest ? 1 : t === T.Field ? 2 : t === T.Village ? 3 : 0);
  const ONE_HOT = [0, 1, 2, 3].map((l) => [0, 1, 2, 3].map((k) => (k === l ? 1 : 0)));
  const oneHot = (t: T): number[] => ONE_HOT[landOf(t)];
  const centerSplat = [0, 0, 0, 0];
  for (const e of edges) oneHot(e).forEach((v, k) => (centerSplat[k] += v / 6));
  const topColor = (i: number, a: number, b: number, x: number, z: number): { c: THREE.Color; s: Splat } => {
    const own = groundCols[i];
    const c = own.clone();
    const h0 = oneHot(edges[i]);
    // Pesos de terreno misturados no lugar (um array só por vértice, em vez de um novo a cada mistura).
    const sp = [h0[0], h0[1], h0[2], h0[3]];
    const mixS = (o: number[], t: number) => {
      for (let k = 0; k < 4; k++) sp[k] += (o[k] - sp[k]) * t;
    };
    const sum = a + b;
    if (sum > 0) {
      // Faixa de mistura larga (0,6 do arco) com o limite torcido por ruído da semente e da
      // posição: a fronteira entre terrenos vira lóbulos, não uma reta.
      const sAng = Math.max(0, Math.min(1, b / sum + (bNoise(seed ^ 0x3b0d, x, z) - 0.5) * 0.3)); // 0 no lado do canto i, 1 no lado do canto i+1
      const tA = 0.5 * (1 - smooth(0, 0.6, sAng)), tB = 0.5 * (1 - smooth(0, 0.6, 1 - sAng));
      c.lerp(groundCols[(i + 5) % 6], tA);
      mixS(oneHot(edges[(i + 5) % 6]), tA);
      c.lerp(groundCols[(i + 1) % 6], tB);
      mixS(oneHot(edges[(i + 1) % 6]), tB);
    }
    const tC = 1 - smooth(0, 0.3, sum / N);
    c.lerp(center, tC);
    mixS(centerSplat, tC);
    if (field) {
      const e = field.e(x, z);
      const sand = 1 - smooth(0.03, 0.085, e);
      c.lerp(bank, sand);
      c.multiplyScalar(1 - 0.3 * (1 - smooth(0.004, 0.03, e)));
      for (let k = 0; k < 4; k++) sp[k] *= 1 - sand;
    }
    return { c, s: sp as unknown as Splat };
  };
  /**
   * Saia da borda `i` (virada para o vazio, ou para uma casa que só vai ser ocupada depois): a peça não acaba num paredão. Do lado
   * de fora, na casa vizinha, o chão desce em curva da altura da borda (`skirtDrop`, a mesma conta que a peça que chegar depois
   * faz em `terrain.ts`, então ela fica embaixo do chão novo) até o chão comum, e termina num beiral de areia de ~0,2 de altura,
   * a espessura da ilha. A malha é uma faixa paralela à normal da borda mais um leque de 30° em cada canto, que fica dentro da
   * casa vizinha (o limite dela com a casa do lado é o raio do canto).
   */
  const skirtFor = (i: number, V: (a: number, b: number) => { p: V3; c: THREE.Color; s: Splat }) => {
    const own0 = spec?.own ?? 0;
    const [mx, mz] = edgeMid(i);
    const nrm: V3 = [mx / INR, 0, mz / INR];
    const mouth = opts.bay?.[i];
    const bayX = 2 * mx, bayZ = 2 * mz;
    // O pé da encosta vira terra escura (a cor da lateral do tema), nunca areia cinzenta: é a ilha que desce para a água.
    const soil = shade(tc(theme.side).clone().lerp(tc(theme.sideDark), 0.3), 0.9);
    const floorY = -TILE_T - own0 * LEVEL_STEP;
    const M = 8;
    /** Linhas da saia (fração da largura): mais cerradas junto da borda, onde a boca de água faz o degrau. */
    const FR = [0, 0.03, 0.08, 0.15, 0.3, 0.5, 0.7, 0.85, 1];
    const MF = Math.round(M * 0.5);
    const d0 = (k: number) => Math.max(0, WATER_Y - V(N - k, k).p[1]);
    const rockStyle = theme.relief?.style;
    const layered = rockStyle === 'chamine' || rockStyle === 'falesia';
    // O corte de rocha só entra na costa removível. Nem o dique nem o talhão recebem um paredão.
    const exposure = MAGRA.regional && opts.skirt && !flatCore && !hasWater && !road.paths.length && mouth === undefined
      && (layered || rockStyle === 'serra') && edges[i] !== T.Field ? mulberry32((seed ^ 0x29a5dd) + i * 977) : undefined;
    const rock = exposure && exposure() < (layered ? 0.83 : 0.68) ? tc(theme.relief?.rock ?? theme.rock) : undefined;
    const rockCenter = rock ? 0.38 + exposure!() * 0.24 : 0;
    const rockPhase = rock ? exposure!() * 2 * Math.PI : 0;
    const rockTilt = rock ? (exposure!() - 0.5) * (rockStyle === 'falesia' ? 0.13 : 0.30) : 0;
    /** Boca de água: a encosta cai logo (`SKIRT_CHUTE` níveis em `SKIRT_CHUTE_W` da largura), como a queda que a vizinha mais baixa fará. */
    const SKIRT_CHUTE = 1.15, SKIRT_CHUTE_W = 0.14;
    type P = { p: V3; c: THREE.Color; s: Splat };
    /** Uma coluna da saia: do ponto da borda para fora, na direção (dx, dz), com a altura `hb` (níveis do mundo) na borda. */
    const column = (base: P, dx: number, dz: number, hb: number, keepWater = false, strength = 0, along = 0): P[] => {
      const w = Math.max(skirtWidth(hb), 0.02);
      const grass = base.c;
      const out: P[] = [];
      const bx = base.p[0] - bayX, bz = base.p[2] - bayZ;
      const blend = mouth === undefined ? 0 : bayBlend(mouth, bx, bz);
      const radius = blend ? BAY_RADIUS / Math.hypot(bx, bz) : 0;
      // Conserva as colunas da película de rio. Só o trecho seco entre o fim da película e o pé muda de rumo.
      const from = keepWater ? FR[MF] : 0;
      // Coluna sob a água (o fundo já subiu ao lábio): `ck` = 1 faz o degrau da boca; na margem some.
      const ck = edges[i] === T.Water ? Math.max(0, Math.min(1, (WATER_Y - base.p[1]) / 0.01)) : 0;
      const total = hb + skirtEnd(hb);
      const exposureK = rock ? smooth(0.2, 0.39, total * LEVEL_STEP) * smooth(0.53, 0.20, Math.abs(along - rockCenter))
        * smooth(0, 0.21, Math.min(along, 1 - along)) : 0;
      const seam = layered && exposureK > 0 ? (along - 0.5) * rockTilt + 0.026 * Math.sin(along * 17 + rockPhase) : 0;
      const dropAt = (rho: number) => {
        const n = skirtDrop(hb, rho);
        return ck > 0 ? n + (Math.max(n, Math.min(total, SKIRT_CHUTE * smooth(0, SKIRT_CHUTE_W * w, rho))) - n) * ck : n;
      };
      for (let m = 0; m <= M; m++) {
        // A cor passa do chão da borda para a terra só no flanco e no pé (pela altura que já desceu), nunca para um cinza liso.
        let rho = w * FR[m];
        let drop = dropAt(rho);
        if (strength && coast) drop += strength * (total * bankDrop(FR[m], coast.shelf) - drop);
        const f = smooth(0.35, 1, drop / Math.max(1e-6, total));
        const tint = (MAGRA.soil + strength * 0.22) * f;
        const color = grass.clone().lerp(soil, tint);
        let rockMix = 0;
        if (rock && exposureK > 0) {
          const t = FR[m];
          const face = exposureK * smooth(0.05, 0.25, t) * (1 - smooth(0.68, 0.96, t));
          // Granito quebrado em diagonais; tufo e calcário em estratos quase horizontais, com perfil ondulado.
          const phase = layered
            ? (t + seam) * (rockStyle === 'falesia' ? 22 : 16)
            : along * 23 + t * 11 + rockPhase;
          const fracture = smooth(0.08, 0.9, Math.sin(phase));
          // Aproxima as linhas do meio, formando uma face íngreme e uma prateleira no pé. A ordem
          // das linhas se conserva mesmo nos extremos do ruído. Crista, leques e pé ficam intactos.
          rho += w * face * (0.5 - t) * (0.56 + 0.24 * fracture);
          drop += Math.min(Math.max(0, total - drop), face * fracture * 0.045 / LEVEL_STEP);
          rockMix = face * (0.89 + 0.11 * fracture);
          const light = layered ? (m === 4 ? 1.24 : m === 5 ? 0.69 : 1.04) : 1.21;
          color.lerp(rock, rockMix).multiplyScalar(1 + face * (light - 1 - (layered ? 0.23 : 0.54) * fracture));
        }
        const turn = blend * Math.max(0, (FR[m] - from) / (1 - from));
        const x = base.p[0] + dx * rho + (bx * (radius - 1) - dx * w) * turn;
        const z = base.p[2] + dz * rho + (bz * (radius - 1) - dz * w) * turn;
        out.push({
          // A saia fica um fio abaixo do chão que a vizinha vai ter ali (que segue a mesma curva): sem isso as duas superfícies coincidem e cintilam.
          p: [x, base.p[1] - (drop + SKIRT_UNDER * smooth(0, 0.25, rho)) * LEVEL_STEP, z],
          c: color,
          s: base.s.map((v, j) => (v + (SPLAT_WALL[j] - v) * Math.min(1, tint / 0.7)) * (1 - rockMix)) as unknown as Splat,
        });
      }
      return out;
    };
    const cols: P[][] = [];
    // Os dois lados de um canto livre compartilham o mesmo corte. Perto de uma baía ou vizinha voltam à curva comum.
    const free = (j: number) => !!opts.skirt?.[j] && opts.bay?.[j] === undefined;
    const left = free((i + 5) % 6), right = free((i + 1) % 6);
    const strengthAt = (t: number) => coast && mouth === undefined
      ? 0.88 * smooth(0, 0.45, Math.min(left ? 1 : t, right ? 1 : 1 - t)) : 0;
    // Leque do canto i: do raio do canto (limite com a outra casa) até a normal da borda.
    const wedge = (c: number, base: P, hb: number, rev: boolean) => {
      // No canto cercado as duas saias dividem a mesma coluna radial. Na boca, conservam o leque da costa.
      if (mouth !== undefined && bayBlend(mouth, base.p[0] - bayX, base.p[2] - bayZ) === 1) return [];
      const [cx, cz] = corner(c);
      const l = Math.hypot(cx, cz), ux = cx / l, uz = cz / l;
      const steps = [0, 0.5];
      const list = steps.map((f) => {
        const dx = ux + (nrm[0] - ux) * f, dz = uz + (nrm[2] - uz) * f, dl = Math.hypot(dx, dz);
        return column(base, dx / dl, dz / dl, hb, false, strengthAt(rev ? 1 : 0));
      });
      return rev ? list.reverse() : list;
    };
    // A altura da borda, em níveis do mundo, é a do próprio vértice (perfil da emenda mais o ondulado); perto da água o leito a baixa.
    const hbOf = (v: { p: V3 }) => own0 + v.p[1] / LEVEL_STEP;
    const b0 = V(N, 0), bN = V(0, N);
    cols.push(...wedge(i, b0, hbOf(b0), false));
    for (let k = 0; k <= N; k++) {
      const v = V(N - k, k);
      const keepWater = mouth !== undefined && edges[i] === T.Water && (d0(k) > 0 || d0(Math.max(0, k - 1)) > 0 || d0(Math.min(N, k + 1)) > 0);
      cols.push(column(v, nrm[0], nrm[2], hbOf(v), keepWater, strengthAt(k / N), k / N));
    }
    cols.push(...wedge((i + 1) % 6, bN, hbOf(bN), true));
    // Boca de água: sem película. A água acaba no lábio raso (`OPEN_LIP`) e a encosta cai logo (`SKIRT_CHUTE`); uma película d'água sobre a
    // saia, no material da água, lia como uma fita branca vertical na lateral da peça (espuma da água rasa).
    const same = (a: V3, b: V3) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-7;
    const UPH: V3 = [0, 1, 0];
    for (let j = 0; j + 1 < cols.length; j++) {
      const a = cols[j], b = cols[j + 1];
      for (let m = 0; m < M; m++) {
        const p0 = a[m], p1 = b[m], p2 = b[m + 1], p3 = a[m + 1];
        if (same(p0.p, p1.p)) g.tri(p0.p, p2.p, p3.p, p0.c, p2.c, p3.c, UPH, p0.s, p2.s, p3.s);
        else if (same(p2.p, p3.p)) g.tri(p0.p, p1.p, p2.p, p0.c, p1.c, p2.c, UPH, p0.s, p1.s, p2.s);
        else {
          g.tri(p0.p, p1.p, p2.p, p0.c, p1.c, p2.c, UPH, p0.s, p1.s, p2.s);
          g.tri(p0.p, p2.p, p3.p, p0.c, p2.c, p3.c, UPH, p0.s, p2.s, p3.s);
        }
      }
      // Beiral: do fim da saia ao fundo comum.
      const e0 = a[M], e1 = b[M];
      const dk = shade(soil, 0.7);
      // O beiral da falésia começa já abaixo da relva (a encosta acima dele é o gramado da própria saia).
      if (Math.min(e0.p[1], e1.p[1]) - floorY > 0.004) {
        const f0: V3 = [e0.p[0], floorY, e0.p[2]], f1: V3 = [e1.p[0], floorY, e1.p[2]];
        if (CLIFF.on) cliffQuad(e0.p, e1.p, f1, f0, e0, e1, [0.12, 0.12, 0.12 + e1.p[1] - floorY, 0.12 + e0.p[1] - floorY], nrm);
        else g.quad(e0.p, e1.p, f1, f0, e0.c, e1.c, dk, dk, nrm, SPLAT_WALL);
      }
    }
  };

  const glass: number[] = [];
  let bubbles: [number, number] | undefined;
  for (let i = 0; i < 6; i++) {
    const A = corner(i);
    const B = corner((i + 1) % 6);
    type GroundVertex = { p: V3; c: THREE.Color; s: Splat; rise: number; strength: number };
    const vs = new Map<number, GroundVertex>();
    const V = (a: number, b: number) => {
      const k = a * 64 + b;
      let v = vs.get(k);
      if (!v) {
        const x = (a / N) * A[0] + (b / N) * B[0], z = (a / N) * A[1] + (b / N) * B[1];
        const rise = hill?.node(i, a, b) ?? 0;
        v = { p: [x, groundY(x, z) + liftAt(x, z) + rise, z], ...topColor(i, a, b, x, z), rise, strength: terraceStrength(i, x, z, rise) };
        if (hill && rise > 0.04 && edges[i] !== T.Village) {
          const riser = hillRiser(opts.hill!, x, z);
          if (edges[i] !== T.Forest) v.c.lerp(tc(theme.side), 0.3 * riser);
          else if (rise > 0.3) v.c.lerp(tc(theme.rock), Math.min(0.1, (rise - 0.3) * 0.5));
        }
        // Patamares: o peso de lavoura do miolo das células (0,6) mais a marca do degrau, que tira dali a grade de taipas do plano. A célula
        // da margem passa um pouco para o setor do outro terreno, e a pintura vai com ela pela mesma conta: não há reta no raio.
        const paddy = stepped[i] ? i : edges[i] === T.Field ? -1 : [(i + 5) % 6, (i + 1) % 6].find((j) => stepped[j]) ?? -1;
        const wet = paddy < 0 ? 0 : inPaddy(x, z);
        if (wet) {
          v.c.lerp(groundCols[paddy], wet);
          v.s = [v.s[0] * (1 - wet), v.s[1] * (1 - wet), v.s[2] + (0.6 + 0.08 * v.strength - v.s[2]) * wet, v.s[3] * (1 - wet)];
        }
        vs.set(k, v);
      }
      return v;
    };
    const top = (a: number, b: number, p0: GroundVertex, p1: GroundVertex, p2: GroundVertex, upper: boolean) => {
      wb?.tri(p0, p1, p2);
      if (!hill || !(p0.strength || p1.strength || p2.strength)) {
        g.tri(p0.p, p1.p, p2.p, p0.c, p1.c, p2.c, UP, p0.s, p1.s, p2.s);
        return;
      }
      const faces = hill.terrace(i, a, b, upper, [p0.strength, p1.strength, p2.strength], stepped[i] ? PADDY_SHAPE : cutShape(alpine));
      const mesh = (terraces ??= new Buf(true));
      terracePatches?.push({ offset: mesh.pos.length, source: [p0.p, p1.p, p2.p] });
      for (const { kind, points } of faces) {
        const paddyWall = stepped[i] && kind !== 'bench';
        // Barranco de terra com capim: um tom por patamar, para as curvas não lerem como listras iguais.
        const tone = paddyWall && kind === 'wall' ? mulberry32(Math.floor((points[0].y + points[1].y + points[2].y) / 3 / PADDY_SHAPE.step) * 7919 + 13)() : 0;
        const stone = paddyWall ? (kind === 'wall' ? bankC!.clone().lerp(bankGrass!, 0.2 + 0.5 * tone) : bundC!) : kind === 'wall' ? wallC : kind === 'coping' ? copingC : null;
        const vertices = points.map(({ u, v, y, strength }) => {
          const blend = (a: number, b: number, c: number) => a + (b - a) * u + (c - a) * v;
          const p: V3 = [blend(p0.p[0], p1.p[0], p2.p[0]), y + blend(p0.p[1] - p0.rise, p1.p[1] - p1.rise, p2.p[1] - p2.rise), blend(p0.p[2], p1.p[2], p2.p[2])];
          const c = new THREE.Color(blend(p0.c.r, p1.c.r, p2.c.r), blend(p0.c.g, p1.c.g, p2.c.g), blend(p0.c.b, p1.c.b, p2.c.b));
          if (stone) c.lerp(stone, strength * 0.93);
          // O capim do barranco leva o grão do prado (o material o desenha pelo peso).
          const s = p0.s.map((value, k) => blend(value, p1.s[k], p2.s[k]) * (stone ? 1 - 0.8 * strength : 1) + (paddyWall && k === 0 ? 0.5 * strength : 0)) as unknown as Splat;
          return { p, c, s };
        });
        const [p, q, r] = vertices;
        mesh.tri(p.p, q.p, r.p, p.c, q.c, r.c, UP, p.s, q.s, r.s);
      }
    };
    for (let a = 0; a < N; a++) {
      for (let b = 0; b < N - a; b++) {
        const p0 = V(a, b), p1 = V(a + 1, b), p2 = V(a, b + 1);
        top(a, b, p0, p1, p2, false);
        if (a + b < N - 1) {
          const p3 = V(a + 1, b + 1);
          top(a, b, p1, p3, p2, true);
        }
      }
    }

    // --- Lateral desta borda, em camadas de terra; acompanha o perfil do leito.
    const [mx, mz] = edgeMid(i);
    const nrm: V3 = [mx, 0, mz];
    const side = tc(theme.side);
    const sideDark = tc(theme.sideDark);
    const midC = side.clone().lerp(sideDark, 0.35);
    // Camadas de baixo (solo e rocha): cores e fronteira sorteadas por um gerador derivado da semente
    // (não mexe no `rng` da peça). Onde o entorno é mar, a rocha é bem escura, como falésia na água.
    const rs = mulberry32(((seed ^ 0x51de7a1) + i * 977) >>> 0);
    const jit = (a: number) => 1 + (rs() - 0.5) * 2 * a;
    const soilC = midC.clone().lerp(sideDark, 0.55).multiplyScalar(jit(0.14));
    const rockBase = new THREE.Color(0.16, 0.15, 0.15).lerp(sideDark, theme.surround === 'mar' ? 0.15 : 0.35);
    const rockTop = rockBase.clone().multiplyScalar(jit(0.2));
    const rockBot = rockTop.clone().multiplyScalar(0.7);
    const rockY: number[] = [];
    // A faixa de rocha acompanha a espessura da base, sem projetar lascas abaixo da peça rasa.
    const rockScale = Math.min(1, TILE_T / 0.28);
    for (let k = 0; k <= N; k++) rockY.push((-0.16 - rs() * 0.05) * rockScale);
    // Relevo (R2): a parede desce até o fundo comum (`floor`, o mesmo de uma peça no nível 0), qualquer que seja a
    // vizinha, então não há fresta em nenhuma ordem de colocação. Onde a vizinha é mais baixa é um penhasco (`cliff`):
    // o solo raso por cima e a rocha em camadas (cor do tema) até o chão.
    const cliff = !!lv && (lv.placed ? edgeLv(i) > 0 : lv.nb[i] < lv.own);
    // Relevo por peça: a vizinha já assentada (terra com terra) tem a parede dela naquela emenda, no mesmo perfil: esta fica de fora.
    const hidden = !!lv?.placed?.[i] && !isStrict(edges[i]);
    const floor = -TILE_T - (lv?.own ?? 0) * LEVEL_STEP;
    const rockC = tc(theme.relief?.rock ?? theme.rock);
    // Borda de terra virada para o vazio com altura: em vez de um paredão, uma saia (encosta arredondada que desce do lado de fora).
    const skirted = (!!spec && !hidden && !lv?.placed?.[i]) || (!spec && !!opts.skirt?.[i]);
    if (skirted) skirtFor(i, V);
    // Encostas: a borda baixa e reta (divisa sem par) tem a parede inteira num trecho só, em vez de um por divisão da malha.
    let wallStep = 1;
    const shore = opts.lone?.[i] && !!opts.hill?.corners && !skirted && edges[i] !== T.Water;
    if (hill && !lv && !hasWater && !skirted && !shore) {
      const yRef = V(N, 0).p[1];
      let same = true;
      for (let k = 1; k <= N && same; k++) same = Math.abs(V(N - k, k).p[1] - yRef) < 1e-4;
      if (same) wallStep = N;
    }
    for (let k = 0; k < N && !hidden; k += wallStep) {
      if (skirted) continue;
      const v0 = V(N - k, k), v1 = V(N - k - wallStep, k + wallStep);
      const [x0, y0, z0] = v0.p, [x1, y1, z1] = v1.p;
      const l0 = shade(v0.c, 0.72), l1 = shade(v1.c, 0.72);
      if (shore) {
        // A faixa afina até zero nos cantos. Cada lado fica no seu setor da casa vazia, mesmo no encontro de três peças.
        // A crista conserva os vértices do terreno. O pé acompanha a pedra do tema e clareia ao encontrar a margem.
        const flank = (x: number, y: number, z: number, j: number): V3[] => {
          const s = j / N;
          const spread = Math.sin(Math.PI * s);
          const w = (0.20 + 0.022 * Math.sin(9 * s + i + seed % 13)) * spread;
          const row = (d: number, h: number): V3 => [x + mx * w * d, y + (Math.min(floor, y) - y) * h, z + mz * w * d];
          return [row(0, 0), row(0.43, 0.18), row(0.82, 0.54), row(1, 1)];
        };
        const a = flank(x0, y0, z0, k), b = flank(x1, y1, z1, k + 1);
        const stone = rockC.clone().lerp(side, 0.35).multiplyScalar(0.96 + 0.06 * Math.sin(i + seed % 17 + k * 0.7));
        const beach = stone.clone().lerp(bank, 0.68);
        const c = v0.c.clone().lerp(stone, 0.30), d = v1.c.clone().lerp(stone, 0.30);
        if (CLIFF.on) {
          for (let j = 0; j < 3; j++) cliffQuad(a[j], b[j], b[j + 1], a[j + 1], v0, v1, [y0 - a[j][1], y1 - b[j][1], y1 - b[j + 1][1], y0 - a[j + 1][1]], nrm);
          continue;
        }
        g.quad(a[0], b[0], b[1], a[1], v0.c, v1.c, d, c, nrm);
        g.quad(a[1], b[1], b[2], a[2], c, d, stone, stone, nrm);
        g.quad(a[2], b[2], b[3], a[3], stone, stone, beach, beach, nrm);
        continue;
      }
      if (lv) {
        // Camadas de cima para baixo, cada borda presa à anterior (a rampa baixa o topo da parede: nada sobe acima dele).
        const cut = (y: number, r: number) => {
          const b = Math.min(y - 0.05, -0.05, y);
          const m = Math.min(-0.11, b);
          const q = Math.min(r, m);
          return [y, b, m, q, Math.min(-TILE_T, q)];
        };
        const L0 = liftAt(x0, z0), L1 = liftAt(x1, z1);
        const A = cut(y0 - L0, rockY[k]).map((v) => v + L0), B = cut(y1 - L1, rockY[k + 1]).map((v) => v + L1);
        const flat = (j: number) => A[j - 1] - A[j] > 1e-4 || B[j - 1] - B[j] > 1e-4;
        const layer = (j: number, ca: THREE.Color, cb: THREE.Color, cc: THREE.Color, cd: THREE.Color) => {
          if (flat(j)) g.quad([x0, A[j - 1], z0], [x1, B[j - 1], z1], [x1, B[j], z1], [x0, A[j], z0], ca, cb, cc, cd, nrm);
        };
        if (CLIFF.on) {
          // Uma parede só, do topo ao fundo comum: os estratos são do material.
          const q0 = Math.min(floor, y0 - 0.11), q1 = Math.min(floor, y1 - 0.11);
          cliffQuad([x0, y0, z0], [x1, y1, z1], [x1, q1, z1], [x0, q0, z0], v0, v1, [0, 0, y1 - q1, y0 - q0], nrm);
        } else if (cliff) {
          layer(1, l0, l1, l1, l0);
          layer(2, side, side, midC, midC);
          // Rocha em camadas: faixas de ~0,13 com o valor sorteado por faixa e por trecho, mais escura para baixo.
          const rr = rockC.clone().lerp(sideDark, 0.15);
          // Faixas horizontais (grade fixa de 0,13 sob o nível da peça) do topo da parede, que segue o perfil da borda, até o fundo.
          const wallTop = Math.max(A[2], B[2]);
          const edgesAbs = [wallTop];
          for (let j = Math.ceil((-0.11 - wallTop) / 0.13); ; j++) {
            const y = -0.11 - 0.13 * j;
            if (y <= floor + 0.04) break;
            if (y < wallTop - 0.03) edgesAbs.push(y);
          }
          edgesAbs.push(floor);
          const depth = (y: number) => 1 - 0.38 * Math.min(1, Math.max(0, (wallTop - y) / (wallTop - floor)));
          for (let j = 0; j + 1 < edgesAbs.length; j++) {
            const ta = Math.min(A[2], edgesAbs[j]), tb = Math.min(B[2], edgesAbs[j]);
            const bot = edgesAbs[j + 1];
            const jit = 0.9 + rs() * 0.2;
            if (ta - bot < 1e-4 && tb - bot < 1e-4) continue;
            // O pé do paredão se perde na areia e na espuma do entorno (a casa vazia entre platôs não vira um poço escuro).
            const foot = (y: number) => (terr ? 0.7 * smooth(wallTop - 0.55, floor, y) : 0);
            const ct = rr.clone().multiplyScalar(depth(edgesAbs[j]) * jit).lerp(bank, foot(edgesAbs[j])), cb = rr.clone().multiplyScalar(depth(bot) * jit * (j % 2 ? 0.94 : 1)).lerp(bank, foot(bot));
            g.quad([x0, ta, z0], [x1, tb, z1], [x1, Math.min(bot, tb), z1], [x0, Math.min(bot, ta), z0], ct, ct, cb, cb, nrm);
          }
        } else {
          layer(1, l0, l1, l1, l0);
          layer(2, side, side, midC, midC);
          layer(3, midC, midC, soilC, soilC);
          layer(4, rockTop, rockTop, rockBot, rockBot);
          // Extensão do relevo: continua a rocha até o fundo comum (só aparece na beira aberta do mapa).
          if (A[4] - floor > 1e-4 || B[4] - floor > 1e-4) g.quad([x0, A[4], z0], [x1, B[4], z1], [x1, floor, z1], [x0, floor, z0], rockBot, rockBot, shade(rockBot, 0.8), shade(rockBot, 0.8), nrm);
        }
        // Corte da água na lateral (só aparece na beira aberta do mapa, como num aquário), na altura da água da rampa.
        const r0 = rampY(x0, z0), r1 = rampY(x1, z1);
        const w0 = WATER_Y + r0, w1 = WATER_Y + r1;
        if (hasWater && (!fallHi.includes(i) || opts.lone?.[i]) && ((y0 - r0 < WATER_Y - 0.001 && inWater(x0, z0)) || (y1 - r1 < WATER_Y - 0.001 && inWater(x1, z1)))) {
          const c0 = Math.min(y0, w0), c1 = Math.min(y1, w1);
          glass.push(g.pos.length);
          g.quad([x0, w0, z0], [x1, w1, z1], [x1, c1, z1], [x0, c0, z0], waterSide, waterSide, waterDeep, waterDeep, [mx * 1.01, 0, mz * 1.01]);
        }
        continue;
      }
      // Cada camada fica abaixo da de cima: a borda de uma peça de platô pode descer abaixo do pé (relevo suave, cota negativa), e as
      // camadas em cota fixa subiam acima do chão como uma lâmina de parede em pé na emenda.
      const b0 = Math.min(y0 - 0.05, -0.05), b1 = Math.min(y1 - 0.05, -0.05);
      const m0 = Math.min(-0.11, b0), m1 = Math.min(-0.11, b1);
      const r0 = Math.min(rockY[k], m0), r1 = Math.min(rockY[k + wallStep], m1);
      const f0 = Math.min(-TILE_T, r0), f1 = Math.min(-TILE_T, r1);
      if (CLIFF.on) cliffQuad([x0, y0, z0], [x1, y1, z1], [x1, f1, z1], [x0, f0, z0], v0, v1, [0, 0, y1 - f1, y0 - f0], nrm);
      else {
        g.quad([x0, y0, z0], [x1, y1, z1], [x1, b1, z1], [x0, b0, z0], l0, l1, l1, l0, nrm);
        g.quad([x0, b0, z0], [x1, b1, z1], [x1, m1, z1], [x0, m0, z0], side, side, midC, midC, nrm);
        g.quad([x0, m0, z0], [x1, m1, z1], [x1, r1, z1], [x0, r0, z0], midC, midC, soilC, soilC, nrm);
        g.quad([x0, r0, z0], [x1, r1, z1], [x1, f1, z1], [x0, f0, z0], rockTop, rockTop, rockBot, rockBot, nrm);
      }
      // Corte da água na lateral (só aparece na beira aberta do mapa, como num aquário).
      if ((y0 < WATER_Y - 0.001 && inWater(x0, z0)) || (y1 < WATER_Y - 0.001 && inWater(x1, z1))) {
        const c0 = Math.min(y0, WATER_Y), c1 = Math.min(y1, WATER_Y);
        glass.push(g.pos.length);
        g.quad([x0, WATER_Y, z0], [x1, WATER_Y, z1], [x1, c1, z1], [x0, c0, z0], waterSide, waterSide, waterDeep, waterDeep, [mx * 1.01, 0, mz * 1.01]);
      }
    }
  }

  const terraceStart = terraces ? g.pos.length : undefined;
  if (terraces) {
    g.pos.append(terraces.pos);
    g.col.append(terraces.col);
    g.spl.append(terraces.spl);
  }
  const groundEnd = g.pos.length;
  // Dissolve apenas o tapete pintado na passagem para a vinha ou o trigo.
  // A largura oscila ao longo da borda. As touceiras e as demais fileiras ficam no lugar.
  if (tulips && opts.bandMargins) {
    for (let side = 0; side < 6; side++) {
      if (!(opts.bandMargins & (1 << side))) continue;
      const [mx, mz] = edgeMid(side);
      for (let i = 0, j = 2; i < groundEnd; i += 3, j += 4) {
        if (!g.spl.a[j]) continue;
        const x = g.pos.a[i], z = g.pos.a[i + 2];
        const d = INR - (x * mx + z * mz) / INR;
        if (d >= 0.25) continue;
        const along = (x * mz - z * mx) / INR;
        const width = 0.18 + 0.05 * Math.sin(13 * along) + 0.02 * Math.sin(31 * along);
        // O peso da lavoura controla a cobertura do material entre 0,36 e 0,78.
        const k = Math.min(1, Math.max(0, d / width));
        g.spl.a[j] *= 0.25 + 0.75 * k * k * (3 - 2 * k);
      }
    }
  }
  const chimneyHomes: V2[] = [];
  // --- Lugares reservados para construções especiais (a decoração desvia deles).
  const sectorAt = (x: number, z: number) => {
    let best = 0, bd = -Infinity;
    for (let i = 0; i < 6; i++) {
      const [mx, mz] = EDGE_MIDS[i];
      if (x * mx + z * mz > bd) (bd = x * mx + z * mz), (best = i);
    }
    return best;
  };
  /** Cor e pesos de terreno do chão no ponto (os da malha do topo), para o que assenta nele não abrir borda. */
  const groundAt = (x: number, z: number) => {
    const i = sectorAt(x, z), [ax, az] = corner(i), [bx, bz] = corner((i + 1) % 6), k = N / (ax * bz - az * bx);
    return topColor(i, (x * bz - z * bx) * k, (ax * z - az * x) * k, x, z);
  };
  const reserved: [number, number, number][] = [];
  // O portal da via, quando a peça tem: a parada se afasta dele, também onde o trilho o tirou, para a peça não mudar com a chegada do trem.
  let gateAt: V2 | undefined;
  const taken: V2[] = [];
  const free = (x: number, z: number, minD: number) => {
    for (const [tx, tz] of taken) if ((tx - x) ** 2 + (tz - z) ** 2 < minD * minD) return false;
    for (const [rx, rz, rr] of reserved) if ((rx - x) ** 2 + (rz - z) ** 2 < rr * rr) return false;
    return true;
  };
  /** O ponto está dentro da peça, a `m` ou mais de toda borda? */
  const inHex = (x: number, z: number, m: number) => {
    for (let e = 0; e < 6; e++) if (!((x * EDGE_MIDS[e][0] + z * EDGE_MIDS[e][1]) / INR < INR - m)) return false;
    return true;
  };
  // O Centro da vila reserva a praça dele, que cresce com `Theme.centerScale`.
  const centerSpot: [number, number, number] = [0, 0, 0.3 * centerK];
  if (opts.center) reserved.push(centerSpot);

  // --- Nascente: poça brilhante no meio da água (acima dela um fio) e junco em volta, dentro da margem.
  if (opts.spring && field) {
    // Borbulho: bolhas miúdas soltas, mais cerradas no olho d'água. Um disco cheio lia como prato branco boiando.
    const pool = shade(tc(theme.water), 1.6).lerp(WHITE, 0.45), bub = mulberry32(seed ^ 0x5b0c), from = g.pos.length;
    for (let k = 0; k < 26; k++) {
      const t = (k + 0.5) / 26, a = k * 2.39996 + bub() * 0.5, d = 0.13 * Math.pow(t, 0.8), r = (0.022 - 0.011 * t) * (0.75 + bub() * 0.5);
      disc(g, Math.cos(a) * d, Math.sin(a) * d, r, WATER_Y + 0.006 + 0.002 * (1 - t), k < 9 ? WHITE.clone().multiplyScalar(1.25) : pool, 7);
    }
    bubbles = [from, g.pos.length];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + 0.4, d = 0.16 + (k % 2) * 0.04;
      D('reed', Math.cos(a) * d, 0, Math.sin(a) * d, rng() * 6, randRange(rng, 0.8, 1.2), WHITE);
    }
  }
  // --- Rios e lagos: plantas na água e na margem (a superfície já saiu com o leito).
  if (field) {
    const lake = shape.lake && water.idx.length >= 2;
    // Vitórias-régias na água parada: no lago, ou perto da margem do rio.
    let lilies = randInt(rng, 0, lake ? 4 : water.idx.length >= 3 ? 3 : 1) + (lake ? 1 : 0);
    for (let tries = 0; lilies > 0 && tries < 40; tries++) {
      const x = (rng() - 0.5) * 1.7, z = (rng() - 0.5) * 1.7;
      const d = field.e(x, z);
      if (d > -0.035 || (!lake && d < -0.09) || Math.hypot(x, z) > INR - 0.08) continue;
      // Os sorteios ficam: sem a planta, o resto da peça não muda.
      const turn = rng() * 6, leaf = vary(rng, tc(theme.lily));
      if (theme.lilies !== false) D('lily', x, WATER_Y - 0.0095, z, turn, 1, leaf);
      lilies--;
    }
    // Juncos na beira: pontos sorteados que caem na faixa logo fora da linha d'água.
    scatter(320, Math.round(320 * Math.max(0.35, detail)), 0x0e0457, rng, (r, emit) => {
      const x = (r() - 0.5) * 2, z = (r() - 0.5) * 2;
      const d = field.e(x, z);
      if (d < 0.004 || d > 0.032 || Math.hypot(x, z) > INR - 0.03) return;
      const turn = r() * 6, scale = randRange(r, 0.8, 1.3);
      if (emit) D('reed', x, 0, z, turn, scale, WHITE);
    });
  }

  // --- Estradas: trilho, terra, pedra ou areia.
  const roadStart = g.pos.length;
  /** Trechos de `g.pos` onde banca não pisa, além das ruas: a estrada desenhada e o tablado do marco da era. */
  const noStall: [number, number][] = [];
  /** Trechos do dique na malha do chão: o `drape` das Encostas os ergue inteiros. */
  const dikeSpans: [number, number][] = [];
  /** O leito das outras vias, que sobe com uma folga só: com uma por triângulo ele cobria os sulcos e as pedras nos trechos de morro. */
  const bedSpans: [number, number][] = [];
  let viaOut: Via | undefined;
  if (road.idx.length) {
    // A ferrovia que chegou (`Theme.railway`): o trilho no lugar da estrada, no mesmo traçado.
    const iron = opts.railway ? theme.railway : undefined, via = iron ? 'rail' : theme.road;
    const look = iron ? undefined : theme.roadLook, brick = look?.kind === 'klinker', earth = look?.kind === 'terra';
    /** Via cuja beira se desfaz no chão: a areia e a terra batida. */
    const soft = via === 'sand' || earth;
    const bed = tc(iron?.bed ?? look?.bed ?? theme.roadBed);
    const det = tc(iron?.rail ?? look?.detail ?? theme.roadDetail);
    const ridge = earth ? tc(look!.alt) : bed;
    const sleeper = tc(iron?.sleeper ?? theme.sleeper);
    const sr = mulberry32((seed ^ 0x57e95) >>> 0);
    viaOut = { spans: [], axis: road.paths.map((p) => Float32Array.from(p.pts.flat())), half: road.paths[0].hw, soft };
    /** Anota na via o que a malha ganhou desde `from`. */
    const lay = (kind: ViaKind, from: number) => void (g.pos.length > from && viaOut!.spans.push([kind, from, g.pos.length]));
    /** O caminho deslocado de `off` para o lado. */
    const side = (pts: V2[], off: number) =>
      pts.map((q, k) => {
        const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
        // Na borda da peça a seção fica na linha da divisa, como a da vizinha; pela corda da curva as duas pontas não casavam.
        const rim = Math.hypot(q[0], q[1]);
        if (rim > INR - 0.01) {
          const o = ((k ? 1 : -1) * off) / rim;
          return [q[0] - q[1] * o, q[1] + q[0] * o] as V2;
        }
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [q[0] - ((b[1] - a[1]) / l) * off, q[1] + ((b[0] - a[0]) / l) * off] as V2;
      });
    /** Onde fica cada paralelepípedo da estrada de pedra. */
    const stones = (pts: V2[], put: (x: number, z: number, tx: number, tz: number) => void) =>
      alongPath(pts, 0.012, 0.032, (cx, cz, tx, tz, k) => {
        for (const off of [-0.052, -0.017, 0.018, 0.053]) {
          const o = off + (k % 2 ? 0.017 : 0);
          if (Math.abs(o) <= 0.07) put(cx - tz * o, cz + tx * o, tx, tz);
        }
      });
    // --- Caminho de areia (`road: 'sand'`): miolo batido, beira de areia solta que se desfaz no chão e rastros. Onde a via
    // morre (fim de linha) ou sai para uma casa vazia (`lone`/`skirt`, que refazem a peça quando a vizinha chega) ela esmaece um pouco.
    type SandV = { p: V3; c: THREE.Color; s: Splat };
    const openEnds = road.idx.filter((i) => opts.lone?.[i] || opts.skirt?.[i]).map(edgeMid);
    /** 1 no caminho pisado, menos a caminho de uma borda aberta. Não chega a 0: quem joga lê ali que a borda é de estrada. */
    const open = earth ? 0.88 : 0.62;
    const trod = (x: number, z: number) => openEnds.reduce((f, [mx, mz]) => Math.min(f, open + (1 - open) * smooth(0, 0.4, INR - (x * mx + z * mz) / INR)), 1);
    /** Cor e pesos do chão no ponto, para a beira se juntar a ele sem degrau. */
    const soil = (x: number, z: number) => {
      const i = Math.floor((((Math.atan2(z, x) - Math.atan2(corner(0)[1], corner(0)[0])) / (Math.PI / 3)) % 6 + 6) % 6);
      for (let k = 0; ; k++) {
        const e = (i + k) % 6, [ax, az] = corner(e), [bx, bz] = corner((e + 1) % 6), d = ax * bz - az * bx;
        const a = (x * bz - z * bx) / d, b = (ax * z - az * x) / d;
        if (k < 5 && (a < -1e-6 || b < -1e-6)) continue;
        return topColor(e, a * N, b * N, x, z);
      }
    };
    /** Vértice a `loose` de areia solta (0 = miolo batido, 1 = chão), com `f` do caminho ainda pisado. */
    const sandAt = (x: number, z: number, y: number, loose: number, f: number, tone = bed): SandV => {
      const k = 1 - (1 - loose) * f;
      if (k <= 0) return { p: [x, y, z], c: tone, s: PAVED };
      const ground = soil(x, z);
      // Os pesos vão junto com a cor: um vértice cor de chão sem o peso dele ficava liso e desenhava o contorno da fita.
      return { p: [x, y, z], c: tone.clone().lerp(ground.c, k), s: PAVED.map((w, j) => w + (ground.s[j] - w) * k * k) as unknown as Splat };
    };
    /**
     * Cruzamento: ramos e largo se cobrem, e com um recorte de beira para cada um a mistura saía em lascas. Ali o quanto de areia solta há (0
     * a 1) sai só do ponto, igual para todos: a distância ao ramo mais perto ou ao meio do largo, com a beira comida aqui e ali.
     */
    const merged = road.idx.length > 2, ph = (seed % 997) * 0.37;
    /** Distância do ponto ao ramo mais perto, em meias larguras. */
    const offRoad = (x: number, z: number) => {
      let near = Infinity;
      for (const q of road.paths) for (let k = 1; k < q.pts.length; k++) {
        const [ax, az] = q.pts[k - 1], dx = q.pts[k][0] - ax, dz = q.pts[k][1] - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        near = Math.min(near, Math.hypot(x - ax - dx * t, z - az - dz * t) / q.hw);
      }
      return near;
    };
    const looseAt = (x: number, z: number) => {
      const near = offRoad(x, z);
      let room = 1;
      for (let e = 0; e < 6; e++) room = Math.min(room, INR - (x * edgeMid(e)[0] + z * edgeMid(e)[1]) / INR);
      const bite = 0.5 + 0.25 * (Math.sin(x * 31 + ph) + Math.sin(z * 27 + ph * 1.7 + 2 * Math.sin(x * 17)));
      const eat = 1 - 0.3 * bite * smooth(0.02, 0.2, room);
      return Math.max(0, Math.min(1, (near / eat - 0.5) / 1.1, (Math.hypot(x, z) / eat - 0.27) / 0.14));
    };
    const sandY = (loose: number) => BED_Y - 0.0022 * loose;
    const sandQuad = (a: SandV, b: SandV, c: SandV, d: SandV) => {
      g.tri(a.p, b.p, c.p, a.c, b.c, c.c, UP, a.s, b.s, c.s);
      g.tri(a.p, c.p, d.p, a.c, c.c, d.c, UP, a.s, c.s, d.s);
    };
    /** Distância do ponto à divisa mais próxima. */
    const roomAt = (x: number, z: number) => [0, 1, 2, 3, 4, 5].reduce((d, e) => Math.min(d, INR - (x * edgeMid(e)[0] + z * edgeMid(e)[1]) / INR), 1);
    /**
     * Rastro que não anda em régua (`roadLook.wander`): por ponto do caminho, quanto a via toda desvia, a beira e o sulco de cada lado (centro, largura e
     * quanto está marcado) e o quanto a crista falha. Na divisa tudo volta à medida de sempre, igual à da vizinha.
     */
    const mainWay = Math.floor(mulberry32((seed ^ 0x51c9) >>> 0)() * road.paths.length);
    function trackOf(pts: readonly V2[], n: number) {
      const wr = mulberry32((seed ^ 0x77a3 ^ (n * 977)) >>> 0), stray = look?.wander ?? 0;
      const wave = () => {
        const a = wr() * 6.28, b = wr() * 6.28, f = 0.5 + wr() * 0.6, h = 1.5 + wr() * 1.2;
        return (t: number) => Math.sin(t * 6.28 * f + a) * 0.65 + Math.sin(t * 6.28 * h + b) * 0.35;
      };
      const sway = wave(), both = wave(), bald = wave(), own = [wave(), wave()], wide = [wave(), wave()], worn = [wave(), wave()], rim = [wave(), wave()];
      // No cruzamento um caminho manda e os outros se apagam no largo; fora dele um dos sulcos é mais fraco que o outro.
      const weak = wr() < 0.5 ? 0 : 1, side0 = merged && n !== mainWay;
      return pts.map(([x, z], k) => {
        const t = k / (pts.length - 1);
        const room = roomAt(x, z);
        // Os ramos do cruzamento dividem o sulco na saída: ali ele só se mexe mais para dentro, e o do ramo fraco some antes de os dois se separarem.
        const env = stray * (merged ? smooth(0.06, 0.3, room) : smooth(0.01, 0.24, room)), out = side0 ? stray * smooth(0.03, 0.26, room) : 0;
        const ruts = [0, 1].map((w) => {
          const s = w ? 1 : -1, gone = Math.max(0, Math.min(0.95, 0.25 + 0.85 * worn[w](t) + (w === weak ? 0.3 : 0)));
          return { at: s * 0.45 + env * (0.12 * both(t) + 0.09 * own[w](t)), wide: 1 + env * 0.65 * wide[w](t), mark: (1 - env * gone) * (1 - out) + out * 0.25 * Math.max(0, worn[w](t + 0.3)) };
        });
        return { env, ruts, sway: env * 0.3 * sway(t), rim: rim.map((r) => env * 0.3 * r(t)), bald: env * Math.max(0, Math.min(1, 0.45 + 0.9 * bald(t))) };
      });
    }
    function sandRibbon(p: Path, n: number) {
      // No fim de linha o rastro passa um pouco do miolo da peça, afinando até sumir.
      const tail = road.idx.length === 1 ? 4 : 0, pts = [...p.pts];
      for (let k = 1; k <= tail; k++) {
        const [ax, az] = p.pts[p.pts.length - 2], [bx, bz] = p.pts[p.pts.length - 1], l = Math.hypot(bx - ax, bz - az) || 1;
        pts.push([bx + ((bx - ax) / l) * 0.06 * k, bz + ((bz - az) / l) * 0.06 * k]);
      }
      const jr = mulberry32((seed ^ 0x5a4d ^ (n * 977)) >>> 0);
      // Seis fios, de fora para fora: chão, areia solta, miolo | miolo, areia solta, chão.
      // Na terra, entre os dois do miolo vão os sulcos das rodas e a crista de capim. No cruzamento os sulcos vão por cima de todos os ramos.
      const ruts = earth && !merged;
      const lanes = ruts ? [-1.45, -1.05, -0.7, -0.54, -0.36, -0.2, 0.2, 0.36, 0.54, 0.7, 1.05, 1.45] : [-1.6, -1.05, -0.5, 0.5, 1.05, 1.6], last = lanes.length - 1;
      const sides = lanes.map((o) => side(pts, o * p.hw)), track = ruts ? trackOf(pts, n) : undefined;
      const wob = [0, 0];
      let prev: SandV[] = [];
      for (let k = 0; k < pts.length; k++) {
        const [cx, cz] = pts[k];
        // A largura da beira anda aos solavancos; na divisa ela volta à medida de sempre, igual à da vizinha.
        const room = roomAt(cx, cz);
        for (let w = 0; w < 2; w++) wob[w] = wob[w] * 0.3 + (jr() - 0.5) * 1.1;
        const past = Math.max(0, k - (p.pts.length - 1)) / (tail || 1);
        const f = trod(cx, cz) * (1 - smooth(0, 1, past));
        const row = lanes.map((o, j) => {
          const loose = Math.abs(o) > 1.3 ? 1 : Math.abs(o) > 0.8 ? (earth ? 0.2 : 0.45) : 0;
          const jag = merged ? 1 : 1 + wob[o < 0 ? 0 : 1] * smooth(0.02, 0.2, room) * (loose === 1 ? 0.55 : loose ? 0.35 : 0.2);
          const grow = jag * (0.3 + 0.7 * f);
          let [sx, sz] = sides[j][k];
          const way = track?.[k], rut = j > 1 && j < 10 ? way?.ruts[j < 6 ? 0 : 1] : undefined;
          if (way) {
            // `at` é a distância ao eixo, em meias larguras: a do sulco, com os quatro fios dele, ou a da beira.
            // O sulco nunca passa da beira do lado dele: os fios guardam a ordem, senão a fita se dobra.
            const verge = 1.05 * (1 + way.rim[o < 0 ? 0 : 1]) - (1.05 - Math.abs(o)) * 0.3, free = rut ? rut.at + (o - Math.sign(o) * 0.45) * rut.wide : 0;
            const to = rut ? (o < 0 ? Math.max(-verge, free) : Math.min(verge, free)) : o * (1 + (Math.abs(o) > 0.8 ? way.rim[o < 0 ? 0 : 1] : 0));
            const off = (rut && Math.abs(o) < 0.3 ? (o < 0 ? Math.min(-0.06, to) : Math.max(0.06, to)) : to) + way.sway;
            sx = cx + ((sx - cx) * off) / o; sz = cz + ((sz - cz) * off) / o;
          }
          const x = cx + (sx - cx) * grow, z = cz + (sz - cz) * grow, lie = merged ? looseAt(x, z) : loose;
          const at = Math.abs(o), tone = !ruts || at > 0.6 ? bed : at > 0.3 ? bed.clone().lerp(det, (0.75 + jr() * 0.25) * (rut?.mark ?? 1)) : bed.clone().lerp(ridge, (0.25 + jr() * 0.75) * (1 - (way?.bald ?? 0)));
          return sandAt(x, z, sandY(lie), lie, f, tone);
        });
        // Cada quadrilátero começa num vértice de dentro, menos os de fora, que começam no chão (`tests/roads.ts` lê o primeiro).
        if (k) for (let j = 0; j < last; j++) {
          if (j === 0) sandQuad(prev[0], prev[1], row[1], row[0]);
          else if (j === last - 1) sandQuad(prev[last], row[last], row[j], prev[j]);
          else if (j === 1) sandQuad(prev[2], row[2], row[1], prev[1]);
          else sandQuad(prev[j], prev[j + 1], row[j + 1], row[j]);
        }
        prev = row;
      }
    }
    /** Pegadas em duas filas desencontradas (a caravana) e uns montinhos de areia espirrados na beira. */
    function sandPrints(p: Path) {
      const pr = mulberry32((seed ^ 0x9e6a5 ^ (road.paths.indexOf(p) * 977)) >>> 0);
      const mark = (x: number, z: number, tx: number, tz: number, long: number, wide: number, y: number, c: THREE.Color) =>
        g.quad([x - tx * long, y, z - tz * long], [x - tz * wide, y, z + tx * wide], [x + tx * long, y, z + tz * long], [x + tz * wide, y, z - tx * wide], c, c, c, c, UP, PAVED);
      for (const lane of [-1, 1]) {
        alongPath(p.pts, lane < 0 ? 0.03 : 0.065, 0.07, (cx, cz, tx, tz, k) => {
          const o = lane * p.hw * 0.32 + (k % 2 ? 0.01 : -0.01) + (pr() - 0.5) * 0.012, x = cx - tz * o, z = cz + tx * o;
          const deep = 0.35 + pr() * 0.3;
          if (trod(cx, cz) > 0.6 && inHex(x, z, 0.03)) mark(x, z, tx, tz, 0.014, 0.008, BED_Y + 0.0075, bed.clone().lerp(det, deep));
        });
      }
      alongPath(p.pts, 0.08, 0.17, (cx, cz, tx, tz) => {
        const o = (pr() < 0.5 ? -1 : 1) * p.hw * (1.35 + pr() * 0.55), turn = (pr() - 0.5) * 0.8;
        const x = cx - tz * o, z = cz + tx * o, size = 0.007 + pr() * 0.01;
        if (trod(cx, cz) > 0.6 && inHex(x, z, 0.03)) mark(x, z, tx - tz * turn, tz + tx * turn, size * 1.5, size * 0.7, BED_Y + 0.0075, bed.clone().lerp(det, pr() * 0.2));
      });
    }
    /** Terra: os sulcos do cruzamento (da cor do leito nas duas beiras deles), o capim da crista e da margem e as folhas que o vento junta na beira. */
    function earthMarks(p: Path) {
      const nth = road.paths.indexOf(p), lift = BED_Y + 0.0065 + (nth === mainWay ? road.paths.length : nth) * 0.0003;
      const track = trackOf(p.pts, nth), out = side(p.pts, p.hw), er = mulberry32((seed ^ 0x2b6d ^ (nth * 977)) >>> 0);
      /** Um sulco por cima do leito: centro e largura em meias larguras, e o quanto ele marca em cada ponto. */
      const rutLine = (from: number, to: number, f: (k: number) => { at: number; wide: number; mark: number }) => {
        const rows = [];
        for (let k = from; k <= to; k++) {
          const { at, wide, mark } = f(k), [x, z] = p.pts[k], [ox, oz] = out[k];
          rows.push({ mark, c: bed.clone().lerp(det, Math.max(0.01, mark)), v: [-0.25 * wide, 0, 0.25 * wide].map((d) => [x + (ox - x) * (at + d), lift, z + (oz - z) * (at + d)] as V3) });
        }
        for (let k = 1; k < rows.length; k++) {
          const { c: c0, v: [a0, b0, d0], mark: m0 } = rows[k - 1], { c: c1, v: [a1, b1, d1], mark: m1 } = rows[k];
          if (m0 + m1 < 0.04) continue;
          g.quad(b0, a0, a1, b1, c0, bed, bed, c1, UP, PAVED);
          g.quad(b0, d0, d1, b1, c0, bed, bed, c1, UP, PAVED);
        }
      };
      const last = p.pts.length - 1;
      if (merged) for (const w of [0, 1]) rutLine(0, last, (k) => ({ ...track[k].ruts[w], at: track[k].ruts[w].at + track[k].sway }));
      // O desvio de quem fugiu da poça: sai de um dos sulcos, passa por fora e volta.
      else if (look!.wander && last > 14 && er() < 0.65) {
        const from = 3 + Math.floor(er() * (last - 12)), long = 7 + Math.floor(er() * 4), to = Math.min(last - 2, from + long), w = er() < 0.5 ? 0 : 1, far = 0.3 + er() * 0.2;
        rutLine(from, to, (k) => {
          const u = Math.sin((Math.PI * (k - from)) / (to - from)), wide = 0.75 * Math.sqrt(Math.max(0, u));
          // Ele fica no leito: a borda do rastro tem a cor do miolo e riscaria o chão se passasse da beira.
          const at = Math.min(Math.abs(track[k].ruts[w].at) + far * u, 1.05 * (1 + track[k].rim[w]) * 0.95 - 0.25 * wide);
          return { at: (w ? at : -at) + track[k].sway, wide, mark: track[k].ruts[w].mark * (1 - u) + 0.6 * u };
        });
      }
      alongPath(p.pts, 0.05, 0.075, (cx, cz, tx, tz, k) => {
        const o = p.hw * (k % 3 ? (k % 3 === 1 ? 1 : -1) * (1.1 + sr() * 0.35) : (sr() - 0.5) * 0.25), x = cx - tz * o, z = cz + tx * o;
        const small = randRange(sr, 0.45, 0.8), turn = sr() * 6;
        // No cruzamento a margem de um ramo cai no piso batido de outro.
        if ((merged ? offRoad(x, z) > 1.05 : true) && inHex(x, z, 0.03)) D('grass', x, 0, z, turn, small, shade(tc(pick(sr, theme.grass)), 0.95));
      });
      // Pedra solta na margem, em montinhos: a que o cantoneiro deixa para o conserto, a que o carro solta do tufo.
      const rubble = look!.stones?.map(tc), hr = mulberry32((seed ^ 0x3c71 ^ (road.paths.indexOf(p) * 977)) >>> 0);
      if (rubble) alongPath(p.pts, 0.16, 0.3, (cx, cz, tx, tz) => {
        const o = (hr() < 0.5 ? -1 : 1) * p.hw * (1.35 + hr() * 0.2), n = 2 + Math.floor(hr() * 3);
        for (let k = 0; k < n; k++) {
          const a = k * 2.4 + hr(), far = k ? 0.016 + hr() * 0.01 : 0, x = cx - tz * o + Math.cos(a) * far, z = cz + tx * o + Math.sin(a) * far;
          const turn = hr() * 6, size = randRange(hr, 0.3, 0.55), tone = shade(pick(hr, rubble), 0.92 + hr() * 0.14);
          if (offRoad(x, z) > 1.15 && inHex(x, z, 0.05)) {
            D('rock', x, 0, z, turn, size, tone);
            decos[decos.length - 1].low = true;
          }
        }
      });
      const litter = look!.litter?.map(tc);
      if (litter) alongPath(p.pts, 0.03, 0.03, (cx, cz) => {
        const a = sr() * 6.28, far = p.hw * (0.75 + sr() * 0.8), x = cx + Math.cos(a) * far, z = cz + Math.sin(a) * far, l = 0.005 + sr() * 0.005, t = sr() * 6.28;
        const c = shade(pick(sr, litter), 0.8 + sr() * 0.4), ux = Math.cos(t) * l, uz = Math.sin(t) * l, near = offRoad(x, z);
        if (near > 0.7 && near < 1.6 && inHex(x, z, 0.02)) g.quad([x - ux, lift, z - uz], [x - uz * 0.6, lift, z + ux * 0.6], [x + ux, lift, z + uz], [x + uz * 0.6, lift, z - ux * 0.6], c, c, c, c, UP, PAVED);
      });
    }
    /** O largo batido do cruzamento, com a mesma beira solta. */
    function sandPlaza() {
      const jr = mulberry32((seed ^ 0x91a2a) >>> 0), seg = 18;
      const ring = (r: number, jag: number) => Array.from({ length: seg }, (_, k) => {
        const a = (k / seg) * Math.PI * 2, d = r * (1 + (jr() - 0.5) * jag), x = Math.cos(a) * d, z = Math.sin(a) * d;
        const lie = looseAt(x, z);
        return sandAt(x, z, sandY(lie), lie, trod(x, z));
      });
      // O miolo batido vai até onde os rastros dos ramos o alcançam: um anel intermediário lia como um disco claro no meio.
      const mid = sandAt(0, 0, BED_Y, 0, 1);
      const rings = [ring(0.1, 0), ring(0.25, 0.1), ring(0.41, 0.03)];
      for (let k = 0; k < seg; k++) {
        const j = (k + 1) % seg;
        g.tri(mid.p, rings[0][k].p, rings[0][j].p, mid.c, rings[0][k].c, rings[0][j].c, UP, mid.s, rings[0][k].s, rings[0][j].s);
        sandQuad(rings[0][k], rings[0][j], rings[1][j], rings[1][k]);
        // O anel de fora começa no chão, como na fita.
        sandQuad(rings[2][k], rings[2][j], rings[1][j], rings[1][k]);
      }
    }
    // --- Tijolo assentado (`roadLook` klinker): a malha só leva a marca `laid`, e o material desenha a espinha de peixe. Com dois ramos o desenho
    // segue a curva; no cruzamento e no fim de linha ele e a fiada de borda saem só da posição na peça, iguais em todos os ramos que se cobrem.
    const BRICK_HW = ROAD_HW * 1.055, through = road.idx.length === 2;
    const laidAt = (x: number, z: number, square = Infinity) => laid(x, z, Math.min((offRoad(x, z) * ROAD_HW) / BRICK_HW, square === Infinity ? 1 : Math.hypot(x, z) / square));
    const brickQuad = (a: V3, b: V3, c: V3, d: V3, sa: Splat, sb: Splat, sc: Splat, sd: Splat) => {
      g.tri(a, b, c, bed, bed, bed, UP, sa, sb, sc);
      g.tri(a, c, d, bed, bed, bed, UP, sa, sc, sd);
    };
    function brickRibbon(p: Path) {
      const lanes = (through ? [-1, 0, 1] : [-1, -0.5, 0, 0.5, 1]).map((o) => ({ o, pts: side(p.pts, o * BRICK_HW) }));
      let run = 0;
      const rows = p.pts.map(([x, z], k) => {
        if (k) run += Math.hypot(x - p.pts[k - 1][0], z - p.pts[k - 1][1]);
        return lanes.map(({ o, pts }) => {
          const [px, pz] = pts[k];
          return [[px, DIKE_TOP, pz] as V3, through ? laid(o * BRICK_HW, run - 0.9, Math.abs(o)) : laidAt(px, pz)] as const;
        });
      });
      for (let k = 1; k < rows.length; k++) for (let j = 1; j < lanes.length; j++) {
        const [a, sa] = rows[k - 1][j - 1], [b, sb] = rows[k - 1][j], [c, sc] = rows[k][j], [d, sd] = rows[k][j - 1];
        brickQuad(a, b, c, d, sa, sb, sc, sd);
      }
    }
    /** A pracinha do cruzamento ou do fim de linha: a fiada de borda contorna o disco e se abre onde entra um ramo. */
    function brickSquare(r: number) {
      const seg = 24, rings = [0, 0.45, 0.8, 1].map((f) => Array.from({ length: seg + 1 }, (_, k): readonly [V3, Splat] => {
        const a = ((k % seg) / seg) * Math.PI * 2, x = Math.cos(a) * r * f, z = Math.sin(a) * r * f;
        return [[x, DIKE_TOP + 0.001, z], laidAt(x, z, r)];
      }));
      for (let n = 1; n < rings.length; n++) for (let k = 0; k < seg; k++) {
        const [a, sa] = rings[n][k], [b, sb] = rings[n][k + 1], [c, sc] = rings[n - 1][k + 1], [d, sd] = rings[n - 1][k];
        if (n === 1) g.tri(a, b, c, bed, bed, bed, UP, sa, sb, sc);
        else brickQuad(a, b, c, d, sa, sb, sc, sd);
      }
    }
    for (const p of road.paths) {
      const bedStart = g.pos.length;
      if (soft) sandRibbon(p, road.paths.indexOf(p));
      else if (via === 'dirt' && road.paths.length > 1) {
        // Cruzamento: os ramos se sobrepõem, então os sulcos passam por cima de todos os leitos.
        strip(g, p.pts, p.hw, BED_Y, bed);
        for (const off of [-0.04, 0.04]) strip(g, side(p.pts, off), 0.013, BED_Y + 0.0065, det);
      } else if (via === 'dirt') {
        // Terra com dois sulcos, em faixas lado a lado: o sulco pousado sobre o leito sumia nele.
        const cuts = [-p.hw, -0.053, -0.027, 0.027, 0.053, p.hw].map((o) => side(p.pts, o).map(([x, z]) => [x, BED_Y, z] as V3));
        for (let c = 0; c < 5; c++) {
          const l = cuts[c], q = cuts[c + 1], tone = c % 2 ? det : bed;
          for (let k = 0; k < l.length - 1; k++) g.quad(l[k], q[k], q[k + 1], l[k + 1], tone, tone, tone, tone, UP);
        }
      } else if (via !== 'dike') strip(g, p.pts, p.hw, BED_Y, bed);
      bedSpans.push([bedStart, g.pos.length]);
      lay('bed', bedStart);
      let mark = g.pos.length;
      if (via === 'rail') {
        // A bitola é a do trem esculpido: as rodas pousam no topo do trilho.
        const gauge = figures ? RAIL_GAUGE : 0.048, tie = figures ? 0.064 : 0.085;
        alongPath(p.pts, 0.035, 0.07, (cx, cz, tx, tz) => beam(g, [cx - tz * tie, cz + tx * tie], [cx + tz * tie, cz - tx * tie], 0.014, BED_Y, BED_Y + 0.012, sleeper, shade(sleeper, 0.7)));
        lay('tie', mark);
        mark = g.pos.length;
        for (let k = 0; k < p.pts.length - 1; k++) {
          const a = p.pts[k], b = p.pts[k + 1];
          const seg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const tx = (b[0] - a[0]) / seg, tz = (b[1] - a[1]) / seg;
          for (const off of [-gauge, gauge]) beam(g, [a[0] - tz * off, a[1] + tx * off], [b[0] - tz * off, b[1] + tx * off], 0.008, BED_Y, BED_Y + 0.026, det, shade(det, 0.6));
        }
        lay('rail', mark);
        // A estrada de pedra gastava o sorteio da peça nos seus paralelepípedos: gasta igual, para o resto dela não mudar quando o trilho chega.
        if (iron && theme.road === 'stone') stones(p.pts, () => void (rng(), rng()));
      } else if (via === 'stepstone') {
        // Caminho de posta: terra batida com lajes de passo (tobiishi) alternadas de um lado e do outro do eixo, cada uma
        // um pouco torta, e tufos de capim na beira. Sem sulcos paralelos nem fileiras de dormentes (não lê como trilho).
        // Gerador à parte: o resto da peça não depende dele.
        alongPath(p.pts, 0.032, 0.066, (cx, cz, tx, tz, k) => {
          const o = (k % 2 ? 0.017 : -0.017) + (sr() - 0.5) * 0.012;
          const sk = (sr() - 0.5) * 0.02, hl = 0.021 + sr() * 0.008;
          const x = cx - tz * o, z = cz + tx * o;
          const c = bed.clone().lerp(det, 0.45 + sr() * 0.5);
          beam(g, [x - tx * hl - tz * sk, z - tz * hl + tx * sk], [x + tx * hl + tz * sk, z + tz * hl - tx * sk], 0.019 + sr() * 0.006, BED_Y, BED_Y + 0.0075 + sr() * 0.002, c, shade(c, 0.72));
        });
        lay('stone', mark);
        alongPath(p.pts, 0.05, 0.11, (cx, cz, tx, tz, k) => {
          const side = k % 2 ? 1 : -1, o = side * (p.hw * 0.92 + sr() * 0.012);
          D('grass', cx - tz * o, 0, cz + tx * o, sr() * 6, randRange(sr, 0.8, 1.2), shade(tc(pick(sr, theme.grass)), 0.85));
        });
      } else if (via === 'stone') {
        stones(p.pts, (x, z, tx, tz) => {
          const c = bed.clone().lerp(det, rng() * 0.8);
          beam(g, [x - tx * 0.013, z - tz * 0.013], [x + tx * 0.013, z + tz * 0.013], 0.014, BED_Y, BED_Y + 0.0065 + rng() * 0.002, c, shade(c, 0.75));
        });
        lay('stone', mark);
      } else if (via === 'dike') {
        // Dique: aterro gramado em dois degraus (talude), caminho de tijolo no topo e estacas na base. A seção é a mesma
        // em toda borda de via, então a emenda com a vizinha casa; o miolo da junção ganha um montículo.
        const gr = tc(theme.ground[0]);
        // Com o tijolo assentado, o chato do aterro é o prado do tema, com as manchas dele: chapado, o verde mais claro lia como plástico.
        const slope = gr.clone().multiplyScalar(brick ? 1 : 1.12), flat = brick ? TURF : NO_SPLAT, foot = gr.clone().multiplyScalar(0.7);
        const dikeStart = g.pos.length;
        // A seção inteira corre pela curva numa faixa só, com as quinas de um trecho servindo ao seguinte: em caixas soltas, uma por trecho, a borda de
        // fora da curva abria em pente, e a coroa larga, reta de lado a lado, passava por cima do tijolo onde o morro ergue a via.
        const curb = shade(tc(theme.roadBed), 1.25), low = shade(gr, 0.84), H1 = DIKE_H * 0.45;
        const lineAt = (o: number, y: number) => side(p.pts, p.hw * o).map(([x, z]) => [x, y, z] as V3);
        const band = (l: V3[], r: V3[], cl: THREE.Color, cr: THREE.Color, out = 0, sp: Splat = NO_SPLAT) => {
          for (let k = 0; k < l.length - 1; k++) {
            const nrm: V3 = out ? [-(l[k + 1][2] - l[k][2]) * out, 0, (l[k + 1][0] - l[k][0]) * out] : UP;
            g.quad(l[k], r[k], r[k + 1], l[k + 1], cl, cr, cr, cl, nrm, sp);
          }
        };
        for (const sg of [1, -1]) {
          const base = lineAt(2.3 * sg, 0), step = lineAt(2.3 * sg, H1), wall = lineAt(1.75 * sg, H1), crown = lineAt(1.75 * sg, DIKE_H);
          const kerbOut = lineAt(1.055 * sg, DIKE_H), kerbIn = lineAt(0.945 * sg, DIKE_TOP);
          band(step, base, slope, foot, sg);
          band(step, wall, slope, slope, 0, flat);
          band(crown, wall, slope, low, sg);
          band(crown, kerbOut, slope, slope, 0, flat);
          if (!brick) band(kerbOut, kerbIn, curb, curb, 0, PAVED);
        }
        if (brick) brickRibbon(p);
        else band(lineAt(0.945, DIKE_TOP), lineAt(-0.945, DIKE_TOP), bed, bed, 0, PAVED);
        // Juntas de argamassa a cada passo (retângulos chatos, sem sorteio).
        if (!brick) alongPath(p.pts, 0.03, 0.07, (cx, cz, tx, tz) => {
          const hw = p.hw * 0.9, d = 0.0035;
          g.quad([cx - tz * hw - tx * d, DIKE_TOP + 0.002, cz + tx * hw - tz * d], [cx - tz * hw + tx * d, DIKE_TOP + 0.002, cz + tx * hw + tz * d], [cx + tz * hw + tx * d, DIKE_TOP + 0.002, cz - tx * hw + tz * d], [cx + tz * hw - tx * d, DIKE_TOP + 0.002, cz - tx * hw - tz * d], det, det, det, det, UP, PAVED);
        });
        dikeSpans.push([dikeStart, g.pos.length]);
        lay('pave', dikeStart);
        // Estacas de madeira ao pé do talude, nos dois lados.
        alongPath(p.pts, 0.1, 0.26, (cx, cz, tx, tz, k) => {
          for (const sg of [1, -1]) {
            const x = cx - tz * p.hw * 2.45 * sg, z = cz + tx * p.hw * 2.45 * sg;
            beam(g, [x - tx * 0.003, z - tz * 0.003], [x + tx * 0.003, z + tz * 0.003], 0.0035, 0, 0.02 + ((k + (sg > 0 ? 1 : 0)) % 3) * 0.004, tc(theme.sleeper), shade(tc(theme.sleeper), 0.7));
          }
        });
      } else if (via === 'sand') {
        // Os seixos redondos de antes gastavam um sorteio da peça cada: gasta igual, para o resto dela não mudar.
        alongPath(p.pts, 0.02, 0.028, () => void rng());
        // Com `roadLook`, a via de areia tem também os sulcos da terra batida.
        if (earth) earthMarks(p);
        sandPrints(p);
        lay('mark', mark);
      } else if (earth) earthMarks(p), lay('mark', mark);
      if (theme.roadLamps && (streetBase || !theme.streetLight)) {
        alongPath(p.pts, 0.2, 0.32, (cx, cz, tx, tz) => {
          D('lantern', cx - tz * (p.hw + 0.05), 0, cz + tx * (p.hw + 0.05), yawTo(tx, tz), 1, WHITE);
        });
      }
    }
    // Junção: pátio de cascalho cobrindo o miolo do triângulo de curvas.
    if (road.idx.length !== 2) {
      if (via === 'dike') {
        // Montículo do dique na junção ou no fim da linha: um tronco de cone baixo, com a pracinha de tijolo no topo.
        const gr = tc(theme.ground[0]);
        const r0 = road.idx.length > 2 ? 0.34 : ROAD_HW * 2.3, seg = 16;
        const dikeStart = g.pos.length, top = gr.clone().multiplyScalar(brick ? 1 : 1.02), turf = brick ? TURF : NO_SPLAT;
        // Um fio abaixo da coroa dos ramos, e em dois anéis, para acompanhar o morro sem passar por cima do tijolo.
        disc(g, 0, 0, r0 * 0.4, DIKE_H - 0.003, top, seg, turf);
        for (let k = 0; k < seg; k++) {
          const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
          const p0: V2 = [Math.cos(a0) * r0 * 0.78, Math.sin(a0) * r0 * 0.78], p1: V2 = [Math.cos(a1) * r0 * 0.78, Math.sin(a1) * r0 * 0.78];
          const q0: V3 = [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], q1: V3 = [Math.cos(a1) * r0, 0, Math.sin(a1) * r0];
          const nrm: V3 = [Math.cos((a0 + a1) / 2), 0.7, Math.sin((a0 + a1) / 2)];
          const i0: V3 = [Math.cos(a0) * r0 * 0.4, DIKE_H - 0.003, Math.sin(a0) * r0 * 0.4], i1: V3 = [Math.cos(a1) * r0 * 0.4, DIKE_H - 0.003, Math.sin(a1) * r0 * 0.4];
          g.quad(i0, i1, [p1[0], DIKE_H - 0.003, p1[1]], [p0[0], DIKE_H - 0.003, p0[1]], top, top, top, top, UP, turf);
          g.quad([p0[0], DIKE_H - 0.003, p0[1]], [p1[0], DIKE_H - 0.003, p1[1]], q1, q0, gr, gr, shade(gr, 0.78), shade(gr, 0.78), nrm);
        }
        // No cruzamento a pracinha alcança os três ramos: menor, sobravam cacos de grama entre eles.
        const square = r0 * (road.idx.length > 2 ? 0.86 : 0.5);
        if (brick) brickSquare(square);
        else disc(g, 0, 0, square, DIKE_TOP + 0.001, bed, 18, PAVED);
        dikeSpans.push([dikeStart, g.pos.length]);
        lay('pave', dikeStart);
      } else if (!soft || road.idx.length > 2) {
        const discStart = g.pos.length;
        if (soft) sandPlaza();
        else if (road.idx.length > 2) {
          // O largo do cruzamento em anéis: em fatias inteiras ele passava por cima dos sulcos e das pedras no lado fundo do morro.
          disc(g, 0, 0, 0.075, BED_Y + 0.001, bed, 18);
          for (let k = 0; k < 18; k++) {
            const a0 = (k / 18) * Math.PI * 2, a1 = ((k + 1) / 18) * Math.PI * 2;
            const at = (a: number, r: number): V3 => [Math.cos(a) * r, BED_Y + 0.001, Math.sin(a) * r];
            for (const r of [0.075, 0.15, 0.225]) g.quad(at(a0, r), at(a1, r), at(a1, r + 0.075), at(a0, r + 0.075), bed, bed, bed, bed, UP);
          }
        } else disc(g, 0, 0, ROAD_HW * 1.05, BED_Y + 0.001, bed, 12);
        bedSpans.push([discStart, g.pos.length]);
        lay('bed', discStart);
      }
    }
    // A via inteira leva a marca do piso: sem ela a cor sumia na grama a cada divisa entre peças. O dique marca só o tijolo (a grama dele se mistura).
    // A areia marca o piso vértice a vértice: a beira solta fica com o peso do chão, para se desfazer nele.
    if (via !== 'dike' && !soft) for (let v = roadStart / 3; v < g.pos.length / 3; v++) g.spl.a.set(PAVED, v * 4);
    if (road.idx.length === 1) {
      // Estação (ou pousada) no fim da linha.
      const [mx, mz] = edgeMid(road.idx[0]);
      const ux = mx / INR, uz = mz / INR;
      // Com `theme.terminus` a construção é a do tema, um pouco mais recuada; sem ele, a `station` de sempre.
      const side = theme.terminus ? TERMINUS_SIDE : 0.16;
      const sx = ux * 0.3 - uz * side, sz = uz * 0.3 + ux * side;
      D(iron ? 'depot' : theme.terminus ? epochKey('terminus') : 'station', sx, BED_Y, sz, yawTo(ux, uz), theme.terminus ? TERMINUS_SCALE : 1, WHITE);
      reserved.push([sx, sz, theme.terminus ? TERMINUS_RESERVE : 0.15]);
    }
    // Portal sobre a via, na primeira borda de linha que encosta num setor de vila.
    const gates = gatesOf(theme);
    const gi = gates.length ? road.idx.find((i) => edges[(i + 1) % 6] === T.Village || edges[(i + 5) % 6] === T.Village) : undefined;
    if (gi !== undefined) {
      const [mx, mz] = edgeMid(gi);
      const n = nearestOnPaths(mx * 0.7, mz * 0.7, road.paths);
      // Vários estilos: a semente da peça escolhe (gerador à parte; com um só, nada é sorteado).
      const gk = gates.length > 1 ? Math.floor(mulberry32((seed ^ 0x6a7e5) >>> 0)() * gates.length) : 0;
      // O portal é da estrada: sob ele o trem não passa. O lugar dele continua livre, para o resto da peça não mudar.
      if (!iron) D(`gate:${gk}`, n.p[0], BED_Y, n.p[1], yawTo(-n.t[1], n.t[0]), 1, WHITE);
      gateAt = n.p;
      reserved.push([n.p[0], n.p[1], 0.17]);
    }
  }

  noStall.push([roadStart, g.pos.length]);

  // Relevo (R2): a via inteira (leito, dormentes, trilhos, lajes) acompanha a rampa; um fio acima do chão, que a malha
  // do chão só aproxima entre os vértices.
  if (rampR) {
    for (let i = roadStart; i < g.pos.length; i += 3) {
      const d = rampR(g.pos.a[i], g.pos.a[i + 2]);
      g.pos.a[i + 1] += d + (d < -1e-4 ? 0.004 : 0);
    }
  }

  // Camisas dos aldeões: metade na cor da casa, metade nas cores dos telhados, escolhidas pela
  // semente (sem gastar o rng).
  const shirts = theme.houses.flatMap((h) => h.roofs);
  const shirt = (k: number) => tc(((seed >>> 0) + k) % 2 ? theme.ui.accent : shirts[((seed >>> 0) + k * 7) % shirts.length]);

  // --- Interações nas bordas: reservam um lugar perto da borda do setor.
  /** O moinho d'água da interação já pôs a roda desta peça: a construção interna não ergue outra. */
  let millWheel = false;
  let millAt: readonly [number, number, number, number] = [0, 0, 0, 0]; // casa (x, z) e roda (x, z) do moinho d'água
  // Com o jardim no meio, a construção da interação (e quem trabalha nela) chega mais para a beira: a 0,64 ela pisava nas plantas.
  // O moinho de vento tem o rabicho para trás: recua menos, e o do pôlder sai um pouco menor, para não passar da borda da peça.
  const synK = (k: SynKind) => !garden ? 0.64 : k === 'mill' && (theme.mill === 'windmill' || theme.mill === 'tower') ? 0.715 : 0.755, synIn = garden ? 0.045 : 0;
  /** O disco de raio `r` em volta do ponto fica dentro da peça, no seco e fora da via. */
  const dryRing = (x: number, z: number, r: number) => {
    for (let k = 0; k <= 16; k++) {
      const px = k ? x + Math.cos(k * Math.PI / 8) * r : x, pz = k ? z + Math.sin(k * Math.PI / 8) * r : z;
      if (!inHex(px, pz, 0) || (field && field.ground(px, pz) < WATER_Y + 0.008) || (road.paths.length && distToPaths(px, pz, road.paths) < 0.01)) return false;
    }
    return true;
  };
  /** Onde a casa da margem (cabana do cais ou da roda d'água, nas construções internas) pode nascer: quem sai da água não vai para lá. */
  let quays: V2[] | null = null;
  const offQuays = (x: number, z: number, r: number) => {
    if (!quays) {
      quays = [];
      if (field && water.paths.length) for (let i = 0; i < 6; i++) for (const j of [(i + 1) % 6, (i + 5) % 6]) {
        if (edges[i] !== T.Village || edges[j] !== T.Water) continue;
        const [cx, cz] = corner(j === (i + 1) % 6 ? j : i), tx = cx * 0.46, tz = cz * 0.46, sh = shoreFrom(field, tx, tz), n = nearestOnPaths(tx, tz, water.paths);
        if (sh) quays.push([sh.x - sh.nx * 0.17, sh.z - sh.nz * 0.17]);
        const l = Math.hypot(tx - n.p[0], tz - n.p[1]) || 1, d = n.hw + 0.11;
        quays.push([n.p[0] + ((tx - n.p[0]) / l) * d, n.p[1] + ((tz - n.p[1]) / l) * d]);
      }
    }
    return quays.every(([qx, qz]) => Math.hypot(qx - x, qz - z) >= r + 0.16);
  };
  const synSpot = (sector: number, k: SynKind): V2 => edgeMid(sector).map((v) => v * synK(k)) as V2;
  /**
   * Lugar da construção da interação: o de sempre (`synSpot`), se o pé dela couber no seco, ou o ponto firme mais perto dele. Sem sorteio.
   * `sizes`: raios do maior ao menor; o menor só entra quando o maior não cabe ou cairia longe ou rente à borda. Sem lugar nenhum (o setor virou lago), nulo.
   */
  const seat = (home: V2, s: { sector: number; kind: SynKind }, sizes: readonly number[]): V2 | null => {
    const [x, z] = home;
    // Construção com o pé no seco não se muda: a volta folgada (a do maior raio) só escolhe o lugar novo de quem precisa sair. O cercado enche o anel.
    if (dryRing(x, z, s.kind === 'pasture' ? sizes[0] : sizes[sizes.length - 1])) return home;
    // O meio da peça fica para o marco, a praça ou o jardim.
    const core = busy || garden || opts.villageCore ? 0.24 : 0;
    const others = (opts.synergies ?? []).filter((o) => o.sector !== s.sector).map((o) => synSpot(o.sector, o.kind));
    let best: V2 | null = null, cost = Infinity;
    for (const [n, r] of sizes.entries()) for (let i = 0; i <= 18; i++) for (let j = 0; j < (i ? 24 : 1); j++) {
      const d = i * 0.03, px = x + Math.cos(j * Math.PI / 12) * d, pz = z + Math.sin(j * Math.PI / 12) * d;
      // Rente à borda, a árvore da peça vizinha cairia em cima; na lavoura, a construção abriria um buraco nas fileiras.
      const c = d + n * 0.04 + (edges[sectorAt(px, pz)] === T.Field ? 0.12 : 0) + (inHex(px, pz, r + 0.08) ? 0 : 0.15) + (offQuays(px, pz, r) ? 0 : 0.3);
      if (c >= cost || (core && Math.hypot(px, pz) < core + r) || others.some(([ox, oz]) => Math.hypot(ox - px, oz - pz) < r + 0.13)) continue;
      if (reserved.some(([rx, rz, rr]) => Math.hypot(rx - px, rz - pz) < rr + r * 0.8) || !dryRing(px, pz, r)) continue;
      best = [px, pz];
      cost = c;
    }
    return best;
  };
  /** O ponto a (`dx`, `dz`) da construção, ou o primeiro no seco em volta dela, à mesma distância. */
  const beside = (x: number, z: number, dx: number, dz: number): V2 => {
    for (const far of [true, false]) for (const t of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      const c = Math.cos(t), n = Math.sin(t), px = x + dx * c - dz * n, pz = z + dx * n + dz * c;
      if (dryRing(px, pz, 0.03) && (!t || !far || offQuays(px, pz, 0.03))) return [px, pz];
    }
    return [x + dx, z + dz];
  };
  /** As construções de borda e a folga de cada uma: a casa da margem (cais, roda d'água), que entra depois sem olhar as reservas, desiste se cair em cima. */
  const shifted: [number, number, number][] = [];
  /** Quem trabalha em cada construção de borda. */
  const hands: Deco[] = [];
  const offShifted = (x: number, z: number) => shifted.every(([sx, sz, r]) => Math.hypot(sx - x, sz - z) >= r + 0.16);
  for (const s of opts.synergies ?? []) {
    const [mx, mz] = edgeMid(s.sector);
    const sails = theme.mill === 'windmill' || theme.mill === 'tower';
    // O moinho do pôlder passa da cumeeira da casa ao lado (26/12/2026: a 1,1 ele ficava da altura dela).
    const sc = (theme.mill === 'windmill' ? (garden ? 1.27 : 1.5) : sails ? 1.1 : theme.mill === 'engenho' ? 1.55 : 1.2) * LANDMARK_SCALE;
    // Moinho d'água (`Theme.millByWater`): com rio de caminho na peça (não lago), a casa fica na margem mais perto do setor e a
    // roda gira na corrente, com o eixo para a água. Sem sorteio: só as bordas e o rio decidem. Uma roda só por peça: a peça
    // especial (o moinho d'água grande) já tem a sua.
    const byWater = s.kind === 'mill' && theme.millByWater && !opts.special && !millWheel && water.paths.length && !(shape.lake && water.idx.length >= 2);
    const home = synSpot(s.sector, s.kind), wm = byWater ? waterMillSpot(...home, water.paths, sc, field) : null;
    const at = wm ? home : seat(home, s, s.kind === 'pasture' ? PEN_SCALES.map((k) => k * PEN_R) : s.kind === 'mill' ? [0.1 * sc, 0.07 * sc] : [0.12, 0.1, 0.08]);
    // O lago do Terra contínua às vezes toma o setor inteiro: a construção fica de fora, nunca dentro da água. O pasto ainda solta os bichos na margem.
    if (!at && s.kind !== 'pasture') continue;
    const [x, z] = at ?? home;
    // O pé de pedra do moinho de vento é largo: a reserva cresce, e o moleiro anda ao longo dele, não para o meio da peça (rio, estrada).
    const wide = s.kind === 'mill' && theme.mill === 'windmill';
    // Cercado que saiu do lugar de sempre guarda o anel inteiro: na margem nova já podia haver pomar ou casa.
    const moved = x !== home[0] || z !== home[1];
    const ring = s.kind === 'pasture' ? PEN_R * (PEN_SCALES.find((k) => dryRing(x, z, k * PEN_R)) ?? 1) : 0.1;
    reserved.push([x, z, moved && s.kind === 'pasture' ? ring + 0.09 : wide ? 0.2 : 0.15]);
    // A que ficou onde sempre esteve só não pode acabar debaixo do telhado.
    shifted.push([x, z, moved ? ring : 1.2 * Math.max(...(opts.houses[0]?.eaves ?? [0.1])) - 0.16]);
    const ry = yawTo(mx, mz) + Math.PI / 2;
    // Aldeão do ofício, dentro da área reservada, entre a construção e o meio da peça (sem sorteio).
    const out = (wide ? 0.21 : 0.13) - synIn, side = (wide ? 0.069 : 0.06) + synIn * 1.6, ox = -mx * out - mz * side, oz = -mz * out + mx * side, [wx, wz] = beside(x, z, ox, oz);
    if (moved || Math.hypot(wx - x - ox, wz - z - oz) > 1e-6) shifted.push([wx, wz, 0.03]);
    if (s.kind === 'mill') D('folk:sack', wx, 0, wz, wide ? yawTo(mz, -mx) : yawTo(-mx, -mz), 1, shirt(s.sector), 'carry');
    else D(s.kind === 'lumber' ? 'folk:axe' : 'folk:hoe', wx, 0, wz, yawTo(x - wx, z - wz), 1, shirt(s.sector), s.kind === 'lumber' ? 'chop' : 'tend');
    hands.push(decos[decos.length - 1]);
    if (s.kind === 'lumber') {
      D('logs', x, 0, z, ry, 1.25, WHITE);
      scaffold(x, z, ry, 0.2, 0.1);
    } else if (s.kind === 'apiary') {
      D('apiary', x, 0, z, ry, 1.3, WHITE);
      scaffold(x, z, ry, 0.15, 0.06);
      const c = tc(pick(rng, theme.flowers));
      for (let f = 0; f < 6; f++) D('flower', x + (rng() - 0.5) * 0.18, 0, z + (rng() - 0.5) * 0.18, 0, 1, c);
    } else if (s.kind === 'pasture') {
      D('fence', x, 0, z, ry, 1, WHITE);
      if (at) scaffold(x, z, ry, 0.26, 0.04);
      for (let a = 0; a < 3; a++) D('animal', x + (rng() - 0.5) * 0.1, 0, z + (rng() - 0.5) * 0.1, rng() * 6, randRange(rng, 0.9, 1.15), vary(rng, tc(pick(rng, theme.animals.colors)), 0.05), 'wander');
    } else if (s.kind === 'mill') {
      const face = Math.atan2(-mx, -mz); // +z local (porta e pás) voltado para o centro da peça
      if (wm) {
        millWheel = true;
        millAt = [wm.hx, wm.hz, wm.wx, wm.wz];
        D('mill:water', wm.hx, 0, wm.hz, wm.ry, sc, WHITE);
        D('wheel:mill', wm.wx, WATER_Y + (0.065 - 0.014) * sc, wm.wz, wm.ry, sc, WHITE, 'spin-x');
        scaffold(wm.hx, wm.hz, wm.ry, 0.17 * sc, 0.2 * sc);
        reserved.push([wm.hx, wm.hz, 0.15], [wm.wx, wm.wz, 0.1]);
        D('fire', wm.hx + wm.tx * 0.17 * sc, 0, wm.hz + wm.tz * 0.17 * sc, wm.ry, 0.5, WHITE);
        continue;
      }
      D('mill', x, 0, z, face, sc, WHITE);
      scaffold(x, z, face, 0.17 * sc, sails ? 0.34 * sc : 0.2 * sc);
      if (theme.mill === 'engenho') {
        // A roda do engenho (flanco +x da casa) é um kit à parte para girar, na mesma escala da casa.
        D('wheel:engenho', x + Math.cos(face) * 0.083 * sc, groundY(x, z) + 0.04 * sc, z - Math.sin(face) * 0.083 * sc, face, sc, WHITE, 'spin-x');
      }
      if (sails) {
        // Cubo das pás: à frente do capuz, na direção +z local do moinho.
        const fx = Math.sin(face) * 0.078 * sc, fz = Math.cos(face) * 0.078 * sc;
        D('sails', x + fx, 0.255 * sc, z + fz, face, sc, WHITE, 'spin-z');
      }
    }
    // Fogueira ao lado da construção: o material só acende à noite.
    const [fx, fz] = beside(x, z, -mz * 0.1, mx * 0.1);
    D('fire', fx, 0, fz, ry, 0.5, WHITE);
  }

  // --- Sítios de lavoura (`Theme.farmstead`, só paisagem): a construção de fazenda sai das bordas da própria peça e de um gerador à
  // parte (`seed ^ 0xfa2a`, nada sai de `rng`), então fantasma, queda e mapa mostram a mesma; sem o campo, a peça sai idêntica.
  const fieldSecs = [0, 1, 2, 3, 4, 5].filter((s) => edges[s] === T.Field);
  if (theme.farmstead && fieldSecs.length >= 2) {
    const frm = mulberry32((seed ^ 0xfa2a) >>> 0);
    const has = (t: T) => edges.some((e) => e === t);
    const farm: { sector: number; kind: FarmsteadKind }[] = [];
    if (frm() < theme.farmstead.chance) {
      // O que a peça toca puxa a construção (peso 3); silo e celeiro valem sempre (peso 1).
      const cand: [FarmsteadKind, number][] = [['silo', 1], ['barn', 1]];
      if (has(T.Water)) cand.push(['tank', 3]);
      if (edges.filter((e) => e === T.Grass).length >= 1) cand.push(['pen', 3]);
      if (has(T.Rail)) cand.push(['cart', 3]);
      if (has(T.Village) && fieldSecs.length >= 3) cand.push(['house', 3]);
      const n = fieldSecs.length >= 4 && frm() < (theme.farmstead.second ?? 0) ? 2 : 1;
      for (let i = 0; i < n && cand.length; i++) {
        let w = cand.reduce((a, c) => a + c[1], 0) * frm();
        let j = 0;
        while (j < cand.length - 1 && (w -= cand[j][1]) > 0) j++;
        farm.push({ sector: fieldSecs[Math.floor(frm() * fieldSecs.length)], kind: cand[j][0] });
        cand.splice(j, 1);
      }
    }
    // Lugares dentro do setor: (raio em fração da apótema, desvio de ângulo), do meio da plantação para as pontas.
    const SLOTS: [number, number][] = [[0.42, 0], [0.7, -0.2], [0.7, 0.2], [0.3, 0.55], [0.3, -0.55], [0.86, 0], [0.55, 0.4], [0.55, -0.4], [0.2, 0]];
    /** Distância mínima até a água ou a via para pôr uma construção. */
    const WET_MIN = 0.12;
    /** Escala e folga de cada construção: a primeira que couber (a de reserva era a única até 28/12/2026, e a sede ficava menor que uma casa da vila). */
    const sizes: Record<FarmsteadKind, [number, number][]> = {
      barn: [[2.6, 0.21], [2, 0.17]], tank: [[2.3, 0.16], [1.8, 0.13]], pen: [[1.2, 0.17]], silo: [[2.4, 0.15], [1.8, 0.12]], cart: [[1.9, 0.12]], house: [[2.6, 0.24], [1.8, 0.18]],
    };
    /** Meia largura da casa que vem depois: ela só confere o próprio centro. */
    const HOME = 0.07;
    for (const [ki, h] of farm.entries()) {
      // Procura um lugar firme (fora da água, da via e das reservas), primeiro no setor sorteado e depois nos outros de plantação.
      const order = [h.sector, ...[1, 5, 2, 4, 3].map((d) => (h.sector + d) % 6).filter((s) => edges[s] === T.Field)];
      let best: [number, number, number] | null = null;
      let x = 0, z = 0, k = 0, size = 1, r0 = 0;
      search: for ([size, r0] of sizes[h.kind]) for (const sec of order) {
        const [mx, mz] = edgeMid(sec);
        for (const [rf, da] of SLOTS) {
          // Junto da borda só a de reserva: a sede grande passaria para a peça vizinha.
          if (rf > 0.7 && size > sizes[h.kind].at(-1)![0]) continue;
          const a = Math.atan2(mz, mx) + da, r = INR * rf;
          const px = Math.cos(a) * r, pz = Math.sin(a) * r;
          const c = clear(px, pz);
          if (!best || c > best[2]) best = [px, pz, c];
          if (c > Math.max(WET_MIN, r0 * 0.9) && free(px, pz, r0)) { x = px; z = pz; best = null; break search; }
        }
      }
      // Nenhum lugar firme nos setores: o centro da peça, só se for seco; senão a construção fica de fora (nunca dentro da água).
      if (best) {
        if (clear(0, 0) > WET_MIN && free(0, 0, r0)) { x = 0; z = 0; }
        else continue;
      }
      k = ki;
      /** Quanto a construção cresceu diante da de reserva: a folga e o lugar do aldeão vão junto. */
      const grown = size / sizes[h.kind].at(-1)![0];
      const r = Math.max(0.2, Math.hypot(x, z));
      const face = Math.atan2(-x, -z); // +z local (porta) voltado para o centro da peça
      // Aldeão do ofício entre a construção e o centro, e um pouco ao lado.
      const folk = (kind: 'folk:hoe' | 'folk:sack', dist: number, side: number) => {
        const ux = x / r, uz = z / r;
        dist *= grown;
        const fx = x - ux * dist - uz * side, fz = z - uz * dist + ux * side;
        D(kind, fx, 0, fz, yawTo(x - fx, z - fz), 1, shirt(h.sector + k), kind === 'folk:hoe' ? 'tend' : 'carry');
      };
      switch (h.kind) {
        case 'barn':
          reserved.push([x, z, 0.15 * grown + HOME]);
          D('barn', x, 0, z, face, size, WHITE);
          folk('folk:hoe', 0.12, 0.05);
          break;
        case 'tank':
          reserved.push([x, z, 0.11 * grown + HOME]);
          D('farm:tank', x, 0, z, face, size, WHITE);
          folk('folk:sack', 0.1, -0.04);
          break;
        case 'pen': {
          reserved.push([x, z, 0.17]);
          D('fence', x, 0, z, face, 1.2, WHITE);
          for (let b = 0; b < 3; b++) {
            const ba = frm() * Math.PI * 2, br = 0.02 + frm() * 0.07;
            D('animal', x + Math.cos(ba) * br, 0, z + Math.sin(ba) * br, frm() * 6, randRange(frm, 0.9, 1.1), vary(frm, tc(pick(frm, theme.animals.colors)), 0.05), 'wander');
          }
          folk('folk:hoe', 0.19, 0.03);
          break;
        }
        case 'silo':
          reserved.push([x, z, 0.1 * grown + HOME]);
          D('farm:silo', x, 0, z, face, size, WHITE);
          folk('folk:sack', 0.09, 0.05);
          break;
        case 'cart': {
          reserved.push([x, z, 0.1]);
          // A carroça olha para +x local: de lado para o centro, com os varais para o lado de quem puxa.
          D('farm:cart', x, 0, z, yawTo(-z, x), 1.9, WHITE);
          folk('folk:sack', 0.1, 0.0);
          break;
        }
        case 'house':
          reserved.push([x, z, 0.16 * grown + HOME]);
          D('farm:house', x, 0, z, face, gardenStudy ? [size * 1.08, size * 1.33, size * 1.08] : size, WHITE);
          folk('folk:hoe', 0.14, 0.06);
          break;
      }
    }
  }

  // --- Peça especial: a construção dela, sem sorteio. A estação e o moinho ficam na beira do
  // trilho ou do rio, de frente para ele e do lado da vila; o farol, numa ilhota no meio do lago.
  if (opts.special === 'lighthouse' && water.idx.length === 1) {
    const [ex, ez] = edgeMid(water.idx[0]);
    const tower = epochKey('lighthouse'), fire = epoch && epochFlame(theme);
    D(tower, 0, WATER_Y - 0.035, 0, yawTo(ex, ez), 1.4, WHITE);
    if (fire && (!epoch.lighthouse?.both || tower.endsWith(EPOCH_ALT))) D('flame', 0, WATER_Y - 0.035 + fire[0] * 1.4, 0, yawTo(ex, ez), fire[1] * 1.4, WHITE);
    reserved.push([0, 0, 0.24]);
  } else if (opts.special === 'station' || opts.special === 'watermill') {
    const along = opts.special === 'station' ? road : water;
    const path = along.paths[0];
    if (path) {
      const [px, pz] = path.pts[Math.floor(path.pts.length / 2)];
      const n = nearestOnPaths(px, pz, [path]);
      // Normal do caminho apontando para o lado da primeira borda de vila.
      const vi = edges.findIndex((t) => t === T.Village);
      const [vx, vz] = edgeMid(vi < 0 ? 1 : vi);
      let nx = -n.t[1], nz = n.t[0];
      if (nx * (vx - px) + nz * (vz - pz) < 0) [nx, nz] = [-nx, -nz];
      if (opts.special === 'station') {
        // A plataforma (até +0,12 em z no kit, ×1,4) encosta no trilho.
        const sx = px + nx * (ROAD_HW + 0.17), sz = pz + nz * (ROAD_HW + 0.17);
        // O trilho fica em +z do kit: a frente do kit olha para -n.
        // Só tema de trem tem a estação de torre do relógio; nos outros é a construção do fim de linha dele, maior (a frente dela é -z).
        if (theme.terminus && theme.vehicle !== 'steam') D(opts.railway && theme.railway ? 'depot' : epochKey('terminus'), sx, BED_Y, sz, yawTo(nz, -nx), SPECIAL_TERMINUS, WHITE);
        else D('special:station', sx, BED_Y, sz, yawTo(-nz, nx), 1.4, WHITE);
        // As casas desviam pelo centro delas: o raio cobre a estação e meia casa.
        reserved.push([sx, sz, 0.34]);
      } else {
        const wx = px + nx * (n.hw + 0.012), wz = pz + nz * (n.hw + 0.012);
        const mill = epochKey('watermill');
        if (!epoch?.watermill || !NO_WHEEL.has(epoch.watermill.kit) || (epoch.watermill.both && mill === 'special:watermill')) D('wheel', wx, WATER_Y + 0.08, wz, yawTo(nx, nz), 1.7, WHITE, 'spin-x');
        const hx = px + nx * (n.hw + 0.17), hz = pz + nz * (n.hw + 0.17);
        D(mill, hx, 0, hz, yawTo(nx, nz) + Math.PI, 1.25, WHITE);
        reserved.push([wx, wz, 0.14], [hx, hz, 0.3]);
      }
    }
  }

  // --- Marco da era: o marco do tema maior, num tablado de pedra, com uma flâmula por era.
  // Fica no meio da peça ou, se um rio ou estrada passa ali, no meio de um setor de vila.
  // Sem sorteio, para o resto da peça não mudar.
  if (opts.eraMark) {
    const villages = [0, 1, 2, 3, 4, 5].filter((i) => edges[i] === T.Village);
    const spots: [number, number, number][] = [[0, 0, 1.25]];
    for (const i of villages) {
      const [mx, mz] = edgeMid(i);
      spots.push([mx * 0.5, mz * 0.5, 1]);
    }
    const spot = spots.find(([x, z, sc]) => clear(x, z) > 0.27 * sc + 0.04 && free(x, z, 0.2));
    if (spot) {
      const [x, z, sc] = spot;
      const [fx, fz] = edgeMid(villages[0] ?? 0);
      const ry = x === 0 && z === 0 ? yawTo(fx, fz) : yawTo(-x, -z);
      const R = 0.24 * sc;
      const from = g.pos.length;
      disc(g, x, z, R, 0.006, shade(tc(theme.rock), 1.18), 18, [0, 0, 0, 1]);
      noStall.push([from, g.pos.length]);
      // O marco em escala (`landmarkScale`) cresce também aqui, mas menos: o tablado e as flâmulas ficam do tamanho de sempre.
      const ms = sc * (1 + ((theme.landmarkScale ?? 1) - 1) * 0.6);
      const hub = SAIL_HUB[theme.landmark];
      D('landmark', x, 0.006, z, ry, ms, WHITE);
      D('fire', x + Math.sin(ry) * 0.22 * sc, 0.006, z + Math.cos(ry) * 0.22 * sc, ry, 0.4, WHITE);
      scaffold(x, z, ry, 0.3 * sc, 0.42 * ms);
      if (hub) D('sails', x + Math.sin(ry) * hub[1] * ms, 0.006 + hub[0] * ms, z + Math.cos(ry) * hub[1] * ms, ry, ms * hub[2], WHITE, 'spin-z');
      // Flâmulas na cor de destaque do tema, espalhadas em volta do tablado.
      const flag = tc(flagField(theme));
      for (let k = 0; k < opts.eraMark; k++) {
        const a = ry + Math.PI / 4 + (k * Math.PI * 2) / opts.eraMark;
        D('pennant', x + Math.cos(a) * R * 0.88, 0.006, z - Math.sin(a) * R * 0.88, ry, 1.35, flag);
      }
      reserved.push([x, z, R + 0.05]);
    }
  }

  if (opts.wonder) reserved.push([0, 0, 0.6]);

  let siteAt: V2 | undefined;
  // --- Sítio descoberto: no meio da peça ou no meio de um setor sem rio nem estrada (sem sorteio).
  if (opts.site) {
    const spots: [number, number][] = [[0, 0]];
    for (let i = 0; i < 6; i++) {
      if (isStrict(edges[i])) continue;
      const [mx, mz] = edgeMid(i);
      spots.push([mx * 0.5, mz * 0.5]);
    }
    // Sem lugar folgado (lagoa, três rios), o mais seco da peça e, entre os secos, fora da mata: no último da lista o baú ia parar em cima da água.
    const roomiest = () => {
      let best = spots[spots.length - 1], most = -Infinity;
      for (let k = 0; k < 24; k++) for (const r of [0.3, 0.42, 0.54, 0.64, 0.7]) {
        const x = Math.cos((k / 24) * Math.PI * 2) * r, z = Math.sin((k / 24) * Math.PI * 2) * r, room = Math.min(clear(x, z), 0.13) + (free(x, z, 0.16) ? 0.04 : 0) + (edges[sectorAt(x, z)] === T.Forest ? 0 : 0.03);
        if (room > most + 1e-6) (most = room), (best = [x, z]);
      }
      return best;
    };
    const spot = spots.find(([x, z]) => clear(x, z) > 0.17 && free(x, z, 0.16)) ?? roomiest();
    const [x, z] = spot;
    const ry = x === 0 && z === 0 ? 0.4 : yawTo(-x, -z);
    // Terra batida em volta: o contorno gasto e uma faixa de fora que chega à cor do chão de baixo, para não ler como um prato.
    const soil = shade(tc(theme.ground[T.Village]), 0.9), rim = (m: number, y: number) => Array.from({ length: 14 }, (_, k): V3 => {
      const a = (k / 14) * Math.PI * 2, r = m * (1 + 0.09 * Math.cos(a * 3 + 1) + 0.06 * Math.cos(a * 5 + seed % 7));
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    });
    const worn: Splat = [0, 0, 0, 1], inn = rim(0.108, 0.004), out = rim(0.15, 0.0032).map((p) => ({ p, ...groundAt(p[0], p[2]) }));
    for (let k = 0; k < 14; k++) {
      const j = (k + 1) % 14, A = inn[k], B = inn[j], a = out[k], b = out[j];
      g.tri([x, 0.004, z], A, B, soil, soil, soil, UP, worn);
      g.tri(A, a.p, b.p, soil, a.c, b.c, UP, worn, a.s, b.s);
      g.tri(A, b.p, B, soil, b.c, soil, UP, worn, b.s, worn);
    }
    D(`site:${opts.site}`, x, 0.004, z, ry, 1, opts.site === 'treasure' ? tc(theme.animals.colors[0]) : WHITE);
    reserved.push([x, z, 0.17]);
    siteAt = spot;
  }

  // --- Construções internas (sem pontos): moinho d'água, estação, silo, irrigação.
  const lush = new Set<number>();
  // A peça especial já tem a sua construção: nada de roda ou estação pequenas ao lado. O moinho d'água da interação
  // (`millWheel`) só tira a roda pequena: o cais do pescador continua, se achar margem livre longe dele.
  let watermill = !!opts.special;
  let station = road.idx.length === 1 || !!opts.special;
  let shaduf = !!opts.special;
  for (let i = 0; i < 6; i++) {
    for (const j of [(i + 1) % 6, (i + 5) % 6]) {
      const shared = j === (i + 1) % 6 ? (i + 1) % 6 : i; // canto comum aos dois setores
      const [cx, cz] = corner(shared);
      const tx0 = cx * 0.46, tz0 = cz * 0.46;
      if (edges[i] === T.Field && edges[j] === T.Water) {
        lush.add(i);
        // Shaduf (Theme.irrigation): poste e braço na margem, com o balde sobre a água (só visual).
        if (theme.irrigation && !shaduf && field && water.paths.length) {
          const s = shoreFrom(field, tx0, tz0);
          if (s && Math.hypot(s.x, s.z) < INR - 0.12 && free(s.x, s.z, 0.1)) {
            shaduf = true;
            const px = s.x - s.nx * 0.03, pz = s.z - s.nz * 0.03;
            D('shaduf', px, 0, pz, yawTo(s.nx, s.nz), 1, WHITE);
            reserved.push([px, pz, 0.09]);
          }
        }
      }
      const lakeTile = !!shape.lake && water.idx.length >= 2;
      // Vila na beira d'água: no lago, e em metade das peças de rio (pela semente, sem sorteio),
      // nasce o cais de pescador em vez da roda d'água.
      if (edges[i] === T.Village && edges[j] === T.Water && !watermill && field && (lakeTile || ((seed >>> 7) & 1) === 1)) {
        const s = shoreFrom(field, tx0, tz0);
        if (!s || field.e(s.x + s.nx * 0.16, s.z + s.nz * 0.16) > -0.02 || Math.hypot(s.x, s.z) > INR - 0.1) continue;
        if (!offShifted(s.x - s.nx * 0.17, s.z - s.nz * 0.17)) continue;
        // Ao lado do moinho d'água o cais (cabana a 0,17 terra adentro, barco à frente) fica longe da casa e da roda dele.
        if (millWheel && (Math.hypot(s.x - s.nx * 0.17 - millAt[0], s.z - s.nz * 0.17 - millAt[1]) < 0.34 || Math.hypot(s.x - millAt[2], s.z - millAt[3]) < 0.3)) continue;
        watermill = true;
        const ry = yawTo(s.nx, s.nz);
        D('pier', s.x, 0, s.z, ry, 1.25, WHITE);
        // O barco encosta ao lado da ponta do cais, paralelo a ele.
        const bx = s.x + s.nx * 0.11 - s.nz * 0.07, bz = s.z + s.nz * 0.11 + s.nx * 0.07;
        if (field.e(bx, bz) < -0.03) D('moored', bx, WATER_Y, bz, ry, 0.85, WHITE, 'bob');
        const hx = s.x - s.nx * 0.17, hz = s.z - s.nz * 0.17;
        D('wall:0', hx, 0, hz, ry, [1.2, 1.42, 1.2], WHITE.clone().multiply(tc(theme.houses[0].walls[0])));
        D('roof:0', hx, 0, hz, ry, [1.2, 1.42, 1.2], tc(theme.houses[0].roofs[0]).clone());
        reserved.push([s.x, s.z, 0.12], [hx, hz, 0.13], [bx, bz, 0.08]);
      } else if (edges[i] === T.Village && edges[j] === T.Water && !watermill && !millWheel && water.paths.length && !lakeTile) {
        const n = nearestOnPaths(tx0, tz0, water.paths);
        let px = tx0 - n.p[0], pz = tz0 - n.p[1];
        const l = Math.hypot(px, pz) || 1;
        px /= l;
        pz /= l;
        const wx = n.p[0] + px * (n.hw + 0.012), wz = n.p[1] + pz * (n.hw + 0.012);
        if (Math.hypot(wx, wz) > INR - 0.08 || !offShifted(n.p[0] + px * (n.hw + 0.11), n.p[1] + pz * (n.hw + 0.11))) continue;
        watermill = true;
        if (theme.waterwheels !== false) D('wheel', wx, WATER_Y + 0.05, wz, yawTo(px, pz), 1, WHITE, 'spin-x');
        const hx = n.p[0] + px * (n.hw + 0.11), hz = n.p[1] + pz * (n.hw + 0.11);
        const ry = yawTo(n.t[0], n.t[1]);
        D('wall:0', hx, 0, hz, ry, [1.2, 1.42, 1.2], WHITE.clone().multiply(tc(theme.houses[0].walls[0])));
        D('roof:0', hx, 0, hz, ry, [1.2, 1.42, 1.2], tc(theme.houses[0].roofs[0]).clone());
        reserved.push([wx, wz, 0.08], [hx, hz, 0.13]);
      }
      if (edges[i] === T.Village && edges[j] === T.Rail && !station && road.paths.length) {
        const own = nearestOnPaths(tx0, tz0, road.paths), n = (gateAt && besideGate(tx0, tz0, road.paths, gateAt, STOP_GATE, STOP_OUT)) || own;
        let px = tx0 - n.p[0], pz = tz0 - n.p[1];
        // Longe do portal, a beira é a da via, não a direção do canto.
        if (n.p !== own.p) {
          const s = Math.sign(px * -n.t[1] + pz * n.t[0]) || 1;
          px = -n.t[1] * s;
          pz = n.t[0] * s;
        }
        const l = Math.hypot(px, pz) || 1;
        px /= l;
        pz /= l;
        const sx = n.p[0] + px * (ROAD_HW + STOP_OUT), sz = n.p[1] + pz * (ROAD_HW + STOP_OUT);
        if (Math.hypot(sx, sz) > INR - 0.17) continue;
        station = true;
        // Na estrada, a parada do lugar; onde a via é de trilho, a plataforma. As duas têm frente (+z do kit), que olha para a via.
        // No dique ela fica sobre o aterro: no pé dele, só o telhado saía da grama.
        const stop = epoch?.station && theme.vehicle !== 'steam' && !(opts.railway && theme.railway);
        D(stop ? 'station' + EPOCH_ALT : 'station', sx, stop && theme.road === 'dike' ? DIKE_H - 0.002 : BED_Y, sz, stop || (epochPieces && theme.platform) ? yawTo(-pz, px) : yawTo(n.t[0], n.t[1]), STOP_SCALE, WHITE);
        // Comprida e rasa: três discos ao longo dela, com folga para a meia largura da casa vizinha.
        for (const k of [-0.1, 0, 0.1]) reserved.push([sx - pz * k, sz + px * k, 0.19]);
      }
      if (edges[i] === T.Field && edges[j] === T.Rail && road.paths.length && rng() < 0.4) {
        const n = nearestOnPaths(tx0, tz0, road.paths);
        let px = tx0 - n.p[0], pz = tz0 - n.p[1];
        const l = Math.hypot(px, pz) || 1;
        const sx = n.p[0] + (px / l) * (ROAD_HW + 0.06), sz = n.p[1] + (pz / l) * (ROAD_HW + 0.06);
        if (Math.hypot(sx, sz) > INR - 0.1 || !free(sx, sz, 0.1)) continue;
        // Os paióis de época são mais baixos que o silo de aduelas: um pouco maiores, para lerem ao lado das casas. São também mais fundos: a
        // instância recua da via, com a porta para ela, e a reserva e o sorteio ficam onde estavam.
        if (theme.store) D('silo', sx + (px / l) * STORE_BACK, 0, sz + (pz / l) * STORE_BACK, yawTo(-pz / l, px / l), STORE_SCALE, WHITE);
        else D('silo', sx, 0, sz, yawTo(n.t[0], n.t[1]), 1, WHITE);
        reserved.push([sx, sz, 0.1]);
      }
    }
  }

  // --- Ponte: rio de duas bordas com vila numa margem e terra na outra. Sem sorteio,
  // para não mudar o resto da peça.
  // Rio largo demais para o vão da ponte (ou que vira lago) fica sem ela.
  if (theme.bridge && water.idx.length === 2 && !shape.lake && (water.paths[0].hws?.[water.paths[0].pts.length >> 1] ?? RIVER_HW) <= 0.215) {
    const [a, b] = water.idx;
    const sideA = edges.slice(a + 1, b), sideB = [...edges.slice(b + 1), ...edges.slice(0, a)];
    if (sideA.length && sideB.length && (sideA.includes(T.Village) || sideB.includes(T.Village))) {
      const pts = water.paths[0].pts;
      const m = pts.length >> 1;
      const [px, pz] = pts[m];
      const tx = pts[m + 1][0] - pts[m - 1][0], tz = pts[m + 1][1] - pts[m - 1][1];
      const l = Math.hypot(tx, tz) || 1;
      const ex = (-tz / l) * 0.3, ez = (tx / l) * 0.3;
      if (free(px + ex, pz + ez, 0.06) && free(px - ex, pz - ez, 0.06)) {
        // y explícito: com 0 a ponte iria para o fundo do leito.
        D('bridge', px, 0.001, pz, yawTo(ex, ez), 1, WHITE);
        reserved.push([px + ex, pz + ez, 0.1], [px - ex, pz - ez, 0.1]);
      }
    }
  }

  // --- Marco no centro das vilas grandes.
  const villageCount = edges.filter((e) => e === T.Village).length;
  const landmarkRoll = rng();
  // O marco em escala (`Theme.landmarkScale`) pede mais chão livre: a folga até a água e a via e a reserva crescem com ele.
  // `markR` é o raio de chão dele (o giro das pás, a nave): as casas em fileira ficam inteiras fora.
  let markR = opts.center && centerK > 1 ? 0.2 * centerK : 0;
  let entrySide = -1, court: [number, number, number] | undefined;
  let landmarkRadius = 0;
  const markScale = theme.landmarkScale ?? 1, markRoom = 1 + (markScale - 1) * 0.5;
  // Vila com centro (A6): a peça que a regra do tabuleiro escolheu (`opts.villageCore`) leva o marco do miolo, o kit mais alto do tema na
  // escala que o põe acima de 1,6 vez a casa mais alta (`Lib.coreMark`), mesmo que o sorteio desta peça não desse marco.
  const core = !coreBase && !!opts.villageCore && !!opts.coreMark && !opts.center ? opts.coreMark : null;
  const rolled = landmarkRoll < theme.landmarkChance * (villageCount - 1) * 0.8;
  /** Volta a fachada (+Z) para a rua de vila mais próxima de `ry`; uma via desimpedida tem preferência. Nas coordenadas da própria peça. */
  const facade = (ry: number) => {
    const dx = Math.sin(ry), dz = Math.cos(ry);
    let best = -Infinity;
    for (let i = 0; i < 6; i++) if (edges[i] === T.Village) {
      const [x, z] = edgeMid(i);
      // Entre as desimpedidas, a sem igreja na frente ganha qualquer uma com igreja; se todas têm, escolhe pelo giro, como sempre.
      const score = x * dx + z * dz + (clear(x * 0.6, z * 0.6) > 0.1 && free(x * 0.6, z * 0.6, 0.1) ? (opts.churchAt?.[i] ? 2 : 4) : 0);
      if (score > best) {
        entrySide = i;
        best = score;
        ry = Math.atan2(x, z);
      }
    }
    return ry;
  };
  /** O que é do jardim e a altura de cada coisa sobre o chão dele, somada no fim (`gardenY`). */
  const gardenDecos: [Deco, number][] = [];
  let gardenTurn = 0;
  /** O meio da casa do jardim. */
  let gardenAt: V2 | undefined;
  /** Do plano do kit do jardim para o da peça. */
  const onTile = (x: number, z: number): V2 => {
    const c = Math.cos(gardenTurn) * gardenS, sn = Math.sin(gardenTurn) * gardenS;
    return [x * c + z * sn, z * c - x * sn];
  };
  if (garden) {
    // O sorteio do marco que esta peça teria sai do mesmo jeito: o resto dela não muda.
    if (theme.landmark !== 'none' && villageCount >= 2 && rolled) rng();
    const ry = gardenTurn = facade(mulberry32((seed ^ 0x1a6de1) >>> 0)() * Math.PI * 2);
    const put = (key: string, x: number, z: number, turn: number, s: number | [number, number, number], color: THREE.Color, y = 0, anim?: Anim) => {
      const [px, pz] = onTile(x, z);
      D(key, px, 0, pz, turn, s, color, anim);
      const d = decos[decos.length - 1];
      d.garden = true;
      d.anchor = [0, 0];
      gardenDecos.push([d, y]);
      return d;
    };
    // O gramado puxa para o dos quintais da vila, e a beira dele é irregular e se desfaz no chão do setor: sem isso era um disco recortado.
    const lawn = tc(theme.ground[T.Grass]).clone().lerp(tc(theme.bush[0]), 0.5), dirt = tc(theme.ground[T.Village]);
    for (const [k, p] of garden.chao.entries()) {
      const sp: Splat = p.relva ? [1, 0, 0, 0] : [0, 0, 0, 1], y = 0.0036 + k * 0.0006;
      const col = tc(p.color).clone().lerp(p.relva ? lawn : dirt, GARDEN_BLEND);
      const q = p.poly.map(([x, z]) => onTile(x, z)).map(([x, z]): V2 => {
        const f = k ? 1 : 0.9 + 0.1 * bNoise(seed ^ 0x6a2d, x * 1.6, z * 1.6);
        return [x * f, z * f];
      });
      const mx = q.reduce((a, v) => a + v[0], 0) / q.length, mz = q.reduce((a, v) => a + v[1], 0) / q.length;
      for (let i = 0; i < q.length; i++) {
        const a = q[i], b = q[(i + 1) % q.length];
        g.tri([mx, y, mz], [a[0], y, a[1]], [b[0], y, b[1]], col, col, col, UP, sp);
        if (k) continue;
        // Em volta, uma faixa que chega à cor e aos pesos do chão de baixo.
        const out = ([x, z]: V2) => ({ p: [x * 1.16, y - 0.0008, z * 1.16] as V3, ...groundAt(x * 1.16, z * 1.16) });
        const oa = out(a), ob = out(b), A: V3 = [a[0], y, a[1]], B: V3 = [b[0], y, b[1]];
        g.tri(A, oa.p, ob.p, col, oa.c, ob.c, UP, sp, oa.s, ob.s);
        g.tri(A, ob.p, B, col, ob.c, col, UP, sp, ob.s, sp);
      }
    }
    put(JARDIM_KEY, 0, 0, ry, gardenS, WHITE);
    put(VERDE_KEY, 0, 0, ry, gardenS, WHITE);
    for (const [i, [key, x, z, s, color, y]] of garden.plantas.entries()) {
      const k = key.startsWith('tree:') ? s * TREE_SCALE : s;
      put(key, x, z, i * 2.4 + ry, k * gardenS, tc(color), y ?? 0);
    }
    const f = garden.peixes;
    if (f) for (const [i, color] of f.cores.entries()) {
      const a = (i / f.cores.length) * Math.PI * 2 + i * 0.5, w = i % 2 ? 1 : -1, r = f.r * (0.7 + (i % 3) * 0.2), t = a - ry;
      put('fish', f.x + Math.cos(a) * r, f.z + Math.sin(a) * r, yawTo(-Math.sin(t) * w, Math.cos(t) * w), 1, tc(color), garden.agua[0].y + 0.002, 'swim').orbit = r * w * gardenS;
    }
    for (const [x, y, z, s] of garden.fogo ?? []) put('fire', x, z, ry, s * gardenS, WHITE, y);
    for (const [key, x, z, turn] of garden.gente ?? []) put(key, x, z, turn + ry, 1, shirt(Math.round(x * 100)), 0, 'watch');
    const { tipo, s: size, frente, x: side = 0 } = garden.casa, depth = BODY[theme.houses[tipo].body].d * size[2];
    gardenAt = onTile(side, frente - depth / 2 / gardenS);
    reserved.push([0, 0, gardenR + 0.01], [...gardenAt, HOUSE_PLOT]);
    court = [Math.sin(ry) * (gardenR + 0.1), Math.cos(ry) * (gardenR + 0.1), 0.14];
    reserved.push(court);
    markR = landmarkRadius = gardenR;
  } else if (theme.landmark !== 'none' && villageCount >= 2 && clear(0, 0) > 0.2 * markRoom && free(0, 0, 0.2) && (rolled || core)) {
    // O giro do marco que só o miolo pôs sai de um gerador à parte: o resto da peça segue o sorteio de sempre.
    let ry = (rolled ? rng() : mulberry32((seed ^ 0xc0e3a6) >>> 0)()) * Math.PI * 2;
    let sc = LANDMARK_SCALE * markScale, lift = 1;
    // Qual marco: o do tema ou um dos outros (`Theme.landmarks`), por um gerador à parte (o resto da peça não muda).
    let key = 'landmark', kind: Landmark = theme.landmark;
    if (core) {
      ry = facade(ry);
      key = core.key;
      kind = core.kind;
      sc *= core.scale;
      lift = core.lift;
    } else if (theme.landmarks?.length) {
      let roll = mulberry32(seed ^ 0x3a4c0)();
      for (const [i, m] of theme.landmarks.entries()) {
        if ((roll -= m.weight) >= 0) continue;
        key = `landmark:${i}`;
        kind = m.kind;
        break;
      }
    }
    D(key, 0, 0, 0, ry, lift === 1 ? sc : [sc, sc * lift, sc], WHITE);
    if (core) decos[decos.length - 1].core = true;
    // Raio de chão: o do kit (a nave, o giro das pás).
    const span = (MARK_SPAN[kind] ?? (core ? core.foot : 0)) * sc;
    const front = core ? span + 0.05 : 0.2 * LANDMARK_SCALE * (1 + (markScale - 1) * 0.3);
    D('fire', Math.sin(ry) * front, 0, Math.cos(ry) * front, ry, 0.38, WHITE);
    const hub = SAIL_HUB[kind];
    if (hub) {
      D('sails', Math.sin(ry) * hub[1] * sc, hub[0] * sc * lift, Math.cos(ry) * hub[1] * sc, ry, sc * hub[2], WHITE, 'spin-z');
      // As pás do marco do miolo sobem com ele na Paisagem viva (`developBuild`).
      if (core) decos[decos.length - 1].coreHub = true;
    }
    reserved.push([0, 0, Math.max(0.2 * LANDMARK_SCALE * markRoom, span + 0.02)]);
    // Adro do marco do miolo (A7): os marcos do ateliê ocupam a reserva inteira, então a casa ao lado tapava a porta; um disco à frente
    // da fachada deixa o largo onde fica a fogueira.
    if (core) {
      court = [Math.sin(ry) * (span + 0.1), Math.cos(ry) * (span + 0.1), 0.18];
      reserved.push(court);
    }
    markR = span;
    landmarkRadius = span;
  }

  // --- Plantações: parcelas de terra com fileiras de plantas.
  const cropKinds = fieldCrops.map((c) => [c, c.weight] as const);
  // Miolo, raio e altura do topo de cada parcela (-1 nas curvas de nível, onde a altura muda de faixa em faixa): os detalhes vivos
  // (`Theme.details`) põem o lavrador na beira e o espantalho no meio.
  const fieldSpots: [number, number, number, number][] = [];
  /** Faixas de `g.pos` com o gelo do lago (`Buf.drape`, `even`). */
  const iceSpans: [number, number][] = [];
  // Arrozal alagado no campo grande (Theme.paddyFields): a peça de arroz de lâmina marca o chão (alfa `PADDY_A`) e o material desenha
  // a água e as taipas nele (a cultura é uma só por peça, `lavouraCells`).
  const paddy = !!theme.paddyFields && !!lavCells?.some((cs) => cs.some((c) => c.crop.style === 'rice' && !c.crop.dry));
  // Lago congelado no campo grande (Theme.iceFields): a mesma marca, e o material desenha o gelo (o tema tem um ou outro).
  const icy = !!theme.iceFields && !!lavCells?.some((cs) => cs.some((c) => c.crop.style === 'icefield'));
  const tulipStage = edges.includes(T.Field) ? (tulips ? opts.fieldPose?.stage ?? 3 : offBand ? NO_BAND : paddy || icy ? PADDY_STAGE : undefined) : undefined;
  const lavDir = mulberry32((seed ^ LAV_SEED ^ 0x9e37) >>> 0)() * Math.PI;
  // As mesmas fileiras das plantas, pintadas no chão (`Theme.fieldRows`): de longe é o que faz a lavoura ler como lavoura.
  const rowAcross: readonly [number, number] | undefined = theme.fieldRows && lavCells ? [-Math.sin(lavDir), Math.cos(lavDir)] : undefined;
  // Um varal de secagem por peça de arroz maduro no campo grande (`paddyFields.life`): mais que isso lia como cerca entre canteiros.
  let racksLeft = 1;
  /** Seara: os pés da faixa entre a célula e a divisa, que dão lugar a quintal, poço e casa (ver o fim da montagem). */
  const fringe = new Set<Deco>();
  // A peça que tomou outra cultura planta com um gerador à parte e depois segue do ponto em que a sua deixaria o da peça (`ownCrops`): cada
  // cultura gasta outro tanto dos sorteios, e as casas, as árvores e as flores têm de ficar onde estavam na mão.
  const plantRng = ownCrops ? mulberry32((seed ^ 0x3c6ef3) >>> 0) : rng;
  for (let i = 0; i < 6; i++) {
    if (edges[i] !== T.Field || tulips) continue;
    // O sorteio que a parcela solta usava segue gasto: a cultura vem da célula, e o resto da peça não muda.
    weighted(plantRng, cropKinds);
    const isLush = lush.has(i);
    const cells = lavCells![i];
    let k = 0;
    for (const cell of cells) {
      const crop = cell.crop;
      const L = CROP_LAYOUT[crop.style];
      const soil = tc(crop.soil);
      const p: V2 = [cell.pts.reduce((a, q) => a + q[0], 0) / cell.pts.length, cell.pts.reduce((a, q) => a + q[1], 0) / cell.pts.length];
      const rad = Math.max(...cell.pts.map(([x, z]) => Math.hypot(x - p[0], z - p[1])));
      k++;
      const sides = cell.pts.length;
      const pts: V2[] = cell.pts;
      const cx = pts.reduce((s, q) => s + q[0], 0) / sides;
      const cz = pts.reduce((s, q) => s + q[1], 0) / sides;
      // Gelo no chão (Theme.iceFields): a parcela rente ao chão, como o arrozal do campo grande.
      const iceCell = icy && crop.style === 'icefield';
      // Chão contínuo (`CHAO_CAMPO`): a célula simples não desenha o próprio remendo e as plantas descem ao chão do setor. Arrozal e gelo
      // são desenho: esses continuam na malha.
      const bare = CHAO_CAMPO.continuo && !iceCell && !theme.paddyFields;
      const h = bare ? 0.0005 : iceCell ? 0.0025 + k * 0.0002 : 0.006 + k * 0.002;
      // De longe a parcela precisa "ler" como a cultura: a terra puxa a cor da planta.
      const tintAmt = crop.style === 'rice' ? 0.2 : crop.style === 'tulip' || crop.style === 'lavender' ? 0.1 : 0.42;
      const sc0 = vary(plantRng, soil.clone().lerp(tc(crop.colors[0]), tintAmt), 0.08);
      const sc = iceCell ? tc(theme.iceFields!.milk) : sc0;
      // Sem parede lateral: o leque tem dois anéis, o interno na cor da terra e o externo
      // (bisel de ~0,04, altura 0) misturado ao chão, para a parcela se fundir ao prado.
      const gc = groundCols[i];
      const edge = sc.clone().lerp(gc, 0.6);
      const clampIn = (x: number, z: number): V2 => {
        for (let e = 0; e < 6; e++) {
          const [mx, mz] = edgeMid(e);
          const proj = (x * mx + z * mz) / INR;
          const lim = iceCell && lakeStudy ? INR : INR - 0.02;
          if (proj > lim) {
            x -= (mx / INR) * (proj - lim);
            z -= (mz / INR) * (proj - lim);
          }
        }
        return [x, z];
      };
      // Gelo até a borda da peça: a célula para um dedo antes dela, e a tira de chão de lavoura que sobrava virava uma linha azul na divisa
      // dos lagos. Só a malha avança; o contorno `pts`, que os sorteios leem, fica o mesmo.
      const toEdge = (q: V2): V2 => {
        if (!iceCell || !lakeStudy) return q;
        let [x, z] = q;
        // Três voltas: na quina, chegar a uma borda pode passar da outra.
        for (let k = 0; k < 18; k++) {
          const e = k % 6, [mx, mz] = edgeMid(e), gap = INR - (x * mx + z * mz) / INR;
          if (gap < 0 || (edges[e] === T.Field && gap < 0.024)) (x += (mx / INR) * gap), (z += (mz / INR) * gap);
        }
        return [x, z];
      };
      // O peso da lavoura guarda, dentro do gelo, a distância à margem (`ICE_SPLAT`): o material tira dela o raso turquesa e o banco de neve.
      const iceSp = (x: number, z: number): Splat => {
        if (!lakeStudy) return spIn;
        let d = 1;
        for (const c of cells) if (c.crop.style === 'icefield') d = Math.min(d, polyEdgeDistOut(x, z, c.pts, c.out));
        let off = Math.min(1, d / ICE_SHORE);
        // Na borda com outro lago a margem depende só da borda, não do recorte de cada peça: um gomo estreito contra uma peça inteira de
        // gelo desenhava a divisa em linha reta.
        for (let e = 0; e < 6; e++) {
          if (edges[e] !== T.Field) continue;
          const [mx, mz] = edgeMid(e), lift = 1 - (INR - (x * mx + z * mz) / INR) / ICE_JOIN;
          if (lift <= 0) continue;
          let end = 1;
          for (const n of [(e + 1) % 6, (e + 5) % 6]) {
            if (edges[n] === T.Field) continue;
            const [nx, nz] = edgeMid(n), tx = nx - mx / 2, tz = nz - mz / 2;
            end = Math.min(end, (INR / Math.sqrt(3) - (x * tx + z * tz) / Math.hypot(tx, tz)) / 0.2);
          }
          off = Math.max(off, Math.min(1, lift) * Math.max(0, end));
        }
        return [0, 0, ICE_SPLAT.shore + (ICE_SPLAT.deep - ICE_SPLAT.shore) * off, 0];
      };
      const grow = 1 + 0.05 / rad;
      const outer = pts.map(([x, z]) => clampIn(cx + (x - cx) * grow, cz + (z - cz) * grow));
      const spIn: Splat = [0, 0, 0.6, 0], spOut: Splat = [0, 0, 0.25, 0];
      // Gelo no chão: o leque em grade miúda e igual (as arestas que dois triângulos dividem têm os mesmos pontos), para o `drape`
      // das Encostas não abrir frestas nem degraus entre os triângulos compridos do leque (elas apareciam como fios escuros). O leque é o do contorno de cantos vivos (`LavCell.sharp`): o arredondado abria um triângulo de chão
      // onde três talhões se encontram.
      const iceStart = g.pos.length;
      if (iceCell) {
        const sh = cell.sharp.map(toEdge);
        for (let j = 0; j < sh.length; j++) {
          const a = sh[j], b = sh[(j + 1) % sh.length];
          const at = (u: number, v: number): V3 => [cx + (a[0] - cx) * u + (b[0] - cx) * v, h, cz + (a[1] - cz) * u + (b[1] - cz) * v];
          // Cada ponto da grade serve a até seis triângulos: a margem dele se mede uma vez.
          const grid = Array.from({ length: (ICE_GRID + 1) ** 2 }, (_, k) => {
            const u = Math.floor(k / (ICE_GRID + 1)), v = k % (ICE_GRID + 1), p = at(u / ICE_GRID, v / ICE_GRID);
            return { p, sp: u + v > ICE_GRID ? spIn : iceSp(p[0], p[2]) };
          });
          const face = (...uv: [number, number][]) => {
            const [p, q, r] = uv.map(([u, v]) => grid[u * (ICE_GRID + 1) + v]);
            g.tri(p.p, q.p, r.p, sc, sc, sc, UP, p.sp, q.sp, r.sp);
          };
          for (let u = 0; u < ICE_GRID; u++)
            for (let v = 0; v < ICE_GRID - u; v++) {
              face([u, v], [u + 1, v], [u, v + 1]);
              if (u + v < ICE_GRID - 1) face([u + 1, v], [u + 1, v + 1], [u, v + 1]);
            }
        }
      }
      for (let j = 0; j < sides; j++) {
        const j2 = (j + 1) % sides;
        const a = toEdge(pts[j]), b = toEdge(pts[j2]), ao = toEdge(outer[j]), bo = toEdge(outer[j2]);
        if (iceCell) {
          // A beira que dá para outro talhão fica gelo e na mesma altura (os dois gelos se encobrem sem divisa); só a que dá para
          // fora do lago desce ao chão.
          const outside = cell.out[j];
          // Entre dois talhões de gelo os leques já se encostam ponto a ponto.
          if (lakeStudy && !outside) continue;
          const yo = outside ? 0.001 : h, eo = outside ? edge : sc;
          // A tira da beira se parte nos mesmos pontos do leque: com a aresta inteira, o `drape` abria frestas que pontilhavam o gelo.
          const cuts = lakeStudy ? ICE_GRID : 1, along = (p: V2, q: V2, t: number): V2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
          for (let k = 0; k < cuts; k++) {
            const a1 = along(a, b, k / cuts), b1 = along(a, b, (k + 1) / cuts), ao1 = along(ao, bo, k / cuts), bo1 = along(ao, bo, (k + 1) / cuts);
            const sa = iceSp(...a1), sb = iceSp(...b1), so = outside ? spOut : iceSp(...ao1), sp = outside ? spOut : iceSp(...bo1);
            g.tri([a1[0], h, a1[1]], [ao1[0], yo, ao1[1]], [bo1[0], yo, bo1[1]], sc, eo, eo, UP, sa, so, sp);
            g.tri([a1[0], h, a1[1]], [bo1[0], yo, bo1[1]], [b1[0], h, b1[1]], sc, eo, sc, UP, sa, sp, sb);
          }
          continue;
        }
        if (bare) continue;
        // No setor em patamares o campo já está pintado na malha recortada (`stepped`).
        if (stepped[i]) continue;
        g.tri([cx, h, cz], [a[0], h, a[1]], [b[0], h, b[1]], sc, sc, sc, UP, spIn);
        g.tri([a[0], h, a[1]], [ao[0], 0.001, ao[1]], [bo[0], 0.001, bo[1]], sc, edge, edge, UP, spIn, spOut, spOut);
        g.tri([a[0], h, a[1]], [bo[0], 0.001, bo[1]], [b[0], h, b[1]], sc, edge, sc, UP, spIn, spOut, spIn);
      }
      if (iceCell && lakeStudy) iceSpans.push([iceStart, g.pos.length]);
      fieldSpots.push([cx, cz, rad, TALL_CROPS.has(crop.style) ? -1 : h]);
      // Fileiras: direção aleatória por parcela; densidade cai com a qualidade.
      const inner = pts; // 100% do polígono: a escala e o descarte nas plantas fazem o recuo
      const old = pts.map(([x, z]) => [cx + (x - cx) * 0.86, cz + (z - cz) * 0.86] as V2);
      const dens = 1 / Math.sqrt(Math.max(0.3, detail));
      const spread = CAMPO_SPREAD;
      // Arrozal alagado no campo grande (Theme.paddyFields): as mudas mais abertas e mais baixas, para a água do chão aparecer entre elas.
      const wetRice = paddy && crop.style === 'rice' && !crop.dry;
      const open = wetRice ? PADDY_OPEN : 1;
      const gap = L.rowGap * dens * spread * open, step = L.step * dens * spread * open;
      const dir = lavDir;
      const ux = Math.cos(dir), uz = Math.sin(dir);
      const base = tc(pick(plantRng, crop.colors));
      // Vida no arrozal do campo grande (Theme.paddyFields.life), por um gerador à parte (o rng da peça não muda): no alagado, quem
      // planta curvado e a garça parada na água; no maduro, o varal de secagem (hazakake) e quem colhe ao lado. O varal reserva o
      // chão antes das plantas, que abrem espaço para ele.
      const pLife = theme.paddyFields?.life;
      if (pLife && (wetRice || crop.dry)) {
        const lr = mulberry32((seed ^ 0x9add1e) + i * 131 + k * 17);
        const core = pts.map(([x, z]) => [cx + (x - cx) * 0.7, cz + (z - cz) * 0.7] as V2);
        const spot = (r: number): V2 | null => {
          for (let tr = 0; tr < 8; tr++) {
            const x = cx + (lr() - 0.5) * rad * 1.2, z = cz + (lr() - 0.5) * rad * 1.2;
            if (insidePoly(x, z, core) && free(x, z, r) && clear(x, z) > 0.08) return [x, z];
          }
          return null;
        };
        const y = h;
        if (crop.dry && pLife.racks) {
          const at = racksLeft > 0 ? spot(0.1) : null;
          if (at) {
            racksLeft--;
            D('hazakake', at[0], y, at[1], yawTo(ux, uz), 1, WHITE);
            for (const t of [-0.1, 0, 0.1]) reserved.push([at[0] + ux * t, at[1] + uz * t, 0.05]);
            if (pLife.planter && lr() < pLife.planter + 0.3) {
              const side = lr() < 0.5 ? -1 : 1, px = at[0] - uz * 0.05 * side, pz = at[1] + ux * 0.05 * side;
              if (free(px, pz, 0.02)) D('folk:plant', px, y, pz, yawTo(at[0] - px, at[1] - pz), 1, shirt(11 + k), 'plant');
            }
          }
        } else if (wetRice) {
          const roll = lr(), heronRoll = lr(), turn = lr();
          if (pLife.planter && roll < pLife.planter) {
            const at = spot(0.03);
            if (at) D('folk:plant', at[0], y, at[1], dir + turn * Math.PI, 1, shirt(13 + k), 'plant');
          }
          if (pLife.heron && heronRoll < pLife.heron.chance) {
            const at = spot(0.03);
            if (at) D('wade:heron', at[0], y, at[1], lr() * Math.PI * 2, randRange(lr, 0.95, 1.1), vary(lr, tc(pick(lr, pLife.heron.colors)), 0.04), 'watch');
          }
        }
      }
      // O laço da Alta passa sempre, com o gerador da peça: dele saem as próximas parcelas e os lotes das casas, que não podem mudar com a
      // qualidade. Nos outros níveis ele só gasta os sorteios, e as plantas vêm de uma segunda passada, por um gerador à parte.
      const plantRows = (gap: number, step: number, sample: Rng, emit: boolean) => {
        // Descarte e plantas da faixa nova: geradores derivados, o rng da peça não muda com eles.
        const pr = mulberry32((seed ^ 0x5ca1ed) + i * 131 + k * 17);
        const fr = mulberry32((seed ^ 0x7d15c4) + i * 131 + k * 17);
        let row = 0;
        for (let o = -rad; o <= rad; o += gap, row++) {
          const rowCol = L.rowColor ? tc(crop.colors[(row + k) % crop.colors.length]) : null;
          for (let t = -rad + ((row % 2) * step) / 2; t <= rad; t += step) {
            const x = cx + ux * t - uz * o + (sample() - 0.5) * step * 0.25;
            const z = cz + uz * t + ux * o + (sample() - 0.5) * step * 0.25;
            if (!insidePoly(x, z, inner) || !free(x, z, 0)) continue; // não planta dentro de construções
            if (clear(x, z) < 0.02) continue; // a célula do campo encosta no rio e na estrada: a planta não entra neles
            // Dentro do polígono antigo (86%) os sorteios saem do rng da peça, na mesma ordem de
            // antes: cultura e cor das parcelas não mudam. Só a faixa nova de borda usa o derivado.
            const hedge = crop.style === 'tea' || crop.style === 'lavender';
            const R = insidePoly(x, z, old) ? sample : pr;
            const s0 = randRange(R, L.scale[0], L.scale[1]) * (wetRice ? PADDY_SEEDLING : 1);
            let c = rowCol ?? (R() < 0.7 ? base : tc(pick(R, crop.colors)));
            c = vary(R, c, 0.06);
            const yaw = hedge ? yawTo(ux, uz) : R() * Math.PI * 2;
            if (!emit) continue;
            // Perto da borda da parcela as plantas diminuem e rareiam (degradê até o prado).
            const edgeT = smooth(0, 0.08, polyEdgeDistOut(x, z, pts, cell.out));
            // A sebe contínua não rareia (abriria buracos na fileira); os sorteios correm do mesmo jeito.
            const hedgeRow = !!L.row;
            if (fr() < (1 - edgeT) * 0.55 && !hedgeRow) continue;
            if (L.sparse !== undefined && fr() > L.sparse && !hedgeRow) continue;
            const s = s0 * (isLush ? 1.12 : 1) * CAMPO_GROW * (0.45 + 0.55 * edgeT);
            if (isLush && !rowCol) c = c.lerp(LUSH, 0.22);
            if (stepped[i] && paddyStrength(i, x, z) > 0.4 && onPaddyBank(hill!.at(x, z, true))) continue; // nada se planta no barranco
            // Sebe: a cor e a medida da parcela; só afina na ponta (trechos diferentes liam como gomos soltos).
            const hs = (isLush ? 1.12 : 1) * (0.55 + 0.45 * edgeT) * CAMPO_GROW;
            if (hedgeRow) D(`row:${crop.style}`, x, h, z, yaw, [(step * TEA_ROW_OVER) / rice.TEA_ROW_LEN, hs, hs], isLush ? base.clone().lerp(LUSH, 0.22) : base);
            else D(`crop:${crop.style}`, x, h, z, yaw, s, c);
          }
        }
      };
      const plants = !iceCell && !L.dense && !L.lanes && !opts.afterCrops;
      plantRows(L.rowGap * spread * open, L.step * spread * open, plantRng, plants && dens === 1);
      if (plants && dens !== 1) plantRows(gap, step, mulberry32((seed ^ 0x680a15) + i * 131 + k * 17), true);
      // Seara (`CropLayout.dense`): o laço de cima só gasta os sorteios da peça (as casas e as árvores ficam onde estavam) e as plantas saem
      // daqui, por um gerador à parte. Usa o contorno de cantos vivos: o arredondado abre um buraco onde três células se encontram.
      // O último talhão do setor ainda leva o que sobrou dele até perto da divisa com o outro terreno: a célula recuava mais, e a faixa lia
      // como clareira.
      if (L.dense) {
        const cr = mulberry32((seed ^ 0x5ea2a) + i * 131 + k * 17), last = cell === cells[cells.length - 1];
        const reach = Math.max(...cell.sharp.map(([x, z]) => Math.hypot(x - cx, z - cz))), reach2 = reach * reach, far = last ? Math.hypot(cx, cz) + 1 : reach;
        const rest = (x: number, z: number) => {
          // Em volta do Centro a faixa é da praça (`plaza.ts`), que cresce com o nível da vila; nas outras vilas, o largo onde as ruas se juntam.
          if (Math.hypot(x, z) < (opts.center ? 0.72 : edges.includes(T.Village) ? 0.22 : 0) || !inHex(x, z, 0.006) || sectorAt(x, z) !== i || lavCells!.some((cs) => cs.some((c) => insidePoly(x, z, c.sharp)))) return false;
          for (const [e, j] of [[i, (i + 5) % 6], [(i + 1) % 6, (i + 1) % 6]]) {
            const [ax, az] = corner(e);
            if (edges[j] !== T.Field && Math.abs(x * az - z * ax) < 0.06 + 0.05 * bNoise(seed ^ 0x5ea2a, x * 5, z * 5)) return false;
          }
          return true;
        };
        const across = L.rowGap * dens * SEARA_SPREAD, along = L.step * dens * SEARA_SPREAD;
        for (let o = -far, n = 0; o <= far; o += across, n++) for (let t = -far + ((n % 2) * along) / 2; t <= far; t += along) {
          const jt = (cr() - 0.5) * 0.4, jo = (cr() - 0.5) * 0.4, tone = cr(), turn = cr() * Math.PI * 2, size = randRange(cr, L.scale[0], L.scale[1]);
          const x = cx + ux * (t + jt * along) - uz * (o + jo * across), z = cz + uz * (t + jt * along) + ux * (o + jo * across);
          // Os sorteios já saíram: fora do alcance da célula só interessa a sobra deste setor.
          if (last && (x - cx) ** 2 + (z - cz) ** 2 > reach2 && (x * x + z * z > 1 || sectorAt(x, z) !== i)) continue;
          const own = insidePoly(x, z, cell.sharp);
          if (!(own || (last && rest(x, z))) || !free(x, z, 0) || clear(x, z) < (own ? 0.02 : 0.12)) continue;
          if (stepped[i] && paddyStrength(i, x, z) > 0.4) continue;
          const edgeT = smooth(0, 0.06, polyEdgeDistOut(x, z, pts, cell.out));
          const c = vary(cr, tone < 0.7 ? base : tc(pick(cr, crop.colors)), 0.06);
          D(`crop:${crop.style}`, x, h, z, turn, size * (isLush ? 1.12 : 1) * CAMPO_GROW * (0.75 + 0.25 * edgeT), isLush ? c.lerp(LUSH, 0.22) : c);
          if (!own) fringe.add(decos[decos.length - 1]);
        }
      }
      // Ruas (`CropLayout.lanes`): a malha é a da peça, não a da célula, e a fileira atravessa os talhões sem quebrar. Como na seara, os
      // sorteios da peça já saíram no laço de cima.
      if (L.lanes) {
        const cr = mulberry32((seed ^ 0xcafe1) + i * 131 + k * 17), across = theme.fieldRows?.pitch ?? 0.15, along = L.lanes * dens;
        const reach = Math.max(...cell.sharp.map(([x, z]) => Math.hypot(x - cx, z - cz))), oc = cz * ux - cx * uz, tc0 = cx * ux + cz * uz;
        for (let n = Math.floor((oc - reach) / across); n <= Math.ceil((oc + reach) / across); n++) for (let m = Math.floor((tc0 - reach) / along); m <= Math.ceil((tc0 + reach) / along); m++) {
          const jt = (cr() - 0.5) * 0.22, jo = (cr() - 0.5) * 0.08, tone = cr(), turn = cr() * Math.PI * 2, size = randRange(cr, L.scale[0], L.scale[1]);
          const o = (n + 0.5 + jo) * across, t = (m + (n & 1) * 0.5 + jt) * along, x = ux * t - uz * o, z = uz * t + ux * o;
          if (!insidePoly(x, z, cell.sharp) || !free(x, z, 0.02) || clear(x, z) < 0.045) continue;
          if (stepped[i] && paddyStrength(i, x, z) > 0.4) continue;
          const edgeT = smooth(0.01, 0.07, polyEdgeDistOut(x, z, pts, cell.out));
          if (edgeT <= 0) continue;
          const c = vary(cr, tone < 0.6 ? base : tc(pick(cr, crop.colors)), 0.07);
          D(`crop:${crop.style}`, x, h, z, turn, size * (isLush ? 1.1 : 1) * CAMPO_GROW * (0.7 + 0.3 * edgeT), isLush ? c.lerp(LUSH, 0.22) : c);
        }
      }
      // Lago congelado: um pesqueiro (tenda, buraco, varal) perto do meio de algumas parcelas, por um gerador à parte.
      if (crop.style === 'icefield') {
        const cr = mulberry32((seed ^ 0x1ce5a1) + i * 131 + k * 17);
        const roll = cr(), ox = (cr() - 0.5) * rad * 0.7, oz = (cr() - 0.5) * rad * 0.7, yaw = cr() * Math.PI * 2;
        const walls = theme.houses[0].walls, tent = tc(walls[Math.floor(cr() * walls.length)]);
        // O pesqueiro tem trenó e varal dos lados: na beira da peça ele anda para dentro, senão metade fica no ar.
        let x = cx + ox, z = cz + oz;
        for (let e = 0; e < 6; e++) {
          const [mx, mz] = edgeMid(e), ex = mx / INR, ez = mz / INR, over = x * ex + z * ez - (INR - 0.16);
          if (over > 0) (x -= ex * over), (z -= ez * over);
        }
        const camp = roll < (k === 1 ? 0.55 : 0.16) && rad > 0.17 && insidePoly(x, z, old) && free(x, z, 0.13) && clear(x, z) > 0.12;
        if (camp) {
          // Duas em cada cinco são a cabana de tábua sobre patins; as outras, a tenda de varas (gerador à parte: o rng da peça não muda).
          const kr = mulberry32((seed ^ 0x9e5ca) + i * 131 + k * 17);
          D(kr() < 0.4 ? 'icehut' : 'icecamp', x, h, z, yaw, randRange(kr, 0.94, 1.1), tent);
          reserved.push([x, z, 0.14]);
        }
        // Gelo no chão (Theme.iceFields): no lugar de um buraco em cada planta, poucos buracos de verdade, por um gerador à parte (o
        // rng da peça não muda). Perto da tenda, um ou dois; no talhão sem tenda, às vezes um, solto. Ao lado de parte deles, o
        // pescador com a vara sobre o buraco (o mesmo `folk:rod` da margem, que mexe a vara). É do lago, não dos detalhes vivos
        // (`Theme.details`): a decoração de antes dos detalhes não muda com eles.
        if (iceCell) {
          const hr = mulberry32((seed ^ 0x1ce401) + i * 131 + k * 17);
          const want: V2[] = [];
          if (camp) {
            const n = hr() < 0.55 ? 2 : 1;
            for (let t = 0; t < n; t++) {
              const a = yaw + 1.7 + t * 2.1 + (hr() - 0.5) * 0.7, d = ICE_HOLE_NEAR + hr() * 0.04;
              want.push([x + Math.cos(a) * d, z + Math.sin(a) * d]);
            }
          } else if (hr() < (theme.iceFields!.holes ?? 0.5)) want.push([cx + (hr() - 0.5) * rad * 0.9, cz + (hr() - 0.5) * rad * 0.9]);
          const core = pts.map(([px, pz]) => [cx + (px - cx) * 0.8, cz + (pz - cz) * 0.8] as V2);
          let fishers = 0;
          for (const [hx, hz] of want) {
            const spin = hr() * Math.PI * 2, size = randRange(hr, 0.85, 1.15), fRoll = hr(), fa = hr() * Math.PI * 2;
            if (!insidePoly(hx, hz, core) || !free(hx, hz, 0.03) || clear(hx, hz) < 0.06) continue;
            D('icehole', hx, h, hz, spin, size, WHITE);
            reserved.push([hx, hz, 0.03]);
            // O pescador fica a um comprimento de vara do buraco, virado para ele (a ponta da vara cai sobre a água).
            const ux = Math.cos(fa), uz = Math.sin(fa), px = hx - ux * ICE_ROD, pz = hz - uz * ICE_ROD;
            if (fishers < 1 && fRoll < (camp ? 0.65 : 0.8) && insidePoly(px, pz, core) && free(px, pz, 0.015)) {
              D('folk:rod', px, h, pz, yawTo(ux, uz), 1, shirt(12 + k), 'cast');
              reserved.push([px, pz, 0.015]);
              fishers++;
            }
          }
        }
      }
    }
  }

  if (opts.afterCrops) {
    opts.afterCrops(rng);
    return undefined as never;
  }
  rng = ownCrops ?? rng;

  // --- Relevo decorativo (Theme.relief): uma serra ou um morro na peça, por um gerador à parte (semente da
  // peça). Entra antes das árvores e das casas, que desviam dele (reserved). Só ocupa setores de prado, mata,
  // rio ou trilho (vila e lavoura ficam livres, com as casas e as parcelas de sempre), e a pegada inteira
  // tem de caber neles; fica de fora a peça com marco, sítio ou construção especial. Rio e trilho: clear().
  interface Relief extends ReliefSpot { reach: number }
  let relief: Relief | null = null;
  const rel = theme.relief;
  const lr = mulberry32((seed ^ RELIEF_SEED) >>> 0);
  const roomy = (i: number) => edges[i] === T.Grass || edges[i] === T.Forest || edges[i] === T.Water || edges[i] === T.Rail;
  const sectors = [0, 1, 2, 3, 4, 5].filter(roomy);
  // Falésia (estilo 'falesia'): arenito longe do rio, então a peça com água fica sem ela.
  // A peça que ganha um monumento de segredo (kit com `size`) fica sem serra nem morro: o achado é o destaque dela, e
  // um lago ou um adro debaixo do morro não se via.
  const eggMonument = !!opts.eggs?.some((e) => e.kit && e.size);
  if (rel && rel.amp > 0 && !terr && sectors.length && !(rel.style === 'falesia' && hasWater) && !opts.center && !opts.special && !opts.wonder && !opts.site && opts.eraMark === undefined && !eggMonument) {
    const roll = lr(), kindRoll = lr();
    // Relevo pela altitude (`relief.crest`, só com platôs): a serra e o morro crescem com o nível da casa. O fator vai de
    // 1 - 0,35·crest no fundo do vale a 1 + 0,35·crest no nível 2; quem tem serra continua com ela (a pilha não mente).
    const crest = opts.levels && rel.crest ? 1 + 0.35 * rel.crest * (opts.levels.own - 1) : 1;
    // `relief.peaksOutOfTown`: na peça com vila a serra ficava menor que a igreja ao lado e virava brinquedo; ali ela não nasce, e a rua fica livre.
    const toy = !!rel.peaksOutOfTown && rel.style === 'serra' && kindRoll < (rel.peaks ?? PEAK_SHARE) && edges.includes(T.Village);
    if (!toy && roll < Math.min(0.9, rel.amp * 0.6)) {
      // Falésia e chaminés de fada: só o `peak` (sem outeiros), para não somar um pool de decoração a mais.
      // `relief.peaks`: quanto das peças com relevo é serra de rocha (o resto é morro); o sorteio é o mesmo, só o corte muda.
      const kind = rel.style === 'falesia' || rel.style === 'chamine' || (rel.style === 'serra' && kindRoll < (rel.peaks ?? PEAK_SHARE)) ? 'peak' : 'hill';
      const s0 = randRange(lr, 0.85, 1.3) * crest;
      const kx = randRange(lr, 0.88, 1.18), kz = randRange(lr, 0.88, 1.18);
      const ky = randRange(lr, 0.85, 1.3), kh = randRange(lr, 0.8, 1.5), ry = lr() * Math.PI * 2;
      // Se a peça não comporta o tamanho sorteado, tenta de novo menor (a pegada tem de caber nos setores livres).
      for (const f of [1, 0.78, 0.6]) {
        if (relief) break;
        const s = s0 * f;
        // 'dique': o morro vira um aterro baixo e comprido (diques de pôlder), sem serras.
        const dike = rel.style === 'dique';
        // `Theme.relief.tall` (serras de tinta): mais altas e mais estreitas, sem aumentar a pegada.
        // O maciço de relevo é mais baixo e largo que a serra de antes: com a altura cheia (e o `tall` dos Alpes) ele lia como agulha.
        const squat = kind === 'peak' && rel.style === 'serra' && !reliefBase();
        const tall = kind !== 'peak' ? 1 : squat ? 1.1 * (1 + ((rel.tall ?? 1) - 1) * 0.35) : rel.tall ?? 1;
        // O pé enterrado no sopé esconde a barra da serra: o maciço alarga para ocupar a mesma pegada (`reach` não muda).
        const wide = squat ? 1.24 : 1;
        const sx = (s * kx * wide * (dike ? 1.3 : 1)) / Math.sqrt(tall), sz = (s * kz * wide * (dike ? 0.3 : 1)) / Math.sqrt(tall);
        // Altura total até ~0,85 (a câmera baixa não esconde mais que uma casa atrás).
        const sy = (kind === 'peak' ? Math.max(0.75, Math.min(1.05, (s / crest) * ky * 0.95)) * tall : kh * (0.6 + 0.4 * f) * (dike ? DIKE_TALL : rel.knoll?.tall ?? 1)) * crest;
        const reach = kind === 'peak' ? (PEAK_REACH * PEAK.r * Math.max(sx, sz)) / wide : HILL.r * 1.07 * Math.max(sx, sz);
        const maxD = Math.max(0.02, 0.8 - reach);
        for (let t = 0; t < 6 && !relief; t++) {
          // Perto do centro da peça (a distância pesa para o meio), na direção de um setor livre.
          const sec = sectors[Math.floor(lr() * sectors.length)];
          const a = Math.PI / 6 + (Math.PI / 3) * sec + (lr() - 0.5) * 1.0, d = maxD * lr() ** 1.5;
          const x = Math.cos(a) * d, z = Math.sin(a) * d;
          if (!free(x, z, 0.1) || clear(x, z) <= reach * (kind === 'peak' ? 0.6 : 0.45)) continue;
          let fits = true;
          for (let k = 0; k < 6 && fits; k++) fits = roomy(sectorAt(x + Math.cos(k * 1.047) * reach * 0.75, z + Math.sin(k * 1.047) * reach * 0.75));
          if (!fits) continue;
          // O maciço alargado não passa da borda da peça: na costa a barra dele ficaria no ar sobre o mar. O lado que sobra encolhe a
          // serra inteira (e um pouco a altura, para não virar agulha).
          const shape = { snow: !!rel.snow, crown: rel.crown, form: rel.form }, c = Math.cos(ry), n = Math.sin(ry);
          const turned = (px: number, pz: number): V2 => [x + px * sx * c + pz * sz * n, z + pz * sz * c - px * sx * n];
          let k = 1;
          if (squat) {
            for (let e = 0; e < 6; e++) {
              const [mx, mz] = edgeMid(e), ex = mx / INR, ez = mz / INR, room = INR - 0.02 - x * ex - z * ez;
              for (const [px, pz] of peakOutline(shape)) {
                const [tx, tz] = turned(px, pz), out = (tx - x) * ex + (tz - z) * ez;
                if (out > 0) k = Math.min(k, room / out);
              }
            }
          }
          // Nem avança sobre o rio ou a via.
          if (squat) for (let t = 0; t < 5 && peakOutline(shape).some(([px, pz]) => clear(...turned(px * k, pz * k)) < 0); t++) k *= 0.93;
          relief = { kind, x, z, ry, sx: sx * k, sy: sy * (0.4 + 0.6 * k), sz: sz * k, reach };
        }
      }
      if (relief) {
        const { x, z, ry, sx, sy, sz, reach } = relief;
        if (kind === 'peak') {
          // Em platô a serra encolhe (o platô já soma 0,3 a 0,6 de altura): o conjunto fica abaixo de ~1,3 sobre o nível 0.
          // Chaminés de fada: parte das peças ganha o mosteiro escavado (`relief.monastery`), por um sorteio à parte (o resto não muda).
          const mon = rel.style === 'chamine' && !!rel.monastery && mulberry32((seed ^ RELIEF_SEED ^ 0x40a57) >>> 0)() < rel.monastery;
          if (rel.style === 'chamine') relief.apron = mon ? 0 : 0.45;
          const low = lv ? (lv.own === 1 ? 0.78 : 0.62) : 1;
          // O sopé encolhe junto: com a altura cheia ele afogava a serra do platô, e sobrava um domo liso com a ponta de fora.
          if (rel.form && !reliefBase()) relief.apron = low;
          D(mon ? 'mosteiro' : 'peak', x, 0, z, ry, [sx, sy * low, sz], vary(lr, tc(rel.rock ?? theme.rock), 0.08));
          reserved.push([x, z, reach * 0.85]);
          // O maciço alargado passa desse círculo nos cumes de fora: cada um guarda o lugar dele, senão nascia casa dentro da rocha.
          if (rel.style === 'serra' && !reliefBase()) for (const [a, d, r] of PEAK_CONES) {
            const px = Math.cos(a) * d * PEAK.r * sx, pz = Math.sin(a) * d * PEAK.r * sz, c = Math.cos(ry), n = Math.sin(ry);
            reserved.push([x + px * c + pz * n, z + pz * c - px * n, r * PEAK.r * 0.9 * Math.min(sx, sz)]);
          }
        } else {
          const gi = [sectorAt(x, z), 0, 1, 2, 3, 4, 5].find((i) => edges[i] === T.Grass || edges[i] === T.Forest) ?? 0;
          // Falésia: o morro é de arenito, da cor da rocha (um outeiro de pedra e areia, não de capim).
          // O morro é relevo do próprio chão (`mound.ts`, no fim da montagem); a cor sorteada só tinge a rocha dele.
          const tone = vary(lr, rel.style === 'falesia' ? tc(rel.rock ?? theme.rock).clone().lerp(groundCols[gi], 0.35) : groundCols[gi], 0.05);
          if (reliefBase()) D('hill', x, 0, z, ry, [sx, sy, sz], tone);
          reserved.push([x, z, reach * 0.55]);
        }
        taken.push([x, z]);
      }
    }
  }

  // --- Árvores, casas, capim, animais.
  // Espécie de beira d'água (`near: 'agua'`): na peça com rio ou lago pesa `NEAR_WET` vezes mais e, na peça seca, quase some
  // (salgueiro de vala, buriti de vereda). Só o peso muda: o sorteio gasta o mesmo do gerador, e sem o campo nada muda.
  const wetTile = edges.includes(T.Water);
  // Onda 4 do estudo: o mesmo com a peça que tem via, vila ou plantação (`near: 'via' | 'vila' | 'campo'`).
  const nearTile = { agua: wetTile, via: edges.includes(T.Rail), vila: edges.includes(T.Village), campo: edges.includes(T.Field) };
  // Faixas de altitude (`forest[].alt`, onda 4): o peso da espécie pelo nível da casa; sem nível (pilha, galeria), o de sempre.
  const altBand = opts.levels ? Math.max(0, Math.min(2, Math.round(opts.levels.own))) : -1;
  const forestKinds = theme.forest.map((k) => [k, k.weight * (k.near ? (nearTile[k.near] ? NEAR_WET : NEAR_DRY) : 1) * (k.alt && altBand >= 0 ? k.alt[altBand] : 1)] as const);
  // Espécie de beira de mata (`forest[].rim`): na franja pesa `RIM_FRINGE` vezes mais; no miolo quase some. Também só muda o peso.
  const rimKinds = (k: number) => forestKinds.map(([s, w]) => [s, s.rim ? w * k : w] as const);
  const hasRim = theme.forest.some((k) => k.rim), fringeKinds = hasRim ? rimKinds(RIM_FRINGE) : forestKinds, coreKinds = hasRim ? rimKinds(RIM_CORE) : forestKinds;
  // Densidade da mata por bioma (`Theme.forestOpen`): rala no seco, fechada na beira d'água.
  const forestOpen = theme.forestOpen ? (wetTile ? (theme.forestOpen.wet ?? 1) : theme.forestOpen.dry) : 1;
  // Clareira da serraria: as árvores perto dela viram tocos (sem sorteio a mais, para o resto
  // da peça sair igual).
  const clearings = (opts.synergies ?? []).filter((h) => h.kind === 'lumber').map((h) => edgeMid(h.sector));
  const addTree = (x: number, z: number, r: Rng = rng, small = 1, only?: (typeof forestKinds)[number][0]) => {
    const kind = only ?? weighted(r, forestKinds);
    const s = randRange(r, 0.85, 1.25) * TREE_SCALE * small;
    const ry = r() * Math.PI * 2;
    const sy = s * randRange(r, 0.9, 1.15);
    const color = vary(r, tc(pick(r, kind.colors)), 0.1);
    taken.push([x, z]);
    if (clearings.some(([mx, mz]) => Math.hypot(x - mx * synK('lumber'), z - mz * synK('lumber')) < 0.34)) {
      D('stump', x, 0, z, ry, 1.2, tc(theme.trunk));
      return;
    }
    D(`tree:${kind.geo}`, x, 0, z, ry, [s, sy, s], color);
    trees.push([x, z, s]);
  };
  const trees: [number, number, number][] = [];
  const houseKinds = theme.houses.map((h, i) => [i, h.weight] as const);
  // Rua de meia encosta (`Theme.hillsideStreet`): só na aldeia inteira, onde a chegada ao marco não disputa lugar com lavoura nem jardim.
  const hillside = core && entrySide >= 0 && edges.every((e) => e === T.Village) && !garden ? theme.hillsideStreet : undefined;
  const hillsideSway = (t: number) => (hillside?.bend ?? 0) * Math.sin(Math.PI * Math.max(0, Math.min(1, t))) ** 2;
  const houses: { x: number; z: number; s: number; sector: number; door?: V2; row?: RowSpot; front?: V2; yardAngle?: number; moved?: boolean }[] = [];
  // Casas em fileira (`Theme.rows`, a casa de canal): a casa dominante e as extras da mesma rua ficam parede com parede, na mesma
  // linha de fachada e de frente para a rua. `?quadra=base` volta às casas soltas.
  const rows = rowBase ? undefined : theme.rows;
  /** Lugar de uma casa na fileira: a posição ao longo da rua (`al`), a meia largura (`hw`), o lado da rua (`sd`), a escala da dominante (`s0`) e o raio que as casas das outras ruas respeitam (`span`). */
  type RowSpot = { al: number; hw: number; sd: number; s0: number; dom: number; span: number };
  /** Pedido de lugar na fileira: `dir` 0 = a dominante, centrada em `along`; ±1 = encosta o lado de dentro em `along` e cresce nesse sentido. */
  type RowAsk = { along: number; dir: -1 | 0 | 1; sd: number; dom: number };
  // Cor por casa, com viés: ~60% das casas usam a cor de telhado da peça (uma por tipo de casa) e o resto
  // sorteia da paleta do tipo, para a vila ler como confete de telhados e de paredes claras e escuras.
  // O sorteio extra vem de um gerador à parte (consome sempre o mesmo tanto), então o resto da peça
  // não muda; as chamadas ao `rng` abaixo seguem a ordem antiga.
  const crng = mulberry32((seed ^ 0x5c0105) >>> 0);
  // Proporção por casa (largura e profundidade 0,8 a 1,3): também de um gerador à parte, para a
  // peça não mudar em mais nada. Parede e telhado recebem a mesma tripla de escala.
  const prng = mulberry32((seed ^ 0x27d0a5) >>> 0);
  const tileRoof = new Map<number, string>();
  // D29: sorteios novos (giro das casas, lotes extras, anexos) saem de geradores à parte, para o
  // resto da peça sair igual ao que já era.
  const rv = mulberry32((seed ^ 0xd29d29) >>> 0);
  const r4 = mulberry32((seed ^ 0x0d29a77) >>> 0);
  // Raio aproximado da casa no chão, para os lotes não se tocarem.
  const houseR = (s: number) => 0.085 * s;
  // O disco do adro sozinho não protege o trecho até a borda. Mede a distância
  // transversal também nos lotes das ruas vizinhas e nos anexos dos quintais.
  const blocksEntry = (x: number, z: number) => court && x * court[0] + z * court[1] > 0 &&
    Math.abs(x * court[1] - z * court[0]) < 0.185 * (markR + 0.1);
  const pens = decos.filter(d => d.key === 'fence');
  // O pé da construção de borda: casa nenhuma nasce em cima.
  const works = decos.filter((d) => /^(logs|apiary|mill|mill:water)$/.test(d.key));
  // Distância do marco ou do cercado ao ponto mais próximo do beiral no referencial da casa.
  // A reserva inclui os 15% de crescimento possíveis da Paisagem viva.
  const clipsMark = (x: number, z: number, ry: number, i: number, sx: number, sz: number) => {
    if (!landmarkRadius && !pens.length && !works.length) return false;
    const e = opts.houses[i]?.eaves;
    if (!e) return false;
    const c = Math.cos(ry), sn = Math.sin(ry);
    const clips = (dx: number, dz: number, radius: number) => {
      const a = Math.max(0, Math.abs(dx * c - dz * sn) - e[0] * sx * 1.15);
      const b = Math.max(0, Math.abs(dx * sn + dz * c) - e[1] * sz * 1.15);
      return a * a + b * b < (radius + 0.012) ** 2;
    };
    return (!!landmarkRadius && clips(x, z, landmarkRadius)) || pens.some(d => clips(x - d.x, z - d.z, 0.18 * d.sx)) ||
      works.some((d) => Math.abs((x - d.x) * c - (z - d.z) * sn) < e[0] * sx && Math.abs((x - d.x) * sn + (z - d.z) * c) < e[1] * sz);
  };
  // Sobrados (a torre estreita e o sobrado largo) ficam só nos lotes grandes, não nos pequenos nem nos galpões.
  const isTower = (b: string) => b === 'tall' || b === 'sobrado';
  const doorstepAt = (x: number, z: number, ry: number, depth: number): V2 =>
    [x + Math.sin(ry) * depth, z + Math.cos(ry) * depth];
  const addHouse = (x0: number, z0: number, baseAng: number, sector = -1, door?: V2, small?: [number, number], ask?: RowAsk) => {
    let x = x0, z = z0;
    const R = small ? r4 : rng;
    // Na fileira entram todos os tipos (a casa alta de canal ao lado da dominante); nos lotes soltos, só os baixos.
    const i = small && !ask ? weighted(R, houseKinds.filter(([k]) => !isTower(theme.houses[k].body)).length ? houseKinds.filter(([k]) => !isTower(theme.houses[k].body)) : houseKinds) : weighted(R, houseKinds);
    const kind = theme.houses[i];
    const meta = opts.houses[i];
    // Uma casa dominante grande de cumeeira paralela à rua (de longe ela se lê sozinha) e, ao redor,
    // casas médias e pequenas nos lotes extras. Escala anisotrópica (kx, kz) do D27 por cima da escala do lote.
    const drawn = villageStep ? (small ? randRange(R, small[0], small[1]) : randRange(R, 1.61, 1.77)) * (kind.body === 'long' ? 0.94 : 1)
      : small ? randRange(R, small[0], small[1]) * (kind.body === 'long' ? 0.85 : 1) : randRange(R, 1.65, HOUSE_LOT_MAX) * (kind.body === 'long' ? 0.9 : 1);
    // Nenhuma casa fica com a porta menor que uma pessoa (0,07 no mundo; a do kit tem 0,05): o lote comprido pode ser estreito, a
    // altura mínima independe da frente. Quem é menor que isso é anexo (`shed`), não casa encolhida.
    const s = Math.max(kind.body === 'long' ? 1.27 : 1.4, drawn);
    const height = villageStep ? randRange(R, 0.99, 1.04) : randRange(R, 0.92, HOUSE_HEIGHT_MAX);
    let sy = Math.max(height, DOOR_SCALE / s);
    let ry = sector >= 0 ? baseAng + (R() - 0.5) * 0.08 : baseAng + (R() < 0.5 ? 0 : Math.PI / 2) + (R() - 0.5) * 0.12;
    // 25% das casas de vila giram (um quarto delas 90°, o resto ±20°) para quebrar a grade de cumeeiras.
    if (sector >= 0) {
      const q = rv(), sg = rv() < 0.5 ? -1 : 1;
      // Em quadra, só a casa dominante pode girar (e só um pouco): as da fila olham para a rua.
      if (rowBase) {
        if (q < 0.1) ry += Math.PI / 2;
        else if (q < 0.25) ry += sg * 0.35;
      } else if (!villageStep && !small && q < 0.25) ry += sg * 0.12;
    }
    const kx0 = randRange(prng, 0.8, kind.body === 'long' ? 1.1 : 1.3), kz0 = randRange(prng, 0.8, 1.3);
    // Na fileira o lote é estreito e fundo (a casa de canal): a frente fica em 0,8 a 1,05 e o fundo em 1 a 1,3.
    let kx = ask ? 0.8 + (kx0 - 0.8) * 0.5 : kx0;
    const kz = ask ? 1 + (kz0 - 0.8) * 0.6 : kz0;
    const sc: [number, number, number] = villageStep ? [s * (0.78 + 0.2 * kx), s * sy, s * (0.78 + 0.2 * kz)] : [s * kx, s * sy, s * kz];
    let row: RowSpot | undefined;
    if (ask && sector >= 0) {
      // Fileira: a fachada na linha da rua (`ROW_FRONT`), a porta (+z do kit) virada para ela e o lado encostado na vizinha.
      const [mx, mz] = edgeMid(sector);
      const ux = mx / INR, uz = mz / INR;
      const [rw, rd] = rowBodies(theme)[i];
      const hw = rw * sc[0], hd = rd * sc[2];
      const off = ask.sd * (ROW_LINE + hd);
      // Com vila na borda vizinha deste lado, a casa fica dentro da própria fatia da peça (senão entra na fileira da outra rua);
      // a dominante recua ao longo da rua até caber, as outras só entram onde cabem.
      const [jx, jz] = edgeMid((sector + 1) % 6);
      const nb = (-uz * jx + ux * jz) * ask.sd > 0 ? (sector + 1) % 6 : (sector + 5) % 6;
      const least = edges[nb] === T.Village ? (Math.abs(off) + hd * 0.7) / ROW_WEDGE : 0;
      // O marco em escala ocupa o meio da peça (`markR`): a casa inteira fica fora do chão dele.
      const span = Math.max(hw, hd), past = markR ? Math.sqrt(Math.max(0, (markR + span) ** 2 - off * off)) : 0;
      let al = ask.dir ? ask.along + ask.dir * hw : Math.min(Math.max(ask.along, least, past), INR - 0.14 - hw * 0.5);
      if (landmarkRadius && !ask.dir && meta?.eaves) al = Math.max(al, landmarkRadius + 0.013 + meta.eaves[0] * sc[0] * 1.15);
      x = ux * al - uz * off;
      z = uz * al + ux * off;
      ry = baseAng + (ask.sd > 0 ? Math.PI : 0);
      if ((landmarkRadius && al + hw > INR) || clipsMark(x, z, ry, i, sc[0], sc[2])) return -1;
      if (ask.dir) {
        if (al < least || al < past) return -1;
        // A vizinha só entra onde cabe: dentro da peça, fora da água, da via, das reservas e das casas das outras ruas.
        const ex = ux * (al + ask.dir * hw), ez = uz * (al + ask.dir * hw);
        if (al - hw < INR * 0.16 || Math.hypot(x, z) > INR - 0.1 || Math.hypot(ex - uz * off, ez + ux * off) > INR - 0.04) return -1;
        if (!free(x, z, 0.06) || clear(x, z) < 0.12 || clear(ex - uz * ask.sd * ROW_FRONT, ez + ux * ask.sd * ROW_FRONT) < 0.03) return -1;
        if (houses.some((h, hi) => hi !== ask.dom && h.row?.dom !== ask.dom && Math.hypot(h.x - x, h.z - z) < (h.row?.span ?? houseR(h.s)) + span + 0.01)) return -1;
        if (trees.some(([tx, tz, ts]) => Math.hypot(tx - x, tz - z) < 0.05 * ts + houseR(s))) return -1;
      }
      door = [ux * al - uz * 0.03 * ask.sd, uz * al + ux * 0.03 * ask.sd];
      row = { al, hw, sd: ask.sd, s0: s, dom: ask.dom, span };
    }
    // O lote solto pode recuar pela rua. Se nem na borda couber, tente outro lote
    // com o mesmo critério de escala, em vez de encolher a casa.
    if (!row && clipsMark(x, z, ry, i, sc[0], sc[2])) {
      const [mx, mz] = edgeMid(sector);
      do {
        x += mx * 0.04;
        z += mz * 0.04;
        if (Math.hypot(x, z) > INR - 0.14) return -1;
      } while (clipsMark(x, z, ry, i, sc[0], sc[2]));
      if (!free(x, z, 0.28) || clear(x, z) < 0.15 || blocksEntry(x, z)) return -1;
      if (door) door = [door[0] + x - x0, door[1] + z - z0];
    }
    /** Desnível terraçado sob a pegada de uma casa `long` em (px0, pz0), girada `r` e com o comprido vezes `f` (lê a encosta, `hill.at`). */
    const longRange = (px0: number, pz0: number, r: number, f: number) => {
      const body = BODY[kind.body], cr = Math.cos(r), sr = Math.sin(r), hw = body.w * sc[0] * FOOT_HALF * f, hd = body.d * sc[2] * FOOT_HALF;
      let hi = -Infinity, lo = Infinity;
      for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) {
        const px = px0 + a * hw * cr + b * hd * sr, pz = pz0 - a * hw * sr + b * hd * cr, y = draft!.at(px, pz, true);
        const h = y + (terraceLevel(y) - y) * draftStrength(sectorAt(px, pz), px, pz, y);
        hi = Math.max(hi, h);
        lo = Math.min(lo, h);
      }
      return hi - lo;
    };
    // Na fileira (`Theme.rows`) a casa não gira nem recua, então a casa comprida atravessada numa encosta forte não tem o arranjo
    // abaixo: fica fora da fileira e o lote tenta outra casa (o mas da Provença é casa de campo, solta, não de rua de aldeia).
    if (row && hill && kind.body === 'long' && longRange(x, z, ry, 1) > LONG_BLOCK) return -1;
    // Encostas: a casa assenta no trecho mais plano ao redor do lote (a forma da peça "na mão", então ela não muda de lugar quando a encosta sobe).
    if (hill && hand && sector >= 0 && !row) {
      const ox = x, oz = z, body = BODY[kind.body], c = Math.cos(ry), sn = Math.sin(ry);
      const fit = (px: number, pz: number) => {
        let hi = 0, lo = Infinity;
        for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [1, -1], [0, 0]]) {
          const u = a * body.w * sc[0] * 0.53, v = b * body.d * sc[2] * 0.53;
          const h = hillHeight(hand, px + u * c + v * sn, pz - u * sn + v * c);
          hi = Math.max(hi, h);
          lo = Math.min(lo, h);
        }
        return hi - lo + 0.13 * Math.hypot(px - ox, pz - oz);
      };
      let score = fit(x, z);
      if (score > 0.045) {
        for (const radius of [0.1, 0.2, 0.3]) {
          for (let j = 0; j < 8; j++) {
            const angle = (j * Math.PI) / 4, px = ox + radius * Math.cos(angle), pz = oz + radius * Math.sin(angle);
            if (Math.hypot(px, pz) > 0.75 || (Math.floor((Math.atan2(pz, px) * 3) / Math.PI) + 6) % 6 !== sector) continue;
            if (!free(px, pz, 0.27) || clear(px, pz) < 0.16 || blocksEntry(px, pz) || clipsMark(px, pz, ry, i, sc[0], sc[2])) continue;
            if (sector === entrySide && court) {
              const lateral = Math.abs(px * court[1] - pz * court[0]) / (markR + 0.1);
              const along = (px * court[0] + pz * court[1]) / (markR + 0.1);
              if (lateral < 0.21 || along < markR + 0.14) continue;
            }
            const next = fit(px, pz);
            if (next < score) {
              x = px;
              z = pz;
              score = next;
            }
          }
        }
      }
      if (door) door = [door[0] + x - ox, door[1] + z - oz];
      // Casa comprida em encosta forte: atravessada na curva de nível ela cruza os arrimos dos patamares de vila e pede um bloco de
      // pedra alto. Se o desnível terraçado sob a pegada (`range`) passa de LONG_BLOCK, procura o arranjo mais próximo do sorteado que
      // baixe o bloco: o giro de 90° (o comprido segue a curva), o comprido mais curto e, por fim, um recuo do lote até LONG_MOVE;
      // só vale arranjo em vila, longe da água, da via, do marco e das outras casas. Lê a encosta (`hill.at`), não a `hand` (quase
      // plana: não vê platôs nem vizinhas): o lugar do sorteio segue o da `hand`, só este ajuste lê a encosta. Nada gasta sorteio, e a
      // casa que já cabe fica como estava.
      if (kind.body === 'long') {
        const range = longRange;
        const now = range(x, z, ry, 1);
        if (now > LONG_BLOCK) {
          // A pegada (com a margem do beiral) cabe: em vila, dentro da peça, livre de água, via, marco e das outras casas.
          const fits = (px0: number, pz0: number, r: number, f: number) => {
            if (px0 === x && pz0 === z && r === ry) return true; // encurtar no lugar só diminui a pegada
            const ct = Math.cos(r), st = Math.sin(r), hw = body.w * sc[0] * FOOT_HALF * f, hd = body.d * sc[2] * FOOT_HALF;
            if (px0 !== x || pz0 !== z) {
              if (Math.hypot(px0, pz0) > 0.75 || sectorAt(px0, pz0) !== sector || !free(px0, pz0, 0.27) || clear(px0, pz0) < 0.16 || blocksEntry(px0, pz0)) return false;
              if (sector === entrySide && court) {
                const lateral = Math.abs(px0 * court[1] - pz0 * court[0]) / (markR + 0.1);
                const along = (px0 * court[0] + pz0 * court[1]) / (markR + 0.1);
                if (lateral < 0.21 || along < markR + 0.14) return false;
              }
            }
            return [[-1, -1], [-1, 1], [1, 1], [1, -1], [0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]].every(([a, b]) => {
              const px = px0 + a * hw * ct + b * hd * st, pz = pz0 - a * hw * st + b * hd * ct;
              return Math.hypot(px, pz) <= INR - 0.06 && edges[sectorAt(px, pz)] === T.Village && free(px, pz, 0.04) && clear(px, pz) >= 0.1;
            }) && !clipsMark(px0, pz0, r, i, sc[0] * f, sc[2]) && houses.every((h) => {
              const dx = h.x - px0, dz = h.z - pz0;
              return Math.max(0, Math.abs(dx * ct - dz * st) - hw * 1.15) ** 2 + Math.max(0, Math.abs(dx * st + dz * ct) - hd * 1.15) ** 2 >= (houseR(h.s) * 0.9) ** 2;
            });
          };
          const spots: [number, number][] = [[x, z]];
          for (const radius of LONG_MOVE) for (let j = 0; j < 8; j++) spots.push([x + radius * Math.cos((j * Math.PI) / 4), z + radius * Math.sin((j * Math.PI) / 4)]);
          let best: [number, number, number, number] | undefined, bestRange = now - LONG_GAIN;
          search: for (const [px, pz] of spots) {
            for (const f of [1, 0.9, 0.8, 0.7]) for (const r of [ry, ry + Math.PI / 2]) {
              if (px === x && pz === z && f === 1 && r === ry) continue;
              const h = range(px, pz, r, f);
              if (h >= bestRange || !fits(px, pz, r, f)) continue;
              best = [px, pz, r, f];
              bestRange = h;
              if (h <= LONG_BLOCK) break search;
            }
          }
          if (best) {
            if (door) door = [door[0] + best[0] - x, door[1] + best[1] - z];
            [x, z, ry] = best;
            sc[0] *= best[3];
            kx *= best[3];
          }
        }
      }
    }
    // Ritmo de alturas (A6): a casa da borda da vila fica mais baixa, a do miolo como sempre; o piso de altura da porta vale depois dele.
    if (sector >= 0) {
      // Em volta do jardim as casas são mais baixas: a casa dele é a que manda, e o lago aparece de qualquer lado.
      const rk = rhythm(villageCount, Math.hypot(x, z) / INR) * (garden ? 0.74 : 1);
      if (rk < 1) {
        sy = Math.max(height * rk, DOOR_SCALE / s);
        sc[1] = s * sy;
      }
    }
    // O ajuste da encosta escolhe o eixo da casa. Só inverta a frente depois dele:
    // meia volta conserva a pegada já validada e não consome sorteio.
    const yardAngle = ry;
    let front: V2 | undefined;
    if (door && !row) {
      if ((door[0] - x) * Math.sin(ry) + (door[1] - z) * Math.cos(ry) < 0) ry += Math.PI;
      front = doorstepAt(x, z, ry, BODY[kind.body].d * sc[2] * FOOT_HALF);
    }
    D(`wall:${i}`, x, 0, z, ry, sc, vary(R, tc(pick(R, kind.walls)), 0.08));
    let roof = tileRoof.get(i);
    if (roof === undefined) tileRoof.set(i, (roof = pick(R, kind.roofs)));
    else if (R() < 0.2) roof = pick(R, kind.roofs);
    const own = pick(crng, kind.roofs);
    if (crng() >= 0.6) roof = own;
    D(`roof:${i}`, x, 0, z, ry, sc, vary(R, tc(roof), 0.06));
    if (meta?.chimney && R() < 0.85) {
      const [cx, cy, cz] = meta.chimney;
      const c = Math.cos(ry), sn = Math.sin(ry);
      chimneys.push(x + (cx * kx * c + cz * kz * sn) * s, cy * s * sy, z + (-cx * kx * sn + cz * kz * c) * s, i, cy * s * sy);
      if (hill || hillside || theme.churchyard) chimneyHomes.push([x, z]);
    }
    taken.push([x, z]);
    houses.push({ x, z, s: s * Math.max(kx, kz), sector, door, row, front, yardAngle: front && yardAngle });
    return i;
  };

  // A casa do jardim é uma casa da vila, no fundo dele e de frente para a água: o mesmo kit, as cores do tipo e a escala entre a casa comum
  // e a dominante da rua, então a era, a Paisagem viva e o detalhe de rua valem nela. As cores saem de um gerador à parte.
  if (garden && gardenAt) {
    const { tipo: i, s } = garden.casa, [x, z] = gardenAt, kind = theme.houses[i], R = mulberry32((seed ^ 0x3c5a11) >>> 0);
    D(`wall:${i}`, x, 0, z, gardenTurn, [...s], vary(R, tc(pick(R, kind.walls)), 0.08));
    D(`roof:${i}`, x, 0, z, gardenTurn, [...s], vary(R, tc(pick(R, kind.roofs)), 0.06));
    for (const d of decos.slice(-2)) d.yard = true;
    const smoke = opts.houses[i]?.chimney;
    if (smoke) {
      const c = Math.cos(gardenTurn), sn = Math.sin(gardenTurn), [cx, cy, cz] = [smoke[0] * s[0], smoke[1] * s[1], smoke[2] * s[2]];
      yardSmoke.push(chimneys.length);
      chimneys.push(x + cx * c + cz * sn, cy, z - cx * sn + cz * c, i, cy);
      if (hill || hillside) chimneyHomes.push([x, z]);
    }
    taken.push([x, z]);
    houses.push({ x, z, s: Math.max(s[0], s[2]), sector: -1 });
  }

  const grassN = randInt(rng, 9, 15);
  for (let i = 0; i < 6; i++) {
    const terr = edges[i];
    const sectorAng = -(Math.PI / 6 + (Math.PI / 3) * i);
    if (terr === T.Forest) {
      // Mata em massa: muitas copas pequenas, 2 a 3× o número antigo, num gerador derivado (o resto da peça não muda com a contagem).
      // Cada árvore é a melhor de alguns candidatos (a mais longe das vizinhas): sem buracos nem grumos.
      // Franja: perto de um setor vizinho que não é mata, as árvores ficam menores e mais ralas, com arbusto no meio.
      const n = Math.max(forestOpen < 1 ? 3 : 5, Math.round(randInt(frng, theme.treesPerSector[0], theme.treesPerSector[1]) * 1.75 * forestOpen));  // o antigo era ×0,7: aqui ≈2,5× a contagem de antes
      const [cax, caz] = corner(i), [cbx, cbz] = corner((i + 1) % 6);
      const fringeOf = (x: number, z: number) => {
        // Distância até a divisa com cada setor vizinho (a reta do centro ao canto), só se o vizinho não é mata.
        let d = Infinity;
        if (edges[(i + 5) % 6] !== T.Forest) d = Math.min(d, Math.abs(x * caz - z * cax) / Math.hypot(cax, caz));
        if (edges[(i + 1) % 6] !== T.Forest) d = Math.min(d, Math.abs(x * cbz - z * cbx) / Math.hypot(cbx, cbz));
        // Terra contínua: a franja tem largura que muda ao longo da divisa (ruído da semente e da posição), não uma faixa de 0,16 reta.
        return d < (opts.continuous ? 0.05 + 0.22 * bNoise(seed ^ 0x9e11, x, z) : 0.16);
      };
      // Mata em fileiras (`Theme.forestRows`): 2 ou 3 fileiras retas e paralelas à borda, cada uma de uma espécie só
      // (alameda de álamos, cortinado de pôlder). O gerador da peça não gasta nada (tudo sai do `frng`).
      if (theme.forestRows) {
        const [mx, mz] = edgeMid(i);
        const ml = Math.hypot(mx, mz), ux = mx / ml, uz = mz / ml, tx = -uz, tz = ux;
        const rows = 2 + (frng() < 0.5 ? 1 : 0), sp = 0.125 + frng() * 0.025, d0 = 0.3 + frng() * 0.08;
        for (let rw = 0; rw < rows; rw++) {
          const only = weighted(frng, forestKinds), dist = d0 + rw * 0.17;
          for (let sOff = -0.66 + (frng() - 0.5) * sp; sOff <= 0.66; sOff += sp) {
            const x = ux * dist + tx * sOff + (frng() - 0.5) * 0.008, z = uz * dist + tz * sOff + (frng() - 0.5) * 0.008;
            if (sectorAt(x, z) !== i || Math.hypot(x, z) > 0.93 || !free(x, z, 0.05) || clear(x, z) < 0.04) continue;
            addTree(x, z, frng, 1, only);
          }
        }
      }
      for (let k = 0, tries = 0; !theme.forestRows && k < n && tries < n * 4; tries++) {
        let best: V2 | null = null, bestD = -1;
        for (let c = 0; c < 4; c++) {
          const p = samplePoint(frng, i, 0.1, 0.05);
          if (!p || !free(p[0], p[1], 0.055) || clear(p[0], p[1]) < 0.04) continue;
          let md = Infinity;
          for (const [tx, tz] of taken) md = Math.min(md, (tx - p[0]) ** 2 + (tz - p[1]) ** 2);
          if (md > bestD) { bestD = md; best = p; }
        }
        if (!best) continue;
        k++;
        if (fringeOf(best[0], best[1])) {
          if (frng() < 0.4) continue;
          if (frng() < 0.3) {
            D('bush', best[0], 0, best[1], frng() * 6, randRange(frng, 0.9, 1.5), vary(frng, tc(pick(frng, theme.bush))));
            taken.push(best);
          } else {
            // A espécie de beira cresce solta na luz: não encolhe como o resto da franja.
            const only = weighted(frng, fringeKinds);
            addTree(best[0], best[1], frng, only.rim ? 1 : 0.72, only);
          }
        } else addTree(best[0], best[1], frng, FOREST_CORE, weighted(frng, coreKinds));
      }
      scatter(4, Math.round(4 * detail), 0x71f85a + i, rng, (r, emit) => {
        const p = samplePoint(r, i, 0.1, 0.05);
        if (!p || clear(p[0], p[1]) <= 0.03 || !free(p[0], p[1], 0.03)) return;
        const turn = r() * 6, scale = randRange(r, 0.9, 1.4), color = pick(r, theme.grass);
        if (emit) D('grass', p[0], 0, p[1], turn, scale, shade(tc(color), 0.8));
      });
      // Terra contínua: a mata se espalha em franja irregular pelo prado vizinho (algumas copas pequenas e arbustos passam da divisa do
      // setor), por um gerador à parte: nada do resto da peça muda.
      if (opts.continuous && !theme.forestRows) {
        const tr = mulberry32(((seed ^ 0x3a1d9) + i * 977) >>> 0);
        for (const [j, ci] of [[(i + 1) % 6, (i + 1) % 6], [(i + 5) % 6, i]] as const) {
          if (edges[j] !== T.Grass) continue;
          const [cx, cz] = corner(ci), cl = Math.hypot(cx, cz);
          for (let k = 0, tries = 0; k < 3 && tries < 14; tries++) {
            const p = samplePoint(tr, j, 0.14, 0.08);
            if (!p || Math.abs(p[0] * cz - p[1] * cx) / cl > 0.08 + 0.24 * bNoise(seed ^ 0x77a1, p[0], p[1]) || !free(p[0], p[1], 0.07) || clear(p[0], p[1]) < 0.05) continue;
            k++;
            if (tr() < 0.35) {
              D('bush', p[0], 0, p[1], tr() * 6, randRange(tr, 0.9, 1.4), vary(tr, tc(pick(tr, theme.bush))));
              taken.push(p);
            } else addTree(p[0], p[1], tr, 0.66, weighted(tr, fringeKinds));
          }
        }
      }
    } else if (terr === T.Village) {
      // Quarteirão: a rua vai do meio da borda ao centro e os lotes ficam dos dois lados dela,
      // de frente para ela. Nos patamares, alterna a cota de partida e deixa mais espaço entre fachadas.
      const [mx, mz] = edgeMid(i);
      const ux = mx / INR, uz = mz / INR;
      const side = rng() < 0.5 ? 1 : -1;
      // Recolhe a fileira alta para que as fundações não avancem sobre a descida da borda.
      const upper = villageStep && ux * gradeX + uz * gradeZ > 0;
      const lots: [number, number][] = villageStep ? [[upper ? 0.49 : 0.67, side], [upper ? 0.49 : 0.54, -side]]
        : i === entrySide ? [[0.67, side], [0.61, -side]] : [[0.52, side], [0.4, -side]];
      const n = rng() < (villageStep ? 0.47 : 0.3) ? 2 : 1;
      for (let k = 0, tries = 0; k < n && tries < 4; tries++) {
        const [along, sd] = lots[villageStep ? (tries + i) % 2 : (k + (tries > 0 ? 1 : 0)) % 2];
        const off = (i === entrySide && !rows ? (villageStep ? 0.21 : 0.235) : villageStep ? 0.18 : 0.2) * (tries > 1 ? -sd : sd);
        const hx = ux * INR * along - uz * off, hz = uz * INR * along + ux * off;
        if (!free(hx, hz, villageStep ? 0.34 : 0.3) || clear(hx, hz) < 0.15 || Math.hypot(hx, hz) > INR - 0.12 || blocksEntry(hx, hz)) continue;
        if (addHouse(hx, hz, sectorAng, i, [ux * INR * along - uz * 0.03 * Math.sign(off), uz * INR * along + ux * 0.03 * Math.sign(off)], undefined, rows && { along: INR * along, dir: 0, sd: Math.sign(off), dom: houses.length }) < 0) continue;
        k++;
      }
      scatter(3, Math.round(3 * detail), 0x71f85a + i, rng, (r, emit) => {
        const p = samplePoint(r, i, 0.12, 0.05);
        if (!p || !free(p[0], p[1], 0.1) || clear(p[0], p[1]) <= 0.03) return;
        const turn = r() * 6, scale = randRange(r, 0.8, 1.2), color = pick(r, theme.grass);
        if (emit) D('grass', p[0], 0, p[1], turn, scale, tc(color));
      });
    } else if (terr === T.Grass) {
      scatter(grassN, Math.round(grassN * detail), 0x71f85a + i, rng, (r, emit) => {
        const p = samplePoint(r, i, 0.08, 0.03);
        if (!p || clear(p[0], p[1]) < 0.02 || !free(p[0], p[1], 0.035)) return;
        const turn = r() * 6, scale = randRange(r, 0.8, 1.35), color = vary(r, tc(pick(r, theme.grass)), 0.08);
        if (emit) D('grass', p[0], 0, p[1], turn, scale, color);
      });
      if (rng() < 0.45) {
        const p = samplePoint(rng, i, 0.15, 0.1);
        if (p && free(p[0], p[1], 0.08) && clear(p[0], p[1]) > 0.04) {
          D('bush', p[0], 0, p[1], rng() * 6, randRange(rng, 0.8, 1.4), vary(rng, tc(pick(rng, theme.bush))));
          taken.push(p);
        }
      }
      if (rng() < 0.45) {
        const p = samplePoint(rng, i, 0.15, 0.12);
        if (p && clear(p[0], p[1]) > 0.06 && free(p[0], p[1], 0.05)) {
          const c = tc(pick(rng, theme.flowers));
          // Manchas maiores (10 a 14): leem de longe como canteiro, não como pontinhos.
          for (let f = randInt(rng, 10, 14); f > 0; f--) {
            const fx = p[0] + (rng() - 0.5) * 0.3, fz = p[1] + (rng() - 0.5) * 0.3;
            if (clear(fx, fz) > 0.03) D('flower', fx, 0, fz, 0, randRange(rng, 0.8, 1.2), c);
          }
        }
      }
      if (rng() < 0.18) {
        const p = samplePoint(rng, i, 0.15, 0.1);
        if (p && free(p[0], p[1], 0.08) && clear(p[0], p[1]) > 0.04) D('rock', p[0], 0, p[1], rng() * 6, randRange(rng, 0.7, 1.5), vary(rng, tc(theme.rock)));
      }
      if (rng() < 0.12) {
        const p = samplePoint(rng, i, 0.18, 0.14);
        if (p && free(p[0], p[1], 0.1) && clear(p[0], p[1]) > 0.08) {
          for (let a = randInt(rng, 1, 2); a > 0; a--) D('animal', p[0] + (rng() - 0.5) * 0.06, 0, p[1] + (rng() - 0.5) * 0.06, rng() * 6, randRange(rng, 0.9, 1.1), vary(rng, tc(pick(rng, theme.animals.colors)), 0.05), 'wander');
        }
      }
    }
  }

  // D29: lotes extras. Depois de tudo o mais, cada setor de vila com a casa dominante ganha uma
  // casa média e uma pequena ao longo da mesma rua (de um lado e do outro), mais anexos com os
  // kits que já existem: galpão (uma casa pequena e escura), poço e horta de arbustos.
  for (const dom of houses.filter((h) => h.sector >= 0)) {
    const i = dom.sector;
    const [mx, mz] = edgeMid(i);
    const ux = mx / INR, uz = mz / INR;
    const sectorAng = -(Math.PI / 6 + (Math.PI / 3) * i);
    // Quadra: os lotes ao lado da dominante (mesmo lado da rua) e defronte dela, na mesma linha de fachada.
    const domAlong = (dom.x * ux + dom.z * uz) / INR, domSide = Math.sign(-uz * dom.x + ux * dom.z) || 1;
    const rowSlots: [number, number][] = [];
    for (const [da, sd] of [[0.32, 1], [-0.32, 1], [0, -1], [0.3, -1], [-0.3, -1], [0.16, -1], [-0.16, -1]] as const) {
      const along = domAlong + da;
      if (along >= 0.2 && along <= 0.86) rowSlots.push([along, sd * domSide]);
    }
    const lotsAt = (count: number, range: [number, number]) => {
      for (let k = 0, tries = 0; k < count && tries < 10; tries++) {
        const slot = rowBase ? null : rowSlots[tries];
        if (!rowBase && !slot) break;
        const along = slot ? slot[0] : 0.3 + r4() * 0.46;
        const sd = slot ? slot[1] : r4() < 0.5 ? -1 : 1;
        const sc = (range[0] + range[1]) / 2;
        const off = slot ? sd * (i === entrySide ? 0.225 : ROW_FRONT + houseR(sc) * 0.75) : sd * (0.17 + r4() * 0.08 + houseR(sc) * 0.6);
        const hx = ux * INR * along - uz * off, hz = uz * INR * along + ux * off;
        if (villageStep && (Math.hypot(hx, hz) > 0.63 || (hx * gradeX + hz * gradeZ > 0 && along > 0.57))) continue;
        if (!free(hx, hz, 0.06) || clear(hx, hz) < 0.1 || Math.hypot(hx, hz) > INR - 0.1 || blocksEntry(hx, hz)) continue;
        if (houses.some((h) => Math.hypot(h.x - hx, h.z - hz) < houseR(h.s) + houseR(sc) + 0.03)) continue;
        if (trees.some(([tx, tz, ts]) => Math.hypot(tx - hx, tz - hz) < 0.05 * ts + houseR(sc))) continue;
        if (addHouse(hx, hz, sectorAng, i, [ux * INR * along - uz * 0.03 * Math.sign(off), uz * INR * along + ux * 0.03 * Math.sign(off)], range) < 0) continue;
        k++;
      }
    };
    if (rows && dom.row) {
      // Fileira: as casas extras encostam na dominante, uma de cada lado (primeiro para o lado sorteado), e a fileira cresce
      // para fora a cada casa que entra. Tamanho sobre o da dominante (`rows.scale`).
      const domAt = houses.indexOf(dom);
      let lo = dom.row.al - dom.row.hw, hi = dom.row.al + dom.row.hw;
      const want = 1 + (r4() < 0.7 ? 1 : 0) + (rows.extra ?? 0);
      let dir: 1 | -1 = r4() < 0.5 ? 1 : -1;
      for (let k = 0, tries = 0; k < want && tries < want + 2; tries++, dir = dir > 0 ? -1 : 1) {
        const range: [number, number] = [dom.row.s0 * rows.scale[0], dom.row.s0 * rows.scale[1]];
        if (addHouse(0, 0, sectorAng, i, undefined, range, { along: dir > 0 ? hi : lo, dir, sd: dom.row.sd, dom: domAt }) < 0) continue;
        const h = houses[houses.length - 1].row!;
        if (dir > 0) hi = h.al + h.hw;
        else lo = h.al - h.hw;
        k++;
      }
    } else if (villageStep) {
      // Enfrenta a casa do outro lado da rua com uma fachada de escala semelhante.
      lotsAt(1, [1.49, 1.62]);
    } else {
      lotsAt(1, gardenStudy ? [1.48, 1.61] : [1.35, 1.55]);
      lotsAt(r4() < 0.7 ? 1 : 0, [1.4, 1.49]);
    }
    // Anexos atrás da casa dominante (do lado de dentro da vila, longe da rua).
    const back = (d: number, w: number): V2 => [dom.x - ux * d - uz * w, dom.z - uz * d + ux * w];
    for (let a = 0; a < 2; a++) {
      const [bx, bz] = back(0.16 * dom.s * 0.75 + 0.08, (a === 0 ? 1 : -1) * (0.08 + r4() * 0.08));
      const roll = r4(), pick1 = r4();
      if (roll > 0.6 || !free(bx, bz, 0.07) || clear(bx, bz) < 0.06 || Math.hypot(bx, bz) > INR - 0.1 || blocksEntry(bx, bz)) continue;
      if (houses.some((h) => Math.hypot(h.x - bx, h.z - bz) < houseR(h.s) + 0.06)) continue;
      if (pick1 < 0.45) {
        if (villageStep) continue;
        // Galpão: o lote, o bloco da encosta e o quintal se resolvem como os de uma casa pequena; no fim ele vira o anexo do tema (`shed`).
        const gi = houseKinds.find(([k]) => !isTower(theme.houses[k].body) && theme.houses[k].body !== 'long')?.[0] ?? 0;
        const ry = sectorAng + (r4() < 0.5 ? 0 : Math.PI / 2);
        const gs = 0.75 + r4() * 0.15;
        // Conserva os sorteios do galpão. O recuo estreito só comporta uma pilha de lenha.
        const wall = shade(vary(r4, tc(pick(r4, theme.houses[gi].walls)), 0.04), 0.78);
        const roof = shade(tc(pick(r4, theme.houses[gi].roofs)), 0.72);
        // Atrás de uma casa funda o meio do lote cai sobre a fundação dela: ali não nasce galpão.
        const buried = decos.some((o) => {
          if (o.shed || !o.key.startsWith('wall:')) return false;
          const b = BODY[theme.houses[Number(o.key.slice(5))].body];
          return !separateLots(roofLot(o.x, o.z, o.ry, b.w * o.sx * FOOT_HALF, b.d * o.sz * FOOT_HALF), roofLot(bx, bz, 0, 0, 0));
        });
        if (gardenStudy || clipsMark(bx, bz, ry, gi, gs, gs)) D('woodpile', bx, 0, bz, ry, 1.45, WHITE);
        else if (!buried) {
          D(`wall:${gi}`, bx, 0, bz, ry, [gs, gs, gs], wall);
          D(`roof:${gi}`, bx, 0, bz, ry, [gs, gs, gs], roof);
          const pad = BODY[theme.houses[gi].body];
          for (const d of decos.slice(-2)) d.shed = [pad.w * gs * FOOT_HALF, pad.d * gs * FOOT_HALF];
        }
        taken.push([bx, bz]);
      } else if (pick1 < 0.7) {
        // Poço.
        D(epochKey('well', EPOCH_YARD, bx), bx, 0, bz, r4() * 6, 0.9, WHITE);
        taken.push([bx, bz]);
      } else {
        // Horta: dois ou três arbustos e um tufo de flores.
        for (let b = 0; b < 3; b++) D('bush', bx + (r4() - 0.5) * 0.08, 0, bz + (r4() - 0.5) * 0.08, r4() * 6, 0.7 + r4() * 0.5, vary(r4, tc(pick(r4, theme.bush))));
        const c = tc(pick(r4, theme.flowers));
        for (let f = 0; f < 3; f++) D('flower', bx + (r4() - 0.5) * 0.12, 0, bz + (r4() - 0.5) * 0.12, 0, 1, c);
        taken.push([bx, bz]);
      }
    }
  }

  // Só depois dos lotes originais. Procura uma frente livre junto à esquina,
  // sem reduzir os chalés ou usar a área do adro para recuperar densidade.
  if (core && court && theme.cornerHomes && !rows && !rowBase && !hasWater && !road.paths.length) {
    const corners = mulberry32(seed ^ 0x43415341);
    const lots = decos.filter(d => d.key.startsWith('wall:')).map(d => {
      const e = opts.houses[Number(d.key.slice(5))]?.eaves;
      return roofLot(d.x, d.z, d.ry, (e?.[0] ?? 0.14) * d.sx * 1.15, (e?.[1] ?? 0.14) * d.sz * 1.15);
    });
    const low = houseKinds.filter(([i]) => !isTower(theme.houses[i].body) && opts.houses[i]?.eaves);
    const first = Math.floor(corners() * 6);
    let left = theme.cornerHomes;
    for (let k = 0; k < 6 && left > 0 && low.length; k++) {
      const sector = (first + k) % 6;
      if (edges[sector] !== T.Village) continue;
      const [mx, mz] = edgeMid(sector), ux = mx / INR, uz = mz / INR;
      const i = weighted(corners, low), kind = theme.houses[i], meta = opts.houses[i];
      const s = 1.42 + corners() * 0.09, [w, d] = meta.eaves!;
      const side = corners() < 0.5 ? -1 : 1;
      search: for (const sd of [side, -side]) {
        const ry = Math.atan2(uz * sd, -ux * sd);
        for (const along of [0.645, 0.675, 0.61]) candidate: for (const lateral of [0.245, 0.305, 0.225, 0.275]) {
          const x = ux * along - uz * sd * lateral, z = uz * along + ux * sd * lateral;
          if (!free(x, z, 0.235) || blocksEntry(x, z) || clear(x, z) < 0.16 || clipsMark(x, z, ry, i, s, s)) continue;
          const lot = roofLot(x, z, ry, w * s * 1.15, d * s * 1.15);
          if (lots.some(other => !separateLots(lot, other))) continue;
          // Nem o beiral cruza a divisa ou invade a faixa de passagem em frente ao marco.
          for (let j = 0; j < 6; j++) {
            const [ex, ez] = edgeMid(j), u = ex / INR, v = ez / INR;
            const forward = x * u + z * v;
            if (forward + lot.span(u, v) > INR - 0.008) continue candidate;
            if (forward > 0 && edges[j] === T.Village && Math.abs(x * v - z * u) < lot.span(v, -u) + (j === entrySide ? 0.075 : 0.04)) continue candidate;
          }
          if (trees.some(([tx, tz, ts]) => Math.hypot(x - tx, z - tz) < 0.19 + 0.05 * ts)) continue;
          D('wall:' + i, x, 0, z, ry, s, tc(pick(corners, kind.walls)));
          D('roof:' + i, x, 0, z, ry, s, tc(pick(corners, kind.roofs)));
          if (meta.chimney) {
            const [cx, cy, cz] = meta.chimney;
            chimneys.push(x + (cx * lot.c + cz * lot.s) * s, cy * s, z + (-cx * lot.s + cz * lot.c) * s, i, cy * s);
            if (hill || hillside || theme.churchyard) chimneyHomes.push([x, z]);
          }
          houses.push({ x, z, s, sector, door: [ux * along, uz * along], front: doorstepAt(x, z, ry, BODY[kind.body].d * s * FOOT_HALF) });
          taken.push([x, z]);
          lots.push(lot);
          left--;
          break search;
        }
      }
    }
  }

  // Relevo: a mata sobe a encosta do morro e abraça o pé da serra (a rocha tem cristas e vales, então nada sobe
  // por ela), pedras caídas no pé da serra e moitas no alto do morro. Depois das árvores da peça (taken), por um gerador próprio.
  if (relief) {
    const { kind, x: cx, z: cz, ry, sx, sy, sz } = relief;
    const cr = Math.cos(ry), sr = Math.sin(ry);
    const baseR = kind === 'peak' ? PEAK.r : HILL.r;
    // Ponto no molde do kit (polar: ângulo e fração do raio) para o mundo, e a altura da encosta ali.
    const onSlope = (t: number, d: number) => {
      const lx = Math.cos(t) * d * baseR * sx, lz = Math.sin(t) * d * baseR * sz;
      return { x: cx + lx * cr + lz * sr, z: cz - lx * sr + lz * cr, y: kind === 'peak' || !reliefBase() ? 0 : Math.max(0, HILL.h * hillProfile(d) * sy) };
    };
    // Na serra, os ombros são mais altos que a encosta do cume principal: a mata não sobe por onde eles passam.
    const inShoulder = (t: number, d: number) => kind === 'peak' && PEAK_CONES.slice(1).some(([a, r, rs]) => Math.hypot(Math.cos(t) * d - Math.cos(a) * r, Math.sin(t) * d - Math.sin(a) * r) < rs * 1.35);
    const forests = edges.filter((e) => e === T.Forest).length;
    // `relief.knoll.trees`: o morro tem arvoredo próprio, com ou sem borda de mata na peça (os morros de mata do Oriente).
    const grove = kind === 'hill' ? rel?.knoll?.trees ?? 0 : 0;
    // Com arvoredo, mais folga da água e da via: são mais árvores, e a copa passava da margem.
    const bank = grove > 0 ? GROVE_BANK : 0.03;
    // E fora das casas e das construções da peça: a casa só entra em `taken` pelo centro (a planta dela é bem maior que a folga entre
    // árvores) e o marco e o poço ficam em `reserved`, que a mata da encosta não lê.
    const solid = grove > 0 ? decos.filter((o) => o.key.startsWith('wall:') || GROVE_SOLID.test(o.key)).map((o) => {
      const body = o.key.startsWith('wall:') ? BODY[theme.houses[Number(o.key.slice(5))].body] : undefined;
      return { x: o.x, z: o.z, cs: Math.cos(o.ry), sn: Math.sin(o.ry), hw: body ? body.w * o.sx * FOOT_HALF + GROVE_WALL : GROVE_MARK, hd: body ? body.d * o.sz * FOOT_HALF + GROVE_WALL : GROVE_MARK };
    }) : [];
    const offSolid = (px: number, pz: number) => solid.every((o) => Math.abs((px - o.x) * o.cs - (pz - o.z) * o.sn) > o.hw || Math.abs((px - o.x) * o.sn + (pz - o.z) * o.cs) > o.hd);
    const room = (px: number, pz: number, minD: number) => Math.hypot(px, pz) < INR - 0.1 && clear(px, pz) > bank && offSolid(px, pz) && taken.every(([tx, tz]) => (tx - px) ** 2 + (tz - pz) ** 2 >= minD * minD);
    // O que nasce em cima do morro acompanha o morro, que é assentado pela cota do chão no centro dele (Encostas).
    const onMound = (y: number) => {
      if (kind === 'hill' && y > 0) decos[decos.length - 1].support = [cx, cz];
    };
    const wr = mulberry32((seed ^ RELIEF_SEED ^ 0x77) >>> 0);
    // `Theme.relief.slopeTrees`: só estas árvores sobem a encosta (pinheiros nas serras do Oriente); omitido, a mata inteira.
    const slopeOnly = forestKinds.filter(([k]) => rel?.slopeTrees?.includes(k.geo));
    const slopeKinds = slopeOnly.length ? slopeOnly : forestKinds;
    if (forests > 0 || grove > 0) {
      for (let n = Math.round(forests * (kind === 'hill' ? 1.5 : 1) + grove + wr() * 3), tries = 0; n > 0 && tries < 40; tries++) {
        const t = wr() * Math.PI * 2, d = kind === 'peak' ? randRange(wr, 1.1, 1.3) : randRange(wr, 0.25, 0.92);
        if (inShoulder(t, d)) continue;
        const p = onSlope(t, d);
        if (!room(p.x, p.z, 0.07)) continue;
        const k = weighted(wr, slopeKinds);
        const sc = randRange(wr, 0.7, 1.05) * TREE_SCALE;
        D(`tree:${k.geo}`, p.x, p.y > 0 ? p.y - 0.004 : 0, p.z, wr() * 6.28, [sc, sc * randRange(wr, 0.9, 1.15), sc], vary(wr, tc(pick(wr, k.colors)), 0.1));
        onMound(p.y);
        taken.push([p.x, p.z]);
        n--;
      }
    } else if (kind === 'hill') {
      for (let n = randInt(wr, 1, 3), tries = 0; n > 0 && tries < 20; tries++) {
        const p = onSlope(wr() * Math.PI * 2, randRange(wr, 0.1, 0.6));
        if (!room(p.x, p.z, 0.08)) continue;
        D('bush', p.x, Math.max(0, p.y - 0.004), p.z, wr() * 6, randRange(wr, 1.1, 1.8), vary(wr, tc(pick(wr, theme.bush))));
        onMound(p.y - 0.004);
        taken.push([p.x, p.z]);
        n--;
      }
    }
    if (kind === 'peak' && rel?.style === 'serra' && !reliefBase()) {
      // Mato que sobe a serra: moitas nas prateleiras de rocha e, com mata no topo (`relief.crown`), arvoredo nos ombros. O pé de cada
      // planta fica na malha da serra (`peakTop`), só onde a encosta a segura.
      const pr = mulberry32((seed ^ RELIEF_SEED ^ 0x5e1b) >>> 0);
      const rise = decos.find((d) => d.key === 'peak')!.sy;
      const spots = peakPerches({ snow: !!rel.snow, crown: rel.crown, form: rel.form });
      const want = rel.crown || rel.canopy ? 11 : rel.snow ? 4 : 7;
      for (let n = want, tries = 0; n > 0 && tries < want * 5; tries++) {
        const [kx, y, kz] = spots[Math.floor(pr() * spots.length)], size = pr(), kindOf = pr(), turn = pr() * 6.28;
        const x = cx + kx * sx * cr + kz * sz * sr, z = cz - kx * sx * sr + kz * sz * cr;
        if (taken.some(([tx, tz]) => (tx - x) ** 2 + (tz - z) ** 2 < 0.0036)) continue;
        const wood = kindOf < 0.42 && forests > 0;
        const k = weighted(pr, slopeKinds);
        const sc = wood ? (0.42 + 0.2 * size) * TREE_SCALE : 0.8 + 0.7 * size;
        D(wood ? `tree:${k.geo}` : 'bush', x, y * rise - 0.008, z, turn, sc, vary(pr, tc(pick(pr, wood ? k.colors : theme.bush)), 0.1));
        // Sobe com a serra (a cota do centro dela), não com o chão do próprio ponto.
        Object.assign(decos[decos.length - 1], { support: [cx, cz], anchor: [cx, cz], perch: true });
        taken.push([x, z]);
        n--;
      }
    }
    if (kind === 'peak') {
      // Pedras caídas no pé da serra.
      for (let n = randInt(wr, 2, 4), tries = 0; n > 0 && tries < 20; tries++) {
        const t = wr() * Math.PI * 2, p = onSlope(t, randRange(wr, 1.0, 1.3));
        if (inShoulder(t, 1.15) || !room(p.x, p.z, 0.06)) continue;
        D('rock', p.x, 0, p.z, wr() * 6, randRange(wr, 1.2, 2.4), vary(wr, tc(rel?.rock ?? theme.rock), 0.1));
        taken.push([p.x, p.z]);
        n--;
      }
    }
  }

  // Pátio em tufo. A solução usa apenas a peça na mão. Se não houver lugar para todos os lotes, conserva a vila.
  const vSectors = [0, 1, 2, 3, 4, 5].filter((i) => edges[i] === T.Village);
  let courtReady = false;
  let gateSide = -1;
  if (theme.tuffCourts && !garden && !markR && !busy && !opts.eggs?.length && !field && !road.paths.length &&
     !relief && vSectors.length >= 2 && !edges.includes(T.Field) && houses.length >= 3 && houses.length <= 10 &&
     houses.every(h => h.sector >= 0) && !chimneys.length) {
    const homes = decos.filter(d => d.key.startsWith('wall:'));
    const lots = homes.map((d, i) => {
      const e = opts.houses[Number(d.key.slice(5))]?.eaves;
      const radius = e ? Math.max(e[0] * d.sx, e[1] * d.sz) * 1.05 : 0.18;
      return { d, i, radius, hw: (e?.[0] ?? 0.09) * d.sx * 1.09, hd: (e?.[1] ?? 0.09) * d.sz * 1.09 };
    }).sort((a, b) => b.radius - a.radius);
    const axes = vSectors.map(i => {
      const [x, z] = edgeMid(i);
      return { i, x: x / INR, z: z / INR };
    });
    type Lot = { x: number; z: number; r: number; ry: number; lot: typeof lots[number]; side: number; obb: ReturnType<typeof roofLot> };
    const wood = decos.filter(d => d.key.startsWith('tree:') || isWell(d.key) || d.key === 'woodpile');
    const rr = mulberry32(seed ^ 0x313469);
    const phase = rr() * Math.PI / 12;
    // Só se escava passagem onde a ombreira pode acompanhar as costas de uma moradia: ela fica logo atrás do maciço, de lado para o vão.
    const adjoins = (a: typeof axes[number], u: number, v: number, ry: number) => {
      const across = Math.abs(u * a.z - v * a.x), behind = u * a.x + v * a.z - GATE_AT;
      return across > 0.18 && across < 0.34 && behind < -0.18 && behind > -0.385 && Math.sin(ry) * a.x + Math.cos(ry) * a.z < -0.57;
    };
    /** Distribui os lotes em volta do pátio. Com maciço (`gate`), o volume dele é o primeiro lote e a maior casa que couber encosta nele. */
    const settle = (gate?: { a: typeof axes[number]; rock: Lot['obb'] }): Lot[] | null => {
      const chosen: Lot[] = [];
      let joined = !gate;
      for (const lot of lots) {
        let best: Lot | undefined, score = Infinity;
        for (const rad of [0.52, 0.61, 0.415, 0.683, 0.32]) for (let j = 0; j < 36; j++) {
          const angle = j * Math.PI / 18 + phase, x = rad * Math.sin(angle), z = rad * Math.cos(angle), r = lot.radius;
          const side = axes.reduce((a, b) => a.x * x + a.z * z > b.x * x + b.z * z ? a : b);
          const ry = Math.atan2(side.x * 0.145 - x, side.z * 0.145 - z), obb = roofLot(x, z, ry, lot.hw, lot.hd);
          if (![T.Village, T.Grass].includes(edges[sectorAt(x, z)]) || !inHex(x, z, r + 0.012) || [0, 1, 2, 3, 4, 5].some(i => { const [u, v] = edgeMid(i); return x * u + z * v + obb.span(u, v) > INR * (INR - 0.008) }) || rad < r + 0.123 ||
            axes.some(a => a.x * x + a.z * z > 0 && Math.abs(x * a.z - z * a.x) < obb.span(a.z, -a.x) + 0.06) ||
            chosen.some(b => !separateLots(obb, b.obb)) || (gate && !separateLots(obb, gate.rock)) ||
            reserved.some(([u, v, w]) => Math.hypot(x - u, z - v) < w + r) ||
            wood.some(d => Math.hypot(x - d.x, z - d.z) < r + 0.033)) continue;
          const h = hand ? hillHeight(hand, x, z) : 0;
          const drop = hand ? Math.max(...[[r, 0], [-r, 0], [0, r], [0, -r]].map(([dx, dz]) => Math.abs(hillHeight(hand, x + dx, z + dz) - h))) : 0;
          if (drop > 0.12) continue;
          const cost = Math.hypot(x - lot.d.x, z - lot.d.z) + drop * 3 + Math.abs(rad - 0.51) * 0.35 - (joined || lot.d.shed || !adjoins(gate!.a, x, z, ry) ? 0 : 9);
          if (cost >= score) continue;
          score = cost; best = { lot, x, z, r, ry, side: side.i, obb };
        }
        if (!best) return null;
        chosen.push(best);
        joined ||= !lot.d.shed && adjoins(gate!.a, best.x, best.z, best.ry);
      }
      return joined ? chosen : null;
    };
    const roofs = decos.filter(d => d.key.startsWith('roof:'));
    const paired = lots.length >= houses.length && lots.length <= 12 && homes.length === roofs.length &&
      homes.every((d, i) => roofs[i].x === d.x && roofs[i].z === d.z && roofs[i].key.slice(5) === d.key.slice(5));
    let chosen: Lot[] | null = null;
    // O maciço escolhe o lugar antes das casas: depois delas quase nunca sobrava chão para ele.
    if (paired && 1 - rr() < theme.tuffCourts.archChance) for (const a of axes) {
      // Reserva o volume completo do terraço e a base dos degraus no lado frontal.
      const x = a.x * GATE_AT, z = a.z * GATE_AT;
      if (![-0.358, 0.265].every(u => [-0.08, 0.18].every(v => inHex(x + u * a.z + v * a.x, z - u * a.x + v * a.z, 0.012)))) continue;
      const gap = (u: number, v: number) => Math.hypot(
        Math.max(0, Math.abs((u - x) * a.z - (v - z) * a.x + 0.0465) - 0.3115),
        Math.max(0, Math.abs((u - x) * a.x + (v - z) * a.z - 0.05) - 0.13),
      );
      if (wood.some(d => gap(d.x, d.z) < 0.08) || reserved.some(([u, v, r]) => gap(u, v) < r + 0.02)) continue;
      const level = (u: number, v: number) => groundY(u, v) + (hand ? hillHeight(hand, u, v) : 0);
      if ([-0.350, -0.16, 0.16, 0.254].some(d => Math.abs(level(x + d * a.z, z - d * a.x) - level(x, z)) > 0.035)) continue;
      chosen = settle({ a, rock: roofLot(x - 0.0465 * a.z + 0.05 * a.x, z + 0.0465 * a.x + 0.05 * a.z, Math.atan2(a.x, a.z), 0.3115, 0.13) });
      if (!chosen) continue;
      gateSide = a.i;
      // O número de portas usa o seu próprio sorteio e não interfere no restante da peça.
      const count = weighted(mulberry32(seed ^ 0x70617469), theme.tuffCourts.sizes);
      D('tuffArch:' + count, x, 0, z, Math.atan2(a.x, a.z), 1, WHITE);
      for (const d of [-0.32, -0.22, -0.15, 0.15, 0.245]) taken.push([x + d * a.z, z - d * a.x]);
      break;
    }
    if (paired) chosen ??= settle();
    if (chosen) {
      courtReady = true;
      for (const { lot: { d, i }, x, z, ry, r, side } of chosen) {
        const old = taken.find(([u, v]) => u === d.x && v === d.z);
        if (old) { old[0] = x; old[1] = z; }
        const h = houses.find(h => h.x === d.x && h.z === d.z);
        if (h) Object.assign(h, { x, z, sector: side, door: [x + Math.sin(ry) * r * 0.78, z + Math.cos(ry) * r * 0.78] });
        for (const part of [d, roofs[i]]) Object.assign(part, { x, z, ry, y: groundY(x, z) });
      }
    }
  }

  // As casas saem dos mesmos sorteios de sempre; só depois as da chegada recuam para a rua fazer a curva. Assim a aldeia não perde casa.
  if (hillside) {
    const [mx, mz] = edgeMid(entrySide), ux = mx / INR, uz = mz / INR;
    const walls = decos.filter((o) => o.key.startsWith('wall:')), roofs = decos.filter((o) => o.key.startsWith('roof:'));
    const lotOf = (o: Deco, x: number, z: number) => {
      const e = opts.houses[Number(o.key.slice(5))]?.eaves ?? [0.14, 0.14];
      return roofLot(x, z, o.ry, e[0] * o.sx, e[1] * o.sz);
    };
    const solid = decos.filter((o) => /^(garden|well|woodpile|tree:|prop:)/.test(o.key));
    // Casa solta, ou a fileira inteira: parede com parede, ela recua junta. O galpão não entra em `houses` e fica onde está.
    const lots = new Map<string, number[]>();
    for (const [k, h] of houses.entries()) {
      const id = h.row ? 'fila' + h.row.dom : String(k), at = walls.findIndex((o) => o.x === h.x && o.z === h.z);
      if (at >= 0 && h.x * ux + h.z * uz >= markR - 0.06) lots.set(id, [...(lots.get(id) ?? []), at]);
    }
    for (const group of lots.values()) {
      const place = group.map((k) => {
        const o = walls[k], span = lotOf(o, o.x, o.z).span(-uz, ux), along = o.x * ux + o.z * uz;
        return { cross: o.z * ux - o.x * uz, span, bend: hillsideSway((INR - along) / (INR - markR)) };
      });
      // Do lado para onde a rua vai, a casa abre a passagem na curva; do outro, só o bastante para a rua reta.
      const shift = (sign: number) => Math.max(...place.map((o) => o.span + HILLSIDE_ROOM + (sign > 0 ? o.bend : 0) - sign * o.cross));
      const prefer = Math.sign(place.reduce((a, o) => a + o.cross, 0)) || 1;
      if (shift(prefer) <= 0) continue;
      for (const [sign, depth] of [[prefer, 0], [prefer, 0.08], [-prefer, 0], [-prefer, 0.08]]) {
        const lateral = sign * shift(sign), dx = -uz * lateral - ux * depth, dz = ux * lateral - uz * depth;
        if (group.some((k) => {
          const o = walls[k], x = o.x + dx, z = o.z + dz, lot = lotOf(o, x, z);
          return clear(x, z) < 0.15 || clipsMark(x, z, o.ry, Number(o.key.slice(5)), o.sx, o.sz) ||
            [0, 1, 2, 3, 4, 5].some((e) => { const [u, v] = edgeMid(e); return (x * u + z * v) / INR + lot.span(u / INR, v / INR) > INR - 0.02; }) ||
            walls.some((w, n) => !group.includes(n) && !separateLots(lot, lotOf(w, w.x, w.z))) || solid.some((w) => !separateLots(lot, roofLot(w.x, w.z, 0, 0.03, 0.03)));
        })) continue;
        for (const k of group) {
          const wall = walls[k], roof = roofs[k], { x, z } = wall, h = houses.find((o) => o.x === x && o.z === z)!, nx = x + dx, nz = z + dz;
          // Quem atravessa a própria rua dá meia-volta com a porta e a chaminé, para continuar de frente para ela; a pegada é a mesma.
          const [sx, sz] = edgeMid(h.sector < 0 ? entrySide : h.sector), turn = (x * sz - z * sx) * (nx * sz - nz * sx) < 0 ? -1 : 1;
          if (h.door) h.door = [nx + (h.door[0] - x) * turn, nz + (h.door[1] - z) * turn];
          for (const [j, at] of chimneyHomes.entries()) if (at[0] === x && at[1] === z) {
            chimneyHomes[j] = [nx, nz];
            const c = j * CHIM;
            chimneys[c] = nx + (chimneys[c] - x) * turn;
            chimneys[c + 2] = nz + (chimneys[c + 2] - z) * turn;
          }
          for (const t of taken) if (t[0] === x && t[1] === z) [t[0], t[1]] = [nx, nz];
          for (const part of [wall, roof, h]) [part.x, part.z] = [nx, nz];
          if (turn < 0) wall.ry = roof.ry = wall.ry + Math.PI;
          const lot = lotOf(wall, nx, nz);
          for (let n = decos.length - 1; n >= 0; n--) {
            const d = decos[n];
            if (/^(flower|bush|grass)/.test(d.key) && !separateLots(lot, roofLot(d.x, d.z, 0, 0, 0))) decos.splice(n, 1);
          }
        }
        break;
      }
    }
  }

  // Adro (`Theme.churchyard`): depois dos lotes de sempre, as casas que estreitam a chegada à matriz recuam para os lados. Só vale se todas couberem.
  let adro: Churchyard | null = null, yardEntry: number | undefined;
  /** As duas bancas da feira, quando saem, e se a feira foi sorteada. */
  const fairStalls = new Set<Deco>();
  let fairDrawn = false;
  const movedRoofs: ReturnType<typeof roofLot>[] = [];
  const yardPlan = theme.churchyard;
  if (yardPlan && core && entrySide >= 0 && court && !garden && !rows) {
    const [wallParts, roofParts] = ['wall:', 'roof:'].map((k) => decos.filter((d) => d.key.startsWith(k)));
    const meta = wallParts.map(w => opts.houses[Number(w.key.slice(5))]?.eaves);
    // O que já está no chão e não sai: a casa recuada não pode engolir o chafariz nem a árvore.
    const solid = decos.flatMap((d) => /^(tree:|boulder|bridge|gate|well|site|station|fence)/.test(d.key) ? roofLot(d.x, d.z, 0, 0.055 * d.sx, 0.055 * d.sx) : []);
    // As ruas das outras bordas da vila também ficam livres.
    for (let i = 0; i < 6; i++) if (i !== entrySide && edges[i] === T.Village) {
      const [x, z] = edgeMid(i), l = Math.hypot(x, z), m = (l + landmarkRadius) / 2;
      solid.push(roofLot(x / l * m, z / l * m, Math.atan2(x, z), 0.04, l - m));
    }
    if (meta.every((e) => e)) {
      // O sorteio da feira não olha o degrau: o lugar das casas e o chão são os mesmos antes e depois de as bancas chegarem.
      fairDrawn = opts.villageCore! >= yardPlan.size && mulberry32(seed ^ 0x9f2e99a1)() < yardPlan.chance;
      // Na sondagem, entrada já recusada não se procura outra vez.
      adro = opts.entry === 3 || (opts.entry === 2 && opts.churchAt![entrySide]) ? null : churchyard(wallParts.map((w, i) => ({
        x: w.x, z: w.z, ry: w.ry, hw: meta[i]![0] * w.sx, hd: meta[i]![1] * w.sz,
      })), edgeMid(entrySide), landmarkRadius + 0.025, (x, z) => inHex(x, z, 0.01) && ![T.Field, T.Water].includes(edges[sectorAt(x, z)]) &&
        !(field && field.e(x, z) < 0.05) && (!road.paths.length || distToPaths(x, z, road.paths) > 0.03), solid, fairDrawn);
      yardEntry = entrySide;
      if (!adro && opts.entry === 2) return { yardEntry } as TileBuild;
    }
    if (adro) {
      const { lots, roofs } = adro;
      for (const [i, lot] of lots.entries()) {
        const wall = wallParts[i], roof = roofParts[i], { x, z, ry } = lot, turn = ry - wall.ry, c = Math.cos(turn), s = Math.sin(turn);
        const here = (px: number, pz: number) => px === wall.x && pz === wall.z;
        if (here(x, z)) continue;
        movedRoofs.push(roofs[i]);
        // A chaminé gira com a casa em volta do meio dela; a porta passa a ser a da frente nova.
        for (const [n, p] of chimneyHomes.entries()) if (here(p[0], p[1])) {
          const k = n * CHIM, dx = chimneys[k] - p[0], dz = chimneys[k + 2] - p[1];
          chimneys[k] = x + c * dx + s * dz;
          chimneys[k + 2] = z - s * dx + c * dz;
        }
        for (const p of [...taken, ...chimneyHomes]) if (here(p[0], p[1])) [p[0], p[1]] = [x, z];
        const home = houses.find((h) => here(h.x, h.z)), out = lot.hd + 0.025;
        if (home) Object.assign(home, { x, z, sector: entrySide, door: [x + Math.sin(ry) * out, z + Math.cos(ry) * out] });
        for (const part of [wall, roof]) Object.assign(part, { x, z, ry });
      }
      for (const { x, z } of adro.stalls) taken.push([x, z]);
    }
  }

  // Chalés pelo relevo (`Theme.alpineVillage`): a vila montada do jeito de sempre diz quais casas há; a implantação que couber inteira refaz a
  // peça com o chão, as ruas e os lotes dela.
  const alpineRules = theme.alpineVillage;
  if (alpineRules && hill && landmarkRadius && !garden && !busy && !relief && !hasWater && !road.paths.length && !rows && (alpine || opts.alpine !== null)) {
    const parts = decos.filter((d) => /^(wall:|well|woodpile)/.test(d.key));
    if (!alpine && villageCount >= 3) {
      const lots = parts.map((d) => {
        const e = d.key.startsWith('wall:') ? opts.houses[Number(d.key.slice(5))]?.eaves ?? [0.14, 0.14] : [0.045, 0.045];
        const b = d.key.startsWith('wall:') ? BODY[theme.houses[Number(d.key.slice(5))].body] : { w: 0.07, d: 0.07 };
        return { x: d.x, z: d.z, ry: d.ry, hw: e[0] * d.sx, hd: e[1] * d.sz, fw: b.w * d.sx * FOOT_HALF, fd: b.d * d.sz * FOOT_HALF, annex: !!d.shed || !d.key.startsWith('wall:') };
      });
      /** O chão fino debaixo das ruas do plano, com os arrimos dele ou com todos. */
      const bare = new Map<number, HillSurface>();
      const cut = (n: number, plan: AlpinePlan, walls?: AlpinePlan) => {
        if (!bare.has(n)) bare.set(n, hillMesh(n));
        const mesh = bare.get(n)!.bare(), shape = cutShape(plan);
        for (let side = 0; side < 6; side++) if (edges[side] === T.Village) {
          const [ax, az] = corner(side), [bx, bz] = corner((side + 1) % 6), known: number[] = [];
          const at = (a: number, b: number) => known[a * 13 + b] ??= terraceStrength(side, (a * ax + b * bx) / n, (a * az + b * bz) / n, mesh.node(side, a, b), walls);
          for (let a = 0; a < n; a++) for (let b = 0; b < n - a; b++) {
            if (!nearStreets(plan, ((a + 0.5) * ax + (b + 0.5) * bx) / n, ((a + 0.5) * az + (b + 0.5) * bz) / n, 0.06 + 0.9 / n)) continue;
            mesh.terrace(side, a, b, false, [at(a, b), at(a + 1, b), at(a, b + 1)], shape);
            if (a + b < n - 1) mesh.terrace(side, a, b, true, [at(a + 1, b), at(a + 1, b + 1), at(a, b + 1)], shape);
          }
        }
        return mesh;
      };
      // O degrau da escada não depende dos braços da rua: cada trecho é conferido uma vez só.
      const climbs = new Map<string, boolean>();
      const climbable = (plan: AlpinePlan) => {
        const key = String(plan.climb), only = { ...plan, streets: [plan.climb!] };
        // Nos patamares, primeiro no chão com todos os arrimos: só quem acha degrau ali confere o chão dela.
        if (!climbs.has(key)) climbs.set(key, !!alpineStair(plan, cut(12, only, plan.cut === undefined ? undefined : plan), landmarkRadius));
        return climbs.get(key);
      };
      const solid = decos.flatMap((d) => /^(tree:|boulder|gate|site|station|fence)/.test(d.key) ? roofLot(d.x, d.z, 0, 0.05 * d.sx, 0.05 * d.sx) : []);
      const plan = alpineVillage(edges.map((e) => e === T.Village), lots, landmarkRadius, alpineRules, (x, z) => hill.at(x, z, true),
        hayGap, solid, (plan) => {
          const hay = edges.includes(T.Field);
          // A malha fina mudaria o chão do feno, e sem ela o arrimo não para na rua: peça com lavoura só aceita a encosta.
          if (plan.climb && hay) return false;
          if (plan.climb && !climbable(plan)) return false;
          const mesh = plan.climb || hay ? cut(hay ? N : 12, plan, plan) : undefined, at = (x: number, z: number) => mesh ? mesh.at(x, z) : hill.at(x, z, true);
          // Arrimo nenhum atravessa um braço da rua, nem os de sempre que ficam junto do feno.
          return (!plan.climb || !!alpineStair(plan, mesh!, landmarkRadius)) && plan.streets.every((pts, i) => (i === plan.entry && plan.climb) || !pts || pts.every(([x, z], k) => {
            if (!k) return true;
            const [u, v] = pts[k - 1], run = Math.hypot(x - u, z - v), n = Math.ceil(run / 0.02);
            return Array.from({ length: n }, (_, j) => at(u + (x - u) * j / n, v + (z - v) * j / n) - at(u + (x - u) * (j + 1) / n, v + (z - v) * (j + 1) / n)).every((h) => Math.abs(h) < 0.4 * run / n);
          }));
        }, typeof opts.alpine === 'string' ? opts.alpine : undefined);
      if (plan) return buildTile(edges, seed, theme, { ...opts, alpine: plan });
    }
    if (alpine) {
      // A torre olha para a chegada.
      entrySide = alpine.entry;
      const [ex, ez] = edgeMid(entrySide), ry = Math.atan2(ex, ez), mark = decos.find((d) => d.key.startsWith('landmark') && !d.x && !d.z)!;
      const fire = decos.find((d) => d.key === 'fire' && Math.abs(d.x * Math.cos(mark.ry) - d.z * Math.sin(mark.ry)) < 1e-6);
      if (fire) {
        const r = Math.hypot(fire.x, fire.z);
        Object.assign(fire, { x: Math.sin(ry) * r, z: Math.cos(ry) * r, ry });
      }
      mark.ry = ry;
      if (court) reserved.splice(reserved.indexOf(court), 1);
      reserved.push(court = [Math.sin(ry) * (landmarkRadius + 0.055), Math.cos(ry) * (landmarkRadius + 0.055), 0]);
      const from = parts.map((d) => ({ x: d.x, z: d.z, ry: d.ry }));
      const roofs = decos.filter((d) => d.key.startsWith('roof:'));
      // O que fica junto da casa (horta, canteiro, mureta) anda e gira com ela: cada coisa é da casa mais perto.
      const near = decos.filter((d) => /^(bush|flower|prop:|flag|mureta)/.test(d.key)).map((d) => {
        const at = from.reduce((best, h, i) => parts[i].key.startsWith('wall:') && Math.hypot(h.x - d.x, h.z - d.z) < Math.hypot(from[best].x - d.x, from[best].z - d.z) ? i : best, 0);
        return { d, at: Math.hypot(from[at].x - d.x, from[at].z - d.z) < 0.24 ? at : -1 };
      });
      for (const [i, { x, z, ry }] of alpine.lots.entries()) {
        const d = parts[i], old = from[i];
        if (x === old.x && z === old.z && ry === old.ry) continue;
        movedRoofs.push(alpine.roofs[i]);
        const c = Math.cos(ry - old.ry), n = Math.sin(ry - old.ry), turn = (px: number, pz: number): V2 => [x + (px - old.x) * c + (pz - old.z) * n, z - (px - old.x) * n + (pz - old.z) * c];
        const here = (px: number, pz: number) => px === old.x && pz === old.z;
        for (const [k, p] of chimneyHomes.entries()) if (here(p[0], p[1])) [chimneys[k * CHIM], chimneys[k * CHIM + 2]] = turn(chimneys[k * CHIM], chimneys[k * CHIM + 2]);
        for (const p of [...taken, ...chimneyHomes]) if (here(p[0], p[1])) [p[0], p[1]] = [x, z];
        for (const o of near) if (o.at === i) {
          [o.d.x, o.d.z] = turn(o.d.x, o.d.z);
          o.d.ry += ry - old.ry;
        }
        const home = houses.find((h) => here(h.x, h.z)), out = alpine.lots[i].hd + 0.025;
        if (home) Object.assign(home, { x, z, sector: sectorAt(x, z), door: [x + Math.sin(ry) * out, z + Math.cos(ry) * out], moved: true });
        for (const part of [d, ...roofs.filter((o) => here(o.x, o.z))]) Object.assign(part, { x, z, ry });
      }
    }
  }

  // O adro e o pátio de tufo recuam casas soltas já montadas: a soleira de onde sai o ramal vai junto.
  for (const h of houses) if (h.front) {
    const w = decos.find((o) => o.key.startsWith('wall:') && o.x === h.x && o.z === h.z);
    if (!w) continue;
    const at = doorstepAt(w.x, w.z, w.ry, BODY[theme.houses[Number(w.key.slice(5))].body].d * w.sz * FOOT_HALF);
    if (Math.hypot(at[0] - h.front[0], at[1] - h.front[1]) > 1e-6) Object.assign(h, { front: at, yardAngle: w.ry, moved: true });
  }

  /** Meias medidas das fundações, lidas uma vez: a Paisagem viva muda a escala das casas depois da montagem, e o chão já está desenhado. */
  const footings = decos.filter((o) => o.key.startsWith('wall:')).map((o) => {
    const body = BODY[theme.houses[Number(o.key.slice(5))].body];
    return { x: o.x, z: o.z, c: Math.cos(o.ry), n: Math.sin(o.ry), w: body.w * o.sx * FOOT_HALF, d: body.d * o.sz * FOOT_HALF };
  });
  /** Distância do ponto à fundação da casa mais próxima (0 dentro dela). */
  const homeGap = (x: number, z: number) => {
    let d = Infinity;
    for (const o of footings) {
      const dx = x - o.x, dz = z - o.z;
      d = Math.min(d, Math.hypot(Math.max(0, Math.abs(dx * o.c - dz * o.n) - o.w), Math.max(0, Math.abs(dx * o.n + dz * o.c) - o.d)));
    }
    return d;
  };
  /** Distância do ponto ao que o relevo não pode cobrir: água, via, caminho de sirga, casas e os setores de vila e lavoura. */
  const moundGap = (spot: ReliefSpot) => {
    const homes = decos.filter((o) => /^(mill|silo|barn|special:|station|site:)/.test(o.key));
    return (x: number, z: number) => {
      let d = Math.min(road.paths.length ? distToPaths(x, z, road.paths) - 0.02 : Infinity, field ? field.e(x, z) - 0.02 : Infinity);
      if (towpath) d = Math.min(d, trackDist(towpath.pts, x, z) - TRACK.half);
      for (const o of homes) d = Math.min(d, Math.hypot(x - o.x, z - o.z) - 0.2);
      d = Math.min(d, homeGap(x, z) - DRAPE_RING);
      for (let i = 0; i < 6 && d > 0; i++) {
        if (roomy(i)) continue;
        const [ax, az] = corner(i), [bx, bz] = corner((i + 1) % 6);
        // Dentro do setor os dois produtos são positivos; fora, a distância à divisa mais próxima.
        const u = ax * z - az * x, v = x * bz - z * bx;
        if (u > 0 && v > 0) return 0;
        const ray = (cx: number, cz: number) => { const t = Math.max(0, x * cx + z * cz); return Math.hypot(x - cx * t, z - cz * t); };
        d = Math.min(d, ray(ax, az), ray(bx, bz));
      }
      return spot.kind === 'peak' ? d + 0.01 : d;
    };
  };
  /** A malha do relevo, no material do chão: a cor e o terreno de baixo, com a rocha aparecendo nas partes íngremes. */
  const layMound = (spot: ReliefSpot, at: (x: number, z: number) => number) => {
    const stone = tc(rel!.rock ?? theme.rock);
    type P = { p: V3; c: THREE.Color; s: Splat; h: number };
    const point = (x: number, z: number): P => {
      const h = at(x, z), { c, s } = groundAt(x, z);
      const e = 0.04, slope = Math.hypot(at(x + e, z) - at(x - e, z), at(x, z + e) - at(x, z - e)) / (2 * e);
      const near = spot.kind === 'peak' ? 1 - smooth(0.55, 1.05, Math.hypot(x - spot.x, z - spot.z) / (PEAK.r * Math.max(spot.sx, spot.sz))) : 0;
      const bare = Math.min(0.75, (spot.kind === 'peak' ? 0.55 * near : 0) + (theme.relief?.style === 'dique' ? 0 : 0.7 * smooth(0.62, 1.0, slope + 0.25 * (bNoise(seed ^ 0x51c3, x * 2, z * 2) - 0.5))));
      if (bare > 0) c.lerp(stone, bare);
      const y = groundY(x, z) + (hill ? hill.at(x, z) : h) - 0.006 * (1 - smooth(0, 0.02, h));
      return { p: [x, y, z], c, s: s.map((w) => w * (1 - bare)) as unknown as Splat, h };
    };
    const put = (a: P, b: P, c: P) => {
      if (Math.max(a.h, b.h, c.h) <= 0.002) return;
      // Em volta da fundação o relevo já é quase zero: a barra que cruzasse um arrimo ficaria em pé como uma lasca.
      if (hill && Math.max(a.p[1], b.p[1], c.p[1]) - Math.min(a.p[1], b.p[1], c.p[1]) > DRAPE_STEP && homeGap((a.p[0] + b.p[0] + c.p[0]) / 3, (a.p[2] + b.p[2] + c.p[2]) / 3) < DRAPE_RING * 1.5) return;
      g.tri(a.p, b.p, c.p, a.c, b.c, c.c, UP, a.s, b.s, c.s);
    };
    const rows = MOUND_RINGS.map((_, r) => Array.from({ length: MOUND_SEGS }, (_, k) => point(...moundPoint(spot, r, k))));
    const top = point(spot.x, spot.z);
    for (let k = 0; k < MOUND_SEGS; k++) {
      put(top, rows[0][k], rows[0][(k + 1) % MOUND_SEGS]);
      for (let r = 0; r + 1 < rows.length; r++) {
        // Anéis alternados em meio passo: o ponto `k` do anel ímpar cai entre `k` e `k + 1` do par.
        const j = (k + 1) % MOUND_SEGS, [a, b] = [rows[r], rows[r + 1]];
        if (r % 2 === 0) (put(a[k], b[k], a[j]), put(a[j], b[k], b[j]));
        else (put(a[k], b[k], b[j]), put(a[k], b[j], a[j]));
      }
    }
  };

  // Âncora do prado: um elemento de escala média por peça (p ~ 0,35), entre o tufo e a peça inteira.
  // Gerador à parte (semente da peça), kits que já existem; respeita free(), clear() e reserved.
  const grassSectors = [0, 1, 2, 3, 4, 5].filter((i) => edges[i] === T.Grass);
  const arng = mulberry32((seed ^ 0x2c1b3c6d) >>> 0);
  if (grassSectors.length && arng() < 0.35) {
    const i = grassSectors[Math.floor(arng() * grassSectors.length)];
    const p = samplePoint(arng, i, 0.25, 0.2);
    const ok = (x: number, z: number, r: number) => free(x, z, r) && clear(x, z) > r + 0.03;
    if (p && ok(p[0], p[1], 0.14)) {
      const [x, z] = p;
      const kind = Math.floor(arng() * 5);
      if (kind === 0) {
        // árvore solitária, com copa cheia
        const k = weighted(arng, forestKinds);
        const s = randRange(arng, 1.1, 1.5) * TREE_SCALE;
        D(`tree:${k.geo}`, x, 0, z, arng() * 6.28, [s, s * randRange(arng, 0.95, 1.15), s], vary(arng, tc(pick(arng, k.colors))));
        trees.push([x, z, s]);
      } else if (kind === 1) {
        // sebe curta: fileira de moitas
        const a = arng() * Math.PI, n = randInt(arng, 4, 5);
        for (let k = 0; k < n; k++) {
          // A vaga se confere no passo antigo (0,1): assim o sorteio do resto da peça não muda. As moitas, menores, ficam mais juntas.
          const t = (k - (n - 1) / 2) * 0.1, hx = x + Math.cos(a) * t, hz = z + Math.sin(a) * t;
          if (!ok(hx, hz, 0.04)) continue;
          const turn = arng() * 6, scale = randRange(arng, 1.1, 1.4), c = vary(arng, tc(pick(arng, theme.bush)));
          const nx = x + (hx - x) * 0.78, nz = z + (hz - z) * 0.78;
          if (ok(nx, nz, 0.03)) D('bush', nx, 0, nz, turn, scale, c);
        }
      } else if (kind === 2) {
        // pedra grande com duas companheiras
        D('rock', x, 0, z, arng() * 6, randRange(arng, 2, 2.6), vary(arng, tc(theme.rock)));
        for (let k = 0; k < 2; k++) {
          const a = arng() * 6.28, hx = x + Math.cos(a) * 0.1, hz = z + Math.sin(a) * 0.1;
          if (ok(hx, hz, 0.03)) D('rock', hx, 0, hz, arng() * 6, randRange(arng, 0.9, 1.4), vary(arng, tc(theme.rock)));
        }
      } else if (kind === 3) {
        // canteiro de flores
        const c = tc(pick(arng, theme.flowers));
        for (let f = randInt(arng, 12, 16); f > 0; f--) {
          const a = arng() * 6.28, r = Math.sqrt(arng()) * 0.13, fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r;
          if (clear(fx, fz) > 0.03) D('flower', fx, 0, fz, 0, randRange(arng, 0.9, 1.3), c);
        }
      } else {
        // moita grande com broto ao lado (a grande passava da cabeça de quem anda por ali)
        D('bush', x, 0, z, arng() * 6, randRange(arng, 1.4, 1.75), vary(arng, tc(pick(arng, theme.bush))));
        const hx = x + 0.12, hz = z + 0.05;
        if (ok(hx, hz, 0.04)) D('bush', x + 0.095, 0, z + 0.04, arng() * 6, randRange(arng, 0.85, 1.05), vary(arng, tc(pick(arng, theme.bush))));
      }
      taken.push([x, z]);
    }
  }

  // --- Patamares do arrozal: capim no topo das taipas e no barranco, por um gerador à parte.
  if (stepped.includes(true)) {
    const tr = mulberry32((seed ^ 0x7a4ada) >>> 0);
    for (let i = 0; i < 6; i++) {
      if (!stepped[i]) continue;
      const [ax, az] = corner(i), [bx, bz] = corner((i + 1) % 6);
      for (let k = 0, left = Math.round(STEP_TUFTS * Math.min(1, detail)); k < STEP_TUFTS * 8 && left > 0; k++) {
        let u = tr(), v = tr();
        if (u + v > 1) (u = 1 - u), (v = 1 - v);
        const x = (u * ax + v * bx) * 0.97, z = (u * az + v * bz) * 0.97, yaw = tr() * 6, s = randRange(tr, 0.32, 0.55), c = vary(tr, tc(pick(tr, theme.grass)), 0.06);
        if (paddyStrength(i, x, z) < 0.6 || !onPaddyBank(hill!.at(x, z, true)) || !free(x, z, 0.01) || clear(x, z) < 0.03) continue;
        D('grass', x, 0, z, yaw, s, c);
        left--;
      }
    }
  }

  // Medidas da aba de campo na emenda (meia elipse no meio de cada borda de plantação), onde vai a comporta do arrozal.
  const ABA_A = 0.25, ABA_D = 0.18, ABA_N = 6, ABA_H = 0.005;

  // --- Comporta entre arrozais (Theme.sluice): a aba da emenda de cima ganha uma taipa com a comporta aberta no meio e um canal até
  // a borda; as abas dos dois lados alagam (lâmina d'água, reflexo do céu). O fio de água e a espuma vão com a cachoeira, mais abaixo.
  // Sem sorteio: forma e cor dependem só da borda, do nível e do tema (as duas peças desenham a sua metade em qualquer ordem).
  const sluiceTheme = theme.sluice;
  const sluiceY: number[] = [];
  if (sluiceTheme && opts.sluice) {
    const c0 = theme.crops[0];
    const bed = tc(sluiceTheme.glaze ?? c0.soil).clone().multiplyScalar(0.85);
    const post = tc(sluiceTheme.colors[0]), board = tc(sluiceTheme.colors[1]);
    // Taipa de terra com capim por cima (a cor do prado do tema puxada para a terra do arrozal), e o flanco de terra escura.
    const earth = paddyEarth(theme, c0), earthDark = shade(tc(theme.side).clone().lerp(earth, 0.4), 0.9);
    const dike = tc(theme.ground[T.Grass]).clone().lerp(earth, 0.35);
    // As abas são decalques (sobem com as Encostas no fim); a lâmina não. Ela fica plana, como a água de um arrozal: na altura do
    // chão um pouco para dentro da aba, represada na borda pela taipa (mais alta que ela); onde a encosta sobe acima da lâmina, o
    // chão a esconde e a margem do espelho vira a curva de nível. `sluiceY` guarda a altura para o fio de água e a espuma.
    const lift = (x: number, z: number) => (hill ? hill.at(x, z) : 0);
    // Relevo suave (`softHill`): as duas peças se encontram na mesma cota na borda e a terra desce em encosta de uma para a outra,
    // sem paredão. A de baixo represa a água mais para dentro (a encosta sobe até a borda) e o espelho dela fica maior.
    const softS = !!opts.hill?.corners;
    for (let i = 0; i < 6; i++) {
      const d = opts.sluice[i];
      if (!d || edges[i] !== T.Field || stepSeam(i)) continue;
      const ang = Math.PI / 6 + (Math.PI / 3) * i;
      const nx = Math.cos(ang), nz = Math.sin(ang), tx = -nz, tz = nx;
      const at = (t: number, dd: number): V2 => [nx * dd + tx * t, nz * dd + tz * t];
      const ring: V2[] = [];
      const big = softS && d < 0 ? SLUICE_LOW_GROW : 1;
      for (let j = 0; j <= ABA_N; j++) {
        const th = (j / ABA_N) * Math.PI;
        ring.push(at(ABA_A * big * Math.cos(th) * 0.94, INR - ABA_D * big * 0.94 * Math.sin(th)));
      }
      const DT = INR - 0.016;
      // Na de cima a água fica rente à taipa; na de baixo, que recebe a água, o espelho sobe mais para dentro da aba e se vê de longe.
      // No relevo suave a de baixo mede só por dentro: o chão junto à borda é a encosta que sobe até a de cima.
      const wl = softS && d < 0
        ? ABA_H + SLUICE_LOW_DEPTH + lift(...at(0, SLUICE_LOW_AT))
        : ABA_H + 0.003 + Math.max(lift(...at(0, d > 0 ? INR - 0.05 : INR - 0.11)), lift(...at(-0.1, DT)), lift(...at(0.1, DT)));
      sluiceY[i] = wl;
      pad?.fan(ring.concat([at(-ABA_A * 0.94, INR - 0.004), at(ABA_A * 0.94, INR - 0.004)]), wl, bed, 0.014);
      // Taipa: mureta de terra ao longo da borda, um dedo acima da água (as Encostas somam o chão a cada vértice dela), aberta no meio:
      // em cima para a comporta, embaixo para o fio de água que chega.
      const top = wl + 0.006 - lift(...at(0, DT));
      const gap = d > 0 ? 0.042 : 0.05;
      // No relevo suave a água de baixo nem chega à borda (a encosta a represa): sem taipa desse lado.
      if (!(softS && d < 0)) for (const sg of [-1, 1]) beam(g, at(sg * gap, DT), at(sg * ABA_A * 0.96, DT), 0.0065, 0, top, dike, earthDark);
      if (d < 0) continue;
      // Comporta: dois postes, a travessa de cima e a prancha levantada (a água passa por baixo dela).
      const base = top - 0.006;
      for (const sg of [-1, 1]) beam(g, at(sg * 0.036, DT - 0.007), at(sg * 0.036, DT + 0.007), 0.0055, 0, base + 0.058, post, shade(post, 0.6));
      beam(g, at(-0.044, DT), at(0.044, DT), 0.0055, base + 0.05, base + 0.058, post, shade(post, 0.6));
      beam(g, at(-0.03, DT), at(0.03, DT), 0.0035, base + 0.022, base + 0.042, board, shade(board, 0.6));
      // Canal: a água da aba corre pela abertura até a borda, onde cai.
      // No relevo suave o canal plano acaba na comporta: dali em diante o chão desce e o rego (mais abaixo) segue a encosta.
      const cEnd = softS ? DT : INR;
      pad?.fan([at(-0.028, INR - 0.1), at(0.028, INR - 0.1), at(0.028, cEnd), at(-0.028, cEnd)], wl + 0.0004, bed, 0.01);
    }
  }

  // Tulipas: as faixas de cor estão no material do chão. Nas mesmas fileiras, as flores dão volume de perto.
  if (tulips && tulipStage !== undefined) {
    const pose = opts.fieldPose ?? { x: 0, z: 0, turn: 0 };
    const angle = pose.turn * Math.PI / 3;
    const cs = Math.cos(angle), sn = Math.sin(angle);
    const u0 = pose.x * TULIP_AXIS_X + pose.z * TULIP_AXIS_Z;
    const v0 = -pose.x * TULIP_AXIS_Z + pose.z * TULIP_AXIS_X;
    const reach = pose.inverse ? 1.35 : 1;
    const yaw = yawTo(-TULIP_AXIS_Z * cs + TULIP_AXIS_X * sn, TULIP_AXIS_X * cs + TULIP_AXIS_Z * sn);
    const occupancy = Math.min(0.86, 0.45 + detail * 0.38);
    const flowers = mulberry32((seed ^ 0xfa10e5) >>> 0);
    // O campo de tulipas não tem parcelas: um ponto no meio de cada setor de lavoura faz as vezes de uma, para os detalhes vivos
    // (`Theme.details`) porem o lavrador, o espantalho e os cestos da colheita entre os canteiros.
    for (let i = 0; i < 6; i++) {
      if (edges[i] !== T.Field) continue;
      const [mx, mz] = edgeMid(i);
      fieldSpots.push([mx * TULIP_SPOT, mz * TULIP_SPOT, 0.07, -1]);
    }
    for (let band = Math.floor((u0 - reach) / TULIP_PITCH); band * TULIP_PITCH < u0 + reach; band++) {
      const color = tc(tulips.colors[tulipBandColor(band) % tulips.colors.length]);
      for (let i = 0; i < TULIP_ROWS; i++) {
        const row = 0.5 + (i - (TULIP_ROWS - 1) / 2) * TULIP_ROW_PITCH;
        const stagger = i % 2 ? 0 : 0.5;
        for (let k = Math.floor((v0 - reach) / TULIP_CLUSTER_PITCH); k * TULIP_CLUSTER_PITCH < v0 + reach; k++) {
          const u = (band + row) * TULIP_PITCH - u0 + (flowers() - 0.5) * 0.014;
          const v = (k + stagger) * TULIP_CLUSTER_PITCH - v0 + (flowers() - 0.5) * 0.021;
          let wx = u * TULIP_AXIS_X - v * TULIP_AXIS_Z;
          let wz = u * TULIP_AXIS_Z + v * TULIP_AXIS_X;
          if (pose.inverse) {
            const [x, z] = pose.inverse(pose.x + wx, pose.z + wz);
            wx = x - pose.x;
            wz = z - pose.z;
          }
          const x = wx * cs + wz * sn, z = wz * cs - wx * sn;
          const sector = sectorAt(x, z);
          if (edges[sector] !== T.Field || edgeDist(sector, x, z) < 0.017 || clear(x, z) < 0.065 || !free(x, z, 0.05)) continue;
          // No campo grande (`lavouraCells`), as flores vão até onde o chão está pintado de lavoura. O contorno das parcelas afunda num V no
          // miolo da peça mista: até 29/12/2026 um terço da faixa pintada ficava sem planta ali.
          if (lavCells && !lavCells.some((list) => list.some((c) => insidePoly(x, z, c.pts))) && groundAt(x, z).s[2] < 0.6) continue;
          if (flowers() > occupancy) continue;
          const turn = yaw + randRange(flowers, -0.22, 0.22);
          const scale = randRange(flowers, 0.87, 1.07);
          const tint = vary(flowers, color, 0.08);
          const size = scale * (0.8 + tulipStage * 0.1);
          // No canteiro ainda sem encaixe, uma em cada três já abriu (menor): o campo novo tem cor, e os encaixes o enchem.
          const bud = tulipStage === 0 && (k + i) % 3 === 0;
          D(tulipStage === 0 && !bud ? `crop:${tulips.style}-shoot` : `crop:${tulips.style}`, x, 0, z, turn, bud ? [size * 0.85, scale * 0.8, size * 0.85] : [size, scale, size], tint);
        }
      }
    }
  }

  // Chão de mata sob cada árvore: terra escura que assenta a copa no chão (Dorfromantik).
  // Encostas: o disco é um leque que o `drape` divide uma vez só e levanta pelo maior desvio. Onde o chão curva sob ele (a ponta de
  // terra que entra no lago), a placa chapada ficava em parte no ar e em parte enterrada, e de lado lia como uma lâmina escura (as
  // lascas da Guanabara, semente 2). O disco encolhe até o chão sob cada triângulo ficar a poucos milímetros do plano dele; se nem
  // assim couber, a árvore fica sem o disco (uns 3% dos discos, todos em encosta curva).
  const discFit = (x: number, z: number, r: number, seg: number) => {
    if (!hillSurf) return r;
    const hs = hillSurf;
    const fits = (r: number) => {
      const y0 = hs.at(x, z);
      for (let k = 0; k < seg; k++) {
        const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
        const x1 = x + Math.cos(a0) * r, z1 = z + Math.sin(a0) * r, x2 = x + Math.cos(a1) * r, z2 = z + Math.sin(a1) * r;
        const y1 = hs.at(x1, z1), y2 = hs.at(x2, z2);
        for (const [w1, w2] of DISC_PROBE) {
          const w0 = 1 - w1 - w2;
          if (Math.abs(hs.at(w0 * x + w1 * x1 + w2 * x2, w0 * z + w1 * z1 + w2 * z2) - (w0 * y0 + w1 * y1 + w2 * y2)) > DISC_TOL) return false;
        }
      }
      return true;
    };
    for (let k = 0; k < 4; k++, r *= 0.75) if (fits(r)) return r;
    return 0;
  };
  if (trees.length) {
    const floor = tc(theme.ground[T.Forest]).clone().lerp(tc(theme.trunk), 0.35).multiplyScalar(0.62);
    const wide = FOREST_FLOOR;
    // Discos maiores que a copa de baixo: com a mata mais cheia eles se unem num chão escuro contínuo. Cada um esmaece até o chão que
    // está ali (cor e terreno), senão a árvore solta no prado ou na franja leva uma placa escura de borda reta.
    for (const [x, z, s] of trees) {
      const r = discFit(x, z, 0.1 * s * wide, FLOOR_SEG);
      if (!r) continue;
      const rim = Array.from({ length: FLOOR_SEG }, (_, k) => {
        const a = (k / FLOOR_SEG) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        return { p: [px, 0.0025, pz] as V3, ...groundAt(px, pz) };
      });
      rim.forEach((v, k) => {
        const w = rim[(k + 1) % FLOOR_SEG];
        g.tri([x, 0.0025, z], v.p, w.p, floor, v.c, w.c, UP, FLOOR_SPLAT, v.s, w.s);
      });
    }
  }

  // Centro: segue o terreno dominante, quando não há rio, estrada ou marco.
  if (clear(0, 0) > 0.08) {
    const count = new Map<T, number>();
    for (const e of edges) count.set(e, (count.get(e) ?? 0) + 1);
    const [top, n] = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
    if (n >= 3 && top === T.Forest && free(0, 0, 0.09)) addTree((rng() - 0.5) * 0.05, (rng() - 0.5) * 0.05);
  }

  // Na neve a rua leva a cor azulada do caminho pisado; num largo inteiro ela lia como poça, à noite sobretudo: a praça fica mais clara e menos azul.
  const plazaColor = () => {
    const c = tc(theme.ground[T.Village]).clone().lerp(tc(theme.roadBed), 0.35).multiplyScalar(0.92), k = theme.villageGround?.tread ?? 0;
    return k ? c.multiply(new THREE.Color(1 + 0.5 * k, 1 + 0.36 * k, 1 + 0.16 * k)) : c;
  };
  // Praça de terra batida sob o Centro da vila, com o peso das ruas (0,99): sem ele o quintal verde do chão da vila passava por cima dela,
  // e a rua que chega à praça acabava num corte reto.
  if (opts.center) {
    const c = plazaColor();
    // Beira pisada, sem compasso: o raio oscila só para dentro, então nada do que se apoia em `plazaR` fica de fora.
    const rim = (k: number): V3 => {
      const a = (k / 30) * Math.PI * 2, r = plazaR * (0.975 + 0.017 * Math.sin(3 * a + seed) + 0.008 * Math.sin(7 * a - seed));
      return [Math.cos(a) * r, 0.004, Math.sin(a) * r];
    };
    for (let k = 0; k < 30; k++) g.tri([0, 0.004, 0], rim(k), rim((k + 1) % 30), c, c, c, UP, [0, 0, 0, 0.99]);
  }

  // --- Vida na vila: lotes de terra batida sob as casas, uma rua clara do meio de cada borda de
  // vila até o centro (ela emenda com a da peça vizinha) e, com vila em 3 ou mais bordas, uma
  // pracinha com poço onde as ruas se encontram. Sem sorteio: sai das posições das casas.
  const accessLanes: VillageLane[] = [];
  const streets: V2[][] = [];
  /**
   * As ruas como desenhadas, em faixas de `g.pos`: a banca não pisa nelas e, no miolo com adro, o chão em patamares as recorta (`Buf.lay`).
   */
  const laneSpans: [number, number][] = [];
  if (vSectors.length) {
    const vg = tc(theme.ground[T.Village]);
    // A terra sob as casas (A6): mais perto do chão claro da vila, para a vila não ler mais escura que o campo de dia.
    const dirt = coreBase ? vg.clone().lerp(tc(theme.roadBed), 0.45).multiplyScalar(0.8) : vg.clone().lerp(tc(theme.roadBed), 0.3).multiplyScalar(0.9);
    // Rua e pracinha bem mais claras que o chão da vila: é a malha que faz as casas lerem em quarteirões.
    // Em quadra a rua puxa para a terra batida das estradas do tema (mais escura e mais quente que o chão claro da vila): a
    // malha de ruas se lê também onde o chão da vila já é claro (Brasil, Egito), e não só no tom branco de antes.
    const trail = rowBase ? vg.clone().lerp(tc(theme.roadBed), 0.25).lerp(WHITE, 0.38) : vg.clone().lerp(tc(theme.roadBed), 0.62).multiplyScalar(0.94);
    const VILLAGE: Splat = [0, 0, 0, 1];
    const plaza = !opts.center && vSectors.length >= 3 && clear(0, 0) > 0.14 && free(0, 0, 0.12);
    // Trechos da rua que não pisam em rio, estrada nem construção reservada.
    // A reserva do adro e a da praça do Centro barram construções, mas deixam passar o piso da rua.
    const open = (x: number, z: number) => clear(x, z) > 0.035 && reserved.every(r => r === court || r === centerSpot || (r[0] - x) ** 2 + (r[1] - z) ** 2 > r[2] * r[2] * 0.8);
    // Centro pisado, margens que se perdem na terra. Nas soleiras a passagem
    // afunila e os alargamentos acompanham os encontros, sem um círculo por rua.
    // Vila pura com peso 0,99 distingue o chão pisado na costura de cor (materials.ts).
    const LANE: Splat = [0, 0, 0, 0.99];
    const worn = trail.clone().lerp(tc(theme.roadBed), 0.4).multiplyScalar(0.62);
    const verge = vg.clone().lerp(worn, 0.025);
    const phase = mulberry32(seed ^ 0x52554153)() * Math.PI * 2;
    const laneOpen = (x: number, z: number, hw: number) =>
      open(x, z) && (!field || field.e(x, z) >= hw * 1.7 + (shape.lake ? BANK_EXTRA : 0));
    const lane = (pts: V2[], hw: number, mouth = false, doorstep = false, courtEnd?: 'front' | 'side', into?: THREE.Color) => {
      const n = pts.length - 1;
      let prev: V3[] | undefined;
      let lastTone = worn, lastSide = verge;
      const from = g.pos.length;
      // Onde a rua encontra uma barreira, a faixa de terra se desfaz aos poucos.
      const pass = pts.map(([x, z]) => laneOpen(x, z, hw));
      for (let k = 0; k <= n; k++) {
        const [x, z] = pts[k];
        if (!pass[k]) { prev = undefined; continue; }
        const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n, k + 1)];
        const u = b[0] - a[0], v = b[1] - a[1], len = Math.hypot(u, v);
        if (len < 1e-6) continue;
        const t = k / n;
        // Os dois acostamentos se desgastam em ritmos distintos. Nas divisas
        // o desvio zera, qualquer que seja a semente e o giro da peça vizinha.
        const interior = 4 * t * (1 - t);
        const broken = (k > 0 && !pass[k - 1]) || (k < n && !pass[k + 1]);
        const shoulder = Math.sin(13 * x - 9 * z + phase) * interior;
        const wear = Math.cos(17 * z + 6 * x - phase) * interior;
        // A rua se alarga diante da porta e perde a marca de passagem no
        // largo. Nas laterais o fim da trilha se estreita junto à fachada.
        const fan = courtEnd === 'front' ? Math.sin(t ** 2 * Math.PI * 0.78) : 0;
        const fade = courtEnd === 'side' ? t ** 3 : courtEnd === 'front' ? t ** 5 : 0;
        const extra = adro && courtEnd === 'front' ? 0.05 * Math.sin(Math.PI * t) ** 2 : 0;
        const width = extra + hw * (1.28 + (mouth ? 0.62 * t ** 3 : 0) + fan + 0.15 * wear) * (broken ? 0.6 : courtEnd === 'side' ? 1 - fade * 0.6 : 1);
        const tone = broken ? verge.clone() : worn.clone().lerp(verge, Math.max(fade, courtReady && !doorstep ? 0.84 * ((1 - t) ** 6 + t ** 6) : 0, (doorstep ? 0.28 + 0.5 * t ** 3 : 0.09) + 0.08 * wear));
        // Na praça do Centro a rua toma aos poucos a cor dela, sem ponta à vista.
        const melt = into ? smooth(0.55, 1, t) : 0;
        const side0 = melt ? verge.clone().lerp(into!, melt) : verge;
        if (melt) tone.lerp(into!, melt);
        const side = (d: number): V3 => {
          const px = x - v * d / len, pz = z + u * d / len;
          return [px, rampY(px, pz) + LANE_LIFT, pz];
        };
        const next = [side(width * (1 + 0.18 * shoulder)), side(0), side(-width * (1 - 0.18 * shoulder))];
        if (prev) {
          g.quad(prev[0], prev[1], next[1], next[0], lastSide, lastTone, tone, side0, UP, LANE);
          g.quad(prev[1], prev[2], next[2], next[1], lastTone, lastSide, side0, tone, UP, LANE);
        }
        prev = next;
        lastTone = tone;
        lastSide = side0;
      }
      laneSpans.push([from, g.pos.length]);
      if (hill && !hasSec) {
        for (let k = 0; k < n; k += 5) accessLanes.push({ from: pts[k], to: pts[Math.min(n, k + 5)], halfWidth: hw * 0.8 });
      }
    };
    // Usa o terreno da peça na mão, estável quando uma vizinha altera a encosta.
    const level = (x: number, z: number) => hand ? hillHeight(hand, x, z) : 0;
    const route = (axis: V2[], room = 0.105) => {
      const h0 = level(...axis[0]), dh = level(...axis[axis.length - 1]) - h0;
      return villagePath(axis, rows ? 0.032 : room, (x, z, t) => {
        let score = (level(x, z) - h0 - t * dh) ** 2 * 2;
        for (const h of houses) {
          const d2 = (x - h.x) ** 2 + (z - h.z) ** 2;
          score += Math.max(0, (0.1 + houseR(h.s)) ** 2 - d2);
        }
        for (const r of reserved) if (r !== court && r !== centerSpot) score += Math.max(0, (r[2] + 0.046) ** 2 - (x - r[0]) ** 2 - (z - r[1]) ** 2);
        return score;
      });
    };
    const through = !courtReady && !opts.center && !markR && vSectors.length === 2 && !rows && !field && !road.paths.length;
    const junction = !through && !rowBase && !plaza && !opts.center && vSectors.length >= 2 && open(0, 0) && free(0, 0, 0.06);
    if (through) {
      // Duas saídas fazem uma rua só. Arredonda o encontro dentro do espaço livre entre as fachadas.
      const [i, j] = vSectors, a = edgeMid(i), b = edgeMid(j);
      const p: V2 = [a[0] * 0.34, a[1] * 0.34], q: V2 = [b[0] * 0.34, b[1] * 0.34];
      const tight = Math.abs(i - j) === 1 || Math.abs(i - j) === 5;
      const path = route([...line(a, p, 7).slice(0, -1), ...villageTurn(p, q), ...line(q, b, 7).slice(1)], tight ? 0.055 : 0.105);
      lane(path, ROW_LANE);
      streets[i] = path.slice(0, 11);
      streets[j] = path.slice(10).reverse();
    }
    if (alpine) {
      for (const [i, pts] of alpine.streets.entries()) if (pts) lane(streets[i] = pts.flatMap((p, k): V2[] => k ? line(pts[k - 1], p, Math.max(1, Math.ceil(Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]) / 0.05))).slice(1) : [p]), ROW_LANE, false, false, 'side');
      accessLanes.length = 0;
      // O largo é a própria rua que se alarga: pisado no meio, desfeito na terra em volta.
      for (const [x, z, r] of alpine.plazas) for (let k = 0; k < 14; k++) {
        const [a, b] = [k, k + 1].map((n): V3 => {
          const t = (n % 14) * Math.PI / 7, d = r * (1.25 + 0.12 * Math.sin(3 * t + phase)), px = x + Math.cos(t) * d, pz = z + Math.sin(t) * d;
          return [px, rampY(px, pz) + LANE_LIFT * 0.9, pz];
        });
        g.tri([x, rampY(x, z) + LANE_LIFT * 0.9, z], a, b, worn.clone().lerp(verge, 0.2), verge, verge, UP, LANE);
      }
    }
    for (const i of vSectors) {
      if (streets[i]) continue;
      const [mx, mz] = edgeMid(i);
      const l = Math.hypot(mx, mz) || 1;
      const end = plaza ? 0.14 : junction ? 0.075 : opts.center ? plazaR * 0.8 : vSectors.length >= 2 || houses.some((h) => h.sector === i) ? 0 : 0.25;
      const lateral = court && i !== entrySide && markR + 0.14 < l;
      const stop = lateral ? markR + 0.065 : i === entrySide ? markR + 0.01 : end;
      let axis = line([mx, mz], [(mx / l) * stop, (mz / l) * stop], 10);
      if (lateral && court) {
        // Prefere o lado da entrada. Se houver casa ou obstáculo, experimenta
        // o outro lado antes de manter o acesso curto.
        const sign = mx * court[1] - mz * court[0] > 0 ? 1 : -1;
        const turn = sign * Math.min(0.55, 0.22 / stop, (l - stop) / stop);
        for (const a of [turn, -turn]) {
          const path = courtApproach([mx, mz], stop, a);
          if (path.some(([x, z]) => !open(x, z) || houses.some(h => (h.x - x) ** 2 + (h.z - z) ** 2 < (houseR(h.s) + 0.04) ** 2) ||
            movedRoofs.some((h) => !separateLots(h, roofLot(x, z, 0, 0.01, 0.01))))) continue;
          axis = path;
          break;
        }
      }
      if (hillside && i === entrySide && stop < l) {
        for (const strength of [1, -1, 0.5, -0.5]) {
          const curved = axis.map(([x, z], k): V2 => {
            const sway = strength * hillsideSway(k / (axis.length - 1));
            return [x - mz / l * sway, z + mx / l * sway];
          });
          if (curved.slice(1, -1).some(([x, z]) => clear(x, z) <= 0.035 || homeGap(x, z) <= ROW_LANE * 0.65)) continue;
          axis = curved;
          break;
        }
      }
      // Na vila alpina quem ficou em cima continua onde estava: a rua que menos se aperta entre essas casas e menos desce arrimo.
      const narrow = (pts: V2[]) => pts.reduce((a, [x, z], k) => {
        const [u, v] = pts[Math.max(0, k - 1)], run = Math.hypot(x - u, z - v), drop = hill!.at(x, z) - hill!.at(u, v);
        return a + Math.max(0, ROW_LANE - homeGap(x, z)) + 4 * Math.max(0, Math.abs(drop) - 0.45 * run);
      }, 0);
      streets[i] = alpine ? [0.55, -0.55, 0.3, -0.3, 0].map((a) => courtApproach([mx, mz], stop, a)).flatMap((p) => [p, route(p, 0.06)]).concat([route(axis, 0.105)]).reduce((a, b) => (narrow(b) < narrow(a) - 1e-3 ? b : a)) : courtReady ? line([mx, mz], [mx * 0.15, mz * 0.15], 14).map(([x, z], k) => {
        const shift = i === gateSide ? 0 : 0.024 * Math.sin(Math.PI * k / 14) ** 2;
        return [x - mz * shift, z + mx * shift] as V2;
      }) : adro && i === entrySide ? line([mx, mz], adro.at(markR + 0.015, 0), 24) : route(axis, lateral ? 0.038 : 0.105);
      lane(streets[i], rowBase ? 0.036 : ROW_LANE, plaza || i === entrySide, false, i === entrySide ? 'front' : lateral ? 'side' : undefined, opts.center ? plazaColor() : undefined);
    }
    // Lajes gastas no leito já traçado. Os polígonos de Voronoi têm tamanhos e
    // inclinações diferentes. O mesmo drape da rua ajusta cada vértice ao relevo.
    if (courtReady && theme.tuffCourts) for (const i of vSectors) {
      const pts = streets[i];
      const dist = [0];
      for (let j = 1; j < pts.length; j++) dist.push(dist[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
      const len = dist[dist.length - 1], stoneR = mulberry32(seed ^ (i + 1) * 0x552dd);
      const along = (u: number, v: number): V2 => {
        let j = 1;
        while (j < pts.length - 1 && dist[j] < u) j++;
        const dx = pts[j][0] - pts[j - 1][0], dz = pts[j][1] - pts[j - 1][1], span = dist[j] - dist[j - 1] || 1;
        return [pts[j - 1][0] + ((u - dist[j - 1]) * dx - v * dz) / span, pts[j - 1][1] + ((u - dist[j - 1]) * dz + v * dx) / span];
      };
      const sites: V2[] = [];
      for (let u = 0.017; u < len - 0.012; u += 0.028 + 0.018 * stoneR()) {
        const offset = (stoneR() - 0.5) * 0.046;
        sites.push([u, offset]);
        if (stoneR() < 0.71) sites.push([u + 0.009 + 0.015 * stoneR(), (offset < 0 ? 1 : -1) * (0.025 + 0.013 * stoneR())]);
      }
      for (const [u, v] of sites) {
        const fade = Math.max(0, Math.min(1, (len - u) / 0.125, u / 0.115));
        const hw = 0.029 + 0.008 * fade + 0.006 * stoneR();
        const left = hw + 0.012 * fade * Math.sin(37 * u + phase), right = hw + 0.012 * fade * Math.cos(27 * u - phase);
        let poly: V2[] = [[0.001, -left], [len - 0.015, -left], [len - 0.015, right], [0.001, right]];
        for (const [a, b] of sites) {
          if ((a === u && b === v) || Math.abs(a - u) > 0.15) continue;
          const edge = ([m, n]: V2) => (m - (u + a) / 2) * (a - u) + (n - (v + b) / 2) * (b - v);
          const next: V2[] = [];
          for (let k = 0; k < poly.length; k++) {
            const p = poly[k], q = poly[(k + 1) % poly.length], l = edge(p), r = edge(q);
            if (l <= 0) next.push(p);
            if ((l < 0) !== (r < 0)) {
              const f = l / (l - r);
              next.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
            }
          }
          poly = next;
        }
        if (poly.length < 3) continue;
        const shrink = 0.52 + 0.26 * fade + 0.16 * stoneR();
        const tone = worn.clone().lerp(tc(theme.tuffCourts.stone), (0.14 + 0.16 * stoneR()) * (0.2 + 0.8 * fade));
        const stones = poly.map(([a, b]): V3 => {
          const [x, z] = along(u + (a - u) * shrink, v + (b - v) * shrink);
          return [x, rampY(x, z) + 0.0068, z];
        });
        if (stones.some(([x, , z]) => !inHex(x, z, 0.0003) || homeGap(x, z) < 0.018 || !open(x, z) || Math.hypot(x, z) < 0.118)) continue;
        for (let k = 2; k < stones.length; k++) g.tri(stones[0], stones[k - 1], stones[k], tone, tone, tone, UP, LANE);
      }
    }
    // Largo: duas ou mais ruas de vila se encontram no meio da peça sem pracinha (a pracinha pede 3 bordas).
    if (junction) disc(g, 0, 0, 0.1, 0.0046, trail, 12, VILLAGE);
    for (const h of houses) {
      disc(g, h.x, h.z, 0.075 * h.s, 0.004, dirt, 8, VILLAGE);
      if (h.door) {
        // O ramal sai na direção da fachada antes de dobrar para a rua.
        // Na fileira a ligação original acompanha a linha contínua das soleiras.
        const hw = 0.024;
        if (!h.front) {
          const axis = streets[h.sector];
          const end = nearestOnPaths(...h.door, [{ pts: axis, hw: 0 }]).p;
          lane(bezier([h.x, h.z], h.door, end, 5), hw, true, true);
          continue;
        }
        const start = h.front;
        const dx = start[0] - h.x, dz = start[1] - h.z, depth = Math.hypot(dx, dz);
        // A frente do kit muda com a era: prolongue o piso sob a casa para alcançar a porta recuada.
        const inset: V2 = [start[0] - dx * 0.65, start[1] - dz * 0.65];
        const sill: V2 = [(inset[0] + start[0]) * 0.5, (inset[1] + start[1]) * 0.5];
        if (!laneOpen(...inset, hw) || !laneOpen(...sill, hw)) continue;
        let path: V2[] | undefined, best = Infinity;
        // Só ligue a um trecho pavimentado da rua. A aproximação à soleira não volta para dentro da casa. Quem recuou pode estar mais perto da
        // rua de outra borda, ou um pouco mais longe da sua: procura em todas, sem passar por dentro das vizinhas.
        const reach = h.moved ? 0.6 : 0.45;
        for (const axis of h.moved ? streets : [streets[h.sector]]) {
          if (!axis) continue;
          for (let k = 1; k < axis.length; k++) {
            const segment = [axis[k - 1], axis[k]];
            if (!segment.every(([x, z]) => laneOpen(x, z, ROW_LANE))) continue;
            const end = nearestOnPaths(...(h.moved ? start : h.door), [{ pts: segment, hw: 0 }]).p;
            const distance = Math.hypot(end[0] - start[0], end[1] - start[1]);
            if (distance < 1e-5 || distance >= best || distance > reach) continue;
            if ((end[0] - start[0]) * dx + (end[1] - start[1]) * dz < -0.02 * depth) continue;
            const lead = Math.min(0.08, distance * 0.85);
            const bend: V2 = [start[0] + dx * lead / depth, start[1] + dz * lead / depth];
            const candidate = bezier(start, bend, end, 5);
            if (!candidate.every(([x, z], n) => laneOpen(x, z, hw) && (!h.moved || !n || homeGap(x, z) > 0))) continue;
            path = candidate;
            best = distance;
          }
        }
        if (path) lane([inset, sill, ...path], hw, true, true);
      }
    }
    if (!yardBase) {
      const yr = mulberry32((seed ^ YARD_SEED) >>> 0);
      // Grama cuidada: o prado puxado para o verde das moitas (no cerrado do Brasil o prado é ocre e o quintal sumia).
      const lawn = tc(theme.ground[T.Grass]).clone().lerp(tc(theme.bush[0]), 0.5);
      const stoneC = tc(theme.rock).clone().lerp(vg, 0.35);
      const GRASS: Splat = [1, 0, 0, 0];
      for (const h of houses) {
        if (h.sector < 0) continue;
        const [mx, mz] = edgeMid(h.sector);
        const l = Math.hypot(mx, mz) || 1, ux = mx / l, uz = mz / l;
        // Lado da casa em relação à rua (que vai do meio da borda ao centro): o quintal fica do lado de fora.
        const side = Math.sign(-uz * h.x + ux * h.z) || 1, nx = -uz * side, nz = ux * side;
        const rad = 0.085 + yr() * 0.035, along = (yr() - 0.5) * 0.06;
        const gap = houseR(h.s) + rad * 0.6;
        const px = h.x + nx * gap + ux * along, pz = h.z + nz * gap + uz * along;
        if (!free(px, pz, rad * 0.6) || clear(px, pz) < rad + 0.01 || Math.hypot(px, pz) > INR - rad - 0.03) continue;
        if (houses.some((o) => o !== h && Math.hypot(o.x - px, o.z - pz) < houseR(o.s) + rad * 0.7)) continue;
        disc(g, px, pz, rad, 0.0042, vary(yr, lawn, 0.04), 10, GRASS);
        taken.push([px, pz]);
        scatter(3, Math.max(1, Math.round(3 * detail)), 0x670159 ^ Math.round(h.x * 1e4) ^ Math.round(h.z * 1e6), yr, (r, emit) => {
          const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad * 0.8;
          const turn = r() * 6, scale = randRange(r, 0.8, 1.2), color = vary(r, tc(pick(r, theme.grass)), 0.06);
          if (emit) D('grass', px + Math.cos(a) * d, 0, pz + Math.sin(a) * d, turn, scale, color);
        });
        const roll = yr();
        if (roll < 0.45) {
          // Canteiro de flores.
          const c = tc(pick(yr, theme.flowers));
          for (let f = 0; f < 4; f++) D('flower', px + (yr() - 0.5) * rad, 0, pz + (yr() - 0.5) * rad, 0, 1, c);
        } else if (roll < 0.8) {
          // Horta: arbustos baixos em fila.
          for (let b = -1; b <= 1; b++) D('bush', px + ux * b * rad * 0.45, 0, pz + uz * b * rad * 0.45, yr() * 6, 0.55 + yr() * 0.2, vary(yr, tc(pick(yr, theme.bush)), 0.05));
        }
        // Mureta na divisa de fora (paralela à rua) e num dos lados.
        const wx = px + nx * rad * 0.95, wz = pz + nz * rad * 0.95;
        D('mureta', wx, 0, wz, yawTo(ux, uz), [(rad * 2) / MURETA_LEN, 1, 1], vary(yr, stoneC, 0.05));
        if (yr() < 0.6) {
          const e = yr() < 0.5 ? 1 : -1;
          D('mureta', px + ux * e * rad * 0.95, 0, pz + uz * e * rad * 0.95, yawTo(nx, nz), [(rad * 1.6) / MURETA_LEN, 1, 1], vary(yr, stoneC, 0.05));
        }
      }
    }
    // Contenção ocasional: um muro curto de pedra seca ao pé do degrau que a encosta de verdade (`hill`, com as vizinhas) faz em volta do adro.
    // Acompanha a curva de nível e fica longe de ruas, portas, casas e plantas; sem lugar, não sai. O chão refeito por uma vizinha refaz a
    // peça, então o muro segue a encosta.
    if (hillside && hill && !hasWater && !road.paths.length) {
      const stone = tc(theme.rock).clone().lerp(vg, 0.35);
      const occupied = decos.filter((o) => !/^(grass|flower|wall:|roof:)/.test(o.key));
      const foot = Array.from({ length: 72 }, (_, k): [number, number, number, number] | undefined => {
        const u = Math.cos((k * Math.PI) / 36), v = Math.sin((k * Math.PI) / 36);
        let drop = 0, r = 0;
        for (let d = 0.34; d < 0.7; d += 0.02) {
          const fall = hill.at(u * d, v * d) + rampY(u * d, v * d) - hill.at(u * (d + 0.08), v * (d + 0.08)) - rampY(u * (d + 0.08), v * (d + 0.08));
          if (Math.abs(fall) > Math.abs(drop)) [drop, r] = [fall, fall > 0 ? d + 0.08 : d];
        }
        const x = u * r, z = v * r;
        return Math.abs(drop) < hillside.retainRise || r > 0.74 || !open(x, z) || homeGap(x, z) < 0.04 || occupied.some((o) => Math.hypot(o.x - x, o.z - z) < 0.07) ||
          houses.some((h) => h.door && Math.hypot(h.door[0] - x, h.door[1] - z) < 0.1) || streets.some((s) => s?.some(([a, b]) => Math.hypot(a - x, b - z) < 0.075)) ? undefined : [x, z, drop, r];
      });
      let run: [number, number, number, number][] = [], best = run;
      for (let k = 0; k < 144; k++) {
        const f = foot[k % 72], last = run[run.length - 1];
        if (f && last && Math.abs(f[3] - last[3]) < 0.045 && f[2] * last[2] > 0 && run.length < 7) run.push(f);
        else run = f ? [f] : [];
        if (run.length > best.length) best = [...run];
      }
      for (let k = 0; best.length > 2 && k + 1 < best.length; k++) {
        const [x0, z0, rise] = best[k], [x1, z1] = best[k + 1], dx = x1 - x0, dz = z1 - z0;
        // Uma fiada por palmo de degrau; as pontas ficam uma fiada abaixo.
        const rows = Math.max(1, Math.min(4, Math.round(Math.abs(rise) / 0.024)) - (k === 0 || k + 2 === best.length ? 1 : 0));
        for (let n = 0; n < rows; n++) D('mureta', (x0 + x1) / 2, 0.001 + n * 0.019, (z0 + z1) / 2, yawTo(dx, dz) + n * Math.PI, [Math.hypot(dx, dz) / MURETA_LEN, 1, 1.15 - 0.08 * n], stone);
      }
    }
    if (plaza) {
      disc(g, 0, 0, 0.17, 0.005, trail, 16, VILLAGE);
      D(epochKey('well', EPOCH_PLAZA), 0, 0, 0, rng() * 6, 1.15, WHITE);
      taken.push([0, 0]);
    }
  }

  // --- Paisagem trabalhada: jazidas (mina, quando a vila encosta nelas dentro da peça) e
  // arbustos de frutas no prado. Gerador à parte e por último, para não mexer no resto da peça.
  if (theme.ore || theme.berry) {
    const r2 = mulberry32((seed ^ 0x7e57a11) >>> 0);
    for (let i = 0; i < 6; i++) {
      if (edges[i] !== T.Grass) continue;
      const oreRoll = r2(), berryRoll = r2();
      const p = samplePoint(r2, i, 0.16, 0.12);
      if (theme.ore && oreRoll < theme.ore.chance && p && free(p[0], p[1], 0.1) && clear(p[0], p[1]) > 0.08) {
        const mine = edges[(i + 1) % 6] === T.Village || edges[(i + 5) % 6] === T.Village;
        D(mine ? 'mine' : 'ore', p[0], 0, p[1], r2() * Math.PI * 2, mine ? 1.5 : 1.3, tc(theme.ore.color));
        taken.push(p);
        continue;
      }
      const b = samplePoint(r2, i, 0.12, 0.08);
      if (theme.berry && berryRoll < BERRY_CHANCE && b && free(b[0], b[1], 0.07) && clear(b[0], b[1]) > 0.05) {
        // A moita do tema com os cachos por cima (`berryClusters`): a folhagem é a das outras moitas, também de perto.
        const ry = r2() * Math.PI * 2, sc = randRange(r2, 1.1, 1.5);
        D(fruitBush(theme), b[0], 0, b[1], ry, sc, tc(theme.bush[0]));
        D('berry', b[0], 0, b[1], ry, sc, tc(theme.berry));
        taken.push(b);
      }
    }
  }

  // --- Fauna do tema (Theme.fauna): uma espécie por lugar (prado, mata, campo, beira ou água), sorteada
  // por um gerador à parte e por último, como a paisagem trabalhada. Temas sem `fauna` não gastam nada.
  if (theme.fauna?.length) {
    const fr2 = mulberry32((seed ^ 0xfa07a) >>> 0);
    const sectorsOf = (t: T) => [0, 1, 2, 3, 4, 5].filter((i) => edges[i] === t);
    for (const where of ['prado', 'floresta', 'campo', 'margem', 'agua'] as const) {
      const specs = theme.fauna.filter((f) => (f.where ?? 'prado') === where);
      if (!specs.length) continue;
      const chance = Math.max(...specs.map((f) => f.chance ?? 0.25));
      const roll = fr2(), count = 1 + (fr2() < 0.4 ? 1 : 0);
      const spec = weighted(fr2, specs.map((f) => [f, f.weight] as const));
      if (roll >= chance) continue;
      // Um ponto livre do lugar: setor do terreno (prado, mata, campo), faixa logo fora da água (margem) ou água funda.
      let at: V2 | null = null;
      for (let tries = 0; tries < 24 && !at; tries++) {
        let p: V2 | null = null;
        if (where === 'margem' || where === 'agua') {
          if (!field) break;
          const x = (fr2() - 0.5) * 2, z = (fr2() - 0.5) * 2;
          const d = field.e(x, z);
          if (Math.hypot(x, z) > INR - 0.12) continue;
          if (where === 'margem' ? d > 0.012 && d < 0.05 : d < -0.08) p = [x, z];
        } else {
          const secs = sectorsOf(where === 'prado' ? T.Grass : where === 'floresta' ? T.Forest : T.Field);
          if (secs.length) p = samplePoint(fr2, secs[Math.floor(fr2() * secs.length)], 0.18, 0.14);
          if (p && !(free(p[0], p[1], 0.08) && clear(p[0], p[1]) > 0.06)) p = null;
        }
        at = p;
      }
      if (!at) continue;
      for (let a = 0; a < count; a++) {
        const x = at[0] + (fr2() - 0.5) * 0.06, z = at[1] + (fr2() - 0.5) * 0.06;
        const c = vary(fr2, tc(pick(fr2, spec.colors)), 0.05);
        D(`fauna:${spec.kind}`, x, where === 'agua' ? WATER_Y - 0.008 : 0, z, fr2() * 6, randRange(fr2, 0.9, 1.15), c, 'wander');
        if (spec.time) decos[decos.length - 1].when = spec.time;
      }
      taken.push(at);
    }
  }

  // --- Peças de chão do prado (Theme.groundKits): tufos de 1 a 3 do kit (cupinzeiros) num setor de prado. Gerador à
  // parte e depois de tudo, como a fauna: o resto da peça não muda e os temas sem `groundKits` não gastam nada.
  if (theme.groundKits?.length) {
    const gr = mulberry32((seed ^ 0xc0b1d0) >>> 0);
    const grass = [0, 1, 2, 3, 4, 5].filter((i) => edges[i] === T.Grass);
    for (const spec of theme.groundKits) {
      const roll = gr(), sec = grass.length ? grass[Math.floor(gr() * grass.length)] : -1;
      if (sec < 0 || roll >= spec.chance * Math.min(1, grass.length / 2 + 0.3)) continue;
      const p = samplePoint(gr, sec, 0.16, 0.12);
      if (!p || !(free(p[0], p[1], 0.07) && clear(p[0], p[1]) > 0.05)) continue;
      const [lo, hi] = spec.count ?? [1, 3];
      for (let n = randInt(gr, lo, hi); n > 0; n--) {
        const x = p[0] + (gr() - 0.5) * 0.1, z = p[1] + (gr() - 0.5) * 0.1;
        if (clear(x, z) < 0.03) continue;
        D(`ground:${spec.kit}`, x, 0, z, gr() * 6, randRange(gr, 0.75, 1.3), vary(gr, tc(pick(gr, spec.colors)), 0.06));
      }
      taken.push(p);
    }
  }

  // --- Easter eggs de peça (Theme.eggs, efeito 'kit'): o kit especial num ponto livre perto do meio da peça.
  // Quem decide é a partida (core/eggs.ts), nunca o relógio; a posição sai da semente da peça.
  /** A vista aberta na frente do segredo da beira da mata: as fileiras (`hedgerows`), plantadas depois, também a respeitam. */
  let eggView: ((x: number, z: number) => boolean) | null = null;
  // Clareira do sítio: o relicário achado no meio da mata sumia sob as copas. As fileiras, o pomar e os quintais, plantados depois, também a respeitam.
  const inGlade = (x: number, z: number) => !!siteAt && Math.hypot(x - siteAt[0], z - siteAt[1]) < SITE_GLADE;
  if (siteAt) for (let i = decos.length - 1; i >= 0; i--) if (decos[i].key.startsWith('tree:') && inGlade(decos[i].x, decos[i].z)) decos.splice(i, 1);
  if (opts.eggs?.length) {
    const er = mulberry32((seed ^ 0xe66e66) >>> 0);
    /**
     * Onde ficou o kit de cada ovo, a escala, o raio do chão que ele ocupa (0 sem `size`) e para onde olha a frente: os
     * bichos do mesmo ovo andam em volta, mais longe do kit maior, e o barco ancora ao lado da frente dele.
     */
    const kitAt = new Map<string, [number, number, number, number, number]>();
    for (const [ei, e] of opts.eggs.entries()) {
      if (e.boat) {
        // Barco do ovo: o barco do tema ancorado na água, ao lado da frente do kit do mesmo ovo (a escada do nilômetro),
        // com o casco paralelo à margem, balançando. Sem gerador: o lado sai da semente e o lugar é o primeiro, numa
        // ordem fixa, em que o casco inteiro fica na água funda e dentro da peça. Sem esse lugar, nada.
        const home = kitAt.get(e.id);
        if (!home || !field) continue;
        const [kx, kz, ks, , f] = home, ux = Math.cos(f), uz = Math.sin(f), vx = -uz, vz = ux, side = (seed >>> 11) & 1 ? 1 : -1;
        const deep = (x: number, z: number) => field.e(x, z) < -0.03 && Math.hypot(x, z) < INR - 0.06;
        let got: V2 | null = null;
        for (let k = 0; k < 10 && !got; k++)
          for (const sg of [side, -side]) {
            const t = (0.2 + k * 0.024) * ks, l = (0.1 + (k % 3) * 0.02) * ks * sg;
            const bx = kx + ux * t + vx * l, bz = kz + uz * t + vz * l;
            if (deep(bx, bz) && deep(bx + vx * EGG_HULL, bz + vz * EGG_HULL) && deep(bx - vx * EGG_HULL, bz - vz * EGG_HULL)) { got = [bx, bz]; break; }
          }
        if (got) D('moored', got[0], WATER_Y, got[1], -(f + Math.PI / 2), 1.05, WHITE, 'bob');
        continue;
      }
      if (e.life) {
        // Bichos do ovo (J5.2): gerador à parte, para não mexer no lugar dos kits. Em volta do kit do mesmo ovo, em terra
        // firme; sem kit (ou sem lugar em volta dele), num ponto livre da peça.
        const lr = mulberry32((seed ^ 0xb1c405 ^ Math.imul(ei, 0x9e3779b1)) >>> 0);
        const home = kitAt.get(e.id);
        // A cor do primeiro bicho é sorteada e os seguintes seguem a lista a partir dela: com duas cores e dois bichos
        // sai um de cada (o sorteio continua gasto por bicho, então o lugar de cada um não muda).
        const cols = e.life.colors;
        let first = -1, placed = 0;
        const coat = () => { const i = Math.floor(lr() * cols.length); if (first < 0) first = i; return cols[(first + placed++) % cols.length]; };
        for (let a = 0; a < e.life.n; a++) {
          let p: V2 | null = null;
          for (let tries = 0; tries < 24 && !p; tries++) {
            const ang = lr() * Math.PI * 2, far = lr(), rr = home ? (home[3] ? home[3] + 0.035 + far * 0.07 : (0.13 + far * 0.09) * (0.75 + 0.25 * home[2])) : Math.sqrt(far) * 0.5;
            const x = (home?.[0] ?? 0) + Math.cos(ang) * rr, z = (home?.[1] ?? 0) + Math.sin(ang) * rr;
            if (Math.hypot(x, z) < INR - 0.1 && clear(x, z) > 0.04 && free(x, z, 0.05)) p = [x, z];
          }
          if (!p) continue;
          D(`fauna:${e.life.animal}`, p[0], 0, p[1], lr() * 6, randRange(lr, 1.05, 1.3), vary(lr, tc(coat()), 0.05), 'wander');
          if (e.life.time) decos[decos.length - 1].when = e.life.time;
          taken.push(p);
        }
        continue;
      }
      if (!e.kit) continue;
      // O rastro é desenhado junto do kit a que ele chega (abaixo): o kit escolhe o lado e vira a frente para ele.
      if (e.trail) continue;
      // Monumento (`size`): o raio de chão que o kit pede. Vale o ponto com mais lugar livre até esse raio, medido até a
      // água, a estrada, a borda da peça e o que é construção (as árvores e as plantas saem na clareira, abaixo).
      const big = e.size ? e.size * (e.scale ?? 1) : 0;
      // `wet`: o monumento da margem mede o lugar sem a água, que ele atravessa de propósito (a escada desce para o rio).
      const room = (x: number, z: number, wet = true) => {
        let d = wet ? clear(x, z) : road.paths.length ? distToPaths(x, z, road.paths) : Infinity;
        for (let i = 0; i < 6; i++) { const [mx, mz] = edgeMid(i); d = Math.min(d, INR - 0.02 - (x * mx + z * mz) / INR); }
        for (const [rx, rz, rr] of reserved) d = Math.min(d, Math.hypot(rx - x, rz - z) - rr);
        // A casa ocupa bem mais chão que um poço ou um marco (e ainda alarga com a Paisagem viva).
        for (const o of decos) if (EGG_SOLID.test(o.key)) d = Math.min(d, Math.hypot(o.x - x, o.z - z) - (o.key.startsWith('wall:') ? EGG_HOUSE : 0.07));
        return d;
      };
      // O lugar preferido (`where`): um setor do terreno pedido ou a beira da água. Gerador à parte, para o kit sem
      // `where` ficar onde estava. Não havendo esse lugar na peça, vale o ponto mais aberto, abaixo.
      // O monumento da margem fica com o meio em terra e a frente na linha d'água: a faixa dele é mais larga e mais
      // longe da água (`EGG_BANK_BIG`, em partes do raio), e entre os pontos dela vale o de mais lugar em seco.
      let pref: V2 | null = null, prefRoom = 0;
      if (e.where) {
        const band: [number, number] = big && e.where === 'margem' ? [big * EGG_BANK_BIG[0], big * EGG_BANK_BIG[1]] : EGG_BANK;
        const wr2 = mulberry32((seed ^ 0x3a9e77 ^ Math.imul(ei, 0x9e3779b1)) >>> 0);
        const terr = e.where === 'prado' ? T.Grass : e.where === 'floresta' || e.where === 'beira' ? T.Forest : T.Field;
        const secs = [0, 1, 2, 3, 4, 5].filter((i) => edges[i] === terr);
        let best = -1;
        // A faixa da beira é estreita: 200 sorteios no quadrado da peça acham uns oito pontos nela.
        for (let tries = 0; tries < (e.where === 'margem' ? 200 : 40); tries++) {
          let p: V2 | null = null;
          if (e.where === 'margem') {
            if (!field) break;
            const x = (wr2() - 0.5) * 2, z = (wr2() - 0.5) * 2;
            const d = field.e(x, z);
            // Na faixa de lama logo fora da água, longe da estrada e dentro da peça.
            if (Math.hypot(x, z) < INR - 0.16 && d > band[0] && d < band[1] && (!road.paths.length || distToPaths(x, z, road.paths) > 0.1)) p = [x, z];
          } else if (secs.length) {
            p = samplePoint(wr2, secs[Math.floor(wr2() * secs.length)], 0.2, 0.16);
            if (p && clear(p[0], p[1]) <= 0.08) p = null;
          }
          if (!p || !free(p[0], p[1], 0.08)) continue;
          let d = EGG_OPEN;
          for (const [tx, tz] of taken) d = Math.min(d, Math.hypot(tx - p[0], tz - p[1]));
          if (big && e.where === 'margem') { const r = room(p[0], p[1], false); d = Math.min(r, big * 1.15) - Math.hypot(p[0], p[1]) * 0.02; if (d > best) prefRoom = r; }
          if (d > best) { best = d; pref = p; }
        }
      }
      // O lugar mais aberto entre 40 sorteios (sempre os 40, para o giro sair do mesmo ponto do gerador): longe de casas,
      // árvores e do que mais já ocupa a peça, até `EGG_OPEN`. Sem nenhum lugar válido, o último sorteado, como antes.
      let at: V2 = [0, 0], open = -1;
      // A altura do morro decorativo no ponto (0 fora dele): o kit comum foge da encosta e, sem outro lugar, sobe nela.
      const moundAt = (x: number, z: number) => {
        if (!relief || relief.kind !== 'hill') return 0;
        const dx = x - relief.x, dz = z - relief.z, cr = Math.cos(relief.ry), sr = Math.sin(relief.ry);
        const d = Math.hypot((dx * cr - dz * sr) / (HILL.r * relief.sx), (dx * sr + dz * cr) / (HILL.r * relief.sz));
        // No chão (`mound.ts`) o kit sobe com a encosta na hora de assentar.
        return d < 1 && reliefBase() ? Math.max(0, HILL.h * hillProfile(d) * relief.sy) : 0;
      };
      // A tulipa de ouro nasce dentro do campo de tulipas (setor de lavoura), se a peça tiver um.
      const inField = e.kit === 'tulipa-dourada' && edges.includes(T.Field);
      for (let tries = 0; tries < 40; tries++) {
        const a = er() * Math.PI * 2, rr = inField ? 0.22 + Math.sqrt(er()) * 0.4 : Math.sqrt(er()) * 0.5;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
        if (inField && edges[sectorAt(x, z)] !== T.Field) continue;
        // Nas primeiras tentativas, longe da divisa com outro setor (a alameda da mata vizinha a escondia).
        if (inField && tries < 30 && ![[0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]].every(([dx, dz]) => edges[sectorAt(x + dx, z + dz)] === T.Field)) continue;
        if (open < 0) at = [x, z];
        if (big) continue;
        if (!free(x, z, 0.08) || clear(x, z) <= 0.06 || moundAt(x, z) > 0.012) continue;
        let d = EGG_OPEN;
        for (const [tx, tz] of taken) d = Math.min(d, Math.hypot(tx - x, tz - z));
        if (d > open) { open = d; at = [x, z]; }
      }
      // O monumento varre a peça inteira numa grade fixa (40 sorteios quase nunca caem no canto livre de uma aldeia):
      // vale o ponto de mais lugar, e entre os que já têm lugar de sobra, o mais perto do meio da peça.
      // Com `where` de terreno, a grade só olha os setores dele (o pouso fica no cerrado); sem esse terreno, a peça toda.
      const turf = big && e.where && e.where !== 'margem' ? [0, 1, 2, 3, 4, 5].filter((i) => edges[i] === (e.where === 'prado' ? T.Grass : e.where === 'floresta' || e.where === 'beira' ? T.Forest : T.Field)) : [];
      // O prado primeiro: de frente para o rio ou a lavoura, só na peça que não tem prado.
      const grass = [0, 1, 2, 3, 4, 5].filter((i) => edges[i] === T.Grass), outs = grass.length ? grass : [0, 1, 2, 3, 4, 5].filter((i) => edges[i] !== T.Forest);
      /** Distância à beira da mata e o rumo de quem sai dela. */
      const rimOf = (x: number, z: number): [number, number] => {
        if (!outs.length) return [INR - Math.hypot(x, z), Math.atan2(z, x)];
        let near = Infinity, dir = 0;
        for (const i of outs) for (let t = 0.2; t < 0.8; t += 0.1) {
          const [ax, az] = edgeMid(i), dx = ax * t - x, dz = az * t - z, l = Math.hypot(dx, dz);
          if (l < near) (near = l), (dir = Math.atan2(dz, dx));
        }
        return [near, dir];
      };
      if (big) for (let gx = -0.78; gx < 0.79; gx += 0.06) for (let gz = -0.78; gz < 0.79; gz += 0.06) {
        if (turf.length && !turf.includes(sectorAt(gx, gz))) continue;
        // Beira da mata: entre os pontos de lugar de sobra, o mais perto do setor que não é mata; na peça toda de mata, o mais de fora.
        const off = e.where === 'beira' ? rimOf(gx, gz)[0] : Math.hypot(gx, gz);
        const d = Math.min(room(gx, gz), big * 1.15) - off * (e.where === 'beira' ? 0.06 : 0.02);
        if (d > open) { open = d; at = [gx, gz]; }
      }
      // O lugar sorteado de `where` vale para o kit comum e para o monumento da margem (a faixa da beira é estreita).
      if (pref && (!big || e.where === 'margem')) at = pref;
      // Sem tanto lugar na peça, o monumento encolhe para caber (até `EGG_FIT_MIN` do tamanho); o da margem, pelo lugar em seco do ponto dele.
      const fit = big ? THREE.MathUtils.clamp((pref && e.where === 'margem' ? prefRoom : open) / big, EGG_FIT_MIN, 1) : 1, foot = big * fit;
      // Clareira: a árvore que ficaria por cima do segredo sai (uma pirâmide no meio do palmeiral não se via), e as
      // plantas miúdas que atravessariam o kit também. O monumento limpa todo o chão que ocupa, pedras e bichos inclusive.
      // Na beira da mata, a clareira segue aberta até o prado: a vista e o caminho do kit.
      const rim = e.where === 'beira' ? rimOf(at[0], at[1])[1] : 0, rx = Math.cos(rim), rz = Math.sin(rim);
      const inView = (x: number, z: number) => { const f = (x - at[0]) * rx + (z - at[1]) * rz; return f > 0 && f < EGG_VIEW && Math.abs((z - at[1]) * rx - (x - at[0]) * rz) < foot + 0.03; };
      if (e.where === 'beira') eggView = inView;
      for (let i = decos.length - 1; i >= 0; i--) {
        const d = decos[i], near = Math.hypot(d.x - at[0], d.z - at[1]);
        if ((d.key.startsWith('tree:') && (near < Math.max(EGG_GLADE, foot + 0.05) || (e.where === 'beira' && inView(d.x, d.z)))) || (EGG_PLANT.test(d.key) && near < Math.max(EGG_FOOT, foot + 0.015)) || (big && EGG_LOOSE.test(d.key) && near - (d.key === 'mureta' ? (d.sx * MURETA_LEN) / 2 : 0) < foot)) decos.splice(i, 1);
      }
      // Rastro (efeito 'rastro', as pegadas): chega pela frente do kit numa curva suave, vindo de longe dele. Entre 12
      // lados (o primeiro é o miolo da peça, o mais comprido) vale o que deixa mais passos no chão: o passo que cairia na
      // água, na estrada, em encosta íngreme, na serra ou em cima de outra coisa não é desenhado. Gerador à parte.
      const spin = er() * 6, scale = (e.scale ?? 1) * fit;
      let front = -spin;
      // Na margem o kit vira a frente (+x) para a água: a escada do nilômetro desce para o rio em qualquer peça.
      if (pref && e.where === 'margem' && field) {
        const h = 0.02, gx = field.e(at[0] + h, at[1]) - field.e(at[0] - h, at[1]), gz = field.e(at[0], at[1] + h) - field.e(at[0], at[1] - h);
        if (Math.hypot(gx, gz) > 1e-6) front = Math.atan2(-gz, -gx);
        // O monumento fica mais longe da água, onde a inclinação do campo já não aponta bem: vale a direção da água mais
        // funda a um raio dele, entre 32 (a escada desce para o fundo do rio, não para a quina de uma enseada).
        if (big) {
          let low = Infinity;
          for (let k = 0; k < 32; k++) {
            const a = (k / 32) * Math.PI * 2, d = field.e(at[0] + Math.cos(a) * big * 1.2, at[1] + Math.sin(a) * big * 1.2);
            if (d < low) { low = d; front = a; }
          }
        }
      }
      if (e.where === 'beira') front = rim;
      const trail = opts.eggs.find((o) => o.id === e.id && o.trail);
      let steps: [number, number, number][] = [];
      if (trail?.trail && trail.kit) {
        const tr = mulberry32((seed ^ 0x9e6ada ^ Math.imul(ei, 0x9e3779b1)) >>> 0);
        const inward = Math.hypot(at[0], at[1]) > 0.05 ? Math.atan2(-at[1], -at[0]) : spin;
        const first = 0.07 * scale, len = first + EGG_STEP * trail.trail;
        const path = (out: number, bend: number, u: number): V2 => {
          const a = out + bend * (Math.max(0, u) / len) ** 2;
          return [at[0] + Math.cos(a) * u, at[1] + Math.sin(a) * u];
        };
        for (let c = 0; c < 12; c++) {
          const out = inward + (c / 12) * Math.PI * 2 + (tr() - 0.5) * 0.3, bend = (tr() - 0.5) * 1.4;
          const got: [number, number, number][] = [];
          for (let k = 0; k < trail.trail; k++) {
            const u = first + (k + 0.5) * EGG_STEP, [x, z] = path(out, bend, u);
            if (Math.hypot(x, z) > INR - 0.04 || clear(x, z) <= 0.02 || !free(x, z, 0.014)) continue;
            // Virado para o kit: o passo anterior (mais perto dele) dá a direção.
            const [px, pz] = path(out, bend, u - EGG_STEP);
            got.push([x, z, Math.atan2(-(pz - z), px - x)]);
          }
          if (got.length > steps.length) { steps = got; front = out; }
          if (steps.length === trail.trail) break;
        }
      }
      D(`egg:${e.kit}`, at[0], Math.max(0, moundAt(at[0], at[1]) - 0.006), at[1], -front, scale, e.color ? tc(e.color) : WHITE);
      // O canteiro do kit (a lavanda da abadia): as plantas da lavoura, em trechos que se encostam. Gerador à parte.
      if (e.bed) {
        const br = mulberry32((seed ^ 0xbed5 ^ Math.imul(ei, 0x9e3779b1)) >>> 0), cf = Math.cos(front), sf = Math.sin(front), [x0, x1] = e.bed.x, n = Math.max(1, Math.round(((x1 - x0) * scale) / EGG_BED_STEP));
        for (const bz of e.bed.z) for (let k = 0; k < n; k++) {
          const u = (x0 + ((k + 0.5) * (x1 - x0)) / n) * scale, v = bz * scale + (br() - 0.5) * 0.004;
          const x = at[0] + u * cf - v * sf, z = at[1] + u * sf + v * cf, tint = vary(br, tc(pick(br, e.bed.colors)), 0.06), size = randRange(br, 0.86, 1), turn = -front + (br() - 0.5) * 0.16;
          if (Math.hypot(x, z) < INR - 0.04 && clear(x, z) > 0.03) D(`crop:${e.bed.crop}`, x, 0, z, turn, size, tint);
        }
      }
      for (const [x, z, ry] of steps) D(`egg:${trail!.kit}`, x, 0, z, ry, trail!.scale ?? 1, trail!.color ? tc(trail!.color) : WHITE);
      taken.push(at);
      // O chão do monumento fica reservado: o que vem depois na peça (os detalhes vivos) não nasce dentro dele.
      if (foot) reserved.push([at[0], at[1], foot]);
      kitAt.set(e.id, [at[0], at[1], scale, foot, front]);
    }
  }

  // A tulipa de ouro (segredo da Tulipomania) fica num canteiro: as tulipas do campo abrem a roda do pedestal em vez de atravessá-lo.
  for (const egg of decos)
    if (egg.key === 'egg:tulipa-dourada') {
      const r2 = (0.085 * egg.sx) ** 2;
      for (let k = decos.length - 1; k >= 0; k--) if (decos[k].key.startsWith('crop:tulip') && (decos[k].x - egg.x) ** 2 + (decos[k].z - egg.z) ** 2 < r2) decos.splice(k, 1);
    }

  // --- Cardume: 3 peixes nadando em círculo no lago ou no remanso de uma junção de rios.
  // Gerador à parte e por último, como a paisagem trabalhada.
  if (field && (shape.lake || water.idx.length >= 3)) {
    const r3 = mulberry32((seed ^ 0x51a5f15) >>> 0);
    const cx = shape.lake ? shape.lake.x : 0, cz = shape.lake ? shape.lake.z : 0;
    const R = Math.min(0.2, -field.e(cx, cz) - 0.06) * (0.75 + r3() * 0.25);
    if (R >= 0.07 && (shape.lake || r3() < 0.5)) {
      const fishCol = tc(theme.water).clone().multiplyScalar(0.3);
      const w = r3() < 0.5 ? 1 : -1;
      const a0 = r3() * Math.PI * 2;
      for (let k = 0; k < 3; k++) {
        const a = a0 + (k * Math.PI * 2) / 3 + (r3() - 0.5) * 0.6;
        const r = R * (0.8 + r3() * 0.35);
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        // Direção da tangente: anti-horário (w = 1) ou horário.
        D('fish', x, WATER_Y + 0.004, z, yawTo(-Math.sin(a) * w, Math.cos(a) * w), 1, fishCol, 'swim');
        decos[decos.length - 1].orbit = r * w;
      }
    }
  }

  // --- Cachoeira (R3). Peça alta: lábio de pedra, lâmina d'água até o nível da vizinha e pedras nos dois lados. Peça baixa:
  // anel de espuma na água e pedras na bacia. Cada lado sai só dos níveis, então a emenda casa em qualquer ordem. Gerador à parte.
  const fallPos: number[] = [], fallNrm: number[] = [], fallDat: number[] = [], foamPos: number[] = [], foamDat: number[] = [], falls: number[] = [];
  if (fallHi.length || fallLo.length) {
    const fr = mulberry32((seed ^ 0xfa11c0) >>> 0);
    const rockFall = tc(theme.relief?.rock ?? theme.rock);
    /** Ponto a `b` da borda `i` (para dentro) e `s` ao lado do meio dela. */
    const onEdge = (i: number, b: number, s: number): V2 => {
      const [mx, mz] = edgeMid(i);
      const k = 1 - b / INR;
      return [mx * k - (mz / INR) * s, mz * k + (mx / INR) * s];
    };
    const sheetRows = [-0.045, 0, 0.02, 0.04, 0.056, 0.068, FALL_D];
    const COLS = 8;
    for (const i of fallHi) {
      const [mx, mz] = edgeMid(i);
      const nx = mx / INR, nz = mz / INR, tx = -nz, tz = nx;
      const drop = (edgeLv(i) - opts.levels!.nb[i]) * LEVEL_STEP;
      const Wf = widths[i] + 0.012;
      const seedF = fr();
      const toVoid = !!opts.lone?.[i];
      // Lábio de pedra: laje atravessando o rio na borda, com o topo um fio acima do fundo (a água corre sobre ela) e um
      // beiral de 7 mm além da borda; a lâmina sai dela.
      const c = onEdge(i, 0.02, 0);
      const lipTop = tc(theme.relief?.rock ?? theme.rock).clone().lerp(WHITE, 0.12);
      beam(g, [c[0] - tx * (Wf + 0.03), c[1] - tz * (Wf + 0.03)], [c[0] + tx * (Wf + 0.03), c[1] + tz * (Wf + 0.03)], 0.027, -0.1, LIP_Y + 0.004, lipTop, shade(rockFall, 0.5));
      if (toVoid) {
        // Casa vazia: só o lábio e as pedras (a água acaba rasa na borda). A lâmina, a espuma e a névoa vêm com a vizinha.
        for (const sg of [-1, 1]) {
          const [x, z] = onEdge(i, 0.06 + fr() * 0.04, sg * (Wf + 0.045 + fr() * 0.03));
          D('rock', x, 0, z, fr() * 6, randRange(fr, 1.4, 2.1), vary(fr, rockFall, 0.1));
        }
        continue;
      }
      // Lâmina: curva de lançamento (horizontal no lábio, vertical no pé), um pouco mais larga embaixo.
      const rows = sheetRows.map((o) => {
        const f = Math.max(0, o) / FALL_D;
        const slope = (-drop * 2 * Math.max(0, o)) / (FALL_D * FALL_D);
        const nl = Math.hypot(slope, 1);
        return { o, y: WATER_Y - 0.003 - drop * f * f, no: -slope / nl, ny: 1 / nl, v: f * f, half: Wf * (1 + 0.04 * f * f) };
      });
      // A lâmina segue vertical até o chão do mundo: com a casa vizinha já assentada o resto fica embaixo da água dela (escondido);
      // com a casa vazia a queda continua até o mar (ou o vazio) e ganha a espuma dele, que a peça baixa depois cobre.
      const floorY = -(opts.levels!.own * LEVEL_STEP) - TILE_T - 0.1 - 0.005;
      const last = rows[rows.length - 1];
      const vEnd = (WATER_Y - 0.003 - floorY) / drop;
      rows.push({ ...last, y: floorY, v: vEnd });
      const vert = (r: (typeof rows)[number], j: number) => {
        const sj = (j / COLS * 2 - 1) * r.half;
        return { p: [mx + nx * r.o + tx * sj, r.y, mz + nz * r.o + tz * sj] as V3, n: [nx * r.no, r.ny, nz * r.no] as V3, d: [r.v, sj, seedF, vEnd] };
      };
      for (let k = 0; k + 1 < rows.length; k++) {
        for (let j = 0; j < COLS; j++) {
          const a = vert(rows[k], j), b = vert(rows[k], j + 1), c2 = vert(rows[k + 1], j), d2 = vert(rows[k + 1], j + 1);
          for (const tri of [[a, c2, b], [b, c2, d2]]) {
            let [p0, p1, p2] = tri;
            const ux = p1.p[0] - p0.p[0], uy = p1.p[1] - p0.p[1], uz = p1.p[2] - p0.p[2];
            const vx = p2.p[0] - p0.p[0], vy = p2.p[1] - p0.p[1], vz = p2.p[2] - p0.p[2];
            const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
            if (cx * p0.n[0] + cy * p0.n[1] + cz * p0.n[2] < 0) [p1, p2] = [p2, p1];
            for (const q of [p0, p1, p2]) {
              fallPos.push(...q.p);
              fallNrm.push(...q.n);
              fallDat.push(...q.d);
            }
          }
        }
      }
      falls.push(mx, mz, nx, nz, Wf, drop);
      const seaY = floorY + 0.009;
      const sq = [[0, -Wf * 1.4], [0, Wf * 1.4], [0.24, -Wf * 1.4], [0.24, Wf * 1.4]].map(([b, sj]) => {
        const [x, z] = onEdge(i, -b, sj);
        return { p: [x, seaY, z] as V3, d: [b, sj, Wf * 1.4, seedF] };
      });
      for (const [a, b, c2] of [[sq[0], sq[1], sq[2]], [sq[1], sq[3], sq[2]]]) {
        for (const v of [a, b, c2]) {
          foamPos.push(...v.p);
          foamDat.push(...v.d);
        }
      }
      // Relevo por peça: a vizinha baixa já está assentada, então a espuma também cai na água dela (e não só no fundo do mundo).
      if (opts.levels!.placed?.[i]) {
        const nq = [[0, -Wf * 1.2], [0, Wf * 1.2], [0.22, -Wf * 1.2], [0.22, Wf * 1.2]].map(([b, sj]) => {
          const [x, z] = onEdge(i, -b, sj);
          return { p: [x, WATER_Y - drop + 0.004, z] as V3, d: [b, sj, Wf * 1.2, seedF] };
        });
        for (const [a2, b2, c3] of [[nq[0], nq[1], nq[2]], [nq[1], nq[3], nq[2]]]) {
          for (const v of [a2, b2, c3]) {
            foamPos.push(...v.p);
            foamDat.push(...v.d);
          }
        }
      }
      // Pedras nos dois lados do lábio.
      for (const sg of [-1, 1]) {
        const [x, z] = onEdge(i, 0.06 + fr() * 0.04, sg * (Wf + 0.045 + fr() * 0.03));
        D('rock', x, 0, z, fr() * 6, randRange(fr, 1.4, 2.1), vary(fr, rockFall, 0.1));
      }
    }
    for (const i of fallLo) {
      const Wf = widths[i] + 0.012;
      const seedF = fr();
      // Anel de espuma na bacia: um retângulo sobre a água, que o material recorta (linha de impacto + rastro rendado).
      const q = [[0, -Wf], [0, Wf], [0.22, -Wf], [0.22, Wf]].map(([b, sj]) => {
        const [x, z] = onEdge(i, b, sj);
        return { p: [x, WATER_Y + 0.004, z] as V3, d: [b, sj, Wf, seedF] };
      });
      // Casa de cima ainda vazia: não há queda, e a espuma sozinha era uma barra branca acesa na beira do lago. Ela vem com a vizinha
      // (`lone` está na assinatura e a peça é refeita).
      for (const [a, b, c2] of opts.lone?.[i] ? [] : [[q[0], q[2], q[1]], [q[1], q[2], q[3]]]) {
        for (const v of [a, b, c2]) {
          foamPos.push(...v.p);
          foamDat.push(...v.d);
        }
      }
      // Relevo por peça: a vizinha alta foi assentada antes e não sabia desta peça (sem lábio nem lâmina): a lâmina entra por
      // aqui, saindo da borda na altura da água dela e caindo até a água desta peça.
      if (opts.levels!.placed?.[i]) {
        const [mx, mz] = edgeMid(i);
        const nx = mx / INR, nz = mz / INR, tx = -nz, tz = nx;
        const drop = (opts.levels!.nb[i] - edgeLv(i)) * LEVEL_STEP;
        const rows = sheetRows.map((o) => {
          const f = Math.max(0, o) / FALL_D;
          const slope = (-drop * 2 * Math.max(0, o)) / (FALL_D * FALL_D);
          const nl = Math.hypot(slope, 1);
          return { o, y: WATER_Y - 0.003 + drop - drop * f * f, no: slope / nl, ny: 1 / nl, v: f * f, half: Wf * (1 + 0.04 * f * f) };
        });
        const vert = (r: (typeof rows)[number], j: number) => {
          const sj = (j / COLS * 2 - 1) * r.half;
          return { p: [mx - nx * r.o + tx * sj, r.y, mz - nz * r.o + tz * sj] as V3, n: [nx * r.no, r.ny, nz * r.no] as V3, d: [r.v, sj, seedF, 1] };
        };
        for (let k = 0; k + 1 < rows.length; k++) {
          for (let j = 0; j < COLS; j++) {
            const a2 = vert(rows[k], j), b2 = vert(rows[k], j + 1), c2 = vert(rows[k + 1], j), d2 = vert(rows[k + 1], j + 1);
            for (const tri of [[a2, c2, b2], [b2, c2, d2]]) {
              let [p0, p1, p2] = tri;
              const ux = p1.p[0] - p0.p[0], uy = p1.p[1] - p0.p[1], uz = p1.p[2] - p0.p[2];
              const vx = p2.p[0] - p0.p[0], vy = p2.p[1] - p0.p[1], vz = p2.p[2] - p0.p[2];
              const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
              if (cx * p0.n[0] + cy * p0.n[1] + cz * p0.n[2] < 0) [p1, p2] = [p2, p1];
              for (const q of [p0, p1, p2]) {
                fallPos.push(...q.p);
                fallNrm.push(...q.n);
                fallDat.push(...q.d);
              }
            }
          }
        }
      }
      for (const sg of [-1, 1]) {
        const [x, z] = onEdge(i, 0.1 + fr() * 0.08, sg * (Wf + 0.04 + fr() * 0.03));
        D('rock', x, 0, z, fr() * 6, randRange(fr, 1, 1.5), vary(fr, rockFall, 0.1));
      }
      // Peixes só na bacia: dois nadando em círculo logo depois da espuma, onde a água é larga e funda o bastante.
      const [fx, fz] = onEdge(i, 0.27, 0);
      const R = Math.min(0.07, -field!.e(fx, fz) - 0.05);
      const fishRoll = fr();
      if (R >= 0.045 && fishRoll < 0.75) {
        const fishCol = tc(theme.water).clone().multiplyScalar(0.3);
        const w = fr() < 0.5 ? 1 : -1;
        const a0 = fr() * Math.PI * 2;
        for (let k = 0; k < 2; k++) {
          const a = a0 + k * Math.PI;
          D('fish', fx + Math.cos(a) * R, WATER_Y + 0.004, fz + Math.sin(a) * R, yawTo(-Math.sin(a) * w, Math.cos(a) * w), 1, fishCol, 'swim');
          decos[decos.length - 1].orbit = R * w;
        }
      }
    }
  }

  // --- Corredeira no vale (Relevo e Terra com as Encostas): a água pontuada desce de nível para a vizinha, mas o chão é desenhado no
  // nível 0, então a queda vira uma soleira de pedras soltas atravessando o rio, línguas de espuma rio abaixo e a névoa da queda.
  if (opts.rapids && hasWater) {
    const rr = mulberry32((seed ^ 0x7a91d5) >>> 0);
    const wetRock = shade(tc(theme.relief?.rock ?? theme.rock), 0.95);
    for (const i of water.idx) {
      const d = opts.rapids[i];
      if (!d) continue;
      const [mx, mz] = edgeMid(i);
      const nx = mx / INR, nz = mz / INR, tx = -nz, tz = nx;
      const Wf = widths[i] + 0.012;
      const seedF = rr();
      const at = (b: number, sj: number): V2 => {
        const k = 1 - b / INR;
        return [mx * k + tx * sj, mz * k + tz * sj];
      };
      // Espuma: da soleira para baixo, já sobre a água da vizinha (`b` negativo). O 2 somado à semente diz ao material que é corredeira:
      // línguas entre as pedras, sem a linha reta de impacto da cachoeira.
      const q = [[RAPID_UP, -Wf], [RAPID_UP, Wf], [-RAPID_DOWN, -Wf], [-RAPID_DOWN, Wf]].map(([b, sj]) => {
        const [x, z] = at(b, sj);
        return { p: [x, WATER_Y + 0.004, z] as V3, d: [-b, sj, Wf, 2 + seedF] };
      });
      for (const [a, b, c2] of [[q[0], q[1], q[2]], [q[1], q[3], q[2]]]) {
        for (const v of [a, b, c2]) {
          foamPos.push(...v.p);
          foamDat.push(...v.d);
        }
      }
      falls.push(mx, mz, nx, nz, Wf, Math.min(2, d) * LEVEL_STEP * 0.5);
      // Soleira de pedras soltas, em arco e com vãos: uma laje inteira lia como barragem de concreto. As maiores ficam junto das margens.
      const stone = (b: number, sj: number, size: number, sink: number) => {
        const [x, z] = at(b, sj);
        D('rock', x, WATER_Y - sink, z, rr() * 6, size, vary(rr, wetRock, 0.12));
      };
      const n = Math.max(3, Math.round((Wf * 2) / RAPID_PITCH)), bow = (rr() - 0.35) * 0.12;
      for (let k = 0; k < n; k++) {
        const u = ((k + 0.5) / n) * 2 - 1, bank = Math.abs(u) ** 3;
        const size = randRange(rr, 0.9, 1.7) + bank * 0.5, off = (rr() - 0.5) * 0.09, skip = rr() < 0.22 && bank < 0.5;
        if (skip) continue;
        stone(0.02 + bow * (1 - u * u) + off, u * Wf + (rr() - 0.5) * RAPID_PITCH * 0.5, size, 0.016);
      }
      for (let k = 0; k < 4; k++) stone(-0.05 - rr() * 0.16, (rr() * 2 - 1) * Wf * 0.8, randRange(rr, 0.6, 1.05), 0.018);
    }
  }

  // --- Comporta entre arrozais (Theme.sluice), a água: na peça de cima, um fio de água sai da comporta e desce o paredão até a aba da
  // peça de baixo (o mesmo material da cachoeira, bem estreito); na de baixo, a espuma no pé, onde a água chega à aba alagada.
  if (theme.sluice && opts.sluice) {
    const HW = 0.026, COLS_S = 3;
    for (let i = 0; i < 6; i++) {
      const d = opts.sluice[i];
      if (!d || edges[i] !== T.Field) continue;
      const ang = Math.PI / 6 + (Math.PI / 3) * i;
      const nx = Math.cos(ang), nz = Math.sin(ang), tx = -nz, tz = nx;
      const mx = nx * INR, mz = nz * INR;
      const seedF = ((seed >>> 0) % 997) / 997 + i * 0.13;
      // A mesma altura da lâmina da aba (bloco da comporta, acima).
      const wl = sluiceY[i] ?? ABA_H + 0.003;
      if (hill && opts.hill?.corners) {
        // Relevo suave: sem paredão, a água desce num rego que acompanha a encosta. Cada peça desenha a sua metade, do mesmo jeito em
        // qualquer ordem: a de cima da comporta à borda, a de baixo da borda até onde a encosta mergulha no espelho dela. A largura é
        // a mesma na borda, e a cota na borda é a mesma nas duas (o relevo suave casa ali).
        const rows: { dd: number; y: number }[] = [];
        if (stepSeam(i)) {
          // Entre dois arrozais em patamares não há comporta nem aba: a água verte de degrau em degrau, por cima das taipas.
          const n = Math.round(STEP_SPILL / REGO_STEP);
          for (let k = 0; k <= n; k++) {
            const dd = INR - (d > 0 ? n - k : k) * REGO_STEP;
            rows.push({ dd, y: hill.at(nx * Math.min(dd, INR - 1e-4), nz * Math.min(dd, INR - 1e-4)) + REGO_UP });
          }
        } else if (d > 0) {
          rows.push({ dd: INR - 0.016, y: wl + 0.0006 });
          for (let dd = INR - 0.016 + REGO_STEP; dd < INR; dd += REGO_STEP) rows.push({ dd, y: hill.at(nx * dd, nz * dd) + REGO_UP });
          rows.push({ dd: INR, y: hill.at(mx, mz) + REGO_UP });
        } else {
          rows.push({ dd: INR, y: hill.at(mx, mz) + REGO_UP });
          for (let dd = INR - REGO_STEP; dd > SLUICE_LOW_AT - 0.04; dd -= REGO_STEP) {
            const y = hill.at(nx * dd, nz * dd) + REGO_UP;
            if (y <= wl + 0.001) {
              rows.push({ dd, y: wl + 0.0006 });
              break;
            }
            rows.push({ dd, y });
          }
          // Espuma rendada onde o rego entra no espelho: só o rastro (a linha de impacto da cachoeira fica antes da faixa, e o rastro
          // some sozinho no fim dela), pequena e sem borda dura.
          const end = rows[rows.length - 1].dd, W = 0.032, L = 0.07;
          const b0 = FALL_D + 0.05, b1 = 0.21;
          const q = [[0, -W], [0, W], [1, -W], [1, W]].map(([k, sj]) => {
            const dd = end + 0.012 - k * L;
            return { p: [nx * dd + tx * sj, wl + 0.0008, nz * dd + tz * sj] as V3, d: [b0 + (b1 - b0) * k, sj, W, seedF] };
          });
          for (const [a, b, c2] of [[q[0], q[2], q[1]], [q[1], q[2], q[3]]]) {
            for (const v of [a, b, c2]) {
              foamPos.push(...v.p);
              foamDat.push(...v.d);
            }
          }
        }
        // A lâmina corre de cima (v = 0) para baixo (v = 1); a metade de cima vai até 0,5 na borda e a de baixo começa ali.
        const v0 = d > 0 ? 0 : 0.5;
        const vert = (k: number, j: number) => {
          const r = rows[k], sj = (j / COLS_S * 2 - 1) * (stepSeam(i) ? STEP_SPILL_HW : REGO_HW);
          const a = rows[Math.max(0, k - 1)], b = rows[Math.min(rows.length - 1, k + 1)];
          const slope = (b.y - a.y) / (Math.abs(b.dd - a.dd) || 1);
          const dir = d > 0 ? 1 : -1; // sentido da correnteza ao longo da normal
          const nl = Math.hypot(slope, 1);
          const v = v0 + 0.5 * (k / Math.max(1, rows.length - 1));
          return { p: [nx * r.dd + tx * sj, r.y, nz * r.dd + tz * sj] as V3, n: [(-nx * slope * dir) / nl, 1 / nl, (-nz * slope * dir) / nl] as V3, d: [v, sj, seedF, 1] };
        };
        for (let k = 0; k + 1 < rows.length; k++) {
          // No patamar a água some na lâmina: só se vê onde verte pelo barranco.
          if (stepSeam(i) && Math.abs(rows[k + 1].y - rows[k].y) < 0.004) continue;
          for (let j = 0; j < COLS_S; j++) {
            for (const tri of [[vert(k, j), vert(k + 1, j), vert(k, j + 1)], [vert(k, j + 1), vert(k + 1, j), vert(k + 1, j + 1)]]) {
              let [p0, p1, p2] = tri;
              const ux = p1.p[0] - p0.p[0], uy = p1.p[1] - p0.p[1], uz = p1.p[2] - p0.p[2];
              const vx = p2.p[0] - p0.p[0], vy = p2.p[1] - p0.p[1], vz = p2.p[2] - p0.p[2];
              const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
              if (cx * p0.n[0] + cy * p0.n[1] + cz * p0.n[2] < 0) [p1, p2] = [p2, p1];
              for (const q of [p0, p1, p2]) {
                fallPos.push(...q.p);
                fallNrm.push(...q.n);
                fallDat.push(...q.d);
              }
            }
          }
        }
        continue;
      }
      if (d > 0) {
        const drop = d * LEVEL_STEP, y0 = wl + 0.0006;
        const rows = [-0.012, 0, 0.012, 0.024, 0.036, 0.05, 0.062, FALL_D].map((o) => {
          const f = Math.max(0, o) / FALL_D;
          const slope = (-drop * 2 * Math.max(0, o)) / (FALL_D * FALL_D);
          const nl = Math.hypot(slope, 1);
          return { o, y: y0 - drop * f * f, no: -slope / nl, ny: 1 / nl, v: f * f, half: HW * (1 + 0.6 * f) };
        });
        const vert = (r: (typeof rows)[number], j: number) => {
          const sj = (j / COLS_S * 2 - 1) * r.half;
          return { p: [mx + nx * r.o + tx * sj, r.y, mz + nz * r.o + tz * sj] as V3, n: [nx * r.no, r.ny, nz * r.no] as V3, d: [r.v, sj, seedF, 1] };
        };
        for (let k = 0; k + 1 < rows.length; k++) {
          for (let j = 0; j < COLS_S; j++) {
            const a = vert(rows[k], j), b = vert(rows[k], j + 1), c2 = vert(rows[k + 1], j), d2 = vert(rows[k + 1], j + 1);
            for (const tri of [[a, c2, b], [b, c2, d2]]) {
              let [p0, p1, p2] = tri;
              const ux = p1.p[0] - p0.p[0], uy = p1.p[1] - p0.p[1], uz = p1.p[2] - p0.p[2];
              const vx = p2.p[0] - p0.p[0], vy = p2.p[1] - p0.p[1], vz = p2.p[2] - p0.p[2];
              const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
              if (cx * p0.n[0] + cy * p0.n[1] + cz * p0.n[2] < 0) [p1, p2] = [p2, p1];
              for (const q of [p0, p1, p2]) {
                fallPos.push(...q.p);
                fallNrm.push(...q.n);
                fallDat.push(...q.d);
              }
            }
          }
        }
      } else {
        // Espuma no pé do paredão, sobre a aba alagada desta peça (o material recorta a linha de impacto e o rastro).
        const W = 0.056;
        const q = [[0, -W], [0, W], [0.12, -W], [0.12, W]].map(([b, sj]) => {
          const k = 1 - b / INR;
          return { p: [mx * k + tx * sj, wl + 0.0008, mz * k + tz * sj] as V3, d: [b, sj, W, seedF] };
        });
        for (const [a, b, c2] of [[q[0], q[2], q[1]], [q[1], q[2], q[3]]]) {
          for (const v of [a, b, c2]) {
            foamPos.push(...v.p);
            foamDat.push(...v.d);
          }
        }
      }
    }
  }

  // Uma peça de vila em cada quatro tem um aldeão levando um saco da primeira casa ao meio da peça.
  const home = houses.find((h) => h.sector >= 0);
  if (home && (seed >>> 0) % 4 === 0) {
    const l = Math.hypot(home.x, home.z) || 1;
    const wx = home.x - (home.x / l) * 0.07, wz = home.z - (home.z / l) * 0.07;
    D('folk:sack', wx, 0, wz, yawTo(-home.x, -home.z), 1, shirt(6), 'carry');
  }

  // --- Arrumação da vegetação (onda 4 do estudo): árvores em fileira na beira da água ou da via (`Theme.hedgerows`) e a árvore da
  // praça (`Theme.squareTree`). Gerador à parte e antes dos detalhes vivos (que desviam delas): o resto da peça não muda, e o tema
  // sem os campos não gasta nada.
  if (theme.hedgerows?.length || theme.squareTree || theme.orchard) {
    const hr = mulberry32((seed ^ 0x4ed9e0) >>> 0);
    const walls = decos.filter((o) => o.key.startsWith('wall:') || isWell(o.key) || o.key === 'bridge' || o.key.startsWith('gate'));
    const offWalls = (x: number, z: number, m: number) => walls.every((o) => Math.hypot(o.x - x, o.z - z) > m);
    const plant = (geo: string, colors: string[], x: number, z: number, scale: number, tall = 1) => {
      if (inGlade(x, z)) return;
      const s = scale * TREE_SCALE * (0.92 + hr() * 0.2), ry = hr() * Math.PI * 2;
      D(`tree:${geo}`, x, 0, z, ry, [s, s * (0.95 + hr() * 0.15) * tall, s], vary(hr, tc(pick(hr, colors)), 0.08));
      taken.push([x, z]);
      trees.push([x, z, s]);
    };
    for (const h of theme.hedgerows ?? []) {
      // Os sorteios da fileira saem sempre, tenha ou não a peça a água ou a via: a fileira seguinte não muda com esta.
      const roll = hr(), which = hr(), side0 = hr() < 0.5 ? 1 : -1, phase = hr();
      const paths = h.along === 'agua' ? water.paths : road.paths;
      if (roll >= h.chance || !paths.length || opts.center) continue;
      const path = paths[Math.floor(which * paths.length) % paths.length], gap = h.gap ?? 0.16, cl = h.clumps;
      // Em grupos (`clumps`): quantas árvores seguidas e quantas vagas de pausa, sorteadas de novo a cada grupo.
      const span = (r: [number, number]) => r[0] + Math.floor(hr() * (r[1] - r[0] + 1));
      for (const side of h.both ? [side0, -side0] : [side0]) {
        let acc = gap * (0.25 + phase * 0.5);
        // Cada lado começa num ponto diferente do ciclo (às vezes já no grupo, às vezes no meio da pausa).
        let run = 0, rest = cl ? Math.floor(hr() * (cl.pause[1] + 1)) : 0;
        for (let i = 1; i < path.pts.length; i++) {
          const [ax, az] = path.pts[i - 1], [bx, bz] = path.pts[i], len = Math.hypot(bx - ax, bz - az);
          if (len < 1e-5) continue;
          for (; acc < len; acc += cl ? gap * (0.8 + hr() * 0.4) : gap) {
            if (cl) {
              if (rest > 0) {
                rest--;
                continue;
              }
              if (run === 0) run = span(cl.trees);
              if (--run === 0) rest = span(cl.pause);
            }
            const t = acc / len, hw = path.hws ? path.hws[i - 1] + (path.hws[i] - path.hws[i - 1]) * t : path.hw;
            const wob = cl ? (hr() - 0.5) * 0.03 : 0;
            const nx = (-(bz - az) / len) * side, nz = ((bx - ax) / len) * side, off = hw + (h.along === 'agua' ? 0.085 : 0.07) + wob;
            const x = ax + (bx - ax) * t + nx * off, z = az + (bz - az) * t + nz * off;
            // No grupo a altura varia mais: o cipreste velho e o novo lado a lado.
            const tall = cl ? 0.78 + hr() * 0.5 : 1;
            // Dentro da peça, em seco, fora da via, das casas e do que já está plantado.
            if (Math.hypot(x, z) > INR - 0.1 || !free(x, z, 0.075) || !offWalls(x, z, 0.14) || eggView?.(x, z)) continue;
            if (field && field.e(x, z) < 0.035) continue;
            if (road.paths.length && distToPaths(x, z, road.paths) < 0.055) continue;
            plant(h.geo, h.colors, x, z, h.scale ?? 1, tall);
          }
          acc -= len;
        }
      }
    }
    const sq = theme.squareTree;
    if (sq) {
      const c0 = Math.floor(hr() * 6);
      // Só na pracinha (o poço no meio da peça): a árvore fica entre duas ruas, na direção de um canto da peça.
      if (decos.some((o) => isWell(o.key) && o.x === 0 && o.z === 0)) {
        for (let k = 0; k < 6; k++) {
          const [kx, kz] = corner((c0 + k) % 6), l = Math.hypot(kx, kz) || 1, x = (kx / l) * 0.115, z = (kz / l) * 0.115;
          if (!free(x, z, 0.06) || !offWalls(x, z, 0.1) || eggView?.(x, z) || (road.paths.length && distToPaths(x, z, road.paths) < 0.05)) continue;
          plant(sq.geo, sq.colors, x, z, sq.scale ?? 1.9);
          break;
        }
      }
    }
    // Pomar em grade (`Theme.orchard`): um setor de prado vizinho de um setor de vila ou de lavoura da mesma peça. As fileiras correm
    // paralelas à borda do setor, a partir dela; cada árvore só entra em chão livre, seco e fora da via e das casas. Gerador próprio.
    const orc = theme.orchard;
    if (orc) {
      const or = mulberry32((seed ^ 0x90a4ad) >>> 0);
      const roll = or(), pickS = or();
      const near = (i: number) => edges[(i + 1) % 6] === T.Village || edges[(i + 5) % 6] === T.Village || edges[(i + 1) % 6] === T.Field || edges[(i + 5) % 6] === T.Field;
      const secs = [0, 1, 2, 3, 4, 5].filter((i) => edges[i] === T.Grass && near(i));
      if (roll < orc.chance && secs.length && !opts.center) {
        const i = secs[Math.floor(pickS * secs.length) % secs.length], pitch = orc.pitch ?? 0.18;
        const [mx, mz] = edgeMid(i), nx = mx / INR, nz = mz / INR, tx = -nz, tz = nx;
        for (let d = INR - 0.11; d > 0.3; d -= pitch) {
          // Meia largura do setor nesta distância do centro (60° de abertura), menos a folga para o setor vizinho.
          const half = d * Math.tan(Math.PI / 6) - 0.07;
          for (let u = -Math.floor(half / pitch) * pitch; u <= half + 1e-6; u += pitch) {
            const x = nx * d + tx * u + (or() - 0.5) * 0.012, z = nz * d + tz * u + (or() - 0.5) * 0.012;
            if (!free(x, z, 0.07) || !offWalls(x, z, 0.12) || inGlade(x, z)) continue;
            if (field && field.e(x, z) < 0.04) continue;
            if (road.paths.length && distToPaths(x, z, road.paths) < 0.06) continue;
            const s = (orc.scale ?? 0.62) * TREE_SCALE * (0.94 + or() * 0.12);
            D(`tree:${orc.geo}`, x, 0, z, or() * Math.PI * 2, [s, s * (0.95 + or() * 0.1), s], vary(or, tc(pick(or, orc.colors)), 0.06));
            taken.push([x, z]);
            trees.push([x, z, s]);
          }
        }
      }
    }
  }

  // --- Lugares da vila que os detalhes e as luzes de rua consultam: dentro da peça, fora da estrada, da água, das ruas e das casas.
  const offRoad = (x: number, z: number, m: number) => !road.paths.length || distToPaths(x, z, road.paths) > m;
  const dry = (x: number, z: number, m: number) => !field || field.e(x, z) - (shape.lake ? BANK_EXTRA : 0) > m;
  // Distância do ponto ao trecho a-b (ruas da vila e caminhos das portas).
  const segDist = (x: number, z: number, a: V2, b: V2) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
  };
  const offLane = (x: number, z: number, m: number) => vSectors.every(i => {
    const pts = streets[i];
    for (let j = 1; j < pts.length; j++) if (segDist(x, z, pts[j - 1], pts[j]) <= ROW_LANE + m) return false;
    return true;
  });
  // Retângulo de cada casa no chão (com a folga da fundação, que já conta o que a Paisagem viva alarga).
  const homes = decos.filter((o) => o.key.startsWith('wall:')).map((o) => {
    const body = BODY[theme.houses[Number(o.key.slice(5))].body];
    const house = houses.find((h) => h.x === o.x && h.z === o.z);
    // A meia-volta da fachada não troca a ordem sorteada dos lados do quintal. Mudar os adereços daqui
    // desloca obstáculos de navegação, inclusive nas rotas de rebanho.
    const angle = house?.yardAngle ?? o.ry;
    return { x: o.x, z: o.z, cs: Math.cos(angle), sn: Math.sin(angle), hw: body.w * o.sx * FOOT_HALF, hd: body.d * o.sz * FOOT_HALF, door: house?.door, sides: [false, false, false, false], bloom: false };
  });
  type Home = (typeof homes)[number];
  const offHomes = (x: number, z: number, m: number, skip?: Home) => homes.every((h) => h === skip || Math.abs((x - h.x) * h.cs - (z - h.z) * h.sn) > h.hw + m || Math.abs((x - h.x) * h.sn + (z - h.z) * h.cs) > h.hd + m);

  // --- Luz de rua (Theme.streetLight, estudo da luz, onda 2): o lampião do tema na pracinha, numa parte das ruas da vila, na beira
  // da água da peça de vila e na estrada que passa por ela. Gerador à parte e antes dos detalhes vivos, sem ler a camada nem a
  // encosta: a luz fica onde está quando o mapa cresce, e os detalhes desviam dela. Só o que a peça refeita muda em volta (a margem
  // do canal vivo, uma árvore que saiu do lugar) a move, e aí o `World` leva a poça junto (`lampSweep`).
  const street = streetBase ? undefined : theme.streetLight;
  const lit: V2[] = [];
  let villageLit = 0;
  /** Põe a luz de rua com a frente virada para (`fx`, `fz`), se o lugar estiver livre e longe de outra luz da peça. */
  const lamp = (x: number, z: number, fx: number, fz: number, apart = 0.3) => {
    if (adro?.blocks(x, z, 0.02)) return false;
    if (!inHex(x, z, 0.07) || !free(x, z, 0.05) || !offHomes(x, z, 0.035) || !dry(x, z, 0.03) || !offRoad(x, z, 0.035)) return false;
    if (lit.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < apart)) return false;
    D(STREET_LIGHT, x, 0, z, Math.atan2(fx, fz), 1, tc(street!.color));
    taken.push([x, z]);
    lit.push([x, z]);
    return true;
  };
  // Temas com `roadLamps`: a luz de rua do tema ao longo de toda estrada, no lugar da lanterna comum, mais espaçada e em lados
  // alternados (entre uma poça e outra sobra chão escuro), com a frente para a estrada.
  if (street && theme.roadLamps) {
    for (const p of road.paths) {
      alongPath(p.pts, 0.25, STREET_ROAD_STEP, (cx, cz, tx, tz, k) => {
        const sd = k % 2 ? -1 : 1;
        lamp(cx - tz * sd * (p.hw + 0.05), cz + tx * sd * (p.hw + 0.05), tz * sd, -tx * sd, 0.24);
      });
    }
  }
  if (street && vSectors.length && !opts.center) {
    const sr = mulberry32((seed ^ STREET_SEED) >>> 0);
    /** As luzes da vila têm teto por peça (as da estrada toda, acima, não contam). */
    const villageLamp = (x: number, z: number, fx: number, fz: number, apart?: number) => {
      if (villageLit >= STREET_MAX || !lamp(x, z, fx, fz, apart)) return false;
      villageLit++;
      return true;
    };
    // Pracinha: ao lado do poço, na direção de um canto da peça (entre uma rua e outra).
    const c0 = Math.floor(sr() * 6);
    if (decos.some((o) => isWell(o.key) && o.x === 0 && o.z === 0)) {
      for (let k = 0; k < 6; k++) {
        const [kx, kz] = corner((c0 + k) % 6), l = Math.hypot(kx, kz) || 1;
        if (villageLamp((kx / l) * 0.105, (kz / l) * 0.105, -kx, -kz)) break;
      }
    }
    // Ruas: uma luz na beira de parte delas, a meio caminho entre a borda e o centro, do lado que estiver livre.
    for (const i of vSectors) {
      const roll = sr(), along = 0.34 + sr() * 0.22, side0 = sr() < 0.5 ? 1 : -1;
      if (roll >= (street.lane ?? STREET_LANE)) continue;
      const [mx, mz] = edgeMid(i), l = Math.hypot(mx, mz) || 1, ux = mx / l, uz = mz / l;
      place: for (const d of [along, along + 0.14, along - 0.12]) {
        const { p, t } = nearestOnPaths(ux * d, uz * d, [{ pts: streets[i], hw: 0 }]);
        for (const sd of [side0, -side0]) {
          const x = p[0] + t[1] * sd * 0.075, z = p[1] - t[0] * sd * 0.075;
          // Sem `clear`: ele lê a encosta, que muda com as vizinhas, e a luz tem de ficar onde está.
          if (offRoad(x, z, 0.05) && dry(x, z, 0.05) && villageLamp(x, z, -t[1] * sd, t[0] * sd)) break place;
        }
      }
    }
    // Beira d'água: uma luz rente à margem, perto das casas. É a que o reflexo da água mostra (`U.lampGlint`).
    if (field && homes.length) {
      const roll = sr();
      let best: [number, number, number, number] | null = null, bestD = 0.42;
      for (let k = 0; k < 16; k++) {
        const x = (sr() - 0.5) * 1.6, z = (sr() - 0.5) * 1.6;
        if (roll >= (street.bank ?? STREET_BANK)) continue;
        const d = field.e(x, z) - (shape.lake ? BANK_EXTRA : 0);
        if (d < 0.035 || d > 0.075 || !offLane(x, z, 0.03)) continue;
        const near = Math.min(...homes.map((h) => Math.hypot(h.x - x, h.z - z)));
        if (near >= bestD) continue;
        const e = 0.02, gx = field.e(x + e, z) - field.e(x - e, z), gz = field.e(x, z + e) - field.e(x, z - e);
        if (Math.hypot(gx, gz) < 1e-4) continue;
        (bestD = near), (best = [x, z, gx, gz]);
      }
      // A frente olha para a terra (a rua da margem), de costas para a água.
      if (best) villageLamp(best[0], best[1], best[2], best[3], 0.22);
    }
    // Estrada que passa pela peça de vila (nos temas com `roadLamps` a estrada toda já tem as dela).
    if (!theme.roadLamps && road.paths.length) {
      const path = road.paths[Math.floor(sr() * road.paths.length)], n = path.pts.length, t0 = 0.3 + sr() * 0.4, side0 = sr() < 0.5 ? 1 : -1;
      place: for (const t of [t0, t0 + 0.2, t0 - 0.2]) {
        const i = Math.max(1, Math.min(n - 2, Math.round(t * (n - 1))));
        const [ax, az] = path.pts[i - 1], [bx, bz] = path.pts[i + 1], [px, pz] = path.pts[i], l = Math.hypot(bx - ax, bz - az) || 1;
        for (const sd of [side0, -side0]) {
          const nx = (-(bz - az) / l) * sd, nz = ((bx - ax) / l) * sd;
          if (offLane(px + nx * (path.hw + 0.05), pz + nz * (path.hw + 0.05), 0.02) && villageLamp(px + nx * (path.hw + 0.05), pz + nz * (path.hw + 0.05), -nx, -nz)) break place;
        }
      }
    }
  }

  // Afastamento local do rebanho, sem consumir o sorteio da peça nem mover a cerca da interação. Corre antes dos detalhes vivos e de novo a
  // cada camada deles, só com os bichos novos: quem já estava na peça não muda de lugar quando ela cresce.
  const homeRoom = (x: number, z: number) => {
    let gap = Infinity;
    for (const h of homes) {
      const dx = x - h.x, dz = z - h.z;
      gap = Math.min(gap, Math.max(Math.abs(dx * h.cs - dz * h.sn) - h.hw, Math.abs(dx * h.sn + dz * h.cs) - h.hd));
    }
    return gap;
  };
  /**
   * Quem cuida do cercado e a fogueira dele, quando nascem rente a um bicho, passam ao chão livre mais perto: dentro da cerca, entre ela e
   * os bichos, se couber, ou logo ao lado dela. A 0,14 do meio os dois caíam em cima dos bichos (29/12/2026).
   */
  const tendPen = (pen: Deco) => {
    const R = PEN_R * pen.sx, others = decos.filter((d) => d.key === 'animal');
    for (const d of decos) {
      if ((d.key !== 'fire' && !d.key.startsWith('folk:')) || Math.hypot(d.x - pen.x, d.z - pen.z) > 0.24) continue;
      const a0 = Math.atan2(d.z - pen.z, d.x - pen.x);
      const crowded = others.some((o) => Math.hypot(o.x - d.x, o.z - d.z) < 0.1) || homeRoom(d.x, d.z) < 0.03;
      if (crowded) search: for (const gap of [0.1, 0.085]) for (const r of [R - 0.05, R + 0.05, R + 0.08]) for (let j = 0; j < 24; j++) {
        const a = a0 + Math.ceil(j / 2) * (j % 2 ? 1 : -1) * (Math.PI / 12), x = pen.x + Math.cos(a) * r, z = pen.z + Math.sin(a) * r;
        if (others.some((o) => Math.hypot(o.x - x, o.z - z) < gap) || homeRoom(x, z) < 0.03 || !dryRing(x, z, 0.03)) continue;
        d.x = x;
        d.z = z;
        if (d.key !== 'fire') d.ry = yawTo(pen.x - x, pen.z - z);
        break search;
      }
      others.push(d);
      // O que entra depois (o rebanho solto, os detalhes vivos) desvia do cercado do tamanho que ele ficou e de quem está junto dele.
      reserved.push([d.x, d.z, 0.05]);
    }
    reserved.push([pen.x, pen.z, R]);
  };
  /** O chão seco e livre mais perto do ponto, para um bicho ou uma pessoa. */
  const foothold = (x: number, z: number, others: readonly Deco[]): V2 | null => {
    for (let i = 0; i <= 14; i++) for (let j = 0; j < (i ? 16 : 1); j++) {
      const px = x + Math.cos(j * Math.PI / 8) * i * 0.03, pz = z + Math.sin(j * Math.PI / 8) * i * 0.03;
      if (garden && Math.hypot(px, pz) < gardenR + 0.05) continue;
      if (dryRing(px, pz, 0.045) && homeRoom(px, pz) >= 0.05 && others.every((o) => Math.hypot(o.x - px, o.z - pz) >= 0.12)) return [px, pz];
    }
    return null;
  };
  // Quem trabalha na construção de borda e ficou debaixo de uma casa (a fundação o tiraria da peça) dá um passo para o lado.
  for (const d of hands) if (homeRoom(d.x, d.z) < 0.02) {
    const at = foothold(d.x, d.z, decos.filter((o) => o !== d && !!o.anim));
    if (at) [d.x, d.z] = at;
    d.y = groundY(d.x, d.z);
  }
  const loose: Deco[] = [];
  let herdSeen = 0;
  const settleHerd = () => {
    if (!figures && !(dairyHerd && theme.animals.coat === 'friesian')) return;
    const herd = decos.slice(herdSeen).filter((d) => d.key === 'animal'), from = loose.length;
    for (const d of decos.slice(herdSeen)) if (d.key === 'fence') {
      const group = herd.filter((a) => Math.hypot(a.x - d.x, a.z - d.z) < 0.095);
      if (group.length !== 3) continue;
      // A cerca cresce até onde o anel inteiro fica no seco, dentro da peça e fora da via.
      const fit = PEN_SCALES.find((k) => dryRing(d.x, d.z, k * PEN_R));
      if (!fit) {
        // Cunha de terra entre dois braços de rio: não cabe cerca. Os bichos pastam soltos na margem, com quem cuida deles.
        decos.splice(decos.indexOf(d), 1);
        const keeper = decos.find((o) => o.key.startsWith('folk:') && Math.hypot(o.x - d.x, o.z - d.z) < 0.24);
        const placed: Deco[] = [], fire = decos.findIndex((o) => o.key === 'fire' && Math.hypot(o.x - d.x, o.z - d.z) < 0.12);
        if (fire >= 0) decos.splice(fire, 1);
        for (const o of keeper ? [...group, keeper] : group) {
          const at = foothold(d.x, d.z, placed);
          if (!at) {
            decos.splice(decos.indexOf(o), 1);
            continue;
          }
          [o.x, o.z] = at;
          o.y = groundY(o.x, o.z);
          placed.push(o);
        }
        for (const a of group) herd.splice(herd.indexOf(a), 1);
        continue;
      }
      d.sx = d.sz = fit;
      penHerd(group, d, groundY, figures ? (x, z) => Math.min(homeRoom(x, z), field ? field.e(x, z) - 0.03 : Infinity) : undefined);
      tendPen(d);
      for (const a of group) herd.splice(herd.indexOf(a), 1);
    }
    herdSeen = decos.length;
    loose.push(...herd);
    spaceHerd(loose, (x, z) =>
      inHex(x, z, 0.08) && clear(x, z) > 0.09 && offHomes(x, z, 0.08) && free(x, z, 0.065) &&
      edges[(Math.floor(Math.atan2(z, x) * 3 / Math.PI) + 6) % 6] === T.Grass, groundY,
      figures ? (x, z) => homeRoom(x, z) >= 0.088 && inHex(x, z, 0.085) : undefined, from);
  };
  settleHerd();

  // Seara e cafezal: o que veio depois das plantas (quintal, poço, galpão) abre a roda dele no trigo; a faixa da divisa recua
  // mais. Antes dos detalhes vivos, que só podem acrescentar.
  if (lavCells?.some((cs) => cs.some(({ crop: { style } }) => CROP_LAYOUT[style].dense || CROP_LAYOUT[style].lanes))) {
    const solid = decos.flatMap((d): [number, number, number, number][] => {
      const m = SEARA_ROOM.find(([re]) => re.test(d.key));
      return m ? [[d.x, d.z, m[1] ** 2, m[2] ** 2]] : [];
    });
    for (let k = decos.length - 1; k >= 0; k--) {
      const d = decos[k], edge = fringe.has(d);
      if ((edge || d.key.startsWith('crop:')) && solid.some(([x, z, near, wide]) => (d.x - x) ** 2 + (d.z - z) ** 2 < (edge ? wide : near))) decos.splice(k, 1);
    }
    herdSeen = decos.length; // o rebanho dos detalhes se conta a partir daqui
  }

  // --- Banca (tema com adro): a pegada inteira fora das ruas desenhadas, do adro, do marco e das casas (crescidas).
  // As casas não mudam mais daqui em diante.
  const homeRoofs = !yardPlan ? [] : decos.filter((d) => d.key.startsWith('wall:')).map((w) => {
    const [hw, hd] = opts.houses?.[Number(w.key.slice(5))]?.eaves ?? [0.14, 0.14], [, gx, gz] = houseGrowth(w.x, w.z, 3);
    return roofLot(w.x, w.z, w.ry, w.sx * gx * hw, w.sz * gz * hd);
  });
  /** Onde banca não pisa, do teste mais barato ao mais caro: casa, adro, marco, água, rua e estrada desenhadas. */
  const blockers = yardPlan && homeRoofs.concat(adro?.strip ?? []);
  const drawn = yardPlan && noStall.concat(laneSpans);
  const lotBlocked = (lot: ReturnType<typeof roofLot>) =>
    blockers!.some((h) => !separateLots(lot, h)) || !offMark(lot, landmarkRadius) ||
    // Canto na água ou na beira rebaixada dela.
    (!!field && cornersOf(lot).some(([a, b]) => field.e(a, b) < 0.04)) ||
    drawn!.some(([i, to]) => {
      for (; i < to; i += 9) if (onTriangle(lot, g.pos.a, i)) return true;
    });
  const stallBlocked = (x: number, z: number, ry: number, scale: number) => lotBlocked(stallLot(x, z, ry, scale));
  const stallColors = theme.details?.stalls;
  if (adro && fairDrawn && stallColors && (opts.tier ?? 0) >= yardPlan!.tier) {
    const spots: Stall[] = [];
    for (const side of [-1, 1]) {
      const spot = [...adro.stalls, ...adro.stallsAt(side)].find((o) =>
        o && !stallBlocked(o.x, o.z, o.ry, 1.1) && spots.every((p) => separateLots(p.roof, o.roof)) &&
        // Nem árvore, pedra ou outro enfeite onde ela vai (o miúdo sai de baixo dela).
        !decos.some((d) => /^(tree:|prop:|rock|wood)/.test(d.key) && !separateLots(roofLot(d.x, d.z, 0, 0, 0), o.roof)));
      if (spot) spots.push(spot);
    }
    if (spots.length === 2) for (const [i, { x, z, ry, roof }] of spots.entries()) {
      // O mato e o canteiro que ficariam debaixo dela saem.
      for (let n = decos.length - 1; n >= 0; n--) {
        const d = decos[n];
        if (/^(grass|flower|bush|mureta|ground:)/.test(d.key) && !separateLots(roof, roofLot(d.x, d.z, 0, 0.01, 0.01))) decos.splice(n, 1);
      }
      D('prop:banca', x, 0, z, ry, 1.1, tc(stallColors[i % stallColors.length]));
      fairStalls.add(decos[decos.length - 1]);
      taken.push([x, z]);
    }
  }

  // --- Detalhes vivos (Theme.details, onda V do plano visual): enfeites ao lado das casas e bancas na pracinha, lavrador e espantalho
  // na lavoura, rebanho com pastor no prado e lavadeira na margem. Gerador à parte e depois de tudo o mais: o resto da peça não muda,
  // e o tema sem `details` não gasta nada. Só usa kits próprios (`prop:<kit>`, `scarecrow`, `folk:staff`, `folk:wash`) e os que já existem.
  const det = theme.details;
  if (det) {
    const tier = Math.max(0, Math.min(TIER_MAX, Math.floor(opts.tier ?? 0)));
    const plotFree = (x: number, z: number) => !fieldSpots.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < pr * 1.2);
    const grassSecs = [0, 1, 2, 3, 4, 5].filter((i) => edges[i] === T.Grass);
    const forestSecs = [0, 1, 2, 3, 4, 5].filter((i) => edges[i] === T.Forest);
    const plaza = decos.some((o) => isWell(o.key) && o.x === 0 && o.z === 0);
    const specsAt = (where: DetailWhere, t: number) => (det.scatter ?? []).filter((sp) => sp.where === where && (sp.tier ?? 0) <= t).map((sp) => [sp, sp.weight] as const);
    const tone = (sp: DetailSpec, pickC: number, shade: number) => tc(sp.colors[Math.floor(pickC * sp.colors.length)]).clone().multiplyScalar(0.94 + shade * 0.12);
    /**
     * Onde a banca fica (tema com adro): no lugar sorteado, se não pisar rua, adro, casa ou marco; senão, no ponto livre mais perto, em
     * espiral. Sem nenhum, ela não sai. Sem sorteio: o resto da peça não muda.
     */
    const stallSpot = (x: number, z: number, ry: number, scale: number): V2 | null => {
      for (let k = 0; k < 120; k++) {
        const a = x + (k / 256) * Math.cos(k), b = z + (k / 256) * Math.sin(k);
        if (!yardPlan || ((!k || (inHex(a, b, 0.07) && free(a, b, 0.07) && offHomes(a, b, 0.045) && clear(a, b) > 0.06)) && !stallBlocked(a, b, ry, scale))) return [a, b];
      }
      return null;
    };
    const lost: [number, number, number, number, THREE.Color][] = [];
    /** O lugar novo das bancas que andaram, já em `taken`: antes de andarem ele estava livre. */
    const shifted: V2[] = [];
    /** `find` como seria sem banca nenhuma ter andado nem saído: o que só falta por causa das que andaram também volta, sem repetir. */
    const unshifted = <R>(find: () => R) => {
      const kept = taken.slice();
      for (const p of shifted) taken.splice(taken.indexOf(p), 1);
      taken.push(...lost.map(([x, z]): V2 => [x, z]));
      const found = find();
      taken.splice(0, taken.length, ...kept);
      return found;
    };
    /** Põe o detalhe parado: `fx`, `fz` é para onde a frente do kit (+z) olha. */
    const put = (sp: DetailSpec, x: number, z: number, fx: number, fz: number, pickC: number, shade: number) => {
      const ry = Math.atan2(fx, fz), s = sp.scale ?? 1;
      const at = sp.kit === 'banca' ? stallSpot(x, z, ry, s) : [x, z];
      // O lugar sorteado fica reservado mesmo sem a banca: o resto da peça não muda.
      taken.push([x, z]);
      if (at) {
        D(`prop:${sp.kit}`, at[0], 0, at[1], ry, s, tone(sp, pickC, shade));
        taken.push(at as V2);
        if (at[0] !== x || at[1] !== z) shifted.push(at as V2);
      } else lost.push([x, z, ry, s, tone(sp, pickC, shade)]);
    };

    // Tema com adro, fora do miolo: a banca que não coube perto do lugar sorteado, e o vendedor que não cabe atrás da dele, procuram no
    // resto da peça, no fim da camada. Não reservam nada em `taken` e desviam do que a peça tem no último degrau (`full`), então o
    // resto fica como estava, cada camada só acrescenta e quem foi reachado não muda de lugar quando a vila cresce.
    let full: Deco[] | undefined, found = 0;
    /** A praça: o lugar sorteado da primeira banca, ela depois de reachada (se foi) e se o vendedor dela ainda procura lugar. */
    let drawnStall: V2 | null = null, refound: [number, number, number] | null = null, seller = false;
    /** A pegada do que há na peça, feita uma vez por enfeite: a busca pergunta por ela milhares de vezes. */
    const lots = new Map<Deco, ReturnType<typeof roofLot> | null>();
    const lotOf = (d: Deco) => {
      if (/^(wall|roof|landmark|grass|flower)/.test(d.key)) return null;
      if (d.key === 'prop:banca') return stallLot(d.x, d.z, d.ry, d.sx);
      const box = opts.kitBox?.(d.key, d.sy);
      if (!box) return null;
      const [x0, x1, z0, z1] = box, u = ((x0 + x1) / 2) * d.sx, v = ((z0 + z1) / 2) * d.sz, c = Math.cos(d.ry), s = Math.sin(d.ry);
      return roofLot(d.x + u * c + v * s, d.z - u * s + v * c, d.ry, ((x1 - x0) / 2) * d.sx, ((z1 - z0) / 2) * d.sz);
    };
    /** Livre de casa, rua, estrada, adro, água e marco (`lotBlocked`) e sem nada em pé onde vai (o capim e a flor não contam). */
    const vacant = (lot: ReturnType<typeof roofLot>) => {
      const clear = (d: Deco) => {
        let own = lots.get(d);
        if (own === undefined) lots.set(d, (own = lotOf(d)));
        return !own || separateLots(lot, own);
      };
      // A lavoura e o junco variam com a qualidade: valem os da referência, montada sempre com o detalhe inteiro.
      return !lotBlocked(lot) && decos.every((d) => /^(crop|reed)/.test(d.key) || clear(d)) && (full ??= buildTile(edges, seed, theme, { ...opts, tier: 3, detail: 1 }, true).decos).every(clear);
    };
    /** Inteira dentro da peça e sem canto no ar: nada de chão rebaixado (barranco, leito) debaixo dela. */
    const firm = (lot: ReturnType<typeof roofLot>) => {
      if (!cornersOf(lot).every(([a, b]) => inHex(a, b, 0))) return false;
      const p = g.pos.a;
      for (let i = 0; i < groundEnd; i += 9) if (Math.min(p[i + 1], p[i + 4], p[i + 7]) < -0.008 && onTriangle(lot, p, i)) return false;
      return true;
    };
    /** Os giros tentados, em oitavos de volta, do mais parecido ao oposto. */
    const TURNS = [0, 1, -1, 2, -2, 3, -3, 4];
    const relocate = ([x, z, ry, s, color]: (typeof lost)[number]): [number, number, number] | null => {
      // Do lugar sorteado para fora, em espiral pela peça toda, só em vila e prado; em cada ponto, outros giros.
      for (let k = 0; k < 2400; k++) {
        const r = 0.02 * Math.sqrt(k), a = x + r * Math.cos(k * 2.4), b = z + r * Math.sin(k * 2.4), land = edges[sectorAt(a, b)];
        if (!inHex(a, b, 0.07) || (land !== T.Village && land !== T.Grass) || lotBlocked(roofLot(a, b, 0, 0.01, 0.01))) continue;
        for (const turn of TURNS) {
          const to = ry + (turn * Math.PI) / 4, lot = stallLot(a, b, to, s);
          if (!vacant(lot) || !firm(lot)) continue;
          D('prop:banca', a, 0, b, to, s, color);
          return [a, b, to];
        }
      }
      return null;
    };
    /** O vendedor atrás da banca; se não der, aos lados e à frente, cada vez mais longe. */
    const placeSeller = (x: number, z: number, ry: number) => {
      for (const d of [0.05, 0.07, 0.09, 0.12, 0.16]) for (const turn of TURNS) {
        const way = ry + Math.PI + (turn * Math.PI) / 4, a = x + d * Math.sin(way), b = z + d * Math.cos(way), lot = roofLot(a, b, 0, 0.012, 0.012);
        if (!inHex(a, b, 0.05) || !vacant(lot)) continue;
        D('folk:plain', a, 0, b, yawTo(x - a, z - b), 1, shirt(11), 'watch');
        return;
      }
    };

    // Um lado livre de uma casa, encostado na parede, longe da rua e do caminho da porta: [x, z, para fora x, para fora z].
    const yardSpot = (h: Home, side0: number, along: number, gap: number, room: number): [number, number, number, number] | null => {
      for (let k = 0; k < 4; k++) {
        const side = (side0 + k) % 4;
        if (h.sides[side]) continue;
        // Lados 0 e 2: ao longo da largura (±v); 1 e 3: ao longo da profundidade (±u).
        const u = side % 2 ? (side === 1 ? 1 : -1) * (h.hw + gap) : along * h.hw * 1.2;
        const v = side % 2 ? along * h.hd * 1.2 : (side === 0 ? 1 : -1) * (h.hd + gap);
        const x = h.x + u * h.cs + v * h.sn, z = h.z - u * h.sn + v * h.cs;
        if (!inHex(x, z, 0.08) || !free(x, z, room) || clear(x, z) < 0.06 || !offLane(x, z, 0.05) || !offHomes(x, z, 0.045, h)) continue;
        if (h.door && segDist(x, z, [h.x, h.z], h.door) < 0.05) continue;
        h.sides[side] = true;
        return [x, z, side % 2 ? Math.sign(u) * h.cs : Math.sign(v) * h.sn, side % 2 ? -Math.sign(u) * h.sn : Math.sign(v) * h.cs];
      }
      return null;
    };
    // Um lugar na pracinha, entre uma rua e outra (na direção dos cantos da peça), a `rad` do poço.
    const plazaSpot = (c0: number, rad: number): V2 | null => {
      for (let k = 0; k < 6; k++) {
        const [kx, kz] = corner((c0 + k * 2 + (k >= 3 ? 1 : 0)) % 6), l = Math.hypot(kx, kz) || 1;
        const x = (kx / l) * rad, z = (kz / l) * rad;
        if (free(x, z, 0.07) && clear(x, z) >= 0.06 && offHomes(x, z, 0.045)) return [x, z];
      }
      return null;
    };
    // Um lugar na beira de uma parcela de plantação, fora dela.
    const plotEdge = (plot: number, ang: number, room = 0.06): V2 | null => {
      const [cx, cz, rad] = fieldSpots[plot];
      for (let k = 0; k < 6; k++) {
        const a = ang + k * 1.047, x = cx + Math.cos(a) * (rad * 1.2 + 0.02), z = cz + Math.sin(a) * (rad * 1.2 + 0.02);
        if (inHex(x, z, 0.06) && free(x, z, room) && clear(x, z) >= 0.04 && offHomes(x, z, 0.03) && plotFree(x, z)) return [x, z];
      }
      return null;
    };
    // Um ponto da margem, a uma distância `d0` a `d1` da água: [x, z, gradiente x, gradiente z] (o gradiente aponta para longe da água).
    const shoreSpot = (dr: Rng, d0: number, d1: number, tries: number, score?: (x: number, z: number) => number): [number, number, number, number] | null => {
      let best: [number, number, number, number] | null = null, bestS = Infinity;
      for (let k = 0; k < tries; k++) {
        const x = (dr() - 0.5) * 1.7, z = (dr() - 0.5) * 1.7, d = field!.e(x, z);
        if (d < d0 || d > d1 || !inHex(x, z, 0.12) || !free(x, z, 0.05) || !offRoad(x, z, 0.07) || !offHomes(x, z, 0.05)) continue;
        const e = 0.02, gx = field!.e(x + e, z) - field!.e(x - e, z), gz = field!.e(x, z + e) - field!.e(x, z - e);
        if (Math.hypot(gx, gz) < 1e-4) continue;
        const sc = score ? score(x, z) : 0;
        if (sc < bestS) (bestS = sc), (best = [x, z, gx, gz]);
        if (!score) break;
      }
      return best;
    };
    // Um ponto na beira da estrada: [x, z, para a estrada x, para a estrada z].
    const roadSpot = (dr: Rng): [number, number, number, number] | null => {
      for (let k = 0; k < 6; k++) {
        const path = road.paths[Math.floor(dr() * road.paths.length)], n = path.pts.length;
        const i = Math.max(1, Math.min(n - 2, Math.floor((0.2 + dr() * 0.6) * n))), side = dr() < 0.5 ? 1 : -1;
        const [ax, az] = path.pts[i - 1], [bx, bz] = path.pts[i + 1], [px, pz] = path.pts[i];
        const l = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / l) * side, nz = ((bx - ax) / l) * side;
        const x = px + nx * (path.hw + 0.045), z = pz + nz * (path.hw + 0.045);
        if (inHex(x, z, 0.07) && free(x, z, 0.06) && offRoad(x, z, 0.03) && dry(x, z, 0.04) && offHomes(x, z, 0.04) && offLane(x, z, 0.03) && plotFree(x, z)) return [x, z, -nx, -nz];
      }
      return null;
    };

    // O que uma camada deixa para a seguinte: a primeira banca (o vendedor fica atrás dela), o pastor (a fogueira é dele).
    let stall: V2 | null = null, shepherd: V2 | null = null, farmerPlot = -1, fenceAt = -1;
    // Divisas da peça: a direção do canto entre duas bordas vizinhas de terrenos diferentes, com vila ou lavoura de um dos lados.
    const land = (e: T) => e === T.Grass || e === T.Forest || e === T.Field || e === T.Village;
    const bounds: V2[] = [];
    for (let i = 0; i < 6; i++) {
      const a = edges[i], b = edges[(i + 1) % 6];
      if (a === b || !land(a) || !land(b) || !(a === T.Village || a === T.Field || b === T.Village || b === T.Field)) continue;
      const [ax, az] = edgeMid(i), [bx, bz] = edgeMid((i + 1) % 6), l = Math.hypot(ax + bx, az + bz) || 1;
      bounds.push([(ax + bx) / l, (az + bz) / l]);
    }
    // Cada camada tem o seu gerador e só lê o que as camadas de baixo puseram: a peça na camada 2 tem exatamente o que tinha na 1,
    // no mesmo lugar, e mais o que a 2 acrescenta. Nada some nem anda quando o mapa cresce em volta.
    for (let t = 0; t <= tier; t++) {
      const dr = mulberry32(((seed ^ 0xde7a11) + Math.imul(t, 0x9e3779b1)) >>> 0);

      // Quintal: mais um enfeite encostado num lado livre de parte das casas.
      const yard = specsAt('quintal', t);
      if (yard.length)
        for (const h of homes) {
          const roll = dr(), side0 = Math.floor(dr() * 4), along = dr() - 0.5, sp = weighted(dr, yard), cr = dr(), sh = dr();
          if (roll >= YARD_CHANCE[t]) continue;
          const at = yardSpot(h, side0, along, 0.06, 0.07);
          if (at) put(sp, at[0], at[1], at[2], at[3], cr, sh);
          else if (yardPlan && sp.kit === 'banca') {
            const was = unshifted(() => yardSpot(h, side0, along, 0.06, 0.07));
            if (was) lost.push([was[0], was[1], Math.atan2(was[2], was[3]), sp.scale ?? 1, tone(sp, cr, sh)]);
          }
        }
      // Verde de quintal: um arbusto ao pé da parede e, mais tarde, uma árvore pequena da mata do tema. Cópias de kits que já existem.
      if (t >= 1 && det.garden)
        for (const h of homes) {
          const roll = dr(), side0 = Math.floor(dr() * 4), along = dr() - 0.5, kind = weighted(dr, forestKinds), sc = dr(), ry = dr() * 6.28;
          const col = t === 1 ? vary(dr, tc(pick(dr, theme.bush))) : vary(dr, tc(pick(dr, kind.colors)), 0.1);
          if (roll >= det.garden) continue;
          const at = yardSpot(h, side0, along, t === 1 ? 0.05 : 0.085, t === 1 ? 0.06 : 0.085);
          if (!at || (t > 1 && inGlade(at[0], at[1]))) continue;
          if (t === 1) D('bush', at[0], 0, at[1], ry, 1 + sc * 0.5, col);
          else {
            const s = TREE_SCALE * (0.5 + sc * 0.16);
            D(`tree:${kind.geo}`, at[0], 0, at[1], ry, [s, s * 1.05, s], col);
          }
          taken.push([at[0], at[1]]);
        }

      // Pracinha: uma banca; depois outra e o vendedor atrás da primeira; depois os enfeites de praça e, por fim, as bandeirolas.
      if (plaza) {
        const c0 = Math.floor(dr() * 6), c1 = dr(), c2 = dr(), c3 = dr();
        if (det.stalls?.length && t <= 1) {
          const at = plazaSpot(c0, 0.13), color = tc(det.stalls[Math.floor(c1 * det.stalls.length)]);
          if (at) {
            const ry = Math.atan2(-at[0], -at[1]), to = stallSpot(at[0], at[1], ry, 1);
            taken.push(at);
            if (!t) drawnStall = at;
            if (to) {
              D('prop:banca', to[0], 0, to[1], ry, 1, color);
              taken.push(to);
              if (to[0] !== at[0] || to[1] !== at[1]) shifted.push(to);
              if (!t) stall = to;
            } else lost.push([at[0], at[1], ry, 1, color]);
          } else if (yardPlan) {
            const was = unshifted(() => plazaSpot(c0, 0.13));
            if (was) {
              if (!t) drawnStall = was;
              lost.push([was[0], was[1], Math.atan2(-was[0], -was[1]), 1, color]);
            }
          }
        }
        if (t === 1 && drawnStall) {
          // O vendedor fica do lado de fora da roda, atrás do balcão, de frente para o poço.
          const behind = ([x, z]: V2) => offHomes(x * 1.38, z * 1.38, 0.02) && free(x * 1.38, z * 1.38, 0.048);
          if (stall && behind(stall)) {
            const vx = stall[0] * 1.38, vz = stall[1] * 1.38;
            D('folk:plain', vx, 0, vz, yawTo(-vx, -vz), 1, shirt(11), 'watch');
            taken.push([vx, vz]);
            // Só procura outro lugar quem teria vendedor atrás do lugar sorteado.
          } else seller = !!yardPlan && unshifted(() => behind(drawnStall!));
        }
        const square = specsAt('praca', t);
        if (t >= 2 && square.length) {
          const sp = weighted(dr, square), at = plazaSpot(c0 + 1, 0.135);
          if (at) put(sp, at[0], at[1], -at[0], -at[1], c2, c3);
        }
        if (t >= 2 && det.bunting?.length) {
          const at = plazaSpot(c0 + (t === 2 ? 3 : 5), 0.2);
          if (at) {
            D('prop:bandeirolas', at[0], 0, at[1], Math.atan2(-at[0], -at[1]), 1, tc(det.bunting[Math.floor(c2 * det.bunting.length)]));
            taken.push(at);
          }
        }
        // Fogueira da praça (estudo da luz, onda 2): só no miolo da vila grande, com a roda de pedras. Gerador próprio, para as
        // outras camadas não mudarem; a poça de luz dela nasce quando a peça é refeita (`World.lampPool`).
        if (t === 3 && det.bonfire && !streetBase) {
          const br = mulberry32((seed ^ BONFIRE_SEED) >>> 0), roll = br(), corner0 = Math.floor(br() * 6);
          const at = roll < det.bonfire ? plazaSpot(corner0, 0.118) : null;
          if (at) {
            D('fire', at[0], 0, at[1], 0, 0.42, WHITE);
            for (let k = 0; k < 4; k++) D('rock', at[0] + Math.cos(k * 1.571 + 0.4) * 0.027, 0, at[1] + Math.sin(k * 1.571 + 0.4) * 0.027, k * 2, 0.42, tc(theme.rock));
            taken.push(at);
          }
        }
      }

      // Vila: galinhas ciscando num quintal, flores à porta, o cão sentado.
      if (homes.length) {
        const hRoll = dr(), hHome = Math.floor(dr() * homes.length), hSide = Math.floor(dr() * 4), hAlong = dr() - 0.5, hN = 2 + Math.floor(dr() * 3);
        const dRoll = dr(), dHome = Math.floor(dr() * homes.length), dCol = dr(), dTurn = dr();
        if (t === 1 && det.hens && hRoll < det.hens.chance) {
          const at = yardSpot(homes[hHome], hSide, hAlong, 0.075, 0.075);
          if (at) {
            taken.push([at[0], at[1]]);
            for (let k = 0; k < hN; k++) {
              const ang = dr() * Math.PI * 2, d = 0.012 + dr() * 0.02, x = at[0] + at[2] * 0.02 + Math.cos(ang) * d, z = at[1] + at[3] * 0.02 + Math.sin(ang) * d;
              const ry = dr() * 6, sc = randRange(dr, 0.9, 1.1), col = vary(dr, tc(pick(dr, det.hens.colors)), 0.04);
              if (offHomes(x, z, 0.03) && clear(x, z) > 0.03) D('yard:hen', x, 0, z, ry, sc, col, 'wander');
            }
          }
        }
        if (t >= 1)
          for (const h of homes) {
            const roll = dr(), col = tc(pick(dr, theme.flowers)), j = [dr(), dr(), dr(), dr(), dr(), dr()];
            if (roll >= BLOOM_CHANCE[t] || !h.door || h.bloom) continue;
            h.bloom = true;
            // Dois ou três pés de flor de cada lado da soleira (a porta fica no caminho, do lado da casa).
            const dx = h.door[0] - h.x, dz = h.door[1] - h.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
            for (let k = 0; k < 3; k++) {
              const sd = k % 2 ? 1 : -1, x = h.x + ux * (Math.min(h.hw, h.hd) + 0.022 + j[k] * 0.012) - uz * sd * (0.022 + j[k + 3] * 0.014), z = h.z + uz * (Math.min(h.hw, h.hd) + 0.022 + j[k] * 0.012) + ux * sd * (0.022 + j[k + 3] * 0.014);
              if (inHex(x, z, 0.05) && free(x, z, 0.02) && offHomes(x, z, 0.012) && offLane(x, z, 0.01) && clear(x, z) > 0.03) D('flower', x, 0, z, 0, 0.9 + j[k] * 0.3, col);
            }
          }
        if (t === 2 && det.dog && dRoll < det.dog.chance) {
          const h = homes[dHome];
          if (h.door) {
            // Sentado ao lado da soleira, olhando para a rua.
            const dx = h.door[0] - h.x, dz = h.door[1] - h.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, reach = Math.min(h.hw, h.hd) + 0.03;
            const x = h.x + ux * reach - uz * 0.03, z = h.z + uz * reach + ux * 0.03;
            if (inHex(x, z, 0.05) && free(x, z, 0.05) && offHomes(x, z, 0.012) && clear(x, z) > 0.03) {
              D('yard:dog', x, 0, z, yawTo(ux, uz) + (dTurn - 0.5) * 0.8, 1, tc(det.dog.colors[Math.floor(dCol * det.dog.colors.length)]), 'watch');
              taken.push([x, z]);
            }
          }
        }
      }

      // Beira da estrada.
      const way = specsAt('rua', t);
      if (t >= 1 && way.length && road.paths.length) {
        const roll = dr(), sp = weighted(dr, way), cr = dr(), sh = dr();
        const at = roll < SCATTER_CHANCE.rua ? roadSpot(dr) : null;
        if (at) put(sp, at[0], at[1], at[2], at[3], cr, sh);
      }

      // Lavoura: o lavrador capina na beira de uma parcela, virado para ela; o espantalho fica no meio de outra (ou na beira, nas
      // curvas de nível e no lago de gelo, onde a altura do miolo muda). Depois, a colheita na beira das parcelas e outro lavrador.
      if (fieldSpots.length) {
        const fRoll = dr(), fPlot = Math.floor(dr() * fieldSpots.length), fAng = dr() * Math.PI * 2;
        const sRoll = dr(), sPlot = Math.floor(dr() * fieldSpots.length), sAng = dr() * Math.PI * 2, sCol = dr(), sTurn = dr();
        const farmer = (plot: number) => {
          const at = plotEdge(plot, fAng);
          if (!at) return;
          D('folk:hoe', at[0], 0, at[1], yawTo(fieldSpots[plot][0] - at[0], fieldSpots[plot][1] - at[1]), 1, shirt(7 + t), 'tend');
          taken.push(at);
        };
        if (t === 0 && det.farmer && fRoll < det.farmer) farmer((farmerPlot = fPlot));
        if (t === 3 && det.farmer && fRoll < det.farmer && fieldSpots.length > 1) farmer(fPlot === farmerPlot ? (fPlot + 1) % fieldSpots.length : fPlot);
        if (t === 0 && det.scarecrow && sRoll < det.scarecrow.chance) {
          const [cx, cz, rad, top] = fieldSpots[fieldSpots.length > 1 && sPlot === fPlot ? (sPlot + 1) % fieldSpots.length : sPlot];
          const color = tc(det.scarecrow.colors[Math.floor(sCol * det.scarecrow.colors.length)]);
          // Uma casa do setor vizinho pode avançar sobre a parcela: aí o espantalho vai para a beira, como nas curvas de nível.
          const mx = cx + Math.cos(sAng) * rad * 0.2, mz = cz + Math.sin(sAng) * rad * 0.2;
          if (top >= 0 && free(mx, mz, 0.06) && offHomes(mx, mz, 0.03)) {
            D('scarecrow', mx, top + 0.0005, mz, sTurn * Math.PI * 2, 1, color);
            taken.push([mx, mz]);
          } else {
            const at = plotEdge(fieldSpots.length > 1 && sPlot === fPlot ? (sPlot + 1) % fieldSpots.length : sPlot, sAng);
            if (at) {
              D('scarecrow', at[0], 0, at[1], sTurn * Math.PI * 2, 1, color);
              taken.push(at);
            }
          }
        }
        const crop = specsAt('lavoura', t);
        if (t >= 1 && crop.length) {
          const roll = dr(), plot = Math.floor(dr() * fieldSpots.length), ang = dr() * Math.PI * 2, sp = weighted(dr, crop), cr = dr(), sh = dr();
          const at = roll < SCATTER_CHANCE.lavoura ? plotEdge(plot, ang, 0.07) : null;
          if (at) {
            const ox = at[0] - fieldSpots[plot][0], oz = at[1] - fieldSpots[plot][1], l = Math.hypot(ox, oz) || 1;
            put(sp, at[0], at[1], ox, oz, cr, sh);
            // Do miolo em diante a colheita se junta em fileira na beira da parcela: mais um ou dois ao lado do primeiro.
            for (let k = 1; t >= 2 && k <= t - 1; k++) {
              const sd = k % 2 ? 1 : -1, x = at[0] - (oz / l) * 0.052 * sd, z = at[1] + (ox / l) * 0.052 * sd;
              if (inHex(x, z, 0.06) && free(x, z, 0.047) && clear(x, z) >= 0.04 && offHomes(x, z, 0.03) && plotFree(x, z)) put(sp, x, z, ox, oz, (cr + k * 0.37) % 1, (sh + k * 0.41) % 1);
            }
          }
        }
      }

      // Pasto: um rebanho que pasta junto (cada bicho anda em volta do ponto onde nasceu) e, às vezes, o pastor de cajado olhando.
      // Depois, os enfeites do prado e a fogueira do pastor (acesa à noite).
      if (t === 0 && det.herd && grassSecs.length >= 2) {
        const roll = dr(), sec = grassSecs[Math.floor(dr() * grassSecs.length)], n = randInt(dr, det.herd.size[0], det.herd.size[1]), sRoll = dr(), sAng = dr() * Math.PI * 2;
        const p = roll < det.herd.chance ? samplePoint(dr, sec, 0.22, 0.16) : null;
        if (p && free(p[0], p[1], 0.1) && clear(p[0], p[1]) > 0.09 && offHomes(p[0], p[1], 0.06)) {
          for (let a = 0; a < n; a++) {
            const ang = dr() * Math.PI * 2, d = 0.03 + dr() * 0.06, ax = p[0] + Math.cos(ang) * d, az = p[1] + Math.sin(ang) * d;
            const ry = dr() * 6, sc = randRange(dr, 0.9, 1.12), col = vary(dr, tc(pick(dr, theme.animals.colors)), 0.05);
            if (offHomes(ax, az, 0.02) && clear(ax, az) > 0.03) D('animal', ax, 0, az, ry, sc, col, 'wander');
          }
          taken.push(p);
          const sx = p[0] + Math.cos(sAng) * 0.13, sz = p[1] + Math.sin(sAng) * 0.13;
          if (det.herd.shepherd && sRoll < det.herd.shepherd && inHex(sx, sz, 0.06) && free(sx, sz, 0.05) && clear(sx, sz) > 0.05 && offHomes(sx, sz, 0.03)) {
            D('folk:staff', sx, 0, sz, yawTo(p[0] - sx, p[1] - sz), 1, shirt(8), 'watch');
            taken.push((shepherd = [sx, sz]));
          }
        }
      }
      if (t >= 1 && grassSecs.length) {
        const mead = specsAt('prado', t);
        const roll = dr(), sec = grassSecs[Math.floor(dr() * grassSecs.length)], sp = mead.length ? weighted(dr, mead) : null, cr = dr(), sh = dr(), turn = dr() * Math.PI * 2;
        const p = sp && roll < SCATTER_CHANCE.prado ? samplePoint(dr, sec, 0.2, 0.14) : null;
        if (sp && p && free(p[0], p[1], 0.08) && clear(p[0], p[1]) > 0.06 && offHomes(p[0], p[1], 0.05) && plotFree(p[0], p[1])) put(sp, p[0], p[1], Math.sin(turn), Math.cos(turn), cr, sh);
        // Um tufo de flores do tema no pasto (miúdo de perto, mancha de cor de longe).
        const bRoll = dr(), bSec = grassSecs[Math.floor(dr() * grassSecs.length)], bCol = tc(pick(dr, theme.flowers)), bN = 5 + Math.floor(dr() * 3);
        const bp = det.meadow && bRoll < det.meadow ? samplePoint(dr, bSec, 0.2, 0.12) : null;
        if (bp && clear(bp[0], bp[1]) > 0.05 && offHomes(bp[0], bp[1], 0.04) && plotFree(bp[0], bp[1]))
          for (let k = 0; k < bN; k++) {
            const ang = dr() * Math.PI * 2, d = 0.012 + dr() * 0.045, x = bp[0] + Math.cos(ang) * d, z = bp[1] + Math.sin(ang) * d, sc = 0.9 + dr() * 0.4;
            if (inHex(x, z, 0.05) && free(x, z, 0.02) && clear(x, z) > 0.03 && offHomes(x, z, 0.012) && plotFree(x, z)) D('flower', x, 0, z, 0, sc, bCol);
          }
        const cRoll = dr(), cAng = dr() * Math.PI * 2;
        if (t === 2 && shepherd && det.campfire && cRoll < det.campfire) {
          const x = shepherd[0] + Math.cos(cAng) * 0.06, z = shepherd[1] + Math.sin(cAng) * 0.06;
          if (inHex(x, z, 0.06) && free(x, z, 0.05) && clear(x, z) > 0.04 && offHomes(x, z, 0.03)) {
            D('fire', x, 0, z, cAng, 0.36, WHITE);
            for (let k = 0; k < 3; k++) D('rock', x + Math.cos(cAng + 1 + k * 2.1) * 0.024, 0, z + Math.sin(cAng + 1 + k * 2.1) * 0.024, k * 2, 0.42, tc(theme.rock));
            taken.push([x, z]);
          }
        }
      }

      // Mata: a pilha de lenha, o toco ou os cestos na orla, e o lenhador ao lado de uma árvore.
      if (t >= 1 && forestSecs.length) {
        const wood = specsAt('mata', t);
        const roll = dr(), sec = forestSecs[Math.floor(dr() * forestSecs.length)], sp = wood.length ? weighted(dr, wood) : null, cr = dr(), sh = dr(), turn = dr() * Math.PI * 2;
        let p: V2 | null = null;
        for (let k = 0; k < 10 && sp && roll < SCATTER_CHANCE.mata && !p; k++) {
          const c = samplePoint(dr, sec, 0.14, 0.07);
          if (c && free(c[0], c[1], 0.062) && clear(c[0], c[1]) > 0.05 && offHomes(c[0], c[1], 0.05) && plotFree(c[0], c[1])) p = c;
        }
        if (sp && p) put(sp, p[0], p[1], Math.sin(turn), Math.cos(turn), cr, sh);
        const wRoll = dr(), wSec = forestSecs[Math.floor(dr() * forestSecs.length)];
        if (t === 2 && det.woodcutter && wRoll < det.woodcutter)
          for (let k = 0; k < 10; k++) {
            const c = samplePoint(dr, wSec, 0.14, 0.07);
            if (!c || !free(c[0], c[1], 0.048) || free(c[0], c[1], 0.08) || clear(c[0], c[1]) < 0.05 || !offHomes(c[0], c[1], 0.04) || !plotFree(c[0], c[1])) continue;
            // De frente para a árvore (ou o que houver) mais próxima.
            let near: V2 = [0, 0], nd = Infinity;
            for (const [tx, tz] of taken) {
              const d2 = (tx - c[0]) ** 2 + (tz - c[1]) ** 2;
              if (d2 < nd) (nd = d2), (near = [tx, tz]);
            }
            // O sorteio aceita 0,048 do meio da árvore, que é dentro do tronco de um bordo e da saia de uma conífera: o lenhador dá a volta e
            // para no pé dela, se houver lugar. `taken` guarda também o lugar sorteado, para o resto da peça mudar o mínimo.
            const trees = decos.filter((o) => o.key.startsWith('tree:')).map((o) => [o.x, o.z, (WIDE_FOOT[o.key.replace(/~$/, '')] ?? 0.055) * o.sx + 0.02] as const);
            const own = trees.find((o) => Math.hypot(o[0] - near[0], o[1] - near[1]) < 0.002)?.[2] ?? 0.06, dir = Math.atan2(c[1] - near[1], c[0] - near[0]), far = Math.max(own + 0.002, Math.sqrt(nd));
            const stuff = decos.filter((o) => /^(prop:|folk:|yard:)/.test(o.key)).map((o): V2 => [o.x, o.z]);
            let at = c;
            for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) {
              const f: V2 = [near[0] + Math.cos(dir + turn) * far, near[1] + Math.sin(dir + turn) * far];
              if (trees.some(([x, z, r]) => Math.hypot(x - f[0], z - f[1]) < r) || !inHex(f[0], f[1], 0.05) || clear(f[0], f[1]) < 0.04 || !offHomes(f[0], f[1], 0.04) || !plotFree(f[0], f[1])) continue;
              if ([...taken, ...stuff].some((o) => Math.hypot(o[0] - f[0], o[1] - f[1]) < 0.05)) continue;
              at = f;
              break;
            }
            D('folk:axe', at[0], 0, at[1], yawTo(near[0] - at[0], near[1] - at[1]), 1, shirt(12), 'chop');
            taken.push(c);
            if (at !== c) taken.push(at);
            break;
          }
      }

      // Cerca de divisa: dois lances retos na linha entre dois terrenos da peça (vila ou lavoura de um lado), do meio para a borda.
      // Lê de longe como terra demarcada. Uma divisa na camada 2, outra na 3.
      if (t >= 2 && det.fence?.length && bounds.length > t - 2) {
        const b0 = Math.floor(dr() * bounds.length), col = tc(det.fence[Math.floor(dr() * det.fence.length)]), sh = dr();
        if (t === 2) fenceAt = b0;
        const b = t === 2 ? b0 : (fenceAt + 1 + Math.floor(dr() * (bounds.length - 1))) % bounds.length;
        if (t === 2 || (fenceAt >= 0 && b !== fenceAt)) {
          const [ux, uz] = bounds[b];
          for (const rad of [0.4, 0.61]) {
            const x = ux * rad, z = uz * rad;
            if (!inHex(x, z, 0.1) || !free(x, z, 0.05) || !offHomes(x, z, 0.04) || !offRoad(x, z, 0.05) || !dry(x, z, 0.04) || !offLane(x, z, 0.03) || !plotFree(x, z)) continue;
            D(`prop:${det.fenceKit ?? 'divisa'}`, x, 0, z, Math.atan2(-uz, ux), 1, col.clone().multiplyScalar(0.94 + sh * 0.12));
            taken.push([x, z]);
          }
        }
      }

      // Beira d'água: a lavadeira ajoelhada na margem de uma peça com vila, virada para a água; depois, as redes e os cestos na
      // margem e o pescador de vara.
      if (field) {
        const wRoll = dr();
        if (t === 0 && det.washer && vSectors.length && wRoll < det.washer) {
          // Entre os pontos de margem que servem, fica o mais perto de uma casa (a lavadeira é da vila, não da outra margem do
          // lago), mas a um passo dela (WASH_HOME): colada na parede ela some atrás da fundação.
          const best = shoreSpot(dr, 0.014, 0.04, 60, (x, z) => Math.abs(homes.reduce((m, h) => Math.min(m, Math.hypot(h.x - x, h.z - z)), 9) - WASH_HOME));
          if (best) {
            D('folk:wash', best[0], 0, best[1], yawTo(-best[2], -best[3]), 1, shirt(9), 'scrub');
            taken.push([best[0], best[1]]);
          }
        }
        const shore = specsAt('margem', t);
        if (t >= 1 && shore.length) {
          const roll = dr(), sp = weighted(dr, shore), cr = dr(), sh = dr();
          const at = roll < SCATTER_CHANCE.margem ? shoreSpot(dr, 0.05, 0.1, 24) : null;
          if (at && clear(at[0], at[1]) > 0.04) put(sp, at[0], at[1], -at[2], -at[3], cr, sh);
        }
        const fRoll = dr();
        if (t === 2 && det.fisher && fRoll < det.fisher) {
          const at = shoreSpot(dr, 0.012, 0.03, 40);
          if (at) {
            D('folk:rod', at[0], 0, at[1], yawTo(-at[2], -at[3]), 1, shirt(10), 'cast');
            taken.push([at[0], at[1]]);
          }
        }
      }
      settleHerd();
      // Com a feira, as outras bancas da peça saem no fim: nada a procurar.
      if (yardPlan && !opts.villageCore && !fairStalls.size && !reference) {
        for (; found < lost.length; found++) {
          const o = lost[found], to = relocate(o);
          // Só a primeira banca da praça tem vendedor: ela é a perdida no lugar sorteado dela.
          if (o[0] === drawnStall?.[0]) refound = to;
        }
        const behind = stall ? [stall[0], stall[1], Math.atan2(-stall[0], -stall[1])] : refound;
        if (seller && behind) placeSeller(behind[0], behind[1], behind[2]);
        seller = false;
      }
    }
  }

  /** Pinta a terra batida do caminho: miolo pisado e beiras que se perdem no terreno de cada setor. */
  function layTrack(pts: V2[]) {
    const worn = tc(theme.ground[T.Village]).clone().lerp(tc(theme.roadBed), 0.2).multiplyScalar(0.84), WORN: Splat = [0, 0, 0, 0.99];
    let prev: { p: V3; c: THREE.Color; s: Splat }[] | undefined;
    pts.forEach(([x, z], k) => {
      const [ax, az] = pts[Math.max(0, k - 1)], [bx, bz] = pts[Math.min(pts.length - 1, k + 1)], l = Math.hypot(bx - ax, bz - az) || 1;
      // A largura oscila no meio da peça e é a mesma nas emendas.
      const w = TRACK.half * (1 + 0.2 * Math.sin(k * 1.9 + x * 7) * Math.min(1, k / 3, (pts.length - 1 - k) / 3));
      const row = [1.9, 0.8, -0.8, -1.9].map((f) => {
        const px = x - ((bz - az) / l) * w * f, pz = z + ((bx - ax) / l) * w * f, p: V3 = [px, rampY(px, pz) + 0.0043, pz];
        if (Math.abs(f) < 1) return { p, c: worn, s: WORN };
        const i = sectorAt(px, pz), [qx, qz] = corner(i), [rx, rz] = corner((i + 1) % 6), u = N / (qx * rz - qz * rx);
        return { p, ...topColor(i, (px * rz - pz * rx) * u, (qx * pz - qz * px) * u, px, pz) };
      });
      if (prev) for (let j = 0; j < 3; j++) {
        const [a, b, c, d] = [prev[j], prev[j + 1], row[j + 1], row[j]];
        g.tri(a.p, b.p, c.p, a.c, b.c, c.c, UP, a.s, b.s, c.s);
        g.tri(a.p, c.p, d.p, a.c, c.c, d.c, UP, a.s, c.s, d.s);
      }
      prev = row;
    });
  }
  // --- Caminho de sirga (`BuildOpts.tow`): a terra batida na margem do cavalo. Sem sorteio, e depois de tudo: o resto da peça não muda.
  let towpath: TileBuild['towpath'];
  if (opts.tow && field) {
    const { a, b } = opts.tow, axis = riverAxis({ edges, seed, special: opts.special } as TileDef, widths, a, b);
    if (axis.length > 1) towpath = { a, pts: towTrack(opts.tow, axis, field.e, widths, homeRoom) };
  }
  if (towpath && field) {
    const track = towpath.pts, bank = TRACK.off + 0.09;
    let kept = 0;
    for (const d of decos) {
      const away = trackDist(track, d.x, d.z), tree = d.key.startsWith('tree:');
      // A pegada cresce com a escala do pé; a árvore ainda engrossa com os estágios da Paisagem viva.
      const room = tree ? 0.065 * d.sx : d.key.startsWith('bush') ? 0.07 * d.sx : d.key.startsWith('prop:') ? 0.065 * d.sx : 0.012;
      // A corda passa entre o caminho e a água: árvore ali vai para o lado de fora, se couber; o miúdo sai só de cima da terra batida.
      if (tree && away < 0.17 && field.e(d.x, d.z) < bank) {
        const h = 0.012, e = field.e(d.x, d.z), gx = field.e(d.x + h, d.z) - field.e(d.x - h, d.z), gz = field.e(d.x, d.z + h) - field.e(d.x, d.z - h), l = Math.hypot(gx, gz) || 1;
        const x = d.x + (gx / l) * (bank - e), z = d.z + (gz / l) * (bank - e);
        if (trackDist(track, x, z) < TRACK.half + room || Math.hypot(x, z) > INR - 0.08 || homeRoom(x, z) < 0.06 || (road.paths.length && distToPaths(x, z, road.paths) < 0.12) || decos.some((o) => o !== d && !o.anim && /^(tree:|prop:|well|mill|logs|apiary|barn|silo)/.test(o.key) && Math.hypot(o.x - x, o.z - z) < 0.075)) continue;
        d.x = x;
        d.z = z;
        d.y = groundY(x, z);
      } else if (away < TRACK.half + room && TOW_CLEARS.test(d.key)) continue;
      decos[kept++] = d;
    }
    decos.length = kept;
    layTrack(track);
  }

  // Reserva também a garupa, o focinho e os nove milésimos de passeio.
  if (figures) for (const a of decos) if (a.key === 'animal' && homeRoom(a.x, a.z) < 0.09) {
    const step = Math.PI / 12;
    let run = 0, longest = 0, center = 0, best = -Infinity;
    for (let j = 0; j < 48; j++) {
      const angle = j * step, dx = Math.cos(angle) * a.sx, dz = -Math.sin(angle) * a.sx;
      const gap = Math.min(homeRoom(a.x + dx * 0.052, a.z + dz * 0.052) - 0.03,
        homeRoom(a.x - dx * 0.026, a.z - dz * 0.026) - 0.031);
      run = gap >= 0 ? run + 1 : 0;
      if (!longest && gap > best) { best = gap; center = angle; }
      if (run > longest) { longest = run; center = angle - step * (run - 1) / 2; }
    }
    if (longest < 24) {
      a.ry = center;
      a.herdArc = Math.max(0, (longest - 1) * step / 2);
    }
  }

  // --- A praça do Centro no nível da vila (`plaza.ts`). Sem sorteio e depois de tudo: o resto da peça não muda. O capim, o junco e a lavoura
  // variam com a qualidade, então não disputam lugar com ela: saem de baixo do que foi posto.
  if (opts.plaza) {
    const thin = /^(grass|reed|crop:|row:)/, others = decos.filter((d) => !/^(wall|roof):/.test(d.key) && !thin.test(d.key));
    const open = (x: number, z: number, r: number) => clear(x, z) > r && homeRoom(x, z) > r + 0.02 && inHex(x, z, 0.06) &&
      others.every((d) => Math.hypot(d.x - x, d.z - z) > r + (d.key.startsWith('tree:') ? 0.05 : 0.025));
    const items = plazaItems(theme, opts.plaza, flagField(theme), open);
    for (let k = decos.length - 1; k >= 0; k--) {
      const d = decos[k];
      // A banca e a pilha de lenha são compridas: a pegada delas é um retângulo virado como o objeto.
      if (thin.test(d.key) && items.some((i) => {
        const dx = d.x - i.x, dz = d.z - i.z, c = Math.cos(i.ry), n = Math.sin(i.ry), r = /^(flower|folk|rock)/.test(i.key) ? 0.02 : 0.055;
        return Math.abs(dx * c - dz * n) < (/banca|woodpile/.test(i.key) ? 0.13 : r) && Math.abs(dx * n + dz * c) < r;
      })) decos.splice(k, 1);
    }
    for (const i of items) D(i.key, i.x, 0, i.z, i.ry, i.s, tc(i.color), i.who ? 'watch' : undefined);
  }

  // A referência só serve pelos enfeites: o resto (sopé, drape, saia) não se calcula.
  if (reference) return { decos } as unknown as TileBuild;

  // Morro e sopé da serra no próprio chão (`mound.ts`). A serra é posta pela cota do terreno sem o sopé, que cobre o pé dela.
  const mound = relief && !reliefBase() && (relief.apron ?? 1) > 0 ? moundOf(relief, moundGap(relief)) : undefined;
  /** Plantas de prateleira que o sopé cobriu: saem com a clareira. */
  const covered = new Set<Deco>();
  if (mound && relief!.kind === 'peak') for (const d of decos) if (d.key === 'peak' || d.perch) d.y -= mound(relief!.x, relief!.z);
  // Encostas: decalques, ruas e parcelas seguem a malha do chão; as casas ganham fundação; o resto da decoração assenta no ponto onde está.
  if (hill) {
    const homes = decos.filter((o) => o.key.startsWith('wall:')).map((o) => {
      const body = BODY[theme.houses[Number(o.key.slice(5))].body];
      return { x: o.x, z: o.z, cs: Math.cos(o.ry), sn: Math.sin(o.ry), hw: body.w * o.sx * FOOT_HALF + DRAPE_RING, hd: body.d * o.sz * FOOT_HALF + DRAPE_RING };
    });
    const nearHome = (x: number, z: number) => homes.some((h) => Math.abs((x - h.x) * h.cs - (z - h.z) * h.sn) <= h.hw && Math.abs((x - h.x) * h.sn + (z - h.z) * h.cs) <= h.hd);
    const moved = g.drape(groundEnd, hill, nearHome, [iceSpans, bedSpans], dikeSpans, adro || alpine ? laneSpans : undefined);
    if (viaOut) viaOut.moved = { start: groundEnd, to: moved };
    if (bubbles) bubbles = [moved[(bubbles[0] - groundEnd) / 9], moved[(bubbles[1] - groundEnd) / 9]];
    // Daqui em diante a cota da peça tem o morro ou o sopé da serra; os decalques de cima ficam debaixo dele.
    hill.mound = mound;
    if (mound && relief!.kind === 'hill') hill.knoll = [relief!.x, relief!.z];
    const pads = new Map<string, number>();
    const decalEnd = g.pos.length;
    const blocks: { x: number; z: number; cs: number; sn: number; hw: number; hd: number; floor: number }[] = [];
    for (const d of decos) {
      if (!d.key.startsWith('wall:')) continue;
      const body = BODY[theme.houses[Number(d.key.slice(5))].body];
      const cs = Math.cos(d.ry), sn = Math.sin(d.ry), hw = body.w * d.sx * FOOT_HALF, hd = body.d * d.sz * FOOT_HALF;
      const local = (a: number, b: number): V3 => {
        const u = a * hw, v = b * hd, x = d.x + u * cs + v * sn, z = d.z - u * sn + v * cs;
        return [x, groundY(x, z) + hill.at(x, z), z];
      };
      // O chão desenhado sob a casa inteira, capas e arrimos dos patamares inclusive (`HillSurface.at` lê o mesmo triângulo da GPU):
      // uma grade pela área e uma fileira mais fina em cada lado. Cantos, meios dos lados e centro entram em qualquer grade.
      let high = -Infinity, low = Infinity, peakA = 0, peakB = 0;
      const sideLow = [Infinity, Infinity, Infinity, Infinity];
      for (let i = 0; i <= FOOT_GRID; i++) {
        for (let j = 0; j <= FOOT_GRID; j++) {
          const a = (2 * i) / FOOT_GRID - 1, b = (2 * j) / FOOT_GRID - 1, y = local(a, b)[1];
          if (y > high) (high = y), (peakA = a), (peakB = b);
          low = Math.min(low, y);
        }
      }
      // A quina de uma capa pode cair entre duas amostras: refina em volta do ponto mais alto da grade (dois passos de meia malha).
      for (let step = 1 / FOOT_GRID; step > 0.004; step /= 2) {
        const a0 = peakA, b0 = peakB;
        for (const [da, db] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]) {
          const a = Math.max(-1, Math.min(1, a0 + da * step)), b = Math.max(-1, Math.min(1, b0 + db * step)), y = local(a, b)[1];
          if (y > high) (high = y), (peakA = a), (peakB = b);
        }
      }
      const corners4: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let k = 0; k < 4; k++) {
        const [ax, bz] = corners4[k], [cx, dz] = corners4[(k + 1) % 4];
        for (let i = 0; i <= FOOT_EDGE; i++) {
          const f = i / FOOT_EDGE, y = local(ax + (cx - ax) * f, bz + (dz - bz) * f)[1];
          high = Math.max(high, y);
          low = Math.min(low, y);
          sideLow[k] = Math.min(sideLow[k], y);
        }
      }
      // O piso fica acima de todo o chão sob a casa: nenhuma capa passa por cima da fundação, então a junção não recorta. A fundação
      // é um bloco de pedra de paredes verticais que afunda até abaixo da menor cota de cada lado (a linha onde o chão encontra a
      // parede é o contorno limpo do terreno, sem triângulos que se cruzam).
      if (high - low < FOOT_MIN) {
        pads.set(d.x + ',' + d.z, high);
        continue;
      }
      const floor = high + FOOT_MARGIN;
      pads.set(d.x + ',' + d.z, floor);
      // Os decalques (ruas, parcelas, praça) que cobrem o chão sob a fundação sobem sobre as encostas dos patamares e furariam o topo
      // da pedra em pontas soltas: o que está dentro do retângulo desce para baixo do piso, onde a pedra o esconde.
      const drawn = g.pos.a, reach = hw + hd;
      for (let i = groundEnd; i < decalEnd; i += 3) {
        const dx = drawn[i] - d.x, dz = drawn[i + 2] - d.z;
        // Quase tudo passa longe da casa: nem se gira.
        if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue;
        if (Math.abs(dx * cs - dz * sn) <= hw && Math.abs(dx * sn + dz * cs) <= hd) drawn[i + 1] = Math.min(drawn[i + 1], floor - FOOT_SINK / 2);
      }
      blocks.push({ x: d.x, z: d.z, cs, sn, hw, hd, floor });
      // Pedra do lugar, com pouco da cor da casa: com muito, a casa de tijolo parecia assentar num caixote marrom. O pé escurece na terra.
      const stone = tc(theme.rock).clone().lerp(d.color, 0.1), foot = stone.clone().multiplyScalar(0.72);
      const top = corners4.map(([a, b]): V3 => {
        const [x, , z] = local(a, b);
        return [x, floor, z];
      });
      g.quad(top[0], top[1], top[2], top[3], stone, stone, stone, stone, UP);
      for (let k = 0; k < 4; k++) {
        // Só o lado de baixo precisa de parede: onde o chão já está junto do piso o bloco seria só triângulos a mais.
        if (floor - sideLow[k] < FOOT_MIN) continue;
        const j = (k + 1) % 4, a = top[k], b = top[j], base = sideLow[k] - FOOT_SINK;
        const n: V3 = [(a[0] + b[0]) * 0.5 - d.x, 0, (a[2] + b[2]) * 0.5 - d.z];
        g.quad([a[0], base, a[2]], [b[0], base, b[2]], b, a, foot, foot, stone, stone, n);
      }
    }
    // Sobre a pedra não nasce nada: o capim, as flores, as plantas e as árvores cujo pé cai dentro de uma fundação furariam o topo em
    // pontas soltas e somem, e o que se move também; o resto estático (poço, lampião) sobe até o piso.
    const lifts = new Map<Deco, number>();
    if (blocks.length) {
      let kept = 0;
      for (const o of decos) {
        const b = o.key.startsWith('wall:') || o.key.startsWith('roof:') ? undefined : blocks.find(({ x, z, cs, sn, hw, hd }) => {
          const dx = o.x - x, dz = o.z - z;
          return Math.abs(dx * cs - dz * sn) <= hw && Math.abs(dx * sn + dz * cs) <= hd;
        });
        // O que se move (bicho, aldeão) não é levantado: a `Life` já soma a altura do chão (`groundRise`) e a cota daqui é absoluta; se
        // nasce sobre a pedra, some.
        if (b && (o.anim || FOOT_PLANTS.test(o.key))) continue;
        if (b) lifts.set(o, b.floor);
        decos[kept++] = o;
      }
      decos.length = kept;
    }
    // O eixo das pás acompanha a base do moinho; quem se move (pás, bichos, aldeões) lê a altura do chão na hora, na `Life`.
    for (const d of decos) {
      // A roda do engenho (spin-x) também: sem apoio ela subia pela cota do próprio ponto e se descolava da casa na encosta.
      if ((d.anim === 'spin-z' && d.key === 'sails') || (d.anim === 'spin-x' && d.key === 'wheel:engenho')) {
        // A base mais próxima, não a primeira: com um moinho ao lado, as pás do marco subiam pela cota dele.
        let base: Deco | undefined, near = 0.35;
        for (const o of decos) {
          if (o.key !== 'mill' && !o.key.startsWith('landmark')) continue;
          const far = Math.hypot(o.x - d.x, o.z - d.z);
          if (far < near) { near = far; base = o; }
        }
        if (base) d.support = [base.x, base.z];
      }
      if (d.anim) continue;
      const x = d.support?.[0] ?? d.x, z = d.support?.[1] ?? d.z;
      // O piso da casa (parede e telhado) é uma cota absoluta: a mesma do topo da fundação.
      const floor = d.key.startsWith('wall:') || d.key.startsWith('roof:') ? pads.get(x + ',' + z) : undefined;
      if (floor !== undefined) d.y = floor;
      // A árvore e a moita do morro decorativo sobem com ele (a cota do centro do morro), nunca abaixo do chão do próprio ponto.
      else if (d.support) {
        const rock = d.y + hill.at(x, z), ground = hill.at(d.x, d.z);
        if (d.perch && rel?.form && ground > rock) covered.add(d);
        d.y = Math.max(rock, ground);
      }
      else d.y += hill.at(x, z);
    }
    for (const [o, floor] of lifts) o.y = Math.max(o.y, floor);
    // A barra do maciço pode alcançar o meio de uma casa rente a ele: a serra desce esse tanto (com o que cresce nela), em vez de a rocha
    // cobrir o piso. É o resto da reserva por círculos (`PEAK_CONES`), que não segue o contorno.
    const massif = relief?.kind === 'peak' && rel!.style === 'serra' && !reliefBase() ? decos.find((d) => d.key === 'peak') : undefined;
    if (massif) {
      const c = Math.cos(massif.ry), n = Math.sin(massif.ry), shape = { snow: !!rel!.snow, crown: rel!.crown, form: rel!.form };
      let over = 0;
      for (const d of decos) {
        if (!d.key.startsWith('wall:')) continue;
        const dx = d.x - massif.x, dz = d.z - massif.z, top = peakTop(shape, (dx * c - dz * n) / massif.sx, (dx * n + dz * c) / massif.sz);
        if (Number.isFinite(top)) over = Math.max(over, massif.y + top * massif.sy - d.y);
      }
      if (over > 0) for (const d of decos) if (d === massif || d.perch) d.y -= Math.min(over, 0.1);
    }
    for (const [i, [x, z]] of chimneyHomes.entries()) chimneys[i * CHIM + 1] += pads.get(x + ',' + z) ?? hill.at(x, z);
  }
  if (mound && !hill) for (const d of decos) if (!d.anim) d.y += d.perch ? mound(relief!.x, relief!.z) : mound(d.x, d.z);
  let moundSpan: [number, number] | undefined;
  if (mound) {
    const from = g.pos.length;
    layMound(relief!, mound);
    moundSpan = [from, g.pos.length];
    // A malha é mais grossa que a função que a gerou: quem está em cima dela pisa na face desenhada, não na curva.
    const at = mound, face = (x: number, z: number) => {
      const p = g.pos.a;
      for (let k = from; k < g.pos.length; k += 9) {
        const x2 = p[k + 6], z2 = p[k + 8], ax = p[k] - x2, az = p[k + 2] - z2, bx = p[k + 3] - x2, bz = p[k + 5] - z2;
        const det = ax * bz - bx * az;
        if (Math.abs(det) < 1e-10) continue;
        const u = ((x - x2) * bz - bx * (z - z2)) / det, v = (ax * (z - z2) - (x - x2) * az) / det;
        if (u >= 0 && v >= 0 && u + v <= 1) return u * p[k + 1] + v * p[k + 4] + (1 - u - v) * p[k + 7];
      }
      return undefined;
    };
    for (const d of decos) {
      if (d.anim || d.key === 'peak' || d.key.startsWith('wall:') || d.key.startsWith('roof:')) continue;
      const h = at(d.x, d.z), y = face(d.x, d.z);
      // A da prateleira fica na rocha, salvo onde o sopé a cobre.
      if (d.perch && rel?.form && y !== undefined && y > d.y) covered.add(d);
      if (d.perch) d.y = Math.max(d.y, y ?? d.y);
      else if (y !== undefined) d.y += Math.max(y - groundY(d.x, d.z) - (hill ? hill.at(d.x, d.z) : h), -h);
    }
  }
  // Relevo por peça: o que foi posto depois do chão (decalques, ruas, praça) e a decoração sobem com o campo de altura, no ponto onde estão.
  if (hasSec) {
    for (let k = groundEnd; k < g.pos.length; k += 3) g.pos.a[k + 1] += liftAt(g.pos.a[k], g.pos.a[k + 2]);
    for (const d of decos) {
      const lift = liftAt(d.x, d.z);
      // A planta da prateleira sobe com a rocha (a cota do centro da serra); onde o chão sobe mais que ela, some debaixo dele.
      const rock = d.perch && rel?.form ? liftAt(relief!.x, relief!.z) : lift;
      if (lift - rock > 0.02) covered.add(d);
      d.y += rock;
    }
    for (let k = 0; k < chimneys.length; k += CHIM) chimneys[k + 1] += liftAt(chimneys[k], chimneys[k + 2]);
  }

  // Saia da serra: onde o chão cai (a costa das Encostas, o degrau do platô) a beira da rocha desce até ele, na cor do terreno, em vez de
  // pairar. É da peça, não do kit: só existe onde falta chão e não passa do fundo da peça, que se vê por baixo enquanto ela cai.
  // No fluido a rocha anda inteira e o chão, ponto a ponto: vão todas as arestas (sem área onde não falta chão) e o `warpBuild` acha o pé.
  const peak = relief?.kind === 'peak' && rel!.style === 'serra' && !reliefBase() ? decos.find((d) => d.key === 'peak') : undefined;
  let crag: TileBuild['crag'];
  if (peak) {
    const from = g.pos.length, c = Math.cos(peak.ry), n = Math.sin(peak.ry);
    const spot = ([kx, ky, kz]: readonly [number, number, number]) => {
      const px = kx * peak.sx, pz = kz * peak.sz, x = peak.x + px * c + pz * n, z = peak.z + pz * c - px * n, y = peak.y + ky * peak.sy;
      const ground = groundY(x, z) + (hill ? hill.at(x, z) : mound?.(x, z) ?? 0) + (hasSec ? liftAt(x, z) : 0);
      const i = sectorAt(x, z), [ax, az] = corner(i), [bx, bz] = corner((i + 1) % 6), k = N / (ax * bz - az * bx);
      return { x, z, y, low: skirtLow(y, ground, 0.03 - TILE_T), bare: y > ground - 0.02, ...topColor(i, (x * bz - z * bx) * k, (ax * z - az * x) * k, x, z) };
    };
    for (const [p, q] of peakRim({ snow: !!rel!.snow, crown: rel!.crown, form: rel!.form })) {
      const a = spot(p), b = spot(q), bare = a.bare || b.bare;
      if (!bare && !opts.continuous) continue;
      // A aresta vem no sentido da face da rocha: o lado de fora é a perpendicular dela (o contorno tem reentrâncias).
      const A: V3 = [a.x, a.y, a.z], B: V3 = [b.x, b.y, b.z], out: V3 = [a.z - b.z, 0, b.x - a.x];
      const la: V3 = [a.x, bare ? a.low : a.y, a.z], lb: V3 = [b.x, bare ? b.low : b.y, b.z], ca = shade(a.c, 0.86), cb = shade(b.c, 0.86);
      g.tri(A, lb, B, a.c, cb, b.c, out, a.s, b.s, b.s);
      g.tri(A, la, lb, a.c, ca, cb, out, a.s, a.s, b.s);
    }
    const outline = peakOutline({ snow: !!rel!.snow, crown: rel!.crown, form: rel!.form }).flatMap(([kx, kz]) => {
      const px = kx * peak.sx, pz = kz * peak.sz;
      return [peak.x + px * c + pz * n, peak.z + pz * c - px * n];
    });
    crag = { span: [from, g.pos.length], outline, anchor: [peak.x, peak.y, peak.z] };
  }

  let stairs: number | undefined;
  // O acesso pertence à rua, sobre a encosta pronta e separado das fundações das casas.
  if (hill && (accessLanes.length || alpine?.climb) && houses.length) {
    const walls = decos.filter(d => d.key.startsWith('wall:')).map(d => ({
      d, body: BODY[theme.houses[Number(d.key.slice(5))].body], c: Math.cos(d.ry), s: Math.sin(d.ry),
    }));
    const streetHeight = (x: number, z: number) => hill.at(x, z) + (gardenStudy ? groundY(x, z) : 0);
    const entrances: VillageEntrance[] | undefined = gardenStudy ? walls.map(({ d, body, c, s }) => {
      const front = body.d * d.sz * FOOT_HALF;
      return { threshold: [d.x + s * front, d.z + c * front], outward: [s, c], floor: d.y };
    }) : undefined;
    const access = alpine ? alpineStair(alpine, hill, landmarkRadius) : villageAccess(accessLanes, streetHeight, (x, z) =>
      Math.hypot(x, z) <= INR - 0.10 && edges[sectorAt(x, z)] === T.Village &&
      (!field || field.e(x, z) >= 0.19) && (!road.paths.length || distToPaths(x, z, road.paths) >= 0.24) &&
      reserved.every(([rx, rz, rr]) => Math.hypot(x - rx, z - rz) >= rr + 0.02) &&
      houses.some(h => Math.hypot(x - h.x, z - h.z) < 0.38) &&
      walls.every(({ d, body, c, s }) => {
        const dx = x - d.x, dz = z - d.z;
        return Math.abs(dx * c - dz * s) > body.w * d.sx * 0.60 + 0.009 ||
          Math.abs(dx * s + dz * c) > body.d * d.sz * 0.60 + 0.024;
      }),
      entrances,
    );
    if (access) {
      stairs = access.treads.length;
      const { from, along, across, halfWidth, treads } = access;
      const stone = alpine ? tc(theme.rock).clone().lerp(WHITE, 0.3) : tc(theme.ground[T.Village]).clone().lerp(tc(theme.roadBed), 0.25).lerp(WHITE, 0.58);
      const riser = shade(stone, 0.60);
      const at = (t: number, side: number, y: number): V3 =>
        [from[0] + t * along[0] + side * across[0], y, from[1] + t * along[1] + side * across[1]];
      const foot = ([x, y, z]: V3): V3 => [x, Math.min(y, streetHeight(x, z) - 0.006), z];
      const street = stone.clone().lerp(tc(theme.ground[T.Village]), 0.55);
      const apron = (start: number, end: number, first: THREE.Color, last: THREE.Color) => {
        const corner = (t: number, side: number): V3 => {
          const [x, , z] = at(t, side, 0);
          return [x, streetHeight(x, z) + 0.009, z];
        };
        g.quad(corner(start, -halfWidth), corner(start, halfWidth), corner(end, halfWidth), corner(end, -halfWidth), first, first, last, last, UP);
      };
      apron(-access.landing, 0, street, stone);
      apron(treads[treads.length - 1].end, treads[treads.length - 1].end + access.landing, stone, street);
      for (const { start, end, y } of treads) {
        const a = at(start, -halfWidth, y), b = at(start, halfWidth, y);
        const c = at(end, halfWidth, y), d = at(end, -halfWidth, y);
        g.quad(a, b, c, d, stone, stone, stone, stone, UP);
        g.quad(foot(a), foot(b), b, a, riser, riser, riser, riser, [-along[0], 0, -along[1]], SPLAT_WALL);
        g.quad(foot(a), a, d, foot(d), riser, riser, riser, riser, [-across[0], 0, -across[1]], SPLAT_WALL);
        g.quad(foot(b), b, c, foot(c), riser, riser, riser, riser, [across[0], 0, across[1]], SPLAT_WALL);
      }
    }
  }

  // --- Cordada (Theme.ascent): a vila encostou no pé da serra. O ombro da serra virado para cada borda de vila ganha um marco de
  // pedras no alto, e a trilha sobe da borda até ele: primeiro pelo chão até o pé do lado de fora do ombro, depois pela face dele.
  // A altura de cada ponto é a da face mais alta da malha (`peakTop`) ou a do chão, a maior: os pés pisam nas facetas. Sem sorteio:
  // o resto da peça sai igual com ou sem a vila ao lado (a peça é refeita quando a vizinha chega).
  let ascents: TileBuild['ascents'];
  const peakDeco = theme.ascent && rel?.style === 'serra' && opts.ascent?.some(Boolean) && relief?.kind === 'peak' ? decos.find((d) => d.key === 'peak') : undefined;
  if (peakDeco && theme.ascent) {
    const { x: px, z: pz, y: py, ry, sx, sy, sz } = peakDeco;
    const cr = Math.cos(ry), sr = Math.sin(ry);
    const shape = { snow: !!rel?.snow, crown: rel?.crown, form: rel?.form };
    const toTile = (kx: number, kz: number): V2 => [px + kx * sx * cr + kz * sz * sr, pz - kx * sx * sr + kz * sz * cr];
    const rockAt = (x: number, z: number) => {
      const dx = x - px, dz = z - pz;
      return py + peakTop(shape, (dx * cr - dz * sr) / sx, (dx * sr + dz * cr) / sz) * sy;
    };
    const groundAt = (x: number, z: number) => groundY(x, z) + (hill ? hill.at(x, z) : mound?.(x, z) ?? 0) + (hasSec ? liftAt(x, z) : 0);
    // Os dois ombros que aparecem acima da encosta do cume (o terceiro fica coberto por ela). O alto de cada um é procurado numa
    // grade em volta do centro do cone, na própria malha.
    const shoulders = [1, 2].map((k) => {
      const [ang, dist, rs] = PEAK_CONES[k];
      const cx = Math.cos(ang) * dist * PEAK.r, cz = Math.sin(ang) * dist * PEAK.r, R = PEAK.r * rs;
      let bx = cx, bz = cz, by = -Infinity;
      for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
        const kx = cx + (i / 6) * R * 0.45, kz = cz + (j / 6) * R * 0.45, y = peakTop(shape, kx, kz);
        if (y > by) (by = y), (bx = kx), (bz = kz);
      }
      const out = Math.hypot(cx, cz) || 1;
      return { top: toTile(bx, bz), foot: toTile(cx + (cx / out) * R * 1.05, cz + (cz / out) * R * 1.05) };
    });
    // As casas da peça (a planta com a folga da Paisagem viva e mais a largura de um montanhista): a trilha não atravessa parede.
    const walls = decos.filter((o) => o.key.startsWith('wall:')).map((o) => {
      const body = BODY[theme.houses[Number(o.key.slice(5))].body];
      return { x: o.x, z: o.z, cs: Math.cos(o.ry), sn: Math.sin(o.ry), hw: body.w * o.sx * FOOT_HALF + ASCENT_CLEAR, hd: body.d * o.sz * FOOT_HALF + ASCENT_CLEAR };
    });
    const inWall = (x: number, z: number) => walls.some((h) => Math.abs((x - h.x) * h.cs - (z - h.z) * h.sn) <= h.hw && Math.abs((x - h.x) * h.sn + (z - h.z) * h.cs) <= h.hd);
    const marked = new Set<number>();
    const cairn = tc(theme.ascent.cairn);
    for (let i = 0; i < 6; i++) {
      if (!opts.ascent![i] || (edges[i] !== T.Grass && edges[i] !== T.Forest && edges[i] !== T.Village)) continue;
      const [mx, mz] = edgeMid(i);
      // O ombro cuja direção (a partir do centro da serra) é a mais próxima da borda.
      const toEdge = Math.atan2(mz - pz, mx - px);
      let k = 0, bd = Infinity;
      shoulders.forEach((s, j) => {
        const a = Math.atan2(s.top[1] - pz, s.top[0] - px) - toEdge, d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
        if (d < bd) (bd = d), (k = j);
      });
      const s = shoulders[k];
      // Trilha: da borda (um fio para dentro) ao pé de fora do ombro, e dele ao alto, parando ao lado do marco. Se uma casa da peça
      // está no caminho, a saída anda ao longo da borda (meio, depois para os lados); sem saída livre, essa borda fica sem cordada.
      const ml = Math.hypot(mx, mz), tx = -mz / ml, tz = mx / ml;
      let path: number[] | undefined;
      for (const off of ASCENT_OFFSETS) {
        const start: V2 = [mx * 0.97 + tx * off, mz * 0.97 + tz * off];
        const legs: [V2, V2][] = [[start, s.foot], [s.foot, s.top]];
        const pts: number[] = [];
        let blocked = false;
        legs.forEach(([a, b], li) => {
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const n = Math.max(2, Math.ceil(len / 0.015));
          // A última perna para a 0,06 do marco: o guia (meia largura ~0,024) fica ao lado das pedras (raio ~0,035), não dentro.
          const end = li === legs.length - 1 ? Math.max(0, 1 - 0.06 / Math.max(len, 1e-6)) : 1;
          for (let j = li ? 1 : 0; j <= n && !blocked; j++) {
            const t = (j / n) * end, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
            if (inWall(x, z)) blocked = true;
            const yg = groundAt(x, z), yr = rockAt(x, z);
            pts.push(x, Math.max(yg, yr), z, yr > yg ? 1 : 0);
          }
        });
        if (!blocked) {
          path = pts;
          break;
        }
      }
      if (!path) continue;
      if (!marked.has(k)) {
        marked.add(k);
        const topY = rockAt(s.top[0], s.top[1]);
        const sc = 1.05 * Math.min(1.2, Math.max(0.85, sx));
        decos.push({ key: 'cairn', x: s.top[0], y: topY - 0.006, z: s.top[1], ry: Math.atan2(mz - s.top[1], mx - s.top[0]), sx: sc, sy: sc, sz: sc, color: cairn, anchor: [px, pz] });
      }
      (ascents ??= []).push({ edge: i, path, anchor: [px, pz] });
    }
  }

  // Lago congelado: moita e capim que os sorteios puseram sobre o gelo saem no fim, então o resto da peça não muda.
  if (icy && lakeStudy) {
    const ice = lavCells!.flat().filter((c) => c.crop.style === 'icefield');
    for (let k = decos.length - 1; k >= 0; k--) {
      const o = decos[k];
      if (/^(bush|grass|flower)/.test(o.key) && ice.some((c) => insidePoly(o.x, o.z, c.pts))) decos.splice(k, 1);
    }
  }

  // Clareira da serra (`relief.form`): colada na rocha a mata sai e, logo depois, cresce baixa, como na linha das árvores; as pedras do pé
  // ficam menores e meio enterradas. No fim também, para o resto da peça não mudar.
  if (relief?.kind === 'peak' && rel?.form && !reliefBase()) {
    const { x: cx, z: cz, ry, sx, sz } = relief, c = Math.cos(ry), n = Math.sin(ry);
    for (let k = decos.length - 1; k >= 0; k--) {
      const o = decos[k], tree = o.key.startsWith('tree:');
      if (covered.has(o)) decos.splice(k, 1);
      if (o.perch || (!tree && o.key !== 'rock')) continue;
      const dx = o.x - cx, dz = o.z - cz, t = serraReach(rel.form, (dx * c - dz * n) / sx, (dx * n + dz * c) / sz);
      if (t > CLEARING) continue;
      if (tree && t < 0.05) decos.splice(k, 1);
      else {
        const small = tree ? 0.5 + 0.5 * smooth(0.05, CLEARING, t) : 0.62;
        o.sx *= small, o.sz *= small, o.sy *= tree ? small : 0.45;
      }
    }
  }

  // A fruta são só os cachos: sem a moita que os segura (uma das limpezas acima a tirou), ficariam no ar.
  if (theme.berry) {
    const host = fruitBush(theme);
    for (let k = decos.length - 1; k >= 0; k--) {
      const o = decos[k];
      if (o.key === 'berry' && !decos.some((b) => b.key === host && b.x === o.x && b.z === o.z)) decos.splice(k, 1);
    }
  }

  raiseSheds(decos);

  // O jardim fica inteiro na cota do meio da peça (o miolo plano), e o lago dele é a última água da lista (`TileBuild.pond`).
  let pond: number | undefined;
  if (garden && pad) {
    const gardenY = groundY(0, 0) + (hill ? hill.at(0, 0) : 0) + liftAt(0, 0);
    for (const [d, y] of gardenDecos) d.y = d.anim === 'watch' ? 0 : gardenY + y * gardenS;
    for (let k = 0; k < (garden.fumaca?.length ?? 0); k++) {
      const [x, y, z] = garden.fumaca![k], [px, pz] = onTile(x, z);
      yardSmoke.push(chimneys.length);
      chimneys.push(px, gardenY + y * gardenS, pz, 0, 0);
    }
    // Planta solta que o resto da peça semeou dentro do jardim sai; a chaminé de fada e o cupinzeiro, que são largos, também rente a ele.
    for (let k = decos.length - 1; k >= 0; k--) {
      const d = decos[k], wild = /^(tree:|bush|flower|grass|rock|ground:)/.exec(d.key);
      if (wild && !d.garden && Math.hypot(d.x, d.z) < gardenR + (wild[0] === 'ground:' ? 0.14 : -0.01)) decos.splice(k, 1);
    }
    pond = (wb?.pos.length ?? 0) + pad.pos.length;
    for (const a of garden.agua) pad.fan(a.poly.map(([x, z]) => onTile(x, z)), gardenY + a.y * gardenS, tc(a.fundo), a.fundura, true);
  }
  // Prolongamentos do maciço assentados na cota final dos dois edifícios.
  if (gateSide >= 0) {
    const arch = decos.find(d => d.key.startsWith('tuffArch:'))!;
    const c = Math.cos(arch.ry), s = Math.sin(arch.ry);
    const point = (x: number, y: number, z: number): V3 => [arch.x + c * x + s * z, arch.y + y, arch.z - s * x + c * z];
    const shade = tc('#e6bb9a'), honey = tc('#ffe0b1'), cream = tc('#fff1c9');
    for (const side of [-1, 1]) {
      const base = side < 0 ? -0.211 : 0.158;
      const xs = decos.filter(d => d.key.startsWith('wall:')).map(d => {
        const dx = d.x - arch.x, dz = d.z - arch.z;
        return { d, x: dx * c - dz * s, z: dx * s + dz * c, rot: d.ry - arch.ry };
      }).filter(o => o.x * side > 0.18 && o.x * side < 0.34 && o.z < -0.18 && o.z > -0.385 && Math.cos(o.rot) < -0.57)
        .sort((a, b) => b.z - a.z);
      if (!xs.length) continue;
      (arch.rock ??= []).push(side);
      const { d, x, z, rot } = xs[0];
      // A extremidade central entra no terço posterior da parede. A altura termina sob a linha do telhado.
      const body = BODY[theme.houses[Number(d.key.slice(5))].body];
      const contact = body.d * d.sz * 0.32;
      const goalX = x - contact * Math.sin(rot), goalZ = z - contact * Math.cos(rot);
      const rings = [0, 0.23, 0.42, 0.53, 0.72, 0.79, 0.94, 1].map((t, k) => {
        const u = base + (goalX - base) * t + side * 0.016 * Math.sin(t * 6.28), v = -0.02 + (goalZ + 0.02) * t;
        const h = side < 0 ? [0.209, 0.196, 0.174, 0.128, 0.132, 0.104, 0.089, body.h * d.sy * 0.48 + d.y - arch.y][k] :
          0.151 * (1 - t) + (body.h * d.sy * 0.48 + d.y - arch.y) * t + 0.024 * Math.sin(t * Math.PI);
        const w = Math.min((side < 0 ? 0.112 : 0.08) * (1 - 0.31 * t) + 0.018 * Math.sin(t * 9.4), Math.abs(u) - 0.103);
        const section = [[-1, -0.095], [-1, h * 0.21], [-0.8, h * 0.55], [-0.63, h * 0.83], [-0.13, h], [0.72, h * 0.71], [1, h * 0.34], [1.07, -0.095]];
        return section.map(([off, y], j) => point(u + w * off, y, v + 0.007 * Math.sin(j * 3.7 + k * 0.8)));
      });
      const colors = [shade, shade, honey, honey, cream, honey, shade, shade];
      for (let k = 1; k < rings.length; k++) for (let j = 1; j < rings[k].length; j++) {
        const a = rings[k - 1], b = rings[k];
        g.quad(a[j - 1], a[j], b[j], b[j - 1], colors[j - 1], colors[j], colors[j], colors[j - 1], [c * (j - 4), 1, -s * (j - 4)]);
      }
      const end = rings[rings.length - 1];
      for (let j = 1; j < end.length - 1; j++) g.tri(end[0], end[j], end[j + 1], shade, colors[j], colors[j + 1], [-s, 0, -c]);
    }
  }
  if (courtReady) {
    for (let i = decos.length - 1; i >= 0; i--) {
      const d = decos[i];
      if (gateSide >= 0) {
        const [mx, mz] = edgeMid(gateSide);
        const depth = (d.x * mx + d.z * mz) / INR, offset = Math.abs(d.x * mz - d.z * mx) / INR;
        if (depth > 0.092 && (offset < 0.094 || (depth > 0.28 && offset < 0.41)) && /^(prop:|grass|bush|flower|woodpile|well|tree:|mureta)/.test(d.key)) {
          decos.splice(i, 1);
          continue;
        }
      }
      if (!/^(grass|bush|flower|prop:|mureta|woodpile)/.test(d.key)) continue;
      if (axesClear(d.x, d.z, d.key === 'mureta' ? 0.128 : 0.087)) decos.splice(i, 1);
    }
    function axesClear(x: number, z: number, w: number) {
      return vSectors.some(i => { const [u, v] = edgeMid(i); return u * x + v * z > 0.14 && Math.abs(u * z - v * x) < w * INR; });
    }
  }

  // O mesmo na vila alpina: nada solto fica debaixo de quem se mudou, na rua nova ou diante da porta.
  if (alpine) {
    const ways = alpine.streets.filter(Boolean).map((pts) => ({ pts, hw: ROW_LANE }));
    for (let i = decos.length - 1; i >= 0; i--) {
      const d = decos[i], low = /^(grass|flower|ground:)/.test(d.key);
      if (!low && !/^(bush|prop:|rock|mureta)/.test(d.key)) continue;
      if (distToPaths(d.x, d.z, ways) < (low ? 0 : 0.03) || alpine.plazas.some(([x, z, r]) => Math.hypot(d.x - x, d.z - z) < r) ||
        movedRoofs.some((h) => !separateLots(h, roofLot(d.x, d.z, 0, 0.01, 0.01)))) decos.splice(i, 1);
    }
  }
  // O que veio depois (quintal, verde, enfeites) não entra no adro, não fica debaixo de quem recuou nem lhe tapa a porta; com a feira, a banca de quintal da peça sai.
  if (adro) {
    for (let i = 0; i < decos.length; i++) {
      const d = decos[i];
      const low = /^(grass|flower|ground:)/.test(d.key);
      if (!low && !/^(bush|prop:|tree:|well|woodpile|rock|mureta)/.test(d.key)) continue;
      const atDoor = (low || /^(bush|prop:(vasos|canteiro))/.test(d.key)) && houses.some(({ door }) => door && Math.hypot(d.x - door[0], d.z - door[1]) < 0.085);
      const under = movedRoofs.some((h) => !separateLots(h, roofLot(d.x, d.z, 0, 0.01, 0.01)));
      if (fairStalls.size && d.key === 'prop:banca' ? !fairStalls.has(d) : under || atDoor || adro.blocks(d.x, d.z, low ? -0.075 : 0)) decos.splice(i--, 1);
    }
  }
  return {
    hill,
    stepped: stepC && stepped,
    pos: g.pos.f32(),
    col: g.col.f32(),
    splat: g.spl.f32(),
    tulipStage,
    rowAcross,
    groundEnd,
    mound: moundSpan,
    crag,
    relief: relief ?? undefined,
    terraceStart,
    terracePatches,
    water: new Float32Array([...(wb?.pos ?? []), ...(pad?.pos ?? [])]),
    pond,
    wflow: new Float32Array([...(wb?.flow ?? []), ...(pad?.flow ?? [])]),
    wbed: new Float32Array([...(wb?.bed ?? []), ...(pad?.bed ?? [])]),
    decos,
    alpine,
    stairs,
    churchyard: adro?.halfWidth,
    yardEntry,
    streets,
    towpath,
    via: viaOut,
    glass,
    bubbles,
    railway: !!opts.railway && !!theme.railway,
    chimneys,
    yardSmoke: yardSmoke.length ? yardSmoke : undefined,
    fall: { pos: new Float32Array(fallPos), nrm: new Float32Array(fallNrm), dat: new Float32Array(fallDat) },
    foam: { pos: new Float32Array(foamPos), dat: new Float32Array(foamDat) },
    falls,
    ascents,
  };
}

/** O corte da vila orgânica: um degrau baixo, com o arrimo na cota do meio da escada. */
const cutShape = (plan?: AlpinePlan) => plan?.cut === undefined ? undefined : { ...VILLAGE, step: CUT_STEP, from: plan.cut - 0.445 * CUT_STEP };
const CUT_STEP = 0.075;

/** A escada da chegada alpina, no chão já com os arrimos do plano. */
function alpineStair({ climb, cut }: AlpinePlan, hill: HillSurface, mark: number) {
  return climb ? villageAccess([{ from: climb[1], to: climb[0], halfWidth: ROW_LANE * (cut === undefined ? 0.8 : 0.6) }], (x, z) => hill.at(x, z), (x, z) => Math.hypot(x, z) > mark + 0.02 && Math.hypot(x, z) < INR - 0.03, undefined, 0.02, [0.13, 0.1, 0.16, 0.19]) : null;
}

/** Troca a casinha de cada lote de anexo pelo kit `shed`, no tamanho dele, com a porta para o lado mais aberto. */
function raiseSheds(decos: Deco[]) {
  for (let k = decos.length - 1; k >= 0; k--) {
    const d = decos[k];
    if (!d.shed) continue;
    if (d.key.startsWith('roof:')) {
      decos.splice(k, 1);
      continue;
    }
    const room = (s: number) => {
      const x = d.x + Math.sin(d.ry) * 0.12 * s, z = d.z + Math.cos(d.ry) * 0.12 * s;
      return Math.min(...decos.map((o) => (o.shed || !/^(wall:|landmark|mill|jardim)/.test(o.key) ? 1 : Math.hypot(o.x - x, o.z - z))));
    };
    if (room(-1) > room(1) + 1e-6) d.ry += Math.PI;
    d.key = 'shed';
    d.sx = d.sz = 1;
    d.sy = 0.97 + (d.sy - 0.75) * 0.4;
    d.color = WHITE.clone();
  }
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export function decoMatrix(d: Deco, out = _m) {
  _q.setFromAxisAngle(_up, d.ry);
  return out.compose(_p.set(d.x, d.y, d.z), _q, _s.set(d.sx, d.sy, d.sz));
}
