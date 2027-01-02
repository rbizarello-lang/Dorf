import * as THREE from 'three/webgpu';
import { mrt, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEFAULT_RULES, type Board, type Check, type PlaceResult, type Placed } from '../core/board';
import type { PatchView, TerraView } from '../core/terra';
import { phaseOfTod, type EggSpec } from '../core/eggs';
import { EggLayer, type EggHost } from './eggLayer';
import { GpuTimer, type GpuHost } from './gpuTimer';
import { STEP_SEAM } from '../core/hills';
import { DIRS, edgeMid, HEX_R, hexToWorld, hkey, opposite, unkey, worldToHex } from '../core/hex';
import { tierReach } from '../core/settled';
import { hasLevels, houseStage, isTopLevel } from '../core/levels';
import { propGeometry, PropLayer, type PropItem } from './propLayer';
import { developBuild } from './livingBuild';
import { tileProfile } from '../core/relief';
import { growDelay, seasonFading, seasonIndex, windAngle } from '../core/worldRhythm';
import type { SiteKind } from '../core/sites';
import type { SynKind } from '../core/synergy';
import { T, type TileDef } from '../core/tiles';
import type { Theme } from '../themes/types';
import { CameraRig, FOV, FOV_MAQUETE } from './cameraRig';
import { NEAR, STREET, StreetView } from './street';
import { Slices } from './slices';
import { makeStreetGrass } from './streetGrass';
import { StreetFigures } from './streetFigures';
import { StreetHouses } from './streetHouses';
import { StreetThings } from './streetThings';
import { createRenderer, type Backend } from './gpu';
import { sweepRetired } from './retire';
import { dropWarm, warmMeshes } from './warmKits';
import { KitMesh, SHADE, copyPrevious } from './kitMesh';
import { Lib, instGeometry, postStampGeometry, setInstColor, stampGeometry } from './lib';
import { BEAM_SPEED, makeBeam } from './beam';
import { WonderLayer, type WonderHost } from './wonderLayer';
import { Life } from './life';
import { HarborLayer } from './harbors';
import { MAQUETE_MARGIN, Maquete, type MiniPart } from './maquete';
import { CLOUD_TOP, PADDY_PITCH, U, setVillageGround, makeVoidMaterial, slotAlpha, slotBlob, slotFocus, slotFoot, slotHex, slotRest, softShadowFilter, RANGE } from './materials';
import { dustAt, dustColor, looseRoad } from './looseRoad';
import { soilAt, TrackLayer } from './trackLayer';
import { seasonAt } from '../core/seasons';
import { boardHouses, easyGait, fieldLots, figures, greenLots, livingSoil, midPlants, sites, sitesLong, sitesVia, soilDust, thinShade, tracks, warmZoom } from './boardClarity';
import { meadowRegion, plantLot, tulipRegion } from './tulipRegion';
import { A, fogNode } from './atmosphere';
import { CL, CloudSky } from './clouds';
import { seaMap, wellMap } from './seaMap';
import { TILT_HALF, isleFocalLength, isleTiltBand, islandCircle } from './islandFocus';
import { bayMouth, enclosedCells } from './bay';
import { ARTE_ON, arteBuild, type ArteOpt, type ThemeArtResolved } from './arte';
import { riverMap } from './riverMap';
import { AURORA_DOME, makeAuroraDome } from './aurora';
import { groundMap } from './groundMap';
import { bandCrop, bandMargins } from './tulipFields';
import { groundClip } from './groundMesh';
import { TerraTrace, type TerraTraceHost } from './terraTrace';
import { PlaceEffects, type PlaceEffectsHost } from './placeEffects';
import { AscentLayer, type AscentHost } from './ascentLayer';
import { Laying, type Way } from './laying';
import { Works, type WorksHost } from './works';
import { Growth, type GrowthHost } from './growth';
import { flagField } from './kits/bandeiras';
import { newLine } from '../core/railway';
import { RAIL_MARK, TileContext, type TileContextHost } from './tileContext';
import { CloseTrees, MID_MAX, type CloseTreesHost } from './closeTrees';
import { GhostLayer, type GhostHost } from './ghostLayer';
import { SkyDriver, WEATHER, type SkyHost } from './skyDriver';
import { flowBase, levelSig, synBase, synSig } from './pieceSig';
import { PHONE } from './phone';
import { INK_SOFT, MACRO_DEAD, P, VIGNETTE, buildPost, postOptions, type Post, type Quality } from './post';
import { taauSplit, upscaleSplit } from './upscale';
import { SkyEnv } from './sky';
import { AirLayer } from './airLayer';
import { AR } from './front';
import { FX, Fireflies, Sprites, Weather, type Soil } from './fx';
import { sectorOf } from './walkGrid';
import { LiveTile } from './liveTile';
import { PreviewView } from './preview';
import { NIGHT_FRAME, goldenAmount } from './nightLight';
import { FallLayer } from './falls';
import { RangeLayer } from './rangeLayer';
import { MAGRA, setMagra } from './magra';
import { skirtWidth } from './terrain';
import { Surfaces, type HillSurface } from './hillSurface';
import { Warp, isWarped, warpBuild } from './fluid';
import { groundOf } from './walkGrid';
import { CHIM } from './chimneys';
import { LEVEL_STEP, FOREST_DARK, TILE_T, buildTile, riceField, tileCrop, decoMatrix, riverAxis, tc, waterReach, waterShape, type BuildOpts, type Deco, type TileBuild } from './tileBuilder';
import { LUZ, WEATHER_SECONDS, tintOf, type Luz, type LuzSpec, type PassingWeather, type Sky, type TimeOfDay } from './skyPalette';
import { contactAt, fxAtContact, landingPlant, landingPose, type LandingMode } from './landing';
import { coreBase } from './villageMark';

/** Pouso da peça (`landing.ts`): `novo` por padrão; `?pouso=curto` sem a antecipação e `?pouso=base` o de antes, para comparar. */
let landing: LandingMode = 'novo';
export const setLanding = (mode: LandingMode) => {
  landing = mode;
};
import { VertexBufferWatch } from './vbuf';
import { Pool, poolKey } from './pool';
import { plantsInView, ViewLots } from './viewLots';
import { StableCSMShadowNode } from './stableCsm';
import { CHUNK, Chunk, DRAW_ORDER, type GroundSlot, type WaterRange } from './chunk';

export type { Quality };
export { LUZ, WEATHER_SECONDS };
export type { Luz, LuzSpec, PassingWeather, TimeOfDay };
/**
 * Decoração em super-blocos de 32×32, centrados na vila. Uma partida redonda de até
 * ~700 peças cabe num lote por kit (as chamadas não sobem). O mapa maior transborda,
 * e a câmera (e a sombra) deixam de desenhar o bloco fora de vista.
 */
const REGION = 32;
/**
 * O super-bloco central se estende `REGION_MARGIN` além das bordas: o mapa que passa um pouco de 32 de largura (o Relevo estica para
 * um lado) não abre um lote novo de cada kit só para as peças da ponta, o que somava dezenas de chamadas de desenho.
 */
const REGION_MARGIN = 6;
const regionOf = (v: number) => (v >= -REGION / 2 - REGION_MARGIN && v < REGION / 2 + REGION_MARGIN ? 0 : Math.floor((v + REGION / 2) / REGION));
// Ultra e Cinema passam de 1: mais árvores, capim e plantações de perto (alvo: GPUs acima da atual).
/** Encostas: tempo (ms) que a `tick` gasta por quadro refazendo as vizinhas de uma jogada (sempre ao menos uma peça). */
const HILL_BUDGET_MS = 5;
/** Ferrovia que chega: segundos do mundo entre a jogada que a abre e a primeira peça assentada, e entre uma peça e a seguinte. */
const TRACK_WAIT = 1.6, TRACK_EVERY = 0.45;
const DETAIL: Record<Quality, number> = { cinema: 1.6, ultra: 1.35, high: 1, medium: 0.65, low: 0.4 };
/**
 * Detalhes vivos: os enfeites parados vão numa malha por bloco de `PROP_REGION` × `PROP_REGION` casas (não pelo super-bloco dos
 * lotes, que é o mapa quase todo): de perto a câmera só desenha os blocos à vista e os perto dela (`cullProps`). Com 12 um bloco
 * que entrava no quadro por um canto, lá no fundo, mandava à GPU todos os enfeites dele; com 6 o corte por distância acerta o
 * que de fato está longe (Holanda de perto, 300 peças: -75 mil triângulos), ao custo de um draw call a mais com a câmera baixa.
 * Do zoom aberto a malha toda some, então os blocos a mais não pesam no panorama.
 */
const PROP_REGION = 6;
const propRegion = (q: number, r: number) => `${Math.floor(q / PROP_REGION)},${Math.floor(r / PROP_REGION)}`;
/**
 * Detalhes vivos: a camada de enfeites de um bloco some quando o ponto dela mais perto da câmera fica além de `PROP_FAR` vezes o
 * alcance da malha toda (o da troca das árvores pela versão leve, em distância real), com `PROP_FAR_HYST` de folga.
 */
const PROP_FAR = 1;
const PROP_FAR_HYST = 0.6;
/** Detalhes vivos: até que distância da câmera os enfeites parados fazem sombra (vezes o alcance do nível). */
const PROP_SHADE_DIST = 8.5;
/** Quadros em que o que só aparece de perto é desenhado mesmo de longe, para compilar (`World.warmNear`). */
const WARM_FRAMES = 2;
/** Quadros de folga entre uma malha e outra no preparo da base de maquete (`World.prepareMiniatura`). */
const MINI_REST = 4;
/** Quadros de jogo antes de começar a preparar os kits que ainda não apareceram (`World.warmKits`): o pós precisa ter desenhado a cena. */
const KIT_WARM_DELAY = 10;
/** Passeio: começo e fim da névoa de alcance na altura da rua. */
const STREET_FOG = [5, 34] as const;
/** Lâminas de relva em volta de quem passeia (3 triângulos cada). */
const STREET_GRASS = 130_000;
/** Clima na rua: tamanho das partículas (1 = o do mapa de perto) e a caixa em que elas caem. */
const STREET_FX = { scale: 0.26, box: new THREE.Vector2(3, 1.8) } as const;

/** Abaixo desta distância de câmera (`rig.dist`) as árvores de miniatura mostram a versão de perto (nível 0); a partida abre em 9 a 15. */
const TREE_CLOSE = 9.5;
/** Até esta distância da câmera as casas do quadro usam a forma do passeio (`StreetHouses.view`). */
const HOUSES_NEAR = 12;
/** Até esta distância da câmera as plantas rasteiras fora da tela não são desenhadas (`viewLots.ts`); além dela o recorte poupa pouco. */
const PLANTS_NEAR = 30;
/**
 * Pixels da tela por unidade do mundo abaixo dos quais a planta vai na forma do meio (`Lib.midGeo`). Cereais e lavanda: a espiga já tem
 * 2 pixels de largura (em 4K, a 13 de distância). A tulipa, com a corola de uns 5 (em 4K, a 16): mais de perto o copo de quatro faces
 * aparece quadrado. O cafeeiro, com folhas de uns 11 (em 4K, a 9): mais de perto a massa da copa aparece lisa.
 */
const PLANTS_MID = 290, TULIP_MID = 240, COFFEE_MID = 400;
/** Mapa de sombra por nível. No Ultra e no Cinema, cada uma das cascatas tem esse tamanho. */
// Conta os draw calls dos passes de sombra (um por cascata redesenhada): é o que mostra, em
// `stats().shadowDraws`, que num quadro parado o mapa guardado não é refeito.
const shadowCount = { draws: 0, passes: 0, patched: false };
function countShadowPasses(renderer: THREE.WebGPURenderer) {
  if (shadowCount.patched) return;
  shadowCount.patched = true;
  const proto = THREE.ShadowNode.prototype as unknown as { renderShadow(frame: unknown): void };
  const orig = proto.renderShadow;
  proto.renderShadow = function (this: unknown, frame: unknown) {
    const before = renderer.info.render.drawCalls;
    orig.call(this, frame);
    shadowCount.draws += renderer.info.render.drawCalls - before;
    shadowCount.passes++;
  };
}

const SHADOW_MAP: Record<Quality, number> = { cinema: 4096, ultra: 4096, high: 2048, medium: 1024, low: 1024 };
/**
 * Cascatas da sombra do sol (0 = sombra única) e onde cada uma termina, em frações de maxFar.
 * O Cinema divide o perto em mais faixas: a sombra junto ao alvo fica mais fina.
 */
const CASCADES: Record<Quality, number[]> = { cinema: [0.18, 0.34, 0.56, 1], ultra: [0.3, 0.5, 1], high: [], medium: [], low: [] };
/** Giro (rad) e passo (em distâncias da câmera ao alvo) da câmera que refazem também as cascatas de longe: além disso elas deixam chão à vista sem sombra. */
const CSM_TURN = 0.4, CSM_STEP = 0.4;
/**
 * Altura da laje das casas vazias acima do entorno (o pé comum das peças, `voidMesh`). A laje é translúcida e não grava profundidade:
 * a meia altura (como era, a -0,12) ela deixava a parede e a encosta das peças vizinhas abaixo dela lavadas, como vidro. No pé nada
 * fica abaixo dela, e as paredes, opacas, a cobrem sem teste especial. Só um fio acima do entorno, para não brigar com ele.
 */
const SLOT_LIFT = 0.012;
/**
 * Marcas sobre a casa vazia (D51): carimbos (sítios, nascentes, postos) e tracejado de influência ficam um fio acima da laje, no pé das
 * peças, e não a meia altura (-0,115): a meia altura as deixava flutuando sobre o poço entre as paredes vizinhas, ou lidas "através"
 * delas, como a laje antes da D49. Sem somar o nível da casa, como a laje.
 */
const STAMP_LIFT = SLOT_LIFT + 0.02;
const INFL_LIFT = SLOT_LIFT + 0.014;
const tmpM = new THREE.Matrix4();
const tmpV2 = new THREE.Vector2();
const tmpM2 = new THREE.Matrix4();
const tmpIsle = new THREE.Vector3();
const tmpColor = new THREE.Color();
/** Rascunho do pé da cordilheira e o luar da duna (o mesmo tom do vazio, materials.ts). */
const footColor = new THREE.Color();
const MOON_SAND = new THREE.Color(0.82, 1.08, 1.55);
/** Estudo de miniatura, parte "tinta" (`?miniatura`): multiplicadores da saturação e da bruma, e a vinheta. */
const MINI_TINTA = { saturation: 1.1, vignette: 0.32, haze: 0.35, handmade: 1.9 };
/** Estudo de miniatura, parte "inclinado": inclinação do plano de foco (`P.slant`). */
const MINI_SLANT = [0.5, 0.2];
// Teto de densidade de pixels e orçamento de pixels desenhados por qualidade. Sem o orçamento,
// uma tela 4K renderiza 8 milhões de pixels em qualquer nível, e descer de Ultra para Alta
// não alivia a GPU (o custo do GTAO, do TRAA e do desfoque cresce com a área).
// O Cinema desenha 1,5× acima da densidade da tela em cada eixo (supersamplagem): até 4K × 2,25.
// A Alta ia até 1,25: numa tela com escala de 150% a imagem saía 17% menor que a tela em cada eixo e o navegador a ampliava
// 1,2× (traço de tinta engrossado e serrilhado, tudo mole). O orçamento de pixels já protege a placa: a mesma Alta desenha
// 1440p inteiros num monitor de 1440p a 100%.
const DPR_MAX: Record<Quality, number> = { cinema: 3, ultra: 1.5, high: 1.5, medium: 1.25, low: 1 };
const PIXELS: Record<Quality, number> = { cinema: 3840 * 2160 * 2.25, ultra: 3840 * 2160, high: 2560 * 1440, medium: 1920 * 1080, low: 1920 * 1080 };
/**
 * Resolução da tela (`World.setNativeRes`): os tetos da Alta quando o Auto roda numa placa que aguenta o Ultra. Numa tela 4K
 * a 150% a Alta desenhava 1440p e o navegador ampliava 1,5×; com estes tetos ela desenha os pixels da tela (até 4K), e a
 * resolução dinâmica do Auto cede se o quadro ficar lento.
 */
const NATIVE_DPR = 2;
/** O teto de densidade da Alta de antes (`World.resBase`). */
const DPR_BASE_HIGH = 1.25;
const NATIVE_PIXELS = 3840 * 2160;
const SUPERSAMPLE: Record<Quality, number> = { cinema: 1.5, ultra: 1, high: 1, medium: 1, low: 1 };
/** Lado máximo de textura garantido pelo WebGPU: o desenho nunca passa disso. */
const MAX_SIDE = 8192;
/** Estudo da luz: quanto a poça de luz avança para a frente da casa (em tamanhos do kit) e o raio dela (desvio da gaussiana). */
const LAMP_FRONT = 0.09;
const LAMP_SIGMA = 0.115;

function tileMatrix(q: number, r: number, rot: number, y = 0, out = new THREE.Matrix4()) {
  const { x, z } = hexToWorld(q, r);
  return out.makeRotationY((-rot * Math.PI) / 3).setPosition(x, y, z);
}

/** O que o `World` guarda de cada peça assentada para refazê-la no lugar (Encostas, Paisagem viva). */
type GroundLight = readonly [number, number, number, number];
/** A parte do marco do miolo na assinatura de decoração (`vsigOf`). */
const coreOfSig = (vsig: string) => vsig.slice(vsig.indexOf('|') + 1, vsig.lastIndexOf('|'));
type BakedRec = GroundSlot & { sig: string; vsig: string; keys: string[]; chunk: Chunk; decos: ({ pool: Pool; i: number } | null)[]; moversSig: string; lamps?: Map<string, GroundLight>; paint?: Uint32Array; houseLights?: { lamp: GroundLight; shade: GroundLight }[] };


interface Drop {
  live: LiveTile;
  placed: Placed;
  t: number;
  y0: number;
  /** Altura do chão da casa (relevo): a queda termina aqui. */
  ly: number;
  landed: boolean;
  /** Quanto tempo a peça fica viva depois de assentar (mais longo quando há obra). */
  hold: number;
  /** O andaime já desmontou (poeira lançada). */
  cleared: boolean;
  /** Assinaturas (encosta, paisagem viva) com que a peça foi montada: o pouso as guarda, e não as da hora do pouso. */
  sig: string;
  vsig: string;
  widths: number[];
  /** Por onde a estrada e a água chegam, visto uma vez só, na queda. */
  way?: Way;
  /** Efeitos da jogada guardados para o instante do contato (`placeFx`); saem uma vez só, no quadro em que a peça toca o chão. */
  fx?: PlaceResult;
  /** Até onde a poeira já envelheceu com o mundo parado (`__drop`): a captura mostra a poeira na idade da queda. */
  seen: number;
}

/** Construções de interação: sobem do chão depois que a peça assenta. */
const BUILDS: ReadonlySet<string> = new Set(['logs', 'mill', 'mill:water', 'wheel:mill', 'wheel:engenho', 'sails', 'fence', 'apiary', 'landmark', 'landmark:0', 'landmark:1', 'landmark:2', 'pennant']);
/** Instante (depois de assentar) em que o andaime começa a desmontar. */
const SCAFFOLD_DOWN = 0.9;
const easeOutBack = (x: number) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);

const tmpSnap = new THREE.Vector3();
const tmpFit = new THREE.Vector3();
/** Raio do filtro da sombra do sol, em texels: o de sempre e o piso do borrão de largura fixa (abaixo dele o degrau do texel aparece). */
const SHADOW_RADIUS = 1.6;
const SHADOW_RADIUS_MIN = 0.55;
/** Folga do mapa de sombra ajustado ao tabuleiro, além do círculo das casas da fronteira (a sombra comprida da hora dourada cai para fora). */
const SHADOW_MARGIN = 1;
const tmpGrade = new THREE.Color();
const axX = new THREE.Vector3();
const axY = new THREE.Vector3();
const axZ = new THREE.Vector3();

/**
 * Leva `p` ao ponto mais perto na grade de texels de uma sombra ortográfica que olha na direção
 * `-dir` (os mesmos eixos do `lookAt` da câmera de sombra, com o "para cima" do mundo).
 */
function snapToTexel(p: THREE.Vector3, dir: THREE.Vector3, texel: number, out: THREE.Vector3) {
  axZ.copy(dir).normalize();
  axX.set(0, 1, 0).cross(axZ).normalize();
  axY.copy(axZ).cross(axX);
  const x = p.dot(axX);
  const y = p.dot(axY);
  return out.copy(p).addScaledVector(axX, Math.round(x / texel) * texel - x).addScaledVector(axY, Math.round(y / texel) * texel - y);
}

const YARD_TMP = new THREE.Color();

/** Tracejado da casa vazia com influência: 6 lados com 3 traços cada, um pouco para dentro da borda; no fluido, um anel de 14 traços. */
function dashGeometry(fluid: boolean): THREE.BufferGeometry {
  const dashes: THREE.BufferGeometry[] = [];
  if (fluid) {
    // Contorno de mancha (raio que ondula com o ângulo, o mesmo em toda casa), não um polígono.
    const n = 16, R = (a: number) => 0.76 * (1 + 0.09 * Math.sin(2 * a + 0.7) + 0.06 * Math.sin(3 * a + 2.1) + 0.04 * Math.sin(5 * a + 0.3));
    for (let i = 0; i < n; i++) {
      const a0 = ((i + 0.15) / n) * Math.PI * 2, a1 = ((i + 0.85) / n) * Math.PI * 2;
      const x0 = Math.cos(a0) * R(a0), z0 = Math.sin(a0) * R(a0), x1 = Math.cos(a1) * R(a1), z1 = Math.sin(a1) * R(a1);
      dashes.push(new THREE.PlaneGeometry(Math.hypot(x1 - x0, z1 - z0), 0.07).rotateX(-Math.PI / 2).rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate((x0 + x1) / 2, 0, (z0 + z1) / 2));
    }
    return mergeGeometries(dashes)!;
  }
  for (let i = 0; i < 6; i++) {
    const a0 = (i * Math.PI) / 3, a1 = ((i + 1) * Math.PI) / 3;
    const p0 = new THREE.Vector2(Math.cos(a0), Math.sin(a0)).multiplyScalar(0.8), p1 = new THREE.Vector2(Math.cos(a1), Math.sin(a1)).multiplyScalar(0.8);
    for (let d = 0; d < 3; d++) {
      const t0 = (d + 0.2) / 3, t1 = (d + 0.8) / 3;
      const x0 = p0.x + (p1.x - p0.x) * t0, z0 = p0.y + (p1.y - p0.y) * t0;
      const x1 = p0.x + (p1.x - p0.x) * t1, z1 = p0.y + (p1.y - p0.y) * t1;
      const len = Math.hypot(x1 - x0, z1 - z0);
      dashes.push(new THREE.PlaneGeometry(len, 0.07).rotateX(-Math.PI / 2).rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate((x0 + x1) / 2, 0, (z0 + z1) / 2));
    }
  }
  return mergeGeometries(dashes)!;
}

/** Zoom a que a câmera chega para acompanhar uma figura (já mais perto, fica como está). */
const FOLLOW_DIST = 4.6;

export class World {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, NEAR.map, 400);
  readonly rig = new CameraRig();
  /** A lente do mapa, também com a câmera ainda voltando da rua: é por ela que se enquadra. */
  get mapLens() { return { fov: this.mini.lente ? FOV_MAQUETE : FOV, near: NEAR.map, far: this.camera.far }; }
  /** Passeio na rua (`render/street.ts`); criado na primeira descida. */
  street: StreetView | null = null;
  /** A câmera de mapa de antes da descida, para onde se volta: o ponto muda com quem andou, a altura e o ângulo não. */
  private aloft: { dist: number; yaw: number } | null = null;
  /** Há passeio nesta partida (`ui/passeio.ts`)? Só então o céu e a relva dele são preparados na abertura (`warmKits`). */
  walks = false;

  private makeStreet() {
    const street = new StreetView({
      ground: (x, z) => this.life.town?.footY(x, z) ?? this.heightAt(x, z) + this.riseAt(x, z),
      open: (x, z) => !!this.life.town?.stroll(x, z),
    });
    street.grass = makeStreetGrass(STREET_GRASS);
    this.scene.add(street.sky, street.grass);
    return street;
  }

  /** Começa o passeio perto de (x, z), de frente para a rua (com `yaw`, no ponto livre mais perto e nesse rumo); falso se ali não há chão que se pise. */
  enterStreet(x: number, z: number, yaw?: number) {
    const { town } = this.life, spot = yaw === undefined ? town?.arrive(x, z, this.rig.yaw) : { at: town?.foothold(x, z), yaw };
    if (!spot?.at) return false;
    const { at } = spot;
    this.street ??= this.makeStreet();
    this.follow(null);
    if (!this.street.active) this.aloft = { dist: this.rig.goalDist, yaw: this.rig.goalYaw };
    this.street.enter(at[0], at[1], spot.yaw);
    this.rig.goal.set(at[0], 0, at[1]);
    this.rig.goalDist = Math.min(this.rig.goalDist, 7);
    return true;
  }

  leaveStreet() {
    const { rig, aloft } = this;
    this.street?.leave();
    if (!aloft) return;
    rig.goalDist = aloft.dist;
    // Pelo caminho curto: quem deu voltas na rua não faz o mapa rodar várias vezes.
    rig.goalYaw = rig.yaw + Math.atan2(Math.sin(aloft.yaw - rig.yaw), Math.cos(aloft.yaw - rig.yaw));
  }

  /** Clique no chão durante o passeio: anda até ali. */
  walkTo(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    this.street?.aim(this.ray.ray.origin, this.ray.ray.direction);
  }

  /** O terreno do setor da peça em (x, z), ou null fora dela. */
  terrainAt(x: number, z: number) { return this.life.town?.landAt(x, z) ?? null; }

  hasTile(q: number, r: number) { return !!this.board?.get(q, r); }

  tileCenter(q: number, r: number): [number, number] {
    const c = hexToWorld(q, r);
    return [c.x, c.z];
  }

  /** Há neve no chão: a da estação ou da frente, ou um tema de gelo (o som dele diz). */
  get snowy() { return U.snow.value > 0.3 || !!this.theme.ambience?.some((a) => a.kind === 'gelo'); }

  readonly life: Life;
  theme!: Theme;
  quality: Quality = 'high';

  private readonly staticRoot = new THREE.Group();
  /** Cachoeiras assentadas (R3): lâmina e espuma de todas as peças, em duas malhas. */
  readonly falls: FallLayer;
  private chunks = new Map<number, Chunk>();
  private pools = new Map<string, Pool>();
  private vbufWatch: VertexBufferWatch | null = null;
  private board: Board | null = null;
  /**
   * Chaminés (x, y, z, casa) no mundo, por peça: refazer uma peça troca a lista dela, então o número de emissores de fumaça acompanha
   * o número de casas de agora (e não o de quando a peça pousou). `chimneys` junta tudo, só remontado quando alguma mudou.
   */
  private chimMap = new Map<number, number[]>();
  /** Fachos dos faróis assentados (estudo da luz, onda 2), por peça: giram pelo tempo do mundo e só aparecem à noite. */
  private beams = new Map<number, THREE.Mesh>();
  /** Altura da lanterna do farol no kit (`special:lighthouse`, lib.ts), antes da escala da peça. */
  private static readonly BEAM_Y = 0.405;
  /** `?luzes=base`: sem as luzes da onda 2 do estudo (o facho do farol, o vigia da noite e as poças das luzes de rua, das fogueiras e da lanterna de pedra), para capturas antes e depois com o mesmo build. */
  luzesBase = false;
  /** Põe (ou tira, com a luz de antes do estudo) o facho do farol da peça `key`, lido da montagem `b` com a matriz `m`. */
  private setBeam(key: number, b: TileBuild, m: THREE.Matrix4) {
    const d = LUZ[this.luzPreset]?.night?.lamps && !this.luzesBase && this.lib.beacon ? b.decos.find((o) => o.key === 'special:lighthouse') : undefined;
    let beam = this.beams.get(key);
    if (!d) {
      if (beam) {
        this.cloudScene.remove(beam);
        beam.dispose();
      }
      this.beams.delete(key);
      return;
    }
    if (!beam) {
      beam = makeBeam();
      // Cada farol começa numa fase: dois faróis não giram em compasso.
      beam.rotation.y = (Math.abs(Math.sin(key * 12.9898) * 43758.5453) % 1) * Math.PI * 2;
      this.cloudScene.add(beam);
      this.beams.set(key, beam);
    }
    decoMatrix(d, tmpM);
    tmpM.premultiply(m);
    beam.position.set(tmpM.elements[12], tmpM.elements[13] + World.BEAM_Y * d.sy, tmpM.elements[14]);
  }
  /** Clima em frente e fumaça das chaminés (`?ar=base` = nulo). */
  readonly air = AR.size ? new AirLayer() : null;
  private airChim: number[] | null = null;
  private chimFlat: number[] = [];
  private chimDirty = false;
  private get chimneys(): number[] {
    if (this.chimDirty) {
      this.chimDirty = false;
      this.chimFlat = [];
      // Casa em obra ainda não tem fogo aceso.
      for (const [key, list] of this.chimMap) if (!this.works.sites.get(key)?.jobs.length && !this.upkeep.sites.get(key)?.jobs.some((j) => j.roof >= 0)) for (const v of list) this.chimFlat.push(v);
    }
    return this.chimFlat;
  }
  /** Chaminés de uma peça no mundo, a partir do que o `buildTile` devolveu e da matriz da peça. */
  private setChimneys(key: number, b: TileBuild, m: THREE.Matrix4) {
    const out: number[] = [];
    const v = new THREE.Vector3();
    for (let i = 0; i < b.chimneys.length; i += CHIM) {
      v.set(b.chimneys[i], b.chimneys[i + 1], b.chimneys[i + 2]).applyMatrix4(m);
      out.push(v.x, v.y, v.z, b.chimneys[i + 3], b.chimneys[i + 4]);
    }
    if (out.length) this.chimMap.set(key, out);
    else this.chimMap.delete(key);
    this.chimDirty = true;
  }
  private sun = new THREE.DirectionalLight();
  /**
   * Alta e Média têm uma sombra só. Ela não redesenha todo quadro: a câmera andou, uma peça
   * assentou, ou passou 0,25 s (barcos, moinhos e o vento da sombra acompanham a 4 Hz).
   * Ultra e Cinema usam cascatas, que o three redesenha sempre.
   */
  private shadowAt = new THREE.Vector2(1e9, 0);
  private shadowDist = 0;
  private shadowClock = 0.25;
  /** A lente para a qual as cascatas foram recortadas (o passeio na rua a troca). */
  private csmLens = 0;
  /** Sombra das cascatas guardada: direção do sol e pose da câmera do último redesenho. */
  private csmSun = new THREE.Vector3();
  private csmCamPos = new THREE.Vector3(1e9, 0, 0);
  private csmCamQuat = new THREE.Quaternion();
  /** A câmera no último redesenho de todas as cascatas (`csmCam*` é o da de perto). */
  private csmAllPos = new THREE.Vector3(1e9, 0, 0);
  private csmAllQuat = new THREE.Quaternion();
  private csmGated = false;
  /** Sombras em cascata do sol (Ultra e Cinema): nítidas perto da câmera, cobrindo até a névoa. */
  private csm: StableCSMShadowNode | null = null;
  /**
   * Luz sem intensidade que só existe para os raios de luz (Ultra e Cinema): o pós-processamento
   * percorre o mapa de sombra dela, já que as cascatas não têm um mapa único.
   */
  private rayLight = new THREE.DirectionalLight('#ffffff', 0);
  /** Luz de ambiente: céu procedural (IBL) no lugar da antiga luz hemisférica. */
  private env = new SkyEnv();
  private get sky(): Sky {
    return this.skyDriver.sky;
  }
  private get skyTarget(): Sky {
    return this.skyDriver.skyTarget;
  }
  private voidMesh!: THREE.Mesh;
  private voidU: ReturnType<typeof makeVoidMaterial>['u'];
  private voidMat: THREE.MeshStandardNodeMaterial;
  /** Raio explorado que o vazio persegue (terra incógnita). */
  private voidGoal = 6;
  /** Cordilheira do entorno (`Theme.relief.range`): criada com a cena, vazia nos temas sem ela. `?serras=0` a desliga (capturas antes e depois). */
  private range = new RangeLayer();
  rangeEnabled = true;
  /** Mundo em miniatura (opção "Maquete" de Aa ou `?miniatura`): a base de maquete (criada na primeira vez que liga) e as partes ligadas. */
  private maquete: Maquete | null = null;
  private mini: Record<MiniPart, boolean> = { base: false, foco: false, tinta: false, lente: false, inclinado: false };
  /** Centro (x, z) e raio da face de dentro da moldura: para onde vai e onde está. */
  private miniGoal = new THREE.Vector3(0, 0, 9);
  private miniNow = new THREE.Vector3();
  /** Aquecimento da base: a malha que os próximos quadros desenham encolhida, e quem espera por eles (`stepMiniWarm`). */
  private miniWarm: { mesh: THREE.Mesh; frames: number; done: () => void } | null = null;
  private miniReady: Promise<void> | null = null;
  /**
   * Prepara a base de maquete antes de ela aparecer, com o jogo andando. Cada malha tem o programa compilado em segundo plano e depois
   * é desenhada em `WARM_FRAMES` quadros, encolhida a um ponto: no WebGL2 do Windows (ANGLE sobre D3D11) o driver só termina o shader
   * no primeiro desenho com as saídas de verdade, e o programa da sombra só nasce ali. Uma malha por vez, com folga entre elas, para
   * a espera não cair toda num quadro. Devolve `null` se não há o que preparar (base já criada; Média, que refaz o pós ao ligar).
   */
  prepareMiniatura(): Promise<void> | null {
    if (this.miniReady) return this.miniReady;
    if (this.maquete || !this.theme || this.quality === 'medium') return null;
    const base = (this.maquete = new Maquete());
    base.setTheme(this.theme);
    base.update(0, 0, 0, 10, 0);
    base.group.visible = false;
    this.scene.add(base.group);
    const run = async () => {
      for (const mesh of base.warmList()) {
        if (this.mini.base) return;
        base.warm(mesh);
        base.group.visible = true;
        const compiled = this.post?.prepareMesh(mesh);
        base.group.visible = false;
        await compiled;
        if (this.mini.base) return;
        await new Promise<void>((done) => (this.miniWarm = { mesh, frames: WARM_FRAMES + MINI_REST, done }));
      }
    };
    return (this.miniReady = run().finally(() => {
      this.miniReady = null;
      this.miniWarm = null;
      base.warm(null);
    }));
  }
  /** Uma vez por quadro, logo antes do desenho. */
  private stepMiniWarm() {
    const w = this.miniWarm, base = this.maquete;
    if (!w || !base) return;
    const on = !this.mini.base && w.frames > MINI_REST;
    if (!this.mini.base) {
      if (on) base.warm(w.mesh);
      base.group.visible = on;
    }
    // A sombra é refeita no segundo desses quadros, para o programa dela também nascer aqui.
    if (on && w.mesh.castShadow) this.shadowClock = Math.max(this.shadowClock, 0.25);
    if (w.frames-- > 0 && !this.mini.base) return;
    this.miniWarm = null;
    w.done();
  }
  /** O plano sem fim do entorno e o disco da base de maquete (criado na primeira vez que a base liga). */
  private voidPlane!: THREE.BufferGeometry;
  private voidDisc: THREE.BufferGeometry | null = null;
  /**
   * Põe o mundo em miniatura com exatamente as partes da lista (lista vazia = desligado, o jogo de sempre): `base` (o entorno vira um
   * disco numa moldura de madeira sobre a bancada, com pincel, potes, lápis e joaninha), `foco` (desfoque de lente macro pela
   * profundidade, no lugar da faixa da tela), `tinta` (cor de maquete pintada: mais saturação e vinheta, menos bruma), `lente` (30°)
   * e `inclinado` (plano de foco na diagonal). Pode ser chamada com a partida aberta (a opção "Maquete" de Aa): só refaz o pós
   * quando o foco muda com a Média na tela, e a base desligada fica guardada, escondida.
   */
  setMiniatura(parts: readonly MiniPart[]) {
    for (const p of Object.keys(this.mini) as MiniPart[]) this.mini[p] = parts.includes(p);
    if (this.mini.inclinado) P.slant.value.set(MINI_SLANT[0], MINI_SLANT[1]);
    else P.slant.value.set(0, 0);
    U.handmade.value = this.mini.tinta ? MINI_TINTA.handmade : 1;
    if (!this.mini.tinta) P.vignette.value = VIGNETTE;
    const fov = this.mini.lente ? FOV_MAQUETE : FOV;
    if (this.camera.fov !== fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
      this.rig.setFov(fov);
    }
    // O foco macro e o inclinado são uniformes (`P.macro`, `P.slant`): na Alta, no Ultra e no Cinema a troca não mexe no pós. Só a
    // faixa leve da Média entra na montagem, então o pós só é refeito quando ela muda com a Média na tela (o `buildPost` lê a opção).
    P.macro.value = this.mini.foco ? 1 : 0;
    if (postOptions.mediumTilt !== this.mini.foco) {
      postOptions.mediumTilt = this.mini.foco;
      if (this.post && this.quality === 'medium' && !this.fx) {
        this.post.dispose();
        this.post = null;
        this.setQuality(this.quality);
      }
    }
    if (this.mini.base) {
      if (!this.maquete) {
        this.maquete = new Maquete();
        if (this.theme) this.maquete.setTheme(this.theme);
        this.scene.add(this.maquete.group);
      }
      this.maquete.warm(null); // ligada no meio do aquecimento (`prepareMiniatura`)
      this.maquete.group.visible = true;
      // O entorno deixa de ser um plano sem fim: um disco de raio 1, esticado até a moldura a cada quadro.
      this.voidDisc ??= new THREE.CircleGeometry(1, 128).rotateX(-Math.PI / 2);
      this.voidMesh.geometry = this.voidDisc;
      this.miniNow.z = 0; // nasce no lugar, sem crescer do nada
      if (this.board) this.updateFrontier(this.board);
    } else if (this.maquete) {
      this.maquete.group.visible = false;
      this.voidMesh.geometry = this.voidPlane;
      this.voidMesh.scale.set(1, 1, 1);
      this.voidMesh.position.x = 0;
      this.voidMesh.position.z = 0;
    }
    this.shadowClock = 0.25;
    if (this.theme) {
      // A base de maquete tira a cordilheira (o disco na moldura não tem horizonte).
      this.setRange();
      this.skyDriver.applySky();
    }
  }
  /** Contorno interno da moldura no destino, antes de a animação da base chegar lá. */
  maqueteBounds() {
    if (!this.mini.base) return null;
    const { x, y: z, z: radius } = this.miniGoal;
    return { x, y: this.voidMesh.position.y, z, radius };
  }
  /** Centro e raio da base de maquete e onde anda a joaninha (gancho de captura do estudo de miniatura). */
  miniInfo() {
    return this.maquete && this.mini.base ? { x: this.miniNow.x, z: this.miniNow.y, r: this.miniNow.z, bug: this.maquete.bugAt() } : null;
  }
  /** Carimbos dos sítios ainda escondidos, no plano do vazio. */
  private stamps: THREE.Mesh;
  private stampSig = '';
  /** Há carimbo no mapa (a malha vazia não se desenha). */
  private stamped = false;
  private stampMat = new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0.8, depthWrite: false, fog: false, side: THREE.DoubleSide });
  private slots: THREE.InstancedMesh;
  private slotMat = new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0.55, depthWrite: false, fog: false });
  private slotCount = 0;
  /** Brilho do sol no mar com teto (padrão); `false` volta ao de antes (`?brilho=base`). */
  set seaGlintCap(on: boolean) {
    this.voidU.glint.value = on ? 1 : 0;
  }
  /** Casas vazias em repouso só com contorno (padrão); `false` volta à laje cheia de antes (`?lajes=base`). */
  set slotsRest(on: boolean) {
    slotRest.value = on ? 1 : 0;
  }
  /** Contorno tracejado dourado nas casas onde a peça da vez aproveita a influência de construções. */
  private infl: THREE.InstancedMesh;
  private inflMat = new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0.95, depthWrite: false, fog: false });
  /** 0 a 1: o quanto o entorno é claro (leveza do anel de foco). */
  private hoverLight = 0;
  /** Terra contínua (Fase 3): o contorno das manchas no fantasma e o pouso que fecha uma (`terraTrace.ts`); o que ele lê do mundo chega por este host. */
  private readonly terraTrace = new TerraTrace(this.terraTraceHost());
  private terraTraceHost(): TerraTraceHost {
    const w = this;
    return {
      get theme() { return w.theme; },
      get scene() { return w.scene; },
      get camera() { return w.camera; },
      get rig() { return w.rig; },
      get warp() { return w.warp; },
      get reducedMotion() { return w.reducedMotion; },
      get ghost() { return w.ghostLayer.ghost; },
      get ghostCell() { return w.ghostLayer.ghostCell; },
      get ghostSince() { return w.ghostLayer.ghostSince; },
      get ghostTarget() { return w.ghostLayer.ghostTarget; },
      get settleMs() { return GhostLayer.SETTLE_MS; },
      heightOf: (q, r) => w.heightOf(q, r),
      burst: (x, z, kind, n, y, lift) => w.burst(x, z, kind, n, y, lift),
      ripple: (x, z, strength, age) => w.ripple(x, z, strength, age),
    };
  }
  /** Encaixe fluido (`?fluido`): o deslocamento do desenho das peças (`fluid.ts`); nulo = hexágonos de sempre. */
  private warp: Warp | null = null;
  private unwarp?: (x: number, z: number, out?: [number, number]) => readonly [number, number];
  /** Liga o desenho fluido (antes da primeira peça): chão, água e decoração deslocados, casas vazias em mancha. */
  setFluid(on: boolean) {
    if (on === !!this.warp) return;
    this.warp = on ? new Warp(0x2a) : null;
    const w = this.warp;
    // Uma função só por deslocamento: o mapa do mar guarda o inverso de cada texel enquanto ela for a mesma.
    this.unwarp = w ? (x, z, out) => w.inverse(x, z, 4, out) : undefined;
    this.life.warp = this.warp && this.ghostTrue ? this.warp : null;
    // Terra contínua: o chão lê o campo de terreno do mundo, que só existe com o desenho deslocado.
    if (on) groundMap.enableLand();
    groundMap.steep = on;
    U.land.value = on ? 1 : 0;
    this.lib.land = on;
    this.slots.geometry.dispose();
    // Mancha: um disco largo que esmaece (os vizinhos se fundem); sem o fluido, o hexágono de sempre.
    this.slots.geometry = on ? new THREE.CircleGeometry(1.12, 40).rotateX(-Math.PI / 2) : new THREE.CircleGeometry(0.9, 6).rotateX(-Math.PI / 2);
    this.slotMat.opacityNode = on ? slotBlob() : slotHex();
    slotAlpha.value = this.slotMat.opacity * (on ? 1.15 : 1);
    this.slotMat.needsUpdate = true;
    this.infl.geometry.dispose();
    this.infl.geometry = dashGeometry(on);
    this.ghostLayer.setFluid(on);
  }
  get fluid() {
    return !!this.warp;
  }
  /** O centro da casa (x, z) já com o deslocamento do desenho fluido. */
  private fl(x: number, z: number): { x: number; z: number } {
    if (!this.warp) return { x, z };
    const d = this.warp.at(x, z);
    return { x: x + d[0], z: z + d[1] };
  }
  private flq(q: number, r: number) {
    const { x, z } = hexToWorld(q, r);
    return this.fl(x, z);
  }
  /** A peça pronta, deslocada para a casa (q, r) girada `rot` (sem o fluido, a mesma). */
  private shaped(b: TileBuild, q: number, r: number, rot: number): TileBuild {
    return this.warp && !isWarped(b) ? warpBuild(b, tileMatrix(q, r, rot, 0).elements, this.warp) : b;
  }
  /** Até quando (no relógio do mundo) a vizinha que cresce com a Paisagem viva solta folhas e brilho: só depois de uma jogada, não na reconstrução. */
  private growFxUntil = -1;
  /** Assinatura das peças vivas hoje estampadas no mapa do chão; `null` = refazer (um `bake` ou `buildAll` desfez a estampa). */
  private paintSig: string | null = '';
  private drops: Drop[] = [];
  private sprites = new Sprites();
  /** Rastros na neve, na areia e no barro (`?rastros=base` os tira). */
  private tracks: TrackLayer | null = null;
  private sandRun = 0;
  private weather = new Weather();
  /**
   * Hora do dia, estação, tempo passageiro, luz do céu e pacote de arte (`skyDriver.ts`); nasce aqui porque a camada da chuva e da neve
   * (`precip`) nascia neste ponto. O que ele lê do mundo chega pelo `SkyHost`.
   */
  private readonly skyDriver = new SkyDriver(this.skyHost());
  private skyHost(): SkyHost {
    const w = this;
    return {
      get theme() { return w.theme; },
      get scene() { return w.scene; },
      get board() { return w.board; },
      get quality() { return w.quality; },
      get phone() { return w.phone; },
      get life() { return w.life; },
      get sprites() { return w.sprites; },
      get rig() { return w.rig; },
      get eggLayer() { return w.eggLayer; },
      get voidU() { return w.voidU; },
      get slotMat() { return w.slotMat; },
      get stampMat() { return w.stampMat; },
      get inflMat() { return w.inflMat; },
      get sun() { return w.sun; },
      get env() { return w.env; },
      get fluid() { return w.fluid; },
      get reducedMotion() { return w.reducedMotion; },
      get miniHaze() { return w.mini.tinta ? MINI_TINTA.haze : 1; },
      set hoverLight(v: number) { w.hoverLight = v; },
      hasTile: (key) => w.baked.has(key),
      heightAt: (x, z) => w.heightAt(x, z),
      riseAt: (x, z) => w.riseAt(x, z),
      rangeFoot: () => w.rangeFoot(),
      updateWells: (board) => w.updateWells(board),
      redrawShadow: () => { w.shadowClock = 0.25; },
    };
  }
  private fireflies = new Fireflies();
  private post: Post | null = null;
  time = 0;
  /** Cor da água do tema, para o mapa do chão. */
  private waterColor = new THREE.Color();
  /** Nuvens (clouds.ts): só com a câmera longe, numa cena que o pós compõe por cima. */
  private clouds = new CloudSky();
  private cloudScene = new THREE.Scene();
  /** Cúpula da aurora boreal (Theme.skyFx), na mesma cena das nuvens: só aparece à noite e quando o tema a pede. */
  private auroraDome = makeAuroraDome();
  private size = new THREE.Vector2(1, 1);
  /** Resolução dinâmica do modo Auto (dynres.ts): fração do lado da imagem do nível. */
  private resScale = 1;
  /** A Alta com os tetos de resolução da tela (`NATIVE_DPR`, `NATIVE_PIXELS`). */
  private nativeRes = false;
  /** `?nativa=0`: a Alta com o teto de densidade de antes (`DPR_BASE_HIGH`), para capturas antes e depois com o mesmo build. */
  resBase = false;
  /** Desenho em tamanho fixo (foto e vídeo): tamanho lógico e pixels por unidade. */
  private fixed: { w: number; h: number; ratio: number } | null = null;
  /** 0 congela o mundo (modo foto); a câmera e a luz continuam respondendo. */
  timeScale = 1;
  /** Menos movimento: sem onda dourada, sem voo de câmera e sem o quique da peça. */
  reducedMotion = false;
  /** Vagas da fronteira, aro e marcas do fantasma (o modo foto e o vídeo podem esconder). */
  showSlots = true;

  /** A peça da vez sobre a pilha (canvas próprio, posto no HUD por main.ts). */
  readonly preview: PreviewView;

  onBaked?: (p: Placed) => void;
  /**
   * A peça tocou o chão: o jogo toca aqui o som da jogada (o "toc", o terreno, o perfeito), no mesmo quadro da poeira e dos
   * efeitos. Sem animação (lote, peça sem queda) vem junto do `placeFx`. O vídeo não o liga.
   */
  onContact?: (res: PlaceResult) => void;
  /** Depuração: os contatos que já saíram (chave da peça e instante da queda), para conferir que cada jogada dá um e só um. */
  readonly contacts: { key: number; t: number }[] = [];
  /** Depuração: quantos quadros o `tick` já andou (o smoke espera quadros de verdade, não um tempo fixo, depois do `__drop`). */
  ticks = 0;
  /** Depuração: efeitos ligados um a um (?fx=ao.traa.bloom.dof). */
  fx?: string[];

  /** Cria o renderizador (WebGPU ou WebGL2) e o mundo. */
  static async create(canvas: HTMLCanvasElement, forceWebGL = false, trackTimestamp = false) {
    const { renderer, backend } = await createRenderer(canvas, forceWebGL, trackTimestamp);
    const lib = new Lib();
    const preview = await PreviewView.create(backend === 'webgl2', lib);
    return new World(canvas, renderer, backend, lib, preview);
  }

  private constructor(
    readonly canvas: HTMLCanvasElement,
    readonly renderer: THREE.WebGPURenderer,
    readonly backend: Backend,
    readonly lib: Lib,
    preview: PreviewView,
  ) {
    this.preview = preview;
    // Sem tone mapping do renderizador: o pós-processamento aplica um ombro suave (post.ts).
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;

    this.scene.add(this.staticRoot);
    this.falls = new FallLayer(this.lib);
    this.staticRoot.add(this.falls.group);
    // Névoa por altura com bruma e névoa rasteira (atmosphere.ts) no lugar do THREE.Fog.
    (this.scene as THREE.Scene & { fogNode?: THREE.Node }).fogNode = fogNode;
    this.life = new Life(this.lib, this.scene);
    this.life.wet = (x, z) => this.skyDriver.wetAt(x, z);
    this.life.riverLine = (p, a, b) => {
      if (!this.vivaOn || !this.widths.has(p.key) || !this.context.channelChanged(p, flowBase(waterShape(p.def.edges, p.def.seed).widths, (6 - p.rot) % 6))) return undefined;
      return this.life.riverMiddle(p, a, b);
    };
    this.life.riverMiddle = (p, a, b) => {
      const widths = this.widths.get(p.key) ?? flowBase(waterShape(p.def.edges, p.def.seed).widths, (6 - p.rot) % 6);
      const local = (side: number) => side < 0 ? -1 : (side - p.rot + 6) % 6;
      const angle = p.rot * Math.PI / 3, c = Math.cos(angle), s = Math.sin(angle);
      return riverAxis(p.def, flowBase(widths, p.rot), local(a), local(b)).map(([x, z]) => [x * c - z * s, x * s + z * c]);
    };
    this.life.onIron = (p) => !!this.baked.get(p.key)?.sig.endsWith(RAIL_MARK);
    this.life.towChains = () => this.context.towMap()?.chains ?? [];
    this.life.onSplash = (x, y, z) => this.sprites.splash(x, y, z, 7);
    this.life.onTrade = (x, z) => this.burst(x, z, 'sparkle', 12, 0.12);
    this.life.levelOf = (q, r) => (this.context.flatDraw ? 0 : this.levelOf(q, r));
    this.life.groundRise = (x, z) => this.riseAt(x, z);
    this.life.onSmoke = (x, y, z, k) => this.sprites.smoke(x, y, z, tc(this.theme.smoke), U.wind.value, k);
    this.life.held = (owner, x, z) => this.works.holds(owner, x, z) || this.upkeep.holds(owner, x, z);
    // A peça que ainda cai já está no tabuleiro: nada nasce nela antes do pouso.
    this.life.closed = (key, boat) => this.works.closed(key, boat) || (this.building && !this.baked.has(key));
    this.life.onDust = (x, y, z, k) => this.sprites.wheelDust(x, y, z, soilDust && livingSoil ? dustAt(this.theme, T.Rail, U.snow.value)! : livingSoil ? dustColor(this.theme, U.snow.value) : tc(this.theme.smoke), k);
    if (tracks) {
      this.tracks = new TrackLayer();
      this.scene.add(this.tracks.mesh);
      this.life.onTread = (a, b, w, gait, road) => {
        if (this.quality === 'low') return;
        // Fora da via só a neve e o chão de areia da vila guardam marca: na relva e na lavoura a pegada não se lê.
        const sandy = this.theme.road === 'sand' && (road || this.terrainAt(b.x, b.z) === T.Village);
        const soil = soilAt({ snow: Math.max(U.snow.value, this.skyDriver.whiteAt(b.x, b.z)), loose: road && looseRoad(this.theme), sandy, wet: this.skyDriver.mudAt(b.x, b.z) });
        if (soil) this.tracks!.add(a, b, w, gait, soil);
      };
    }
    if (livingSoil) this.life.soaked = (x, z) => this.skyDriver.soakedAt(x, z);

    this.sun.castShadow = true;
    countShadowPasses(this.renderer);
    this.gpuTimer.init();
    this.sun.shadow.autoUpdate = false;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = SHADOW_RADIUS;
    (this.sun.shadow as THREE.LightShadow & { filterNode?: unknown }).filterNode = softShadowFilter;
    this.scene.add(this.sun, this.sun.target);
    this.rayLight.castShadow = false;
    this.rayLight.shadow.mapSize.set(1024, 1024);
    this.rayLight.shadow.camera.near = 1;
    this.rayLight.shadow.camera.far = 60;
    this.scene.environment = this.env.texture;

    // Vazio com a grade hexagonal que desbota longe do tabuleiro.
    const voidM = makeVoidMaterial();
    this.voidU = voidM.u;
    this.voidMat = voidM.material;
    this.voidPlane = new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2);
    const voidMesh = new THREE.Mesh(this.voidPlane, voidM.material);
    this.voidMesh = voidMesh;
    voidMesh.position.y = -TILE_T - 0.1; // um palmo abaixo do fundo das peças: elas pousam no entorno, não flutuam
    // Por último entre os opacos: o que a ilha e as serras já cobriram não paga o ruído e a sombra do entorno (os transparentes vêm depois).
    voidMesh.renderOrder = DRAW_ORDER.around;
    voidMesh.receiveShadow = true;
    this.scene.add(voidMesh);
    this.scene.add(this.range.group);

    this.stamps = new THREE.Mesh(new THREE.BufferGeometry(), this.stampMat);
    this.stamps.position.y = -TILE_T - 0.1 + STAMP_LIFT; // no pé das peças (ver STAMP_LIFT)
    this.stamps.renderOrder = 1;
    this.stamps.frustumCulled = false;
    this.stamps.visible = false;
    this.scene.add(this.stamps);

    const hex = new THREE.CircleGeometry(0.9, 6).rotateX(-Math.PI / 2);
    this.slotMat.colorNode = slotFoot();
    this.slotMat.opacityNode = slotHex();
    this.slots = new THREE.InstancedMesh(hex, this.slotMat, 512);
    this.slots.count = 0;
    this.slots.frustumCulled = false;
    this.slots.position.y = -TILE_T - 0.1 + SLOT_LIFT; // no pé das peças (ver SLOT_LIFT)
    this.scene.add(this.slots);
    this.infl = new THREE.InstancedMesh(dashGeometry(false), this.inflMat, 256);
    this.infl.count = 0;
    this.infl.frustumCulled = false;
    this.infl.position.y = -TILE_T - 0.1 + INFL_LIFT;
    this.infl.renderOrder = 2;
    this.scene.add(this.infl);

    this.ghostLayer.attach(this.terraTrace.group);

    this.skyDriver.precip.mesh.visible = false;
    if (this.air) {
      this.scene.add(this.air.group);
      this.skyDriver.air = this.air;
    }
    this.scene.add(this.sprites.group, this.weather.mesh, this.skyDriver.precip.mesh, this.fireflies.mesh);
    this.cloudScene.add(this.clouds.group, this.auroraDome);
    (this.cloudScene as THREE.Scene & { fogNode?: THREE.Node }).fogNode = fogNode;
  }

  // ---------------------------------------------------------------- tema, luz, qualidade

  /** Entorno do tabuleiro (`surround`): o vazio vira mar, areia ou fica pergaminho; as cores saem da água e do chão do tema. */
  private setSurround(theme: Theme) {
    const mode = theme.surround ?? 'pergaminho';
    this.voidU.sea.value = mode === 'mar' ? 1 : 0;
    this.voidU.sand.value = mode === 'areia' || mode === 'chapada' ? 1 : 0;
    this.voidU.cap.value = mode === 'chapada' ? 1 : 0;
    const hsl = { h: 0, s: 0, l: 0 };
    tmpColor.set(theme.water).getHSL(hsl);
    // Raso: a cor da água, mais clara; fundo: o azul que o tema puxa, saturado e escuro.
    this.voidU.shallow.value.setHSL(hsl.h, Math.min(0.85, hsl.s * 1.1 + 0.1), Math.min(0.62, hsl.l + 0.1));
    this.voidU.deep.value.setHSL(THREE.MathUtils.lerp(hsl.h, 0.6, 0.65), 0.9, 0.27);
    this.voidU.sandCol.value.set(mode === 'areia' || mode === 'chapada' ? theme.ground[0] : '#e9d8aa');
    if (mode === 'areia') this.voidU.sandCol.value.lerp(tmpColor.set('#ead9b0'), 0.4);
    // Chapada: o capim é o prado do tema um pouco mais claro e a terra é a da lavoura.
    if (mode === 'chapada') {
      this.voidU.sandCol.value.lerp(tmpColor.set('#e8d79a'), 0.15);
      this.voidU.earthCol.value.set(theme.ground[2]);
    }
    if (theme.surroundColors && mode !== 'mar') {
      this.voidU.sandCol.value.set(theme.surroundColors[0]);
      this.voidU.earthCol.value.set(theme.surroundColors[1]);
    }
    this.setSurroundLook(theme, mode);
  }

  /** O lugar pintado no entorno seco (`Theme.surroundLook`): números do tema e cores como razão sobre o chão de base. */
  private setSurroundLook(theme: Theme, mode: NonNullable<Theme['surround']>) {
    const look = mode === 'mar' ? undefined : theme.surroundLook;
    const v = this.voidU;
    v.look.value = look ? 1 : 0;
    if (!look) return;
    v.relief.value = look.relief;
    v.scale.value = look.scale;
    v.stretch.value = look.stretch ?? 1;
    const a = THREE.MathUtils.degToRad(look.angle ?? 0);
    v.axis.value.set(Math.cos(a), Math.sin(a));
    v.ridge.value = look.ridge ?? 0;
    v.patch.value = look.patch ?? 0;
    v.byHeight.value = look.byHeight ? 1 : 0;
    v.detail.value = look.detail ?? 0;
    v.trail.value = look.trail ?? 0;
    v.layers.value = look.layers ?? 0;
    v.leaves.value = look.leaves ? 1 : 0;
    v.drift.value = look.drift ?? 0;
    const base = mode === 'pergaminho' ? tmpColor.set(theme.voidFill) : tmpColor.copy(v.sandCol.value);
    const { r, g, b } = base;
    const ratio = (into: THREE.Color, hex: string | undefined) => {
      if (!hex) return into.setRGB(1, 1, 1);
      into.set(hex);
      return into.setRGB(into.r / Math.max(r, 0.02), into.g / Math.max(g, 0.02), into.b / Math.max(b, 0.02));
    };
    ratio(v.tintA.value, look.tint);
    ratio(v.tintB.value, look.tint2);
    ratio(v.wash.value, look.wash);
  }

  /** Quanto além do raio explorado o entorno pintado começa a voltar ao fundo (`makeVoidMaterial`): o pé dos maciços muda junto. */
  private ringLead = 7;

  /** O tema tem cordilheira e ela pode aparecer (a base de maquete e `?serras=0` a tiram). */
  private rangeOn(theme: Theme | undefined = this.theme) {
    return !!theme?.relief?.range && this.rangeEnabled && !this.mini.base;
  }

  /**
   * O chão em que o pé dos maciços se funde, pelo entorno do tema: a névoa do pergaminho na cor da hora (meio própria, meio
   * iluminada, como o vazio), a areia ou a chapada; no mar não há véu, a rocha entra direto na água, a não ser que o tema peça a névoa (`range.veil`).
   */
  private rangeFoot() {
    const mode = this.theme?.surround ?? 'pergaminho';
    const veil = this.theme?.relief?.range?.veil;
    const day = 1 - 0.7 * U.night.value;
    RANGE.veil.value = mode === 'mar' && !veil ? 0 : 1;
    if (veil) RANGE.foot.value.set(veil).multiplyScalar(day);
    else if (mode === 'pergaminho') RANGE.foot.value.copy(this.voidU.bg.value);
    else RANGE.foot.value.copy(this.voidU.sandCol.value);
    // O pé na água (`range.shore`), também ao luar: o véu, mais claro que o mar da noite, deixava um disco recortado em volta de cada montanha.
    RANGE.shore.value = mode === 'mar' && veil && this.theme?.relief?.range?.shore ? 1 : 0;
    RANGE.footEmit.value = veil ? 0.6 : mode === 'pergaminho' ? 0.62 : 0.45 * day;
    RANGE.moon.value = 0;
    this.ringLead = mode === 'pergaminho' ? 7 : 6;
    RANGE.flatFoot.value = mode !== 'mar' && this.voidU.look.value ? U.campo.value : 0;
    RANGE.footLook.value = mode === 'areia' ? 1 - 0.7 * Math.min(1, U.night.value) : 1;
    RANGE.footFar.value.copy(RANGE.foot.value);
    if (!veil && mode !== 'mar' && this.voidU.look.value && U.campo.value) this.paintedFoot(mode);
    if (NIGHT_FRAME.on) this.nightFrame(mode, veil);
  }

  /**
   * O pé no entorno pintado (`Theme.surroundLook`): a cor do lugar perto do tabuleiro (`foot`, que o material multiplica pelas manchas
   * do chão) e a do fundo longe dele (`footFar`), pela mesma conta e na mesma passagem do material do vazio.
   */
  private paintedFoot(mode: string) {
    const v = this.voidU;
    const night = Math.min(1, U.night.value);
    const paper = mode === 'pergaminho';
    const lit = paper ? 0.4 : 0.5, emit = paper ? 0.62 : 0.45 * (1 - 0.7 * night);
    const near = RANGE.foot.value, far = RANGE.footFar.value;
    if (paper) {
      far.copy(v.bg.value).multiply(tmpColor.setRGB(1.06, 1.007, 0.91));
      near.copy(far).multiply(v.wash.value);
    } else {
      near.copy(v.sandCol.value);
      far.copy(near).lerp(tmpColor.copy(v.bg.value).multiplyScalar(0.95), 0.8);
    }
    for (const c of [near, far]) c.multiply(v.landDim.value).multiplyScalar(lit + emit);
    RANGE.footEmit.value = emit / (lit + emit);
  }

  /**
   * A moldura na noite e na hora dourada (`NIGHT_FRAME`). O pé usa a mesma conta do material do vazio (cor, escurecimento e
   * partes iluminada e própria), senão fica um halo claro recortado em volta de cada maciço; de dia nada muda. A névoa do tema
   * (`range.veil`) rala e puxa para o fundo nas horas em que o anel claro lia como recorte.
   */
  private nightFrame(mode: string, veil: string | undefined) {
    const night = Math.min(1, U.night.value);
    const k = THREE.MathUtils.smoothstep(night, 0.25, 0.9);
    RANGE.moon.value = k;
    const v = this.voidU;
    if (veil) {
      const gold = goldenAmount(U.sunDir.value.y, night);
      if (k <= 0 && gold <= 0) return;
      // De noite o fundo já é escuro; na hora dourada ele é creme, e o alvo é a água do largo.
      tmpColor.copy(v.deep.value).lerp(v.bg.value, 0.35 + 0.65 * k).multiplyScalar(1 - 0.4 * k);
      RANGE.foot.value.lerp(tmpColor, Math.max(0.7 * k, 0.85 * gold));
      RANGE.footFar.value.copy(RANGE.foot.value);
      RANGE.veil.value = 1 - Math.max(0.35 * k, 0.45 * gold);
      return;
    }
    if (k <= 0 || mode === 'mar') return;
    // Cor e partes do vazio longe das peças (`makeVoidMaterial`): a cor do material (`lit`) e a própria (`emit`).
    let lit = 0.4, emit = 0.62;
    const c = tmpColor.copy(v.bg.value);
    if (mode === 'pergaminho') {
      // Papel além do raio explorado: sépia leve, um pouco da névoa do desconhecido e o escurecimento da noite.
      c.multiply(footColor.setRGB(1.06, 1.007, 0.91)).lerp(footColor.copy(v.bg.value).lerp(v.fill.value, 0.8 * night), 0.15);
    } else {
      lit = 0.5;
      emit = 0.45 * (1 - 0.7 * night);
      c.copy(v.sandCol.value);
      if (mode === 'areia') c.lerp(footColor.copy(v.fill.value).multiply(MOON_SAND), 0.7 * night);
    }
    c.multiply(v.landDim.value).multiplyScalar(lit + emit);
    RANGE.foot.value.lerp(c, k);
    // A areia e a chapada desbotam para o fundo longe do tabuleiro, na mesma passagem do vazio (`RANGE.ring`): com a média das duas em
    // todo o pé, cada morro ficava num recorte mais escuro que o chão.
    if (mode !== 'pergaminho') c.lerp(footColor.copy(v.bg.value).multiplyScalar(0.95).multiply(v.landDim.value).multiplyScalar(lit + emit), 0.8);
    RANGE.footFar.value.lerp(c, k);
    RANGE.footEmit.value = THREE.MathUtils.lerp(RANGE.footEmit.value, emit / (lit + emit), k);
  }

  /** Liga ou desliga a cordilheira do tema e põe as cores e as cotas dos andares (mata, pasto, rocha, neve). */
  private setRange() {
    const theme = this.theme;
    const spec = theme?.relief?.range;
    if (!theme || !spec || !this.rangeOn(theme)) {
      this.range.configure(null, false);
      return;
    }
    RANGE.forest.value.set(spec.forest ?? theme.ground[1]).multiplyScalar(spec.forest ? 1 : 0.8);
    if (spec.forest2) RANGE.forest2.value.set(spec.forest2);
    else RANGE.forest2.value.copy(RANGE.forest.value);
    RANGE.meadow.value.set(spec.meadow ?? theme.ground[0]);
    RANGE.stone.value.set(spec.stone ?? theme.relief?.rock ?? theme.rock);
    RANGE.lines.value.set(spec.treeline ?? spec.height * 0.2, spec.pasture ?? spec.height * 0.32, spec.snowline ?? spec.height * 0.45);
    RANGE.soft.value = spec.soft ?? 0.6;
    RANGE.copses.value = spec.copses ?? 0;
    RANGE.base.value = this.voidMesh.position.y;
    this.rangeFoot();
    const giant = spec.giant ? { form: spec.giant.form, scale: spec.giant.scale ?? 1.5, share: spec.giant.share ?? 0.08 } : undefined;
    this.range.configure({ height: spec.height, density: spec.density, spread: spec.spread ?? 1.1, form: spec.form ?? 'serra', giant }, this.quality === 'low' || this.quality === 'medium');
    if (this.board) this.range.sync(this.reliefSeed, this.board.list, this.voidMesh.position.y, true);
  }

  setTheme(theme: Theme, board: Board) {
    this.theme = theme;
    this.lib.applyTheme(theme);
    this.waterColor.set(theme.water);
    this.skyDriver.setClouds(theme);
    // Várzea (Theme.floodplain): a cor fértil perto do rio; sem ela o chão sai como sempre.
    U.flood.value = theme.floodplain ? 1 : 0;
    if (theme.floodplain) {
      U.floodReach.value = theme.floodplain.reach;
      U.floodField.value = theme.floodplain.field ?? 1;
      U.floodColor.value.set(theme.floodplain.color);
    }
    U.roadGrit.value = theme.roadLook?.kind === 'terra' ? 1 : 0;
    // Sulco das rodas e barro (`U.rut`): só na via de terra e na de areia; pedra, tijolo, dique e trilho não fazem lama nem levantam pó.
    const loose = looseRoad(theme);
    const rut = tc(theme.roadLook?.detail ?? theme.roadDetail);
    U.rut.value.set(rut.r, rut.g, rut.b, loose ? 1 : 0);
    this.life.dusty = !livingSoil || loose;
    // Areia que corre rente ao chão: nos temas de areia, mais na via de areia que na de terra (`tick` a para com movimento reduzido).
    const blown = tc(theme.roadLook?.bed ?? theme.roadBed).clone().multiplyScalar(1.2);
    this.sandRun = theme.ownWeather?.kind === 'sand' ? (theme.road === 'sand' ? 1 : 0.6) : 0;
    U.sandRun.value.set(blown.r, blown.g, blown.b, 0);
    if (theme.roadLook) {
      U.roadAlt.value.set(theme.roadLook.alt);
      U.roadJoint.value.set(theme.roadLook.detail);
    }
    U.fieldSnow.value = theme.fieldSnow ?? 1;
    U.roofSnow.value = theme.roofSnow ?? 0;
    U.tulipField.value = theme.tulipFields ? 1 : 0;
    U.fieldRows.value.set(theme.fieldRows?.depth ?? 0, theme.fieldRows?.pitch ?? 0.15);
    // Arrozal alagado no campo grande (Theme.paddyFields): a água e as taipas que o material do chão desenha na peça marcada.
    U.paddyField.value = theme.paddyFields ? 1 : 0;
    if (theme.paddyFields) {
      U.paddyWater.value.set(theme.paddyFields.water);
      U.paddyBund.value.set(theme.paddyFields.bund);
      U.paddyPitch.value = theme.paddyFields.pitch ?? PADDY_PITCH;
    }
    // Lago congelado no campo grande (Theme.iceFields): o gelo que o material do chão desenha na peça marcada.
    U.iceField.value = theme.iceFields ? 1 : 0;
    if (theme.iceFields) {
      U.iceDeep.value.set(theme.iceFields.deep);
      U.iceMilk.value.set(theme.iceFields.milk);
      U.iceSnow.value.set(theme.iceFields.snow);
      U.iceShore.value.set(theme.iceFields.shore ?? theme.iceFields.milk);
    }
    const tulip = bandCrop(theme);
    U.tulipGarden.value = tulip?.style === 'tulip' ? 1 : 0;
    if (tulip) {
      U.tulipSoil.value.set(tulip.soil);
      for (let i = 0; i < U.tulipColors.length; i++) U.tulipColors[i].value.set(tulip.colors[i % tulip.colors.length]);
    }
    // A folha da lavanda é cinza-sálvia, não o verde da tulipa.
    if (tulip?.style === 'lavender') U.tulipLeaf.value.set(1.56, 1.18, 2.9);
    else U.tulipLeaf.value.set(1, 1, 1);
    U.rockColor.value.set(theme.relief?.rock ?? theme.rock);
    U.cliffSoil.value.set(theme.side);
    U.cliffDark.value.set(theme.sideDark);
    U.cliffFloor.value = -TILE_T;
    for (let k = 0; k < 4; k++) U.landCol[k].value.set(theme.ground[k]).multiplyScalar(k === T.Forest ? FOREST_DARK : 1);
    U.yard.value.set(theme.ground[T.Grass]).lerp(YARD_TMP.set(theme.bush[0]), 0.55);
    setVillageGround(theme.villageGround);
    this.eggClear();
    this.setSurround(theme);
    this.skyDriver.applyArt(theme);
    this.setRange();
    this.maquete?.setTheme(theme);
    this.skyDriver.setThemeSky(theme);
    this.preview.setTheme(theme);
    this.weather.setTheme(theme);
    this.weather.setDetail(WEATHER[this.quality]);
    // O fantasma guarda cores e decoração do tema antigo: descarta em vez de só esconder.
    this.dropGhost();
    this.clearGhost();
    // Mapa refeito do zero (outra partida, desfazer, fim de um vídeo): a onda de uma era passada não continua.
    U.eraWave.value.w = 0;
    this.reliefMax = this.levelsEnabled ? (this.pieceRelief ? 2 : theme.relief?.levels ?? 0) : 0;
    this.context.levelCache.clear();
    this.context.seams.clear();
    this.rebuild(board);
  }

  // A hora do dia, a estação, o tempo passageiro, a luz do céu e o pacote de arte moram em `skyDriver.ts`; o que segue são as portas
  // que o resto do jogo usa.

  get timeOfDay() {
    return this.skyDriver.timeOfDay;
  }
  set timeOfDay(tod: TimeOfDay) {
    this.skyDriver.timeOfDay = tod;
  }
  /** A hora em que a vila, os bichos e a música vivem (`SkyDriver.hour`). */
  get hour() {
    return this.skyDriver.hour;
  }
  setTimeOfDay(tod: TimeOfDay, instant = false, slow = 1) {
    this.skyDriver.setTimeOfDay(tod, instant, slow);
  }
  get passageAge() {
    return this.skyDriver.passageAge;
  }
  /** Foto: a passagem lenta do ciclo do dia espera (`SkyDriver.holdSlow`). */
  holdDay(on: boolean) {
    this.skyDriver.holdSlow = on;
  }
  get passageSlow() {
    return this.skyDriver.passageSlow;
  }
  resumePassage(tod: TimeOfDay, age: number, slow = 1) {
    this.skyDriver.resumePassage(tod, age, slow);
  }
  /** `?estacao=`: ver `SkyDriver.seasonForce`. */
  get seasonForce() {
    return this.skyDriver.seasonForce;
  }
  set seasonForce(s: 0 | 1 | 2 | 3 | null) {
    this.skyDriver.seasonForce = s;
  }
  /** Estação e hora em fusão: ver `SkyDriver.fade`. */
  get fade() {
    return this.skyDriver.fade;
  }
  set fade(on: boolean) {
    this.skyDriver.fade = on;
  }
  /** Brisa (A12): ver `SkyDriver.brisa`. */
  get brisa() {
    return this.skyDriver.brisa;
  }
  set brisa(on: boolean) {
    this.skyDriver.brisa = on;
  }
  /** Gancho `__estacaoMeio`: ver `SkyDriver.seasonPin`. */
  get seasonPin() {
    return this.skyDriver.seasonPin;
  }
  set seasonPin(s: number | null) {
    this.skyDriver.seasonPin = s;
  }
  get passingWeather() {
    return this.skyDriver.passingWeather;
  }
  /** O clima que passa, ou o que ainda seca e derrete no chão, para a gravação o retomar no vídeo. */
  get weatherNow() {
    return this.skyDriver.weatherNow;
  }
  clearWeather() {
    this.skyDriver.clearWeather();
  }
  get weatherLevel() {
    return this.skyDriver.weatherLevel;
  }
  setWeather(kind: PassingWeather | null, age = 0) {
    this.skyDriver.setWeather(kind, age);
  }
  /** Preset de luz (`?luz=`): ver `SkyDriver.luzPreset`. */
  get luzPreset() {
    return this.skyDriver.luzPreset;
  }
  set luzPreset(p: Luz) {
    this.skyDriver.luzPreset = p;
  }
  /** Experimento de luz (gancho `__luz`): ver `SkyDriver.luz`. */
  get luz() {
    return this.skyDriver.luz;
  }
  set luz(v: SkyDriver['luz']) {
    this.skyDriver.luz = v;
  }
  setArte(on: Iterable<ArteOpt>) {
    this.skyDriver.setArte(on);
  }
  arteAjuste(o: Partial<ThemeArtResolved>) {
    return this.skyDriver.arteAjuste(o);
  }
  refreshSky() {
    this.skyDriver.refreshSky();
  }
  holdSky(tod: TimeOfDay | null, k: number) {
    this.skyDriver.holdSky(tod, k);
  }

  /**
   * Foco que acompanha a ilha (A5, decisão 2 do Roger: no Cinema e na Alta). `false` (`?foco=base`) volta ao de antes. Com a Maquete
   * de foco ligada quem manda é o foco macro dela, e nada aqui mexe.
   */
  isleFocus = true;
  /** Círculo da ilha (`islandCircle`), refeito quando a fronteira muda. */
  private isle: { x: number; z: number; r: number } | null = null;
  /** Centros das peças e das vagas: as nuvens não passam sobre eles na tela. */
  private boardCells: { x: number; z: number }[] = [];
  /** O quanto o foco da ilha vale agora (0 de perto, 1 do zoom médio em diante) e as meias faixas suavizadas da miniatura. */
  private isleBand = { top: TILT_HALF, foot: TILT_HALF, dof: 1, snap: true };

  /**
   * A5: alarga a faixa nítida até cobrir a ilha. Cinema: a largura da profundidade de campo (`P.focalLength`; o ponto de foco fica).
   * Alta e Ultra: a faixa da miniatura pela ilha na tela (`P.tiltTop`, `P.tiltFoot`). Pesa de 0 em `rig.dist` 8 a 1 em 12: de perto
   * fica como era. Suaviza pelo tempo real, como a câmera (invariante 13): a faixa não pula quando uma peça pousa e a ilha cresce.
   */
  private followIsle(eye: number, realDt: number) {
    const isle = this.isle;
    const on = this.isleFocus && !this.mini.foco && isle ? THREE.MathUtils.smoothstep(this.rig.dist, 8, 12) : 0;
    let top = TILT_HALF, foot = TILT_HALF, dof = 1;
    if (on > 0 && isle) {
      // Profundidade da ilha na direção do olhar (no chão), para o Cinema.
      tmpIsle.subVectors(this.rig.target, this.camera.position).setY(0);
      const len = tmpIsle.length() || 1;
      const along = ((isle.x - this.rig.target.x) * tmpIsle.x + (isle.z - this.rig.target.z) * tmpIsle.z) / len;
      dof = isleFocalLength(P.focalLength.value, eye, along, isle.r, Math.cos(this.rig.pitch())) / P.focalLength.value;
      // A ilha na tela: o círculo em 16 pontos, no chão, projetados.
      let y0 = Infinity, y1 = -Infinity;
      // A matriz da câmera do quadro: no salto (`rig.snap`, carga em lote) o `lookAt` acabou de mudar e a inversa ainda é a do anterior.
      this.camera.updateMatrixWorld();
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        tmpIsle.set(isle.x + Math.cos(a) * isle.r, 0, isle.z + Math.sin(a) * isle.r).project(this.camera);
        if (tmpIsle.z > 1) continue;
        const y = 0.5 - tmpIsle.y * 0.5;
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      if (y0 <= y1) ({ top, foot } = isleTiltBand(y0, y1));
      top = TILT_HALF + (top - TILT_HALF) * on;
      foot = TILT_HALF + (foot - TILT_HALF) * on;
      dof = 1 + (dof - 1) * on;
    }
    // Salta direto no mapa montado em lote (recarga, `?auto`, replay) e quando a câmera salta (com movimento reduzido ela sempre
    // salta, e a faixa junto); numa jogada, desliza.
    const b = this.isleBand, k = b.snap || this.rig.snap ? 1 : 1 - Math.exp(-realDt / 0.5);
    b.snap = false;
    b.top += (top - b.top) * k;
    b.foot += (foot - b.foot) * k;
    b.dof += (dof - b.dof) * k;
    P.tiltTop.value = b.top;
    P.tiltFoot.value = b.foot;
    P.focalLength.value *= b.dof;
  }

  /** Depuração (`__tempo`): adianta o mundo `s` segundos em passos de 0,1 s (relógio, direção e caminho do vento), sem desenhar. */
  skip(s: number) {
    for (let t = 0; t < s; t += 0.1) {
      this.time += 0.1;
      const wa = windAngle(this.time);
      U.windDrift.value.x += Math.cos(wa) * 0.1;
      U.windDrift.value.y += Math.sin(wa) * 0.1;
    }
    U.time.value = this.time;
    return { time: this.time, drift: U.windDrift.value.toArray() };
  }

  setQuality(q: Quality) {
    const detailChanged = DETAIL[q] !== DETAIL[this.quality];
    const postChanged = q !== this.quality || !this.post;
    this.quality = q;
    // O reforço da luz rebatida do Ultra vale já; no construtor o céu ainda não existe.
    if (this.sky) this.skyDriver.applySky();
    // A cordilheira troca o molde cheio pelo leve na Baixa e na Média.
    if (this.theme) this.setRange();
    const shadows = q !== 'low' && !MAGRA.noShadow;
    if (this.renderer.shadowMap.enabled !== shadows) {
      this.renderer.shadowMap.enabled = shadows;
      // Materiais precisam recompilar quando sombras ligam/desligam.
      this.recompile();
      // O sol continua com `castShadow` ligado na Baixa: desligá-lo faz o three descartar o nó de sombra, e na volta à Média os
      // materiais reaproveitam o programa antigo, que ainda aponta para o nó sem mapa (o desenho quebra). Só a memória sai.
      if (!shadows) this.sun.shadow.map?.dispose();
    }
    const map = SHADOW_MAP[q];
    if (this.sun.shadow.mapSize.x !== map) {
      this.sun.shadow.mapSize.set(map, map);
      this.sun.shadow.map?.dispose();
    }
    this.setCascades(CASCADES[q]);
    this.weather.setDetail(WEATHER[q]);
    this.skyDriver.precipDetail(q);
    if (postChanged) {
      this.post?.dispose();
      // Raios de luz só no Cinema (o Ultra os trocou por barateza); `?fx=` decide quando presente.
      const rays = CASCADES[q].length > 0 && (this.fx ? this.fx.includes('rays') : q === 'cinema');
      this.setRayLight(rays);
      this.post = q === 'low' ? null : buildPost(this.renderer, this.scene, this.camera, q, this.fx, rays ? this.rayLight : undefined, this.cloudScene);
      CL.temporal.value = this.post?.temporal ? 1 : 0;
      // O vazio quase todo emissivo clarearia a luz indireta: ele não entra como cor difusa,
      // e o alfa 1 mantém a oclusão inteira nele, como nos materiais sem luz indireta separada.
      // Só vale com a saída `diffuse` na cena (sem ela, o mrtNode viraria a única saída).
      const voidMrt = this.post?.gi ? mrt({ diffuse: vec4(0, 0, 0, 1) }) : null;
      if (this.voidMat.mrtNode !== voidMrt) {
        this.voidMat.mrtNode = voidMrt;
        this.voidMat.needsUpdate = true;
      }
      // O passe da cena é outro (MSAA, saídas): os programas do que só aparece de perto compilam já, não no primeiro zoom.
      this.warmNear();
    }
    if (detailChanged && this.board && this.theme) {
      this.dropGhost();
      this.rebuild(this.board);
    }
    // Cascatas redesenham sozinhas; a sombra única espera o próximo quadro pedir.
    this.sun.shadow.autoUpdate = !!this.csm;
    this.shadowClock = 0.25;
    this.resize();
  }

  /** Liga, troca ou desliga as cascatas; os materiais recompilam para trocar o nó de sombra. */
  private cascadeSplits: number[] = [];
  private setCascades(splits: number[]) {
    if (splits.join() === this.cascadeSplits.join()) return;
    this.cascadeSplits = splits;
    // O nó de luz do sol guarda a primeira sombra que montou e não vê a troca: sem este aviso o Ultra ficava com a sombra única
    // e a volta à Alta ficava com as cascatas já descartadas.
    this.sun.dispatchEvent({ type: 'dispose' });
    if (this.csm) {
      (this.sun.shadow as THREE.LightShadow & { shadowNode?: unknown }).shadowNode = undefined;
      for (const l of this.csm.lights) l.shadow!.map?.dispose();
      this.csm.dispose();
      this.csm = null;
    }
    this.csmGated = false;
    if (splits.length) {
      // A cascata nasce como cópia da sombra do sol (filtro, viés), então vem depois do mapSize.
      this.sun.shadow.camera.near = 1;
      this.sun.shadow.camera.far = 200;
      // A câmera orbita olhando para baixo: perto dela só há ar. As divisões se concentram
      // em volta do alvo (frações de maxFar, que world.tick mantém em ~4,7× a distância).
      this.csm = new StableCSMShadowNode(this.sun, {
        cascades: splits.length,
        maxFar: 60,
        mode: 'custom',
        lightMargin: 40,
        customSplitsCallback: (_n: number, _near: number, _far: number, out: number[]) => out.push(...splits),
      });
      this.csm.fade = true;
      (this.sun.shadow as THREE.LightShadow & { shadowNode?: unknown }).shadowNode = this.csm;
    } else {
      this.sun.shadow.camera.far = 60;
    }
    // `needsUpdate` não basta: com a mesma chave o three volta ao programa antigo, preso ao nó de sombra que acabou de sair.
    this.recompile(true);
  }

  /** Depuração (`__sombra`): quantas cascatas o nível pede e quantas o three montou, o lado do mapa único e se ele se redesenha sozinho. */
  shadowInfo() {
    const { map, autoUpdate } = this.sun.shadow;
    return { cascades: this.cascadeSplits.length, built: this.csm?.lights.length ?? 0, map: map?.width ?? 0, auto: autoUpdate };
  }

  private setRayLight(on: boolean) {
    if (on === !!this.rayLight.parent) return;
    this.rayLight.castShadow = on;
    if (on) this.scene.add(this.rayLight, this.rayLight.target);
    else this.scene.remove(this.rayLight, this.rayLight.target);
    this.recompile();
  }

  /** Refaz os materiais da cena; `drop` joga fora também os programas prontos (troca do nó de sombra). */
  private recompile(drop = false) {
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (!m) return;
      if (drop) m.dispose();
      m.needsUpdate = true;
    });
  }

  /** Resolução dinâmica: escala do lado da imagem (1 = a do nível). */
  setResolutionScale(s: number) {
    if (s === this.resScale) return;
    this.resScale = s;
    this.resize();
  }

  /** A Alta desenha os pixels da tela (até 4K) em vez de parar em 1440p: o Auto liga numa placa que aguenta o Ultra (main.ts). */
  setNativeRes(on: boolean) {
    if (on === this.nativeRes) return;
    this.nativeRes = on;
    // O TAAU entra na montagem do pós: com a Alta já na tela, ele é refeito.
    postOptions.taau = on && this.taauOn;
    if (this.post && this.quality === 'high') {
      this.post.dispose();
      this.post = null;
      this.setQuality('high');
    } else this.resize();
  }

  /**
   * Desenha num tamanho fixo, sem olhar a janela (foto e vídeo): `w`×`h` lógicos com `ratio`
   * pixels por unidade, que é a supersamplagem. `null` volta ao tamanho da tela.
   */
  setFixedSize(size: { w: number; h: number; ratio: number } | null) {
    this.fixed = size;
    this.resize();
  }

  /**
   * Placa forte (a mesma condição de `setNativeRes`): árvores, enfeites, flores e gente ficam na forma cheia até 1,6× mais longe, o
   * bastante para a vista em que se joga. Os limites de 1× foram medidos em 1080p; em 4K a copa que ali tinha 10 pixels tem 20, e a
   * forma de longe aparecia como um guarda-chuva de oito faces. `?longe=base` volta.
   */
  farDetail = true;

  /** Perfil de celular (`phone.ts`): os tetos de densidade e o orçamento da cena são os dele. Posto antes de `setNativeRes`. */
  phone = false;

  /** `?taau=0`: a Alta na resolução da tela desenha a cena inteira em cada quadro, como antes da reconstrução temporal. */
  taauOn = true;

  /** Fração do lado em que a cena é desenhada sob a ampliação nítida ou o TAAU (1 = sem ampliar). */
  upscale = 1;

  resize() {
    let w: number, h: number, dpr: number, cell: number;
    let scale = 1;
    if (this.fixed) {
      ({ w, h } = this.fixed);
      dpr = Math.min(this.fixed.ratio, MAX_SIDE / Math.max(w, h));
      cell = dpr;
    } else {
      w = this.canvas.clientWidth || window.innerWidth;
      h = this.canvas.clientHeight || window.innerHeight;
      const q = this.quality;
      const native = this.nativeRes && q === 'high';
      const dprMax = native ? (this.phone ? PHONE.dpr : NATIVE_DPR) : this.phone && q === 'medium' ? PHONE.mediumDpr : this.resBase && q === 'high' ? DPR_BASE_HIGH : DPR_MAX[q];
      dpr = Math.min((window.devicePixelRatio || 1) * SUPERSAMPLE[q], dprMax, Math.sqrt((native ? NATIVE_PIXELS : this.phone && q === 'medium' ? PHONE.mediumPixels : PIXELS[q]) / (w * h)), MAX_SIDE / Math.max(w, h));
      if (native && postOptions.taau && (!this.fx || this.fx.includes('traa'))) {
        // A cena no orçamento de sempre da Alta (1440p; no celular, o dele) e o quadro nos pixels da tela; a resolução dinâmica tira da cena primeiro.
        const split = taauSplit(w * h * dpr * dpr, this.phone ? PHONE.scene : PIXELS.high, this.resScale);
        scale = split.scale;
        dpr *= split.frame;
      } else dpr *= this.resScale;
      cell = dpr / (window.devicePixelRatio || 1);
      // Ampliação nítida (A9): o quadro na densidade da tela e a cena na do nível; foto e vídeo (tamanho fixo) desenham cheio.
      if (postOptions.upscale && q === 'medium') {
        const split = upscaleSplit(Math.max(0.5, dpr), Math.min(window.devicePixelRatio || 1, MAX_SIDE / Math.max(w, h)));
        dpr = split.ratio;
        scale = split.scale;
      }
    }
    this.upscale = scale;
    this.post?.setScale(scale);
    this.size.set(w, h);
    this.renderer.setPixelRatio(Math.max(0.5, dpr));
    // O grão (Ultra, Alta e Cinema) tem o tamanho de um pixel da tela ou do vídeo (post.ts).
    P.grainCell.value = Math.max(1, cell);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- mapa

  // ---------------------------------------------------------------- relevo (R2)

  /** Semente da partida (o jogo a põe antes do `setTheme`): os níveis das casas saem só dela e do tema. */
  reliefSeed = 0;
  /** `?levels=0` desliga o relevo (comparar com a versão plana). */
  levelsEnabled = true;
  /** Nível máximo do tema atual (0 = tabuleiro plano). */
  private reliefMax = 0;
  /** Modo Relevo: a altura é da peça (`Placed.heights`), não da casa; os platôs da semente ficam desligados. */
  pieceRelief = false;
  /** Relevo por peça: nível-base da peça da vez (a casa vazia sob o ponteiro é aceita nesse plano). */
  private handLevel = 0;

  /** Quando o encaixe fluido liga: `auto` = só no modo Relevo (`?fluido=0` e `?fluido` forçam). */
  fluidPref: 'auto' | 'on' | 'off' = 'auto';
  /**
   * Fidelidade do fantasma e da queda no encaixe fluido (`?fantasma=0` desliga, para comparar antes e depois): as peças vivas entram no mapa do
   * chão como se já tivessem assentado (`restamp`) e os barcos e trens andam pela água e pelo trilho deslocados (`Life.warp`).
   */
  ghostTrue = true;

  setPieceRelief(on: boolean) {
    this.pieceRelief = on;
    // Relevo e Terra contínua usam o perfil escolhido. Restaure o perfil clássico antes de montar os outros modos.
    setMagra(on);
    this.voidMesh.position.y = -TILE_T - 0.1;
    this.slots.position.y = this.voidMesh.position.y + SLOT_LIFT;
    this.stamps.position.y = this.voidMesh.position.y + STAMP_LIFT;
    this.infl.position.y = this.voidMesh.position.y + INFL_LIFT;
    this.voidU.sandK.value = MAGRA.sand;
    this.setFluid(this.fluidPref === 'on' || (this.fluidPref === 'auto' && on));
    U.rock.value = on ? 1 : 0;
    this.context.seams.clear();
    this.reliefMax = this.levelsEnabled ? (on ? 2 : this.theme?.relief?.levels ?? 0) : 0;
    this.context.levelCache.clear();
  }

  /** As consultas de como montar uma peça naquele lugar (`tileContext.ts`), com as memórias delas; o que leem daqui chega pelo host. */
  private readonly context: TileContext = new TileContext(this.tileContextHost());
  private tileContextHost(): TileContextHost {
    const w = this;
    return {
      get theme() { return w.theme; },
      get board() { return w.board; },
      get quality() { return w.quality; },
      get lib() { return w.lib; },
      get unwarp() { return w.unwarp; },
      get reliefSeed() { return w.reliefSeed; },
      get levelsEnabled() { return w.levelsEnabled; },
      get reliefMax() { return w.reliefMax; },
      get pieceRelief() { return w.pieceRelief; },
      get hillsOn() { return w.hillsOn; },
      get shoreBanks() { return w.shoreBanks; },
      get reliefSoft() { return w.reliefSoft; },
      get vivaOn() { return w.vivaOn; },
      get tierForce() { return w.tierForce; },
      get bays() { return w.bays; },
      get baked() { return w.baked; },
      get surfaces() { return w.surfaces; },
      get flows() { return w.flows; },
      get widths() { return w.widths; },
      get nbWant() { return w.ghostLayer.nbWant; },
      get shownLevel() { return w.shownLevel; },
      get shownStage() { return w.lib.era; },
      spanSig: (at) => w.wonderLayer.spanSig(at),
    };
  }

  /** A cultura que a peça planta nesta casa: a do campo a que se une, ou a que ela sorteou. */
  cropAt(def: TileDef, at: { q: number; r: number; rot: number }) {
    return tileCrop(this.theme, this.context.cropSeedAt(def, at));
  }

  /** Peça de arroz: para onde a encosta desce (x, z) e quanto cai de um lado ao outro. Só para as capturas. */
  stepsAt(p: Placed) {
    const surface = this.surfaces.get(p.key);
    if (!surface || !riceField(this.theme, { edges: p.def.edges, seed: this.context.cropSeedAt(p.def, p) }) || !surface.stepped) return null;
    let x = 0, z = 0, high = -Infinity, low = Infinity;
    for (let i = 0; i < 6; i++) {
      const [ex, ez] = edgeMid(i), [wx, wz] = edgeMid((i + p.rot) % 6), y = surface.at(ex * 0.9, ez * 0.9, true);
      x -= wx * y;
      z -= wz * y;
      high = Math.max(high, y);
      low = Math.min(low, y);
    }
    return { x, z, fall: high - low };
  }

  /** Nível (0 a 2) da casa (q, r): ver `TileContext.levelOf`. */
  levelOf(q: number, r: number, board: Board | null = this.board): number {
    return this.context.levelOf(q, r, board);
  }

  /** Altura do chão da casa (q, r) no mundo. */
  heightOf(q: number, r: number): number {
    return this.context.heightOf(q, r);
  }

  /** Altura do chão sob o ponto (x, z) do mundo (a da casa que o cobre). */
  heightAt(x: number, z: number): number {
    return this.context.heightAt(x, z);
  }

  /** Quanto o chão sobe nesse ponto do mundo (já deslocado pelo fluido): a soma da encosta da peça que o cobre. */
  riseAt(x: number, z: number): number {
    return this.context.riseAt(x, z);
  }

  /**
   * Encostas (`core/hills.ts`): o relevo de toda peça, em todos os modos. Ligado por padrão; `?encostas=0` volta ao desenho de antes
   * (platôs da semente e, no Relevo, o campo de altura por peça), para comparar capturas.
   */
  hillsOn = true;
  shoreBanks = true;

  /**
   * Relevo suave (D59, `softHill`): o chão é um campo só por cima do tabuleiro, com planícies e transições pela média das vizinhas.
   * Ligado por padrão; `?relevo=base` volta às Encostas de antes (almofada por peça e platôs com paredão), para comparar capturas.
   */
  reliefSoft = true;

  /** Cordadas (`ascentLayer.ts`): trilhas das peças assentadas e a subida ao vivo; o que elas leem do mundo chega pelo `AscentHost`. */
  private readonly ascents = new AscentLayer(this.ascentHost());
  private ascentHost(): AscentHost {
    const w = this;
    return {
      get theme() { return w.theme; },
      get board() { return w.board; },
      get life() { return w.life; },
      get warp() { return w.warp; },
      get reducedMotion() { return w.reducedMotion; },
      get baked() { return w.baked; },
      heightOf: (q, r) => w.heightOf(q, r),
      riseAt: (x, z) => w.riseAt(x, z),
      playEgg: (egg, x, z, announce) => w.playEgg(egg, x, z, announce),
    };
  }
  /** Conferência das cordadas: ver `AscentLayer.ascentStats`. */
  ascentStats() {
    return this.ascents.ascentStats();
  }
  /** Capturas das cordadas: ver `AscentLayer.ascentAt`. */
  ascentAt(i = 0, age = 0): { q: number; r: number; edge: number; x: number; y: number; z: number } | null {
    return this.ascents.ascentAt(i, age);
  }

  /** Contorno das casas cercadas ou com uma única boca. Só o desenho consulta estas chaves. */
  private readonly bays = new Map<number, number>();

  private updateBays(cells: Iterable<number>, occupied: (q: number, r: number) => boolean, rebake?: Set<Placed>) {
    if (!this.context.flatDraw || !this.unwarp || !this.board) return;
    let changed = false;
    for (const key of cells) {
      const [q, r] = unkey(key);
      const mouth = bayMouth(q, r, occupied);
      if (mouth === this.bays.get(key)) continue;
      if (mouth === undefined) this.bays.delete(key);
      else this.bays.set(key, mouth);
      changed = true;
      if (rebake) {
        if (this.paintSig !== '') {
          groundMap.unpreview();
          seaMap.unpreview();
          this.paintSig = '';
        }
        if (!this.board.get(q, r)) groundMap.clearEmptyCell(q, r, this.unwarp);
        for (const [dq, dr] of DIRS) {
          const p = this.board.get(q + dq, r + dr);
          if (p) rebake.add(p);
        }
      }
    }
    if (changed) seaMap.setBays(this.bays, this.unwarp);
  }

  /**
   * Paisagem viva (`core/living.ts`): o estágio de cada terreno das peças (casas sobem, mata adensa, cultivo ganha celeiro). Só aparência.
   * Desligada por padrão no World; o jogo a liga (Zen e Terra por padrão, ou a opção em Aa, `?viva=`/`#viva=`).
   */
  vivaOn = false;
  /** Quantas peças têm cada estágio máximo (0 a 3), para depuração e testes. */
  livingHistogram(): number[] {
    return this.context.livingHistogram();
  }
  /** Liga ou desliga a paisagem viva; com a partida aberta, refaz o mapa no estado novo. */
  setViva(on: boolean, board?: Board) {
    if (on === this.vivaOn) return;
    this.vivaOn = on;
    this.context.stageCache = this.context.coreCache = null;
    if (board ?? this.board) this.rebuild((board ?? this.board)!);
  }
  /** As peças com marco do miolo agora, [q, r, tamanho da vila], para os ganchos (`__miolo`). */
  coreCells(): [number, number, number][] {
    return this.context.coreCells();
  }
  /** `?camadas=N`: todas as peças na camada N (capturas da mesma ilha em cada camada). Posto antes da partida. */
  tierForce: number | null = null;
  /** Quantas peças assentadas há em cada camada (0 a 3), para depuração e testes (`window.__tiers`). */
  tierHistogram(): number[] {
    return this.context.tierHistogram();
  }

  private build(def: TileDef, synergies: { sector: number; kind: SynKind }[], flow?: number[], extra?: { center?: boolean; eraMark?: number; site?: SiteKind; wonder?: boolean; widths?: number[]; spring?: boolean; eggs?: BuildOpts['eggs']; levels?: BuildOpts['levels']; fieldPose?: BuildOpts['fieldPose']; at?: { q: number; r: number; rot: number } }) {
    const { at, fieldPose: previewPose, ...rest } = extra ?? {};
    const stages = this.vivaOn ? this.context.stagesAt(def, at) : undefined;
    let fieldPose = previewPose;
    if (this.theme.tulipFields && def.edges.includes(T.Field) && stages && !fieldPose) {
      fieldPose = { x: 0, z: 0, turn: 0, stage: stages[T.Field] };
    }
    if (this.theme.tulipFields && at && def.edges.includes(T.Field)) {
      const warp = this.warp;
      // A precisão maior mantém as flores dentro das fileiras estreitas após o deslocamento.
      const inverse = warp ? (x: number, z: number) => warp.inverse(x, z, 8) : undefined;
      fieldPose = { ...hexToWorld(at.q, at.r), turn: at.rot, inverse, stage: stages?.[T.Field] };
    }
    const villageCore = this.context.coreAt(def, at && { ...at, eraMark: rest.eraMark, site: rest.site, wonder: rest.wonder });
    const margins = at ? bandMargins(this.theme, def, at, this.board, (p) => this.context.cropSeedAt(p.def, p)) : 0;
    const tb = buildTile(def.edges, def.seed, this.theme, { detail: DETAIL[this.quality], tier: at ? this.context.tierOf(at.q, at.r) : 0, synergies, houses: this.lib.houseMeta, villageCore, churchAt: at && this.context.churchAt(def, at, villageCore), plaza: rest.center ? this.context.plazaSpec() : undefined, coreMark: this.lib.coreMark, kitBox: this.lib.kitBox, flow, special: def.special, continuous: !!this.warp, fieldPose, bandMargins: margins, cropSeed: at && this.context.cropSeedAt(def, at), ...this.context.hillFor(def, at), ...rest, spanned: !!at && !!this.theme.wonder?.span && this.wonderLayer.spanSig(at) !== '' });
    if (stages) developBuild(tb, def.edges, stages, this.theme.barn.style);
    if (at && this.theme.wonder?.span) this.wonderLayer.clearSpan(tb, at);
    return tb;
  }

  /** Superfície (Encostas) de cada peça assentada: a `Life` lê daqui a altura do chão sob o que se move. */
  private surfaces = new Surfaces(() => this.life.invalidateGround());
  private harbors: HarborLayer | null = null;

  private syncHarbors(board: Board) {
    if (!board.ports.length) return;
    this.harbors ??= new HarborLayer(this.staticRoot);
    this.harbors.sync(board, (q, r) => this.baked.has(hkey(q, r)), (q, r) => this.flq(q, r), (x, z) => this.heightAt(x, z) + this.riseAt(x, z), this.voidMesh.position.y);
  }

  /** Peça do mapa já colocada: a inicial reserva o Centro, e a do marco o ergue. */
  private buildPlaced(p: Placed, flow = this.settleFlow(p), widths = this.settleWidths(p)) {
    return this.build(p.def, synBase(p.synergies, p.rot), flow, { center: p.index === 0, eraMark: p.eraMark, site: p.site, wonder: p.wonder, widths, eggs: this.eggKits.get(p.key), spring: p.spring, levels: this.context.levelsFor(p.q, p.r, p.rot, p.def), at: p });
  }

  /** Correnteza (por borda, no mundo) de cada peça assentada: é o registro que `flowAt` herda. */
  private flows = new Map<number, number[]>();
  /** Onde a água de cada peça assentada está no buffer do bloco (para trocar a correnteza sem refazer o mapa). */
  private waterSlots = new Map<number, WaterRange & { chunk: Chunk }>();

  /**
   * O que cada peça assentada ocupa nos blocos (Encostas): o trecho do chão, a instância de cada decoração estática e as chaminés.
   * É o que permite refazer a peça quando uma vizinha muda a encosta dela (`rebakeHill`): os blocos continuam só crescendo
   * (invariante 10), mas o trecho antigo é reescrito no lugar ou esvaziado, e as instâncias soltas voltam ao lote.
   */
  private baked = new Map<number, BakedRec>();
  /** Quantas peças foram refeitas por causa de uma vizinha e o último custo (ms): para as medidas (`window.__hills`). */
  hillRebakes = 0;
  hillMs = 0;

  /**
   * Águas que descem: uma peça nova pode fazer correr a água de peças que já estavam assentadas (a nascente ou o mar
   * chegou). Refaz só a correnteza delas, no buffer, e dispara a festa quando o curso chega ao mar.
   */
  private syncWater() {
    const b = this.board;
    if (!b || !this.pieceRelief || !b.rules.springs) return;
    const st = this.context.waterOf();
    for (const p of b.list) {
      if (!p.edges.includes(T.Water)) continue;
      const slot = this.waterSlots.get(p.key);
      const old = this.flows.get(p.key);
      const now = st.flow.get(p.key) ?? [0, 0, 0, 0, 0, 0];
      if (!slot || !old || old.every((v, i) => v === now[i])) continue;
      // A fila escreve a lâmina e a correnteza em uma só operação quando a largura muda.
      if (this.context.channelChanged(p, this.context.widthsNow(p))) continue;
      const m = tileMatrix(p.q, p.r, p.rot, this.heightOf(p.q, p.r));
      const widths = flowBase(this.widths.get(p.key) ?? [0, 0, 0, 0, 0, 0], p.rot);
      const b0 = this.build(p.def, synBase(p.synergies, p.rot), flowBase(now, p.rot), { center: p.index === 0, widths, levels: this.context.levelsFor(p.q, p.r, p.rot, p.def), at: p });
      this.works.sites.get(p.key)?.lay?.finishWater();
      if (slot.chunk.setFlow(slot, b0, m)) this.flows.set(p.key, now.slice());
    }
  }

  /** Registra a correnteza de uma peça colocada e devolve a versão na orientação de origem. */
  private settleFlow(p: Placed) {
    const wf = this.context.flowAt(p.q, p.r, p.edges, undefined, p.index, !!p.spring);
    this.flows.set(p.key, wf);
    return flowBase(wf, p.rot);
  }

  /** Meia-largura da água (por borda, no mundo) de cada peça assentada, como `settleWidths` a registrou. */
  private widths = new Map<number, number[]>();

  /** Registra a largura da água de uma peça colocada e devolve a versão na orientação de origem. */
  private settleWidths(p: Placed) {
    const w = this.context.widthsAt(p.q, p.r, p.def, p.rot);
    this.widths.set(p.key, w);
    return flowBase(w, p.rot);
  }

  private get retainsGround() {
    // A várzea e as saias fluidas têm contribuições que se espalham pelas vizinhas. O viaduto pode ocultar decorações distantes.
    return !this.pieceRelief && !this.warp && !this.theme.floodplain && !this.theme.wonder?.span;
  }

  /** Depuração: quantas vezes a cena reaproveitou os blocos ao desfazer. */
  incrementalUndos = 0;

  /** O tabuleiro lógico já foi validado pelo replay. Só a cena que descrevia a última jogada precisa voltar. */
  undoTo(board: Board) {
    // Desfazer não anima: a onda que corria chega ao fim agora (a peça desfeita pode ser dona de instâncias dela).
    this.growth.finishGrow();
    this.works.finish();
    this.upkeep.finish();
    this.eggClear();
    this.clearGhost();
    this.growFxUntil = -1;
    U.eraWave.value.w = U.ripple.value.w = 0;
    this.effects.hide();
    const old = this.board;
    if (!this.retainsGround || !old || old.seed !== board.seed || old.list.length !== board.list.length + 1 ||
      board.list.some((p, i) => p.key !== old.list[i].key || p.rot !== old.list[i].rot || p.def.seed !== old.list[i].def.seed || (this.baked.has(p.key) && !this.baked.get(p.key)?.paint))) {
      // Com o mesmo tema não é preciso montar novamente o catálogo de kits, o céu nem a prévia.
      this.rebuild(board);
      return;
    }
    const removed = old.list[old.list.length - 1];
    const pending = this.takePending(board);
    this.board = board;
    this.harbors?.reset();
    this.life.resetRoutes();
    this.sprites.clear();
    this.tracks?.clear();
    this.ascents.clearWait();
    this.hillQueue = [];
    this.livingQueue = [];
    this.trackQueue = [];
    this.context.stageCache = this.context.coreCache = this.context.waterMemo = null;
    this.context.cropCache = new WeakMap();
    for (const d of this.drops) d.live.dispose();
    this.drops = [];
    this.paintSig = '';
    this.removeBaked(removed);
    this.eggLayer.reset();
    this.eggLayer.feed(board.list);

    // As larguras e o sentido da água são herdados na ordem das jogadas, como na montagem integral.
    const oldFlows = this.flows, oldWidths = this.widths;
    this.flows = new Map();
    this.widths = new Map();
    for (const p of board.list) {
      this.settleFlow(p);
      this.settleWidths(p);
    }
    this.shownLevel = this.nextLevel = board.level;
    this.setHouseEra(this.stageOf(board.level), false);
    for (const p of board.list) {
      const rec = this.baked.get(p.key);
      const flow = this.flows.get(p.key)!, widths = this.widths.get(p.key)!;
      if (!rec) {
        this.bake(p, this.buildPlaced(p, flowBase(flow, p.rot), flowBase(widths, p.rot)), false);
        continue;
      }
      const sig = this.context.hillSig(p.def, p), vsig = this.context.vivaSig(p.def, p);
      const changedWater = flow.some((v, i) => v !== oldFlows.get(p.key)?.[i]) || widths.some((v, i) => v !== oldWidths.get(p.key)?.[i]);
      this.rebakeHill(p, { sig, vsig, changedWater, flow, widths });
    }
    // Reaplica carimbos do chão e fontes de luz na ordem das peças, sem deixar texels da jogada desfeita.
    groundMap.clear();
    seaMap.clear();
    for (const p of board.list) {
      const rec = this.baked.get(p.key)!;
      groundMap.stamp(rec.paint!);
      seaMap.add(p.q, p.r, this.skirtOf(p.heights), this.unwarp);
      for (const lamp of rec.lamps?.values() ?? []) groundMap.lantern(...lamp);
      for (const { lamp, shade } of rec.houseLights ?? []) {
        groundMap.lantern(...lamp);
        groundMap.contact(...shade);
      }
    }
    // Sem pôr no lugar: uma peça a menos volta a estação aos poucos, como a jogada a levou.
    this.skyDriver.applySeason();
    // Antes da troca de era a matriz já pode estar encolhida, mesmo na cota original.
    const interrupted = this.centerAnim >= 0;
    this.centerAnim = -1;
    if (interrupted || this.centerEra !== board.era || !this.center) this.setCenter(board.era);
    else this.syncCenterLift();
    this.syncHarbors(board);
    this.updateFrontier(board, true);
    this.life.phase = phaseOfTod(this.hour);
    this.life.sync(board);
    this.fireflies.sync(board);
    this.syncWonder(board, false);
    this.flushPools();
    this.trees.flushClose();
    this.shadowClock = 0.25;
    this.incrementalUndos++;
    for (const res of pending) this.contact(res, -1);
  }

  /** Por onde se anda nesta peça (`walkGrid.ts`): guarda o que ela tem de casas, troncos, cercas, água e ruas; a grade é montada quando alguém passa. */
  private walkGround(p: Placed, b: TileBuild) {
    if (!this.life.town) return;
    const { warp } = this, o = hexToWorld(p.q, p.r), a = (p.rot * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a);
    const undo = warp && isWarped(b) ? (x: number, z: number): [number, number] => {
      const [wx, wz] = warp.inverse(o.x + x * c - z * s, o.z + x * s + z * c), dx = wx - o.x, dz = wz - o.z;
      return [dx * c + dz * s, dz * c - dx * s];
    } : undefined;
    const widths = this.widths.get(p.key), rails = b.railway || this.theme.vehicle === 'steam';
    const ground = groundOf(b, p.def, p.rot, (key, side, sy) => this.lib.foot(key, side, sy), rails, () => waterReach(p.def.edges, p.def.seed, widths && flowBase(widths, p.rot), p.def.special), undo);
    // O Centro, os monumentos e o pódio da maravilha são malhas avulsas, na orientação do mundo: a grade os lê de onde estão.
    ground.extra = () => this.landmarks(p.key).map(({ x, z, ry, ...rest }) => {
      const [wx, wz] = warp ? warp.inverse(x, z) : [x, z], dx = wx - o.x, dz = wz - o.z;
      return { ...rest, x: dx * c + dz * s, z: dz * c - dx * s, ry: ry + a, drawn: [(x - o.x) * c + (z - o.z) * s, (z - o.z) * c - (x - o.x) * s] };
    });
    this.life.setGround(p.key, ground);
  }

  /** As malhas avulsas que barram o caminho numa peça, no mundo: o Centro e os monumentos na inicial, o pódio na da maravilha. */
  private landmarks(key: number): { key: string; x: number; z: number; ry: number; sx: number; sz: number }[] {
    const out = [], site = this.wonderLayer.podium;
    if (site?.key === key) out.push({ key: 'wonder:base', x: site.x, z: site.z, ry: 0, sx: 1, sz: 1 });
    if (key === hkey(0, 0)) {
      const k = this.theme.centerScale ?? 1;
      if (this.center) out.push({ key: `center:${this.centerEra}`, x: 0, z: 0, ry: 0, sx: k, sz: k });
      for (const { kind, x, z } of this.monumentSpots()) out.push({ key: `monument:${kind}`, x, z, ry: Math.atan2(x, z), sx: 1, sz: 1 });
    }
    return out;
  }

  private removeBaked(p: Placed) {
    const rec = this.baked.get(p.key);
    if (!rec) return;
    this.works.drop(p.key);
    this.upkeep.drop(p.key);
    this.reaped.delete(p.key);
    const { x, z } = hexToWorld(p.q, p.r);
    if (!rec.chunk.remove(rec, this.waterSlots.get(p.key), x, z)) {
      rec.chunk.dispose(this.staticRoot);
      this.chunks.delete(this.chunkKey(p.q, p.r));
    }
    for (const slot of rec.decos) if (slot) slot.pool.remove(slot.i);
    this.propLayers.get(propRegion(p.q, p.r))?.set(p.key, []);
    this.baked.delete(p.key);
    this.waterSlots.delete(p.key);
    this.surfaces.delete(p.key);
    this.falls.remove(p.key);
    this.life.dropOwner(p.key);
    this.life.setGround(p.key, null);
    this.chimDirty = this.chimMap.delete(p.key) || this.chimDirty;
    const beam = this.beams.get(p.key);
    if (beam) {
      this.cloudScene.remove(beam);
      beam.dispose();
      this.beams.delete(p.key);
    }
    this.ascents.remove(p.key);
  }

  rebuild(board: Board) {
    const pending = this.takePending(board);
    this.board = board;
    this.ghostLayer.cancelNeighbors();
    this.harbors?.reset();
    U.hillN.value = this.hillsOn && !this.warp ? 1 : 0;
    this.skyDriver.applySeason(true);
    for (const c of this.chunks.values()) c.dispose(this.staticRoot);
    this.chunks.clear();
    this.baked.clear();
    this.ascents.clear();
    this.livingQueue = [];
    this.hillQueue = [];
    this.trackQueue = [];
    // Carregar, recomeçar e trocar de tema não animam: os lotes são refeitos já na forma final.
    this.growth.clear();
    this.works.clear();
    this.upkeep.clear();
    this.reaped.clear();
    this.context.stageCache = this.context.coreCache = null;
    this.context.cropCache = new WeakMap();
    this.surfaces.clear();
    this.falls.clear();
    for (const p of this.pools.values()) p.dispose();
    this.pools.clear();
    this.streetHouses.reset(true);
    this.streetThings.reset(true);
    this.streetFigures.reset();
    this.plantLots.clear();
    this.warmFine.clear();
    this.zoomQueue = null;
    this.zoomShadows.length = 0;
    this.trees.clear();
    this.viewLots.clear();
    for (const layer of this.propLayers.values()) layer.dispose();
    this.propLayers.clear();
    for (const d of this.drops) d.live.dispose();
    this.drops = [];
    this.chimMap.clear();
    for (const beam of this.beams.values()) {
      this.cloudScene.remove(beam);
      beam.dispose();
    }
    this.beams.clear();
    this.chimDirty = true;
    this.sprites.clear();
    this.tracks?.clear();
    this.life.reset(this.theme);
    this.life.phase = phaseOfTod(this.hour);
    this.flows.clear();
    this.waterSlots.clear();
    this.context.waterMemo = null;
    this.widths.clear();
    groundMap.clear();
    seaMap.clear();
    this.bays.clear();
    this.updateBays(board.frontier, (q, r) => board.tiles.has(hkey(q, r)));
    riverMap.clear();
    this.paintSig = null;
    this.shownLevel = this.nextLevel = board.level;
    this.lib.setEra(this.stageOf(board.level));
    // Easter eggs de peça: reavaliados na ordem das peças (em silêncio), então o replay mostra os mesmos kits.
    this.eggLayer.reset();
    this.eggLayer.feed(board.list);
    for (const p of board.list) this.bake(p, this.buildPlaced(p), false);
    this.syncHarbors(board);
    this.flushPools();
    this.updateFrontier(board, true);
    this.life.sync(board);
    this.fireflies.sync(board);
    this.centerAnim = -1;
    this.setCenter(board.era);
    this.placeMonuments();
    this.wonderLayer.disposeWonder();
    this.syncWonder(board, false);
    this.warmNear();
    for (const res of pending) this.contact(res, -1);
  }

  // ---------------------------------------------------------------- Centro da vila

  private center: THREE.InstancedMesh | null = null;
  private centerEra = -1;
  /** Monumentos já conquistados, na praça do Centro (fora dos pools, como o próprio Centro). */
  private monumentKinds: string[] = [];
  private monumentMeshes: THREE.InstancedMesh[] = [];
  /** Tempo desde o avanço de era (-1 = parado; -2 = à espera de `releaseEra`). */
  private centerAnim = -1;
  /** O nível da vila que o mundo mostra (`core/levels.ts`): na virada de era, só troca quando o Centro velho some. */
  private shownLevel = 0;
  /** O nível para onde o mundo vai: o do tabuleiro, depois de `levelUp`, da reconstrução ou do lote instantâneo. */
  private nextLevel = 0;
  /** A era das casas e do Centro num nível, com meio passo (`houseStage`). O modo sem níveis conta pelas regras comuns (só a depuração pede). */
  private stageOf(level: number) {
    const R = this.board?.rules;
    return houseStage(R && hasLevels(R) ? R : DEFAULT_RULES, level);
  }
  /**
   * Cota do miolo plano da peça inicial (`coreH` em `buildTile`): o Centro e os monumentos ficam nela, não na cota 0, senão a praça
   * afundava num buraco quando a encosta subia em volta. Muda quando uma vizinha refaz a encosta da peça (`syncCenterLift`).
   */
  private centerLift = 0;

  /** O Centro é um objeto avulso sobre a peça inicial, fora dos pools: trocar de era não reconstrói nada. */
  private setCenter(era: number) {
    if (this.center) {
      this.staticRoot.remove(this.center);
      this.center.geometry.dispose();
      this.center.dispose();
      this.center = null;
    }
    if (this.centerEra !== era) this.life.refit(hkey(0, 0));
    this.centerEra = era;
    const geo = this.lib.geo(`center:${era}`);
    if (!geo) return;
    const m = new KitMesh(instGeometry(geo, 1), this.lib.material('center'), 1);
    const k = this.theme.centerScale ?? 1;
    this.centerLift = this.riseAt(0, 0);
    m.setMatrixAt(0, tmpM.makeTranslation(0, this.centerLift, 0).multiply(tmpM2.makeScale(k, k, k)));
    setInstColor(m, 0, tmpColor.set(flagField(this.theme)));
    m.castShadow = this.quality !== 'low';
    m.receiveShadow = true;
    m.computeBoundingSphere();
    this.staticRoot.add(m);
    this.center = m;
  }

  /** Mostra na praça os monumentos conquistados. Chamar de novo troca a lista sem reconstruir o mapa. */
  setMonuments(kinds: readonly string[]) {
    if (kinds.length === this.monumentKinds.length && kinds.every((k, i) => k === this.monumentKinds[i])) return;
    this.monumentKinds = [...kinds];
    this.placeMonuments();
  }

  /** Lugar de cada monumento conquistado: entre as cabanas da primeira era (elas ficam a 90°, 210° e 330°). */
  private monumentSpots() {
    const spots: Record<string, number> = { log: Math.PI / 6, statue: (5 * Math.PI) / 6, reliquary: (3 * Math.PI) / 2 };
    // A praça cresce com o Centro (`Theme.centerScale`): os monumentos acompanham o anel das cabanas.
    const ring = 0.23 * (this.theme.centerScale ?? 1);
    return this.monumentKinds.flatMap((kind) => (spots[kind] === undefined ? [] : [{ kind, x: Math.cos(spots[kind]) * ring, z: Math.sin(spots[kind]) * ring }]));
  }

  private placeMonuments() {
    for (const m of this.monumentMeshes) {
      this.staticRoot.remove(m);
      m.geometry.dispose();
      m.dispose();
    }
    this.monumentMeshes = [];
    this.life.refit(hkey(0, 0));
    for (const { kind: k, x, z } of this.monumentSpots()) {
      const geo = this.lib.geo(`monument:${k}`);
      if (!geo) continue;
      const mesh = new KitMesh(instGeometry(geo, 1), this.lib.material(`monument:${k}`), 1);
      mesh.setMatrixAt(0, tmpM.makeTranslation(x, this.riseAt(x, z), z).multiply(tmpM2.makeRotationY(Math.atan2(x, z))));
      setInstColor(mesh, 0, tmpColor.set('#ffffff'));
      mesh.castShadow = this.quality !== 'low';
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.staticRoot.add(mesh);
      this.monumentMeshes.push(mesh);
    }
  }

  /** Mostra a vila no nível `level`, de uma vez: o Centro e as casas dele, e a praça (a peça inicial entra na fila para ser refeita). */
  private showLevel(level: number, dust: boolean) {
    this.shownLevel = level;
    const stage = this.stageOf(level), era = Math.floor(stage), start = hkey(0, 0);
    if (this.centerEra !== era || !this.center) this.setCenter(era);
    if (this.lib.era !== stage) this.setHouseEra(stage, dust);
    if (this.baked.has(start) && !this.hillQueue.includes(start)) this.hillQueue.push(start);
  }

  /**
   * A vila subiu de nível. O que abre uma era: o Centro afunda, volta na forma nova (com poeira), e uma onda dourada corre pelo mapa a
   * partir dele. Os outros: a praça e parte das casas mudam na hora, com uma onda mais fraca.
   */
  levelUp(level: number) {
    this.nextLevel = level;
    if (this.reducedMotion) {
      this.centerAnim = -1;
      this.showLevel(level, false);
      U.eraWave.value.w = 0;
      return;
    }
    if (this.holdEra) {
      this.holdEra = false;
      this.centerAnim = -2;
    } else this.turnLevel(1);
  }

  /** A virada de `levelUp` acontece agora, com a onda na força `wave`. */
  private turnLevel(wave: number) {
    const level = this.nextLevel;
    if (Math.floor(this.stageOf(level)) !== this.centerEra) this.centerAnim = 0;
    else {
      // O Centro que ainda sobe da era que acabou de abrir termina de subir.
      if (this.centerAnim === -2) this.centerAnim = -1;
      this.showLevel(level, true);
      this.burst(0, 0, 'dust', 14, 0, this.centerLift);
      this.burst(0, 0, 'sparkle', 24, 0.12, this.centerLift);
      if (!isTopLevel(this.board?.rules ?? DEFAULT_RULES, level)) wave *= 0.4;
    }
    U.eraWave.value.set(0, 0, this.time, wave);
  }

  /** A próxima virada de era espera por `releaseEra`: a câmera chega ao Centro antes de ele mudar (`ui/levelMoment.ts`). */
  holdEra = false;
  /** Solta a virada que esperava (`centerAnim` -2): o Centro muda e a onda sai. Sem nenhuma à espera (o mapa foi refeito), não faz nada. */
  releaseEra() {
    this.holdEra = false;
    if (this.centerAnim !== -2) return;
    // De perto a faixa de luz enche a tela: mais fraca que na virada vista de longe.
    this.turnLevel(0.6);
  }

  /** Depuração: a vila num nível, parada, e a onda dourada já com `waveAge` segundos (negativo = sem onda). */
  holdLevel(level: number, waveAge = -1) {
    this.centerAnim = -1;
    this.nextLevel = level;
    this.showLevel(level, false);
    this.setCenter(this.centerEra);
    if (waveAge >= 0) U.eraWave.value.set(0, 0, this.time - waveAge, 1);
  }

  /**
   * Arquitetura da era (src/themes/progress.ts): as casas do mapa inteiro trocam de forma de uma
   * vez, junto com o Centro, sem reconstruir nada. Com `dust`, levanta poeira nas casas à vista.
   */
  private setHouseEra(era: number, dust: boolean) {
    this.airChim = null; // a altura das chaminés muda com a era (`Lib.chimTop`): as colunas de fumaça são refeitas
    const slow = dust && sitesLong && this.building, was = new Map<string, THREE.BufferGeometry>(), close = this.streetHouses.turnEra();
    if (slow) {
      this.upkeep.finish('reforma');
      for (const p of this.pools.values()) if (/^(wall|roof):/.test(p.tag)) was.set(p.tag, this.lib.lodGeo(p.tag, 1) ?? p.shape);
    }
    const changed = this.lib.setEra(era);
    if (changed.length) this.life.refit();
    for (const k of changed) {
      // A casa leve de longe (A8) troca de era junto: o lote segue na forma que a distância pede.
      const geo = this.lib.lodGeo(k, this.trees.farTrees ? 2 : 1);
      if (!geo) continue;
      const tx = this.rig.target.x, tz = this.rig.target.z, view = this.rig.dist * 0.8;
      let dustLeft = 8;
      for (const [id, pool] of this.pools) {
        if (poolKey(id) !== k) continue;
        pool.retarget(geo);
        if (!dust || slow || !k.startsWith('wall:') || dustLeft <= 0) continue;
        const a = pool.mesh.instanceMatrix.array;
        for (let i = 0; i < pool.count && dustLeft > 0; i++) {
          const x = a[i * 16 + 12], z = a[i * 16 + 14];
          if (Math.abs(x - tx) > view || Math.abs(z - tz) > view) continue;
          this.houseDust(geo, a, i);
          dustLeft--;
        }
      }
    }
    this.works.reshape();
    this.upkeep.reshape();
    // Parede e telhado vão juntos, mesmo que só um dos dois tenha mudado.
    for (const k of [...was.keys()]) if (!changed.some((c) => c.slice(5) === k.slice(5))) was.delete(k);
    if (was.size) this.renewHouses(was, close);
  }

  /** O Centro e os monumentos acompanham a cota da praça quando a peça inicial é refeita (uma vizinha mudou a encosta dela). */
  private syncCenterLift() {
    if (!this.center) return;
    const lift = this.riseAt(0, 0);
    if (Math.abs(lift - this.centerLift) < 1e-4) return;
    this.centerLift = lift;
    if (this.monumentMeshes.length) this.placeMonuments();
    if (this.centerAnim >= 0) return; // a animação da era reescreve a matriz neste quadro
    const k = this.theme.centerScale ?? 1;
    this.center.setMatrixAt(0, tmpM.makeTranslation(0, lift, 0).multiply(tmpM2.makeScale(k, k, k)));
    this.center.instanceMatrix.needsUpdate = true;
    this.center.computeBoundingSphere();
  }

  private stepCenter(dt: number) {
    this.syncCenterLift();
    if (this.centerAnim < 0 || !this.center) return;
    const t = (this.centerAnim += dt);
    const SINK = 0.22, RISE = 0.9;
    let xz = 1, y = 1;
    if (t < SINK) y = Math.max(0.02, 1 - (t / SINK) ** 2);
    else {
      if (this.shownLevel !== this.nextLevel) {
        this.showLevel(this.nextLevel, true);
        this.burst(0, 0, 'dust', 34, 0, this.centerLift);
      }
      const b = Math.min(1, (t - SINK) / RISE);
      y = Math.max(0.02, easeOutBack(b));
      xz = 0.7 + 0.3 * Math.min(1, b * 1.6);
      if (b >= 1) this.centerAnim = -1;
    }
    const k = this.theme.centerScale ?? 1;
    this.center?.setMatrixAt(0, tmpM.makeTranslation(0, this.centerLift, 0).multiply(tmpM2.makeScale(xz * k, y * k, xz * k)));
    if (this.center) this.center.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- maravilha

  /** A maravilha (pódio, viaduto e muralha de paisagem) mora em `wonderLayer.ts`; o que ela lê do mundo chega por este `WonderHost`. */
  private readonly wonderLayer = new WonderLayer(this.wonderHost());
  private wonderHost(): WonderHost {
    const w = this;
    return {
      get board() { return w.board; },
      get theme() { return w.theme; },
      get quality() { return w.quality; },
      get lib() { return w.lib; },
      get staticRoot() { return w.staticRoot; },
      get eggKits() { return w.eggKits; },
      get reliefSeed() { return w.reliefSeed; },
      get camDist() { return w.rig.dist; },
      levelOf: (q, r, board) => w.levelOf(q, r, board),
      heightOf: (q, r) => w.heightOf(q, r),
      heightAt: (x, z) => w.heightAt(x, z),
      riseAt: (x, z) => w.riseAt(x, z),
      isDropping: (tile) => w.drops.some((d) => d.placed === tile),
      queueHill: (key) => {
        if (w.baked.has(key) && !w.hillQueue.includes(key)) w.hillQueue.push(key);
      },
      burst: (x, z, kind, n, y, lift) => w.burst(x, z, kind, n, y, lift),
      halo: (x, z, strength) => w.halo(x, z, strength),
      flushBirds: (x, z) => w.flushBirds(x, z),
      onSmoke: (x, y, z) => w.life.onSmoke(x, y, z),
    };
  }

  /** Cria a maravilha quando o canteiro assenta e acompanha a etapa; com `animate`, a obra sobe aos poucos e a conclusão é festejada. */
  syncWonder(board: Board, animate: boolean) {
    const had = this.wonderLayer.podium?.key;
    this.wonderLayer.syncWonder(board, animate);
    const now = this.wonderLayer.podium?.key;
    if (now !== undefined && now !== had) this.life.refit(now);
  }

  /** O meio da maravilha no chão (o meio do vão, na de paisagem), para a câmera e a festa; null sem maravilha. */
  wonderFocus(): [number, number] | null {
    return this.wonderLayer.wonderFocus();
  }

  /** Depuração (`window.__span`): o vão da maravilha de paisagem, a altura do tabuleiro, os arcos e o que está desenhado. */
  spanInfo() {
    return this.wonderLayer.spanInfo();
  }

  /** O meio da passagem da muralha, para a câmera (`window.__muralha`); null sem muralha. */
  wallFocus(): [number, number] | null {
    return this.wonderLayer.wallFocus();
  }

  private chunkKey(q: number, r: number) {
    return ((Math.floor(q / CHUNK) + 512) << 10) | (Math.floor(r / CHUNK) + 512);
  }

  private chunkFor(q: number, r: number) {
    const k = this.chunkKey(q, r);
    let c = this.chunks.get(k);
    if (!c) {
      c = new Chunk(this.lib, this.staticRoot);
      this.chunks.set(k, c);
    }
    return c;
  }

  /** Manda à GPU o que mudou nos lotes instanciados e nas camadas de enfeites. */
  private flushPools() {
    for (const pool of this.pools.values()) pool.flush();
    for (const pool of this.trees.closePools.values()) pool.flush();
    for (const pool of this.trees.midPools.values()) pool.flush();
    for (const pool of this.trees.barkPools.values()) pool.flush();
    // Casa emprestada ao lote de perto (`streetHouses`) que a onda ou a obra reescreveu: sem isto ela só chegava à placa na próxima rodada.
    for (const pool of this.trees.closeTouched) pool.flush();
    for (const layer of this.propLayers.values()) layer.flush();
  }

  /**
   * Detalhes vivos: os enfeites parados (`prop:<kit>` e o espantalho) não vão para um lote por kit, e sim para uma malha só por
   * bloco de 6×6 casas (`PropLayer`, `propRegion`): o tema tem mais de 20 tipos e cada lote era um draw call. Some de longe (`propsNear`)
   * e, bloco a bloco, quando fica longe da câmera (`cullProps`).
   */
  private propLayers = new Map<string, PropLayer>();
  private isProp(key: string) {
    return key.startsWith('prop:') || key === 'scarecrow';
  }
  /** Põe (ou troca) os enfeites parados da peça `p`, lidos da montagem `b` com a matriz `m` da peça. */
  private setProps(p: Placed, b: TileBuild, m: THREE.Matrix4) {
    const items: PropItem[] = [];
    for (const d of b.decos) {
      if (d.transient || !this.isProp(d.key)) continue;
      const geo = this.lib.geo(d.key);
      if (!geo) continue;
      decoMatrix(d, tmpM);
      items.push({ key: d.key, geo, m: tmpM.clone().premultiply(m), color: d.color });
    }
    const id = propRegion(p.q, p.r);
    let layer = this.propLayers.get(id);
    if (!layer) {
      if (!items.length) return;
      layer = new PropLayer(this.lib.mats.prop, this.staticRoot);
      layer.mesh.visible = this.propsNear;
      layer.mesh.castShadow = this.propsShade;
      this.propLayers.set(id, layer);
      // A malha de enfeites só aparece de perto e só faz sombra bem perto: a primeira de uma partida compila aqui (`warmNear`).
      if (this.propLayers.size === 1) this.warmProps = WARM_FRAMES;
    }
    layer.set(p.key, items);
  }
  /** Os enfeites parados só de perto (com folga, para não piscar no limite): do zoom aberto não leem e só pesariam. */
  private propsNear = true;
  private setPropsNear(on: boolean) {
    if (on === this.propsNear) return;
    this.propsNear = on;
    for (const layer of this.propLayers.values()) layer.mesh.visible = on;
  }
  /**
   * Com a câmera baixa, de perto, o fundo da tela fica longe: a camada de um bloco inteiro entrava no quadro por um canto e
   * mandava à GPU os triângulos de todos os enfeites dele, que lá atrás têm poucos pixels. Cada camada some quando
   * o ponto dela mais perto da câmera fica além do mesmo alcance em que a malha toda some no zoom aberto (`edge`, em distância
   * real da câmera), com folga para não piscar. Só esconde: nada é refeito.
   */
  private cullProps(edge: number) {
    if (!this.propsNear) return;
    const eye = this.camera.position;
    for (const layer of this.propLayers.values()) {
      if (layer.bounds.isEmpty()) continue;
      const d = layer.bounds.distanceToPoint(eye);
      layer.mesh.visible = d < edge + (layer.mesh.visible ? PROP_FAR_HYST : -PROP_FAR_HYST);
    }
  }
  /**
   * A sombra dos enfeites só com a câmera bem perto: são miúdos, e a sombra de cada um vira menos de um pixel do mapa de sombra
   * logo que a câmera abre. Sem ela a malha é desenhada uma vez por quadro, não duas (o pé já leva a oclusão de contato).
   */
  private propsShade = true;
  private setPropsShade(on: boolean) {
    if (on === this.propsShade) return;
    this.propsShade = on;
    for (const layer of this.propLayers.values()) layer.mesh.castShadow = on;
  }
  /**
   * Aquecimento (ponto 4 da auditoria de dezembro de 2026): o que só aparece com a câmera perto (a metade fina das plantas, a malha
   * de enfeites e a sombra dela) compilava o programa de shader na primeira vez que quem joga aproximava a câmera, com a tela
   * parada por um instante (4 programas de ~46 KB na Holanda com 60 peças). Agora é desenhado em `WARM_FRAMES` quadros logo que
   * existe: depois de montar o mapa (atrás da tela de abertura), depois de trocar de nível e quando nasce o primeiro lote. A metade
   * fina fica afundada no chão quando a câmera está longe (`U.fine`); os enfeites de longe são miúdos e somem no quadro seguinte.
   */
  private warmProps = 0;
  private propsForced = false;
  private warmFine = new Map<Pool, number>();
  private warmNear() {
    this.zoomQueue = null;
    this.zoomDelay = 2;
    this.zoomShadows.length = 0;
    this.warmProps = WARM_FRAMES;
    for (const [k, p] of this.pools) if (poolKey(k).endsWith('~')) this.warmFine.set(p, WARM_FRAMES);
    this.warmKits();
  }
  private kitParked: THREE.Mesh[] = [];
  /** As malhas a desenhar, em fila, e o quadro da fila (negativo: ainda esperando). */
  private kitStep: { meshes: THREE.Mesh[]; frame: number; done: () => void } | null = null;
  private kitRun = 0;
  /** Ainda há kit sendo preparado em segundo plano? (a bancada espera). */
  warming = false;
  /**
   * O kit que estreia no meio da partida (a primeira figura, o primeiro monumento) compilava o programa no quadro da queda: de 130 a
   * 320 ms na RTX 3060. Aqui um kit de cada formato, o chão e a água da peça no ar (`warmMeshes`) são compilados em segundo plano logo
   * depois da abertura. Depois cada um é desenhado em `WARM_FRAMES` quadros, sem tamanho nenhum, e a cada quadro só entra um novo: o que
   * o driver deixou para o primeiro desenho não se soma. O mapa refeito (tema, nível, partida) recomeça a lista.
   */
  private warmKits() {
    const run = ++this.kitRun;
    dropWarm(this.kitParked);
    this.kitParked = [];
    this.kitStep?.done();
    this.kitStep = null;
    this.warming = this.quality !== 'low';
    this.preview.prepare(this.warming);
    if (!this.warming) return;
    const draw = (meshes: THREE.Mesh[], frame: number) => new Promise<void>((done) => (this.kitStep = { meshes, frame, done }));
    const work = async () => {
      // Primeiro o jogo aparece: o pós só sabe o passe da cena depois de desenhá-la.
      await draw([], -KIT_WARM_DELAY);
      if (run !== this.kitRun) return;
      // O primeiro anel ou fio de luz, o primeiro carimbo e o primeiro contorno de influência também estreiam numa jogada.
      const dash = new THREE.InstancedMesh(this.infl.geometry.clone(), this.inflMat, 1);
      dash.setMatrixAt(0, tmpM.makeScale(0, 0, 0));
      const stamp = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), this.stampMat);
      // O primeiro enfeite parado de uma partida nova abre a malha deles (`PropLayer`), de formato próprio.
      const prop = new THREE.Mesh(propGeometry(new Float32Array(9), new Uint16Array(12), new Uint16Array(12), new Uint32Array(3)), this.lib.mats.prop);
      prop.castShadow = prop.receiveShadow = true;
      this.kitParked = warmMeshes(this.lib, true, [PlaceEffects.warmMesh(), dash, stamp, prop, ...this.warmStreet()]);
      for (const mesh of this.kitParked) {
        this.scene.add(mesh);
        mesh.visible = true;
        const compiled = this.post?.prepareMesh(mesh);
        mesh.visible = false;
        await compiled;
        if (run !== this.kitRun) return;
      }
      await draw(this.kitParked, 0);
    };
    void work().catch((e) => console.warn('Kits sem preparo', e)).finally(() => {
      if (run === this.kitRun) this.warming = false;
    });
  }
  /** O céu e a relva do passeio, sem tamanho nenhum: compilados na descida, paravam a câmera por até um quarto de segundo. */
  private warmStreet() {
    if (!this.walks || this.quality === 'medium') return [];
    const { sky, grass } = (this.street ??= this.makeStreet()), dome = new THREE.Mesh(sky.geometry.clone(), sky.material);
    dome.scale.setScalar(0);
    const blade = new THREE.Mesh((grass!.geometry as THREE.InstancedBufferGeometry).clone(), grass!.material);
    (blade.geometry as THREE.InstancedBufferGeometry).instanceCount = 1;
    blade.receiveShadow = true;
    return [dome, blade];
  }
  /** Uma vez por quadro, antes do desenho. */
  private stepWarmKits() {
    const s = this.kitStep;
    if (!s) return;
    s.meshes.forEach((mesh, k) => {
      mesh.visible = k <= s.frame && k > s.frame - WARM_FRAMES;
      // A sombra é refeita nesses quadros, para o programa dela também nascer aqui.
      if (mesh.visible && mesh.castShadow) this.shadowClock = Math.max(this.shadowClock, 0.25);
    });
    if (++s.frame < s.meshes.length + WARM_FRAMES) return;
    this.kitStep = null;
    s.done();
  }
  /** Enfeites parados e triângulos deles, somados (`window.__tiers`). */
  propStats() {
    let items = 0, tris = 0, used = 0, holed = 0, cap = 0, bytes = 0, compactions = 0, clipped = 0;
    for (const layer of this.propLayers.values()) {
      const st = layer.stats;
      items += st.items;
      tris += st.tris;
      used += st.used;
      holed += st.holed;
      cap += st.cap;
      bytes += st.bytes;
      compactions += st.compactions;
      clipped += st.clipped;
    }
    // `used`, `holed` e `cap` em vértices: a parte de `used` que não é triângulo em uso são as sobras (`holed`) e o resto das faixas
    // que vieram com uma sobra pequena; `bytes` é o que os buffers ocupam no JS; `clipped` deve ficar em 0 (o smoke confere).
    return { items, tris, used, holed, cap, bytes, compactions, clipped, layers: this.propLayers.size, near: this.propsNear, shade: this.propsShade };
  }

  private pool(key: string, q: number, r: number) {
    const lot = greenLots ? plantLot(key, this.theme.crops.length) : fieldLots && key === 'crop:tulip' ? 'field' : null;
    const region = lot === 'field' ? tulipRegion : regionOf;
    const cr = region(r);
    // Fora da faixa central de r o super-bloco já separa as pontas esparsas.
    const cq = lot === 'strip' && cr === 0 ? meadowRegion(q) : region(q);
    const id = `${key}@${cq},${cr}`;
    let p = this.pools.get(id);
    if (!p) {
      // Chave com "~" = metade "fina" de plantas e capim, escondida de longe (nível de detalhe).
      const fine = key.endsWith('~');
      const base = fine ? key.slice(0, -1) : key;
      // Árvore de miniatura: o lote fica na forma de longe e quem está perto da câmera é emprestado (`CloseTrees.syncTrees`).
      const mini = !fine && ((/^(tree|verde):/.test(base) && !!this.lib.closeGeo(base)) || base === 'bush');
      const geo = this.lib.lodGeo(base, fine ? 1 : mini || this.trees.farTrees ? 2 : 1)!;
      if (!geo) return null;
      p = new Pool(geo, fine ? this.lib.fineMaterial(base) : this.lib.material(base), this.staticRoot, this.lib.castsShadow(base), 128, lot !== null);
      p.tag = base;
      // A metade fina das plantas só aparece de perto: o lote novo é desenhado já nos dois primeiros quadros (afundado no chão,
      // se a câmera está longe), para o programa dele compilar agora, e não no primeiro zoom (`warmNear`).
      if (fine) this.warmFine.set(p, WARM_FRAMES);
      if (mini) this.trees.adopt(p);
      else if (base.startsWith('crop:') || base.startsWith('row:') || base === 'grass' || base === 'flower') this.plantLots.add(p);
      this.pools.set(id, p);
      if (warmZoom && this.zoomQueue?.length === 0 && !fine && (mini || this.lib.lodGeo(base, 2) !== this.lib.lodGeo(base, 1))) {
        this.zoomQueue = null;
      }
    }
    return p;
  }

  /** Lavoura (com a sebe do chá, `row:`), capim e flores: só as plantas da tela são desenhadas (`viewLots.ts`). */
  private readonly plantLots = new Set<Pool>();
  private dense = Infinity;
  private readonly midPlant = (p: Pool) => (this.dense < (p.tag === 'crop:tulip' ? TULIP_MID : this.lib.inLanes(p.tag) ? COFFEE_MID : PLANTS_MID) ? this.lib.midGeo(p.tag) : null);
  private readonly viewLots = new ViewLots(this.staticRoot);
  private plantsNear = false;
  private housesNear = false;
  /** Árvores por distância (`closeTrees.ts`): a versão leve de longe e os anéis de empréstimo; o que elas leem chega pelo `CloseTreesHost`. */
  private readonly trees = new CloseTrees(this.closeTreesHost());
  private closeTreesHost(): CloseTreesHost {
    const w = this;
    return {
      get pools() { return w.pools; },
      get lib() { return w.lib; },
      get staticRoot() { return w.staticRoot; },
      get camera() { return w.camera; },
      get rig() { return w.rig; },
      get quality() { return w.quality; },
    };
  }
  /** Conferência das árvores de miniatura: ver `CloseTrees.closeStats`. */
  closeStats() {
    return { ...this.trees.closeStats(), plants: this.viewLots.stats() };
  }

  // Um lote por vez na própria cena, com zero instâncias. O three prepara a
  // variante correta de material e sombra, sem incluir uma árvore no desenho.
  private zoomQueue: THREE.InstancedMesh[] | null = null;
  private zoomDelay = 0;
  private zoomShadows: THREE.InstancedMesh[] = [];
  private prepareZoom(shadows: boolean) {
    if (this.zoomQueue?.length === 0 && !this.zoomShadows.length) return;
    // Não disputar o quadro com a queda de uma peça ou com a câmera em movimento.
    if (this.drops.length || this.rig.moving(this.focusGoalY)) return;
    if (!this.zoomQueue) {
      const list: THREE.InstancedMesh[] = [];
      for (const [id, p] of this.pools) {
        const key = poolKey(id);
        if (key.endsWith('~') || this.trees.miniPools.has(p)) continue;
        const geo = this.lib.lodGeo(key, this.trees.farTrees ? 1 : 2);
        if (geo && geo !== this.lib.lodGeo(key, this.trees.farTrees ? 2 : 1)) list.push(p.standby(geo));
      }
      for (const tier of [1, 0] as const) {
        if (tier === 0 && !this.trees.closeTrees) continue;
        for (const p of this.trees.miniPools) {
          if (tier === 0 && p.tag === 'bush') continue;
          if (p.live && !(tier ? this.trees.midPools : this.trees.closePools).has(p)) list.push(this.trees.detailPool(p, tier).mesh);
        }
      }
      if (!this.life.folkNear) list.push(...this.life.nearMeshes());
      this.zoomQueue = list;
    }
    const m = this.zoomQueue.length && this.zoomDelay-- <= 0 ? this.zoomQueue.shift() : undefined;
    if (!m && !(shadows && this.zoomShadows.length)) return;
    const undo: (() => void)[] = [];
    const stage = (mesh: THREE.InstancedMesh) => {
      if (mesh.visible || !mesh.parent) return;
      const { count, frustumCulled } = mesh;
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.visible = true;
      undo.push(() => {
        mesh.count = count;
        mesh.frustumCulled = frustumCulled;
        mesh.visible = false;
      });
    };
    if (shadows) for (const mesh of this.zoomShadows.splice(0)) stage(mesh);
    if (m) {
      this.zoomDelay = 2;
      stage(m);
      if (!shadows && m.castShadow) this.zoomShadows.push(m);
    }
    return () => { for (const f of undo) f(); };
  }
  private lodFlip = 0;
  private isLod(key: string) {
    return (key.startsWith('crop:') || key === 'grass' || key === 'flower') && !this.lib.inLanes(key);
  }

  /**
   * `built`: as assinaturas (encosta e paisagem viva) com que `b0` foi MONTADA. Uma peça que cai enquanto outra pousa ao lado foi montada
   * com a vizinhança de antes: guardar a de agora faria o `rebakeHill` achar que ela já está em dia. Sem `built`, `b0` é de agora.
   */
  /** Itens que se movem (pás, bichos, aldeões, peixes, barco ancorado, ponte) de uma decoração, já na matriz do mundo `tmpM`; devolve se era um deles. */
  private addMover(d: TileBuild['decos'][number], m: THREE.Matrix4): boolean {
    if (d.key === 'bridge') this.life.addBridge(tmpM);
    if (d.anim === 'spin-z' || d.anim === 'spin-x') {
      // As pás giram sobre a base do moinho: a `Life` soma a altura do chão ali, na hora (a encosta pode subir depois).
      const base = d.support && new THREE.Vector3(d.support[0], 0, d.support[1]).applyMatrix4(m);
      this.life.addSpinner(d.key, tmpM, d.anim === 'spin-x' ? 'x' : 'z', base?.x, base?.z);
    } else if (d.anim === 'wander') this.life.addAnimal(d.key, tmpM, d.color, d.when, d.key.startsWith('yard:') ? 0.4 : 1, d.herdArc);
    else if (d.anim === 'chop' || d.anim === 'tend' || d.anim === 'carry') this.life.addWorker(d.key, tmpM, d.color, d.anim);
    else if (d.anim === 'watch' || d.anim === 'scrub' || d.anim === 'cast' || d.anim === 'plant') this.life.addIdler(d.key, tmpM, d.color, d.anim);
    else if (d.anim === 'swim') this.life.addFish(tmpM, d.color, d.orbit ?? 0);
    else if (d.anim === 'bob') this.life.addBobber(tmpM, d.color);
    else return false;
    return true;
  }

  /** Quem se move numa peça (kit, anim e posição no plano; o peixe também na altura, porque o lago do jardim sobe com a encosta): se muda ao refazer a peça, os itens dela na `Life` são trocados. */
  private moversSig(b: TileBuild, m: THREE.Matrix4): string {
    const out: string[] = [];
    for (const d of b.decos) {
      if (!d.anim && d.key !== 'bridge') continue;
      if (d.herdArc !== undefined) out.push(`pasto:${d.ry},${d.herdArc}`);
      decoMatrix(d, tmpM);
      tmpM.premultiply(m);
      out.push(`${d.key}:${d.anim ?? ''}:${(Math.round(tmpM.elements[12] * 1000) / 1000).toFixed(3)},${(Math.round(tmpM.elements[14] * 1000) / 1000).toFixed(3)}${d.anim === 'swim' ? ',' + tmpM.elements[13].toFixed(3) : ''}`);
    }
    return out.join('|');
  }

  private bake(p: Placed, b0: TileBuild, flush = true, built?: { sig: string; vsig: string; widths: number[] }) {
    // A pintura de verdade vem sobre o chão como era: as pré-visualizações saem antes e voltam no próximo quadro (`restamp`).
    if (this.paintSig !== '') {
      groundMap.unpreview();
      seaMap.unpreview();
      this.paintSig = null;
    }
    const m = tileMatrix(p.q, p.r, p.rot, this.heightOf(p.q, p.r));
    const b = this.shaped(b0, p.q, p.r, p.rot);
    const ch = this.chunkFor(p.q, p.r);
    const slot = ch.append(b, m);
    if (built && this.vivaOn) this.widths.set(p.key, flowBase(built.widths, (6 - p.rot) % 6));
    if (slot.count) this.waterSlots.set(p.key, { chunk: ch, start: slot.start, count: slot.count, capacity: slot.capacity });
    const rec: BakedRec = { sig: built?.sig ?? this.context.hillSig(p.def, p), vsig: built?.vsig ?? this.context.vivaSig(p.def, p), keys: b.decos.map((d) => d.key), chunk: ch, gStart: slot.gStart, gCount: slot.gCount, vStart: slot.vStart, vCount: slot.vCount, decos: [], moversSig: '' };
    this.baked.set(p.key, rec);
    this.surfaces.set(p.key, b.hill);
    rec.paint = groundMap.add(b, m, this.waterColor, this.retainsGround);
    this.falls.append(p.key, b, m);
    // Modo Relevo: a saia das bordas altas avança sobre a casa vazia, e a areia e a espuma do mar começam no pé dela.
    seaMap.add(p.q, p.r, this.skirtOf(p.heights), this.unwarp);
    if (this.theme.floodplain && b.water.length) riverMap.add(b.water, m, this.theme.floodplain.reach);
    this.walkGround(p, b);
    this.life.owner = p.key;
    for (const d of b.decos) {
      if (d.transient) {
        rec.decos.push(null);
        continue;
      }
      let slotted: { pool: Pool; i: number } | null = null;
      decoMatrix(d, tmpM);
      tmpM.premultiply(m);
      if (this.lampPool(rec, d, tmpM)) {
        // Luz de rua, lanterna de pedra, fogueira: a poça nasce no pé dela (`lampPool`).
      } else if (this.lib.lit(d.key)) {
        const light = this.houseLight(tmpM);
        groundMap.lantern(...light.lamp);
        groundMap.contact(...light.shade);
        if (rec.paint) (rec.houseLights ??= []).push(light);
      }
      const mover = this.addMover(d, m);
      if (!mover && !this.isProp(d.key)) {
        const pool = this.pool(this.isLod(d.key) && this.lodFlip++ % 2 ? `${d.key}~` : d.key, p.q, p.r);
        if (pool) slotted = { pool, i: pool.add(tmpM, d.color) };
      }
      rec.decos.push(slotted);
    }
    this.life.owner = undefined;
    this.setProps(p, b, m);
    rec.moversSig = this.moversSig(b, m);
    this.setChimneys(p.key, b, m);
    this.setBeam(p.key, b, m);
    this.ascents.setAscents(p, b, m);
    // Cordada: a peça sem serra ignora a vila ao lado (`ascentFor` não guarda nada para ela depois de montada), então a assinatura
    // gravada também fica sem esse pedaço; senão a próxima conferência a refaria à toa.
    if (this.theme.ascent && !rec.keys.includes('peak')) rec.sig = rec.sig.replace(/\|a:[01]*$/, '|a:');
    if (flush) this.flushPools();
    // A peça nova entra na sombra no próximo redesenho, sem esperar o relógio de 0,25 s.
    this.shadowClock = 0.25;
  }

  /**
   * Encostas: uma jogada muda o perfil das peças vizinhas (o encaixe igual sobe a divisa e o patamar dos dois lados). Refaz o chão e a
   * decoração estática de `p` e das 6 vizinhas cujo perfil mudou, no lugar (`baked`). A água, a `Life` e os mapas do mar e do rio não
   * dependem da encosta; o mapa do chão é repintado só nos texels da peça.
   */
  private refreshHills(p: Placed) {
    if (!this.board) return;
    const t0 = performance.now();
    let n = 0;
    // Tabuleiro que cresce: a onda desta jogada nasceu no contato da peça (`startWave`); a própria peça, se mudou, também cresce.
    const wave = this.growth.growOk() && this.growth.wave?.key === p.key ? this.growth.wave : null;
    this.growth.growing = !!wave;
    if (this.hillsOn) {
      const affected = new Set([p]);
      const cells = [p.key];
      for (const [dq, dr] of DIRS) {
        const nb = this.board.get(p.q + dq, p.r + dr);
        if (nb) affected.add(nb);
        else cells.push(hkey(p.q + dq, p.r + dr));
      }
      // A baía acompanha as peças já no chão. Uma quinta ou sexta vizinha pode mudar a saia até do outro lado da casa.
      this.updateBays(cells, (q, r) => this.baked.has(hkey(q, r)), affected);
      // A peça que acabou de pousar é refeita já (em geral nada muda: ela foi montada com a vizinhança de agora). As vizinhas vão para a
      // fila e a `tick` as refaz em poucos ms por quadro: até 6 `buildTile` seguidos viravam um soluço de 30 ms na hora de pôr a peça.
      if (this.rebakeHill(p)) n++;
      for (const tile of affected) if (tile !== p && !this.hillQueue.includes(tile.key)) this.hillQueue.push(tile.key);
    } else if (this.theme.tulipFields && this.theme.crops.length > 1 && p.edges.includes(T.Field)) {
      // No tabuleiro plano também pode mudar a margem da lavanda vizinha.
      for (const [i, [dq, dr]] of DIRS.entries()) {
        if (p.edges[i] !== T.Field) continue;
        const nb = this.board.get(p.q + dq, p.r + dr);
        if (nb?.edges[opposite(i)] === T.Field && !this.hillQueue.includes(nb.key)) this.hillQueue.push(nb.key);
      }
    }
    if (p.edges.includes(T.Water)) {
      if (!this.hillsOn && this.rebakeHill(p)) n++;
      for (const nb of this.context.channelNeighbors(p, this.board)) {
        if (this.baked.has(nb.key) && !this.hillQueue.includes(nb.key)) this.hillQueue.push(nb.key);
      }
    }
    this.growth.growing = false;
    this.hillMs = 0;
    this.hillTotalMs = 0;
    if (n) {
      this.flushPools();
      groundMap.flush();
      this.shadowClock = 0.25;
      this.hillRebakes += n;
    }
    this.hillMs = this.hillTotalMs = performance.now() - t0;
    this.growFxUntil = this.time + 4;
    // Paisagem viva: as peças cujo estágio mudou (as vizinhas e, na Terra, as da mancha) entram numa fila, que a `tick` esvazia em
    // poucas por quadro (uma mancha grande que fecha muda dezenas de uma vez: o pior quadro não pode juntar todas). As peças que
    // subiram de camada (detalhes vivos: o mapa cresceu em volta delas) entram na mesma fila.
    this.queueLiving(p);
    this.queueTow();
    this.queueTrack(p.key);
    if (wave) {
      // Cada peça da fila espera a onda chegar à borda dela; a fila anda em ordem de chegada (`drainLiving` para na primeira que não chegou).
      for (const key of this.livingQueue) {
        const t = this.board.tiles.get(key);
        if (!t || this.growth.growAt.has(key)) continue;
        const c = hexToWorld(t.q, t.r);
        this.growth.growAt.set(key, wave.t + growDelay(Math.max(0, Math.hypot(c.x - wave.x, c.z - wave.z) - HEX_R), HEX_R));
      }
      for (const key of [...this.growth.growAt.keys()]) if (!this.livingQueue.includes(key)) this.growth.growAt.delete(key);
      this.livingQueue.sort((a, b) => (this.growth.growAt.get(a) ?? 0) - (this.growth.growAt.get(b) ?? 0));
    }
  }

  /** Tabuleiro que cresce (`growth.ts`): a onda que parte do contato da peça; o que ela lê do mundo chega pelo `GrowthHost`. */
  private readonly growth = new Growth(this.growthHost());
  /** O filme da partida põe uma peça a cada fração de segundo: lá cada uma chega pronta, como com movimento reduzido. */
  instantWorks = false;
  private get building() {
    return sites && !this.reducedMotion && !this.instantWorks;
  }
  /** Batidas das obras, com o volume pela distância da câmera (o `main.ts` liga ao som). */
  onWork?: (kind: 'hammer' | 'hoe', vol: number) => void;
  /** Obras em curso (`works.ts`). */
  readonly works = new Works(this.worksHost());
  /** Obras em peça que já estava pronta (leva 3): a vila reformada, a colheita e o que a paisagem ganhou depois. */
  readonly upkeep = new Works(this.worksHost());
  /** As lavouras já colhidas neste outono. */
  private readonly reaped = new Set<number>();
  /** O que está gravado na peça e que a obra vai mexer (`keep`), na forma que ela lê. */
  private standing(rec: BakedRec, keep: (tag: string) => boolean) {
    const slots = rec.decos.filter((sl) => sl && keep(sl.pool.tag)) as { pool: Pool; i: number }[];
    this.growth.settle(slots);
    const decos = slots.map((sl) => {
      const e = this.growth.instMatrix(sl.pool, sl.i);
      return { key: sl.pool.tag, x: e[12], z: e[14], color: sl.pool.colorAt(sl.i, new THREE.Color()) } as Deco;
    });
    return { decos, slots };
  }

  /** As casas de `was` (`wall:i` e `roof:i`, com a forma de antes) mudaram: a obra corre a vila a partir da praça, e cada uma espera a vez na forma antiga. */
  private renewHouses(was: Map<string, THREE.BufferGeometry>, close: ReturnType<StreetHouses['turnEra']>) {
    const list: { key: number; decos: Deco[]; slots: BakedRec['decos']; at: number }[] = [];
    let far = 1;
    for (const [key, rec] of this.baked) {
      if (this.works.sites.has(key) || this.upkeep.sites.has(key) || !rec.decos.some((sl) => sl && was.has(sl.pool.tag))) continue;
      const { x, z } = hexToWorld(...unkey(key)), d = Math.hypot(x, z);
      far = Math.max(far, d);
      list.push({ key, at: d, ...this.standing(rec, (t) => was.has(t)) });
    }
    if (!list.length) return;
    for (const l of list) l.at = this.time + (l.at / far) * Math.min(11, 2.5 * far);
    list.sort((a, b) => a.at - b.at);
    const lot = (k: string, geo: THREE.BufferGeometry) => new Pool(geo, this.lib.material(k), this.staticRoot, this.lib.castsShadow(k), 64);
    const before = new Map([...was].map(([k, geo]) => [k, lot(k, geo)]));
    for (const [k, geo] of close.forms) if (was.has(k)) before.set(`${k}+`, lot(k, geo));
    this.upkeep.renew(list, before, close.who);
    this.chimDirty = true;
    this.flushPools();
  }

  /** Outono: a cada jogada, a gente começa a colher as duas lavouras mais perto de onde se olha. */
  private reapFields() {
    const n = this.board?.list.length ?? 0;
    if (!sitesLong || !this.building || this.theme.season === 3 || seasonAt(n) !== 2) return this.reaped.clear();
    const near: [number, number][] = [], at = this.rig.target;
    let busy = 0;
    for (const s of this.upkeep.sites.values()) if (s.mode === 'safra') busy++;
    for (const key of this.baked.keys()) {
      if (this.reaped.has(key) || this.works.sites.has(key) || this.upkeep.sites.has(key)) continue;
      const { x, z } = hexToWorld(...unkey(key));
      near.push([Math.hypot(x - at.x, z - at.z), key]);
    }
    near.sort((a, b) => a[0] - b[0]);
    let left = Math.min(2, 6 - busy);
    for (const [, key] of near) {
      if (left <= 0) break;
      const { decos, slots } = this.standing(this.baked.get(key)!, Works.reaps);
      // Peça sem lavoura fica marcada também: neste outono não se olha de novo.
      this.reaped.add(key);
      if (slots.length < 8) continue;
      this.upkeep.begin(key, decos, slots, this.time, null, 'safra');
      left--;
    }
    this.flushPools();
  }
  private worksHost(): WorksHost {
    const w = this;
    return {
      get time() { return w.time; },
      get eye() { return w.rig.target; },
      matrix: (p, i) => w.growth.instMatrix(p, i),
      standing: (key) => w.baked.get(key)?.decos ?? [],
      put: (p, i, m, c) => w.growth.growSet(p, i, m, c),
      pool: (key, x, z) => { const [q, r] = worldToHex(x, z); return w.pool(key, q, r); },
      shape: (key) => w.lib.geo(key) ?? undefined,
      ground: (x, z) => 0.005 + w.heightAt(x, z) + w.riseAt(x, z),
      wet: (x, z) => w.life.afloat(x, z),
      dust: (x, z, n, r) => {
        // Só o que está à vista: o pó de longe ocuparia o lugar do de perto.
        const at = w.rig.target, view = w.rig.dist * 0.8;
        if (!soilDust || (Math.abs(x - at.x) < view && Math.abs(z - at.z) < view)) w.effects.workDust(x, z, n, r);
      },
      redrawShadow: () => { w.shadowClock = 0.25; },
      noise: (kind, x, z) => {
        const vol = 1 - THREE.MathUtils.smoothstep(Math.hypot(w.camera.position.x - x, w.camera.position.y, w.camera.position.z - z), 2, 13);
        if (vol > 0.03) w.onWork?.(kind, vol);
      },
      finished: () => { w.chimDirty = true; },
      opened: (key, what) => {
        if (what === 'water') w.falls.hold(key, false);
        if (w.board) w.life.sync(w.board);
      },
    };
  }
  /** As bordas de estrada e de água da peça que já têm vizinha do outro lado: é por elas que a obra entra. */
  private wayOf(p: Placed, over = false): Way {
    const way: Way = { roads: [], waters: [], over };
    p.edges.forEach((t, i) => {
      if (t !== T.Rail && t !== T.Water) return;
      const n = this.board?.get(p.q + DIRS[i][0], p.r + DIRS[i][1]);
      if (!n || n.edges[opposite(i)] !== t || (over && !this.baked.get(n.key)?.sig.endsWith(RAIL_MARK))) return;
      (t === T.Rail ? way.roads : way.waters).push(edgeMid((i - p.rot + 6) % 6));
    });
    return way;
  }

  private wholeWater<R>(key: number, read: () => R) {
    const s = this.works.sites.get(key);
    s?.lay?.finish();
    const out = read();
    s?.lay?.resume(this.time - s.t0);
    return out;
  }

  /** A via e a água da peça assentada, prontas para a obra; null se ela não tem nenhuma. */
  private layingOf(p: Placed, b: TileBuild, way: Way) {
    const rec = this.baked.get(p.key), water = this.waterSlots.get(p.key);
    if (!sitesVia || !rec || (!b.via && !b.water.length)) return null;
    const lay = new Laying(b, way, rec.chunk.groundSkin(rec), water && b.water.length ? water.chunk.waterSkin(water) : null, tileMatrix(p.q, p.r, p.rot, this.heightOf(p.q, p.r)), (x, z) => this.riseAt(x, z));
    if (lay.waterEnd) this.falls.hold(p.key, true);
    return lay;
  }

  /** O tempo de obra de cada quadro para as formas do passeio: as casas primeiro, gente e bichos com o resto. */
  private readonly slices = new Slices();
  /** Casas, igrejas, moinhos e o Centro de perto, no passeio, no lugar dos do mapa (`Theme.streetHouses`). */
  readonly streetHouses = new StreetHouses(this.streetHost());
  /** Gente e bichos de perto, no passeio. */
  readonly streetFigures = new StreetFigures(this.streetHost());
  /** A feira e o que está parado na rua, de perto, no passeio. */
  readonly streetThings = new StreetThings(this.streetHost());
  private streetHost() {
    const w = this;
    return {
      slices: this.slices,
      get pools() { return w.pools; },
      get lib() { return w.lib; },
      get staticRoot() { return w.staticRoot; },
      get root() { return w.scene; },
      figures: () => w.life.figures(),
      layers: () => w.propLayers.values(),
      leafy: (on: boolean) => { w.trees.bushes = on; },
      get trees() { return w.trees; },
      /** O Centro da vila, quando está parado na era que a biblioteca mostra. */
      get center() { return w.centerAnim < 0 && w.centerEra === Math.floor(w.lib.era) ? w.center : null; },
      shapeSails: (geo: THREE.BufferGeometry | null) => w.life.shapeSails(geo),
    };
  }
  private growthHost(): GrowthHost {
    const w = this;
    return {
      get time() { return w.time; },
      set time(v: number) { w.time = v; },
      get reducedMotion() { return w.reducedMotion; },
      lent: { get: (p) => w.trees.lent.get(p) ?? w.streetHouses.loans(p) },
      get closeTouched() { return w.trees.closeTouched; },
      get closeDirty() { return w.trees.closeDirty; },
      set closeDirty(v: boolean) { w.trees.closeDirty = v; },
      get queued() { return w.livingQueue.length + w.hillQueue.length; },
      flushPools: () => w.flushPools(),
      redrawShadow: () => { w.shadowClock = 0.25; },
    };
  }
  /** Tabuleiro que cresce ligado (`?cresce=0` desliga): ver `Growth.cresce`. */
  get cresce() {
    return this.growth.cresce;
  }
  set cresce(on: boolean) {
    this.growth.cresce = on;
  }
  /** Depuração (`window.__cresce`): ver `Growth.seekGrow`. */
  seekGrow(age: number) {
    return this.growth.seekGrow(age);
  }

  /** Encostas: vizinhas à espera de serem refeitas depois de uma jogada (`drainHills`, no `tick`). */
  private hillQueue: number[] = [];
  /** Soma do custo (ms) da última jogada, na parte síncrona mais os lotes da fila: `hillMs` guarda só o pior deles (o pior quadro). */
  hillTotalMs = 0;
  /** Refaz vizinhas da fila até gastar `budget` ms (sempre ao menos uma). Devolve se ainda resta. */
  private drainHills(budget: number, all = false): boolean {
    if (!this.hillQueue.length || !this.board) return false;
    const t0 = performance.now();
    let n = 0;
    // Tabuleiro que cresce: as vizinhas da encosta, refeitas aqui logo depois da jogada, também entram na onda.
    this.growth.growing = !all && this.growth.growOk() && !!this.growth.wave && this.time - this.growth.wave.t < 6;
    while (this.hillQueue.length && (all || n === 0 || performance.now() - t0 < budget)) {
      const p = this.board.tiles.get(this.hillQueue.shift()!);
      if (p && (all ? this.rebakeHill(p) : this.rebakeLive(p))) n++;
    }
    this.growth.growing = false;
    if (n) {
      this.flushPools();
      groundMap.flush();
      this.shadowClock = 0.25;
      this.hillRebakes += n;
      const ms = performance.now() - t0;
      this.hillMs = Math.max(this.hillMs, ms);
      this.hillTotalMs += ms;
    }
    return this.hillQueue.length > 0;
  }

  /** Caminho de sirga: o canal que ganhou, cresceu ou trocou de margem com a jogada refaz as peças dele, por mais longe que estejam. */
  private queueTow() {
    const map = this.context.towMap();
    if (!map || !this.board) return;
    for (const [key, rec] of this.baked) {
      const p = this.board.tiles.get(key);
      if (p && (map.at.has(key) || rec.sig.includes('|j:')) && !this.hillQueue.includes(key) && this.context.hillSig(p.def, p) !== rec.sig) this.hillQueue.push(key);
    }
  }

  /** Ferrovia que chega (`Theme.railway`): as peças que ainda são estrada, da cabeça da linha para a ponta, e quando a próxima é assentada. */
  private trackQueue: number[] = [];
  private trackAt = 0;
  /** Chamado quando o trilho chega a uma rede de estrada, com a peça de onde ele parte. */
  onRailway: ((q: number, r: number) => void) | null = null;
  /** `landed`: a peça que acabou de pousar; sem ela (reconstrução), ninguém é avisado. */
  private queueTrack(landed?: number) {
    const way = this.context.railWay();
    if (!way || !this.board) return;
    const waiting = new Set(this.trackQueue), laid = (key: number) => !!this.baked.get(key)?.sig.endsWith(RAIL_MARK);
    this.trackQueue = [...way.order.keys()].filter((key) => this.baked.has(key) && !laid(key)).sort((a, b) => way.order.get(a)! - way.order.get(b)! || a - b);
    if (!this.trackQueue.length) return;
    if (!waiting.size) this.trackAt = this.time + TRACK_WAIT;
    const head = landed === undefined ? undefined : newLine(way, this.trackQueue, waiting, laid, landed);
    const from = head === undefined ? undefined : this.board.tiles.get(head);
    if (from) this.onRailway?.(from.q, from.r);
  }
  /** A última peça que `rebakeHill` montou: a turma do trilho trabalha na malha dela. */
  private rebuilt: TileBuild | null = null;
  /** Quantas peças têm o trilho assentado (conferência de cena). */
  railCount() {
    return [...this.baked.values()].filter((rec) => rec.sig.endsWith(RAIL_MARK)).length;
  }
  /** `rebakeHill` com o jogo andando: a estrada pronta que vira trilho nesta hora, na vez dela ou com a encosta da vizinha, ganha a turma. */
  private rebakeLive(p: Placed): boolean {
    const iron = () => !!this.baked.get(p.key)?.sig.endsWith(RAIL_MARK), was = iron(), site = this.works.sites.has(p.key);
    if (!this.rebakeHill(p)) return false;
    if (this.building && !was && !site && this.rebuilt && iron()) this.works.begin(p.key, [], [], this.time, this.layingOf(p, this.rebuilt, this.wayOf(p, true)));
    return true;
  }
  /** A turma assenta uma peça de cada vez, com poeira; com `all` (lote, reconstrução), a linha inteira já. */
  private layTrack(all = false) {
    if (!this.trackQueue.length || !this.board || (!all && (this.time < this.trackAt || this.hillQueue.length))) return;
    let n = 0;
    do {
      const p = this.board.tiles.get(this.trackQueue.shift()!);
      if (!p) continue;
      if (!(all ? this.rebakeHill(p) : this.rebakeLive(p))) continue;
      n++;
      const { x, z } = hexToWorld(p.q, p.r);
      if (!all && !this.reducedMotion) this.burst(x, z, 'dust', 6);
    } while (this.trackQueue.length && all);
    this.trackAt = this.time + TRACK_EVERY;
    if (n) {
      this.flushPools();
      groundMap.flush();
      this.shadowClock = 0.25;
      this.hillRebakes += n;
    }
    // Com a linha pronta, o trem entra, mesmo que a última peça já tenha virado trilho junto com a encosta da vizinha (`drainHills`).
    if (!all && !this.trackQueue.length) this.life.sync(this.board);
  }

  /** Paisagem viva: as peças assentadas cujo estágio é outro que o desenhado, em ordem de chave (a ordem não importa ao resultado). */
  private livingQueue: number[] = [];
  /** Quantas peças a paisagem viva refez desde o começo e o pior tempo de CPU de uma rodada, em ms (`window.__living`). */
  livingRebakes = 0;
  livingMaxMs = 0;
  /**
   * `around`: a peça que acabou de pousar. A camada dos detalhes vivos só pode mudar a até `TIER_RADIUS` casas dela (`tierReach`); sem
   * `around` (lote, reconstrução) confere todas.
   */
  private queueLiving(around?: Placed) {
    const cores = !coreBase && !!this.lib.coreMark;
    if (!this.board || (!this.vivaOn && !this.theme.details && !cores)) return;
    const near = around && new Set(tierReach(around.q, around.r).map(([q, r]) => hkey(q, r)));
    if (!this.vivaOn && !cores) {
      // Só a camada conta: basta olhar as casas ao alcance da peça nova (o que ainda espera na fila de uma jogada anterior fica).
      if (!near) this.livingQueue = [];
      for (const key of near ?? this.baked.keys()) {
        const rec = this.baked.get(key), p = rec && this.board.tiles.get(key);
        if (rec && p && this.context.vsigOf(null, 0, this.context.tierOf(p.q, p.r), p) !== rec.vsig && !this.livingQueue.includes(key)) this.livingQueue.push(key);
      }
      return;
    }
    // Com a Paisagem viva ou o marco do miolo, confere todas: o estágio e o marco mudam longe da peça nova (o marco pode trocar de peça
    // do outro lado da vila).
    this.livingQueue = [];
    const map = this.vivaOn ? this.context.stageMap() : null, coreMap = cores ? this.context.coreMap() : null;
    for (const [key, rec] of this.baked) {
      const s = map?.get(key) ?? null, p = this.board.tiles.get(key);
      if ((map && !s) || !p) continue;
      const tier = !near || near.has(key) ? this.context.tierOf(p.q, p.r) : parseInt(rec.vsig.slice(rec.vsig.lastIndexOf('|') + 1), 10);
      if (this.context.vsigOf(s, coreMap?.get(key) ?? 0, tier, p) !== rec.vsig) this.livingQueue.push(key);
    }
  }
  /** Refaz até `max` peças da fila enquanto não passar de `budget` ms (ou tudo, com `all`). Devolve se ainda resta. */
  private drainLiving(max: number, all = false, budget = Infinity): boolean {
    if (!this.livingQueue.length || !this.board) return false;
    const t0 = performance.now();
    let n = 0;
    while (this.livingQueue.length && (all || n === 0 || (n < max && performance.now() - t0 < budget))) {
      const key = this.livingQueue[0];
      // Tabuleiro que cresce: a peça espera a onda chegar a ela (a fila está em ordem de chegada).
      const at = this.growth.growAt.get(key);
      if (!all && at !== undefined && this.growth.growOk() && at > this.time) break;
      this.livingQueue.shift();
      this.growth.growAt.delete(key);
      this.growth.growing = !all && at !== undefined && this.growth.growOk() && !!this.growth.wave;
      const p = this.board.tiles.get(key);
      if (p && (all ? this.rebakeHill(p) : this.rebakeLive(p))) n++;
      this.growth.growing = false;
    }
    if (n) {
      this.flushPools();
      groundMap.flush();
      this.shadowClock = 0.25;
      this.livingRebakes += n;
      this.livingMaxMs = Math.max(this.livingMaxMs, performance.now() - t0);
    }
    return this.livingQueue.length > 0;
  }

  /**
   * Poça de luz de um kit que é luz por si (`Lib.lamp`: luz de rua, lanterna, lanterna de pedra, fogueira), com `m` já no mundo.
   * Devolve true quando o kit é um deles (com a luz do estudo; nas de antes vale o caminho antigo). O mapa do chão só soma, então
   * cada peça guarda as poças que já pintou: a peça refeita (camada dos detalhes, encosta) pinta só as luzes novas.
   */
  private lampPool(rec: BakedRec, d: Deco, m: THREE.Matrix4, seen?: Set<string>): boolean {
    const lamp = LUZ[this.luzPreset]?.night?.lamps && !this.luzesBase ? this.lib.lamp(d.key) : undefined;
    if (!lamp) return false;
    const x = m.elements[12], z = m.elements[14], id = `${d.key}:${Math.round(x * 200)},${Math.round(z * 200)}`;
    seen?.add(id);
    if (rec.lamps?.has(id)) return true;
    // Umas mais fortes que outras, pela posição (como as das casas).
    const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
    const pool = [x, z, lamp[0] * (0.85 + 0.3 * h), lamp[1] * Math.min(1.4, Math.max(0.7, m.getMaxScaleOnAxis()))] as const;
    (rec.lamps ??= new Map()).set(id, pool);
    this.lampPaint();
    groundMap.lantern(...pool);
    return true;
  }

  /**
   * A peça refeita pode ter mudado uma luz de lugar (a encosta ou a margem mudou com a vizinha, e a decoração em volta com ela):
   * a poça da luz que saiu é tirada do mapa do chão, senão ficava uma mancha de luz sem fonte.
   */
  private lampSweep(rec: BakedRec, seen: Set<string>) {
    if (!rec.lamps) return;
    for (const [id, pool] of rec.lamps) {
      if (seen.has(id)) continue;
      this.lampPaint();
      groundMap.unlantern(...pool);
      rec.lamps.delete(id);
    }
  }

  /** Antes de mexer numa poça fora do pouso: as pré-visualizações do fantasma saem (devolveriam o que guardaram por cima) e voltam no próximo quadro. */
  private lampPaint() {
    if (this.paintSig === '') return;
    groundMap.unpreview();
    seaMap.unpreview();
    this.paintSig = null;
  }

  /** A poça sai pela frente da casa no estudo da luz, e a sombra de contato fica centrada nela. */
  private houseLight(m: THREE.Matrix4): { lamp: GroundLight; shade: GroundLight } {
    const e = m.elements, x = e[12], z = e[14];
    const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
    const lamp: GroundLight = LUZ[this.luzPreset]?.night?.lamps ?
      [x + e[8] * LAMP_FRONT, z + e[10] * LAMP_FRONT, 0.4 + 0.3 * h, LAMP_SIGMA] : [x, z, 0.28 + 0.2 * h, groundMap.lanternSigma];
    return { lamp, shade: [x, z, 0.65, 0.13 * m.getMaxScaleOnAxis()] };
  }

  /** Refaz uma peça assentada se o perfil (o chão) ou o estágio da paisagem viva dela mudou. Devolve se refez. */
  private rebakeHill(p: Placed, restore?: { sig: string; vsig: string; changedWater: boolean; flow: number[]; widths: number[] }): boolean {
    const rec = this.baked.get(p.key);
    if (!rec || !this.board) return false;
    const sig = restore?.sig ?? (this.hillsOn || this.theme.wonder?.span || (this.theme.tulipFields && this.theme.crops.length > 1) ? this.context.hillSig(p.def, p) : rec.sig);
    const vsig = restore?.vsig ?? this.context.vivaSig(p.def, p);
    const oldWidths = this.widths.get(p.key) ?? [0, 0, 0, 0, 0, 0];
    const channelOn = p.edges.includes(T.Water);
    const nextWidths = restore?.widths ?? (channelOn ? this.context.widthsNow(p) : oldWidths);
    const channel = restore?.changedWater ?? (channelOn && this.context.channelChanged(p, nextWidths));
    // O marco do miolo que chega ou sai muda também o chão (a reserva dele empurra as casas, e a terra e as ruas sob elas vão junto).
    const ground = channel || sig !== rec.sig || coreOfSig(vsig) !== coreOfSig(rec.vsig);
    if (!ground && vsig === rec.vsig) return false;
    // A vizinha que subiu de estágio logo depois de uma jogada solta folhas e brilho: é onde a etiqueta dizia "N crescem".
    if (this.vivaOn && this.time < this.growFxUntil && p !== this.board.list[this.board.list.length - 1] && vsig.slice(0, vsig.indexOf('|')) !== rec.vsig.slice(0, rec.vsig.indexOf('|'))) {
      const { x, z } = hexToWorld(p.q, p.r);
      this.burst(x, z, 'sparkle', 8, 0.12);
      if (!this.reducedMotion) this.burst(x, z, 'dust', 3);
    }
    // A malha volta à forma final antes de ser refeita ou relida; a obra recomeça do mesmo ponto em `rebind`.
    const open = this.works.sites.get(p.key)?.lay;
    open?.finish();
    const oldFlow = this.flows.get(p.key) ?? [0, 0, 0, 0, 0, 0];
    const nextFlow = restore?.flow ?? (channelOn && this.pieceRelief && this.board.rules.springs ?
      this.context.waterOf().flow.get(p.key) ?? [0, 0, 0, 0, 0, 0] : oldFlow);
    const flow = flowBase(nextFlow, p.rot);
    const widths = flowBase(nextWidths, p.rot);
    const b = this.shaped(this.build(p.def, synBase(p.synergies, p.rot), flow, { center: p.index === 0, eraMark: p.eraMark, site: p.site, wonder: p.wonder, widths, eggs: this.eggKits.get(p.key), spring: p.spring, levels: this.context.levelsFor(p.q, p.r, p.rot, p.def), at: p }), p.q, p.r, p.rot);
    const m = tileMatrix(p.q, p.r, p.rot, this.heightOf(p.q, p.r));
    // A floração muda só o atributo do chão. O canal muda também o leito e a lâmina.
    if (!ground && b.tulipStage !== undefined && vsig[T.Field] !== rec.vsig[T.Field]) rec.chunk.setTulipStage(rec, b.tulipStage);
    if (ground) {
      rec.chunk.replaceGround(rec, b, m);
      // O leito e a água seguem o chão da peça (a encosta muda onde a linha d'água corta o chão), com a Paisagem viva ligada ou não (D52):
      // a reconstrução integral sempre desenha a água sobre o chão final.
      // Vale também para a água sem borda de rio: a água do arrozal segue a encosta do mesmo jeito.
      {
        const slot = this.waterSlots.get(p.key);
        if (slot) slot.chunk.replaceWater(slot, b, m);
        else if (b.water.length) this.waterSlots.set(p.key, { chunk: rec.chunk, ...rec.chunk.appendWater(b, m) });
      }
      if (channelOn && !restore) {
        this.widths.set(p.key, nextWidths);
        this.flows.set(p.key, nextFlow);
        if (channel && this.theme.floodplain) riverMap.add(b.water, m, this.theme.floodplain.reach);
        // A margem das vizinhas lê a largura desta peça (`nbWaterFor`): o canal que mudou longe da jogada também as refaz.
        if (channel && this.reliefSoft) {
          for (const [dq, dr] of DIRS) {
            const k = hkey(p.q + dq, p.r + dr);
            if (this.baked.has(k) && !this.hillQueue.includes(k)) this.hillQueue.push(k);
          }
        }
      }
      // A corredeira (espuma, soleira, névoa) é função das vizinhas: a peça refeita troca a dela na camada das quedas.
      this.falls.append(p.key, b, m);
      if (!restore) this.lampPaint();
      rec.paint = groundMap.add(b, m, this.waterColor, this.retainsGround);
      this.surfaces.set(p.key, b.hill);
      // O viaduto de paisagem assenta no chão das peças do vão: refeito no próximo passo.
      this.wonderLayer.markDirty(p.key);
      if (channel) {
        this.life.refreshRiver(p);
        this.syncHarbors(this.board);
      }
    }
    const keys = b.decos.map((d) => d.key);
    const site = this.works.sites.has(p.key), old = this.upkeep.sites.has(p.key);
    const grow = this.growth.noteBake(p.key, !!restore, rec.decos) && !site && !old;
    const born = new Set<number>();
    if (keys.length === rec.keys.length && keys.every((k, i) => k === rec.keys[i])) {
      // A decoração tem a mesma ordem e a mesma quantidade (o sorteio não depende da encosta): cada instância muda só de altura e escala.
      b.decos.forEach((d, k) => {
        const slot = rec.decos[k];
        if (!slot) return;
        decoMatrix(d, tmpM);
        tmpM.premultiply(m);
        if (grow) this.growth.growFrom(slot.pool, slot.i, d.key, this.growth.instMatrix(slot.pool, slot.i), tmpM, d.color);
        else slot.pool.set(slot.i, tmpM, d.color);
      });
    } else {
      // O estágio mudou o número de instâncias (copas a mais, celeiro): solta as vagas da peça e põe as novas (`Pool.add` reaproveita as soltas).
      // Quem anda (`Life`) não muda de estágio e não é refeito.
      const fresh = b.decos.map((d) => {
        if (d.transient || this.isProp(d.key) || d.anim === 'spin-z' || d.anim === 'spin-x' || d.anim === 'wander' || d.anim === 'chop' || d.anim === 'tend' || d.anim === 'carry' || d.anim === 'swim' || d.anim === 'bob' || d.anim === 'watch' || d.anim === 'scrub' || d.anim === 'cast' || d.anim === 'plant') return null;
        const pool = this.pool(this.isLod(d.key) && this.lodFlip++ % 2 ? `${d.key}~` : d.key, p.q, p.r);
        if (!pool) return null;
        decoMatrix(d, tmpM);
        tmpM.premultiply(m);
        return { d, pool, m: Float32Array.from(tmpM.elements), from: null as Float32Array | null };
      });
      // Tabuleiro que cresce: a instância nova que tem uma de antes no mesmo ponto e do mesmo kit (perto ou longe, com ou sem "~") parte
      // da forma dela; a que não tem nasce do pé; a de antes que ficou sem par encolhe e sai.
      const leaving = new Set<{ pool: Pool; i: number }>(), gone: Record<string, [number, number][]> = {};
      if (grow) {
        const at = (pool: Pool, e: ArrayLike<number>) => `${pool.tag.replace(/~$/, '')}|${e[12].toFixed(3)}|${e[14].toFixed(3)}`;
        const olds = new Map<string, { slot: { pool: Pool; i: number }; e: Float32Array }>();
        for (const slot of rec.decos) {
          if (!slot) continue;
          const e = this.growth.instMatrix(slot.pool, slot.i), k = at(slot.pool, e);
          if (olds.has(k)) leaving.add(slot);
          else olds.set(k, { slot, e });
        }
        for (const f of fresh) {
          const old = f && olds.get(at(f.pool, f.m));
          if (!f || !old) continue;
          f.from = old.e;
          olds.delete(at(f.pool, f.m));
        }
        for (const { slot } of olds.values()) leaving.add(slot);
        for (const slot of leaving) {
          const e = this.growth.instMatrix(slot.pool, slot.i), kind = slot.pool.tag.split(':')[0];
          (gone[kind] ??= []).push([e[12], e[14]]);
        }
      }
      for (const slot of rec.decos) {
        if (!slot) continue;
        if (leaving.has(slot)) this.growth.growOut(slot.pool, slot.i, this.growth.instMatrix(slot.pool, slot.i));
        else slot.pool.remove(slot.i);
      }
      rec.decos = fresh.map((f, k) => {
        if (!f) return null;
        tmpM.fromArray(f.m);
        const i = f.pool.add(tmpM, f.d.color);
        // O celeiro e a árvore que a peça ganhou agora são construído e muda, como os da peça nova. O que só mudou de lugar (a vizinha
        // empurra a casa uns centímetros) já estava pronto: troca na onda, sem virar canteiro.
        // A casa abre caminho para o marco do miolo e anda mais.
        const kind = f.d.key.split(':')[0], near = kind === 'wall' || kind === 'roof' ? 0.35 : 0.12;
        const moved = () => gone[kind]?.some(([x, z]) => Math.hypot(x - f.m[12], z - f.m[14]) < near);
        if (grow && !f.from && sitesLong && this.building && Works.waits(f.d.key) && !moved()) born.add(k);
        else if (grow) this.growth.growFrom(f.pool, i, f.d.key, f.from, tmpM, f.d.color);
        return { pool: f.pool, i };
      });
      rec.keys = keys;
    }
    this.walkGround(p, b);
    // Os enfeites parados da peça são reescritos na camada da região (a altura do chão ou a camada dos detalhes mudou).
    this.setProps(p, b, m);
    // A luz que chegou com a camada nova (a lanterna de pedra, a fogueira do pastor) ganha a poça dela; as que já tinham não repetem,
    // e a que mudou de lugar ou saiu leva a poça consigo (`lampSweep`).
    const lampsNow = new Set<string>();
    rec.houseLights = undefined;
    for (const d of b.decos) {
      if (d.transient || (!this.lib.lamp(d.key) && !(rec.paint && this.lib.lit(d.key)))) continue;
      decoMatrix(d, tmpM);
      tmpM.premultiply(m);
      if (!this.lampPool(rec, d, tmpM, lampsNow) && rec.paint) (rec.houseLights ??= []).push(this.houseLight(tmpM));
    }
    this.lampSweep(rec, lampsNow);
    // Bichos, aldeões, pás e peixes: se o conjunto (ou o lugar) mudou, os da peça são trocados (a `Life` não conhece a encosta).
    const mv = this.moversSig(b, m);
    if (restore || mv !== rec.moversSig) {
      this.life.dropOwner(p.key);
      this.life.owner = p.key;
      for (const d of b.decos) {
        if (d.transient) continue;
        decoMatrix(d, tmpM);
        tmpM.premultiply(m);
        this.addMover(d, m);
      }
      this.life.owner = undefined;
      rec.moversSig = mv;
    }
    // As chaminés seguem as casas de agora: o número delas pode ter mudado (a encosta muda onde a casa assenta), então a lista é refeita.
    this.setChimneys(p.key, b, m);
    if (site) this.works.rebind(p.key, b.decos, rec.decos, open ? this.layingOf(p, b, open.way) : null);
    if (old) this.upkeep.rebind(p.key, b.decos, rec.decos);
    else if (born.size) this.upkeep.begin(p.key, b.decos, rec.decos.map((sl, k) => (born.has(k) ? sl : null)), this.time, null, 'chegada');
    this.rebuilt = b;
    this.setBeam(p.key, b, m);
    this.ascents.setAscents(p, b, m);
    rec.sig = sig;
    rec.vsig = vsig;
    return true;
  }

  /**
   * Conferência de cena (testes e `window.__sceneSig`): o que cada peça assentada tem agora, em forma comparável com a de uma
   * reconstrução integral. Por peça: as decorações estáticas (kit sem o "~", matriz e cor arredondadas, sem ordem), o chão
   * (triângulos com área e somas), as chaminés (emissores de fumaça), a corredeira (lâmina, espuma e quedas, as origens da névoa) e a
   * soma dos lotes (instâncias vivas que nenhuma peça reclama são "órfãs"). `pending` diz se ainda há peça caindo ou na fila.
   */
  pending() {
    return { drops: this.drops.length, queue: this.livingQueue.length + this.hillQueue.length + this.trackQueue.length + this.growth.grows.length + this.works.sites.size + this.upkeep.sites.size + (this.shownLevel === this.nextLevel ? 0 : 1) };
  }

  sceneSig() {
    this.streetHouses.restore();
    this.streetThings.reset();
    this.trees.unlendAll();
    this.falls.flush();
    const r = (v: number) => (Math.round(v * 1000) / 1000 || 0).toFixed(3);
    const pieces: Record<string, { decos: string[]; ground: string; water: string | null; wf: string; smoke: string[]; falls: unknown }> = {};
    let claimed = 0;
    for (const [key, rec] of this.baked) {
      const decos: string[] = [];
      for (const slot of rec.decos) {
        if (!slot) continue;
        decos.push(`${slot.pool.tag}@${slot.pool.fingerprint(slot.i)}`);
        claimed++;
      }
      // Os enfeites parados da peça, na camada da região (mesma forma dos lotes: kit, matriz e cor).
      const pc = this.board?.tiles.get(key);
      if (pc) decos.push(...(this.propLayers.get(propRegion(pc.q, pc.r))?.digest(key) ?? []));
      const smoke: string[] = [];
      const ch = this.chimMap.get(key) ?? [];
      for (let i = 0; i < ch.length; i += 4) smoke.push([ch[i], ch[i + 1], ch[i + 2], ch[i + 3]].map(r).join(','));
      const p = this.board?.tiles.get(key);
      const water = this.waterSlots.get(key);
      pieces[p ? `${p.q},${p.r}` : String(key)] = {
        decos: decos.sort(), ground: rec.chunk.groundDigest(rec.gStart, rec.gCount),
        // Uma faixa esvaziada (a encosta cobriu a água) vale o mesmo que nenhuma: a reconstrução nem cria a faixa.
        water: water ? (d => (d.startsWith('0:') ? null : d))(water.chunk.waterDigest(water.start, water.count)) : null,
        wf: `${(this.widths.get(key) ?? []).map(r).join(',')}|${(this.flows.get(key) ?? []).join(',')}`,
        smoke: smoke.sort(), falls: this.falls.digest(key),
      };
    }
    let live = 0;
    for (const pool of this.pools.values()) live += pool.live;
    return { pieces, settled: this.baked.size, pending: this.pending(), orphans: live - claimed, smokeTotal: this.chimneys.length / CHIM, mistTotal: this.falls.spots.length, life: this.life.staticCounts() };
  }

  /**
   * Pacote `?arte=poco` (A1): as casas vazias fechadas (`enclosedCells`, pelo tabuleiro de agora) vão para o `wellMap`, que o mar
   * desenha como lagoa rasa e calma. No entorno seco o poço continua chão, com a sombra de contato mais leve (`wellFoot`).
   */
  private updateWells(board: Board) {
    const holes: { x: number; z: number }[] = [];
    if (ARTE_ON.has('poco')) for (const [q, r] of enclosedCells(board.list)) {
      const w = hexToWorld(q, r);
      holes.push(this.fl(w.x, w.z));
    }
    wellMap.set(holes);
  }

  updateFrontier(board: Board, snap = false) {
    this.board = board;
    // A cordilheira recua do tabuleiro que cresce: aos poucos numa jogada, de uma vez no mapa montado em lote.
    if (this.range.on) this.range.sync(this.reliefSeed, board.list, this.voidMesh.position.y, snap);
    let i = 0;
    let maxR = 3;
    for (const k of board.frontier) {
      const [q, r] = unkey(k);
      const { x, z } = hexToWorld(q, r);
      maxR = Math.max(maxR, Math.hypot(x, z));
      if (i >= 512) continue;
      const f = this.fl(x, z);
      this.slots.setMatrixAt(i++, tmpM.makeTranslation(f.x, 0, f.z));
    }
    this.slotCount = i;
    this.slots.count = i;
    this.slots.instanceMatrix.needsUpdate = true;
    this.voidGoal = maxR + 1;
    if (arteBuild.compiled) this.updateWells(board);
    // A5: o círculo da ilha, para o foco que a acompanha (no fluido, os centros deslocados).
    if (snap) this.isleBand.snap = true;
    const cell = (q: number, r: number) => {
      const w = hexToWorld(q, r);
      return this.fl(w.x, w.z);
    };
    this.boardCells = board.list.map((p) => cell(p.q, p.r));
    this.isle = islandCircle(this.boardCells);
    for (const k of board.frontier) this.boardCells.push(cell(...unkey(k)));
    if (this.maquete && this.mini.base) {
      // Base de maquete: o círculo que envolve as casas da fronteira (centro da caixa delas; a ilha raramente cresce em volta da origem).
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      const pts: { x: number; z: number }[] = [];
      for (const k of board.frontier) {
        const [q, r] = unkey(k);
        const w = hexToWorld(q, r);
        const f = this.fl(w.x, w.z);
        pts.push(f);
        x0 = Math.min(x0, f.x); x1 = Math.max(x1, f.x); z0 = Math.min(z0, f.z); z1 = Math.max(z1, f.z);
      }
      if (pts.length) {
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        let rad = 3;
        for (const p of pts) rad = Math.max(rad, Math.hypot(p.x - cx, p.z - cz));
        this.miniGoal.set(cx, cz, rad + 1 + MAQUETE_MARGIN);
      }
    }
    this.updateStamps(board);
    this.rig.bounds = maxR;
  }

  /** Casas (vazias) onde a peça da vez ganharia pontos de influência. */
  setInfluence(cells: readonly (readonly [number, number])[]) {
    let i = 0;
    for (const [q, r] of cells) {
      if (i >= 256) break;
      const { x, z } = hexToWorld(q, r);
      const f = this.fl(x, z);
      this.infl.setMatrixAt(i++, tmpM.makeTranslation(f.x, 0, f.z));
    }
    this.infl.count = i;
    this.infl.instanceMatrix.needsUpdate = true;
  }

  /** O batedor sai do Centro na direção do sítio mais perto, olha da beira da peça e volta. */
  scout(board: Board) {
    let best: { x: number; z: number } | null = null;
    for (const st of board.sites) {
      if (st.found) continue;
      const w = hexToWorld(st.q, st.r);
      if (!best || Math.hypot(w.x, w.z) < Math.hypot(best.x, best.z)) best = w;
    }
    if (!best) return;
    const l = Math.hypot(best.x, best.z) || 1;
    const ux = best.x / l, uz = best.z / l;
    this.life.scout(ux * 0.3, uz * 0.3, ux * 0.72, uz * 0.72);
  }

  private updateStamps(board: Board) {
    const left = board.sites.filter((s) => !s.found);
    // Nascentes escondidas que uma peça de água acabou de revelar (a marca some quando uma peça pousa em cima).
    const springs = board.revealedSprings();
    const sig = left.map((s) => `${s.q},${s.r},${s.kind}`).join('|') + '#' + board.posts.map((p) => `${p.q},${p.r}`).join('|') + '#' + springs.map((s) => `${s.q},${s.r}`).join('|');
    if (sig === this.stampSig) return;
    this.stampSig = sig;
    const geos = left.map((s) => {
      const { x, z } = this.flq(s.q, s.r);
      // Cada carimbo um pouco torto, como batido à mão (sem sorteio: vem da posição).
      return stampGeometry(s.kind).rotateY(Math.sin(s.q * 12.9898 + s.r * 78.233) * 0.25).translate(x, 0, z);
    });
    for (const sp of springs) {
      const { x, z } = this.flq(sp.q, sp.r);
      geos.push(stampGeometry('spring').scale(1.35, 1, 1.35).rotateY(Math.sin(sp.q * 12.9898 + sp.r * 78.233) * 0.25).translate(x, 0, z));
    }
    for (const p of board.posts) {
      const { x, z } = this.flq(p.q, p.r);
      geos.push(postStampGeometry().rotateY(0.2).translate(x, 0, z));
    }
    this.stamps.geometry.dispose();
    this.stamps.geometry = geos.length ? mergeGeometries(geos)! : new THREE.BufferGeometry();
    this.stamped = geos.length > 0;
  }

  /** Coloca com animação: a peça assenta, levanta poeira e depois é "cozida" no bloco. */
  placeAnimated(p: Placed) {
    // A peça pousa e as vizinhas mudam: os fantasmas guardados da peça anterior não valem mais.
    this.ghostLayer.forget();
    const syn = synBase(p.synergies, p.rot);
    const flow = this.settleFlow(p);
    const widths = this.vivaOn ? flowBase(this.context.widthsAt(p.q, p.r, p.def, p.rot), p.rot) : this.settleWidths(p);
    // Ovos de peça desta jogada: o kit entra na peça; o resto (evento, céu, som) dispara quando ela assenta.
    if (this.board) this.eggLayer.feed(this.board.list, p.index + 1, true);
    const eggs = this.eggKits.get(p.key);
    const lvs = this.context.levelsFor(p.q, p.r, p.rot, p.def);
    const hillSig = this.context.hillSig(p.def, p);
    const sig = `${p.spring ? 's' : ''}${synSig(syn)}|${flow.join('')}|${widths.join(',')}|${p.eraMark ?? ''}|${p.site ?? ''}|${p.wonder ? 'w' : ''}|${eggs?.map((e) => (e.kit ? `${e.kit}${e.trail ?? ''}` : e.boat ? 'barco' : `${e.life?.animal}${e.life?.n}`)).join('+') ?? ''}|${levelSig(lvs)}|${hillSig}|${this.context.vivaSig(p.def, p)}`;
    let live: LiveTile;
    const ly = this.heightOf(p.q, p.r);
    let y0 = ly + 1.2;
    const reused = this.ghostLayer.take(p, sig);
    if (reused) {
      live = reused;
      y0 = live.group.position.y;
    } else {
      live = new LiveTile(p.def, this.shaped(this.build(p.def, syn, flow, { eraMark: p.eraMark, site: p.site, wonder: p.wonder, widths, eggs, spring: p.spring, levels: lvs, at: p }), p.q, p.r, p.rot), sig, this.lib, this.quality !== 'low');
      this.scene.add(live.group);
      this.dropGhost();
    }
    live.inner.rotation.y = (-p.rot * Math.PI) / 3;
    const { x, z } = hexToWorld(p.q, p.r);
    live.group.position.set(x, y0, z);
    this.ghostLayer.hideMarks();
    this.drops.push({ live, placed: p, t: 0, y0, ly, landed: false, hold: live.has(BUILDS) && !this.building ? SCAFFOLD_DOWN + 0.3 : 0.55, cleared: false, sig: hillSig, vsig: this.context.vivaSig(p.def, p), widths, seen: 0 });
  }

  /** Depuração: leva as peças caindo ao instante `t` (segundos de queda; o `tick` com `timeScale` 0 só reavalia a pose). */
  seekDrops(t: number) {
    if (!this.drops.length) this.works.finish(), this.upkeep.finish(), this.flushPools();
    for (const d of this.drops) d.t = t;
    return this.drops.length;
  }

  /**
   * Terra contínua: o fantasma e as peças caindo entram no mapa do chão (o campo de terreno, a cobertura, o relevo e o mar) como se já
   * tivessem assentado, então o chão delas e o das vizinhas leem a mesma paisagem de depois do pouso e nada salta quando a peça vira bloco.
   * Só refaz quando o conjunto de peças vivas muda (trocar de casa, girar, soltar, pousar), não a cada quadro.
   */
  private restamp() {
    const live: { l: LiveTile; q: number; r: number; rot: number; skirt: number }[] = [];
    if (this.warp && this.ghostTrue) {
      for (const d of this.drops) live.push({ l: d.live, q: d.placed.q, r: d.placed.r, rot: d.placed.rot, skirt: this.skirtOf(d.placed.heights) });
      // O fantasma só ganha o campo quando para numa casa (~120 ms): pintar os mapas reenvia ~13 MB à GPU, e uma varredura rápida do mouse não pode disparar isso a cada casa.
      const g = this.ghostLayer;
      if (g.ghost?.group.visible && g.ghostCell && performance.now() - g.ghostSince >= GhostLayer.SETTLE_MS) live.push({ l: g.ghost, ...g.ghostCell });
    }
    const sig = live.map((v) => `${v.l.id}@${v.q},${v.r}`).join('|');
    if (sig === this.paintSig) return;
    this.paintSig = sig;
    if (live.length) this.stampRuns++;
    const t0 = performance.now();
    groundMap.unpreview();
    seaMap.unpreview();
    for (const v of live) {
      groundMap.preview(v.l.build, tileMatrix(v.q, v.r, v.rot, this.heightOf(v.q, v.r)), this.waterColor);
      seaMap.preview(v.q, v.r, v.skirt, this.unwarp);
    }
    this.stampMs = performance.now() - t0;
  }
  /** Depuração (`window.__ghostCost`): ms da última pré-visualização no mapa e da última montagem do fantasma. */
  stampMs = 0;
  /** Quantas vezes o fantasma ou uma queda foi pintado nos mapas (cada uma reenvia as texturas à GPU). */
  stampRuns = 0;
  /** Depuração: roda a pintura agora, sem esperar o quadro (varredura do mouse mais rápida que o desenho por software). */
  restampNow() {
    this.restamp();
  }

  /** Margem que a saia de uma peça alta dá à areia e à espuma do mar (a mesma do `bake`). */
  private skirtOf(heights: readonly number[] | undefined) {
    if (this.context.flatDraw) return 0.4 * skirtWidth(0);
    return this.pieceRelief && heights ? 0.4 * skirtWidth(Math.max(...heights)) : 0;
  }

  /** Coloca várias peças de uma vez, sem animação (modo automático / teste de carga). */
  placeInstant(list: Placed[], board: Board) {
    this.board = board;
    const affected = new Set<Placed>();
    this.updateBays(new Set([...this.bays.keys(), ...board.frontier]), (q, r) => board.tiles.has(hkey(q, r)), affected);
    this.eggLayer.feed(board.list);
    for (const p of list) this.bake(p, this.buildPlaced(p), false);
    // As peças que já estavam no mapa e encostam nas novas mudam de encosta.
    const fresh = new Set(list);
    for (const p of list) for (const [dq, dr] of DIRS) {
      const nb = board.get(p.q + dq, p.r + dr);
      if (nb) affected.add(nb);
    }
    for (const p of list) for (const nb of this.context.channelNeighbors(p, board)) affected.add(nb);
    for (const tile of affected) if (!fresh.has(tile)) this.rebakeHill(tile);
    // Paisagem viva: as peças antigas cujo estágio mudou com o lote (vizinhas e manchas da Terra) são refeitas já, sem fila.
    this.queueLiving();
    this.drainLiving(0, true);
    this.queueTow();
    this.queueTrack();
    this.drainHills(0, true);
    this.layTrack(true);
    this.syncHarbors(board);
    this.flushPools();
    groundMap.flush();
    this.updateFrontier(board, true);
    this.life.sync(board);
    this.fireflies.sync(board);
    this.syncWonder(board, false);
    // Sem animação não há `levelUp`: o lote termina no nível do placar, então o Centro, as casas e a praça vão para ele
    // (antes ficavam na primeira era, com o placar na terceira).
    if (board.level !== this.nextLevel) {
      this.centerAnim = -1;
      this.nextLevel = board.level;
      this.showLevel(board.level, false);
      this.drainHills(0, true);
      this.flushPools();
    }
  }

  // ---------------------------------------------------------------- easter eggs

  /** Um ovo disparou numa jogada ao vivo (ou pelo relógio): o jogo mostra o aviso e toca os sons. */
  onEgg?: (egg: EggSpec, sounds: ('sinos' | 'brilho' | 'coro')[], announce: boolean) => void;
  /** Os segredos moram em `eggLayer.ts`; o que eles leem do mundo chega por este `EggHost`. */
  private readonly eggLayer = new EggLayer(this.eggHost());
  private eggHost(): EggHost {
    const w = this;
    return {
      get theme() { return w.theme; },
      get life() { return w.life; },
      get reducedMotion() { return w.reducedMotion; },
      get flatDraw() { return w.context.flatDraw; },
      get levelsEnabled() { return w.levelsEnabled; },
      levelOf: (q, r) => w.levelOf(q, r),
      burst: (x, z, kind, n, y, lift) => w.burst(x, z, kind, n, y, lift),
      halo: (x, z, strength) => w.halo(x, z, strength),
      applySky: () => w.skyDriver.applySky(),
      queueSluice: (x, z, t) => { w.sluiceFx.push({ x, z, t }); },
      onEgg: (egg, sounds, announce) => w.onEgg?.(egg, sounds, announce),
    };
  }

  /** Kits de ovo por peça (chave da peça): decididos pela partida, então o replay os reconstrói. */
  private get eggKits() {
    return this.eggLayer.kits;
  }

  /** A casa em que o ovo apareceu nesta partida, ou null (ovo de relógio, ou ainda não aconteceu). */
  eggSpot(id: string): { q: number; r: number } | null {
    return this.eggLayer.spot(id);
  }

  private eggClear() {
    this.eggLayer.clear();
    this.ascents.resetPlayed();
    this.sluiceFx.length = 0;
    U.sluice.value.w = 0;
  }

  /** Executa os efeitos visuais de um ovo (evento e céu) em (x, z) e entrega os sons ao jogo. Só cosmético. */
  playEgg(egg: EggSpec, x: number, z: number, announce = true, tile?: Placed) {
    this.eggLayer.play(egg, x, z, announce, tile);
  }

  /** Tom de céu por cima da hora do dia; `seconds` 0 segura até `clearEggSky`. */
  setEggSky(tint: string, strength: number, seconds: number, aurora = 0) {
    this.eggLayer.setSky(tint, strength, seconds, aurora);
  }

  clearEggSky() {
    this.eggLayer.clearSky();
  }

  // ---------------------------------------------------------------- comportas

  /**
   * A peça pousou com comportas (`Theme.sluice`) abertas para vizinhas em outro platô: brilho na comporta logo e, quando a água já desceu,
   * a onda do chão e o brilho na aba de baixo (a onda do pouso vem antes). Cosmético, pelo tempo do mundo; vale para toda comporta nova.
   */
  /** Capturas: toca o efeito da comporta da peça em (q, r) como se a água tivesse chegado há `age` segundos (sem o atraso do pouso). */
  sluiceAt(q: number, r: number, age = 0) {
    const p = this.board?.get(q, r);
    if (!p) return false;
    this.playSluice(p);
    U.sluice.value.z = this.time - age;
    return U.sluice.value.w > 0;
  }

  private playSluice(tile: Placed) {
    if (this.reducedMotion || !this.board) return;
    const sl = this.context.sluiceFor(tile.def, tile, this.board);
    if (!sl) return;
    // Onde os degraus do arrozal atravessam a divisa não há comporta: nem brilho nem onda.
    const steps = this.context.hillFor(tile.def, tile).steps;
    const c = hexToWorld(tile.q, tile.r);
    let lit = false;
    for (let i = 0; i < 6; i++) {
      if (!sl[i] || (steps && steps.edges[i] > STEP_SEAM)) continue;
      const w = (i + tile.rot) % 6, n = hexToWorld(tile.q + DIRS[w][0], tile.r + DIRS[w][1]);
      const ux = n.x - c.x, uz = n.z - c.z, l = Math.hypot(ux, uz) || 1, sg = sl[i] > 0 ? 1 : -1;
      const mx = (c.x + n.x) / 2, mz = (c.z + n.z) / 2;
      this.burst(mx - (sg * ux * 0.04) / l, mz - (sg * uz * 0.04) / l, 'sparkle', 18, 0.05);
      // O espelho do arrozal de baixo acende da comporta para fora, a partir de quando a água chega lá (0,45 s depois do pouso). Há uma
      // onda só por vez (um uniforme): numa peça com duas comportas, vale a primeira.
      if (!lit) {
        lit = true;
        U.sluice.value.set(mx, mz, this.time + 0.45, 1);
        U.sluiceDir.value.set((sg * ux) / l, (sg * uz) / l);
      }
      this.sluiceFx.push({ x: mx + (sg * ux * 0.1) / l, z: mz + (sg * uz * 0.1) / l, t: 1.1 });
    }
  }

  /** Ondas da comporta ainda por vir (segundos de mundo até a água chegar à aba de baixo). */
  private sluiceFx: { x: number; z: number; t: number }[] = [];
  private tickSluiceFx(dt: number) {
    for (let k = this.sluiceFx.length - 1; k >= 0; k--) {
      const f = this.sluiceFx[k];
      if ((f.t -= dt) > 0) continue;
      this.sluiceFx.splice(k, 1);
      this.ripple(f.x, f.z, 0.8);
      this.burst(f.x, f.z, 'sparkle', 14, 0.03);
    }
  }

  // ---------------------------------------------------------------- fantasma

  /** O fantasma, as vizinhas que ele muda, o anel e as marcas de borda moram em `ghostLayer.ts`; o que eles leem daqui chega por este host. */
  private readonly ghostLayer = new GhostLayer(this.ghostHost());
  private ghostHost(): GhostHost {
    const w = this;
    return {
      get theme() { return w.theme; },
      get scene() { return w.scene; },
      get board() { return w.board; },
      get lib() { return w.lib; },
      get quality() { return w.quality; },
      get rig() { return w.rig; },
      get preview() { return w.preview; },
      get time() { return w.time; },
      get reducedMotion() { return w.reducedMotion; },
      get showSlots() { return w.showSlots; },
      get hoverLight() { return w.hoverLight; },
      get warp() { return w.warp; },
      get hillsOn() { return w.hillsOn; },
      get vivaOn() { return w.vivaOn; },
      get pieceRelief() { return w.pieceRelief; },
      levelsFor: (q, r, rot, def) => w.context.levelsFor(q, r, rot, def),
      flowAt: (q, r, edges, own, idx, spring) => w.context.flowAt(q, r, edges, own, idx, spring),
      hillSig: (def, at) => w.context.hillSig(def, at),
      hillFor: (def, at, board) => w.context.hillFor(def, at, board),
      widthsAt: (q, r, def, rot, board, viva) => w.context.widthsAt(q, r, def, rot, board, viva),
      channelNeighbors: (p, board) => w.context.channelNeighbors(p, board),
      stageMap: () => w.context.stageMap(),
      stagesAt: (def, at) => w.context.stagesAt(def, at),
      vivaSig: (def, at) => w.context.vivaSig(def, at),
      build: (def, synergies, flow, extra) => w.build(def, synergies, flow, extra),
      shaped: (b, q, r, rot) => w.shaped(b, q, r, rot),
      skirtOf: (heights) => w.skirtOf(heights),
      fl: (x, z) => w.fl(x, z),
      heightOf: (q, r) => w.heightOf(q, r),
      riseAt: (x, z) => w.riseAt(x, z),
      clearTerraView: () => w.setTerraView(null),
    };
  }

  setGhost(def: TileDef, rot: number, angle: number, q: number, r: number, check: Check) {
    this.ghostLayer.setGhost(def, rot, angle, q, r, check);
  }

  clearGhost() {
    this.ghostLayer.clearGhost();
  }

  dropGhost() {
    this.ghostLayer.dropGhost();
  }

  /** Quantas peças sobem, crescem e fazem ambos na prévia desenhada (depuração: `window.__nbPreview`). */
  get nbInfo() {
    return this.ghostLayer.nbInfo;
  }

  /** Depuração (`window.__ghostCost`): ms da última montagem do fantasma. */
  get ghostMs() {
    return this.ghostLayer.ghostMs;
  }

  /** Terra contínua: a vista da jogada do fantasma (de `Game.terraView`), ou null. O contorno e o pouso moram em `terraTrace.ts`. */
  setTerraView(view: TerraView | null, q = 0, r = 0, rot = 0) {
    this.terraTrace.setTerraView(view, q, r, rot);
  }

  /** Depuração (`window.__trace`): o fantasma da paisagem (quer, mostra, tempo parado) e o que a malha tem. */
  traceInfo() {
    return this.terraTrace.traceInfo();
  }

  /** Opção: o contorno do grupo de uma missão (de `Board.groupView`) no chão, por 8 s. */
  showQuestTrace(view: PatchView) {
    this.terraTrace.showQuestTrace(view);
  }

  /** Depuração (`window.__pouso(idade)`): o pouso que fecha uma mancha na idade dada (s), sem esperar o relógio. */
  seekLand(age: number) {
    return this.terraTrace.seekLand(age);
  }

  // ---------------------------------------------------------------- efeitos

  /** Os efeitos da jogada e as partículas do mundo moram em `placeEffects.ts`; o que eles leem daqui chega por este host. */
  private readonly effects = new PlaceEffects(this.effectsHost());
  private effectsHost(): PlaceEffectsHost {
    const w = this;
    return {
      get theme() { return w.theme; },
      get scene() { return w.scene; },
      get board() { return w.board; },
      get reducedMotion() { return w.reducedMotion; },
      get sprites() { return w.sprites; },
      get life() { return w.life; },
      get harbors() { return w.harbors; },
      get falls() { return w.falls; },
      get rig() { return w.rig; },
      get lib() { return w.lib; },
      get waterColor() { return w.waterColor; },
      get chimneys() { return w.chimneys; },
      get hillQueue() { return w.hillQueue; },
      get waterSlots() { return w.waterSlots; },
      get soil() { return w.soil; },
      wholeWater: (key, read) => w.wholeWater(key, read),
      heightAt: (x, z) => w.heightAt(x, z),
      riseAt: (x, z) => w.riseAt(x, z),
      fl: (x, z) => w.fl(x, z),
      ripple: (x, z, strength) => w.ripple(x, z, strength),
      levelUp: (level) => w.levelUp(level),
      landClosed: (views) => w.terraTrace.landClosed(views),
    };
  }

  /** Anel dourado que sai das bordas da peça e se apaga. */
  halo(x: number, z: number, strength = 1) {
    this.effects.halo(x, z, strength);
  }

  /** Bando de pássaros que levanta voo do lugar (marcos da partida). */
  flushBirds(x: number, z: number) {
    this.effects.flushBirds(x, z);
  }

  burst(x: number, z: number, kind: 'dust' | 'sparkle', n: number, y = 0, lift = 0, r?: number) {
    this.effects.burst(x, z, kind, n, y, lift, r);
  }

  /** A poeira no foco da câmera (gancho `__poeira`); devolve a cor dela. */
  raiseDust(kind: 'pouso' | 'obra' | 'roda', age?: number) {
    const { x, z } = this.rig.target, y = this.heightAt(x, z) + this.riseAt(x, z);
    if (age !== undefined) this.sprites.clear();
    if (kind === 'roda') {
      for (let i = 0; i < 10; i++) {
        this.life.onDust(x + (i - 5) * 0.06, y, z, 1);
        this.sprites.update(0.15);
      }
    } else if (kind === 'obra') {
      // A casa mais perto do foco, com o pó do fim da obra dela; as de perto voltam ao lote delas, como na virada de era.
      this.streetHouses.reset();
      let best = Infinity, dust = () => {};
      for (const [id, pool] of this.pools) {
        if (!poolKey(id).startsWith('wall:')) continue;
        const a = pool.mesh.instanceMatrix.array;
        for (let i = 0; i < pool.count; i++) {
          const d = Math.hypot(a[i * 16 + 12] - x, a[i * 16 + 14] - z);
          if (d < best) (best = d), (dust = () => this.houseDust(pool.mesh.geometry, a, i, soilDust ? 10 : 5));
        }
      }
      dust();
    } else if (soilDust) this.landingDust(x, z);
    else this.sprites.dustRing(x, z, tc(this.theme.smoke), 30, y);
    if (age !== undefined) {
      this.timeScale = 0;
      for (let t = 0; t < age; t += 0.05) this.sprites.update(0.05);
    }
    return this.soil(x, z)?.getHexString() ?? null;
  }

  /** Pó em volta da casa `i` de um lote: sai do pé da parede (metade da diagonal dela), não de dentro. */
  private houseDust(geo: THREE.BufferGeometry, a: ArrayLike<number>, i: number, n = 5) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    const { min, max } = geo.boundingBox!, o = i * 16;
    this.burst(a[o + 12], a[o + 14], 'dust', n, 0, 0, (Math.hypot(max.x - min.x, max.z - min.z) / 2) * Math.hypot(a[o], a[o + 2]));
  }

  /** O anel de pó do pouso; `falling` é a peça que toca o chão, ainda fora das assentadas. */
  private landingDust(x: number, z: number, falling?: { key: number; hill?: HillSurface }) {
    this.sprites.soilPuff(x, z, this.soil, (px, pz) => this.heightAt(px, pz) + this.context.riseAt(px, pz, falling), 30, 0.92, true);
  }

  /** A cor do pó que sai deste ponto: a do chão dele, neve solta onde há neve, e nada na água nem no barro. */
  private readonly soil: Soil = (x, z) => {
    if (this.skyDriver.mudAt(x, z) > 0.25) return null;
    const [ux, uz] = this.warp ? this.warp.inverse(x, z) : [x, z], [q, r] = worldToHex(ux, uz), p = this.board?.get(q, r), at = hexToWorld(q, r);
    return dustAt(this.theme, p ? p.edges[sectorOf(ux - at.x, uz - at.z)] : null, Math.max(U.snow.value, this.skyDriver.whiteAt(x, z)));
  };

  /** Distância (no plano) de (x, z) à cachoeira mais próxima; Infinity se o mapa não tem nenhuma. */
  nearestFall(x: number, z: number): number {
    return this.effects.nearestFall(x, z);
  }

  /**
   * Efeitos de uma jogada no mapa: brilhos do encaixe perfeito, do marco da era, das peças
   * cercadas, das missões e dos sítios, e a festa da nova era (o Centro muda de forma e a onda
   * dourada corre). O jogo e o vídeo usam os mesmos. Com a peça ainda no ar, saem no contato dela com o chão (`landing.ts`).
   */
  placeFx(res: PlaceResult) {
    // A peça ainda cai: os efeitos esperam o contato (`tick`), para som e imagem saírem no mesmo quadro.
    const d = fxAtContact(landing) ? this.drops.find((o) => o.placed === res.placed && !o.landed) : undefined;
    if (d) d.fx = res;
    else this.contact(res, 0);
  }

  /** O instante do contato com o chão: os efeitos da jogada e o aviso ao jogo (som). `t` é o instante da queda, para a depuração. */
  private contact(res: PlaceResult, t: number) {
    this.effects.moveFx(res);
    const { x, z } = hexToWorld(res.placed.q, res.placed.r);
    this.life.notice(res.placed, x, z, !this.reducedMotion && (res.perfect || res.eraUp !== null || res.site !== null || res.closed.length > 0 || res.questsDone.length > 0 || !!res.wonder?.done));
    this.contacts.push({ key: res.placed.key, t });
    if (this.contacts.length > 64) this.contacts.shift();
    this.onContact?.(res);
  }

  /**
   * Efeitos que esperavam o contato de peças que um desfazer ou uma reconstrução tiraram do ar antes de tocar o chão. Saem as das
   * peças que continuam no tabuleiro (a reconstrução sem troca de partida); as da jogada desfeita não saem: ela não existe mais.
   */
  private takePending(board: Board) {
    const out: PlaceResult[] = [];
    if (this.board?.seed !== board.seed) return out;
    for (const d of this.drops) {
      const p = d.fx?.placed, same = p && board.list[p.index];
      if (same && !d.landed && same.key === p.key && same.rot === p.rot && same.def.seed === p.def.seed) out.push(d.fx!);
    }
    return out;
  }

  // ---------------------------------------------------------------- utilidades

  /** Quem a câmera acompanha, e o ponto em que ela o deixou: outro no lugar é gesto de quem joga, jogada ou botão, e ela solta. */
  private followed: { at: () => THREE.Vector3 | null; x: number; z: number } | null = null;

  /** A figura (gente, rebanho, barco, veículo) desenhada mais perto do ponto da tela, a até `reach` pixels. */
  figureAt(clientX: number, clientY: number, reach: number) {
    const rect = this.canvas.getBoundingClientRect(), v = new THREE.Vector3();
    return this.life.nearest((x, y, z) => {
      v.set(x, y, z).project(this.camera);
      return v.z > 1 ? Infinity : Math.hypot(((v.x + 1) / 2) * rect.width + rect.left - clientX, ((1 - v.y) / 2) * rect.height + rect.top - clientY);
    }, reach);
  }

  /** A câmera chega perto da figura e anda com ela; null solta. */
  follow(who: { at: () => THREE.Vector3 | null } | null) {
    this.followed = who && { at: who.at, x: this.rig.goal.x, z: this.rig.goal.z };
    if (who) this.rig.goalDist = Math.min(this.rig.goalDist, FOLLOW_DIST);
  }

  /** A câmera anda com alguém? */
  get following() {
    return !!this.followed;
  }

  private stepFollow() {
    const f = this.followed, { goal } = this.rig;
    if (!f) return;
    const p = goal.x === f.x && goal.z === f.z ? f.at() : null;
    if (!p) return void (this.followed = null);
    goal.x = f.x = p.x;
    goal.z = f.z = p.z;
  }

  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private pickPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  /** Altura de foco da câmera, suavizada (a da casa sob o alvo). */
  private focusY = 0;
  private focusGoalY?: number;
  private ndc = new THREE.Vector2();
  private groundHit = new THREE.Vector3();

  groundPoint(clientX: number, clientY: number, out = new THREE.Vector3()) {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    return this.ray.ray.intersectPlane(this.plane, out);
  }

  /**
   * A casa sob o ponteiro, com relevo: testa o plano do topo de cada nível, do mais alto ao chão, e fica com a primeira
   * casa que alcança esse nível (se o raio entra pela parede de um platô, é a casa dele).
   */
  pickHex(clientX: number, clientY: number): [number, number] | null {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    for (let l = this.context.flatDraw ? 0 : this.reliefMax; l >= 0; l--) {
      this.pickPlane.constant = -l * LEVEL_STEP;
      const hit = this.ray.ray.intersectPlane(this.pickPlane, this.groundHit);
      if (!hit) continue;
      const [wx, wz] = this.warp ? this.warp.inverse(hit.x, hit.z) : [hit.x, hit.z];
      const [q, r] = worldToHex(wx, wz);
      if (l === 0) return [q, r];
      if (this.pieceRelief) {
        if (this.board?.get(q, r) ? this.context.topOf(q, r) >= l : l <= this.handLevel) return [q, r];
      } else if (this.levelOf(q, r) >= l) return [q, r];
    }
    return null;
  }

  /**
   * Os 4 cantos da tela no chão (y = 0): esquerda e direita de baixo, depois as de cima.
   * Um raio que sobe para o céu para no horizonte, e um ponto longe demais fica preso a
   * `maxDist` da câmera, para o trapézio do minimapa não virar uma linha infinita.
   */
  viewOnGround(maxDist = 160): ({ x: number; z: number } | null)[] {
    const cam = this.camera.position;
    const hitAt = (nx: number, ny: number) => {
      this.ndc.set(nx, ny);
      this.ray.setFromCamera(this.ndc, this.camera);
      const hit = this.ray.ray.intersectPlane(this.plane, this.groundHit);
      if (!hit) return null;
      let x = hit.x;
      let z = hit.z;
      const dx = x - cam.x;
      const dz = z - cam.z;
      const d = Math.hypot(dx, dz);
      if (d > maxDist) {
        x = cam.x + (dx / d) * maxDist;
        z = cam.z + (dz / d) * maxDist;
      }
      return { x, z };
    };
    const corner = (nx: number, ny: number) => {
      const direct = hitAt(nx, ny);
      if (direct) return direct;
      let lo = -1;
      let hi = ny;
      let best = hitAt(nx, -1);
      for (let i = 0; i < 8; i++) {
        const mid = (lo + hi) / 2;
        const h = hitAt(nx, mid);
        if (h) {
          best = h;
          lo = mid;
        } else hi = mid;
      }
      return best;
    };
    return [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  }

  // Chamado a cada quadro para cada marcador do HUD: reaproveita o vetor.
  private projV = new THREE.Vector3();
  project(x: number, y: number, z: number) {
    const v = this.projV.set(x, y, z).project(this.camera);
    // `behind`: o ponto está atrás da câmera (x e y saem espelhados).
    return { x: (v.x * 0.5 + 0.5) * this.size.x, y: (-v.y * 0.5 + 0.5) * this.size.y, visible: v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2, behind: v.z > 1 };
  }

  /** Posição da i-ésima instância dos kits cuja chave começa com `prefix` (`gate`, `egg:`, `fauna:`...), ou null (capturas). */
  decoPos(prefix: string, i: number): { x: number; z: number; key: string; fx?: number; fz?: number } | null {
    let n = 0;
    // Os enfeites parados moram nas camadas por região, não em lotes.
    for (const layer of this.propLayers.values()) {
      const list = layer.spots(prefix);
      if (i - n < list.length) return list[i - n];
      n += list.length;
    }
    for (const [id, p] of this.pools) {
      const key = poolKey(id);
      if (!key.startsWith(prefix)) continue;
      if (i - n < p.count) {
        const e = p.mesh.instanceMatrix.array as Float32Array;
        return { x: e[(i - n) * 16 + 12], z: e[(i - n) * 16 + 14], key, fx: e[(i - n) * 16 + 8], fz: e[(i - n) * 16 + 10] };
      }
      n += p.count;
    }
    return null;
  }

  /** Posição da i-ésima serra ou morro assentado (`window.__relief`), ou null. */
  reliefPos(i: number): { x: number; z: number; kind: string; fx: number; fz: number } | null {
    const all: { x: number; z: number; kind: string; fx: number; fz: number }[] = [];
    for (const [k, p] of this.pools) {
      const kind = poolKey(k);
      if (kind !== 'peak' && kind !== 'hill' && kind !== 'mosteiro') continue;
      for (let j = 0; j < p.count; j++) {
        p.mesh.getMatrixAt(j, tmpM);
        // fx, fz: para onde aponta a frente (+x) do kit, já girado.
        const e = tmpM.elements, n = Math.hypot(e[0], e[2]) || 1;
        all.push({ x: e[12], z: e[14], kind, fx: e[0] / n, fz: e[2] / n });
      }
    }
    // O morro é relevo do chão da peça, sem kit.
    for (const p of this.board?.list ?? []) {
      const at = this.surfaces.get(p.key)?.knoll;
      if (!at) continue;
      const o = hexToWorld(p.q, p.r), a = (p.rot * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a);
      all.push({ x: o.x + at[0] * c - at[1] * s, z: o.z + at[0] * s + at[1] * c, kind: 'hill', fx: c, fz: s });
    }
    return all[i] ?? null;
  }

  /** Posição da i-ésima ponte assentada (`window.__bridge`), ou null. */
  bridgePos(i: number): { x: number; y: number; z: number; yaw: number } | null {
    const all: { x: number; y: number; z: number; yaw: number }[] = [];
    for (const [k, p] of this.pools) {
      if (poolKey(k) !== 'bridge') continue;
      for (let j = 0; j < p.count; j++) {
        p.mesh.getMatrixAt(j, tmpM);
        all.push({ x: tmpM.elements[12], y: tmpM.elements[13], z: tmpM.elements[14], yaw: Math.atan2(-tmpM.elements[2], tmpM.elements[0]) });
      }
    }
    return all[i] ?? null;
  }

  /** Liga a conferência de buffers de vértice (`?vbuf`): precisa vir antes do primeiro quadro. */
  watchVbuf() {
    this.vbufWatch ??= new VertexBufferWatch(this.renderer, (o) => {
      for (const [k, p] of this.pools) if (p.mesh === o) return k;
      const g = (o as THREE.Mesh).geometry;
      return o.name || `${o.constructor.name}[${g ? Object.keys(g.attributes).join(',') : ''}]`;
    });
  }

  /** Malhas cujo pior caso chega a `perto` buffers de vértice ou mais (padrão 7); o WebGPU aceita 8. */
  vbufReport(perto?: number) {
    return this.vbufWatch?.report(perto) ?? null;
  }

  /** Custo por kit: instâncias e triângulos (para achar o que pesa). */
  poolReport() {
    return [...this.pools.entries()]
      .map(([k, p]) => {
        const kit = poolKey(k);
        const base = kit.endsWith('~') ? kit.slice(0, -1) : kit;
        const geo = this.lib.lodGeo(base, this.trees.farTrees || this.trees.miniPools.has(p) ? 2 : 1);
        return { k, n: p.count, tris: (p.count * (geo?.index?.count ?? geo?.attributes.position.count ?? 0)) / 3, shadow: p.mesh.castShadow };
      })
      .sort((a, b) => b.tris - a.tris);
  }

  /**
   * Algo se move por conta própria (peça caindo, câmera chegando, fantasma deslizando, troca de
   * hora, avanço de era)? Enquanto sim, a economia de quadros (framePacing.ts) desenha a taxa cheia.
   * As animações contínuas do mundo (vento, água, bichos) não contam: andam bem em menos quadros.
   */
  isSettling() {
    return this.settlingWhy() !== '';
  }

  /** O que está se movendo (vazio = parado); serve ao `?debug` e a quem investiga por que a economia não entra. */
  settlingWhy(): string {
    if (this.drops.length) return 'peça caindo';
    if (this.seasonPin === null && seasonFading(this.skyDriver.seasonFade)) return 'estação';
    if (this.centerAnim >= 0) return 'era';
    if (U.eraWave.value.w > 0 && this.time - U.eraWave.value.z < 8) return 'onda de era';
    if (this.rig.moving(this.focusGoalY)) return 'câmera';
    if (this.ghostLayer.moving()) return 'fantasma';
    if (this.streetHouses.fading || (this.housesNear && this.streetHouses.busy)) return 'casas';
    const a = this.sky, b = this.skyTarget;
    // A passagem lenta do ciclo do dia (72 s) não segura a taxa cheia: com menos quadros por segundo ela já é lisa.
    if (a && b && this.passageSlow === 1 && (Math.abs(a.night - b.night) > 1e-3 || Math.abs(a.sunI - b.sunI) > 1e-3 || a.sunDir.distanceToSquared(b.sunDir) > 1e-6 || Math.abs(a.haze - b.haze) > 1e-3)) return 'hora';
    return Math.abs(this.voidU.radius.value - this.voidGoal) > 1e-2 ? 'vazio' : '';
  }

  // ---------------------------------------------------------------- tempo de GPU

  /** O medidor de passes da GPU mora em `gpuTimer.ts` (`?bench`/`?gpu`). */
  private readonly gpuTimer = new GpuTimer(this.gpuHost());
  private gpuHost(): GpuHost {
    const w = this;
    return {
      get renderer() { return w.renderer; },
      get scene() { return w.scene; },
      get cloudScene() { return w.cloudScene; },
    };
  }
  /** Ligado só com `?bench`/`?gpu`; sem suporte da placa, fica desligado. */
  get gpuOn() {
    return this.gpuTimer.on;
  }
  /** Média móvel do tempo de GPU por quadro (ms), para o `?debug`; 0 sem medidor. */
  get gpuAvg() {
    return this.gpuTimer.avg;
  }

  /** Tempo de GPU dos quadros resolvidos desde `gpuTake()` (ms por quadro, soma dos passes) e por passe; zera o acúmulo. */
  gpuTake(): { frames: number[]; passes: { label: string; ms: number[] }[] } {
    return this.gpuTimer.take();
  }

  /** Tamanho do quadro desenhado (pixels), a densidade de pixels usada e o tamanho do canvas na tela. */
  drawInfo() {
    const d = this.renderer.getDrawingBufferSize(tmpV2);
    return { w: d.x, h: d.y, ratio: this.renderer.getPixelRatio(), cssW: this.size.x, cssH: this.size.y, dpr: window.devicePixelRatio || 1, res: this.resScale, upscale: this.upscale };
  }

  /**
   * Memória do chão dos blocos (O1): triângulos desenhados, vértices únicos depois da soldagem, bytes em uso e reservados (a GPU guarda
   * outro tanto) e quantos valores de cor ou de peso saíram da faixa dos 16 bits e foram cortados (`clipped`, deve ser 0). Gancho `window.__ground()`.
   */
  groundMemory() {
    const out = { tiles: this.baked.size, triangles: 0, vertices: 0, bytes: 0, reserved: 0, clipped: groundClip.n };
    for (const c of this.chunks.values()) {
      const g = c.groundBytes();
      out.triangles += g.indices / 3;
      out.vertices += g.vertices;
      out.bytes += g.used;
      out.reserved += g.reserved;
    }
    return out;
  }

  stats() {
    const info = this.renderer.info;
    let tris = 0;
    for (const c of this.chunks.values()) tris += c.triangles();
    let inst = 0;
    for (const p of this.pools.values()) inst += p.count;
    return { calls: info.render.drawCalls, triangles: info.render.triangles, chunks: this.chunks.size, pools: this.pools.size, instances: inst, groundTris: tris, life: this.life.counts(), eggSky: this.eggLayer.sky.k, backend: this.backend, shadowDraws: shadowCount.draws, shadowPasses: shadowCount.passes, range: this.range.stats(), builds: (this.renderer as unknown as { _nodes: { nodeBuilderCache: Map<unknown, unknown> } })._nodes.nodeBuilderCache.size };
  }

  setPreview(def: TileDef | null, angle: number, stack: number) {
    // Relevo por peça: a pilha mostra o relevo da peça da vez (setores em degraus acima do menor, sem vizinhas).
    let levels: BuildOpts['levels'];
    this.handLevel = 0;
    if (def && this.pieceRelief && !this.context.flatDraw) {
      const prof = tileProfile(def.edges, def.seed);
      const lo = Math.min(...prof.h);
      this.handLevel = lo;
      const sec = prof.h.map((v) => v - lo);
      const mean = prof.h.reduce((p, v) => p + v, 0) / 6 - lo;
      const co = prof.h.map((v, k) => (prof.h[(k + 5) % 6] + v) / 2 - lo);
      levels = { own: 0, nb: sec, sec, placed: sec.map(() => false), terrain: { h: sec, c: prof.c > Math.max(...prof.h) ? prof.c - lo : mean, he: sec, co } };
    }
    this.preview.set(def, (fieldPose) => this.build(def!, [], undefined, { levels, fieldPose }), angle, stack);
  }

  /** Depuração visual: todos os kits do tema lado a lado (?gallery). */
  showGallery(only?: string, era?: number, lod: 0 | 1 | 2 = 0) {
    // `?gallery=casas` mostra só as casas (parede + telhado de cada tipo), maiores; `&era=0..3` as mostra nessa era.
    if (era !== undefined) this.lib.setEra(era);
    // Qualquer outro valor filtra pelo prefixo da chave (ou por vários, separados por vírgula: `?gallery=wonder:`, `?gallery=silo,apiary`, `?gallery=gate`, `?gallery=egg:`), maiores.
    const keys = [...this.lib.geos.keys()].filter((k) => !k.startsWith('roof:') && (only !== 'casas' || k.startsWith('wall:')) && (!only || only === 'casas' || only.split(',').some((p) => k.startsWith(p))));
    // Só árvores (`?gallery=tree:`): em fila larga, com espaço para a copa de cada uma (na grade apertada elas se cobriam).
    const trees = !!only && only.startsWith('tree');
    const cols = trees ? keys.length : Math.ceil(Math.sqrt(keys.length));
    const gap = trees ? 0.82 : 0.45;
    const root = new THREE.Group();
    keys.forEach((k, i) => {
      // As árvores saem no nível de detalhe pedido (`&lod=0|1|2`: de perto, vista de jogo, de longe; padrão de perto).
      // As casas também (`?gallery=casas&lod=2` mostra a casa leve de longe).
      const geo = (trees || only === 'casas' ? this.lib.lodGeo(k, lod) : this.lib.geo(k))!;
      // Parede e telhado da mesma casa (`wall:i` e `roof:i`) vão juntos, na posição da parede.
      const roof = k.startsWith('wall:') ? this.lib.lodGeo(`roof:${k.slice(5)}`, only === 'casas' ? lod : 1) : null;
      const x = (i % cols) * gap, z = Math.floor(i / cols) * (trees ? 1.1 : gap);
      const s = k.startsWith('crop:') || k === 'grass' || k === 'flower' || only ? 2.2 : 1.4;
      for (const [kk, gg] of roof ? ([[k, geo], [`roof:${k.slice(5)}`, roof]] as const) : ([[k, geo]] as const)) {
        // A árvore sai com a primeira cor de copa que o tema dá a ela (sem isso a copa tingida ficava branca).
        const hue = kk.startsWith('tree:') ? [...(this.theme?.forest ?? []), ...(this.theme?.hedgerows ?? []), ...(this.theme?.squareTree ? [this.theme.squareTree] : []), ...(this.theme?.orchard ? [this.theme.orchard] : [])].find((f) => `tree:${f.geo}` === kk)?.colors[0] : undefined;
        // A bandeira sai com a cor do campo dela.
        const ink = hue ?? (/^(pennant|boat|center:|wonder:crown)/.test(kk) && this.theme?.flag?.field);
        const mesh = new KitMesh(instGeometry(gg, 1, ink ? new Float32Array(new THREE.Color(ink).toArray()) : undefined), this.lib.material(kk), 1);
        mesh.setMatrixAt(0, tmpM.makeScale(s, s, s).setPosition(x - ((cols - (trees ? 1 : 0)) * gap) / 2, 0, z - (trees ? 0.3 : (cols * gap) / 2)));
        mesh.castShadow = true;
        root.add(mesh);
      }
    });
    const floorMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 });
    floorMat.colorNode = vec3(0.48, 0.58, 0.28);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(cols * (trees ? gap + 0.1 : 0.5), trees ? 2.6 : cols * 0.5).rotateX(-Math.PI / 2), floorMat);
    floor.receiveShadow = true;
    root.add(floor);
    this.scene.add(root);
    this.staticRoot.visible = false;
    this.rig.goal.set(0, 0, 0);
    this.rig.target.set(0, 0, 0);
    this.rig.dist = this.rig.goalDist = cols * (only === 'casas' ? 1.0 : trees ? 1.15 : only ? 1.1 : 0.62);
    return keys;
  }

  // ---------------------------------------------------------------- quadro

  /** Eixos da câmera, foco e escala para as partículas, e a luz que elas recebem. */
  private updateFxUniforms() {
    const e = this.camera.matrixWorld.elements;
    FX.right.value.set(e[0], e[1], e[2]);
    FX.up.value.set(e[4], e[5], e[6]);
    FX.focus.value.copy(this.rig.target);
    const d = this.rig.dist;
    FX.box.value.set(THREE.MathUtils.clamp(d * 1.25, 5, 32), THREE.MathUtils.clamp(d * 0.42, 1.8, 7));
    FX.scale.value = 0.55 + d / 13;
    // Na rua o floco, a pétala e o vaga-lume têm o tamanho deles, e caem numa caixa menor em volta de quem anda.
    const near = STREET.real.value;
    if (near) {
      FX.scale.value = THREE.MathUtils.lerp(FX.scale.value, STREET_FX.scale, near);
      FX.box.value.lerp(STREET_FX.box, near);
      FX.focus.value.lerp(this.camera.position, near);
    }
    const s = this.sky;
    FX.ambient.value.copy(s.hemiSky).multiplyScalar(0.45 * s.hemiI).add(tmpColor.copy(s.sun).multiplyScalar(0.3 * s.sunI));
  }

  /** Onda que corre pelo chão em volta da peça que acabou de assentar. */
  ripple(x: number, z: number, strength = 1, age = 0) {
    U.ripple.value.set(x, z, this.time - age, strength);
  }

  tick(realDt: number) {
    this.ticks++;
    this.slices.frame();
    shadowCount.draws = 0;
    this.renderer.info.reset();
    // A câmera, o fantasma e a troca de hora seguem o tempo real; o resto, o tempo do mundo.
    const dt = realDt * this.timeScale;
    this.time += dt;
    U.time.value = this.time;
    U.dt.value = Math.max(dt, 1e-4);
    // O vento muda de direção devagar.
    const wa = windAngle(this.time);
    U.wind.value.set(Math.cos(wa), Math.sin(wa));
    U.windDrift.value.addScaledVector(U.wind.value, dt);
    // Na tempestade a copa e a lavoura dobram mais, no mesmo ritmo.
    U.gust.value = Math.min(2.4, (this.theme?.atmos?.wind ?? 1) * (1 + 0.8 * this.skyDriver.storm));
    U.sandRun.value.w = this.reducedMotion ? 0 : this.sandRun * this.skyDriver.loose;
    U.landSway.value = landing !== 'base' && !this.reducedMotion ? 1 : 0;
    this.skyDriver.applySeason(false, dt);
    // Veleiros ao largo (brisa): só no mar aberto, sem a cordilheira em volta (as cordas cruzariam a serra).
    const sea = this.life.sea;
    sea.on = this.brisa && this.theme?.surround === 'mar' && !this.theme.relief?.range;
    if (sea.on) {
      sea.y = this.voidMesh.position.y;
      sea.r = this.voidGoal;
      sea.wx = U.wind.value.x;
      sea.wz = U.wind.value.y;
    }
    this.skyDriver.stepWeather(dt);
    if (this.sluiceFx.length) this.tickSluiceFx(dt);
    if (this.ascents.waiting) this.ascents.tickAscents(dt);
    // A foto pausada segura também a luz: a dourada e o entardecer são passagem, e só assim dá para escolher o instante.
    this.skyDriver.stepSky(this.timeScale === 0 ? 0 : realDt);
    this.voidU.radius.value += (this.voidGoal - this.voidU.radius.value) * Math.min(1, realDt / 1.2);
    RANGE.ring.value.set(this.voidU.center.value.x, this.voidU.center.value.y, this.voidU.radius.value + this.ringLead, 10);
    if (this.maquete && this.mini.base) {
      // A moldura persegue o círculo da fronteira mais depressa que o entorno desbota (a casa vazia nova não pode ficar de fora).
      // Mapa montado de uma vez (carregar, desfazer, `?auto`): ela já nasce no lugar, sem atravessar as peças enquanto cresce.
      const g = this.miniGoal, n = this.miniNow;
      if (n.z === 0 || Math.abs(g.z - n.z) > 2.5 || Math.hypot(g.x - n.x, g.y - n.y) > 2.5) n.copy(g);
      else n.lerp(g, 1 - Math.exp(-realDt / 0.3));
      this.voidMesh.scale.set(n.z, 1, n.z);
      this.voidMesh.position.x = n.x;
      this.voidMesh.position.z = n.y;
      this.maquete.update(dt, n.x, n.y, n.z, this.voidMesh.position.y);
    }
    slotFocus.value.z += (this.ghostLayer.slotNearGoal - slotFocus.value.z) * (1 - Math.exp(-realDt * 9));
    this.rig.snap = this.reducedMotion;
    this.stepFollow();
    this.rig.update(realDt);
    // Relevo: a câmera olha à altura da casa sob o alvo, sem pular entre níveis.
    this.focusGoalY = undefined;
    if (this.reliefMax || this.focusY !== 0) {
      const gy = this.heightAt(this.rig.target.x, this.rig.target.z);
      this.focusGoalY = gy;
      this.focusY += (gy - this.focusY) * (this.rig.snap ? 1 : 1 - Math.exp(-realDt * 5));
      if (Math.abs(this.focusY - gy) < 1e-4) this.focusY = gy;
      this.rig.target.y = this.focusY;
    }
    this.rig.apply(this.camera);
    const walk = this.street?.step(realDt, this.camera, this.mapLens.fov, this.rig.snap) ?? 0;
    if (this.street && walk === 1) {
      // O nível de detalhe, a sombra e a vida seguem o alvo da câmera de mapa: ele anda um passo à frente de quem passeia.
      const v = this.street, r = this.rig;
      r.target.set(v.x - Math.sin(v.yaw) * 1.2, v.y, v.z - Math.cos(v.yaw) * 1.2);
      r.goal.copy(r.target);
      r.yaw = r.goalYaw = v.yaw;
      r.dist = r.goalDist = r.minDist;
    }
    // Com peça ainda por refazer as casas ficam no lote do mapa: a onda do tabuleiro que cresce lê a forma de lá.
    const strolling = walk > 0 && !this.growth.grows.length && !this.livingQueue.length && !this.hillQueue.length;
    SHADE.thin = thinShade && !(walk > 0);
    if (walk > 0) this.streetHouses.step(this.theme, strolling, this.street!.x, this.street!.z, boardHouses ? realDt : 0);
    if (walk > 0 && !strolling) this.streetThings.restore();
    else this.streetThings.step(this.theme, strolling, this.street?.x ?? 0, this.street?.z ?? 0);
    if (walk) this.street!.light(U.night.value, this.sky.sunDir.y / this.sky.sunDir.length(), this.sky.hemiSky);
    // O que é do tabuleiro (casas vazias, carimbos, moldura da maquete) some no meio da descida.
    this.stamps.visible = this.stamped && walk < 0.5;
    if (this.maquete && this.mini.base) this.maquete.group.visible = walk < 0.5;
    // A serra recua pelo `dt` do mundo (invariante 13); o limite da câmera segue o tempo real, como a câmera: o maciço do lado de cá
    // baixa quando quem joga inclina a vista, mesmo no modo foto.
    if (this.range.on) {
      const c = this.camera.position;
      this.range.update(dt, realDt, { x: c.x, y: c.y, z: c.z, tx: this.rig.target.x, tz: this.rig.target.z });
    }

    // Distâncias de verdade até a câmera (rig.eye), não o enquadramento (rig.dist).
    const eye = this.rig.eye;
    // Com o zoom aberto o tabuleiro inteiro cabe na névoa de alcance (que só media a distância do
    // olho): ela começa depois da borda da região explorada, e só o entorno distante desbota.
    // A faixa mantém a largura de antes (2,7×eye); perto (rig.dist <= 14) nada muda.
    const open = THREE.MathUtils.smoothstep(this.rig.dist, 14, 24);
    const near0 = eye * 1.5;
    const near = THREE.MathUtils.lerp(near0, Math.max(near0, eye + this.voidU.radius.value * 2.2), open);
    A.near.value = near;
    A.far.value = near + eye * 2.7;
    if (walk) {
      A.near.value = THREE.MathUtils.lerp(near, STREET_FOG[0], walk);
      A.far.value = THREE.MathUtils.lerp(A.far.value, STREET_FOG[1], walk);
    }
    this.ghostLayer.stepNeighbors(dt);
    this.restamp();
    this.terraTrace.stepTrace(dt);
    groundMap.flush();
    riverMap.flush();
    // Fachos dos faróis: giram pelo tempo do mundo (param na foto) e só existem à noite.
    if (this.beams.size) {
      const on = this.quality !== 'low' && U.night.value > 0.03;
      for (const beam of this.beams.values()) {
        beam.visible = on;
        beam.rotation.y += dt * BEAM_SPEED;
      }
    }
    // Aurora boreal: a cúpula acompanha a câmera e só existe à noite, quando o tema a pede.
    AURORA_DOME.value = 1 - STREET.mix.value;
    this.auroraDome.visible = this.quality !== 'low' && U.aurora.value > 0.01 && AURORA_DOME.value > 0;
    this.auroraDome.position.copy(this.camera.position);
    this.eggLayer.stepSky(dt);
    // As nuvens aparecem quando a câmera sobe bem acima delas (não no nível Baixo).
    // Vistas de cima: com a câmera inclinada até perto delas, as nuvens somem.
    const cloudHigh = THREE.MathUtils.smoothstep(this.camera.position.y, CLOUD_TOP + 1.5, CLOUD_TOP + 4);
    // Com a base de maquete não há nuvens: a ilha está sobre uma mesa.
    const cloudy = this.quality !== 'low' && !this.mini.base;
    CL.fade.value = !cloudy ? 0 : THREE.MathUtils.smoothstep(this.rig.dist, 20, 28) * cloudHigh;
    CL.focus.value.set(this.rig.target.x, this.rig.target.z, this.rig.dist);
    const surround = this.theme.surround;
    this.clouds.update(cloudy, dt, this.camera, this.rig.target, this.rig.dist, this.isle, this.boardCells, surround === 'areia' || surround === 'chapada');

    // Foco da profundidade de campo: o ponto que a câmera olha.
    P.focus.value = eye;
    // De perto o foco macro abre (`MACRO_CLOSE`).
    P.macroClose.value = this.isleFocus ? 1 - THREE.MathUtils.smoothstep(this.rig.dist, 6, 15) : 0;
    // De longe a faixa nítida estreita: o mapa inteiro vira maquete (tilt-shift).
    P.focalLength.value = eye * THREE.MathUtils.lerp(0.42, 0.16, THREE.MathUtils.smoothstep(this.rig.dist, 10, 30));
    this.followIsle(eye, realDt);
    // Desfoque de miniatura (Alta e Ultra): quase some de perto, é pleno no zoom médio e recua no aberto.
    // Sobe do perto ao zoom médio (pico em rig.dist ~14) e cai de novo no zoom aberto (0,25 a partir de 26):
    // de longe o tabuleiro inteiro tem de continuar legível.
    P.tilt.value = THREE.MathUtils.lerp(0.12, 1, THREE.MathUtils.smoothstep(this.rig.dist, 6, 14)) * THREE.MathUtils.lerp(1, 0.25, THREE.MathUtils.smoothstep(this.rig.dist, 16, 26));
    // O traço é pleno em volta do foco e some antes da névoa, senão o fundo vira hachura.
    // Com a câmera baixa o fundo fica longe: o traço vai até perto de onde a névoa fecha (4,2×).
    P.inkNear.value = eye * 2;
    P.inkFar.value = eye * 3.8;
    if (walk) {
      P.tilt.value *= 1 - walk;
      // Flor e trigo claros enchem a tela a um palmo do olho: o brilho da vista de mapa estourava neles.
      P.bloomStrength.value *= 1 - 0.72 * walk;
      // O traço de tinta é da maquete: some na descida.
      P.inkNear.value *= 1 - walk;
      P.inkFar.value = THREE.MathUtils.lerp(P.inkFar.value, 0.02, walk);
      // O foco segue o alvo da câmera de mapa, que na rua não é o que se olha: a foto (Cinema) e a Maquete saem nítidas de ponta a ponta.
      P.focalLength.value += 1000 * walk ** 3;
    }
    if (this.street) P.macroDead.value = MACRO_DEAD + 1000 * walk ** 3;
    P.inkSoft.value = INK_SOFT.on ? THREE.MathUtils.smoothstep(this.rig.dist, 7, 13) : 0;
    // Gradação: realces na cor do sol e sombras no tom oposto (frias com o sol quente da tarde).
    const day = 1 - this.sky.night;
    tintOf(this.sky.sun, -0.14 * day, P.shade.value);
    tintOf(this.sky.sun, 0.08 * day, P.light.value);
    // Gradação do tema por cima da hora: mais leve à noite, que já tem a cor do luar.
    const g = this.theme.grade, gk = 0.55 + 0.45 * day;
    P.shade.value.multiply(tintOf(tmpColor.set(g.shadow), 0.16 * gk, tmpGrade));
    P.light.value.multiply(tintOf(tmpColor.set(g.light), 0.09 * gk, tmpGrade));
    // De longe as cores perdem força na distância: um pouco mais de saturação devolve a leitura.
    P.saturation.value = THREE.MathUtils.lerp(1.06, 1.12, open) * g.saturation;
    // Miniatura, "tinta": a maquete pintada à mão tem a cor mais cheia que a paisagem de verdade, e a foto dela fecha nos cantos.
    if (this.mini.tinta) {
      P.saturation.value *= MINI_TINTA.saturation;
      P.vignette.value = MINI_TINTA.vignette;
    }
    const filt = this.theme.atmos?.filter;
    P.filter.value.set(filt?.[0] ?? 1, filt?.[1] ?? 1, filt?.[2] ?? 1);

    // Sol acompanha o alvo; área da sombra acompanha o zoom.
    // Com sombra única, o mapa só é redesenhado quando a câmera anda, o zoom muda, uma peça
    // assenta (shadowClock forçado no bake) ou passam 0,25 s. Entre um redesenho e outro a
    // luz fica parada, senão o mapa velho escorrega em relação ao chão.
    this.shadowClock += realDt;
    const sd = this.sky.sunDir;
    const view = Math.min(28, this.rig.dist * 0.95 + 2);
    // Estudo da luz: o mapa de sombra não cobre mais o entorno vazio. Com o tabuleiro menor que a vista ele se fecha no círculo
    // das casas da fronteira (`voidGoal`), e o centro só acompanha a câmera até onde ainda cobre esse círculo: a mesma textura
    // desenha uma área menor e a sombra das casas sai mais firme. Com a câmera perto nada muda.
    const SH = LUZ[this.luzPreset]?.shadow;
    const shReach = this.voidGoal + SHADOW_MARGIN;
    // Com a base de maquete, os objetos da bancada fazem sombra fora desse círculo: vale a vista inteira. Com cascatas (Ultra e
    // Cinema) o mapa único não é lido e `ext` só enquadra o mapa dos raios de luz, que segue a câmera: também a vista inteira.
    const fit = !!SH?.fit && !this.mini.base && !this.csm;
    const ext = fit ? Math.min(view, shReach) : view;
    const lim = fit ? shReach - ext : Infinity;
    const tx = THREE.MathUtils.clamp(this.rig.target.x, -lim, lim), tz = THREE.MathUtils.clamp(this.rig.target.z, -lim, lim);
    // Com cascatas (Ultra e Cinema) a de perto, um mapa de 4096 sobre um recorte pequeno, é refeita quando a câmera anda ou gira um
    // pouco. As de longe esperam o relógio de 0,25 s, o sol, uma peça que assenta, o alvo ou o zoom: refazê-las a cada passo da órbita
    // era a maior parte do custo da sombra no Ultra. O mapa guardado vale enquanto a matriz dele também é a guardada (o three só a troca
    // ao desenhar), então ele não escorrega; o que ele pode é não alcançar o chão que entrou na tela. Por isso um arrasto rápido
    // (mais de `CSM_TURN` ou de `CSM_STEP` da distância da câmera desde o último redesenho inteiro) também refaz todas.
    const cam = this.camera;
    let csmAll = false;
    let csmNear = false;
    if (this.csm) {
      const lit = this.csm.lights;
      if (lit.length && !this.csmGated) {
        // As cascatas nascem como cópia da sombra do sol (autoUpdate ligado) e desenham no
        // primeiro quadro; depois disso só quando pedimos.
        this.csmGated = true;
        csmAll = true;
      }
      if (this.csmGated) {
        // O mapa próprio do sol não é lido com cascatas: não há motivo para redesenhá-lo.
        this.sun.shadow.autoUpdate = false;
        for (const l of lit) l.shadow!.autoUpdate = false;
      }
      csmAll ||= this.shadowClock >= 0.25
        || sd.dot(this.csmSun) < 0.99998
        || Math.hypot(tx - this.shadowAt.x, tz - this.shadowAt.y) > 0.35
        || Math.abs(ext - this.shadowDist) > 0.38
        || cam.quaternion.angleTo(this.csmAllQuat) > CSM_TURN
        || cam.position.distanceTo(this.csmAllPos) > CSM_STEP * this.rig.eye;
      csmNear = !csmAll && (
        cam.position.distanceToSquared(this.csmCamPos) > 0.09
        || cam.quaternion.angleTo(this.csmCamQuat) > 0.025
      );
      // O Cinema só desenha foto e vídeo, sem pressa: qualquer passo refaz todas.
      if (csmNear && this.quality === 'cinema') {
        csmAll = true;
        csmNear = false;
      }
    }
    const shadowDue = this.csm ? (csmAll || csmNear)
      : this.shadowClock >= 0.25
        || Math.hypot(tx - this.shadowAt.x, tz - this.shadowAt.y) > 0.35
        || Math.abs(ext - this.shadowDist) > 0.38;
    if (shadowDue) {
      if (!this.csm || csmAll) {
        this.shadowAt.set(tx, tz);
        this.shadowDist = ext;
        this.shadowClock = 0;
      }
      if (!this.csm) this.sun.shadow.needsUpdate = true;
      else {
        if (csmAll) {
          for (const l of this.csm.lights) l.shadow!.needsUpdate = true;
          this.csmSun.copy(sd);
          this.csmAllPos.copy(cam.position);
          this.csmAllQuat.copy(cam.quaternion);
        } else if (this.csm.lights[0]) {
          this.csm.lights[0].shadow!.needsUpdate = true;
        }
        this.csmCamPos.copy(cam.position);
        this.csmCamQuat.copy(cam.quaternion);
      }
      // Sem cascatas, o centro da sombra anda de texel em texel no plano da luz: as bordas não
      // tremem quando a câmera desliza (as cascatas do Ultra já se prendem à grade sozinhas).
      const texel = (2 * ext) / this.sun.shadow.mapSize.x;
      const t = this.csm ? this.rig.target : snapToTexel(tmpFit.set(tx, this.rig.target.y, tz), sd, texel, tmpSnap);
      // O borrão da sombra tem largura fixa no MUNDO (o filtro tem 4 amostras de lado): com o mapa largo ele não engole mais a sombra
      // de uma casa. De perto ela também fica mais firme que antes (~0,85 texel no zoom mais fechado; o teto de 1,6 é o de sempre).
      if (!this.csm) this.sun.shadow.radius = SH ? THREE.MathUtils.clamp(SH.blur / (4 * texel), SHADOW_RADIUS_MIN, SHADOW_RADIUS) : SHADOW_RADIUS;
      this.sun.target.position.copy(t);
      this.sun.position.set(t.x + sd.x * 20, t.y + sd.y * 20, t.z + sd.z * 20);
      if (this.csm) {
        // As cascatas vão da câmera até onde a névoa fecha; acompanham o zoom.
        const far = Math.round(this.rig.eye * 4.7 * 4) / 4;
        if ((this.csm.maxFar !== far || this.csmLens !== cam.fov) && this.csm.camera) {
          this.csm.maxFar = far;
          this.csmLens = cam.fov;
          this.csm.updateFrustums();
        }
      }
      if (this.rayLight.parent) {
        // O mapa dos raios também fica guardado: o redesenho acompanha o do sol.
        this.rayLight.shadow.autoUpdate = false;
        this.rayLight.shadow.needsUpdate = true;
        this.rayLight.target.position.copy(t);
        this.rayLight.position.copy(this.sun.position);
        const rc = this.rayLight.shadow.camera;
        if (rc.right !== ext) {
          rc.left = -ext;
          rc.right = ext;
          rc.top = ext;
          rc.bottom = -ext;
          rc.updateProjectionMatrix();
        }
      }
      const scam = this.sun.shadow.camera;
      if (!this.csm && scam.right !== ext) {
        scam.left = -ext;
        scam.right = ext;
        scam.top = ext;
        scam.bottom = -ext;
        scam.near = 1;
        scam.far = 60;
        scam.updateProjectionMatrix();
      }
    }
    if (this.rayLight.parent) {
      // Feixes só com o sol baixo (entardecer): ao meio-dia viram um véu branco sem forma.
      const low = 1 - THREE.MathUtils.clamp(sd.y / Math.max(1e-3, Math.hypot(sd.x, sd.y, sd.z)), 0, 1);
      P.rays.value = THREE.MathUtils.clamp((low - 0.25) / 0.4, 0, 1) * 0.4 * (1 - this.sky.night) * Math.min(1, this.sky.sunI);
      P.rayColor.value.copy(this.sky.sun);
    }

    this.ghostLayer.stepGhost(realDt);

    this.effects.stepHalos(dt);
    this.effects.stepSprings(dt);
    this.stepCenter(dt);
    this.wonderLayer.stepWonder(dt);

    // Peças caindo (a curva está em `landing.ts`).
    const still: Drop[] = [], falling = this.drops.length;
    const contactT = contactAt(landing, this.reducedMotion);
    for (const d of this.drops) {
      d.t += dt;
      const g = d.live.group;
      // A inclinação do fantasma se desfaz na queda.
      g.rotation.x *= Math.exp(-dt * 14);
      g.rotation.z *= Math.exp(-dt * 14);
      if (this.building && !d.landed) d.live.unbuild((k) => Works.waits(k), Math.max(0, 1 - d.t / contactT));
      if (this.building && sitesVia) d.live.lay((d.way ??= this.wayOf(d.placed)), Math.max(0, d.t - contactT), Math.max(0, 1 - d.t / contactT));
      const pose = landingPose(d.t, d.y0 - d.ly, landing, this.reducedMotion);
      g.position.y = d.ly + pose.dy;
      g.scale.set(pose.sxz, pose.sy, pose.sxz);
      if (d.t >= contactT) {
        const tt = d.t - contactT;
        if (!d.landed) {
          d.landed = true;
          // A onda das vizinhas (A11) e a do chão nascem com a idade que o contato já tem neste quadro: som, poeira e ondas batem juntos.
          this.growth.startWave(d.placed, this.time - tt);
          this.ripple(g.position.x, g.position.z, 1, tt);
          if (landing === 'base') this.burst(g.position.x, g.position.z, 'dust', 22);
          else if (soilDust) this.landingDust(g.position.x, g.position.z, { key: d.placed.key, hill: d.live.build.hill });
          else this.sprites.dustRing(g.position.x, g.position.z, tc(this.theme.smoke), 30, this.heightAt(g.position.x, g.position.z));
          this.eggLayer.fire(d.placed);
          if (this.theme.sluice) this.playSluice(d.placed);
          if (this.theme.ascent) this.ascents.noteAscents(d.placed);
          if (landing !== 'base') this.effects.landBirds(d.placed, d.fx);
          if (d.fx) this.contact(d.fx, d.t);
          d.fx = undefined;
          d.seen = tt;
        } else if (this.timeScale === 0) {
          // Mundo parado (`__drop`): a onda e a poeira ficam na idade da queda, então a foto congelada mostra o mesmo que o jogo.
          const w = U.ripple.value;
          if (w.x === g.position.x && w.y === g.position.z) w.z = this.time - tt;
          if (tt > d.seen) this.sprites.update(tt - d.seen);
          d.seen = tt;
        }
        if (!d.cleared && tt >= SCAFFOLD_DOWN) {
          // A obra acabou: o andaime some numa nuvem de poeira.
          d.cleared = true;
          for (const p of d.live.worldOf('scaffold')) this.effects.workDust(p.x, p.z, 8, 0.18);
        }
        if (!this.building) d.live.setDecoScale((i, n, key) => {
          if (key === 'scaffold') {
            // Andaime: firme enquanto a obra sobe; depois desmonta para baixo em 0,2 s.
            const k = Math.max(0, Math.min(1, (tt - SCAFFOLD_DOWN) / 0.2));
            return [1, Math.max(0.001, 1 - k * k), 1];
          }
          if (BUILDS.has(key)) {
            // Obra: sobe do chão com um leve passo além do ponto e assenta.
            const b = Math.max(0, Math.min(1, (tt - 0.08) / 0.8));
            const y = Math.max(0.02, easeOutBack(b));
            const xz = 0.7 + 0.3 * Math.min(1, b * 1.6);
            return [xz, y, xz];
          }
          return landingPlant(tt, i, n, landing, this.reducedMotion);
        });
      }
      if (d.t > contactT + d.hold) {
        g.scale.set(1, 1, 1);
        this.bake(d.placed, d.live.build, true, { sig: d.sig, vsig: d.vsig, widths: d.widths });
        if (this.building && this.works.begin(d.placed.key, d.live.build.decos, this.baked.get(d.placed.key)!.decos, this.time - d.t + contactT, this.layingOf(d.placed, d.live.build, (d.way ??= this.wayOf(d.placed))))) {
          this.chimDirty = true;
          this.flushPools();
        }
        this.refreshHills(d.placed);
        this.syncWater();
        d.live.dispose();
        if (this.board) {
          this.life.sync(this.board);
          this.fireflies.sync(this.board);
          this.syncHarbors(this.board);
        }
        this.drops = this.drops.filter((x) => x !== d);
        if (this.board) this.syncWonder(this.board, true);
        this.onBaked?.(d.placed);
        this.reapFields();
      } else still.push(d);
    }
    const landed = still.length < falling;
    this.drops = still;

    // Encostas e Paisagem viva: refaz poucas peças por quadro (o pior quadro de uma jogada que desenvolve muitas fica limitado). Um
    // serviço de cada vez: o quadro do pouso já assenta a peça, e as duas filas no mesmo quadro somavam o custo delas.
    if (!landed) {
      if (this.hillQueue.length) this.drainHills(HILL_BUDGET_MS);
      else if (this.livingQueue.length) this.drainLiving(2, false, HILL_BUDGET_MS);
      else this.layTrack();
    }
    if (this.growth.grows.length) this.growth.tickGrow();
    if (this.works.sites.size || this.upkeep.sites.size) {
      const dirty = this.trees.closeDirty;
      for (const w of [this.works, this.upkeep]) {
        if (this.building) w.tick();
        else w.finish();
      }
      this.trees.closeDirty = dirty;
      this.flushPools();
    }
    // Fora do `if`: desfazer e recarregar esvaziam as obras entre um quadro e outro, e a gente delas sai junto.
    this.life.hands = this.upkeep.hands.length ? [...this.works.hands, ...this.upkeep.hands] : this.works.hands;

    // Nível de detalhe: de longe, metade das plantas basta (as parcelas já têm a cor da cultura).
    // Entre 11,5 e 14,5 de distância, cada planta dessa metade afunda no chão na sua vez.
    // Ultra e Cinema guardam o detalhe fino até mais longe (a mesma conta da densidade de decoração).
    const strong = this.nativeRes && this.farDetail && !this.phone && (this.quality === 'high' || this.quality === 'ultra');
    const reach = this.quality === 'cinema' || strong ? 1.6 : this.quality === 'ultra' ? 1.35 : 1;
    // Primavera: a metade fina das plantas (flores) fica de pé até mais longe.
    const spring = seasonIndex(U.season.value) === 0 ? 1.35 : 1;
    const fine = 1 - THREE.MathUtils.smoothstep(this.rig.dist, 11.5 * reach * spring, 14.5 * reach * spring);
    U.fine.value = fine;
    for (const [k, p] of this.pools) p.mesh.visible = p.live > 0 && (!poolKey(k).endsWith('~') || fine > 0);
    for (const [p, n] of this.warmFine) {
      p.mesh.visible = p.live > 0;
      if (n > 1) this.warmFine.set(p, n - 1);
      else this.warmFine.delete(p);
    }
    // Árvores leves: bem depois de a metade fina sumir, quando a copa já é uma mancha de poucos pixels
    // (com folga de ±0,4, para não piscar no limite).
    const treeEdge = 18 * reach * spring;
    this.trees.setFarTrees(this.rig.dist > treeEdge + (this.trees.farTrees ? -0.4 : 0.4));
    // Árvores de miniatura: as que a câmera vê de perto passam para a forma da vista de jogo e, da Alta para cima, as que
    // rodeiam o alvo da câmera, para a forma cheia.
    this.trees.syncTrees(!this.trees.farTrees, this.trees.closeTrees && this.rig.dist < TREE_CLOSE * reach + (this.trees.closeOn ? 0.4 : -0.4), treeEdge * (this.rig.eye / this.rig.dist), Math.round(MID_MAX * reach));

    // As casas do passeio também aqui, nas mais próximas da câmera; depois das filas, para a peça refeita neste quadro não piscar.
    if (!this.street?.t) {
      this.housesNear = boardHouses && this.trees.closeTrees && !this.phone && this.rig.dist < HOUSES_NEAR + (this.housesNear ? 0.4 : -0.4);
      this.streetHouses.view(this.theme, this.housesNear, this.camera, this.rig.target.y, boardHouses ? realDt : 0);
    }

    // Lavoura, capim e flores: só as que estão na tela (por último: a visibilidade do lote já foi decidida).
    this.plantsNear = plantsInView && this.rig.dist < PLANTS_NEAR + (this.plantsNear ? 0.4 : -0.4);
    // Pixels da tela (não os da cena, que a resolução dinâmica muda) por unidade do mundo no alvo da câmera, com folga de 3% para a forma
    // não piscar no limite.
    const dense = (this.size.y * (this.fixed?.ratio ?? (window.devicePixelRatio || 1))) / (2 * Math.tan((32 / 2) * THREE.MathUtils.DEG2RAD) * this.rig.dist);
    if (!(Math.abs(dense / this.dense - 1) < 0.03)) this.dense = dense;
    this.viewLots.sync(this.plantLots, this.plantsNear, this.camera, midPlants && !this.trees.farTrees && !this.street?.t ? this.midPlant : undefined);

    // Enfeites parados: somem junto com a troca das árvores pela versão leve.
    if (this.propsForced) {
      // Fim do aquecimento: cada camada volta ao que a câmera pede.
      this.propsForced = false;
      for (const layer of this.propLayers.values()) {
        layer.mesh.visible = this.propsNear;
        layer.mesh.castShadow = this.propsShade;
      }
    }
    this.setPropsNear(this.rig.dist < treeEdge + (this.propsNear ? 0.4 : -0.4));
    this.cullProps(treeEdge * (this.rig.eye / this.rig.dist) * PROP_FAR);
    this.setPropsShade(this.rig.dist < PROP_SHADE_DIST * reach + (this.propsShade ? 0.4 : -0.4));
    this.stepWarmKits();
    if (this.warmProps > 0 && this.propLayers.size) {
      this.warmProps--;
      this.propsForced = true;
      for (const layer of this.propLayers.values()) {
        layer.mesh.visible = true;
        layer.mesh.castShadow = true;
      }
      // O mapa de sombra é redesenhado neste quadro, para o programa da sombra dos enfeites também compilar.
      this.shadowClock = Math.max(this.shadowClock, 0.25);
    }
    // Peixes e fumaça do trem só de perto, com o mesmo limiar da metade fina das plantas; gente e quintal vão até a vista de jogo.
    this.life.fineNear = this.rig.dist < 13 * reach;
    this.life.folkNear = this.rig.dist < (figures ? (easyGait ? 36 : this.life.town ? 22 : 18) : 13) * reach;
    this.life.focus.x = this.rig.target.x;
    this.life.focus.z = this.rig.target.z;
    this.life.focus.dist = this.rig.dist;
    this.life.watch = !!LUZ[this.luzPreset]?.night?.lamps && !this.luzesBase;
    this.life.night = U.night.value;
    this.life.phase = phaseOfTod(this.hour);
    this.life.town?.setHour(this.hour);
    if (this.life.town) this.life.town.season = Math.round(U.season.value) % 4;
    this.life.view = { camera: this.camera, target: this.rig.target, dt: Math.min(realDt, 0.1), snap: this.rig.snap };
    this.life.update(dt, this.rig.dist / reach);
    this.streetFigures.step(this.street?.t ?? 0, this.street?.x ?? 0, this.street?.z ?? 0);
    this.harbors?.tick(dt);
    this.life.wakes(this.rig.target.x, this.rig.target.z);
    if (!AR.has('fumaca')) this.effects.spawnSmoke(dt);
    if (this.air) {
      const chim = this.chimneys;
      if (AR.has('fumaca') && chim !== this.airChim) {
        this.airChim = chim;
        const list = new Float32Array((chim.length / CHIM) * 4);
        for (let i = 0, o = 0; i < chim.length; i += CHIM, o += 4) list.set([chim[i], this.lib.chimTop(chim, i), chim[i + 2], Math.abs(Math.sin(chim[i] * 12.9898 + chim[i + 2] * 78.233) * 43758.5453) % 1], o);
        this.air.setChimneys(list);
      }
      this.air.setIsle(this.voidU.center.value.x, this.voidU.center.value.y, this.voidGoal);
      this.air.tick(dt, this.camera, this.theme.smoke, Math.max(U.snow.value, 0));
    }
    this.effects.spawnMist(dt);
    this.tracks?.tick(dt, this.skyDriver.scour);
    this.sprites.update(dt);
    this.updateFxUniforms();
    this.slots.visible = this.slotCount > 0 && this.showSlots && walk < 0.5;
    this.infl.visible = this.infl.count > 0 && this.showSlots;
    // Grão: um padrão novo a cada quadro (passageiro, não precisa de semente). Sem o nó, o uniforme não entra no shader.
    P.grainSeed.value = Math.floor(Math.random() * 3e6);

    // Uma peça pode ter mudado o contorno da baía ao assentar neste quadro.
    seaMap.flush();
    this.stepMiniWarm();
    const restore = warmZoom && this.prepareZoom(shadowDue);
    try {
      if (this.post) this.post.pipeline.render();
      else this.renderer.render(this.scene, this.camera);
    } finally {
      if (restore) restore();
    }
    copyPrevious(this.renderer);
    // As malhas aposentadas saem depois do desenho: as que as substituíram já seguram os programas de shader.
    sweepRetired();
    if (this.gpuTimer.on) this.gpuTimer.poll();

    this.preview.render(realDt);
    // Um registro por quadro desenhado, só para quem assina (o smoke, `scripts/quadros.mjs`). Sem assinante, nem os argumentos são lidos.
    (window as Window & { __quadro?: (w: World) => void }).__quadro?.(this);
  }
}
