import * as THREE from 'three/webgpu';
import { attribute, mrt, uniform, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Board, Check, PlaceResult, Placed } from '../core/board';
import type { WaterState } from '../core/water';
import type { PatchView, TerraView } from '../core/terra';
import { EggTracker, phaseOfTod, type EggSpec } from '../core/eggs';
import { DIRS, edgeMid, HEX_R, hexToWorld, hkey, opposite, unkey, worldToHex } from '../core/hex';
import { boardHill, handHill, hillSignature, logicLevels, softHill } from '../core/hills';
import { NO_STAGES, livingPreview, livingStages, matchingStages, stageSig, type StageMap, type Stages } from '../core/living';
import { settledTier, tierReach } from '../core/settled';
import { previewVillageCore, villageCores } from '../core/villageCore';
import { PropLayer, type PropItem } from './propLayer';
import { developBuild } from './livingBuild';
import { levelAt, swellAt, tileProfile, worldHeights } from '../core/relief';
import { seasonAt } from '../core/seasons';
import { GROW, HOUR_FADE, fadeEase, growDelay, growEase, growMix, newSeasonFade, onlyMoved, seedShape, seasonFading, seasonIndex, stepSeason, windAngle, type SeasonFade } from '../core/worldRhythm';
import type { SiteKind } from '../core/sites';
import type { SynHit, SynKind } from '../core/synergy';
import { T, isStrict, rotateEdges, type TileDef } from '../core/tiles';
import type { Theme } from '../themes/types';
import { CameraRig, FOV, FOV_MAQUETE, START_YAW } from './cameraRig';
import { createRenderer, type Backend } from './gpu';
import { sweepRetired } from './retire';
import { BODY, Lib, WONDER_PODIUM, instGeometry, postStampGeometry, setInstColor, stampGeometry } from './lib';
import { BEAM_SPEED, makeBeam } from './beam';
import { VIA, deckAt, viaductDeck, type ViaductDeck, type ViaductGeo } from './kits/viaduto';
import { keepIn, viaductPlan, viaductSpan, wallPlan, wallSpan, type ViaductPlan, type WallPlan, type WallSpan, type WonderSpan } from '../core/wonderSpan';
import { MUR, type WallGeo } from './kits/muralha';
import { Life } from './life';
import { HarborLayer } from './harbors';
import { MAQUETE_MARGIN, Maquete, type MiniPart } from './maquete';
import { CLOUD_TOP, PADDY_PITCH, U, makeVoidMaterial, slotAlpha, slotBlob, slotFocus, slotFoot, slotHex, slotRest, softShadowFilter, RANGE } from './materials';
import { boardClarity, fieldLots, greenLots, warmZoom } from './boardClarity';
import { meadowRegion, plantLot, tulipRegion } from './tulipRegion';
import { A, fogNode } from './atmosphere';
import { CL, CloudSky } from './clouds';
import { seaMap, wellMap } from './seaMap';
import { TILT_HALF, isleFocalLength, isleTiltBand, islandCircle } from './islandFocus';
import { bayMouth, enclosedCells } from './bay';
import { ARTE, ARTE_ON, ART_DEFAULT, arteBuild, setArteOn, type ArteOpt, type ThemeArtResolved } from './arte';
import { lutTable } from './lut';
import { riverMap } from './riverMap';
import { makeAuroraDome } from './aurora';
import { GROUND_EXTENT, GROUND_SIZE, groundMap } from './groundMap';
import { bandCrop, bandMargins } from './tulipFields';
import { groundClip } from './groundMesh';
import { LandTrace, type TraceWorld } from './landTrace';
import { BLOOM, BLOOM_THRESHOLD, P, VIGNETTE, buildPost, fillLut, postOptions, type Post, type Quality } from './post';
import { upscaleSplit } from './upscale';
import { SkyEnv } from './sky';
import { FX, Fireflies, Sprites, Weather } from './fx';
import { gustAt } from './gust';
import { LiveTile } from './liveTile';
import { PreviewView } from './preview';
import { FallLayer } from './falls';
import { RangeLayer } from './rangeLayer';
import { FALL_D } from './relief';
import { MAGRA, setMagra } from './magra';
import { skirtWidth } from './terrain';
import type { HillSurface } from './hillSurface';
import { Warp, isWarped, warpBuild } from './fluid';
import { FOOT_HALF, LEVEL_STEP, forestDark, TILE_T, buildTile, decoMatrix, resolveFlow, riverAxis, tc, waterReach, waterShape, WATER_Y, type BuildOpts, type Deco, type NbWater, type TileBuild } from './tileBuilder';
import { NIGHT_DEEP, NIGHT_FOCUS, NIGHT_LIGHT } from './nightLight';
import { contactAt, fxAtContact, landingPlant, landingPose, type LandingMode } from './landing';
import { canHostCore, coreBase, type CoreHost } from './villageMark';

/** Realce do encaixe ligado (padrão); `?realce=0` o desliga, para capturas antes e depois com o mesmo build. */
let seamOff = false;
export const setSeamOff = (on: boolean) => {
  seamOff = on;
};
/** Pouso da peça (`landing.ts`): `novo` por padrão; `?pouso=curto` sem a antecipação e `?pouso=base` o de antes, para comparar. */
let landing: LandingMode = 'novo';
export const setLanding = (mode: LandingMode) => {
  landing = mode;
};
const WHITE_C = new THREE.Color('#ffffff');
const lerpN = (a: number, b: number, k: number) => a + (b - a) * k;
/** Vento no ponto para a fumaça com a brisa (um objeto só, reaproveitado: a fumaça pede a cada bola, a cada quadro). */
const AIR = { x: 1, z: 0, gust: 0 };
const airAt = (x: number, z: number) => {
  AIR.x = U.wind.value.x;
  AIR.z = U.wind.value.y;
  AIR.gust = gustAt(x, z);
  return AIR;
};
const lookA = new THREE.Color(), lookB = new THREE.Color();
/**
 * Traço de estação (cor e quantidade) entre duas estações, em `out` (rgb e quantidade em w): a quantidade se mistura e a cor é a
 * média pesada por ela. Com `k` 0 dá exatamente o traço de `a` (a estação parada de sempre).
 */
function mixLook(out: THREE.Vector4, a: { color: string; amount?: number } | undefined, b: { color: string; amount?: number } | undefined, k: number) {
  const wa = a ? (a.amount ?? 0) * (1 - k) : 0, wb = b && k > 0 ? (b.amount ?? 0) * k : 0;
  if (a) lookA.set(a.color);
  if (b) lookB.set(b.color);
  if (wa + wb <= 0) {
    const c = a ? lookA : b ? lookB : null;
    out.set(c?.r ?? 0, c?.g ?? 0, c?.b ?? 0, 0);
    return;
  }
  const ka = wa / (wa + wb);
  out.set(lookA.r * ka + lookB.r * (1 - ka), lookA.g * ka + lookB.g * (1 - ka), lookA.b * ka + lookB.b * (1 - ka), wa + wb);
}
import { VertexBufferWatch } from './vbuf';
import { Pool } from './pool';
import { StableCSMShadowNode } from './stableCsm';
import { CHUNK, Chunk, type GroundSlot, type WaterRange } from './chunk';

export type { Quality };
export type TimeOfDay = 'dawn' | 'aurora' | 'day' | 'golden' | 'dusk' | 'night';
const TIMES_OF_DAY: readonly string[] = ['dawn', 'aurora', 'day', 'golden', 'dusk', 'night'];

/** Cordada: bordas da peça da serra de onde a subida pode partir quando a vila encosta nelas (a vila da própria peça também). */
const ASCENT_FOOT: ReadonlySet<T> = new Set([T.Grass, T.Forest, T.Village]);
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
/** A chave do lote é `kit@cq,cr`. O kit pode ter `:` (`wall:0`), nunca `@`. */
function poolKey(id: string) {
  const at = id.lastIndexOf('@');
  return at < 0 ? id : id.slice(0, at);
}
/** O alto do céu um pouco mais azul que a cor "do céu" do tema (que é quase branca). */
const ZENITH_TINT = new THREE.Color(0.86, 0.93, 1.08);
// Ultra e Cinema passam de 1: mais árvores, capim e plantações de perto (alvo: GPUs acima da atual).
/** Encostas: tempo (ms) que a `tick` gasta por quadro refazendo as vizinhas de uma jogada (sempre ao menos uma peça). */
const HILL_BUDGET_MS = 5;
/** Altura do alto das colinas do ondulado (D60) nos temas sem platô e sem `relief.swell`. */
const SWELL_DEFAULT = 0.45;
const DETAIL: Record<Quality, number> = { cinema: 1.6, ultra: 1.35, high: 1, medium: 0.65, low: 0.4 };
/** Detalhes vivos: a camada mais alta que cada nível desenha (a Baixa e a Média ficam com menos coisa miúda). */
const TIER_CAP: Record<Quality, number> = { cinema: 3, ultra: 3, high: 3, medium: 2, low: 1 };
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
/** Abaixo desta distância de câmera (`rig.dist`) as árvores de miniatura mostram a versão de perto (nível 0); a partida abre em 9 a 15. */
const TREE_CLOSE = 9.5;
// Árvores de miniatura: o lote de cada espécie fica SEMPRE na forma de longe (nível 2), e só as árvores que a câmera vê de
// perto passam, emprestadas, para um lote à parte (`World.syncTrees`). O custo acompanha o que está na tela, não o tamanho
// do tabuleiro: com 300 peças, trocar todos os lotes para a vista de jogo punha 37% de triângulos na cena da Holanda.
// - Anel de perto (nível 0, da Alta para cima, câmera a menos de `TREE_CLOSE`): as `CLOSE_MAX` árvores mais próximas do alvo
//   da câmera, a até `CLOSE_R` dele. Uma árvore de perto tem 5 a 12 vezes os triângulos da vista de jogo.
// - Anel do meio (nível 1, a vista de jogo): as árvores dentro da tela (com `MID_IN` de margem; a que já está emprestada só
//   sai depois de `MID_KEEP`) e mais perto do olho que a distância em que a mata inteira vira a versão leve; no máximo
//   `MID_MAX` (vezes o alcance do nível), as mais próximas primeiro.
const CLOSE_R = 4, CLOSE_OUT = 0.6, CLOSE_MAX = 140, CLOSE_STEP = 0.3, CLOSE_EVERY = 4;
const MID_MAX = 2600, MID_IN = 1.12, MID_KEEP = 1.3, MID_DEEP = 1.06;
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
/** Tom da laje das casas vazias à noite (luar frio). */
const SLOT_MOON = new THREE.Color('#b9c8ee');
/** Estudo da luz: quanto a laje das casas vazias escurece à noite sobre o entorno seco escuro (`NIGHT_DEEP.land`). */
const SLOT_DEEP = 0.7;
/** Escurecimento da laje de dia sobre fundo claro (D57): multiplica o `fill` do entorno, mais nos canais azul e verde (quente). */
const SLOT_DAY = new THREE.Color(0.74, 0.68, 0.6);
/** O mesmo sobre areia e chapada: o fundo ali tem textura e é escuro em partes, então a laje precisa de mais corpo. */
const SLOT_DAY_SAND = new THREE.Color(0.62, 0.54, 0.44);
/** Anel de foco do fantasma (D51), de perto: fio de 0,055 (era 0,13) e menos opaco; ao lado das divisas das peças ele não pode pesar mais que elas. */
const HOVER_OPACITY = 0.4;
/** Opacidade do anel com o zoom aberto (`rig.dist` 24 ou mais): ali o fio já é fino na tela. */
const HOVER_FAR = 0.8;
/** Quanto do anel some sobre fundo claro (D57): 0,5 deixa o fio branco legível sem pesar mais que as divisas das peças. */
const HOVER_LIGHT_CUT = 0.35;
const tmpM = new THREE.Matrix4();
/** Tabuleiro que cresce (padrão; `?cresce=0` desliga): construções sobem do chão (só a altura); copas, plantas e enfeites brotam inteiros do pé. */
const GROW_RISES = /^(wall:|roof:|house|barn|farm:|mill|landmark|special:|syn:|tower)/;
const growBuf = new Float32Array(16);
/** Uma instância na onda do tabuleiro que cresce: vai de `from` a `to` a partir de `t0` (tempo do mundo); `out` = sai (encolhe e solta a vaga). */
interface Grow { pool: Pool; i: number; from: Float32Array; to: Float32Array; color: THREE.Color; t0: number; out: boolean }
const tmpVP = new THREE.Matrix4();
const tmpV2 = new THREE.Vector2();
const tmpM2 = new THREE.Matrix4();
const tmpTop = new THREE.Vector3();
const tmpIsle = new THREE.Vector3();
const tmpGoal = new THREE.Vector3();
const tmpQ = new THREE.Matrix4();
/** Seções de andaime em volta da maravilha (3 por lado). */
const WONDER_SCAFFOLDS = 12;
const tmpColor = new THREE.Color();
const tmpQuat = new THREE.Quaternion();
const tmpV = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
/** O viaduto de paisagem montado (`Theme.wonder.span`): a malha, o trem e o relógio dele. `dirty` = uma peça do vão foi refeita. */
interface WonderSpanDraw {
  geo: ViaductGeo;
  loco: THREE.InstancedMesh;
  car: THREE.InstancedMesh;
  dirty: boolean;
  clock: number;
  puff: number;
}
/**
 * A muralha de paisagem (`Theme.wonder.span: 'muralha'`), ao lado da maravilha do canteiro e noutro lugar do mapa: a malha (alicerces,
 * corpo, remate), o andaime, os guardas da ronda e os relógios deles e dos faróis. `sig` = a muralha desenhada (as peças dela); `dirty` =
 * uma peça dela foi refeita; `grow` = segundos da obra que ainda aparece onde a muralha acabou de crescer, em `heads`.
 */
interface WallDraw {
  sig: string;
  geo: WallGeo;
  base: THREE.InstancedMesh;
  body: THREE.InstancedMesh;
  crown: THREE.InstancedMesh;
  scaffold: THREE.InstancedMesh;
  guard: THREE.InstancedMesh;
  dirty: boolean;
  clock: number;
  puff: number;
  grow: number;
  heads: WallGeo['works'][number];
}
/** Guardas da ronda: passo (unidades por segundo), pausa em cada ponta (s), quantos no máximo. Faróis: o ciclo do revezamento, o intervalo entre uma torre e a seguinte e quanto cada uma fumega (s). */
const PATROL = { speed: 0.045, pause: 3.2, max: 8 };
const BEACON = { cycle: 46, relay: 2.4, burn: 8, puff: 0.34 };
/** Estudo de miniatura, parte "tinta" (`?miniatura`): multiplicadores da saturação e da bruma, e a vinheta. */
const MINI_TINTA = { saturation: 1.1, vignette: 0.32, haze: 0.35, handmade: 1.9 };
/** Estudo de miniatura, parte "inclinado": inclinação do plano de foco (`P.slant`). */
const MINI_SLANT = [0.5, 0.2];
const WHITE = new THREE.Color(1, 1, 1);
/** Densidade do clima por qualidade. */
const WEATHER: Record<Quality, number> = { cinema: 1, ultra: 1, high: 1, medium: 0.5, low: 0 };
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
/** Quanto da luz que chega ao chão ele devolve para paredes e copas (a cor vem do mapa do chão). */
const BOUNCE = 0.7;
/** O Ultra não tem o SSGI (ver post.ts): o mapa do chão devolve um pouco mais de luz para compensar. */
const BOUNCE_ULTRA = 1.3;
/** À noite o Ultra sobe a luz rebatida até aqui (de dia fica em BOUNCE_ULTRA, para o dia não mudar). */
const BOUNCE_ULTRA_NIGHT = 2.2;
/** E as poças dos lampiões: o SSGI espalhava também a luz das janelas acesas. */
const LAMPS_ULTRA = 9;
/** Halo largo e morno das casas acesas, só no Ultra e só à noite. */
const HALO_ULTRA = 2;
/** Ambiente morno que o Ultra soma à noite (na luz rebatida do chão) no lugar do que o SSGI espalhava. */
const WARM_ULTRA = new THREE.Color(0.45, 0.3, 0.15);
/** Estudo da luz: quanto a poça de luz avança para a frente da casa (em tamanhos do kit) e o raio dela (desvio da gaussiana). */
const LAMP_FRONT = 0.09;
const LAMP_SIGMA = 0.115;
/** Estudo da luz: o tom frio que a areia, a chapada e o pergaminho do entorno pegam com a noite funda (vezes `NIGHT_DEEP.land`). */
const LAND_MOON = [0.84, 0.98, 1.3] as const;
/** Força das poças dos lampiões com a noite fechada. */
const LAMPS = 5;

/** Assinatura dos níveis de uma peça: o que muda a malha dela (alturas, emendas, onde ela está no mundo). */
function levelSig(lvs: BuildOpts['levels']): string {
  if (!lvs) return '';
  const t = lvs.terrain;
  const w = t?.world;
  return `${lvs.own}${lvs.nb.join('')}${lvs.sec?.join('') ?? ''}${lvs.placed?.map(Number).join('') ?? ''}${t ? `|${t.h.join(',')};${t.c};${t.he.join(',')};${t.co.join(',')}` : ''}${w ? `@${w.x.toFixed(2)},${w.z.toFixed(2)},${w.rot}` : ''}`;
}

/** O morro no meio da peça sobe mais que o nível lógico dele (só a aparência; baixo, para o morro não virar uma cúpula por peça). */
/**
 * O relevo é do mundo: onde a vizinha já assentada tem a borda mais baixa (ou mais alta), o alvo do setor puxa esta fração do caminho
 * até ela. Sem isso, cada peça cercada de vizinhas mais baixas vira uma almofada (platô no meio e encosta para todos os lados).
 */
const WORLD_PULL = 0.42;

function tileMatrix(q: number, r: number, rot: number, y = 0, out = new THREE.Matrix4()) {
  const { x, z } = hexToWorld(q, r);
  return out.makeRotationY((-rot * Math.PI) / 3).setPosition(x, y, z);
}

/** Interações de uma peça colocada, convertidas para a orientação de origem da peça. */
function synBase(hits: SynHit[], rot: number): { sector: number; kind: SynKind }[] {
  return hits.map((h) => ({ sector: (h.edge - rot + 6) % 6, kind: h.kind }));
}
/** Correnteza por borda (mundo) convertida para a orientação de origem da peça. */
const flowBase = (f: readonly number[], rot: number) => f.map((_, s) => f[(s + rot) % 6]);
const synSig = (s: { sector: number; kind: SynKind }[]) =>
  s
    .map((x) => `${x.sector}${x.kind[0]}`)
    .sort()
    .join('');


/** O que o `World` guarda de cada peça assentada para refazê-la no lugar (Encostas, Paisagem viva). */
type GroundLight = readonly [number, number, number, number];
/** Casa e giro da peça, e o que a jogada ergue nela (o marco do miolo não vai onde já há marco de era, sítio ou maravilha). */
type CoreAt = { q: number; r: number; rot: number; eraMark?: number; site?: SiteKind; wonder?: boolean };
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
  /** Efeitos da jogada guardados para o instante do contato (`placeFx`); saem uma vez só, no quadro em que a peça toca o chão. */
  fx?: PlaceResult;
  /** Até onde a poeira já envelheceu com o mundo parado (`__drop`): a captura mostra a poeira na idade da queda. */
  seen: number;
}

/** Construções de interação: sobem do chão depois que a peça assenta. */
const BUILDS: ReadonlySet<string> = new Set(['logs', 'mill', 'mill:water', 'wheel:mill', 'wheel:engenho', 'sails', 'rotor', 'fence', 'apiary', 'landmark', 'landmark:0', 'landmark:1', 'landmark:2', 'pennant']);
/** Instante (depois de assentar) em que o andaime começa a desmontar. */
const SCAFFOLD_DOWN = 0.9;
const easeOutBack = (x: number) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);

/** Estado da iluminação: interpolado suavemente entre as horas do dia. */
interface Sky {
  bg: THREE.Color;
  fill: THREE.Color;
  line: THREE.Color;
  sun: THREE.Color;
  sunI: number;
  sunDir: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiI: number;
  night: number;
  /** Densidade da bruma no chão e da névoa rasteira (atmosphere.ts). */
  haze: number;
  mist: number;
  /** Multiplica só a luz direta do sol (e o que ela rebate no chão), não a bruma, as nuvens nem o céu (`?luz=`). */
  key?: number;
}

/** Clima passageiro (o jogador toca no céu ou no botão): chuva, neve ou sol limpo. */
export type PassingWeather = 'rain' | 'snow' | 'sun';
/** Quanto dura o clima tocável (segundos do mundo) e quanto leva para entrar e sair. */
export const WEATHER_SECONDS = 30;
const WEATHER_FADE = 2.5;
const WX: Record<PassingWeather, { kind: 'rain' | 'snow' | 'pollen'; colors: [string, string]; density: number; size: number; opacity: number; clouds: number; tint: string; tintK: number; sunI: number; hemiI: number; mist: number }> = {
  rain: { kind: 'rain', colors: ['#d8e4f2', '#b4c8de'], density: 1, size: 1, opacity: 0.8, clouds: 0.36, tint: '#9fb0c6', tintK: 0.55, sunI: 0.4, hemiI: 0.9, mist: 0.35 },
  snow: { kind: 'snow', colors: ['#ffffff', '#e6eefa'], density: 1.6, size: 1.5, opacity: 1, clouds: 0.3, tint: '#c4d2e4', tintK: 0.4, sunI: 0.6, hemiI: 0.95, mist: 0.3 },
  sun: { kind: 'pollen', colors: ['#fff3b8', '#ffd47a'], density: 1.5, size: 2.4, opacity: 1, clouds: 0, tint: '#ffe0a0', tintK: 0.28, sunI: 1.2, hemiI: 1.04, mist: -1 },
};

const tmpSnap = new THREE.Vector3();
const tmpFit = new THREE.Vector3();
/** Raio do filtro da sombra do sol, em texels: o de sempre e o piso do borrão de largura fixa (abaixo dele o degrau do texel aparece). */
const SHADOW_RADIUS = 1.6;
const SHADOW_RADIUS_MIN = 0.55;
/** Folga do mapa de sombra ajustado ao tabuleiro, além do círculo das casas da fronteira (a sombra comprida da hora dourada cai para fora). */
const SHADOW_MARGIN = 1;
const tmpGrade = new THREE.Color();
const tmpColor2 = new THREE.Color();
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

/** Matiz de uma cor (com a luminância normalizada em 1) aplicada com força `k`; `k` negativo dá o tom oposto. */
function tintOf(c: THREE.Color, k: number, out: THREE.Color) {
  const l = Math.max(1e-4, c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722);
  return out.setRGB(1 + (c.r / l - 1) * k, 1 + (c.g / l - 1) * k, 1 + (c.b / l - 1) * k);
}

/**
 * Luz de diorama (padrão desde a D58; `?luz=base` volta à de antes): o sol vai para trás e para o lado de quem olha na câmera inicial (contraluz
 * lateral, do mesmo lado em que o tema já o punha), um pouco mais baixo, e a luz direta pesa mais que a do céu. As encostas
 * ganham volume, as sombras caem para a câmera e as copas e telhados acendem na borda. Só o dia e a hora dourada: a noite e
 * os crepúsculos têm a luz própria (e o teste de legibilidade da noite). `az` é o ângulo entre o sol e a câmera, no chão.
 */
export interface LuzSpec {
  az: number;
  drop: number;
  minElev: number;
  key: number;
  fill: number;
  /** Hora dourada: elevação do sol (graus), cor que o sol puxa e quanto, cor fria que o céu puxa e quanto, a bruma (fração) e a luz direta (no lugar de `key`). */
  gold?: { elev: number; sun: string; sunK: number; sky: string; skyK: number; haze: number; key: number };
  /** Noite com foco (V10): ver `NIGHT_FOCUS` em nightLight.ts. O Ultra mantém o halo próprio (`HALO_ULTRA`). os campos opcionais são do estudo da luz (`NIGHT_DEEP`). */
  night?: { glow: number; halo: number; hemi: number; moonRim: number; moon?: number; lamps?: number; bloom?: number; curve?: number; glint?: number; land?: number; sea?: number };
  /**
   * Sombra do sol (estudo da luz): `fit` ajusta o mapa de sombra ao tabuleiro quando ele é menor que a vista (o mapa cobria o mar em
   * volta, onde nada faz sombra, e a sombra das casas saía borrada); `blur` é a largura do borrão da sombra em unidades do mundo
   * (antes era fixa em texels: com o zoom aberto a sombra de uma casa virava mancha).
   */
  shadow?: { fit: boolean; blur: number };
}
export const LUZ: Record<'base' | 'diorama' | 'estudo', LuzSpec | null> = {
  base: null,
  diorama: { az: 105, drop: 6, minElev: 32, key: 1.7, fill: 0.8, gold: { elev: 32, sun: '#ffb05a', sunK: 0.5, sky: '#8ea9d8', skyK: 0.5, haze: 0.35, key: 2 }, night: { ...NIGHT_FOCUS } },
  estudo: {
    az: 105, drop: 6, minElev: 32, key: 1.7, fill: 0.8,
    gold: { elev: 27, sun: '#ffb05a', sunK: 0.5, sky: '#8ea9d8', skyK: 0.55, haze: 0.35, key: 2.3 },
    night: { ...NIGHT_DEEP },
    shadow: { fit: true, blur: 0.016 },
  },
};
export type Luz = keyof typeof LUZ;

function luzSky(s: Sky, tod: TimeOfDay, luz: Luz, theme: Theme): Sky {
  const L = LUZ[luz];
  if (L?.night && tod === 'night') {
    s.hemiI *= L.night.hemi;
    s.sunI *= L.night.moon ?? 1;
  }
  if (!L || (tod !== 'day' && tod !== 'golden')) return s;
  const d = s.sunDir, h = Math.hypot(d.x, d.z);
  const cam = Math.atan2(Math.cos(START_YAW), Math.sin(START_YAW));
  const rel = Math.atan2(Math.sin(Math.atan2(d.z, d.x) - cam), Math.cos(Math.atan2(d.z, d.x) - cam));
  // O tema que já põe o sol mais para trás (Inverno, Chamonix: contraluz no mar) fica com o dele.
  const az = Math.max(Math.abs(rel), THREE.MathUtils.degToRad(L.az));
  const a = cam + Math.sign(rel || 1) * az;
  // Na hora dourada o sol desce mais (sombra comprida, borda acesa), esquenta, e o céu esfria: luz quente, sombra fria.
  const G = tod === 'golden' ? L.gold : undefined;
  const e = G ? THREE.MathUtils.degToRad(G.elev) : Math.max(THREE.MathUtils.degToRad(L.minElev), Math.atan2(d.y, h) - THREE.MathUtils.degToRad(L.drop));
  if (G) {
    s.sun.lerp(new THREE.Color(G.sun), G.sunK);
    s.hemiSky.lerp(new THREE.Color(G.sky), G.skyK);
    s.haze *= G.haze;
  }
  s.sunDir.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
  // A força própria do tema (Inverno) vale na mesma proporção na hora dourada.
  s.key = ((theme.diorama?.key ?? L.key) / L.key) * (G ? G.key : L.key);
  s.hemiI *= theme.diorama?.fill ?? L.fill;
  return s;
}

function skyFor(theme: Theme, tod: TimeOfDay): Sky {
  const C = (h: string) => new THREE.Color(h);
  const mix = (a: string, b: string, t: number) => C(a).lerp(C(b), t);
  const [dx, dy, dz] = theme.sunDir;
  /** Sol com elevação `elev` e o azimute do tema girado de `turn` (graus). */
  const sunAt = (elev: number, turn: number) => {
    const a = Math.atan2(dz, dx) + THREE.MathUtils.degToRad(turn), e = THREE.MathUtils.degToRad(elev);
    return new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
  };
  if (tod === 'dawn')
    // Sol rasante do outro lado do céu, luz rosada, céu lilás e névoa no chão; algumas janelas ainda acesas.
    return {
      bg: mix(theme.bg, '#e3c6d6', 0.45),
      fill: mix(theme.voidFill, '#ead2de', 0.4),
      line: mix(theme.voidLine, '#f6e2ea', 0.35),
      sun: C('#ffc6a4'),
      sunI: theme.sunIntensity * 0.72,
      sunDir: sunAt(13, -95),
      hemiSky: mix(theme.hemiSky, '#aeb8ec', 0.5),
      hemiGround: mix(theme.hemiGround, '#56506a', 0.35),
      hemiI: theme.hemiIntensity * 0.85,
      night: 0.15,
      haze: 0.03,
      mist: 0.8,
    };
  if (tod === 'aurora')
    // Sol ainda mais baixo que o amanhecer, rosado, com sombra comprida.
    return {
      bg: mix(theme.bg, '#f3c2b4', 0.38),
      fill: mix(theme.voidFill, '#f6d2c6', 0.34),
      line: mix(theme.voidLine, '#fbe4da', 0.28),
      sun: C('#ffc9a8'),
      sunI: theme.sunIntensity * 0.78,
      sunDir: sunAt(8, -55),
      hemiSky: mix(theme.hemiSky, '#f0b8b0', 0.4),
      hemiGround: mix(theme.hemiGround, '#6a5048', 0.3),
      hemiI: theme.hemiIntensity * 0.82,
      night: 0.08,
      haze: 0.028,
      mist: 0.35,
    };
  if (tod === 'golden')
    // Fim de tarde: sol baixo e dourado, sombras compridas, ar morno.
    return {
      bg: mix(theme.bg, '#f2cf96', 0.3),
      fill: mix(theme.voidFill, '#f5d9a8', 0.26),
      line: mix(theme.voidLine, '#fbe8c4', 0.22),
      sun: C('#ffcf88'),
      sunI: theme.sunIntensity * 1.02,
      sunDir: sunAt(26, 18),
      hemiSky: mix(theme.hemiSky, '#ffdcb0', 0.35),
      hemiGround: mix(theme.hemiGround, '#6a5040', 0.25),
      hemiI: theme.hemiIntensity * 0.9,
      night: 0,
      haze: 0.022,
      mist: 0,
    };
  if (tod === 'dusk')
    return {
      bg: mix(theme.bg, '#f09a74', 0.42),
      fill: mix(theme.voidFill, '#f4ae88', 0.4),
      line: mix(theme.voidLine, '#fbd0b4', 0.35),
      sun: C('#ffb074'),
      sunI: theme.sunIntensity * 0.95,
      sunDir: new THREE.Vector3(dx * 1.8, 0.42, dz * 1.8),
      hemiSky: mix(theme.hemiSky, '#ffc2a0', 0.55),
      hemiGround: mix(theme.hemiGround, '#5a3a4a', 0.4),
      hemiI: theme.hemiIntensity * 0.8,
      night: 0.35,
      haze: 0.03,
      mist: 0.5,
    };
  if (tod === 'night')
    return {
      bg: mix(theme.bg, '#18203e', 0.9),
      fill: mix(theme.voidFill, '#1f2848', 0.88),
      line: mix(theme.voidLine, '#34426e', 0.82),
      sun: C(NIGHT_LIGHT.sun),
      sunI: NIGHT_LIGHT.sunI,
      sunDir: new THREE.Vector3(-dx, 0.9, -dz),
      hemiSky: C(NIGHT_LIGHT.hemiSky),
      hemiGround: C(NIGHT_LIGHT.hemiGround),
      hemiI: NIGHT_LIGHT.hemiI,
      night: 1,
      haze: 0.02,
      mist: 0.3,
    };
  return {
    bg: C(theme.bg),
    fill: C(theme.voidFill),
    line: C(theme.voidLine),
    sun: C(theme.sun),
    sunI: theme.sunIntensity,
    sunDir: new THREE.Vector3(dx, dy, dz),
    hemiSky: C(theme.hemiSky),
    hemiGround: C(theme.hemiGround),
    hemiI: theme.hemiIntensity,
    night: 0,
    haze: 0.008,
    mist: 0,
  };
}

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

export class World {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
  readonly rig = new CameraRig();
  readonly life: Life;
  theme!: Theme;
  quality: Quality = 'high';
  timeOfDay: TimeOfDay = 'day';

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
    const d = LUZ[this.luzPreset]?.night?.lamps && !this.luzesBase ? b.decos.find((o) => o.key === 'special:lighthouse') : undefined;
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
  private chimFlat: number[] = [];
  private chimDirty = false;
  private get chimneys(): number[] {
    if (this.chimDirty) {
      this.chimDirty = false;
      this.chimFlat = [];
      for (const list of this.chimMap.values()) for (const v of list) this.chimFlat.push(v);
    }
    return this.chimFlat;
  }
  /** Chaminés de uma peça no mundo, a partir do que o `buildTile` devolveu e da matriz da peça. */
  private setChimneys(key: number, b: TileBuild, m: THREE.Matrix4) {
    const out: number[] = [];
    const v = new THREE.Vector3();
    for (let i = 0; i < b.chimneys.length; i += 4) {
      v.set(b.chimneys[i], b.chimneys[i + 1], b.chimneys[i + 2]).applyMatrix4(m);
      out.push(v.x, v.y, v.z, b.chimneys[i + 3]);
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
  /** Sombra das cascatas guardada: direção do sol e pose da câmera do último redesenho. */
  private csmSun = new THREE.Vector3();
  private csmCamPos = new THREE.Vector3(1e9, 0, 0);
  private csmCamQuat = new THREE.Quaternion();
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
  private sky!: Sky;
  private skyTarget!: Sky;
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
      this.applySky();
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
  private stampMat = new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0.8, depthWrite: false, fog: false, side: THREE.DoubleSide });
  private slots: THREE.InstancedMesh;
  private slotMat = new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0.55, depthWrite: false, fog: false });
  private slotCount = 0;
  /** Para onde vai a força da laje cheia em volta do fantasma (`slotFocus.z`): 1 com o fantasma à vista, 0 em repouso. */
  private slotNearGoal = 0;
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
  private hoverRing: THREE.Mesh;
  /** 0 a 1: o quanto o entorno é claro (leveza do anel de foco). */
  private hoverLight = 0;
  /** Manchas de luz no chão das vizinhas que mudam: malha que segue o terreno, com teste de profundidade (não cobre casa nem árvore). */
  private nbMesh!: THREE.Mesh;
  private nbPulse = uniform(1);
  private nbMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  /** Jogada válida do fantasma. Os estágios finais e o realce chegam depois de `GHOST_SETTLE_MS` parado. */
  private nbWant: { board: Board; n: number; def: TileDef; q: number; r: number; rot: number; angle: number; check: Check; stages?: Stages } | null = null;
  private nbShown = false;
  private nbT = 0;
  /** Quantas peças sobem, crescem e fazem ambos na prévia desenhada (depuração: `window.__nbPreview`). */
  nbInfo = { rise: 0, grow: 0, both: 0 };
  /** Terra contínua (Fase 3): o fantasma que mostra a paisagem (contorno da mancha, bordas abertas, laço que fecha, umidade) e o laço do pouso. */
  private readonly trace = new LandTrace();
  /** A vista da jogada do fantasma, à espera do atraso de ~120 ms, e a casa (e giro) a que pertence; `traceShown` = já montada. */
  private traceWant: { view: TerraView; q: number; r: number; rot: number } | null = null;
  private traceShown = false;
  private traceErr = '';
  /** Encaixe fluido (`?fluido`): o deslocamento do desenho das peças (`fluid.ts`); nulo = hexágonos de sempre. */
  private warp: Warp | null = null;
  private unwarp?: (x: number, z: number) => readonly [number, number];
  /** Liga o desenho fluido (antes da primeira peça): chão, água e decoração deslocados, casas vazias em mancha. */
  setFluid(on: boolean) {
    if (on === !!this.warp) return;
    this.warp = on ? new Warp(0x2a) : null;
    const w = this.warp;
    // Uma função só por deslocamento: o mapa do mar guarda o inverso de cada texel enquanto ela for a mesma.
    this.unwarp = w ? (x, z) => w.inverse(x, z) : undefined;
    this.life.warp = this.warp && this.ghostTrue ? this.warp : null;
    // Terra contínua: o chão lê o campo de terreno do mundo, que só existe com o desenho deslocado.
    if (on) groundMap.enableLand();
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
    this.hoverRing.geometry.dispose();
    this.hoverRing.geometry = on ? new THREE.RingGeometry(0.79, 0.845, 28).rotateX(-Math.PI / 2) : new THREE.RingGeometry(0.9, 0.945, 6).rotateX(-Math.PI / 2);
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
  private hoverMat = new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: HOVER_OPACITY, depthWrite: false, fog: false });
  private markers: THREE.Mesh[] = [];
  /** Anéis dourados que se abrem em volta da peça (encaixe perfeito, nova era); cada um com o próprio material para apagar sozinho. */
  private halos: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicNodeMaterial>; t: number; dur: number; grow: number }[] = [];
  /** Realce do encaixe (item 10 da rodada 3 do visual): a emenda de cada borda que casou acende e apaga em ~1,2 s. */
  private seamGlows: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicNodeMaterial>; t: number }[] = [];
  /** Até quando (no relógio do mundo) a vizinha que cresce com a Paisagem viva solta folhas e brilho: só depois de uma jogada, não na reconstrução. */
  private growFxUntil = -1;
  /** Posição das marcas de borda relativa ao fantasma (elas acompanham a peça flutuando). */
  private markerLocal: THREE.Vector3[] = [];
  private ghost: LiveTile | null = null;
  private ghostKey = '';
  /** Casa, giro e margem da saia do fantasma (para a pré-visualização no mapa do chão). */
  private ghostCell: { q: number; r: number; rot: number; skirt: number } | null = null;
  /** Assinatura das peças vivas hoje estampadas no mapa do chão; `null` = refazer (um `bake` ou `buildAll` desfez a estampa). */
  private paintSig: string | null = '';
  /** Quando o fantasma chegou à casa atual (relógio real) e quanto ele precisa parado para entrar nos mapas. */
  private ghostSince = 0;
  private static readonly GHOST_SETTLE_MS = 120;
  private ghostTarget = new THREE.Vector3();
  private ghostAngle = 0;
  private drops: Drop[] = [];
  private sprites = new Sprites();
  private weather = new Weather();
  /** Chuva, neve ou pólen do clima tocável: uma segunda camada, escondida quando não há clima. */
  private precip = new Weather();
  private wx: { kind: PassingWeather; age: number } | null = null;
  /** Tipo cuja luz e partículas estão no ar (fica até a saída terminar) e a força atual, de 0 a 1. */
  private wxKind: PassingWeather | null = null;
  private wxAmt = 0;
  private cloudsBase = 0.16;
  private wxSkyBuf: Sky | null = null;
  private fireflies = new Fireflies();
  private smokeClock = 0;
  /** Velocidade suavizada do fantasma (inclina na direção do movimento). */
  private ghostVel = new THREE.Vector2();
  private ghostPrev = new THREE.Vector3();
  private post: Post | null = null;
  private time = 0;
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
    this.life.riverLine = (p, a, b) => {
      if (!this.vivaOn) return undefined;
      const widths = this.widths.get(p.key);
      if (!widths || !this.channelChanged(p, flowBase(waterShape(p.def.edges, p.def.seed).widths, (6 - p.rot) % 6))) return undefined;
      const local = (side: number) => side < 0 ? -1 : (side - p.rot + 6) % 6;
      const angle = p.rot * Math.PI / 3, c = Math.cos(angle), s = Math.sin(angle);
      return riverAxis(p.def, flowBase(widths, p.rot), local(a), local(b)).map(([x, z]) => [x * c - z * s, x * s + z * c]);
    };
    this.life.onSplash = (x, z) => this.sprites.splash(x, WATER_Y, z, 7);
    this.life.onTrade = (x, z) => this.burst(x, z, 'sparkle', 12, 0.12);
    this.life.levelOf = (q, r) => (this.flatDraw ? 0 : this.levelOf(q, r));
    this.life.groundRise = (x, z) => this.riseAt(x, z);
    this.life.onSmoke = (x, y, z) => this.sprites.smoke(x, y, z, tc(this.theme.smoke), U.wind.value);

    this.sun.castShadow = true;
    countShadowPasses(this.renderer);
    this.initGpuTimer();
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
    voidMesh.renderOrder = -1;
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

    this.hoverRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 0.945, 6).rotateX(-Math.PI / 2), this.hoverMat);
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);
    // Prévia das vizinhas que sobem (Encostas) ou crescem (Paisagem viva) com a peça do fantasma: um realce suave sobre a casa delas.
    this.nbMat.colorNode = vec4(attribute('color', 'vec3'), attribute('alpha', 'float').mul(this.nbPulse));
    this.nbMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.nbMat);
    this.nbMesh.frustumCulled = false;
    this.nbMesh.renderOrder = 3;
    this.nbMesh.visible = false;
    this.scene.add(this.nbMesh);
    this.scene.add(this.trace.group);

    // Marcas de borda do fantasma: finas (raio 0,02) e um pouco translúcidas, para não pesarem mais que as divisas (D51).
    const pill = new THREE.CapsuleGeometry(0.02, 0.5, 3, 8).rotateZ(Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(pill, new THREE.MeshBasicNodeMaterial({ fog: false, transparent: true, opacity: 0.85 }));
      m.visible = false;
      this.markers.push(m);
      this.markerLocal.push(new THREE.Vector3());
      this.scene.add(m);
    }

    this.precip.mesh.visible = false;
    this.scene.add(this.sprites.group, this.weather.mesh, this.precip.mesh, this.fireflies.mesh);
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
  }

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
    RANGE.footEmit.value = veil ? 0.6 : mode === 'pergaminho' ? 0.62 : 0.45 * day;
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
    this.cloudsBase = theme.period === 'futuro' ? 0.08 : 0.16;
    U.clouds.value = this.cloudsBase;
    // Várzea (Theme.floodplain): a cor fértil perto do rio; sem ela o chão sai como sempre.
    U.flood.value = theme.floodplain ? 1 : 0;
    if (theme.floodplain) {
      U.floodReach.value = theme.floodplain.reach;
      U.floodColor.value.set(theme.floodplain.color);
    }
    U.fieldSnow.value = theme.fieldSnow ?? 1;
    U.tulipField.value = theme.tulipFields ? 1 : 0;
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
    for (let k = 0; k < 4; k++) U.landCol[k].value.set(theme.ground[k]).multiplyScalar(k === T.Forest ? forestDark() : 1);
    this.eggClear();
    this.setSurround(theme);
    this.applyArt(theme);
    this.setRange();
    this.maquete?.setTheme(theme);
    this.skyTarget = this.skyOf(theme, this.timeOfDay);
    this.sky = this.skyOf(theme, this.timeOfDay);
    this.skyAge = HOUR_FADE;
    this.applySky();
    this.preview.setTheme(theme);
    this.weather.setTheme(theme);
    this.weather.setDetail(WEATHER[this.quality]);
    // O fantasma guarda cores e decoração do tema antigo: descarta em vez de só esconder.
    this.dropGhost();
    this.clearGhost();
    // Mapa refeito do zero (outra partida, desfazer, fim de um vídeo): a onda de uma era passada não continua.
    U.eraWave.value.w = 0;
    this.reliefMax = this.levelsEnabled ? (this.pieceRelief ? 2 : theme.relief?.levels ?? 0) : 0;
    this.levelCache.clear();
    this.seams.clear();
    this.rebuild(board);
  }

  /** Troca a hora do dia: a luz passa devagar para a nova, ou na hora com `instant` (vídeo). */
  setTimeOfDay(tod: TimeOfDay, instant = false) {
    this.timeOfDay = tod;
    if (instant) this.life.phase = phaseOfTod(tod);
    if (!this.theme) return;
    this.skyTarget = this.skyOf(this.theme, tod);
    if (instant) {
      this.sky = this.skyOf(this.theme, tod);
      this.skyAge = HOUR_FADE;
      this.applySky();
    } else this.startSkyFade();
    this.shadowClock = 0.25;
  }

  /** `?estacao=`: a estação desenhada, por cima do tema e das jogadas (capturas). */
  seasonForce: 0 | 1 | 2 | 3 | null = null;

  /**
   * Estação e hora em fusão (A4 da direção de arte; o `main.ts` liga por padrão, `?fusao=0` desliga): a estação caminha em
   * `SEASON_FADE` s do mundo e a hora em `HOUR_FADE` s reais, com entrada e saída suaves (`core/worldRhythm.ts`). Desligada, as duas
   * trocam como antes.
   */
  fade = false;
  /**
   * Brisa (A12 da direção de arte; o `main.ts` liga por padrão, `?brisa=0` desliga): as pás dos moinhos giram com a rajada que passa
   * por elas, a fumaça das chaminés segue o vento e deita na rajada, o pano das bandeiras tremula (`U.brisa`, `flagFlap` em
   * materials.ts) e nos temas de mar aberto veleiros cruzam ao largo. Só vida de ambiente, fora do save.
   */
  get brisa() {
    return this.life.gust !== null;
  }
  set brisa(on: boolean) {
    this.life.gust = on ? gustAt : null;
    this.sprites.air = on ? airAt : null;
    U.brisa.value = on ? 1 : 0;
  }

  /** Estação desenhada (contínua) e a regra de quando a troca anima. */
  private seasonFade: SeasonFade = newSeasonFade();
  /** Gancho `__estacaoMeio`: congela a estação desenhada num valor contínuo de [0, 4) (capturas de uma troca); null solta. */
  seasonPin: number | null = null;

  /**
   * Estação visual: o tema pode travar (Inverno, Sakura); senão segue as jogadas, com o mesmo trinco da pontuação. Com `instant`
   * (reconstrução, desfazer, outra partida) ela vai para o lugar sem animar; no `tick`, anima só na jogada que vira a estação.
   */
  private applySeason(instant = false, dt = 0) {
    const n = this.board?.list.length ?? 0;
    // A peça do centro não conta: a estação visível é a da última jogada.
    const forced = this.seasonForce ?? this.theme?.season;
    const s = forced ?? seasonAt(Math.max(0, n - 2), this.board?.rules.seasonLock);
    const shown = this.seasonPin ?? stepSeason(this.seasonFade, s, n, dt, this.fade && !instant && forced === undefined);
    // Reconstruir (outro tema, outra partida) relê o tema mesmo com a estação igual.
    if (shown === this.seasonDrawn && !instant) return;
    this.seasonDrawn = shown;
    U.season.value = shown;
    // Entre duas estações, a quantidade de cada traço se mistura (a neve pousa aos poucos, a palha cobre o canteiro aos poucos);
    // a cor de cada um é a média pesada pela quantidade, então o tom não salta quando uma das duas não tem o traço.
    const a = Math.floor(shown) % 4, k = shown - Math.floor(shown);
    const la = this.theme?.seasonLook?.[a as 0 | 1 | 2 | 3], lb = this.theme?.seasonLook?.[((a + 1) % 4) as 0 | 1 | 2 | 3];
    // Estação com cara própria no tema (`Theme.seasonLook`): sem neve no cerrado, capim de palha na seca.
    U.snow.value = lerpN(la?.snow ?? (a === 3 ? 1 : 0), lb?.snow ?? (a === 2 ? 1 : 0), k);
    U.seasonStd.value = lerpN(la && !la.std ? 0 : 1, lb && !lb.std ? 0 : 1, k);
    mixLook(U.seasonLeaf.value, la?.leaf, lb?.leaf, k);
    // Parte das árvores que perde a folha: a de cada estação, pesada pela quantidade de folha que ela tinge.
    const wa = (la?.leaf?.amount ?? 0) * (1 - k), wb = (lb?.leaf?.amount ?? 0) * k;
    U.seasonLeafShare.value = wa + wb > 0 ? ((la?.leaf?.share ?? 1) * wa + (lb?.leaf?.share ?? 1) * wb) / (wa + wb) : 1;
    mixLook(U.seasonGround.value, la?.ground, lb?.ground, k);
    // Campo em faixas em repouso (a palha do inverno da Holanda): o chão cobre os canteiros e as flores afundam.
    const tulips = !!this.theme?.tulipFields;
    mixLook(U.bandRest.value, tulips && la?.fieldRest ? { color: la.fieldRest, amount: 1 } : undefined, tulips && lb?.fieldRest ? { color: lb.fieldRest, amount: 1 } : undefined, k);
  }
  /** Último valor posto em `U.season` por `applySeason` (NaN = nada ainda): quadro sem troca não mexe nos uniformes. */
  private seasonDrawn = NaN;

  /** Tipo do clima tocável em curso (ou null). */
  get passingWeather(): PassingWeather | null {
    return this.wx?.kind ?? null;
  }

  /** Começa o clima tocável (30 s, com entrada e saída suaves); `null` encerra o que estiver passando. */
  setWeather(kind: PassingWeather | null, age = 0) {
    if (!kind) {
      if (this.wx) this.wx.age = Math.max(this.wx.age, WEATHER_SECONDS - WEATHER_FADE);
      return;
    }
    const w = WX[kind];
    this.wx = { kind, age };
    this.wxKind = kind;
    // Com `age` (capturas por software, onde o quadro é lento), o clima já entra com essa idade.
    if (age > 0) this.wxAmt = Math.min(1, age / WEATHER_FADE);
    this.precip.setKind(w.kind, w.colors, w.density, w.size);
    this.precip.setDetail(this.quality === 'low' ? 0.8 : WEATHER[this.quality]);
  }

  /** Passo do clima tocável pelo tempo do mundo (`dt` já multiplicado por `timeScale`). */
  private stepWeather(dt: number) {
    const w = this.wx;
    if (!w && this.wxAmt === 0) return;
    if (w) w.age += dt;
    const target = w && w.age < WEATHER_SECONDS - WEATHER_FADE ? 1 : 0;
    const d = dt / WEATHER_FADE;
    this.wxAmt = Math.max(0, Math.min(1, this.wxAmt + Math.max(-d, Math.min(d, target - this.wxAmt))));
    const e = this.wxAmt * this.wxAmt * (3 - 2 * this.wxAmt);
    const k = this.wxKind ? WX[this.wxKind] : null;
    this.precip.setAmount(e * (k?.opacity ?? 0));
    this.precip.mesh.visible = e > 1e-3;
    if (this.wxKind === 'rain' && e > 0.05 && this.quality !== 'low') this.rainSplashes(dt, e);
    U.clouds.value = THREE.MathUtils.lerp(this.cloudsBase, k?.clouds ?? this.cloudsBase, e);
    if (this.wxAmt === 0 && target === 0) {
      this.wx = null;
      this.wxKind = null;
      U.clouds.value = this.cloudsBase;
    }
  }

  /**
   * Respingos da chuva no chão das peças à vista, em volta do foco: a chuva toca a paisagem em vez de só passar na frente dela.
   * Só aparência (sprites da CPU, `Math.random` como as outras partículas). A taxa cresce com a área do disco e tem teto.
   */
  private rainSplashes(dt: number, e: number) {
    const r = Math.min(FX.box.value.x, this.rig.dist * 0.8, 9);
    let n = Math.min(360, 14 * r * r) * e * dt * (this.quality === 'medium' ? 0.5 : 1);
    const k = FX.scale.value;
    const cx = this.rig.target.x, cz = this.rig.target.z;
    while (n > 0) {
      if (n < 1 && Math.random() >= n) break;
      n -= 1;
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const [q, rr] = worldToHex(x, z);
      if (!this.baked.has(hkey(q, rr))) continue;
      this.sprites.rainSplash(x, this.heightAt(x, z) + this.riseAt(x, z), z, k);
    }
  }

  /** O céu do tema com a luz do clima tocável por cima (mais fria e fraca na chuva, quente e limpa no sol). */
  private weatherSky(): Sky {
    const s = this.sky, k = this.wxKind ? WX[this.wxKind] : null;
    const e = this.wxAmt * this.wxAmt * (3 - 2 * this.wxAmt);
    if ((!k || e < 1e-3) && this.eggSky.k < 1e-3) return s;
    if (!k || e < 1e-3) return this.eggSkyOver(s);
    const o = (this.wxSkyBuf ??= { ...s, bg: s.bg.clone(), fill: s.fill.clone(), line: s.line.clone(), sun: s.sun.clone(), sunDir: s.sunDir.clone(), hemiSky: s.hemiSky.clone(), hemiGround: s.hemiGround.clone() });
    const t = tmpColor2.set(k.tint);
    const f = e * k.tintK;
    o.bg.copy(s.bg).lerp(t, f * 0.7);
    o.fill.copy(s.fill).lerp(t, f * 0.5);
    o.line.copy(s.line).lerp(t, f * 0.4);
    o.sun.copy(s.sun).lerp(t, f);
    o.hemiSky.copy(s.hemiSky).lerp(t, f);
    o.hemiGround.copy(s.hemiGround).lerp(t, f * 0.4);
    o.sunDir.copy(s.sunDir);
    o.sunI = s.sunI * THREE.MathUtils.lerp(1, k.sunI, e);
    o.key = s.key;
    o.hemiI = s.hemiI * THREE.MathUtils.lerp(1, k.hemiI, e);
    o.night = s.night;
    o.haze = s.haze;
    o.mist = k.mist < 0 ? s.mist * (1 - e) : Math.max(s.mist, k.mist * e);
    return o;
  }

  /** Preset de luz (`?luz=`, ver `LUZ`): o padrão é o do estudo da luz; `?luz=diorama` e `?luz=base` voltam às de antes, para comparar. */
  luzPreset: Luz = 'estudo';
  private skyOf(theme: Theme, tod: TimeOfDay): Sky {
    return luzSky(skyFor(theme, tod), tod, this.luzPreset, theme);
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

  /**
   * Experimento de luz (gancho `__luz`): giro e elevação do sol, multiplicadores da luz direta e do céu e, para a luz de pintor da A2
   * (`?arte=pintor`), a cor para onde o sol e o céu puxam (`sun`, `sky`, 0 a 1 em `sunK`, `skyK`).
   */
  luz: { turn: number; elev: number; key: number; fill: number; sun?: string; sunK?: number; sky?: string; skyK?: number } = { turn: 0, elev: 0, key: 1, fill: 1 };
  private luzBuf: Sky | null = null;
  private lit(s: Sky): Sky {
    const L = this.luz;
    if (!L.turn && !L.elev && L.key === 1 && L.fill === 1 && !L.sunK && !L.skyK) return s;
    const o = (this.luzBuf ??= { ...s, sunDir: s.sunDir.clone(), sun: s.sun.clone(), hemiSky: s.hemiSky.clone() });
    Object.assign(o, s, { sunDir: o.sunDir.copy(s.sunDir), sun: o.sun.copy(s.sun), hemiSky: o.hemiSky.copy(s.hemiSky) });
    if (L.sunK && L.sun) o.sun.lerp(tmpColor.set(L.sun), L.sunK);
    if (L.skyK && L.sky) o.hemiSky.lerp(tmpColor.set(L.sky), L.skyK);
    const h = Math.hypot(s.sunDir.x, s.sunDir.z), a = Math.atan2(s.sunDir.z, s.sunDir.x) + THREE.MathUtils.degToRad(L.turn);
    const e = Math.atan2(s.sunDir.y, h) + THREE.MathUtils.degToRad(L.elev);
    o.sunDir.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    o.key = (s.key ?? 1) * L.key;
    o.hemiI = s.hemiI * L.fill;
    return o;
  }

  /** Pacote de arte (`Theme.art` sobre `ART_DEFAULT`) do tema atual; só vale com `?arte`. */
  private art: ThemeArtResolved = ART_DEFAULT;

  /**
   * Pacote de arte da vista de jogo (`?arte=`, A1 e A2 da direção de arte; `window.__arte` liga e desliga com a página aberta): liga
   * exatamente as partes dadas. Os shaders só mudam uniformes; aqui fica o que é da CPU: traço, luz de pintor, poços e a luz da hora.
   * Sem `?arte` na URL nada liga (os nós não estão nos shaders).
   */
  setArte(on: Iterable<ArteOpt>) {
    setArteOn(on);
    P.inkW.value = ARTE_ON.has('traco') ? 0.5 : 1;
    P.inkTint.value = ARTE_ON.has('traco') ? 0.6 : 0;
    // Luz de pintor (A2, rodada 1 do protótipo de luz e cor): sol 14° mais baixo (sombra mais longa), luz direta mais forte e céu mais
    // fraco, sol mais quente e céu mais frio. Palpite por software: o Roger decide vendo na placa dele.
    Object.assign(this.luz, ARTE_ON.has('pintor') ? { elev: -14, key: 1.15, fill: 0.8, sun: '#ffc98a', sunK: 0.35, sky: '#8fb0e6', skyK: 0.35 } : { elev: 0, key: 1, fill: 1, sunK: 0, skyK: 0 });
    if (this.board) this.updateWells(this.board);
    this.refreshSky();
  }

  /** O que muda com o tema no pacote de arte: os números dele, a tabela de cor e o fundo da lagoa. */
  private applyArt(theme: Theme) {
    const a = theme.art ?? {};
    this.art = { ...ART_DEFAULT, ...a, lut: { ...ART_DEFAULT.lut, ...a.lut } };
    if (!arteBuild.compiled) return;
    fillLut(lutTable(this.art.lut));
    // Sem cor própria, o fundo da lagoa é a água rasa do tema, clareada (o júri leu a água funda como buraco escuro).
    if (this.art.lagoon) ARTE.lagoon.value.set(this.art.lagoon);
    else ARTE.lagoon.value.copy(this.voidU.shallow.value).lerp(WHITE, 0.3);
  }

  /** Gancho `__arteAjuste`: muda os números do pacote só nesta aba (afinação), refaz a tabela e a luz. */
  arteAjuste(o: Partial<ThemeArtResolved>) {
    Object.assign(this.art, o);
    if (arteBuild.compiled) {
      fillLut(lutTable(this.art.lut));
      if (o.lagoon) ARTE.lagoon.value.set(o.lagoon);
    }
    this.refreshSky();
    return { ...this.art };
  }

  /** A parte do pacote de arte que segue a hora (chamada pela luz da hora só com alguma parte ligada). */
  private applyArtSky(s: Sky, nightK: number) {
    const day = 1 - nightK;
    // Sol baixo (hora dourada): a ilha escurece pela sombra comprida e o mar não.
    const low = THREE.MathUtils.clamp((0.62 - s.sunDir.y) / 0.2, 0, 1);
    // `?arte=entorno`: o entorno mais escuro também de dia (a noite funda já tem o seu), para a ilha ser a massa clara da tela. Nos temas
    // secos é a receita da proposta 6 (`Theme.art.land` perto de 0,75, sem tabela de cor).
    if (ARTE_ON.has('entorno')) {
      const a = this.art;
      // Com o sol baixo o mar desce mais um pouco. À noite a rampa longa do fundo (`?arte=fundo`) deixava a água perto da ilha um tico
      // mais clara que a de hoje: 6% a menos compensa.
      this.voidU.seaDim.value *= (1 + (a.sea - 1) * day) * (1 - 0.28 * low * day) * (1 - 0.06 * nightK);
      this.voidU.landDim.value.multiply(tmpColor.setRGB(1 + (a.land * a.landTint[0] - 1) * day, 1 + (a.land * a.landTint[1] - 1) * day, 1 + (a.land * a.landTint[2] - 1) * day));
    }
    // O reflexo das nuvens no mar: com o sol baixo o céu é cor de pêssego e a mancha dele sobre o mar escuro lia como lama.
    ARTE.cloudGlint.value = this.art.cloudGlint * (1 - 0.7 * low);
    // `?arte=fundo`, só no mar: a névoa de alcance e a bruma vão para o azul do largo em vez do fundo claro, para o mar fundo chegar ao
    // horizonte (o céu, `scene.background`, fica como está).
    if (ARTE_ON.has('fundo') && this.voidU.sea.value) {
      const k = this.art.horizon * day;
      tmpColor.copy(this.voidU.deep.value).multiplyScalar(0.85).lerp(s.bg, 0.3);
      A.bg.value.lerp(tmpColor, k);
      this.voidU.bg.value.lerp(tmpColor, k);
      A.haze.value.lerp(tmpColor, k * 0.6);
    }
    // `?arte=lut` e `?arte=sombra`: a tabela de cor e a sombra fria do tema, plenas de dia e pela metade (a sombra, a 40%) na noite funda.
    P.lutMix.value = ARTE_ON.has('lut') ? this.art.lutK * (1 - 0.5 * nightK) : 0;
    const tint = ARTE_ON.has('sombra') ? 1 - 0.6 * nightK : 0;
    ARTE.shadowTint.value.setRGB(this.art.shadow[0] * tint, this.art.shadow[1] * tint, this.art.shadow[2] * tint);
  }

  /** Refaz a luz da hora na hora (ganchos de experimento). */
  refreshSky() {
    if (this.theme) this.setTimeOfDay(this.timeOfDay, true);
  }

  private applySky() {
    const s = this.lit(this.weatherSky());
    if (!(this.scene.background instanceof THREE.Color)) this.scene.background = s.bg.clone();
    else this.scene.background.copy(s.bg);
    A.bg.value.copy(s.bg);
    // A bruma tem a cor do horizonte (um pouco do céu sobre o fundo) e brilha contra o sol.
    A.haze.value.copy(s.bg).lerp(s.hemiSky, 0.3);
    // A névoa rasteira é mais clara que o fundo e pega um pouco da cor do sol.
    A.mistColor.value.copy(s.bg).lerp(WHITE, 0.3 * (1 - s.night * 0.7)).add(tmpColor.copy(s.sun).multiplyScalar(0.05 * s.sunI * (1 - s.night)));
    A.glow.value.copy(s.sun).multiplyScalar(0.12 * s.sunI);
    const atmos = this.theme?.atmos;
    // Miniatura, "tinta": numa maquete não há quilômetros de ar entre o olho e o fundo, então a bruma quase some.
    A.hazeDensity.value = s.haze * (atmos?.haze ?? 1) * (this.mini.tinta ? MINI_TINTA.haze : 1);
    if (atmos) A.haze.value.lerp(tmpColor.set(atmos.hazeColor), 0.5);
    A.mist.value = s.mist;
    // Luz que o chão recebe (o sol pela altura dele e o céu), devolvida na cor do mapa do chão.
    const up = Math.max(0, s.sunDir.y / s.sunDir.length());
    const nightK = THREE.MathUtils.smoothstep(s.night, 0.25, 0.9);
    const bounceK = this.quality === 'ultra' ? BOUNCE_ULTRA + (BOUNCE_ULTRA_NIGHT - BOUNCE_ULTRA) * nightK : BOUNCE;
    U.bounce.value.copy(s.sun).multiplyScalar(s.sunI * (s.key ?? 1) * up).add(tmpColor.copy(s.hemiSky).multiplyScalar(s.hemiI)).multiplyScalar(bounceK);
    const N = LUZ[this.luzPreset]?.night;
    U.lamps.value = nightK * (this.quality === 'ultra' ? LAMPS_ULTRA : LAMPS) * (N?.lamps ? N.lamps * (this.theme?.diorama?.lamps ?? 1) : 1);
    // Noite funda: o brilho em volta das luzes sobe e o limiar desce com a noite; a curva de contraste entra junto.
    P.bloomStrength.value = BLOOM + ((N?.bloom ?? BLOOM) - BLOOM) * nightK;
    P.bloomThreshold.value = BLOOM_THRESHOLD - (N?.bloom ? 0.3 : 0) * nightK;
    P.nightCurve.value = (N?.curve ?? 0) * nightK;
    U.lampGlint.value = (N?.glint ?? 0) * nightK;
    // Ovo 'ceu' com `aurora`: a cortina aparece pálida mesmo de dia (solstício do Inverno Nórdico).
    U.aurora.value = Math.max(this.theme?.skyFx === 'aurora' ? nightK : 0, this.eggSky.k * this.eggSky.aurora);
    U.halo.value = nightK * (this.quality === 'ultra' ? HALO_ULTRA : N?.halo ?? 0);
    U.moonRim.value = nightK * (N?.moonRim ?? 0);
    if (this.theme) U.glow.value.set(this.theme.window).multiplyScalar(1 + ((N?.glow ?? 1) - 1) * nightK);
    if (this.quality === 'ultra') U.bounce.value.add(tmpColor.copy(WARM_ULTRA).multiplyScalar(nightK));
    // Nuvens: o topo ao sol um pouco mais claro que o fundo do tema, a base na cor do chão.
    CL.sun.value.copy(s.sun).multiplyScalar(s.sunI * 0.42);
    CL.sky.value.copy(s.hemiSky).multiplyScalar(s.hemiI * 0.35);
    CL.ground.value.copy(s.hemiGround).multiplyScalar(s.hemiI * 0.18);
    this.voidU.bg.value.copy(s.bg);
    this.voidU.sky.value.copy(s.hemiSky).multiplyScalar(Math.min(1, s.hemiI * 0.75));
    this.voidU.fill.value.copy(s.fill);
    // Entorno ao luar: o mar mais fundo, e a areia, a chapada e o pergaminho mais escuros que o chão do tabuleiro e frios, para o
    // entorno não ser a maior mancha clara da noite.
    this.voidU.seaDim.value = 1 + ((N?.sea ?? 1) - 1) * nightK;
    const land = N?.land ?? 1;
    this.voidU.landDim.value.setRGB(1 + (land * LAND_MOON[0] - 1) * nightK, 1 + (land * LAND_MOON[1] - 1) * nightK, 1 + (land * LAND_MOON[2] - 1) * nightK);
    // Com a chave compilada roda sempre: desligar tudo ao vivo (`__arte('')`) zera a tabela e a sombra fria.
    if (arteBuild.compiled) this.applyArtSky(s, nightK);
    this.voidU.line.value.copy(s.line);
    // À noite a laje clareia para um tom de luar e perde menos opacidade: escura sobre o mar escuro ela sumia. Sobre a areia o luar é
    // mais fraco (D51): a laje azulada contra a duna morna desenhava uma grade forte no Egito.
    const sand = this.voidU.sand.value > 0;
    // De dia, sobre fundo CLARO (areia, chapada, papel) a laje clara sumia (D57): ela vira o próprio chão do entorno escurecido e esquentado
    // (`fill` × SLOT_DAY), a grade de casas vazias aparece como sombra no papel. Sobre o mar o fundo é escuro e a `line` clara de sempre lê bem.
    const sea = this.voidU.sea.value > 0;
    if (sea) this.slotMat.color.copy(s.line);
    else this.slotMat.color.copy(s.fill).multiply(sand ? SLOT_DAY_SAND : SLOT_DAY);
    // Sobre as dunas menos saturadas, a cor antiga da mira se confundia com a areia.
    if (boardClarity && sand && !this.voidU.cap.value) this.slotMat.color.multiplyScalar(0.63 + 0.37 * s.night);
    // O anel de foco branco pesava sobre fundo claro (D57): mais leve onde o entorno é claro (mede o `fill` da hora, então à noite volta ao normal).
    this.hoverLight = sea ? 0 : THREE.MathUtils.smoothstep(0.2126 * s.fill.r + 0.7152 * s.fill.g + 0.0722 * s.fill.b, 0.45, 0.75);
    this.slotMat.color.lerp(SLOT_MOON, s.night * (sand ? 0.3 : sea ? 0.5 : 0.55));
    // Com o entorno seco escuro da noite funda, a laje clara de antes vira a coisa mais clara em volta: desce junto, sem sumir.
    if (!sea && N?.land) this.slotMat.color.multiplyScalar(1 - (1 - SLOT_DEEP) * nightK);
    // Nanquim dos carimbos: a tinta do tema diluída no papel.
    if (this.theme) this.stampMat.color.set(this.theme.ui.ink).lerp(s.fill, 0.5);
    // Sobre o mar e a areia as casas livres são só uma sombra leve: o fundo já é cenário, não papel. À noite o mar sobe a 0,7 (escuro,
    // a laje sumia) e a areia desce a 0,35 (D51: a grade marcava demais no Egito; abaixo de ~0,25 a casa vazia some de novo). De dia a laje sobre areia ganhou corpo (D57).
    const over = this.voidU.sea.value ? 0.4 : 1;
    this.slotMat.opacity = (0.55 - s.night * 0.2) * (over + ((sand ? 0.35 : Math.max(over, 0.7)) - over) * s.night);
    // `?arte=entorno`: o contorno claro das casas vazias sobre o mar escuro marcava demais; de dia, um quarto mais leve.
    if (sea && ARTE_ON.has('entorno')) this.slotMat.opacity *= 1 - 0.25 * (1 - nightK);
    // Em mancha (Terra contínua) o centro do disco ficava quase opaco (0,55 × 1,8) e lia como algodão: agora mais fraco e tingido pelo entorno.
    // No hexágono `slotAlpha` é a própria opacidade do material (`slotHex` desenha o contorno e o preenchimento a partir dela).
    slotAlpha.value = this.slotMat.opacity * (this.fluid ? 1.15 : 1);
    this.inflMat.color.set('#e0981c');
    this.sun.color.copy(s.sun);
    this.sun.intensity = s.sunI * (s.key ?? 1);
    U.sun.value.copy(s.sun);
    U.fillSky.value.copy(s.hemiSky);
    U.sunDir.value.copy(s.sunDir).normalize();
    this.envColors.zenith.copy(s.hemiSky).multiply(ZENITH_TINT);
    this.envColors.horizon.copy(s.hemiSky).lerp(s.bg, 0.45);
    this.envColors.ground.copy(s.hemiGround);
    this.envColors.sun.copy(s.sun).multiplyScalar(s.sunI * 0.12);
    this.envColors.sunDir.copy(s.sunDir);
    this.envColors.intensity = s.hemiI;
    this.env.update(this.envColors);
    U.night.value = s.night;
    this.rangeFoot();
  }

  private envColors = { zenith: new THREE.Color(), horizon: new THREE.Color(), ground: new THREE.Color(), sun: new THREE.Color(), sunDir: new THREE.Vector3(), intensity: 1 };

  /** Céu no começo da troca de hora em fusão (`fade`) e quanto dela já passou (s reais; `HOUR_FADE` ou mais = parada). */
  private skyFrom: Sky | null = null;
  private skyAge = HOUR_FADE;

  /** Começa a troca de hora em fusão a partir do céu de agora (no meio de outra troca, parte de onde ela estava). */
  private startSkyFade() {
    if (!this.fade || !this.sky) return;
    const a = this.sky, f = (this.skyFrom ??= { ...a, bg: a.bg.clone(), fill: a.fill.clone(), line: a.line.clone(), sun: a.sun.clone(), sunDir: a.sunDir.clone(), hemiSky: a.hemiSky.clone(), hemiGround: a.hemiGround.clone() });
    for (const c of ['bg', 'fill', 'line', 'sun', 'hemiSky', 'hemiGround'] as const) f[c].copy(a[c]);
    f.sunDir.copy(a.sunDir);
    f.sunI = a.sunI;
    f.key = a.key ?? 1;
    f.hemiI = a.hemiI;
    f.night = a.night;
    f.haze = a.haze;
    f.mist = a.mist;
    this.skyAge = 0;
  }

  /** Gancho `__horaMeio`: fração da troca de hora em que o céu fica parado (capturas); null solta. */
  private skyHold: number | null = null;

  /** Depuração: começa a troca para `tod` em fusão e a congela na fração `k` (de 0 a 1); `tod` nulo solta. */
  holdSky(tod: TimeOfDay | null, k: number) {
    if (tod === null) {
      this.skyHold = null;
      return;
    }
    if (!TIMES_OF_DAY.includes(tod)) return;
    const was = this.fade;
    this.fade = true;
    this.setTimeOfDay(tod);
    this.fade = was;
    this.skyHold = THREE.MathUtils.clamp(Number(k) || 0, 0, 1);
    this.stepSky(0);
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

  private stepSky(dt: number) {
    const a = this.sky, b = this.skyTarget;
    if (!a || !b) return;
    if (this.skyFrom && (this.skyHold !== null || (this.fade && this.skyAge < HOUR_FADE))) {
      // Hora em fusão: do céu de partida ao novo numa curva que entra e sai devagar; no fim, exatamente o novo.
      if (this.skyHold === null) this.skyAge += dt;
      const e = fadeEase(this.skyHold ?? this.skyAge / HOUR_FADE), f = this.skyFrom;
      for (const c of ['bg', 'fill', 'line', 'sun', 'hemiSky', 'hemiGround'] as const) a[c].lerpColors(f[c], b[c], e);
      a.sunDir.lerpVectors(f.sunDir, b.sunDir, e);
      a.sunI = lerpN(f.sunI, b.sunI, e);
      a.key = lerpN(f.key ?? 1, b.key ?? 1, e);
      a.hemiI = lerpN(f.hemiI, b.hemiI, e);
      a.night = lerpN(f.night, b.night, e);
      a.haze = lerpN(f.haze, b.haze, e);
      a.mist = lerpN(f.mist, b.mist, e);
      this.applySky();
      return;
    }
    const k = 1 - Math.exp(-dt * 1.6);
    a.bg.lerp(b.bg, k);
    a.fill.lerp(b.fill, k);
    a.line.lerp(b.line, k);
    a.sun.lerp(b.sun, k);
    a.hemiSky.lerp(b.hemiSky, k);
    a.hemiGround.lerp(b.hemiGround, k);
    a.sunDir.lerp(b.sunDir, k);
    a.sunI += (b.sunI - a.sunI) * k;
    a.key = (a.key ?? 1) + ((b.key ?? 1) - (a.key ?? 1)) * k;
    a.hemiI += (b.hemiI - a.hemiI) * k;
    a.night += (b.night - a.night) * k;
    a.haze += (b.haze - a.haze) * k;
    a.mist += (b.mist - a.mist) * k;
    this.applySky();
  }

  setQuality(q: Quality) {
    const detailChanged = DETAIL[q] !== DETAIL[this.quality];
    const postChanged = q !== this.quality || !this.post;
    this.quality = q;
    // O reforço da luz rebatida do Ultra vale já; no construtor o céu ainda não existe.
    if (this.sky) this.applySky();
    // A cordilheira troca o molde cheio pelo leve na Baixa e na Média.
    if (this.theme) this.setRange();
    const shadows = q !== 'low' && !MAGRA.noShadow;
    if (this.renderer.shadowMap.enabled !== shadows) {
      this.renderer.shadowMap.enabled = shadows;
      // Materiais precisam recompilar quando sombras ligam/desligam.
      this.recompile();
    }
    this.sun.castShadow = shadows;
    const map = SHADOW_MAP[q];
    if (this.sun.shadow.mapSize.x !== map) {
      this.sun.shadow.mapSize.set(map, map);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.setCascades(CASCADES[q]);
    this.weather.setDetail(WEATHER[q]);
    this.precip.setDetail(q === 'low' ? 0.8 : WEATHER[q]);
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
    if (this.csm) {
      (this.sun.shadow as THREE.LightShadow & { shadowNode?: unknown }).shadowNode = undefined;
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
    this.recompile();
  }

  private setRayLight(on: boolean) {
    if (on === !!this.rayLight.parent) return;
    this.rayLight.castShadow = on;
    if (on) this.scene.add(this.rayLight, this.rayLight.target);
    else this.scene.remove(this.rayLight, this.rayLight.target);
    this.recompile();
  }

  private recompile() {
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) m.needsUpdate = true;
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
    this.resize();
  }

  /**
   * Desenha num tamanho fixo, sem olhar a janela (foto e vídeo): `w`×`h` lógicos com `ratio`
   * pixels por unidade, que é a supersamplagem. `null` volta ao tamanho da tela.
   */
  setFixedSize(size: { w: number; h: number; ratio: number } | null) {
    this.fixed = size;
    this.resize();
  }

  /** Fração do lado em que a cena é desenhada sob a ampliação nítida (1 = sem ampliar). */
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
      dpr = Math.min((window.devicePixelRatio || 1) * SUPERSAMPLE[q], native ? NATIVE_DPR : this.resBase && q === 'high' ? DPR_BASE_HIGH : DPR_MAX[q], Math.sqrt((native ? NATIVE_PIXELS : PIXELS[q]) / (w * h)), MAX_SIDE / Math.max(w, h)) * this.resScale;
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
  private levelCache = new Map<number, number>();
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
    this.seams.clear();
    this.reliefMax = this.levelsEnabled ? (on ? 2 : this.theme?.relief?.levels ?? 0) : 0;
    this.levelCache.clear();
  }

  /** Topo da peça assentada em (q, r): o maior nível entre os setores e o pico (para o clique). */
  private topOf(q: number, r: number): number {
    const p = this.board?.get(q, r);
    return p?.heights ? Math.max(p.hill ?? 0, ...p.heights) : 0;
  }

  /** Nível (0 a 2) da casa (q, r): função pura da semente, vale para casas ainda vazias. */
  levelOf(q: number, r: number, board: Board | null = this.board): number {
    if (!this.reliefMax) return 0;
    if (this.pieceRelief) {
      const h = board?.get(q, r)?.heights;
      return h ? Math.min(...h) : 0;
    }
    const k = hkey(q, r);
    let l = this.levelCache.get(k);
    if (l === undefined) this.levelCache.set(k, (l = levelAt(this.reliefSeed, q, r, this.reliefMax)));
    return l;
  }

  /**
   * Encostas (`core/hills.ts`): o relevo de toda peça, em todos os modos. Ligado por padrão; `?encostas=0` volta ao desenho de antes
   * (platôs da semente e, no Relevo, o campo de altura por peça), para comparar capturas.
   */
  hillsOn = true;
  shoreBanks = true;
  /**
   * No Relevo e na Terra com as Encostas, a altura por peça (`tileProfile`) continua sendo REGRA (encaixe, degraus, águas que descem:
   * `levelOf` segue lógico), mas o chão é desenhado no nível 0 com as Encostas por cima: sem platô por peça, sem saia, sem cachoeira
   * desenhada (a queda pontuada vira só correnteza). A altura lógica entra no relevo como um fio a mais de ombro (`LOGIC_RISE`).
   */
  private get flatDraw() {
    return this.pieceRelief && this.hillsOn;
  }

  /**
   * Relevo suave (D59, `softHill`): o chão é um campo só por cima do tabuleiro, com planícies e transições pela média das vizinhas.
   * Ligado por padrão; `?relevo=base` volta às Encostas de antes (almofada por peça e platôs com paredão), para comparar capturas.
   */
  reliefSoft = true;

  /**
   * Ondulado do relevo suave (D60, `Theme.relief.swell`): nos temas sem platô o campo era só planície e o morro da mata (a Holanda
   * ficava chata). Função só da semente e da casa, como o nível; desligado com `?levels=0`.
   */
  private get swellOf(): ((q: number, r: number) => number) | undefined {
    const rel = this.theme?.relief;
    const amp = rel?.swell ?? (rel?.levels ? 0 : SWELL_DEFAULT);
    if (!amp || !this.levelsEnabled) return undefined;
    const seed = this.reliefSeed;
    return (q, r) => amp * swellAt(seed, q, r);
  }

  /** Altura do chão da casa (q, r) no mundo. */
  heightOf(q: number, r: number): number {
    return this.reliefMax && !this.flatDraw ? this.levelOf(q, r) * LEVEL_STEP : 0;
  }

  /** Altura do chão sob o ponto (x, z) do mundo (a da casa que o cobre). */
  heightAt(x: number, z: number): number {
    if (!this.reliefMax) return 0;
    const [q, r] = worldToHex(x, z);
    return this.heightOf(q, r);
  }

  /** Perfil de emenda já resolvido de cada peça assentada (relevo contínuo): zera junto com o mapa. */
  private seams = new Map<number, { he: number[]; co: number[] }>();

  /**
   * Perfil da emenda de uma peça em orientação de mundo: altura do meio de cada borda (`he`) e de cada canto (`co`, o canto
   * `k` abre a borda `k`). Sem vizinha antes dela é a altura-alvo da própria peça (cantos: a média das duas bordas); com
   * vizinha de terra já assentada, a borda e os dois cantos dela são os da vizinha, então a emenda casa ponto a ponto e a
   * peça nova faz o talude por dentro. Água e trilho não copiam: a diferença vira cachoeira, não talude.
   */
  private seamOf(q: number, r: number, hw: readonly number[], ew: readonly T[], idx: number) {
    const he = hw.slice(), co = hw.map((v, k) => (hw[(k + 5) % 6] + v) / 2);
    for (let w = 0; w < 6; w++) {
      if (isStrict(ew[w])) continue;
      const n = this.board?.get(q + DIRS[w][0], r + DIRS[w][1]);
      if (!n?.heights || n.index >= idx) continue;
      const rn = this.seamOfPlaced(n), o = opposite(w);
      he[w] = rn.he[o];
      co[w] = rn.co[(o + 1) % 6];
      co[(w + 1) % 6] = rn.co[o];
    }
    return { he, co };
  }

  private seamOfPlaced(p: Placed) {
    let sm = this.seams.get(p.key);
    if (!sm) this.seams.set(p.key, (sm = this.seamOf(p.q, p.r, p.heights!, p.edges, p.index)));
    return sm;
  }

  /**
   * Níveis da casa e das 6 vizinhas, na orientação de origem da peça (`BuildOpts.levels`); sem relevo, indefinido.
   * No modo Relevo a peça traz as alturas: os setores sobem acima do menor deles, e só as vizinhas colocadas ANTES contam
   * para a queda e a rampa (assim a peça sai igual no jogo e na reconstrução, em qualquer ordem).
   */
  private levelsFor(q: number, r: number, rot: number, def?: TileDef): BuildOpts['levels'] {
    if (!this.reliefMax || this.flatDraw) return undefined;
    if (this.pieceRelief) {
      const here = this.board?.get(q, r);
      let hw: number[], c: number, idx = Infinity, ew: readonly T[];
      if (here?.heights) (hw = here.heights), (c = here.hill ?? Math.max(...hw)), (idx = here.index), (ew = here.edges);
      else if (def) {
        const prof = tileProfile(def.edges, def.seed);
        (hw = worldHeights(prof, rot)), (c = prof.c), (ew = rotateEdges(def.edges, rot));
      } else return undefined;
      const own = Math.min(...hw);
      // Alvo do meio: o pico do morro, ou a média dos setores (o meio de uma encosta não é o topo dela).
      let ct = c > Math.max(...hw) ? c + MAGRA.morro : hw.reduce((p, v) => p + v, 0) / 6;
      const sm = this.seamOf(q, r, hw, ew, idx);
      // O relevo é do mundo: o alvo de cada setor (e do meio) já puxa para a borda da vizinha assentada, que é de terra (a água não copia).
      const tg = hw.map((v, w) => {
        const n = this.board?.get(q + DIRS[w][0], r + DIRS[w][1]);
        return n?.heights && n.index < idx && !isStrict(ew[w]) ? v + (sm.he[w] - v) * WORLD_PULL : v;
      });
      ct += tg.reduce((p, v) => p + v, 0) / 6 - hw.reduce((p, v) => p + v, 0) / 6;
      const nb: number[] = [], placed: boolean[] = [], sec: number[] = [];
      const loc = (a: readonly number[]) => [0, 1, 2, 3, 4, 5].map((s) => a[(s + rot) % 6] - own);
      for (let s = 0; s < 6; s++) {
        const w = (s + rot) % 6;
        sec.push(hw[w] - own);
        const n = this.board?.get(q + DIRS[w][0], r + DIRS[w][1]);
        const known = !!n && n.index < idx && !!n.heights;
        nb.push(known ? n!.heights![opposite(w)] : hw[w]);
        placed.push(known);
      }
      const { x: wx, z: wz } = hexToWorld(q, r);
      return { own, nb, sec, placed, terrain: { h: loc(tg), c: ct - own, he: loc(sm.he), co: loc(sm.co), world: { x: wx, z: wz, rot, seed: this.reliefSeed } } };
    }
    const own = this.levelOf(q, r);
    return { own, nb: [0, 1, 2, 3, 4, 5].map((s) => {
      const [dq, dr] = DIRS[(s + rot) % 6];
      return this.levelOf(q + dq, r + dr);
    }) };
  }

  /**
   * Encostas da peça `def`: com `at`, o perfil dela naquela casa e giro (com as vizinhas assentadas); sem `at` (a pilha), o perfil
   * "na mão". `hand` fixa onde as casas assentam. Sem `hillsOn`, nada (o chão de antes).
   */
  /** Distância até a água de cada peça (`waterReach`), pela semente e pelas larguras: a conta do campo é cara para refazer a cada peça. */
  private reachCache = new Map<string, ((x: number, z: number) => number) | null>();

  /**
   * Relevo suave: a água das vizinhas assentadas de (q, r) para a margem valer dos dois lados da emenda (`BuildOpts.nbWater`).
   * A conta de cada lado lê as mesmas peças (as duas da emenda e as dos cantos), então a borda sai igual nas duas.
   */
  /**
   * As larguras do rio de uma peça assentada (no mundo), como `settleWidths` as deixou. Na reconstrução integral as peças são montadas
   * na ordem das jogadas e a vizinha colocada depois ainda não tem as dela: refaz a mesma conta (sem a Paisagem viva, a peça adota a
   * largura da vizinha colocada antes; com ela, `widthsAt` não depende da ordem), para a margem da vizinha sair igual à da cena jogada.
   */
  private placedWidths(p: Placed, board: Board, memo: Map<number, number[]>): number[] {
    const known = this.widths.get(p.key) ?? memo.get(p.key);
    if (known) return known;
    let out: number[];
    if (this.vivaOn) out = this.widthsAt(p.q, p.r, p.def, p.rot, board);
    else {
      const own = waterShape(p.def.edges, p.def.seed).widths;
      out = [0, 0, 0, 0, 0, 0];
      for (let i = 0; i < 6; i++) {
        const s = (i + p.rot) % 6;
        out[s] = own[i];
        if (!own[i]) continue;
        const o = board.get(p.q + DIRS[s][0], p.r + DIRS[s][1]);
        if (!o || o.index > p.index) continue;
        const ow = this.placedWidths(o, board, memo)[opposite(s)];
        if (ow) out[s] = ow;
      }
    }
    memo.set(p.key, out);
    return out;
  }

  private nbWaterFor(at: { q: number; r: number; rot: number }, board: Board): { list: NbWater[]; sig: string } {
    const list: NbWater[] = [];
    let sig = '';
    const { x: cx, z: cz } = hexToWorld(at.q, at.r);
    const memo = new Map<number, number[]>();
    for (let w = 0; w < 6; w++) {
      const nb = board.get(at.q + DIRS[w][0], at.r + DIRS[w][1]);
      if (!nb || !nb.def.edges.includes(T.Water)) continue;
      const widths = flowBase(this.placedWidths(nb, board, memo), nb.rot);
      const key = `${nb.def.seed}|${nb.def.edges.join('')}|${widths?.join(',') ?? ''}|${nb.def.special ?? ''}`;
      let reach = this.reachCache.get(key);
      if (reach === undefined) {
        reach = waterReach(nb.def.edges, nb.def.seed, widths, nb.def.special);
        this.reachCache.set(key, reach);
      }
      if (!reach) continue;
      // Ponto local desta peça -> mundo (giro de `at.rot` sextos) -> local da vizinha (giro de -nb.rot, menos o centro dela).
      const { x: nx, z: nz } = hexToWorld(nb.q, nb.r);
      const b = -(nb.rot * Math.PI) / 3, dx = nx - cx, dz = nz - cz;
      // Platôs da semente: a água da vizinha fica na altura dela (o Relevo e a Terra desenham tudo no nível 0), também a da vizinha
      // do outro lado de uma cachoeira, senão a emenda seca ao lado da queda, entre esta peça e uma terceira, abria um degrau.
      const rise = this.flatDraw ? 0 : (this.levelOf(nb.q, nb.r, board) - this.levelOf(at.q, at.r, board)) * LEVEL_STEP;
      list.push({ reach, edge: (w - at.rot + 6) % 6, turn: at.rot - nb.rot, ox: dx * Math.cos(b) - dz * Math.sin(b), oz: dx * Math.sin(b) + dz * Math.cos(b), rise });
      sig += `${w}:${key}:${rise};`;
    }
    return { list, sig };
  }

  private hillFor(def: TileDef, at?: { q: number; r: number; rot: number }, board: Board | null = this.board): Pick<BuildOpts, 'hill' | 'hand' | 'skirt' | 'bay' | 'rapids' | 'lone' | 'sluice' | 'ascent' | 'nbWater'> & { nbSig?: string } {
    if (!this.hillsOn || !board) return {};
    const seedLevel = this.reliefMax && !this.pieceRelief ? (q: number, r: number) => this.levelOf(q, r, board) : undefined;
    const hand = this.reliefSoft ? softHill(board, def) : handHill(def, logicLevels(board, def));
    const hill = !at ? hand : this.reliefSoft ? softHill(board, def, at, seedLevel, LEVEL_STEP, this.swellOf) : boardHill(board, at.q, at.r, def, at.rot, seedLevel);
    const ascent = at ? this.ascentFor(def, at, board) : undefined;
    const nbw = at && this.reliefSoft ? this.nbWaterFor(at, board) : undefined;
    const nbWater = nbw?.list.length ? nbw.list : undefined, nbSig = nbw?.sig;
    // Clássico: só a borda sem vizinha assentada (a queda para a casa vazia não desce a lâmina até o mar, ver `BuildOpts.lone`).
    if (!this.flatDraw) {
      if (!at) return { hill, hand };
      const sluice = this.sluiceFor(def, at, board);
      const lone = [false, false, false, false, false, false];
      for (let i = 0; i < 6; i++) {
        const w = (i + at.rot) % 6;
        // O talude de terra também sai ao ocupar a casa. A assinatura da borda retira a faixa no mesmo refazer da emenda.
        lone[i] = (def.edges[i] === T.Water || (this.shoreBanks && !!hill.corners)) && !board.get(at.q + DIRS[w][0], at.r + DIRS[w][1]);
      }
      return { hill, hand, lone, sluice, ascent, nbWater, nbSig };
    }
    // Relevo e Terra: costa da base nas bordas abertas (a vizinha ainda não veio) e corredeira onde a água pontuada desce de nível
    // para a vizinha. A corredeira é desenhada pela peça ALTA da borda (soleira, espuma e a névoa da queda), seja ela a mais nova ou a
    // mais velha: só os dois níveis decidem, nunca a ordem das jogadas (a peça baixa não desenha nada ali, e a mais velha é refeita
    // quando a vizinha chega, porque `rapids` está na assinatura dela). Uma corredeira completa por borda.
    const skirt = [true, true, true, true, true, true];
    const bay = new Array<number | undefined>(6);
    const rapids = [0, 0, 0, 0, 0, 0];
    if (at) {
      const here = board.get(at.q, at.r);
      const mine = here?.heights ?? board.heightsOf(def, at.rot);
      const own = mine ? Math.min(...mine) : 0;
      for (let i = 0; i < 6; i++) {
        const w = (i + at.rot) % 6;
        const q = at.q + DIRS[w][0], r = at.r + DIRS[w][1];
        const nb = board.get(q, r);
        skirt[i] = !nb;
        const mouth = this.bays.get(hkey(q, r));
        if (!nb && mouth !== undefined) bay[i] = mouth < 0 ? -1 : (mouth + 6 - at.rot) % 6;
        if (nb && def.edges[i] === T.Water && nb.edges[opposite(w)] === T.Water) rapids[i] = Math.max(0, own - this.levelOf(nb.q, nb.r, board));
      }
    }
    return { hill, hand, skirt, bay, rapids, ascent, nbWater, nbSig };
  }

  /**
   * Comporta entre arrozais (`Theme.sluice`): por borda (origem) de plantação encaixada noutra de plantação já assentada, a diferença de
   * nível desenhada entre as duas casas (> 0: esta é a de cima). Só os dois níveis decidem, nunca a ordem: a peça mais velha é refeita
   * quando a vizinha chega, porque o valor está na assinatura (`hillSig`). Sem platô desenhado (Relevo e Terra), nada.
   */
  private sluiceFor(def: TileDef, at: { q: number; r: number; rot: number }, board: Board): number[] | undefined {
    if (!this.theme?.sluice || !this.reliefMax || this.flatDraw || !this.levelsEnabled) return undefined;
    let out: number[] | undefined;
    const own = this.levelOf(at.q, at.r, board);
    for (let i = 0; i < 6; i++) {
      if (def.edges[i] !== T.Field) continue;
      const w = (i + at.rot) % 6;
      const nb = board.get(at.q + DIRS[w][0], at.r + DIRS[w][1]);
      if (!nb || nb.edges[opposite(w)] !== T.Field) continue;
      const d = own - this.levelOf(nb.q, nb.r, board);
      if (d) (out ??= [0, 0, 0, 0, 0, 0])[i] = d;
    }
    return out;
  }

  /**
   * Cordada (`Theme.ascent`): bordas (origem) de prado, mata ou vila desta peça que encostam numa borda de vila assentada. O conjunto das
   * duas bordas decide, nunca a ordem: a peça da serra é refeita quando a vila chega (o valor está na `hillSig`). A peça já assentada
   * sem serra não guarda nada, para a vila ao lado não a refazer à toa (a serra só se sabe depois da montagem: `rec.keys`).
   */
  private ascentFor(def: TileDef, at: { q: number; r: number; rot: number }, board: Board): boolean[] | undefined {
    if (!this.theme?.ascent || this.theme.relief?.style !== 'serra') return undefined;
    const here = board.get(at.q, at.r);
    const rec = here && here.def === def ? this.baked.get(here.key) : undefined;
    if (rec && !rec.keys.includes('peak')) return undefined;
    let out: boolean[] | undefined;
    for (let i = 0; i < 6; i++) {
      if (!ASCENT_FOOT.has(def.edges[i])) continue;
      const w = (i + at.rot) % 6;
      if (board.get(at.q + DIRS[w][0], at.r + DIRS[w][1])?.edges[opposite(w)] === T.Village) (out ??= [false, false, false, false, false, false])[i] = true;
    }
    return out;
  }

  /** Trilhas das cordadas de cada peça assentada (no mundo), pela borda (no mundo) de onde partem. */
  private ascentPaths = new Map<number, { edge: number; pts: Float32Array }[]>();
  /** Encontros de vila e serra da última jogada, esperando a peça da serra ser refeita com a trilha (segundos de folga). */
  private ascentWait: { key: number; edge: number; t: number }[] = [];
  private setAscents(p: Placed, b: TileBuild, m: THREE.Matrix4) {
    if (!b.ascents?.length) {
      this.ascentPaths.delete(p.key);
      return;
    }
    const e = m.elements;
    this.ascentPaths.set(p.key, b.ascents.map((a) => {
      const pts = new Float32Array((a.path.length / 4) * 3);
      // No fluido o trecho sobre a rocha anda com o centro da serra (como o marco); o do chão, com o próprio ponto.
      const rock = this.warp ? this.warp.at(e[0] * a.anchor[0] + e[8] * a.anchor[1] + e[12], e[2] * a.anchor[0] + e[10] * a.anchor[1] + e[14]) : null;
      for (let k = 0, j = 0; k < a.path.length; k += 4, j += 3) {
        const x = a.path[k], y = a.path[k + 1], z = a.path[k + 2];
        let wx = e[0] * x + e[4] * y + e[8] * z + e[12], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
        if (this.warp) {
          const [dx, dz] = a.path[k + 3] ? rock! : this.warp.at(wx, wz);
          wx += dx;
          wz += dz;
        }
        pts[j] = wx;
        pts[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        pts[j + 2] = wz;
      }
      return { edge: (a.edge + p.rot) % 6, pts };
    }));
  }

  /** A peça pousou: cada borda de vila encostada numa de prado, mata ou vila (desta peça ou da vizinha) pode soltar uma cordada. */
  private noteAscents(p: Placed) {
    if (!this.theme.ascent || !this.board || this.reducedMotion) return;
    for (let w = 0; w < 6; w++) {
      const n = this.board.get(p.q + DIRS[w][0], p.r + DIRS[w][1]);
      if (!n) continue;
      const mine = p.edges[w], theirs = n.edges[opposite(w)];
      // Vila com vila vale para os dois lados: qualquer uma das duas peças pode ter a serra.
      if (mine === T.Village && ASCENT_FOOT.has(theirs)) this.ascentWait.push({ key: n.key, edge: opposite(w), t: 4 });
      if (theirs === T.Village && ASCENT_FOOT.has(mine)) this.ascentWait.push({ key: p.key, edge: w, t: 4 });
    }
  }

  private tickAscents(dt: number) {
    for (let k = this.ascentWait.length - 1; k >= 0; k--) {
      const a = this.ascentWait[k];
      const path = this.ascentPaths.get(a.key)?.find((x) => x.edge === a.edge);
      const rec = this.baked.get(a.key);
      if (path) this.playAscent(a.key, path);
      else if (!(rec && !rec.keys.includes('peak')) && (a.t -= dt) > 0) continue;
      this.ascentWait.splice(k, 1);
    }
  }

  /** Cordadas já soltas nesta partida (o aviso do segredo sai só na primeira). */
  private ascentsPlayed = 0;

  /**
   * Solta a cordada da trilha `a` da peça `key`: os dois saem da casa da vila vizinha mais perto da borda, andam pela rua até a borda e
   * seguem a trilha até o marco. `age` = segundos já andados (capturas).
   */
  private playAscent(key: number, a: { edge: number; pts: Float32Array }, age = 0) {
    const asc = this.theme.ascent;
    if (!asc || !this.board) return;
    const [q, r] = unkey(key);
    const v = this.board.get(q + DIRS[a.edge][0], r + DIRS[a.edge][1]);
    const sx = a.pts[0], sz = a.pts[2];
    // Plantas das casas da vila vizinha, lidas da matriz de cada instância (giro, era e Paisagem viva inclusos) com a folga de um
    // montanhista: a saída é a casa mais perto da borda cujo caminho até a trilha não atravessa outra casa.
    const homes: { x: number; z: number; ux: number; uz: number; vx: number; vz: number; hw: number; hd: number; d: number }[] = [];
    const rv = v && this.baked.get(v.key);
    rv?.decos.forEach((slot, k) => {
      const kind = this.theme.houses[Number(rv.keys[k].slice(5))];
      if (!slot || !rv.keys[k].startsWith('wall:') || !kind) return;
      const el = slot.pool.mesh.instanceMatrix.array as Float32Array, o = slot.i * 16, body = BODY[kind.body];
      const lu = Math.hypot(el[o], el[o + 2]) || 1, lv = Math.hypot(el[o + 8], el[o + 10]) || 1, x = el[o + 12], z = el[o + 14];
      homes.push({ x, z, ux: el[o] / lu, uz: el[o + 2] / lu, vx: el[o + 8] / lv, vz: el[o + 10] / lv, hw: body.w * lu * FOOT_HALF + 0.025, hd: body.d * lv * FOOT_HALF + 0.025, d: Math.hypot(x - sx, z - sz) });
    });
    const inside = (h: (typeof homes)[number], x: number, z: number) => Math.abs((x - h.x) * h.ux + (z - h.z) * h.uz) <= h.hw && Math.abs((x - h.x) * h.vx + (z - h.z) * h.vz) <= h.hd;
    let pts = a.pts;
    if (v) {
      const base = this.heightOf(v.q, v.r);
      for (const h of homes.filter((h) => h.d < 0.8).sort((p, q) => p.d - q.d)) {
        // Da porta (o primeiro passo fora da própria casa, para o lado da borda) até o começo da trilha, pelo chão da vila.
        const n = Math.max(1, Math.ceil(h.d / 0.015)), lead: number[] = [];
        let ok = true;
        for (let j = 0; j < n && ok; j++) {
          const t = j / n, x = h.x + (sx - h.x) * t, z = h.z + (sz - h.z) * t;
          if (inside(h, x, z)) continue;
          if (homes.some((o) => o !== h && inside(o, x, z))) ok = false;
          else lead.push(x, base + this.riseAt(x, z), z);
        }
        if (!ok) continue;
        pts = new Float32Array(lead.length + a.pts.length);
        pts.set(lead);
        pts.set(a.pts, lead.length);
        break;
      }
    }
    this.life.roped(pts, [tc(asc.colors[0]), tc(asc.colors[1])], tc(asc.colors[2]), age);
    const egg = this.theme.eggs?.find((e) => e.when.some((w) => w.kind === 'cena' && w.scene === 'cordada'));
    if (egg) this.playEgg(egg, sx, sz, this.ascentsPlayed === 0);
    this.ascentsPlayed++;
  }

  /** Conferência: trilhas de cordada assentadas e subidas soltas ao vivo nesta partida. */
  ascentStats() {
    let paths = 0;
    for (const l of this.ascentPaths.values()) paths += l.length;
    return { paths, played: this.ascentsPlayed };
  }

  /** Capturas: centraliza na i-ésima trilha de cordada assentada e solta a subida com `age` segundos já andados. */
  ascentAt(i = 0, age = 0): { q: number; r: number; edge: number; x: number; y: number; z: number } | null {
    const all = [...this.ascentPaths.entries()].flatMap(([key, list]) => list.map((a) => ({ key, a })));
    const h = all[i];
    if (!h) return null;
    this.playAscent(h.key, h.a, age);
    // A câmera vai ao guia da cordada recém-solta (ou ao meio da trilha, se ela não saiu).
    const lead = this.life.ropePose()?.lead;
    const n = h.a.pts.length / 3, m = Math.floor(n * 0.6) * 3;
    const [q, r] = unkey(h.key);
    return { q, r, edge: h.a.edge, x: lead?.[0] ?? h.a.pts[m], y: lead?.[1] ?? h.a.pts[m + 1], z: lead?.[2] ?? h.a.pts[m + 2] };
  }

  /** Contorno das casas cercadas ou com uma única boca. Só o desenho consulta estas chaves. */
  private readonly bays = new Map<number, number>();

  private updateBays(cells: Iterable<number>, occupied: (q: number, r: number) => boolean, rebake?: Set<Placed>) {
    if (!this.flatDraw || !this.unwarp || !this.board) return;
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
  private stageCache: { board: Board; n: number; map: StageMap } | null = null;
  /** Estágios de todas as peças assentadas, refeitos só quando o tabuleiro cresceu (o mapa é função do tabuleiro final: sem ordem). */
  private stageMap(): StageMap {
    const b = this.board!;
    if (!this.stageCache || this.stageCache.board !== b || this.stageCache.n !== b.list.length) this.stageCache = { board: b, n: b.list.length, map: livingStages(b) };
    return this.stageCache.map;
  }
  /** Estágios assentados ou previstos para a peça; enquanto o fantasma se move, só os encaixes. */
  private stagesAt(def: TileDef, at?: { q: number; r: number; rot: number }): Stages {
    if (!this.vivaOn || !this.board || !at) return NO_STAGES;
    const here = this.board.get(at.q, at.r);
    if (here && here.def === def) return this.stageMap().get(here.key) ?? NO_STAGES;
    if (here) return NO_STAGES;
    const w = this.nbWant;
    if (w?.stages && w.board === this.board && w.n === this.board.list.length && w.def === def && w.q === at.q && w.r === at.r && w.rot === at.rot) return w.stages;
    return matchingStages(this.board, at.q, at.r, rotateEdges(def.edges, at.rot));
  }
  /** Quantas peças têm cada estágio máximo (0 a 3), para depuração e testes. */
  livingHistogram(): number[] {
    const h = [0, 0, 0, 0];
    if (this.board) for (const st of this.stageMap().values()) h[Math.max(...st)]++;
    return h;
  }
  /** Liga ou desliga a paisagem viva; com a partida aberta, refaz o mapa no estado novo. */
  setViva(on: boolean, board?: Board) {
    if (on === this.vivaOn) return;
    this.vivaOn = on;
    this.stageCache = this.coreCache = null;
    if (board ?? this.board) this.rebuild((board ?? this.board)!);
  }
  /**
   * Assinatura do que muda só a decoração da peça: o estágio da Paisagem viva (vazio com ela desligada) e a camada dos detalhes
   * vivos (`tierOf`). Quando muda, a peça é refeita sem mexer no chão (`rebakeHill`).
   */
  private vsigOf(stages: Stages | null, core: number, tier: number) {
    return `${stages ? stageSig(stages) : ''}|${core}|${tier}`;
  }
  private vivaSig(def: TileDef, at?: CoreAt) {
    return this.vsigOf(this.vivaOn ? this.stagesAt(def, at) : null, this.coreAt(def, at), at ? this.tierOf(at.q, at.r) : 0);
  }
  /**
   * Vila com centro (A6): peça de cada vila grande que leva o marco do miolo → tamanho da vila (`core/villageCore.ts`). Função do tabuleiro
   * final, refeita quando ele muda; zerada junto do `stageCache` (desfazer e pôr outra peça deixa a lista do mesmo tamanho).
   */
  private coreCache: { board: Board; n: number; map: Map<number, number> } | null = null;
  private coreMap(): Map<number, number> {
    const b = this.board!;
    if (!this.coreCache || this.coreCache.board !== b || this.coreCache.n !== b.list.length) this.coreCache = { board: b, n: b.list.length, map: villageCores<CoreHost>(b.list, canHostCore) };
    return this.coreCache.map;
  }
  /** O tamanho da vila se a peça leva o marco do miolo nesta casa (assentada, ou a prévia do fantasma), ou 0. */
  private coreAt(def: TileDef, at?: CoreAt): number {
    if (coreBase || !this.board || !at || !this.lib.coreMark || !def.edges.includes(T.Village)) return 0;
    const here = this.board.get(at.q, at.r);
    if (here && here.def === def) return this.coreMap().get(here.key) ?? 0;
    if (here) return 0;
    return previewVillageCore<CoreHost>(this.board.list, { q: at.q, r: at.r, edges: rotateEdges(def.edges, at.rot), def, eraMark: at.eraMark, site: at.site, wonder: at.wonder }, canHostCore);
  }
  /** As peças com marco do miolo agora, [q, r, tamanho da vila], para os ganchos (`__miolo`). */
  coreCells(): [number, number, number][] {
    if (!this.board || coreBase || !this.lib.coreMark) return [];
    return [...this.coreMap()].map(([k, n]) => [...unkey(k), n] as [number, number, number]);
  }
  /**
   * Detalhes vivos (`Theme.details`): a camada da casa, de 0 (fronteira) a 3 (miolo), por quantas das casas a até 2 passos estão ocupadas
   * (`core/settled.ts`). É função do conjunto de peças assentadas, e a própria casa não conta: fantasma, queda e peça assentada leem
   * o mesmo valor. A Baixa para na camada 1 e a Média na 2 (`TIER_CAP`).
   */
  private tierOf(q: number, r: number, board: Board | null = this.board): number {
    if (!this.theme.details || !board) return 0;
    if (this.tierForce !== null) return this.tierForce;
    return Math.min(TIER_CAP[this.quality], settledTier((a, b) => board.tiles.has(hkey(a, b)), q, r));
  }
  /** `?camadas=N`: todas as peças na camada N (capturas da mesma ilha em cada camada). Posto antes da partida. */
  tierForce: number | null = null;
  /** Quantas peças assentadas há em cada camada (0 a 3), para depuração e testes (`window.__tiers`). */
  tierHistogram(): number[] {
    const h = [0, 0, 0, 0];
    if (this.board) for (const p of this.board.list) h[this.tierOf(p.q, p.r)]++;
    return h;
  }

  /** Assinatura de tudo o que, na vizinhança, muda o chão da peça: o perfil, as bordas abertas e as corredeiras. */
  private hillSig(def: TileDef, at: { q: number; r: number; rot: number }, board: Board | null = this.board) {
    const o = this.hillFor(def, at, board);
    // `v:` é o viaduto de paisagem que passa pela casa (lido sempre do tabuleiro de agora: a prévia num tabuleiro hipotético não o muda).
    const margins = bandMargins(this.theme, def, at, board);
    return `${hillSignature(o.hill)}|${o.skirt?.map(Number).join('') ?? ''}|${o.bay?.join(',') ?? ''}|${o.rapids?.join(',') ?? ''}|${o.lone?.map(Number).join('') ?? ''}|${o.sluice?.join(',') ?? ''}|a:${o.ascent?.map(Number).join('') ?? ''}|n:${o.nbSig ?? ''}|v:${this.spanSig(at)}${margins ? '|f:' + margins : ''}`;
  }

  private build(def: TileDef, synergies: { sector: number; kind: SynKind }[], flow?: number[], extra?: { center?: boolean; eraMark?: number; site?: SiteKind; wonder?: boolean; widths?: number[]; spring?: boolean; eggs?: BuildOpts['eggs']; levels?: BuildOpts['levels']; fieldPose?: BuildOpts['fieldPose']; at?: { q: number; r: number; rot: number } }) {
    const { at, fieldPose: previewPose, ...rest } = extra ?? {};
    const stages = this.vivaOn ? this.stagesAt(def, at) : undefined;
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
    const villageCore = this.coreAt(def, at && { ...at, eraMark: rest.eraMark, site: rest.site, wonder: rest.wonder });
    const margins = at ? bandMargins(this.theme, def, at, this.board) : 0;
    const tb = buildTile(def.edges, def.seed, this.theme, { detail: DETAIL[this.quality], tier: at ? this.tierOf(at.q, at.r) : 0, synergies, houses: this.lib.houseMeta, villageCore, coreMark: this.lib.coreMark, flow, special: def.special, continuous: !!this.warp, fieldPose, bandMargins: margins, ...this.hillFor(def, at), ...rest });
    if (stages) developBuild(tb, def.edges, stages);
    if (at && this.theme.wonder?.span) this.clearSpan(tb, at);
    return tb;
  }

  /** Superfície (Encostas) de cada peça assentada: a `Life` lê daqui a altura do chão sob o que se move. */
  private surfaces = new Map<number, HillSurface | undefined>();
  private harbors: HarborLayer | null = null;

  private syncHarbors(board: Board) {
    if (!board.ports.length) return;
    this.harbors ??= new HarborLayer(this.staticRoot);
    this.harbors.sync(board, (q, r) => this.baked.has(hkey(q, r)), (q, r) => this.flq(q, r), (x, z) => this.heightAt(x, z) + this.riseAt(x, z), this.voidMesh.position.y);
  }

  /** Quanto o chão sobe nesse ponto do mundo (já deslocado pelo fluido): a soma da encosta da peça que o cobre. */
  riseAt(x: number, z: number): number {
    if (!this.hillsOn || !this.board || !this.surfaces.size) return 0;
    const [ux, uz] = this.unwarp ? this.unwarp(x, z) : [x, z];
    const [q, r] = worldToHex(ux, uz);
    const p = this.board.get(q, r);
    const hill = p && this.surfaces.get(p.key);
    if (!p || !hill) return 0;
    const o = hexToWorld(q, r), a = (p.rot * Math.PI) / 3;
    const dx = ux - o.x, dz = uz - o.z;
    return hill.at(dx * Math.cos(a) + dz * Math.sin(a), -dx * Math.sin(a) + dz * Math.cos(a));
  }

  /** Peça do mapa já colocada: a inicial reserva o Centro, e a do marco o ergue. */
  private buildPlaced(p: Placed, flow = this.settleFlow(p), widths = this.settleWidths(p)) {
    return this.build(p.def, synBase(p.synergies, p.rot), flow, { center: p.index === 0, eraMark: p.eraMark, site: p.site, wonder: p.wonder, widths, eggs: this.eggKits.get(p.key), spring: p.spring, levels: this.levelsFor(p.q, p.r, p.rot, p.def), at: p });
  }

  /**
   * Sentido da correnteza (por borda, no mundo) de uma peça em (q, r): herda das vizinhas
   * já colocadas, para o rio descer na mesma direção de peça em peça. Peças assentadas
   * nunca mudam; se duas correntezas opostas se encontram, a peça nova vira remanso.
   */
  private flows = new Map<number, number[]>();
  private flowAt(q: number, r: number, edges: readonly T[], ownLevel?: number, idx = Infinity, spring = false) {
    const known = [0, 0, 0, 0, 0, 0];
    const own = ownLevel ?? this.levelOf(q, r);
    // Águas que descem: a correnteza vem do núcleo (nascentes e curso que só desce); água fora do curso fica parada, sem correnteza.
    if (this.pieceRelief && this.board?.rules.springs) {
      if (!edges.includes(T.Water)) return known;
      const st = idx === Infinity && !this.board.get(q, r) ? this.board.waterNow({ q, r, edges, level: own, spring }) : this.waterOf();
      return st.flow.get(hkey(q, r))?.slice() ?? known;
    }
    for (let i = 0; i < 6; i++) {
      if (edges[i] !== T.Water) continue;
      // Relevo (R2): a água só desce. Onde a vizinha é mais baixa ela sai, onde é mais alta ela entra, sem olhar a ordem
      // (a vizinha chega à mesma conclusão pelo nível, então as duas concordam).
      const nb = this.pieceRelief ? this.board?.get(q + DIRS[i][0], r + DIRS[i][1]) : undefined;
      const nl = this.pieceRelief ? (nb && nb.index < idx ? this.levelOf(nb.q, nb.r) : own) : this.levelOf(q + DIRS[i][0], r + DIRS[i][1]);
      if (nl !== own) {
        known[i] = own > nl ? 1 : -1;
        continue;
      }
      const nf = this.flows.get(hkey(q + DIRS[i][0], r + DIRS[i][1]));
      if (nf && nf[opposite(i)]) known[i] = -nf[opposite(i)];
    }
    return resolveFlow(edges, known);
  }

  /** Estado da água do tabuleiro (núcleo), guardado até a próxima peça. */
  private waterMemo: { board: Board; n: number; st: WaterState } | null = null;
  private waterOf(): WaterState {
    const b = this.board!;
    if (!this.waterMemo || this.waterMemo.board !== b || this.waterMemo.n !== b.list.length) this.waterMemo = { board: b, n: b.list.length, st: b.waterNow() };
    return this.waterMemo.st;
  }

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
    const st = this.waterOf();
    for (const p of b.list) {
      if (!p.edges.includes(T.Water)) continue;
      const slot = this.waterSlots.get(p.key);
      const old = this.flows.get(p.key);
      const now = st.flow.get(p.key) ?? [0, 0, 0, 0, 0, 0];
      if (!slot || !old || old.every((v, i) => v === now[i])) continue;
      // A fila escreve a lâmina e a correnteza em uma só operação quando a largura muda.
      if (this.vivaOn && this.channelChanged(p, this.widthsAt(p.q, p.r, p.def, p.rot))) continue;
      const m = tileMatrix(p.q, p.r, p.rot, this.heightOf(p.q, p.r));
      const widths = flowBase(this.widths.get(p.key) ?? [0, 0, 0, 0, 0, 0], p.rot);
      const b0 = this.build(p.def, synBase(p.synergies, p.rot), flowBase(now, p.rot), { center: p.index === 0, widths, levels: this.levelsFor(p.q, p.r, p.rot, p.def), at: p });
      if (slot.chunk.setFlow(slot, b0, m)) this.flows.set(p.key, now.slice());
    }
  }

  /** Registra a correnteza de uma peça colocada e devolve a versão na orientação de origem. */
  private settleFlow(p: Placed) {
    const wf = this.flowAt(p.q, p.r, p.edges, undefined, p.index, !!p.spring);
    this.flows.set(p.key, wf);
    return flowBase(wf, p.rot);
  }

  /**
   * Meia-largura da água por borda (mundo) de uma peça em (q, r): a da vizinha já colocada
   * onde ela existe, senão a da própria peça. Assim o rio muda de largura de peça em peça
   * sem degrau, e a boca larga de um lago emenda com o lago ao lado.
   */
  private widths = new Map<number, number[]>();
  private widthsAt(q: number, r: number, def: TileDef, rot: number, board = this.board, viva = this.vivaOn) {
    const own = waterShape(def.edges, def.seed).widths;
    const out = [0, 0, 0, 0, 0, 0];
    if (!own.some(Boolean)) return out;
    const candidate = { q, r, def, rot, edges: rotateEdges(def.edges, rot) };
    const at = (aq: number, ar: number) => aq === q && ar === r ? candidate : board?.get(aq, ar);
    const stage = (p: typeof candidate) => DIRS.reduce((n, [dq, dr], side) =>
      n + Number(p.edges[side] === T.Water && at(p.q + dq, p.r + dr)?.edges[opposite(side)] === T.Water), 0);
    const ownStage = viva ? stage(candidate) : 0;
    for (let i = 0; i < 6; i++) {
      const s = (i + rot) % 6;
      out[s] = own[i];
      if (!own[i]) continue;
      const nq = q + DIRS[s][0], nr = r + DIRS[s][1], other = opposite(s);
      if (viva) {
        const nb = at(nq, nr);
        if (!nb || nb.edges[other] !== T.Water) continue;
        const base = waterShape(nb.def.edges, nb.def.seed).widths[(other - nb.rot + 6) % 6];
        const gain = 0.04 + 0.025 * (Math.min(3, Math.max(ownStage, stage(nb))) - 1);
        // A boca comum cresce com o estágio maior, deixando terra antes dos cantos.
        out[s] = Math.min(0.43, Math.max(own[i], base) + gain);
      } else {
        const nw = this.widths.get(hkey(nq, nr));
        if (nw?.[other]) out[s] = nw[other];
      }
    }
    return out;
  }

  /** Uma emenda nova também pode alargar as outras bocas da vizinha. */
  private channelNeighbors(p: Placed, board: Board) {
    const out = new Set<Placed>();
    if (!this.vivaOn || !p.edges.includes(T.Water)) return out;
    const collect = (from: Placed) => {
      for (const [side, [dq, dr]] of DIRS.entries()) {
        if (from.edges[side] !== T.Water) continue;
        const nb = board.get(from.q + dq, from.r + dr);
        if (nb?.edges[opposite(side)] === T.Water) out.add(nb);
      }
    };
    collect(p);
    for (const nb of [...out]) collect(nb);
    out.delete(p);
    return out;
  }

  private channelChanged(p: Placed, next: readonly number[]) {
    const old = this.widths.get(p.key);
    return !!old && next.some((w, i) => w !== old[i]);
  }

  /** Registra a largura da água de uma peça colocada e devolve a versão na orientação de origem. */
  private settleWidths(p: Placed) {
    const w = this.widthsAt(p.q, p.r, p.def, p.rot);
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
    this.finishGrow();
    this.eggClear();
    this.clearGhost();
    this.growFxUntil = -1;
    U.eraWave.value.w = U.ripple.value.w = 0;
    for (const h of this.halos) h.mesh.visible = false;
    for (const s of this.seamGlows) s.mesh.visible = false;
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
    this.ascentWait = [];
    this.hillQueue = [];
    this.livingQueue = [];
    this.stageCache = this.coreCache = this.waterMemo = null;
    for (const d of this.drops) d.live.dispose();
    this.drops = [];
    this.paintSig = '';
    this.removeBaked(removed);
    this.eggReset();
    this.feedEggs(board.list);

    // As larguras e o sentido da água são herdados na ordem das jogadas, como na montagem integral.
    const oldFlows = this.flows, oldWidths = this.widths;
    this.flows = new Map();
    this.widths = new Map();
    for (const p of board.list) {
      this.settleFlow(p);
      this.settleWidths(p);
    }
    this.setHouseEra(board.era, false);
    for (const p of board.list) {
      const rec = this.baked.get(p.key);
      const flow = this.flows.get(p.key)!, widths = this.widths.get(p.key)!;
      if (!rec) {
        this.bake(p, this.buildPlaced(p, flowBase(flow, p.rot), flowBase(widths, p.rot)), false);
        continue;
      }
      const sig = this.hillSig(p.def, p), vsig = this.vivaSig(p.def, p);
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
    this.applySeason(true);
    this.syncedEra = board.era;
    // Antes da troca de era a matriz já pode estar encolhida, mesmo na cota original.
    const interrupted = this.centerAnim >= 0;
    this.centerAnim = -1;
    if (interrupted || this.centerEra !== board.era || !this.center) this.setCenter(board.era);
    else this.syncCenterLift();
    this.syncHarbors(board);
    this.updateFrontier(board, true);
    this.life.phase = phaseOfTod(this.timeOfDay);
    this.life.sync(board);
    this.fireflies.sync(board);
    this.syncWonder(board, false);
    this.flushPools();
    this.flushClose();
    this.shadowClock = 0.25;
    this.incrementalUndos++;
    for (const res of pending) this.contact(res, -1);
  }

  private removeBaked(p: Placed) {
    const rec = this.baked.get(p.key);
    if (!rec) return;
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
    this.chimDirty = this.chimMap.delete(p.key) || this.chimDirty;
    const beam = this.beams.get(p.key);
    if (beam) {
      this.cloudScene.remove(beam);
      beam.dispose();
      this.beams.delete(p.key);
    }
    this.ascentPaths.delete(p.key);
  }

  rebuild(board: Board) {
    const pending = this.takePending(board);
    this.board = board;
    this.nbWant = null;
    this.hideNeighbors();
    this.harbors?.reset();
    U.hillN.value = this.hillsOn && !this.warp ? 1 : 0;
    this.applySeason(true);
    for (const c of this.chunks.values()) c.dispose(this.staticRoot);
    this.chunks.clear();
    this.baked.clear();
    this.ascentPaths.clear();
    this.ascentWait = [];
    this.livingQueue = [];
    this.hillQueue = [];
    // Carregar, recomeçar e trocar de tema não animam: os lotes são refeitos já na forma final.
    this.grows = [];
    this.growAt.clear();
    this.wave = null;
    this.stageCache = this.coreCache = null;
    this.surfaces.clear();
    this.falls.clear();
    for (const p of this.pools.values()) p.dispose();
    this.pools.clear();
    this.warmFine.clear();
    this.zoomQueue = null;
    this.zoomShadows.length = 0;
    for (const p of this.closePools.values()) p.dispose();
    for (const p of this.midPools.values()) p.dispose();
    this.closePools.clear();
    this.midPools.clear();
    this.miniPools.clear();
    this.lent.clear();
    this.closeTouched.clear();
    this.lentCount = [0, 0];
    this.closeOn = this.midOn = this.ringOn = false;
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
    this.life.reset(this.theme);
    this.life.phase = phaseOfTod(this.timeOfDay);
    this.flows.clear();
    this.waterSlots.clear();
    this.waterMemo = null;
    this.widths.clear();
    groundMap.clear();
    seaMap.clear();
    this.bays.clear();
    this.updateBays(board.frontier, (q, r) => board.tiles.has(hkey(q, r)));
    riverMap.clear();
    this.paintSig = null;
    this.lib.setEra(board.era);
    this.syncedEra = board.era;
    // Easter eggs de peça: reavaliados na ordem das peças (em silêncio), então o replay mostra os mesmos kits.
    this.eggReset();
    this.feedEggs(board.list);
    for (const p of board.list) this.bake(p, this.buildPlaced(p), false);
    this.syncHarbors(board);
    this.flushPools();
    this.updateFrontier(board, true);
    this.life.sync(board);
    this.fireflies.sync(board);
    this.centerAnim = -1;
    this.setCenter(board.era);
    this.placeMonuments();
    this.disposeWonder();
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
  /** Tempo desde o avanço de era (-1 = parado) e a era que o Centro vai mostrar. */
  private centerAnim = -1;
  private centerNext = 0;
  /** A era do tabuleiro que o mundo já mostra (rebuild, eraUp e lote instantâneo); os ganchos de depuração não mexem nela. */
  private syncedEra = 0;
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
    this.centerEra = era;
    const geo = this.lib.geo(`center:${era}`);
    if (!geo) return;
    const m = new THREE.InstancedMesh(instGeometry(geo, 1), this.lib.material('center'), 1);
    const k = this.theme.centerScale ?? 1;
    this.centerLift = this.riseAt(0, 0);
    m.setMatrixAt(0, tmpM.makeTranslation(0, this.centerLift, 0).multiply(tmpM2.makeScale(k, k, k)));
    setInstColor(m, 0, tmpColor.set(this.theme.ui.accent));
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

  private placeMonuments() {
    for (const m of this.monumentMeshes) {
      this.staticRoot.remove(m);
      m.geometry.dispose();
      m.dispose();
    }
    this.monumentMeshes = [];
    // Entre as cabanas da primeira era (elas ficam a 90°, 210° e 330°).
    const spots: Record<string, number> = { log: Math.PI / 6, statue: (5 * Math.PI) / 6, reliquary: (3 * Math.PI) / 2 };
    for (const k of this.monumentKinds) {
      const geo = this.lib.geo(`monument:${k}`);
      const ang = spots[k];
      if (!geo || ang === undefined) continue;
      // A praça cresce com o Centro (`Theme.centerScale`): os monumentos acompanham o anel das cabanas.
      const ring = 0.23 * (this.theme.centerScale ?? 1);
      const x = Math.cos(ang) * ring, z = Math.sin(ang) * ring;
      const mesh = new THREE.InstancedMesh(instGeometry(geo, 1), this.lib.material(`monument:${k}`), 1);
      mesh.setMatrixAt(0, tmpM.makeTranslation(x, this.riseAt(x, z), z).multiply(tmpM2.makeRotationY(Math.atan2(x, z))));
      setInstColor(mesh, 0, tmpColor.set('#ffffff'));
      mesh.castShadow = this.quality !== 'low';
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.staticRoot.add(mesh);
      this.monumentMeshes.push(mesh);
    }
  }

  /**
   * Avanço de era: o Centro afunda, volta na forma nova (com poeira), e uma onda dourada
   * corre pelo mapa a partir dele.
   */
  eraUp(era: number) {
    this.syncedEra = era;
    if (this.reducedMotion) {
      this.centerAnim = -1;
      this.setCenter(era);
      this.setHouseEra(era, false);
      U.eraWave.value.w = 0;
      return;
    }
    this.centerNext = era;
    this.centerAnim = 0;
    U.eraWave.value.set(0, 0, this.time, 1);
  }

  /** Depuração: o Centro numa era, parado, e a onda dourada já com `waveAge` segundos (negativo = sem onda). */
  showEra(era: number, waveAge = -1) {
    this.centerAnim = -1;
    this.setCenter(era);
    this.setHouseEra(era, false);
    if (waveAge >= 0) U.eraWave.value.set(0, 0, this.time - waveAge, 1);
  }

  /**
   * Arquitetura da era (src/themes/progress.ts): as casas do mapa inteiro trocam de forma de uma
   * vez, junto com o Centro, sem reconstruir nada. Com `dust`, levanta poeira nas casas à vista.
   */
  private setHouseEra(era: number, dust: boolean) {
    for (const k of this.lib.setEra(era)) {
      // A casa leve de longe (A8) troca de era junto: o lote segue na forma que a distância pede.
      const geo = this.lib.lodGeo(k, this.farTrees ? 2 : 1);
      if (!geo) continue;
      const tx = this.rig.target.x, tz = this.rig.target.z, view = this.rig.dist * 0.8;
      let dustLeft = 8;
      for (const [id, pool] of this.pools) {
        if (poolKey(id) !== k) continue;
        pool.retarget(geo);
        if (!dust || !k.startsWith('wall:') || dustLeft <= 0) continue;
        const a = pool.mesh.instanceMatrix.array;
        for (let i = 0; i < pool.count && dustLeft > 0; i++) {
          const x = a[i * 16 + 12], z = a[i * 16 + 14];
          if (Math.abs(x - tx) > view || Math.abs(z - tz) > view) continue;
          this.burst(x, z, 'dust', 5);
          dustLeft--;
        }
      }
    }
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
      if (this.centerEra !== this.centerNext) {
        this.setCenter(this.centerNext);
        this.burst(0, 0, 'dust', 34, 0, this.centerLift);
        this.setHouseEra(this.centerNext, true);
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

  /** Pódio, corpo, remate e andaime da maravilha: objetos avulsos, como o Centro. */
  private wonder: { key: number; x: number; y: number; z: number; base: THREE.InstancedMesh; body: THREE.InstancedMesh; crown: THREE.InstancedMesh; scaffold: THREE.InstancedMesh | null; span?: WonderSpanDraw; wall?: WallDraw } | null = null;
  /** Etapa mostrada (anda devagar até a etapa da regra) e a etapa alvo. */
  private wonderShown = 0;
  private wonderTarget = 0;

  private disposeWonder() {
    if (!this.wonder) return;
    const wl = this.wonder.wall;
    for (const m of [this.wonder.base, this.wonder.body, this.wonder.crown, this.wonder.scaffold, this.wonder.span?.loco, this.wonder.span?.car, wl?.base, wl?.body, wl?.crown, wl?.scaffold, wl?.guard]) {
      if (!m) continue;
      this.staticRoot.remove(m);
      m.geometry.dispose();
      m.dispose();
    }
    this.wonder = null;
  }

  /**
   * Maravilha de paisagem (`Theme.wonder.span`): o vão escolhido no tabuleiro de agora (`core/wonderSpan.ts`), a planta do viaduto e as
   * casas por onde ele passa. Função das peças mais velhas que o canteiro, então é a mesma na jogada, no replay e na reconstrução; a
   * altura do tabuleiro (`deck`) é lida do chão quando a obra é montada pela primeira vez e fica.
   */
  private spanState: { board: Board; key: number; span: WonderSpan; plan: ViaductPlan; keys: Set<number>; sig: string; deck?: ViaductDeck } | null = null;
  private spanOf(): typeof this.spanState {
    const board = this.board, w = board?.wonder;
    if (!board || !w || this.theme.wonder?.span !== 'viaduto') return null;
    const st = this.spanState;
    if (st && st.board === board && st.key === w.tile.key) return st;
    // A peça com o kit de um segredo não recebe a montanha de além da ponta (o ovo é decidido quando a peça pousa).
    const span = viaductSpan(board, (q, r) => this.levelOf(q, r, board), (p) => this.eggKits.has(p.key));
    if (!span) return (this.spanState = null);
    // A semente e o tema entram na assinatura: outra partida com o canteiro na mesma casa lê a altura do próprio chão.
    const sig = `${this.theme.id}.${this.reliefSeed}.${w.tile.key}.${span.dir}.${span.bend}.${span.cells.length}.${span.mount.map((c) => c.key).join('.')}`;
    // A mesma obra num tabuleiro refeito na mesma sessão (desfazer) guarda a altura já lida: a ponte não pula.
    const deck = st && st.sig === sig ? st.deck : undefined;
    return (this.spanState = { board, key: w.tile.key, span, plan: viaductPlan(span, deck?.portal), keys: new Set([...span.cells, ...span.mount].map((c) => c.key)), sig, deck });
  }
  /**
   * A muralha de paisagem (`span: 'muralha'`): a origem e os braços escolhidos no tabuleiro de agora (`wallSpan`), refeitos quando chega
   * peça nova (a muralha cresce sobre as peças que chegam encostadas nas pontas). Função das peças e dos índices, então é a mesma na
   * jogada, no replay e na reconstrução.
   */
  private wallState: { board: Board; key: number; n: number; eggs: number; span: WallSpan; plan: WallPlan; keys: Set<number>; sig: string } | null = null;
  private wallOf(): typeof this.wallState {
    const board = this.board, w = board?.wonder;
    if (!board || !w || this.theme.wonder?.span !== 'muralha') return null;
    const st = this.wallState, eggs = this.eggKits.size;
    if (st && st.board === board && st.key === w.tile.key && st.n === board.list.length && st.eggs === eggs) return st;
    // A peça com o kit de um segredo fica fora (o ovo é decidido quando a peça pousa, antes desta conta).
    const span = wallSpan(board, (q, r) => this.levelOf(q, r, board), (p) => this.eggKits.has(p.key));
    if (!span) return (this.wallState = null);
    const sig = `${this.theme.id}.${this.reliefSeed}.m${span.cells.map((c) => c.key).join('.')}`;
    return (this.wallState = { board, key: w.tile.key, n: board.list.length, eggs, span, plan: wallPlan(span), keys: new Set(span.cells.map((c) => c.key)), sig });
  }
  /** A parte da assinatura da peça que muda quando a obra de paisagem passa por ela (a decoração debaixo da obra sai). */
  private spanSig(at: { q: number; r: number }): string {
    const k = hkey(at.q, at.r), st = this.spanOf(), wl = this.wallOf();
    return (st?.keys.has(k) ? st.sig : '') + (wl?.keys.has(k) ? wl.sig : '');
  }
  /** Tira da peça o que ficaria dentro da obra: árvores, casas e enfeites ao pé dos pilares, debaixo do tabuleiro e na rocha do túnel, e junto da muralha. */
  private clearSpan(tb: TileBuild, at: { q: number; r: number; rot: number }) {
    const k = hkey(at.q, at.r), st = this.spanOf(), wl = this.wallOf();
    const circles = [...(st?.keys.has(k) ? keepIn(st.plan, at.q, at.r) : []), ...(wl?.keys.has(k) ? keepIn(wl.plan, at.q, at.r) : [])];
    if (!circles.length) return;
    const o = hexToWorld(at.q, at.r), a = (at.rot * Math.PI) / 3, c = Math.cos(a), sn = Math.sin(a);
    const keep = circles.map(([x, z, rad]) => {
      const dx = x - o.x, dz = z - o.z;
      return [dx * c + dz * sn, -dx * sn + dz * c, rad * rad] as const;
    });
    if (!keep.length) return;
    const out = (x: number, z: number) => keep.some(([kx, kz, r2]) => (x - kx) ** 2 + (z - kz) ** 2 < r2);
    tb.decos = tb.decos.filter((d) => !out(d.x, d.z));
    const ch: number[] = [];
    for (let i = 0; i < tb.chimneys.length; i += 4) if (!out(tb.chimneys[i], tb.chimneys[i + 2])) ch.push(tb.chimneys[i], tb.chimneys[i + 1], tb.chimneys[i + 2], tb.chimneys[i + 3]);
    tb.chimneys = ch;
  }

  /** Cria a maravilha quando o canteiro assenta e acompanha a etapa; com `animate`, a obra sobe aos poucos e a conclusão é festejada. */
  syncWonder(board: Board, animate: boolean) {
    const w = board.wonder;
    if (!w) {
      this.disposeWonder();
      return;
    }
    if (!this.wonder || this.wonder.key !== w.tile.key) {
      // Só depois que a peça do canteiro pousou (ela ainda pode estar caindo).
      if (this.drops.some((d) => d.placed === w.tile)) return;
      this.disposeWonder();
      const mk = (key: string, shadow = true, geo = this.lib.geo(key), n = key === 'scaffold' ? WONDER_SCAFFOLDS : 1) => this.wonderMesh(key, geo, n, shadow);
      const { x, z } = hexToWorld(w.tile.q, w.tile.r);
      const scaffold = this.lib.geo('scaffold') ? mk('scaffold') : null;
      const st = this.spanOf();
      const geo = st && this.viaductGeo(st);
      if (st && geo) {
        // O viaduto é desenhado no mundo, com a origem no meio do canteiro; o trem só anda na obra pronta.
        const loco = mk('wonder:loco', true, this.lib.geo('wonder:loco'), 1), car = mk('wonder:car', true, this.lib.geo('wonder:car'), 2);
        loco.count = car.count = 0;
        this.wonder = { key: w.tile.key, x, y: 0, z, base: mk('wonder:base', true, geo.base), body: mk('wonder:body', true, geo.body), crown: mk('wonder:crown', true, geo.crown), scaffold, span: { geo, loco, car, dirty: false, clock: 0, puff: 0 } };
        // As peças do vão e da montanha perdem o que ficaria dentro da obra: entram na fila das Encostas (`clearSpan` na montagem).
        for (const c of [...st.span.cells, ...st.span.mount]) if (this.baked.has(c.key) && !this.hillQueue.includes(c.key)) this.hillQueue.push(c.key);
      } else {
        this.wonder = { key: w.tile.key, x, y: this.heightOf(w.tile.q, w.tile.r), z, base: mk('wonder:base'), body: mk('wonder:body'), crown: mk('wonder:crown'), scaffold };
      }
      this.wonderShown = animate ? 0 : w.stage;
      if (animate) this.burst(x, z, 'dust', 30);
    }
    this.syncWall(animate);
    const before = this.wonderTarget;
    this.wonderTarget = w.stage;
    if (!animate) this.wonderShown = w.stage;
    const full = board.rules.wonderStages;
    if (animate && w.stage === full && before < full) {
      // Maravilha pronta: anel dourado, brilhos e um bando de pássaros (no meio do vão, na de paisagem).
      const [fx, fz] = this.wonderFocus() ?? [this.wonder.x, this.wonder.z];
      this.halo(fx, fz, 2);
      this.flushBirds(fx, fz);
      this.burst(fx, fz, 'sparkle', 70, 0.4);
    }
    this.stepWonder(0, full);
  }

  /** O meio da maravilha no chão (o meio do vão, na de paisagem), para a câmera e a festa; null sem maravilha. */
  wonderFocus(): [number, number] | null {
    if (!this.wonder) return null;
    const st = this.wonder.span && this.spanOf();
    return st ? st.plan.at(0.5) : [this.wonder.x, this.wonder.z];
  }

  /** Depuração (`window.__span`): o vão da maravilha de paisagem, a altura do tabuleiro, os arcos e o que está desenhado. */
  spanInfo() {
    const wl = this.wallOf(), D = this.wonder?.wall;
    if (wl) {
      const box = D ? new THREE.Box3().setFromBufferAttribute(D.geo.body.attributes.position as THREE.BufferAttribute) : null;
      return {
        kind: 'muralha', origin: [wl.span.origin.q, wl.span.origin.r, wl.span.origin.index], cells: wl.span.cells.map((c) => [c.q, c.r, c.index]), arms: wl.span.arms.map((a) => a.length), first: wl.span.first,
        len: wl.plan.len, gate: wl.plan.gate, towers: wl.plan.towers.length, side: wl.plan.side, bays: D?.geo.bays.length ?? 0, verts: D?.geo.bays[D.geo.bays.length - 1] ?? 0, drawn: D?.body.geometry.drawRange.count ?? 0,
        tris: D ? (D.geo.base.attributes.position.count + D.geo.body.attributes.position.count + D.geo.crown.attributes.position.count) / 3 : 0,
        box: box && [box.min.toArray(), box.max.toArray()], guards: D?.guard.count ?? 0, beacons: D?.geo.beacons.length ?? 0,
      };
    }
    const st = this.spanOf(), S = this.wonder?.span;
    if (!st) return null;
    const box = S ? new THREE.Box3().setFromBufferAttribute(S.geo.body.attributes.position as THREE.BufferAttribute) : null;
    return {
      cells: st.span.cells.map((c) => [c.q, c.r, c.index]), mount: st.span.mount.map((c) => [c.q, c.r, c.index]), dir: st.span.dir, bend: st.span.bend, len: st.plan.len, piers: st.plan.piers.length, deck: st.deck ?? null,
      bays: S?.geo.bays.length ?? 0, verts: S?.geo.bays[S.geo.bays.length - 1] ?? 0, drawn: this.wonder?.body.geometry.drawRange.count ?? 0,
      tris: S ? (S.geo.base.attributes.position.count + S.geo.body.attributes.position.count + S.geo.crown.attributes.position.count) / 3 : 0,
      box: box && [box.min.toArray(), box.max.toArray()], train: S ? S.loco.count + S.car.count : 0,
    };
  }

  /** Altura do chão desenhado num ponto do mundo (o platô e a encosta da peça). */
  private groundY = (x: number, z: number) => this.heightAt(x, z) + this.riseAt(x, z);

  /** Monta o viaduto do vão; a altura do tabuleiro é lida do chão só da primeira vez. */
  private viaductGeo(st: NonNullable<typeof this.spanState>): ViaductGeo | null {
    if (!st.deck) {
      // A boca do túnel pode vir para onde a via encontra o morro: a planta é refeita com ela (os círculos do que sai não mudam).
      st.deck = viaductDeck(st.plan, this.groundY);
      st.plan = viaductPlan(st.span, st.deck.portal);
    }
    const [ox, oz] = st.plan.at(0);
    return this.lib.viaduct(st.plan, st.deck, this.groundY, ox, oz, st.span.bend > 0 ? -1 : 1);
  }

  /** Um objeto da maravilha (pódio, corpo, remate, andaime, trem): instâncias na cor da casa, ou brancas no andaime e no trem. */
  private wonderMesh(key: string, geo: THREE.BufferGeometry | null, n = 1, shadow = true) {
    const color = key === 'scaffold' || key === 'wonder:loco' || key === 'wonder:car' ? '#ffffff' : this.theme.ui.accent;
    const m = new THREE.InstancedMesh(instGeometry(geo ?? new THREE.BufferGeometry(), n), this.lib.material(key), n);
    for (let i = 0; i < n; i++) setInstColor(m, i, tmpColor.set(color));
    m.castShadow = shadow && this.quality !== 'low';
    m.receiveShadow = true;
    m.frustumCulled = false;
    this.staticRoot.add(m);
    return m;
  }

  /**
   * Troca um objeto da maravilha por outro com a geometria nova (o viaduto refeito com o chão novo das peças do vão). Um objeto novo, e
   * não a geometria trocada no mesmo: no WebGL2 o objeto guardava os buffers da geometria jogada fora ("no buffer is bound").
   */
  private swapWonderMesh(m: THREE.InstancedMesh, key: string, geo: THREE.BufferGeometry) {
    this.staticRoot.remove(m);
    m.geometry.dispose();
    m.dispose();
    const n = this.wonderMesh(key, geo);
    n.visible = m.visible;
    return n;
  }

  private stepWonder(dt: number, full = this.board?.rules.wonderStages ?? 6) {
    const W = this.wonder;
    if (!W || full <= 0) return;
    this.wonderShown = Math.min(this.wonderTarget, this.wonderShown + dt * 1.2);
    const k = this.wonderShown / full;
    if (W.span) {
      this.stepSpan(W, W.span, k, k >= 1, dt);
      return;
    }
    const { h, w } = this.lib.wonderSize;
    const y0 = WONDER_PODIUM;
    // O canteiro fica na cota do miolo plano da peça (`coreH` em `buildTile`), que muda quando uma vizinha refaz a encosta.
    const Wy = W.y + this.riseAt(W.x, W.z);
    W.base.setMatrixAt(0, tmpM.makeTranslation(W.x, Wy, W.z));
    W.body.setMatrixAt(0, tmpM.makeTranslation(W.x, Wy + y0, W.z).multiply(tmpM2.makeScale(1, Math.max(0.001, k), 1)));
    W.body.visible = k > 0.001;
    const done = this.wonderShown >= full;
    W.crown.visible = done;
    W.crown.setMatrixAt(0, tmpM.makeTranslation(W.x, Wy, W.z));
    if (W.scaffold) {
      // Andaime em volta da obra: três seções por lado, viradas para fora, da altura da obra.
      W.scaffold.visible = !done;
      const half = Math.min(0.36, w / 2 + 0.03), sy = Math.max(0.1, h * k + 0.06);
      let i = 0;
      for (let side = 0; side < 4; side++) {
        const ang = (side * Math.PI) / 2;
        for (const t of [-0.62, 0, 0.62]) {
          const lx = t * half, lz = half;
          const c = Math.cos(ang), sn = Math.sin(ang);
          tmpM.makeTranslation(W.x + lx * c + lz * sn, Wy + y0, W.z - lx * sn + lz * c).multiply(tmpM2.makeRotationY(ang)).multiply(tmpQ.makeScale(1.3, sy, 0.5));
          W.scaffold.setMatrixAt(i++, tmpM);
        }
      }
      W.scaffold.count = i;
      W.scaffold.instanceMatrix.needsUpdate = true;
    }
    for (const m of [W.base, W.body, W.crown]) m.instanceMatrix.needsUpdate = true;
    if (W.wall) this.stepWall(W.wall, k, done, dt);
  }

  /**
   * O viaduto de paisagem: arco por arco do canteiro para a ponta (`bays`, pela faixa de desenho do corpo), o cimbre de madeira sob o
   * arco em obra e, pronto, o trem que sai da estação, cruza o vale e entra no túnel, espera lá dentro e volta.
   */
  private stepSpan(W: NonNullable<typeof this.wonder>, S: WonderSpanDraw, k: number, done: boolean, dt: number) {
    const st = this.spanOf();
    if (!st) return;
    if (S.dirty) {
      // Uma peça do vão foi refeita (encosta nova): os pés dos pilares e da rocha seguem o chão; o tabuleiro fica onde estava.
      S.dirty = false;
      const geo = this.viaductGeo(st);
      if (geo) {
        S.geo = geo;
        W.base = this.swapWonderMesh(W.base, 'wonder:base', geo.base);
        W.body = this.swapWonderMesh(W.body, 'wonder:body', geo.body);
        W.crown = this.swapWonderMesh(W.crown, 'wonder:crown', geo.crown);
      }
    }
    const { geo } = S, [ox, oz] = st.plan.at(0);
    tmpM.makeTranslation(ox, 0, oz);
    for (const m of [W.base, W.body, W.crown]) {
      m.setMatrixAt(0, tmpM);
      m.instanceMatrix.needsUpdate = true;
    }
    const nB = geo.bays.length, total = geo.bays[nB - 1] ?? 0;
    const f = k * nB, i = Math.floor(f);
    let n = total;
    if (i < nB) {
      const a = i > 0 ? geo.bays[i - 1] : 0;
      n = a + Math.floor(((geo.bays[i] - a) * (f - i)) / 3) * 3;
    }
    W.body.geometry.setDrawRange(0, n);
    W.body.visible = n > 0;
    W.crown.visible = done;
    if (W.scaffold) {
      // O cimbre: três seções de andaime sob o arco em obra, do chão ao fecho, ao longo da via.
      W.scaffold.visible = !done;
      const wk = geo.works[Math.min(nB - 1, i)];
      let c = 0;
      if (wk && !done) {
        const cx = Math.cos(wk.ry), sz = Math.sin(wk.ry), sy = Math.max(0.05, wk.y1 - wk.y0);
        for (const t of [-0.09, 0, 0.09]) {
          tmpM.makeTranslation(wk.x + cx * t, wk.y0, wk.z + sz * t).multiply(tmpM2.makeRotationY(-wk.ry)).multiply(tmpQ.makeScale(0.62, sy, 0.62));
          W.scaffold.setMatrixAt(c++, tmpM);
        }
      }
      W.scaffold.count = c;
      W.scaffold.instanceMatrix.needsUpdate = true;
    }
    this.stepTrain(st.plan, S, done, dt);
  }

  /** Volta do trem do viaduto, em segundos: parado na estação, a ida, dentro do túnel e a volta (empurrado, como os da Ferrovia Rética). */
  private static readonly TRAIN = { wait: 7, tunnel: 9, speed: 0.17, gap: 0.078 };
  private stepTrain(plan: ViaductPlan, S: WonderSpanDraw, done: boolean, dt: number) {
    const st = this.spanState;
    if (!done || !st?.deck) {
      S.loco.count = S.car.count = 0;
      return;
    }
    const R = World.TRAIN, L = plan.len;
    const s0 = plan.start - 0.03, s1 = plan.portal + 0.26, dist = s1 - s0, run = dist / R.speed;
    const cycle = 2 * (R.wait + run) + R.tunnel - R.wait;
    S.clock = (S.clock + dt) % cycle;
    const t = S.clock, ease = (u: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, u)))) / 2;
    let s = s0, moving = false;
    if (t < R.wait) s = s0;
    else if (t < R.wait + run) { s = s0 + dist * ease((t - R.wait) / run); moving = true; }
    else if (t < R.wait + run + R.tunnel) s = s1;
    else { s = s1 - dist * ease((t - R.wait - run - R.tunnel) / run); moving = true; }
    const hide = plan.portal + 0.03;
    const put = (m: THREE.InstancedMesh, i: number, si: number) => {
      if (si > hide) {
        m.setMatrixAt(i, tmpM.makeScale(0, 0, 0));
        return false;
      }
      const [x, z] = plan.at(si / L), h = plan.heading(si / L);
      tmpQuat.setFromAxisAngle(UP, -h);
      m.setMatrixAt(i, tmpM.compose(tmpV.set(x, deckAt(plan, st.deck!, si) + VIA.railTop, z), tmpQuat, tmpS.set(1, 1, 1)));
      return true;
    };
    const seen = put(S.loco, 0, s);
    put(S.car, 0, s - R.gap);
    put(S.car, 1, s - 2 * R.gap);
    S.loco.count = 1;
    S.car.count = 2;
    S.loco.instanceMatrix.needsUpdate = S.car.instanceMatrix.needsUpdate = true;
    // Fumaça da chaminé enquanto anda e só de perto (de longe o rolo é menor que um pixel).
    if (moving && seen && this.rig.dist < 16 && dt > 0) {
      S.puff -= dt;
      if (S.puff <= 0) {
        S.puff = 0.32;
        const [x, z] = plan.at(s / L), h = plan.heading(s / L);
        this.life.onSmoke(x + Math.cos(h) * 0.026, deckAt(plan, st.deck, s) + VIA.railTop + 0.056, z + Math.sin(h) * 0.026);
      }
    }
  }

  /** Monta a muralha da planta de agora, no chão de agora. */
  private wallGeo(st: NonNullable<typeof this.wallState>): WallGeo | null {
    const o = hexToWorld(st.span.origin.q, st.span.origin.r);
    return this.lib.wall(st.plan, this.groundY, o.x, o.z);
  }

  /**
   * Cria, refaz ou desfaz a muralha conforme o tabuleiro: ela nasce com o canteiro da maravilha e cresce quando chega peça encostada numa
   * ponta (`wallSpan`). Com `animate`, o trecho novo de uma muralha pronta aparece com poeira e andaime por uns segundos; as peças dela
   * entram na fila das Encostas, para tirar a decoração de perto do muro (`clearSpan`).
   */
  private syncWall(animate: boolean) {
    const W = this.wonder;
    if (!W) return;
    const st = this.wallOf();
    if (!st) {
      if (W.wall) {
        for (const m of [W.wall.base, W.wall.body, W.wall.crown, W.wall.scaffold, W.wall.guard]) {
          this.staticRoot.remove(m);
          m.geometry.dispose();
          m.dispose();
        }
        W.wall = undefined;
      }
      return;
    }
    if (W.wall?.sig === st.sig) return;
    const geo = this.wallGeo(st);
    if (!geo) return;
    const old = W.wall;
    const was = new Set(old ? (old.sig.split('.m')[1] ?? '').split('.').map(Number) : []);
    if (old) {
      old.base = this.swapWonderMesh(old.base, 'muralha:base', geo.base);
      old.body = this.swapWonderMesh(old.body, 'muralha:body', geo.body);
      old.crown = this.swapWonderMesh(old.crown, 'muralha:crown', geo.crown);
      old.geo = geo;
      old.sig = st.sig;
    } else {
      const mk = (key: string, g: THREE.BufferGeometry | null, n = 1) => this.wonderMesh(key, g, n);
      const guard = mk('muralha:guard', this.lib.geo('muralha:guard'), PATROL.max);
      const scaffold = mk('scaffold', this.lib.geo('scaffold'), 8);
      guard.count = scaffold.count = 0;
      W.wall = { sig: st.sig, geo, base: mk('muralha:base', geo.base), body: mk('muralha:body', geo.body), crown: mk('muralha:crown', geo.crown), scaffold, guard, dirty: false, clock: 0, puff: 0, grow: 0, heads: [] };
    }
    // As peças da muralha perdem o que ficaria junto do muro: a fila das Encostas as refaz (a assinatura delas mudou).
    for (const c of st.span.cells) if (this.baked.has(c.key) && !this.hillQueue.includes(c.key)) this.hillQueue.push(c.key);
    // A muralha pronta que cresce: poeira e andaime nas peças novas, por uns segundos.
    if (old && animate) {
      const fresh = st.span.cells.filter((c) => !was.has(c.key));
      W.wall!.heads = fresh.map((c) => {
        const o = hexToWorld(c.q, c.r);
        let best = 0, bd = Infinity;
        st.plan.pts.forEach(([x, z], i) => {
          const d = (x - o.x) ** 2 + (z - o.z) ** 2;
          if (d < bd) (bd = d), (best = i);
        });
        const [x, z] = st.plan.pts[best], g = this.groundY(x, z);
        this.burst(x, z, 'dust', 26);
        return { x, z, y0: g - 0.02, y1: geo.walk[best] + MUR.towerH * 0.6, ry: st.plan.heading(st.plan.s[best]) };
      });
      W.wall!.grow = W.wall!.heads.length ? 3.5 : 0;
    }
  }

  /** O meio da passagem da muralha, para a câmera (`window.__muralha`); null sem muralha. */
  wallFocus(): [number, number] | null {
    const st = this.wonder?.wall && this.wallOf();
    return st ? st.plan.at(st.plan.gate) : null;
  }

  /**
   * A muralha a cada quadro: a obra trecho a trecho da passagem para as pontas (`bays`), o andaime nas frentes da obra e, pronta, os
   * guardas da ronda entre as torres e os faróis que se revezam de uma ponta à outra (fumaça só de perto).
   */
  private stepWall(D: WallDraw, k: number, done: boolean, dt: number) {
    const st = this.wallOf();
    if (!st) return;
    if (D.dirty) {
      // Uma peça da muralha foi refeita (encosta nova): a muralha segue o chão.
      D.dirty = false;
      const geo = this.wallGeo(st);
      if (geo) {
        D.geo = geo;
        D.base = this.swapWonderMesh(D.base, 'muralha:base', geo.base);
        D.body = this.swapWonderMesh(D.body, 'muralha:body', geo.body);
        D.crown = this.swapWonderMesh(D.crown, 'muralha:crown', geo.crown);
      }
    }
    const { geo } = D, o = hexToWorld(st.span.origin.q, st.span.origin.r);
    tmpM.makeTranslation(o.x, 0, o.z);
    for (const m of [D.base, D.body, D.crown]) {
      m.setMatrixAt(0, tmpM);
      m.instanceMatrix.needsUpdate = true;
    }
    const nB = geo.bays.length, total = geo.bays[nB - 1] ?? 0;
    const f = k * nB, i = Math.floor(f);
    let n = total;
    if (i < nB) {
      const a = i > 0 ? geo.bays[i - 1] : 0;
      n = a + Math.floor(((geo.bays[i] - a) * (f - i)) / 3) * 3;
    }
    D.body.geometry.setDrawRange(0, n);
    D.body.visible = n > 0;
    D.crown.visible = done;
    // O andaime: nas frentes da obra em construção ou, na muralha pronta que cresceu, nas peças novas por uns segundos.
    D.grow = Math.max(0, D.grow - dt);
    const heads = !done ? geo.works[Math.min(nB - 1, i)] ?? [] : D.grow > 0 ? D.heads : [];
    let c = 0;
    for (const wk of heads) {
      const cx = Math.cos(wk.ry), sz = Math.sin(wk.ry), sy = Math.max(0.05, wk.y1 - wk.y0);
      for (const t of [-0.1, 0.1]) {
        if (c >= 8) break;
        tmpM.makeTranslation(wk.x + cx * t, wk.y0, wk.z + sz * t).multiply(tmpM2.makeRotationY(-wk.ry)).multiply(tmpQ.makeScale(0.7, sy, 0.62));
        D.scaffold.setMatrixAt(c++, tmpM);
      }
    }
    D.scaffold.count = c;
    D.scaffold.visible = c > 0;
    D.scaffold.instanceMatrix.needsUpdate = true;
    this.stepPatrol(st.plan, D, done, dt);
  }

  /** Altura do passadiço da muralha em `s`. */
  private wallWalk(plan: WallPlan, walk: number[], s: number) {
    let lo = 0, hi = plan.s.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (plan.s[m] <= s) lo = m;
      else hi = m;
    }
    const f = Math.min(1, Math.max(0, (s - plan.s[lo]) / Math.max(1e-9, plan.s[hi] - plan.s[lo])));
    return walk[lo] + (walk[hi] - walk[lo]) * f;
  }

  /** A ronda: um guarda por trecho entre a passagem e as torres, indo e vindo com uma pausa em cada ponta; e o revezamento dos faróis. */
  private stepPatrol(plan: WallPlan, D: WallDraw, done: boolean, dt: number) {
    if (!done) {
      D.guard.count = 0;
      return;
    }
    D.clock += dt;
    const stops = [...plan.towers, plan.gate].sort((a, b) => a - b);
    let g = 0;
    for (let i = 0; i + 1 < stops.length && g < PATROL.max; i++) {
      const a = stops[i] + 0.09, b = stops[i + 1] - 0.09, L = b - a;
      if (L < 0.12) continue;
      const run = L / PATROL.speed, cyc = 2 * (run + PATROL.pause);
      const t = (D.clock + i * 7.3) % cyc;
      let s = a, dir = 1;
      if (t < PATROL.pause) s = a;
      else if (t < PATROL.pause + run) s = a + L * ((t - PATROL.pause) / run);
      else if (t < 2 * PATROL.pause + run) (s = b), (dir = -1);
      else (s = b - L * ((t - 2 * PATROL.pause - run) / run)), (dir = -1);
      const [x, z] = plan.at(s), h = plan.heading(s) + (dir < 0 ? Math.PI : 0), off = -plan.side * 0.014;
      const nx = -Math.sin(plan.heading(s)), nz = Math.cos(plan.heading(s));
      tmpQuat.setFromAxisAngle(UP, -h);
      D.guard.setMatrixAt(g++, tmpM.compose(tmpV.set(x + nx * off, this.wallWalk(plan, D.geo.walk, s) + 0.002, z + nz * off), tmpQuat, tmpS.set(1, 1, 1)));
    }
    D.guard.count = g;
    D.guard.instanceMatrix.needsUpdate = true;
    // Os faróis: de tempos em tempos o sinal corre de uma ponta à outra, uma torre depois da outra (cada ciclo num sentido).
    if (this.rig.dist >= 18 || dt <= 0 || !D.geo.beacons.length) return;
    D.puff -= dt;
    if (D.puff > 0) return;
    D.puff = BEACON.puff;
    const B = [...D.geo.beacons].sort((a, b) => a[3] - b[3]);
    const lap = Math.floor(D.clock / BEACON.cycle), t = D.clock % BEACON.cycle;
    B.forEach((p, j) => {
      const at = (lap % 2 ? B.length - 1 - j : j) * BEACON.relay;
      if (t >= at && t < at + BEACON.burn) this.life.onSmoke(p[0], p[1] + 0.01, p[2]);
    });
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
    for (const pool of this.closePools.values()) pool.flush();
    for (const pool of this.midPools.values()) pool.flush();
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
      // Árvore de miniatura: o lote fica na forma de longe e quem está perto da câmera é emprestado (`syncTrees`).
      const mini = !fine && base.startsWith('tree:') && !!this.lib.closeGeo(base);
      const geo = this.lib.lodGeo(base, fine ? 1 : mini || this.farTrees ? 2 : 1)!;
      if (!geo) return null;
      p = new Pool(geo, fine ? this.lib.fineMaterial(base) : this.lib.material(base), this.staticRoot, this.lib.castsShadow(base), 128, lot !== null);
      p.tag = base;
      // A metade fina das plantas só aparece de perto: o lote novo é desenhado já nos dois primeiros quadros (afundado no chão,
      // se a câmera está longe), para o programa dele compilar agora, e não no primeiro zoom (`warmNear`).
      if (fine) this.warmFine.set(p, WARM_FRAMES);
      if (mini) {
        p.guard = this.unlend;
        p.grew = this.treesGrew;
        this.miniPools.add(p);
      }
      this.pools.set(id, p);
      if (warmZoom && this.zoomQueue?.length === 0 && !fine && (mini || this.lib.lodGeo(base, 2) !== this.lib.lodGeo(base, 1))) {
        this.zoomQueue = null;
      }
    }
    return p;
  }

  /**
   * Versão leve de longe: arbustos, pedras, serras, plantações (O6) e as árvores sem miniatura trocam de forma no lote inteiro
   * (`Lib.farGeo`, `Pool.retarget`: mesmas instâncias e cores, sem lote novo). As árvores de miniatura não: o lote delas é sempre
   * o de longe. A metade fina das plantas (`~`) fica de fora: a essa distância ela já está escondida.
   */
  private farTrees = false;
  private setFarTrees(far: boolean) {
    if (far === this.farTrees) return;
    this.farTrees = far;
    for (const [id, pool] of this.pools) {
      const k = poolKey(id);
      if (k.endsWith('~') || this.miniPools.has(pool)) continue;
      const a = this.lib.lodGeo(k, far ? 1 : 2), b = this.lib.lodGeo(k, far ? 2 : 1);
      if (a !== b && b) pool.retarget(b, warmZoom);
    }
  }

  /** A versão de perto só entra da Alta para cima: a Média e a Baixa ficam com a da vista de jogo. */
  private get closeTrees() {
    return this.quality !== 'medium' && this.quality !== 'low';
  }
  /** Lotes de árvores de miniatura (na forma de longe): só eles emprestam. */
  private miniPools = new Set<Pool>();
  /** Lotes de perto (`Lib.closeGeo`) e da vista de jogo (nível 1), um por lote de origem que já emprestou alguma árvore. */
  private closePools = new Map<Pool, Pool>();
  private midPools = new Map<Pool, Pool>();
  /** Árvores emprestadas: por lote de origem, a instância de lá, a do lote que a recebeu, a matriz guardada e o anel (0 = perto, 1 = meio). */
  private lent = new Map<Pool, Map<number, { to: Pool; ci: number; m: Float32Array; tier: 0 | 1; seen: number }>>();
  private lentCount: [number, number] = [0, 0];
  private ringOn = false;
  private closeOn = false;
  private midOn = false;
  private closeAt = new THREE.Vector2(1e9, 1e9);
  private ringEye = new THREE.Vector3(1e9, 1e9, 1e9);
  private ringAspect = 0;
  private closeClock = 0;
  private ringSync = 0;
  /** Uma peça assentou ou foi refeita: as árvores dela podem ter entrado num anel. */
  private closeDirty = false;
  private treesGrew = () => {
    this.closeDirty = true;
  };
  /** Devolve a árvore `i` do lote `p` ao lote de origem (chamado pelo próprio lote antes de mexer nela). */
  private unlend = (p: Pool, i: number) => {
    const of = this.lent.get(p), rec = of?.get(i);
    if (!rec) return;
    p.show(i, rec.m);
    rec.to.remove(rec.ci);
    this.closeTouched.add(p).add(rec.to);
    of!.delete(i);
    this.lentCount[rec.tier]--;
    this.closeDirty = true;
  };
  private detailPool(p: Pool, tier: 0 | 1) {
    const pools = tier === 0 ? this.closePools : this.midPools;
    let to = pools.get(p);
    if (!to) {
      const geo = tier === 0 ? this.lib.closeGeo(p.tag)! : this.lib.lodGeo(p.tag, 1)!;
      const initial = tier === 0 ? 32 : 128;
      const cap = warmZoom ? Math.max(initial, Math.min(p.count, tier === 0 ? CLOSE_MAX : MID_MAX)) : initial;
      to = new Pool(geo, this.lib.material(p.tag), this.staticRoot, this.lib.castsShadow(p.tag), cap);
      to.mesh.visible = false;
      to.tag = p.tag;
      pools.set(p, to);
    }
    return to;
  }
  private lend(p: Pool, i: number, tier: 0 | 1, seen: number) {
    const to = this.detailPool(p, tier);
    const m = p.matrixAt(i, new Float32Array(16));
    const ci = to.add(tmpM.fromArray(m), p.colorAt(i, tmpColor));
    p.hide(i);
    this.closeTouched.add(p).add(to);
    let of = this.lent.get(p);
    if (!of) this.lent.set(p, (of = new Map()));
    of.set(i, { to, ci, m, tier, seen });
    this.lentCount[tier]++;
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
        if (key.endsWith('~') || this.miniPools.has(p)) continue;
        const geo = this.lib.lodGeo(key, this.farTrees ? 1 : 2);
        if (geo && geo !== this.lib.lodGeo(key, this.farTrees ? 2 : 1)) list.push(p.standby(geo));
      }
      for (const tier of [1, 0] as const) {
        if (tier === 0 && !this.closeTrees) continue;
        for (const p of this.miniPools) {
          if (p.live && !(tier ? this.midPools : this.closePools).has(p)) list.push(this.detailPool(p, tier).mesh);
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
  /** Árvores de miniatura agora (`window.__arvores`): quantas no nível de perto (`lent`) e no da vista de jogo (`mid`), e em quantos lotes. */
  closeStats() {
    const live = (m: Map<Pool, Pool>) => [...m.values()].filter((p) => p.live > 0).length;
    return { on: this.closeOn, lent: this.lentCount[0], pools: live(this.closePools), max: CLOSE_MAX, mid: this.lentCount[1], midPools: live(this.midPools), far: this.farTrees };
  }
  /** Lotes em que o empréstimo mexeu desde o último envio à GPU. */
  private closeTouched = new Set<Pool>();
  private flushClose() {
    for (const p of this.closeTouched) p.flush();
    this.closeTouched.clear();
    // Lote emprestado vazio não desenha (as instâncias soltas ficam com escala zero, mas a chamada continuaria lá).
    for (const p of this.closePools.values()) p.mesh.visible = p.live > 0;
    for (const p of this.midPools.values()) p.mesh.visible = p.live > 0;
  }
  private unlendAll() {
    for (const [p, of] of this.lent) for (const i of [...of.keys()]) this.unlend(p, i);
    this.flushClose();
  }
  // Candidatas ao anel do meio na rodada (vetores reaproveitados: a rodada roda a cada peça que assenta).
  private ringP: Pool[] = [];
  private ringI: number[] = [];
  private ringD: number[] = [];
  /**
   * Árvores de miniatura por distância: as que estão na tela e perto do olho passam, emprestadas, para o lote da vista de jogo
   * (`mid`), e as mais próximas do alvo da câmera, para o lote de perto (`close`); a instância de origem fica escondida até a
   * árvore sair do anel (ou até a peça ser refeita: `Pool.guard`). `depth` é a distância ao olho além da qual a árvore fica na
   * forma de longe e `cap`, o teto do anel do meio. Só aparência; nada disto entra na conferência de cena (`sceneSig` devolve
   * tudo antes de ler).
   */
  private syncTrees(mid: boolean, close: boolean, depth: number, cap: number) {
    this.closeClock++;
    if (!this.miniPools.size) return;
    if (!mid && !close) {
      if (this.ringOn) this.unlendAll();
      this.ringOn = this.closeOn = this.midOn = false;
      return;
    }
    const cam = this.camera, tx = this.rig.target.x, tz = this.rig.target.z;
    const moved = !this.ringOn || mid !== this.midOn || close !== this.closeOn || Math.hypot(tx - this.closeAt.x, tz - this.closeAt.y) > CLOSE_STEP || cam.position.distanceTo(this.ringEye) > CLOSE_STEP
      // A janela que muda de forma muda o que cabe na tela, com a câmera parada.
      || cam.aspect !== this.ringAspect;
    if (!moved && !this.closeDirty) return;
    // Câmera andando: no máximo uma rodada a cada `CLOSE_EVERY` quadros (em quadros, não em tempo: o `?timescale=` encolhe o
    // `dt` que chega aqui). A peça que assentou ou foi refeita não espera: as árvores dela apareceriam um instante na forma de longe.
    if (!this.closeDirty && this.ringOn && this.closeClock < CLOSE_EVERY) return;
    this.closeClock = 0;
    this.ringOn = true;
    this.midOn = mid;
    this.closeOn = close;
    this.closeAt.set(tx, tz);
    this.ringEye.copy(cam.position);
    this.ringAspect = cam.aspect;
    cam.updateMatrixWorld();
    const e = tmpVP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
    const sync = ++this.ringSync;
    const near: { p: Pool; i: number; d: number }[] = [];
    const P = this.ringP, I = this.ringI, D = this.ringD;
    P.length = I.length = D.length = 0;
    for (const p of this.miniPools) {
      const of = this.lent.get(p), a = p.mesh.instanceMatrix.array as Float32Array;
      for (let i = 0; i < p.count; i++) {
        const rec = of?.get(i), o = i * 16;
        // Instância solta (escala zero) não é árvore; a emprestada também está zerada, mas tem a matriz guardada.
        if (!rec && a[o] === 0 && a[o + 2] === 0 && a[o + 5] === 0) continue;
        const x = rec ? rec.m[12] : a[o + 12], y = (rec ? rec.m[13] : a[o + 13]) + 0.25, z = rec ? rec.m[14] : a[o + 14];
        if (close) {
          // A que já está no anel vale um pouco mais perto do que é: o teto não fica trocando duas árvores vizinhas.
          const d = Math.hypot(x - tx, z - tz) - (rec?.tier === 0 ? CLOSE_OUT : 0);
          if (d < CLOSE_R) {
            near.push({ p, i, d });
            continue;
          }
        }
        if (!mid) continue;
        const keep = rec?.tier === 1, k = keep ? MID_KEEP : MID_IN;
        const w = e[3] * x + e[7] * y + e[11] * z + e[15];
        if (w <= 0 || w > depth * (keep ? MID_DEEP : 1)) continue;
        if (Math.abs(e[0] * x + e[4] * y + e[8] * z + e[12]) > k * w || Math.abs(e[1] * x + e[5] * y + e[9] * z + e[13]) > k * w) continue;
        P.push(p);
        I.push(i);
        D.push(keep ? w * 0.97 : w);
      }
    }
    near.sort((a, b) => a.d - b.d);
    // O que passa do teto de perto fica no anel do meio, à frente das outras.
    if (mid) for (let n = CLOSE_MAX; n < near.length; n++) (P.push(near[n].p), I.push(near[n].i), D.push(0));
    if (near.length > CLOSE_MAX) near.length = CLOSE_MAX;
    let order: number[] | null = null;
    if (P.length > cap) {
      order = P.map((_, n) => n).sort((a, b) => D[a] - D[b]);
      order.length = cap;
    }
    // Quem já está no anel certo fica; o resto volta ao lote de origem antes de as novas entrarem (as vagas são reusadas).
    const todo: [Pool, number, 0 | 1][] = [];
    const want = (p: Pool, i: number, tier: 0 | 1) => {
      const rec = this.lent.get(p)?.get(i);
      if (rec && rec.tier === tier) rec.seen = sync;
      else todo.push([p, i, tier]);
    };
    for (const n of near) want(n.p, n.i, 0);
    if (order) for (const n of order) want(P[n], I[n], 1);
    else for (let n = 0; n < P.length; n++) want(P[n], I[n], 1);
    for (const [p, of] of this.lent) for (const [i, rec] of of) if (rec.seen !== sync) this.unlend(p, i);
    for (const [p, i, tier] of todo) this.lend(p, i, tier, sync);
    // O empréstimo mexeu só em matrizes: o que mudou não foi a peça, e a troca não pede outra rodada.
    this.closeDirty = false;
    this.flushClose();
  }

  private lodFlip = 0;
  private isLod(key: string) {
    return key.startsWith('crop:') || key === 'grass' || key === 'flower';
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
    } else if (d.anim === 'wander') this.life.addAnimal(d.key, tmpM, d.color, d.when, d.key.startsWith('yard:') ? 0.4 : 1);
    else if (d.anim === 'chop' || d.anim === 'tend' || d.anim === 'carry') this.life.addWorker(d.key, tmpM, d.color, d.anim);
    else if (d.anim === 'watch' || d.anim === 'scrub' || d.anim === 'cast' || d.anim === 'plant') this.life.addIdler(d.key, tmpM, d.color, d.anim);
    else if (d.anim === 'swim') this.life.addFish(tmpM, d.color, d.orbit ?? 0);
    else if (d.anim === 'bob') this.life.addBobber(tmpM, d.color);
    else return false;
    return true;
  }

  /** Quem se move numa peça (kit, anim e posição no plano): se muda ao refazer a peça, os itens dela na `Life` são trocados. */
  private moversSig(b: TileBuild, m: THREE.Matrix4): string {
    const out: string[] = [];
    for (const d of b.decos) {
      if (!d.anim && d.key !== 'bridge') continue;
      decoMatrix(d, tmpM);
      tmpM.premultiply(m);
      out.push(`${d.key}:${d.anim ?? ''}:${(Math.round(tmpM.elements[12] * 1000) / 1000).toFixed(3)},${(Math.round(tmpM.elements[14] * 1000) / 1000).toFixed(3)}`);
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
    const rec: BakedRec = { sig: built?.sig ?? this.hillSig(p.def, p), vsig: built?.vsig ?? this.vivaSig(p.def, p), keys: b.decos.map((d) => d.key), chunk: ch, gStart: slot.gStart, gCount: slot.gCount, vStart: slot.vStart, vCount: slot.vCount, decos: [], moversSig: '' };
    this.baked.set(p.key, rec);
    this.surfaces.set(p.key, b.hill);
    rec.paint = groundMap.add(b, m, this.waterColor, this.retainsGround);
    this.falls.append(p.key, b, m);
    // Modo Relevo: a saia das bordas altas avança sobre a casa vazia, e a areia e a espuma do mar começam no pé dela.
    seaMap.add(p.q, p.r, this.skirtOf(p.heights), this.unwarp);
    if (this.theme.floodplain && b.water.length) riverMap.add(b.water, m, this.theme.floodplain.reach);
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
    this.setAscents(p, b, m);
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
    const wave = this.growOk() && this.wave?.key === p.key ? this.wave : null;
    this.growing = !!wave;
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
    if (this.vivaOn && p.edges.includes(T.Water)) {
      if (!this.hillsOn && this.rebakeHill(p)) n++;
      for (const nb of this.channelNeighbors(p, this.board)) {
        if (this.baked.has(nb.key) && !this.hillQueue.includes(nb.key)) this.hillQueue.push(nb.key);
      }
    }
    this.growing = false;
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
    if (wave) {
      // Cada peça da fila espera a onda chegar à borda dela; a fila anda em ordem de chegada (`drainLiving` para na primeira que não chegou).
      for (const key of this.livingQueue) {
        const t = this.board.tiles.get(key);
        if (!t || this.growAt.has(key)) continue;
        const c = hexToWorld(t.q, t.r);
        this.growAt.set(key, wave.t + growDelay(Math.max(0, Math.hypot(c.x - wave.x, c.z - wave.z) - HEX_R), HEX_R));
      }
      for (const key of [...this.growAt.keys()]) if (!this.livingQueue.includes(key)) this.growAt.delete(key);
      this.livingQueue.sort((a, b) => (this.growAt.get(a) ?? 0) - (this.growAt.get(b) ?? 0));
    }
  }

  /**
   * Tabuleiro que cresce (A11; o `main.ts` liga por padrão, `?cresce=0` desliga): depois de uma jogada, o que muda nas peças (a própria, as vizinhas da encosta e as da
   * fila da Paisagem viva) cresce em onda a partir do contato: cada instância vai da forma de antes à nova em `GROW.dur` s, começando
   * quando a onda (`GROW.speed`) chega a ela; o que nasce brota de quase nada e o que sai encolhe antes de soltar a vaga. Só matriz
   * de instância (nenhum triângulo ou draw call a mais) e pelo tempo do mundo (invariante 13: a foto congela, o vídeo repete). O estado
   * final é o de sempre (invariante 3), e `pending()` conta a onda, então a conferência de cena espera o fim. Carregar, desfazer e o
   * lote sem queda não animam; movimento reduzido também não.
   */
  cresce = false;
  private wave: { key: number; t: number; x: number; z: number } | null = null;
  private growAt = new Map<number, number>();
  private grows: Grow[] = [];
  private growing = false;
  private growFrames = 0;
  /** Depuração (`__cresce`): instâncias que entraram na onda, que ficaram iguais (ou só mudaram de altura) e que saíram encolhendo. */
  private growStats = { reg: 0, same: 0, out: 0, bakes: [] as string[] };
  private growOk() {
    return this.cresce && !this.reducedMotion;
  }
  /** O contato da peça com o chão: a onda nasce aqui (o instante `t` do mundo em que tocou). */
  private startWave(p: Placed, t: number) {
    if (!this.growOk()) return;
    const { x, z } = hexToWorld(p.q, p.r);
    this.wave = { key: p.key, t, x, z };
    this.growStats = { reg: 0, same: 0, out: 0, bakes: [] };
  }
  /** A matriz de agora da instância (a emprestada ao lote de perto guarda a dela à parte). */
  private instMatrix(pool: Pool, i: number): Float32Array {
    const rec = this.lent.get(pool)?.get(i);
    return rec ? rec.m.slice() : pool.matrixAt(i, new Float32Array(16));
  }
  /** Escreve a forma da instância; a emprestada ao lote de perto (`syncTrees`) cresce lá, sem voltar ao lote de longe no meio da onda. */
  private growSet(pool: Pool, i: number, m: THREE.Matrix4, color: THREE.Color) {
    const rec = this.lent.get(pool)?.get(i);
    if (!rec) return pool.set(i, m, color);
    rec.m.set(m.elements);
    rec.to.set(rec.ci, m, color);
    this.closeTouched.add(rec.to);
  }
  /** Põe a instância na forma de partida e agenda a ida à forma `to`. `from` nulo = instância nova: nasce do pé. */
  private growFrom(pool: Pool, i: number, key: string, from: Float32Array | null, to: THREE.Matrix4, color: THREE.Color) {
    const end = Float32Array.from(to.elements);
    if (from && onlyMoved(from, end)) {
      this.growStats.same++;
      this.growSet(pool, i, to, color);
      return;
    }
    const w = this.wave!;
    const start = from ?? seedShape(end, GROW_RISES.test(key));
    this.growStats.reg++;
    this.growSet(pool, i, tmpM2.fromArray(start), color);
    const t0 = Math.max(this.time, w.t + growDelay(Math.hypot(end[12] - w.x, end[14] - w.z), HEX_R));
    this.grows.push({ pool, i, from: start, to: end, color: color.clone(), t0, out: false });
  }
  /** A instância que a forma nova não tem: encolhe na vez dela e só então solta a vaga. */
  private growOut(pool: Pool, i: number, from: Float32Array) {
    const w = this.wave!;
    this.growStats.out++;
    const t0 = Math.max(this.time, w.t + growDelay(Math.hypot(from[12] - w.x, from[14] - w.z), HEX_R));
    this.grows.push({ pool, i, from, to: seedShape(from, GROW_RISES.test(pool.tag)), color: pool.colorAt(i, new THREE.Color()), t0, out: true });
  }
  private tickGrow() {
    const still: Grow[] = [];
    // A onda só escala no lugar: o anel das árvores de perto não precisa se refazer a cada quadro dela (`Pool.set` o pediria).
    const dirty = this.closeDirty;
    let moved = false;
    for (const g of this.grows) {
      const u = (this.time - g.t0) / GROW.dur;
      if (u <= 0) {
        still.push(g);
        continue;
      }
      moved = true;
      if (u >= 1) {
        if (g.out) g.pool.remove(g.i);
        else this.growSet(g.pool, g.i, tmpM2.fromArray(g.to), g.color);
        continue;
      }
      this.growSet(g.pool, g.i, tmpM2.fromArray(growMix(g.from, g.to, g.out ? fadeEase(u) : growEase(u), growBuf)), g.color);
      still.push(g);
    }
    this.grows = still;
    this.closeDirty = dirty;
    if (!moved) return;
    this.flushPools();
    // A sombra acompanha a onda a cada 3 quadros (e no último): o custo do redesenho fica limitado no pior quadro da jogada.
    if (++this.growFrames % 3 === 0 || !still.length) this.shadowClock = 0.25;
    // A onda acabou: o anel das árvores de perto se refaz com as formas finais.
    if (!still.length) this.closeDirty = true;
  }
  /** Leva a onda ao fim já (desfazer): cada instância na forma final, as que saíam soltam a vaga. */
  private finishGrow() {
    for (const g of this.grows) {
      if (g.out) g.pool.remove(g.i);
      else this.growSet(g.pool, g.i, tmpM2.fromArray(g.to), g.color);
    }
    if (this.grows.length) {
      this.flushPools();
      this.closeDirty = true;
    }
    this.grows = [];
    this.growAt.clear();
    this.wave = null;
  }
  /** Depuração (`window.__cresce`): leva o mundo a `age` s depois do último contato (só para a frente) e devolve os contadores. */
  seekGrow(age: number) {
    const w = this.wave;
    if (w) this.time = Math.max(this.time, w.t + age);
    return {
      on: this.growOk(),
      age: w ? +(this.time - w.t).toFixed(3) : null,
      grows: this.grows.length,
      queue: this.livingQueue.length + this.hillQueue.length,
      reg: this.growStats.reg,
      same: this.growStats.same,
      out: this.growStats.out,
      bakes: this.growStats.bakes.join(' '),
    };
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
    this.growing = !all && this.growOk() && !!this.wave && this.time - this.wave.t < 6;
    while (this.hillQueue.length && (all || n === 0 || performance.now() - t0 < budget)) {
      const p = this.board.tiles.get(this.hillQueue.shift()!);
      if (p && this.rebakeHill(p)) n++;
    }
    this.growing = false;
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
        if (rec && p && this.vsigOf(null, 0, this.tierOf(p.q, p.r)) !== rec.vsig && !this.livingQueue.includes(key)) this.livingQueue.push(key);
      }
      return;
    }
    // Com a Paisagem viva ou o marco do miolo, confere todas: o estágio e o marco mudam longe da peça nova (o marco pode trocar de peça
    // do outro lado da vila).
    this.livingQueue = [];
    const map = this.vivaOn ? this.stageMap() : null, coreMap = cores ? this.coreMap() : null;
    for (const [key, rec] of this.baked) {
      const s = map?.get(key) ?? null, p = this.board.tiles.get(key);
      if ((map && !s) || !p) continue;
      const tier = !near || near.has(key) ? this.tierOf(p.q, p.r) : Number(rec.vsig.slice(rec.vsig.lastIndexOf('|') + 1));
      if (this.vsigOf(s, coreMap?.get(key) ?? 0, tier) !== rec.vsig) this.livingQueue.push(key);
    }
  }
  /** Refaz até `max` peças da fila (ou tudo, com `all`). Devolve se ainda resta. */
  private drainLiving(max: number, all = false): boolean {
    if (!this.livingQueue.length || !this.board) return false;
    const t0 = performance.now();
    let n = 0;
    while (this.livingQueue.length && (all || n < max)) {
      const key = this.livingQueue[0];
      // Tabuleiro que cresce: a peça espera a onda chegar a ela (a fila está em ordem de chegada).
      const at = this.growAt.get(key);
      if (!all && at !== undefined && this.growOk() && at > this.time) break;
      this.livingQueue.shift();
      this.growAt.delete(key);
      this.growing = !all && at !== undefined && this.growOk() && !!this.wave;
      const p = this.board.tiles.get(key);
      if (p && this.rebakeHill(p)) n++;
      this.growing = false;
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
    const sig = restore?.sig ?? (this.hillsOn || this.theme.wonder?.span || (this.theme.tulipFields && this.theme.crops.length > 1) ? this.hillSig(p.def, p) : rec.sig);
    const vsig = restore?.vsig ?? this.vivaSig(p.def, p);
    const oldWidths = this.widths.get(p.key) ?? [0, 0, 0, 0, 0, 0];
    const channelOn = this.vivaOn && p.edges.includes(T.Water);
    const nextWidths = restore?.widths ?? (channelOn ? this.widthsAt(p.q, p.r, p.def, p.rot) : oldWidths);
    const channel = restore?.changedWater ?? (channelOn && this.channelChanged(p, nextWidths));
    // O marco do miolo que chega ou sai muda também o chão (a reserva dele empurra as casas, e a terra e as ruas sob elas vão junto).
    const ground = channel || sig !== rec.sig || coreOfSig(vsig) !== coreOfSig(rec.vsig);
    if (!ground && vsig === rec.vsig) return false;
    // A vizinha que subiu de estágio logo depois de uma jogada solta folhas e brilho: é onde a etiqueta dizia "N crescem".
    if (this.vivaOn && this.time < this.growFxUntil && p !== this.board.list[this.board.list.length - 1] && vsig.slice(0, vsig.indexOf('|')) !== rec.vsig.slice(0, rec.vsig.indexOf('|'))) {
      const { x, z } = hexToWorld(p.q, p.r);
      this.burst(x, z, 'sparkle', 8, 0.12);
      if (!this.reducedMotion) this.burst(x, z, 'dust', 3);
    }
    const oldFlow = this.flows.get(p.key) ?? [0, 0, 0, 0, 0, 0];
    const nextFlow = restore?.flow ?? (channelOn && this.pieceRelief && this.board.rules.springs ?
      this.waterOf().flow.get(p.key) ?? [0, 0, 0, 0, 0, 0] : oldFlow);
    const flow = flowBase(nextFlow, p.rot);
    const widths = flowBase(nextWidths, p.rot);
    const b = this.shaped(this.build(p.def, synBase(p.synergies, p.rot), flow, { center: p.index === 0, eraMark: p.eraMark, site: p.site, wonder: p.wonder, widths, eggs: this.eggKits.get(p.key), spring: p.spring, levels: this.levelsFor(p.q, p.r, p.rot, p.def), at: p }), p.q, p.r, p.rot);
    const m = tileMatrix(p.q, p.r, p.rot, this.heightOf(p.q, p.r));
    // A floração muda só o atributo do chão. O canal muda também o leito e a lâmina.
    if (!ground && b.tulipStage !== undefined && vsig[T.Field] !== rec.vsig[T.Field]) rec.chunk.setTulipStage(rec, b.tulipStage);
    if (ground) {
      rec.chunk.replaceGround(rec, b, m);
      // O leito e a água seguem o chão da peça (a encosta muda onde a linha d'água corta o chão), com a Paisagem viva ligada ou não (D52):
      // a reconstrução integral sempre desenha a água sobre o chão final.
      // Vale também para a água sem borda de rio: os patamares alagados (`Theme.terraces.flooded`) seguem a encosta do mesmo jeito.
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
      if (this.wonder?.span && this.spanState?.keys.has(p.key)) this.wonder.span.dirty = true;
      if (this.wonder?.wall && this.wallState?.keys.has(p.key)) this.wonder.wall.dirty = true;
      if (channel) {
        this.life.refreshRiver(p);
        this.syncHarbors(this.board);
      }
    }
    const keys = b.decos.map((d) => d.key);
    // Tabuleiro que cresce: a onda desta jogada leva cada instância da forma de agora à nova. O que ainda crescia de uma jogada anterior
    // sai da lista e parte da forma em que está (a encolher continua: não é mais desta peça).
    const grow = this.growing && !restore && !!this.wave;
    if (this.growing) this.growStats.bakes.push(`${grow ? 'g' : '-'}${p.key}@${(this.time - (this.wave?.t ?? this.time)).toFixed(2)}`);
    if (this.grows.length) this.grows = this.grows.filter((g) => g.out || !rec.decos.some((sl) => sl && sl.pool === g.pool && sl.i === g.i));
    if (keys.length === rec.keys.length && keys.every((k, i) => k === rec.keys[i])) {
      // A decoração tem a mesma ordem e a mesma quantidade (o sorteio não depende da encosta): cada instância muda só de altura e escala.
      b.decos.forEach((d, k) => {
        const slot = rec.decos[k];
        if (!slot) return;
        decoMatrix(d, tmpM);
        tmpM.premultiply(m);
        if (grow) this.growFrom(slot.pool, slot.i, d.key, this.instMatrix(slot.pool, slot.i), tmpM, d.color);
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
      const leaving = new Set<{ pool: Pool; i: number }>();
      if (grow) {
        const at = (pool: Pool, e: ArrayLike<number>) => `${pool.tag.replace(/~$/, '')}|${e[12].toFixed(3)}|${e[14].toFixed(3)}`;
        const olds = new Map<string, { slot: { pool: Pool; i: number }; e: Float32Array }>();
        for (const slot of rec.decos) {
          if (!slot) continue;
          const e = this.instMatrix(slot.pool, slot.i), k = at(slot.pool, e);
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
      }
      for (const slot of rec.decos) {
        if (!slot) continue;
        if (leaving.has(slot)) this.growOut(slot.pool, slot.i, this.instMatrix(slot.pool, slot.i));
        else slot.pool.remove(slot.i);
      }
      rec.decos = fresh.map((f) => {
        if (!f) return null;
        tmpM.fromArray(f.m);
        const i = f.pool.add(tmpM, f.d.color);
        if (grow) this.growFrom(f.pool, i, f.d.key, f.from, tmpM, f.d.color);
        return { pool: f.pool, i };
      });
      rec.keys = keys;
    }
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
    this.setBeam(p.key, b, m);
    this.setAscents(p, b, m);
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
    return { drops: this.drops.length, queue: this.livingQueue.length + this.hillQueue.length + this.grows.length };
  }

  sceneSig() {
    this.unlendAll();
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
    return { pieces, settled: this.baked.size, pending: this.pending(), orphans: live - claimed, smokeTotal: this.chimneys.length / 4, mistTotal: this.falls.spots.length, life: this.life.staticCounts() };
  }

  /**
   * Pacote `?arte=poco` (A1): as casas vazias fechadas (`enclosedCells`, pelo tabuleiro de agora) vão para o `wellMap`, que o mar
   * desenha como lagoa rasa e calma. No entorno seco nada muda: lá o poço já é chão do entorno.
   */
  private updateWells(board: Board) {
    const holes: { x: number; z: number }[] = [];
    if (ARTE_ON.has('poco') && this.voidU.sea.value) for (const [q, r] of enclosedCells(board.list)) {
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
    this.stamps.visible = geos.length > 0;
  }

  /** Coloca com animação: a peça assenta, levanta poeira e depois é "cozida" no bloco. */
  placeAnimated(p: Placed) {
    // A peça pousa e as vizinhas mudam: os fantasmas guardados da peça anterior não valem mais.
    this.clearGhostCache();
    this.nbWant = null;
    this.hideNeighbors();
    const syn = synBase(p.synergies, p.rot);
    const flow = this.settleFlow(p);
    const widths = this.vivaOn ? flowBase(this.widthsAt(p.q, p.r, p.def, p.rot), p.rot) : this.settleWidths(p);
    // Ovos de peça desta jogada: o kit entra na peça; o resto (evento, céu, som) dispara quando ela assenta.
    if (this.board) this.feedEggs(this.board.list, p.index + 1, true);
    const eggs = this.eggKits.get(p.key);
    const lvs = this.levelsFor(p.q, p.r, p.rot, p.def);
    const hillSig = this.hillSig(p.def, p);
    const sig = `${p.spring ? 's' : ''}${synSig(syn)}|${flow.join('')}|${widths.join(',')}|${p.eraMark ?? ''}|${p.site ?? ''}|${p.wonder ? 'w' : ''}|${eggs?.map((e) => (e.kit ? `${e.kit}${e.trail ?? ''}` : e.boat ? 'barco' : `${e.life?.animal}${e.life?.n}`)).join('+') ?? ''}|${levelSig(lvs)}|${hillSig}|${this.vivaSig(p.def, p)}`;
    let live: LiveTile;
    const ly = this.heightOf(p.q, p.r);
    let y0 = ly + 1.2;
    if (this.ghost && this.ghost.def === p.def && this.ghost.sig === sig && (!this.ghostUsesPose(p.def) || this.ghostKey.endsWith(`:${p.q},${p.r},${p.rot}`))) {
      live = this.ghost;
      y0 = live.group.position.y;
      this.ghost = null;
      this.ghostKey = '';
    } else {
      live = new LiveTile(p.def, this.shaped(this.build(p.def, syn, flow, { eraMark: p.eraMark, site: p.site, wonder: p.wonder, widths, eggs, spring: p.spring, levels: lvs, at: p }), p.q, p.r, p.rot), sig, this.lib, this.quality !== 'low');
      this.scene.add(live.group);
      this.dropGhost();
    }
    live.inner.rotation.y = (-p.rot * Math.PI) / 3;
    const { x, z } = hexToWorld(p.q, p.r);
    live.group.position.set(x, y0, z);
    this.hoverRing.visible = false;
    this.slotNearGoal = 0;
    for (const m of this.markers) m.visible = false;
    this.drops.push({ live, placed: p, t: 0, y0, ly, landed: false, hold: live.has(BUILDS) ? SCAFFOLD_DOWN + 0.3 : 0.55, cleared: false, sig: hillSig, vsig: this.vivaSig(p.def, p), widths, seen: 0 });
  }

  /** Depuração: leva as peças caindo ao instante `t` (segundos de queda; o `tick` com `timeScale` 0 só reavalia a pose). */
  seekDrops(t: number) {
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
      if (this.ghost?.group.visible && this.ghostCell && performance.now() - this.ghostSince >= World.GHOST_SETTLE_MS) live.push({ l: this.ghost, ...this.ghostCell });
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
  ghostMs = 0;

  /** Margem que a saia de uma peça alta dá à areia e à espuma do mar (a mesma do `bake`). */
  private skirtOf(heights: readonly number[] | undefined) {
    if (this.flatDraw) return 0.4 * skirtWidth(0);
    return this.pieceRelief && heights ? 0.4 * skirtWidth(Math.max(...heights)) : 0;
  }

  /** Coloca várias peças de uma vez, sem animação (modo automático / teste de carga). */
  placeInstant(list: Placed[], board: Board) {
    this.board = board;
    const affected = new Set<Placed>();
    this.updateBays(new Set([...this.bays.keys(), ...board.frontier]), (q, r) => board.tiles.has(hkey(q, r)), affected);
    this.feedEggs(board.list);
    for (const p of list) this.bake(p, this.buildPlaced(p), false);
    // As peças que já estavam no mapa e encostam nas novas mudam de encosta.
    const fresh = new Set(list);
    for (const p of list) for (const [dq, dr] of DIRS) {
      const nb = board.get(p.q + dq, p.r + dr);
      if (nb) affected.add(nb);
    }
    for (const p of list) for (const nb of this.channelNeighbors(p, board)) affected.add(nb);
    for (const tile of affected) if (!fresh.has(tile)) this.rebakeHill(tile);
    // Paisagem viva: as peças antigas cujo estágio mudou com o lote (vizinhas e manchas da Terra) são refeitas já, sem fila.
    this.queueLiving();
    this.drainLiving(0, true);
    this.syncHarbors(board);
    this.flushPools();
    groundMap.flush();
    this.updateFrontier(board, true);
    this.life.sync(board);
    this.fireflies.sync(board);
    this.syncWonder(board, false);
    // Sem animação não há `eraUp`: o lote termina na era do placar, então o Centro e as casas vão para ela
    // (antes ficavam na primeira, com o placar na terceira).
    if (board.era !== this.syncedEra) {
      this.syncedEra = board.era;
      this.centerAnim = -1;
      this.setCenter(board.era);
      this.setHouseEra(board.era, false);
    }
  }

  // ---------------------------------------------------------------- easter eggs

  private eggs: EggTracker | null = null;
  /** Kits de ovo por peça (chave da peça): decididos pela partida, então o replay os reconstrói. */
  private eggKits = new Map<number, NonNullable<BuildOpts['eggs']>>();
  /** Ovos de uma jogada ao vivo, esperando a peça assentar para dispararem. */
  private eggPending = new Map<number, EggSpec[]>();
  /** Onde cada ovo de peça apareceu nesta partida (a última peça que o disparou): o "ver no mapa" do Almanaque. */
  private eggAt = new Map<string, number>();
  /** Um ovo disparou numa jogada ao vivo (ou pelo relógio): o jogo mostra o aviso e toca os sons. */
  onEgg?: (egg: EggSpec, sounds: ('sinos' | 'brilho' | 'coro')[], announce: boolean) => void;
  /** Tom de céu de um ovo: `k` vai ao `target` aos poucos; `left` > 0 conta os segundos até soltar. */
  private eggSky = { tint: new THREE.Color(), strength: 0.5, k: 0, target: 0, left: 0, aurora: 0 };
  private eggSkyBuf: Sky | null = null;

  private eggReset() {
    this.eggs = null;
    this.eggKits.clear();
    this.eggPending.clear();
    this.eggAt.clear();
  }

  /** A casa em que o ovo apareceu nesta partida, ou null (ovo de relógio, ou ainda não aconteceu). */
  eggSpot(id: string): { q: number; r: number } | null {
    const key = this.eggAt.get(id);
    if (key === undefined) return null;
    const [q, r] = unkey(key);
    return { q, r };
  }

  private eggClear() {
    this.eggReset();
    this.ascentsPlayed = 0;
    this.sluiceFx.length = 0;
    U.sluice.value.w = 0;
    this.eggSky.k = this.eggSky.target = 0;
  }

  /**
   * Alimenta o rastreador com as peças que faltam, na ordem (até `upto`), e guarda os kits. Com `live`, os ovos
   * da jogada ficam pendentes para disparar quando a peça pousar; sem ele (replay, desfazer) só os kits entram.
   */
  private feedEggs(list: readonly Placed[], upto = list.length, live = false) {
    const specs = this.theme?.eggs;
    if (!specs?.length) return;
    // O degrau é o desenhado: no Relevo e na Terra (chão no nível 0) nenhuma borda está em degrau.
    const tr = (this.eggs ??= new EggTracker(specs, (q, r) => (this.flatDraw || !this.levelsEnabled ? 0 : this.levelOf(q, r))));
    if (tr.count > list.length) {
      tr.reset();
      this.eggKits.clear();
      this.eggPending.clear();
      this.eggAt.clear();
    }
    while (tr.count < Math.min(upto, list.length)) {
      const p = list[tr.count];
      for (const h of tr.add({ q: p.q, r: p.r, index: p.index, edges: p.edges, seed: p.def.seed })) {
        this.eggAt.set(h.egg.id, p.key);
        for (const x of h.egg.effect) {
          if (x.kind !== 'kit' && x.kind !== 'bichos' && x.kind !== 'rastro' && x.kind !== 'barco') continue;
          const kits = this.eggKits.get(p.key) ?? [];
          kits.push(
            x.kind === 'kit' ? { id: h.egg.id, kit: x.kit, scale: x.scale, color: x.color, where: x.where, size: x.size }
              : x.kind === 'rastro' ? { id: h.egg.id, kit: x.kit, scale: x.scale, color: x.color, trail: x.n }
                : x.kind === 'barco' ? { id: h.egg.id, boat: true }
                  : { id: h.egg.id, life: { animal: x.animal, n: x.n ?? 2, colors: x.colors, time: x.time } },
          );
          this.eggKits.set(p.key, kits);
        }
        if (live) this.eggPending.set(p.key, [...(this.eggPending.get(p.key) ?? []), h.egg]);
      }
    }
  }

  /** A peça acabou de pousar: dispara os ovos dela. */
  private fireEggs(p: Placed) {
    const eggs = this.eggPending.get(p.key);
    if (!eggs) return;
    this.eggPending.delete(p.key);
    const { x, z } = hexToWorld(p.q, p.r);
    for (const e of eggs) {
      if (e.effect.some((f) => f.kind === 'kit' || f.kind === 'bichos')) {
        this.burst(x, z, 'sparkle', 30, 0.1);
        this.halo(x, z, 1.4);
      }
      this.playEgg(e, x, z, true, p);
    }
  }

  /** Executa os efeitos visuais de um ovo (evento e céu) em (x, z) e entrega os sons ao jogo. Só cosmético. */
  playEgg(egg: EggSpec, x: number, z: number, announce = true, tile?: Placed) {
    const sounds: ('sinos' | 'brilho' | 'coro')[] = [];
    for (const f of egg.effect) {
      if (f.kind === 'som') sounds.push(f.sound);
      else if (f.kind === 'ceu') this.setEggSky(f.tint, f.strength ?? 0.5, f.seconds ?? 20, f.aurora ?? 0);
      else if (f.kind === 'evento' && !this.reducedMotion) {
        if (f.event === 'bando-dourado') this.life.flush(x, z, true);
        else if (f.event === 'moinhos-festa') {
          // Os moinhos em volta param na posição de alegria e pétalas sobem do campo.
          this.life.celebrate(x, z);
          this.burst(x, z, 'sparkle', 46, 0.08);
        }
        else if (f.event === 'revoada') this.life.flush(x, z, false, 16);
        else if (f.event === 'cheia') {
          // A cheia: a onda do pouso passa e, 1,2 s depois, outra corre pelo chão a partir da peça, com brilhos na água
          // (a mesma fila de ondas atrasadas da comporta) e um bando que levanta voo da margem.
          this.sluiceFx.push({ x, z, t: 1.2 });
          this.burst(x, z, 'sparkle', 24, 0.04);
          this.life.flush(x, z, false, 6);
        }
        else if (f.event === 'maria-fumaca') {
          // Atravessa a peça pelos trilhos: de uma borda de trilho à outra (ou ao longo de uma qualquer, sem a peça).
          const rail = tile ? [0, 1, 2, 3, 4, 5].filter((i) => tile.edges[i] === T.Rail) : [];
          const dir = (i: number) => {
            const w = hexToWorld(DIRS[i][0], DIRS[i][1]);
            const l = Math.hypot(w.x, w.z) || 1;
            return [w.x / l, w.z / l];
          };
          const [a, b] = rail.length >= 2 ? [dir(rail[0]), dir(rail[1])] : [[1, 0], [-1, 0]];
          this.life.passage('egg:trem', 1, [x + a[0] * 0.9, z + a[1] * 0.9], [x + b[0] * 0.9, z + b[1] * 0.9], 0.34, 0.1, 0.012, WHITE, 0.002, 0, 0.06);
        } else if (f.event === 'festa-junina') {
          // Balões de papel em quatro cores sobem à deriva do vento, em fila, e a fogueira da festa faísca.
          const a = Math.random() * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a);
          ['#ff5a4a', '#ffc83a', '#3fa0e8', '#ee6fb0'].forEach((c, i) => this.life.passage('egg:balao', 2, [x + ux * 0.6 + uz * (i - 1.5) * 0.12, z + uz * 0.6 - ux * (i - 1.5) * 0.12], [x + ux * 4.5, z + uz * 4.5], 0.05, 0.5 + i * 0.07, 0.05 + i * 0.1, tc(c), 0.003, 0.11));
          this.burst(x, z, 'sparkle', 40, 0.05);
        } else if (f.event === 'corvos') this.life.flush(x, z, false, 2);
        else if (f.event === 'treno') {
          // Um trenó de rena cruza o céu bem alto, de um lado ao outro do foco, com a luz vermelha à frente.
          const a = Math.random() * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a);
          this.life.passage('egg:sled', 1, [x - ux * 5, z - uz * 5], [x + ux * 5, z + uz * 5], 0.5, 0.1, 1.5, WHITE, 0.03);
        }
        else if (f.event === 'procissao') {
          // Cinco aldeões com lanterna cruzam a peça numa direção qualquer (cosmético: o sorteio não é da semente).
          const a = Math.random() * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a);
          this.life.passage('egg:folk', 5, [x - ux * 1.2, z - uz * 1.2], [x + ux * 1.2, z + uz * 1.2], 0.07, 0.075, 0, tc(f.color ?? this.theme.ui.accent), 0.004);
        }
      }
    }
    this.onEgg?.(egg, sounds, announce);
  }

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
    const sl = this.sluiceFor(tile.def, tile, this.board);
    if (!sl) return;
    const c = hexToWorld(tile.q, tile.r);
    let lit = false;
    for (let i = 0; i < 6; i++) {
      if (!sl[i]) continue;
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

  /** Tom de céu por cima da hora do dia; `seconds` 0 segura até `clearEggSky`. */
  setEggSky(tint: string, strength: number, seconds: number, aurora = 0) {
    this.eggSky.aurora = aurora;
    this.eggSky.tint.set(tint);
    this.eggSky.strength = strength;
    this.eggSky.target = 1;
    this.eggSky.left = seconds;
  }

  clearEggSky() {
    this.eggSky.target = 0;
    this.eggSky.left = 0;
  }

  private stepEggSky(dt: number) {
    const e = this.eggSky;
    if (e.left > 0) {
      e.left -= dt;
      if (e.left <= 0) e.target = 0;
    }
    if (e.k === e.target) return;
    e.k += Math.max(-dt * 0.5, Math.min(dt * 0.5, e.target - e.k));
    this.applySky();
  }

  /** O céu do tema com o tom do ovo por cima (mais fraco que o clima tocável, que tem a vez quando está ativo). */
  private eggSkyOver(s: Sky): Sky {
    const o = (this.eggSkyBuf ??= { ...s, bg: s.bg.clone(), fill: s.fill.clone(), line: s.line.clone(), sun: s.sun.clone(), sunDir: s.sunDir.clone(), hemiSky: s.hemiSky.clone(), hemiGround: s.hemiGround.clone() });
    const k = this.eggSky.k * this.eggSky.k * (3 - 2 * this.eggSky.k);
    const f = k * this.eggSky.strength;
    o.bg.copy(s.bg).lerp(this.eggSky.tint, f * 0.6);
    o.fill.copy(s.fill).lerp(this.eggSky.tint, f * 0.45);
    o.line.copy(s.line).lerp(this.eggSky.tint, f * 0.4);
    o.sun.copy(s.sun).lerp(this.eggSky.tint, f * 0.8);
    o.hemiSky.copy(s.hemiSky).lerp(this.eggSky.tint, f);
    o.hemiGround.copy(s.hemiGround).lerp(this.eggSky.tint, f * 0.3);
    o.sunDir.copy(s.sunDir);
    o.sunI = s.sunI;
    o.key = s.key;
    o.hemiI = s.hemiI;
    o.night = s.night;
    o.haze = s.haze;
    o.mist = s.mist;
    return o;
  }

  // ---------------------------------------------------------------- fantasma

  private ghostUsesPose(def: TileDef) {
    return !!this.warp || (!!this.theme.tulipFields && def.edges.includes(T.Field));
  }

  setGhost(def: TileDef, rot: number, angle: number, q: number, r: number, check: Check) {
    const samePose = this.ghost?.group.visible && this.ghost.def === def && this.ghostCell?.q === q && this.ghostCell.r === r && this.ghostCell.rot === rot;
    const w = this.nbWant;
    const board = this.board;
    if (!check.valid || !board || (!this.hillsOn && !this.vivaOn)) {
      this.nbWant = null;
      this.hideNeighbors();
    } else if (!w || w.board !== board || w.n !== board.list.length || w.def !== def || w.q !== q || w.r !== r || w.rot !== rot) {
      this.hideNeighbors();
      this.nbWant = { board, n: board.list.length, def, q, r, rot, angle, check };
    } else {
      w.angle = angle;
      w.check = check;
    }
    const syn = check.valid ? synBase(check.synergies, rot) : [];
    const lvs = this.levelsFor(q, r, rot, def);
    const ew = rotateEdges(def.edges, rot);
    const own = this.pieceRelief ? lvs?.own ?? Math.min(...worldHeights(tileProfile(def.edges, def.seed), rot)) : undefined;
    const flow = flowBase(this.flowAt(q, r, ew, own, Infinity, !!check.water?.spring), rot);
    const hillSig = this.hillSig(def, { q, r, rot });
    const widths = flowBase(this.widthsAt(q, r, def, rot, this.board, this.vivaOn && check.valid), rot);
    // O fantasma já mostra o marco da era que a peça ergueria.
    // A peça especial não ergue marco nem começa a maravilha (Board.place): o fantasma também não.
    const mark = check.valid && !def.special ? (check.eraMark ?? undefined) : undefined;
    const site = check.valid ? check.site?.kind : undefined;
    const wonder = check.valid && check.wonder && !def.special ? true : undefined;
    const sig = `${check.water?.spring ? 's' : ''}${synSig(syn)}|${flow.join('')}|${widths.join(',')}|${mark ?? ''}|${site ?? ''}|${wonder ? 'w' : ''}|${hillSig}|${this.vivaSig(def, { q, r, rot, eraMark: mark, site, wonder })}`;
    const usesPose = this.ghostUsesPose(def);
    this.preview.setFieldPose(def, check.valid && this.theme.tulipFields && def.edges.includes(T.Field) ? { ...hexToWorld(q, r), turn: rot, stage: this.vivaOn ? this.stagesAt(def, { q, r, rot })[T.Field] : undefined } : undefined);
    const key = `${def.seed}:${this.theme.id}:${sig}:${levelSig(lvs)}${usesPose ? `:${q},${r},${rot}` : ''}`;
    if (!this.ghost || this.ghostKey !== key) {
      const t0 = performance.now();
      const old = this.ghost;
      const oldKey = this.ghostKey;
      // A deformação do fluido e as faixas de tulipas dependem da casa e do giro.
      if (this.ghostCacheDef !== def) {
        this.clearGhostCache();
        this.ghostCacheDef = def;
      }
      const cached = usesPose ? this.ghostCache.get(key) : undefined;
      if (cached) this.ghostCache.delete(key);
      this.ghost = cached ?? new LiveTile(def, this.shaped(this.build(def, syn, flow, { eraMark: mark, site, wonder, widths, spring: check.water?.spring, levels: lvs, at: { q, r, rot } }), q, r, rot), sig, this.lib, this.quality !== 'low');
      this.ghostKey = key;
      if (!cached) this.scene.add(this.ghost.group);
      if (old && old.def === def) {
        // Mesma peça, outras construções: preserva posição e giro para não "pular".
        this.ghost.group.position.copy(old.group.position);
        this.ghost.inner.rotation.y = old.inner.rotation.y;
      } else {
        const { x, z } = hexToWorld(q, r);
        this.ghost.group.position.set(x, 0.5 + (lvs ? lvs.own * LEVEL_STEP : 0), z);
        this.ghost.inner.rotation.y = -angle;
        this.ghostPrev.copy(this.ghost.group.position);
        this.ghostVel.set(0, 0);
      }
      if (old) this.stashGhost(old, oldKey, def);
      this.ghostMs = performance.now() - t0;
    }
    if (!samePose) {
      this.ghostCell = { q, r, rot, skirt: this.skirtOf(this.pieceRelief ? worldHeights(tileProfile(def.edges, def.seed), rot) : undefined) };
      this.ghostSince = performance.now();
    }
    this.ghost.group.visible = true;
    this.ghostAngle = angle;
    const { x, z } = hexToWorld(q, r);
    const ly = lvs ? lvs.own * LEVEL_STEP : 0;
    this.ghostTarget.set(x, (MAGRA.ghost ? 0.14 : 0.32) + ly, z);
    this.hoverRing.visible = true;
    const hf = this.fl(x, z);
    this.hoverRing.position.set(hf.x, -0.1 + ly, hf.z);
    // A laje cheia das casas vazias acompanha o fantasma (`slotHex`); a força sobe e desce na `tick`.
    slotFocus.value.x = hf.x;
    slotFocus.value.y = hf.z;
    this.slotNearGoal = 1;
    this.hoverMat.color.set(check.valid ? '#ffffff' : '#ff5a4f');
    for (let i = 0; i < 6; i++) {
      const m = this.markers[i];
      const s = check.edgeState[i];
      const hs = check.heightState[i];
      m.visible = s === 1 || s === 3 || s === 4 || hs >= 2;
      if (!m.visible) continue;
      const [mx, mz] = edgeMid(i);
      this.markerLocal[i].set(mx * 0.93, 0.03, mz * 0.93);
      m.rotation.y = -(Math.PI / 6 + (Math.PI / 3) * i) + Math.PI / 2;
      (m.material as THREE.MeshBasicNodeMaterial).color.set(hs === 3 ? '#ff4a3d' : hs === 2 ? '#6fd0ff' : s === 1 ? '#ffffff' : s === 4 ? '#ffc83d' : '#ff4a3d');
    }
  }

  /**
   * Terra contínua: a vista da jogada do fantasma (de `Game.terraView`), ou null. Só é desenhada depois que o fantasma para na casa
   * (`GHOST_SETTLE_MS`, o mesmo atraso do campo do chão): uma varredura rápida do mouse não monta nada.
   */
  setTerraView(view: TerraView | null, q = 0, r = 0, rot = 0) {
    const same = this.traceWant && view && this.traceWant.q === q && this.traceWant.r === r && this.traceWant.rot === rot;
    if (same) return;
    if (this.traceShown) this.trace.hide();
    this.traceShown = false;
    this.traceWant = view ? { view, q, r, rot } : null;
  }

  /** Depuração (`window.__trace`): o fantasma da paisagem (quer, mostra, tempo parado) e o que a malha tem. */
  traceInfo() {
    return { want: !!this.traceWant, shown: this.traceShown, ghostOn: !!this.ghost?.group.visible, cell: this.ghostCell ? [this.ghostCell.q, this.ghostCell.r] : null, wantCell: this.traceWant ? [this.traceWant.q, this.traceWant.r] : null, settledMs: Math.round(performance.now() - this.ghostSince), err: this.traceErr, ticks: this.traceTicks, ...this.trace.stats };
  }

  /** Opção: o contorno do grupo de uma missão (de `Board.groupView`) no chão, por 8 s. */
  showQuestTrace(view: PatchView) {
    this.trace.showQuest(view, this.traceTint(), this.traceWorld());
  }

  /** O mundo visto pelas fitas: o deslocamento do desenho fluido, a altura do chão lida do mapa do chão (já com o fantasma) e a da casa. */
  private traceWorld(): TraceWorld {
    const out: [number, number] = [0, 0];
    const texel = (GROUND_EXTENT * 2) / GROUND_SIZE;
    return {
      warp: (x, z) => (this.warp ? this.warp.at(x, z, out) : [0, 0]),
      ground: (x, z) => {
        const u = Math.round((x + GROUND_EXTENT) / texel - 0.5), v = Math.round((z + GROUND_EXTENT) / texel - 0.5);
        if (u < 1 || v < 1 || u >= GROUND_SIZE - 1 || v >= GROUND_SIZE - 1) return NaN;
        // O maior dos vizinhos em cruz: a encosta sobe até um texel (0,1) de distância, e a fita não pode afundar nela.
        const i = v * GROUND_SIZE + u;
        let y = -Infinity;
        for (const k of [i, i - 1, i + 1, i - GROUND_SIZE, i + GROUND_SIZE]) {
          const h = THREE.DataUtils.fromHalfFloat(groundMap.relief[k]);
          if (h > y && h > -0.1) y = h;
        }
        return y === -Infinity ? THREE.DataUtils.fromHalfFloat(groundMap.relief[i]) : y;
      },
      levelAt: (x, z) => {
        const [q, r] = worldToHex(x, z);
        return this.heightOf(q, r);
      },
    };
  }

  private traceTint(): THREE.Color[] {
    return this.theme.terrainColors.slice(0, 4).map((c) => tc(c));
  }

  /** Cada quadro: monta a vista do fantasma quando ele parou, e anda o laço dourado e a peça que volta à pilha do pouso. */
  private traceTicks = 0;
  private stepTrace(dt: number) {
    this.traceTicks++;
    const w = this.traceWant;
    if (w && !this.traceShown && this.ghost?.group.visible && this.ghostCell && this.ghostCell.q === w.q && this.ghostCell.r === w.r && performance.now() - this.ghostSince >= World.GHOST_SETTLE_MS) {
      const c = hexToWorld(w.q, w.r);
      this.traceShown = true;
      try {
        const [fx, fz] = this.warp ? this.warp.at(c.x, c.z, [0, 0]) : [0, 0];
        const cx = c.x + fx, cz = c.z + fz;
        // O chão do mapa foi estampado na altura da casa; o fantasma está em `ghostTarget.y` (flutua e, com relevo por peça, tem o nível próprio).
        const float = Math.max(0, this.ghostTarget.y - this.heightOf(w.q, w.r));
        const INR = Math.sqrt(3) / 2;
        const tw = this.traceWorld();
        // O fantasma flutua sobre a casa: o contorno que passa por ela sobe junto (a borda do hexágono desce em suave).
        tw.lift = (x, z) => {
          let h = 0;
          for (let k = 0; k < 6; k++) h = Math.max(h, (x - cx) * Math.cos(Math.PI / 6 + (Math.PI / 3) * k) + (z - cz) * Math.sin(Math.PI / 6 + (Math.PI / 3) * k));
          return float * (1 - THREE.MathUtils.smoothstep(h, INR + 0.04, INR + 0.22));
        };
        this.trace.show(w.view, this.traceTint(), tw, c.x, c.z);
      } catch (e) {
        this.traceErr = String(e);
      }
    }
    const age = this.trace.busy ? this.trace.step(dt, this.traceTint(), this.traceWorld()) : null;
    this.stepLandFx(dt, age);
  }

  /** Depuração (`window.__pouso(idade)`): o pouso que fecha uma mancha na idade dada (s): laço, ondulação do chão e peça que sobe, sem esperar o relógio. */
  seekLand(age: number) {
    if (!this.trace.seek(age, this.traceTint(), this.traceWorld())) return false;
    const L = this.landFx;
    L.rippled = false;
    L.burst = false;
    L.t = -1;
    this.stepLandFx(0, age);
    if (L.burst) {
      L.t = Math.max(0, age - 0.9);
      this.stepLandFx(0, age);
    }
    const c = this.trace.fxCenter();
    if (c && age >= 0.45) {
      const [dx, dz] = this.traceWorld().warp(c.x, c.z);
      this.ripple(c.x + dx, c.z + dz, 1.3, age - 0.45);
    }
    return true;
  }

  /** O pouso que fecha uma mancha: o chão respira (a onda de sempre) quando o laço está na metade, e a peça sobe da mancha para a pilha. */
  private landFx = { rippled: false, burst: false, tile: null as THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicNodeMaterial> | null, t: -1, from: new THREE.Vector3() };
  private stepLandFx(dt: number, age: number | null) {
    const L = this.landFx;
    const c = age !== null ? this.trace.fxCenter() : null;
    if (age !== null && c) {
      const tw = this.traceWorld();
      const [dx, dz] = tw.warp(c.x, c.z);
      if (!L.rippled && age >= 0.45) {
        L.rippled = true;
        this.ripple(c.x + dx, c.z + dz, 1.3);
      }
      if (!L.burst && age >= 0.9) {
        L.burst = true;
        this.burst(c.x + dx, c.z + dz, 'sparkle', 28, 0.2);
        let y = tw.ground(c.x + dx, c.z + dz);
        if (!(y > -0.1)) y = tw.levelAt(c.x, c.z);
        L.from.set(c.x + dx, y + 0.2, c.z + dz);
        L.t = 0;
        if (!L.tile) {
          const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
          L.tile = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 6).rotateY(Math.PI / 6), m);
          L.tile.renderOrder = 4;
          L.tile.frustumCulled = false;
          this.scene.add(L.tile);
        }
        L.tile.material.color.set('#ffcf5a').lerp(tc(this.theme.sparkle), 0.25).multiplyScalar(0.8);
      }
    } else if (age === null && (L.rippled || L.burst)) {
      L.rippled = false;
      L.burst = false;
    }
    const tile = L.tile;
    if (!tile) return;
    if (L.t < 0) {
      tile.visible = false;
      return;
    }
    L.t += dt;
    const D = 1.6;
    const u = L.t / D;
    if (u >= 1) {
      L.t = -1;
      tile.visible = false;
      return;
    }
    // Sobe da mancha e vai para o canto da tela onde fica a pilha (o ponto sai da câmera, então vale no jogo e no vídeo).
    const up = 1 - Math.pow(1 - Math.min(1, u / 0.3), 3);
    const fly = THREE.MathUtils.smoothstep(u, 0.3, 1);
    const top = tmpTop.copy(L.from);
    top.y += 1.4 * up;
    const goal = tmpGoal.set(0.74, -0.62, 0.5).unproject(this.camera).sub(this.camera.position).normalize().multiplyScalar(this.rig.eye * 0.85).add(this.camera.position);
    tile.position.lerpVectors(top, goal, fly);
    tile.position.y += Math.sin(fly * Math.PI) * 0.6;
    tile.scale.setScalar(1 - 0.7 * fly);
    tile.rotation.y = fly * 2.2;
    tile.visible = true;
    tile.material.opacity = 0.9 * (1 - THREE.MathUtils.smoothstep(u, 0.82, 1));
  }

  /** Terra contínua: o laço dourado corre pelo contorno das manchas que a jogada fechou, o chão respira e uma peça sobe para a pilha. */
  private landClosed(views: readonly PatchView[]) {
    if (!views.length || this.reducedMotion) return;
    this.landFx.rippled = false;
    this.landFx.burst = false;
    this.landFx.t = -1;
    // Espera a peça cair (o campo dela ainda não está no mapa do chão) para o laço acompanhar o chão de verdade.
    this.trace.play(views, 0.5);
  }

  /** A candidata e as peças afetadas pela mesma jogada hipotética, já com as manchas da Terra e as emendas dos rios. */
  private landscapePreview(board: Board, def: TileDef, q: number, r: number, rot: number) {
    const after = board.clone();
    const placed = after.placeRaw(q, r, def, rot);
    const living = this.vivaOn ? livingPreview(after, placed, this.stageMap()) : null;
    const grow = living?.grown ?? new Set<number>();
    for (const p of this.channelNeighbors(placed, after)) {
      const before = this.widthsAt(p.q, p.r, p.def, p.rot, board);
      const next = this.widthsAt(p.q, p.r, p.def, p.rot, after);
      if (next.some((width, side) => width !== before[side])) grow.add(p.key);
    }
    const rise = new Set<number>();
    if (this.hillsOn) for (const [dq, dr] of DIRS) {
      const p = board.get(q + dq, r + dr);
      // Retirar a faixa lateral ou mudar a largura de um canal, por si só, não é elevar a vizinha.
      if (p && hillSignature(this.hillFor(p.def, p, after).hill) !== hillSignature(this.hillFor(p.def, p, board).hill)) rise.add(p.key);
    }
    const cells = [...new Set([...rise, ...grow])].map((key) => ({ p: board.tiles.get(key)!, rise: rise.has(key), grow: grow.has(key) }));
    return { cells, stages: living?.stages, info: { rise: rise.size, grow: grow.size, both: rise.size + grow.size - cells.length } };
  }

  /**
   * Uma mancha de luz por casa: dourada quando sobe, verde quando cresce e verde com borda dourada quando faz os dois.
   * A mancha acompanha o chão; casas e árvores ficam na frente dela.
   */
  private neighborGlow(cells: { p: Placed; rise: boolean; grow: boolean }[]): THREE.BufferGeometry {
    const RINGS = 6, SEG = 28;
    const pos: number[] = [], col: number[] = [], alpha: number[] = [], idx: number[] = [];
    const up = new THREE.Color('#ffd36b'), gr = new THREE.Color('#9be37a'), blend = new THREE.Color();
    for (const { p, rise, grow } of cells) {
      const o = hexToWorld(p.q, p.r);
      const base = pos.length / 3;
      const phase = ((p.q * 7 + p.r * 13) % 11) * 0.6;
      for (let k = 0; k <= RINGS; k++) {
        const t = k / RINGS;
        const c = rise && grow ? blend.copy(gr).lerp(up, THREE.MathUtils.smoothstep(t, 0.32, 0.68)) : rise ? up : gr;
        for (let sg = 0; sg < (k === 0 ? 1 : SEG); sg++) {
          const a = (sg / SEG) * Math.PI * 2;
          // Borda de "mancha": o raio oscila de leve com o ângulo, sem virar o hexágono da casa.
          const R = 0.76 * (1 + 0.07 * Math.sin(3 * a + phase) + 0.04 * Math.sin(5 * a + phase * 1.7));
          const rr = (k / RINGS) * R;
          const ux = o.x + Math.cos(a) * rr, uz = o.z + Math.sin(a) * rr;
          const f = this.fl(ux, uz);
          pos.push(f.x, this.heightOf(p.q, p.r) + this.riseAt(f.x, f.z) + 0.07, f.z);
          col.push(c.r, c.g, c.b);
          alpha.push(0.8 * (1 - THREE.MathUtils.smoothstep(t, 0.4, 1)));
        }
      }
      const ring = (k: number) => (k === 0 ? base : base + 1 + (k - 1) * SEG);
      for (let sg = 0; sg < SEG; sg++) {
        const n = (sg + 1) % SEG;
        idx.push(ring(0), ring(1) + sg, ring(1) + n);
        for (let k = 1; k < RINGS; k++) idx.push(ring(k) + sg, ring(k + 1) + sg, ring(k + 1) + n, ring(k) + sg, ring(k + 1) + n, ring(k) + n);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('alpha', new THREE.Float32BufferAttribute(alpha, 1));
    g.setIndex(idx);
    return g;
  }

  private hideNeighbors() {
    this.nbShown = false;
    this.nbMesh.visible = false;
    this.nbInfo = { rise: 0, grow: 0, both: 0 };
  }

  /** Uma vez por jogada estabilizada, completa o fantasma e monta o realce das peças que mudam. */
  private stepNeighbors(dt: number) {
    const w = this.nbWant;
    if (!w || w.board !== this.board || w.n !== w.board.list.length || !this.ghost?.group.visible) {
      if (this.nbShown) this.hideNeighbors();
      return;
    }
    if (!this.nbShown) {
      if (performance.now() - this.ghostSince < World.GHOST_SETTLE_MS) return;
      const { q, r, rot } = w;
      // Testes de render também conseguem posicionar um fantasma sobre uma peça já posta.
      if (w.board.get(q, r)) return;
      const { cells, stages, info } = this.landscapePreview(w.board, w.def, q, r, rot);
      this.nbShown = true;
      if (stages && stageSig(stages) !== stageSig(this.stagesAt(w.def, w))) {
        w.stages = stages;
        this.setGhost(w.def, rot, w.angle, q, r, w.check);
      }
      if (cells.length) {
        this.nbMesh.geometry.dispose();
        this.nbMesh.geometry = this.neighborGlow(cells.slice(0, 24));
      }
      this.nbInfo = info;
    }
    this.nbMesh.visible = (this.nbInfo.rise > 0 || this.nbInfo.grow > 0) && this.showSlots;
    this.nbT += dt;
    this.nbPulse.value = 0.85 + 0.15 * Math.sin(this.nbT * 2.2);
  }

  clearGhost() {
    this.preview.clearFieldPose();
    this.nbWant = null;
    this.hideNeighbors();
    this.setTerraView(null);
    if (this.ghost) this.ghost.group.visible = false;
    this.hoverRing.visible = false;
    this.slotNearGoal = 0;
    for (const m of this.markers) m.visible = false;
  }

  dropGhost() {
    this.preview.clearFieldPose();
    this.nbWant = null;
    this.hideNeighbors();
    this.setTerraView(null);
    this.ghost?.dispose();
    this.ghost = null;
    this.ghostKey = '';
    this.clearGhostCache();
    this.ghostCell = null;
  }

  /** Fantasmas já montados por casa e giro, os mais recentes por último. */
  private ghostCache = new Map<string, LiveTile>();
  private ghostCacheDef: TileDef | null = null;
  private static readonly GHOST_CACHE = 8;
  private clearGhostCache() {
    for (const g of this.ghostCache.values()) g.dispose();
    this.ghostCache.clear();
    this.ghostCacheDef = null;
  }
  /** O fantasma que saiu de cena vai para o guardado (escondido) se é da mesma peça; de outra peça, ele e os guardados são descartados. */
  private stashGhost(old: LiveTile, key: string, def: TileDef) {
    if (!this.ghostUsesPose(def) || old.def !== def) {
      old.dispose();
      if (this.ghostCacheDef !== def) this.clearGhostCache();
      this.ghostCacheDef = def;
      return;
    }
    this.ghostCacheDef = def;
    old.group.visible = false;
    this.ghostCache.set(key, old);
    if (this.ghostCache.size > World.GHOST_CACHE) {
      const first = this.ghostCache.keys().next().value!;
      this.ghostCache.get(first)!.dispose();
      this.ghostCache.delete(first);
    }
  }

  // ---------------------------------------------------------------- efeitos

  /** Anel dourado que sai das bordas da peça e se apaga; acima de 1 a cor alimenta o bloom. */
  halo(x: number, z: number, strength = 1) {
    if (this.reducedMotion) return;
    let h = this.halos.find((o) => !o.mesh.visible);
    if (!h) {
      if (this.halos.length >= 6) h = this.halos[0];
      else {
        const geo = this.halos[0]?.mesh.geometry ?? new THREE.RingGeometry(0.93, 1.0, 6, 1).rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = 2;
        this.scene.add(mesh);
        h = { mesh, t: 0, dur: 1, grow: 1 };
        this.halos.push(h);
      }
    }
    h.mesh.material.color.copy(tc(this.theme.sparkle)).multiplyScalar(1.1 + strength * 0.4);
    h.mesh.position.set(x, 0.06 + this.heightAt(x, z), z);
    h.mesh.visible = true;
    h.t = 0;
    h.dur = 0.8 + strength * 0.35;
    h.grow = 0.35 + strength * 0.4;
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
    this.moveFx(res);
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

  private moveFx(res: PlaceResult) {
    const { x, z } = hexToWorld(res.placed.q, res.placed.r);
    this.seamFx(res.placed);
    if (this.board && this.harbors && !this.reducedMotion) {
      for (const port of res.deliveries) this.harbors.depart(this.board, port, (q, r) => {
        const key = hkey(q, r);
        if (this.hillQueue.includes(key)) return undefined;
        const slot = this.waterSlots.get(key);
        return slot?.chunk.freightWater(slot.start, slot.count, true);
      }, (x, z) => this.fl(x, z));
    }
    // Encaixe perfeito (R11): o brilho e o anel crescem com as vizinhas (2 = o de sempre); com as 6, o bando de pássaros.
    if (res.perfect) {
      const n = Math.max(2, Math.min(6, res.neighbors));
      this.burst(x, z, 'sparkle', 14 + 6 * n);
      this.halo(x, z, 1 + 0.15 * (n - 2));
      if (n === 6 && !this.reducedMotion) this.flushBirds(x, z);
    }
    if (res.placed.eraMark !== undefined) {
      this.burst(x, z, 'sparkle', 30, 0.3);
      this.halo(x, z, 1.5);
    }
    for (const t of res.closed) {
      const w = hexToWorld(t.q, t.r);
      this.burst(w.x, w.z, 'sparkle', 16);
    }
    for (const q of res.questsDone) {
      const w = hexToWorld(q.anchor.q, q.anchor.r);
      this.burst(w.x, w.z, 'sparkle', 40);
    }
    if (res.site) this.burst(x, z, 'sparkle', 46);
    // Águas que descem: a nascente brilha ao nascer; ao chegar ao mar, o anel dourado e o bando de pássaros (a mesma festa das eras).
    if (res.water?.spring) this.burst(x, z, 'sparkle', 20, 0.05);
    if (res.water && res.water.seas > 0) {
      this.burst(x, z, 'sparkle', 60);
      if (!this.reducedMotion) {
        this.halo(x, z, 2);
        this.flushBirds(x, z);
      }
    }
    // Terra contínua: a mancha que a jogada fechou (o laço dourado, o chão que respira, a peça que volta).
    if (res.terra?.closedPatches) this.landClosed(res.terra.closedViews());
    if (res.eraUp !== null) {
      this.eraUp(res.eraUp);
      if (!this.reducedMotion) {
        this.ripple(x, z, 2.2);
        this.burst(x, z, 'sparkle', 60);
        this.halo(x, z, 2);
        this.flushBirds(x, z);
      }
    }
  }

  /**
   * O que o encaixe juntou: cada borda que casou com a vizinha acende como um fio de luz ao longo da emenda (a água na cor da
   * água, o resto no brilho do tema), com faíscas por cima. Sem malha nova por jogada: até 6 fios reaproveitados. `?realce=0` desliga.
   */
  private seamFx(p: Placed) {
    if (!this.board || seamOff) return;
    const c = hexToWorld(p.q, p.r);
    for (let i = 0; i < 6; i++) {
      const [dq, dr] = DIRS[i];
      const nb = this.board.get(p.q + dq, p.r + dr);
      if (!nb || nb.edges[opposite(i)] !== p.edges[i]) continue;
      const n = hexToWorld(nb.q, nb.r);
      const mx = (c.x + n.x) / 2, mz = (c.z + n.z) / 2;
      // A emenda é perpendicular à reta entre os centros.
      const ax = -(n.z - c.z), az = n.x - c.x, al = Math.hypot(ax, az) || 1;
      let s = this.seamGlows.find((o) => !o.mesh.visible);
      if (!s) {
        if (this.seamGlows.length >= 6) s = this.seamGlows[0];
        else {
          // Cada fio tem a sua malha (8 trechos): os vértices vão para o chão de verdade da emenda, que sobe e desce com as Encostas.
          const geo = new THREE.PlaneGeometry(HEX_R * 0.9, 0.06, 8, 1).rotateX(-Math.PI / 2);
          geo.userData.base = (geo.attributes.position.array as Float32Array).slice();
          const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.renderOrder = 2;
          this.scene.add(mesh);
          s = { mesh, t: 0 };
          this.seamGlows.push(s);
        }
      }
      const water = p.edges[i] === T.Water;
      s.mesh.material.color.copy(water ? this.waterColor.clone().lerp(WHITE_C, 0.55) : tc(this.theme.sparkle)).multiplyScalar(water ? 1.2 : 1.5);
      s.mesh.material.opacity = 0;
      const pos = s.mesh.geometry.attributes.position as THREE.BufferAttribute, base = s.mesh.geometry.userData.base as Float32Array;
      const ux = ax / al, uz = az / al;
      for (let v = 0; v < pos.count; v++) {
        const along = base[v * 3], across = base[v * 3 + 2];
        const wx = mx + ux * along - uz * across, wz = mz + uz * along + ux * across;
        pos.setXYZ(v, wx, this.heightAt(wx, wz) + this.riseAt(wx, wz) + 0.035, wz);
      }
      pos.needsUpdate = true;
      s.mesh.geometry.computeBoundingSphere();
      s.mesh.visible = true;
      s.t = 0;
      for (let k = -1; k <= 1; k++) {
        const t = k * HEX_R * 0.3;
        const px = mx + (ax / al) * t, pz = mz + (az / al) * t;
        if (!this.reducedMotion) this.sprites.sparkle(px, pz, tc(this.theme.sparkle), 2, this.heightAt(px, pz) + this.riseAt(px, pz) + 0.05);
      }
    }
  }

  /** Bando de pássaros que levanta voo do lugar (marcos da partida). */
  flushBirds(x: number, z: number) {
    if (this.reducedMotion) return;
    this.life.flush(x, z);
  }

  /**
   * Pouso perto da mata (4 bordas de mata ou mais, na peça e nas vizinhas): metade das vezes um bando pequeno levanta com o baque.
   * A vez sai da semente da peça (a mesma jogada, o mesmo bando). Não soma com a festa que já solta o bando grande.
   */
  private landBirds(p: Placed, res?: PlaceResult) {
    if (!this.board || this.reducedMotion) return;
    if (res && ((res.perfect && res.neighbors >= 6) || res.eraUp !== null || (res.water?.seas ?? 0) > 0)) return;
    if (Math.imul(p.def.seed ^ 0x2c1b3c6d, 0x9e3779b1) >>> 31) return;
    let forest = p.edges.filter((e) => e === T.Forest).length;
    for (const [dq, dr] of DIRS) forest += this.board.get(p.q + dq, p.r + dr)?.edges.filter((e) => e === T.Forest).length ?? 0;
    if (forest < 4) return;
    const { x, z } = hexToWorld(p.q, p.r);
    this.life.flush(x, z, false, 5);
  }

  /** Nascentes: um brilho que sobe da poça de tempos em tempos (pelo `dt` do mundo, então a foto congela e o vídeo repete). */
  private springClock = 0;
  private stepSprings(dt: number) {
    if (!this.board?.rules.springs) return;
    this.springClock += dt;
    if (this.springClock < 0.9) return;
    this.springClock = 0;
    for (const p of this.board.list) {
      if (!p.spring) continue;
      const { x, z } = hexToWorld(p.q, p.r);
      this.burst(x, z, 'sparkle', 2, 0.04);
    }
  }

  private stepHalos(dt: number) {
    for (const s of this.seamGlows) {
      if (!s.mesh.visible) continue;
      s.t += dt;
      // Acende rápido (0,15 s) e apaga devagar até 1,3 s.
      const u = s.t;
      s.mesh.material.opacity = u < 0.15 ? u / 0.15 : Math.max(0, 1 - (u - 0.15) / 1.15) ** 2;
      if (u >= 1.3) s.mesh.visible = false;
    }
    for (const h of this.halos) {
      if (!h.mesh.visible) continue;
      h.t += dt;
      const u = Math.min(1, h.t / h.dur);
      const e = 1 - Math.pow(1 - u, 3);
      h.mesh.scale.setScalar(1 + e * h.grow);
      h.mesh.material.opacity = (1 - u) * (1 - u);
      if (u >= 1) h.mesh.visible = false;
    }
  }

  burst(x: number, z: number, kind: 'dust' | 'sparkle', n: number, y = 0, lift = 0) {
    const h = this.heightAt(x, z) + lift;
    if (kind === 'dust') this.sprites.dust(x, z, tc(this.theme.smoke), n, h);
    else this.sprites.sparkle(x, z, tc(this.theme.sparkle), n, y + h);
  }

  private smokeCursor = 0;

  /** Névoa no pé das quedas à vista: 2 a 4 bolas vivas por queda, sorteadas pelo `dt` do mundo (parado no modo foto). */
  private spawnMist(dt: number) {
    const spots = this.falls.spots;
    if (!spots.length || dt <= 0 || this.rig.dist > 24) return;
    const tx = this.rig.target.x, tz = this.rig.target.z;
    const reach = this.rig.dist * 1.2 + 3;
    const f0 = this.theme.relief?.fall;
    const col = tc(f0?.mist ?? f0?.foam ?? '#f4f9ff');
    for (const f of spots) {
      if (this.sprites.count > 380) return;
      if (Math.abs(f.x - tx) > reach || Math.abs(f.z - tz) > reach) continue;
      if (Math.random() >= dt * 1.8) continue;
      // Casa vizinha vazia: a queda segue até o mar (ou o vazio); com a peça baixa assentada, a névoa sobe da água dela.
      const [nq, nr] = worldToHex(f.x + f.nx * 0.5, f.z + f.nz * 0.5);
      const y = this.board?.tiles.has(hkey(nq, nr)) ? f.y + WATER_Y - f.drop : -TILE_T - 0.1;
      this.sprites.mist(f.x + f.nx * FALL_D, y + 0.012, f.z + f.nz * FALL_D, f.nx, f.nz, col);
    }
  }

  /** Distância (no plano) de (x, z) à cachoeira mais próxima; Infinity se o mapa não tem nenhuma. */
  nearestFall(x: number, z: number): number {
    let best = Infinity;
    for (const f of this.falls.spots) best = Math.min(best, Math.hypot(f.x + f.nx * FALL_D * 0.5 - x, f.z + f.nz * FALL_D * 0.5 - z));
    return best;
  }

  private spawnSmoke(dt: number) {
    const n = this.chimneys.length / 4;
    if (!n || this.sprites.count > 380) return;
    const winter = seasonIndex(U.season.value) === 3;
    this.smokeClock += dt * Math.min(n * (winter ? 0.8 : 0.25), winter ? 14 : 7);
    const tx = this.rig.target.x, tz = this.rig.target.z;
    const view = this.rig.dist * 1.1;
    const puff = (i: number) => {
      const x = this.chimneys[i], y = this.chimneys[i + 1] * (this.lib.chimScale[this.chimneys[i + 3]] ?? 1), z = this.chimneys[i + 2];
      if (Math.abs(x - tx) > view || Math.abs(z - tz) > view) return false;
      this.sprites.smoke(x, y, z, tc(this.theme.smoke), U.wind.value);
      return true;
    };
    while (this.smokeClock > 1 && this.sprites.count <= 380) {
      this.smokeClock -= 1;
      if (winter) {
        // Cada chaminé à vista solta fumaça na sua vez.
        for (let k = 0; k < n && this.sprites.count <= 380; k++) if (puff((this.smokeCursor++ % n) * 4)) break;
      } else {
        for (let tries = 0; tries < 6; tries++) if (puff(Math.floor(Math.random() * n) * 4)) break;
      }
    }
  }

  // ---------------------------------------------------------------- utilidades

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
    for (let l = this.flatDraw ? 0 : this.reliefMax; l >= 0; l--) {
      this.pickPlane.constant = -l * LEVEL_STEP;
      const hit = this.ray.ray.intersectPlane(this.pickPlane, this.groundHit);
      if (!hit) continue;
      const [wx, wz] = this.warp ? this.warp.inverse(hit.x, hit.z) : [hit.x, hit.z];
      const [q, r] = worldToHex(wx, wz);
      if (l === 0) return [q, r];
      if (this.pieceRelief) {
        if (this.board?.get(q, r) ? this.topOf(q, r) >= l : l <= this.handLevel) return [q, r];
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
  decoPos(prefix: string, i: number): { x: number; z: number; key: string } | null {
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
        return { x: e[(i - n) * 16 + 12], z: e[(i - n) * 16 + 14], key };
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
        const geo = this.lib.lodGeo(base, this.farTrees || this.miniPools.has(p) ? 2 : 1);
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
    if (this.seasonPin === null && seasonFading(this.seasonFade)) return 'estação';
    if (this.centerAnim >= 0) return 'era';
    if (U.eraWave.value.w > 0 && this.time - U.eraWave.value.z < 8) return 'onda de era';
    if (this.rig.moving(this.focusGoalY)) return 'câmera';
    const g = this.ghost?.group;
    if (g?.visible && (Math.hypot(this.ghostTarget.x - g.position.x, this.ghostTarget.z - g.position.z) > 2e-3 || Math.abs(this.ghostVel.x) + Math.abs(this.ghostVel.y) > 0.02)) return 'fantasma';
    const a = this.sky, b = this.skyTarget;
    if (a && b && (Math.abs(a.night - b.night) > 1e-3 || Math.abs(a.sunI - b.sunI) > 1e-3 || a.sunDir.distanceToSquared(b.sunDir) > 1e-6 || Math.abs(a.haze - b.haze) > 1e-3)) return 'hora';
    return Math.abs(this.voidU.radius.value - this.voidGoal) > 1e-2 ? 'vazio' : '';
  }

  // ---------------------------------------------------------------- tempo de GPU

  /** Ligado só com `?bench`/`?gpu` (o renderizador nasce com trackTimestamp); sem suporte da placa, fica desligado. */
  gpuOn = false;
  private gpuBusy = false;
  private gpuLastFrame = -1;
  /** Média móvel do tempo de GPU por quadro (ms), para o `?debug`; 0 sem medidor. */
  gpuAvg = 0;
  /** Soma dos passes de cada quadro resolvido, em ms. */
  private gpuFrames: number[] = [];
  /** Por tipo de passe (contexto de desenho): rótulo e a duração em cada quadro resolvido. */
  private gpuPasses = new Map<number, { label: string; ms: number[] }>();
  private gpuLabels = new Map<number, string>();

  private initGpuTimer() {
    const b = this.renderer.backend as unknown as { trackTimestamp?: boolean };
    if (!b.trackTimestamp) return;
    this.gpuOn = true;
    // Rótulo de cada passe (contexto de desenho): o que se desenha e em que alvo. O uid do passe é `r:<chamada>:<contexto>:f<quadro>`.
    const insp = this.renderer.inspector as unknown as { beginRender: (uid: string, scene: THREE.Object3D, camera: THREE.Camera, rt: unknown) => void };
    const orig = insp.beginRender.bind(insp);
    insp.beginRender = (uid, scene, camera, rt) => {
      orig(uid, scene, camera, rt);
      const id = Number(uid.split(':')[2]);
      if (this.gpuLabels.has(id)) return;
      const t = rt as { width: number; height: number; textures?: unknown[]; samples?: number } | null;
      const mesh = scene as THREE.Mesh;
      const what = scene === this.scene ? ((camera as THREE.OrthographicCamera).isOrthographicCamera ? 'sombra' : 'cena') : scene === this.cloudScene ? 'nuvens' : mesh.isMesh ? ((mesh.material as THREE.Material).name || (mesh.material as THREE.Material).type) : scene.type;
      this.gpuLabels.set(id, `${what} ${t ? `${t.width}x${t.height}` : 'tela'}${t && t.textures && t.textures.length > 1 ? ` mrt${t.textures.length}` : ''}${t?.samples ? ` x${t.samples}` : ''}`);
    };
  }

  /** Pede ao renderizador o tempo dos passes dos quadros enviados (um pedido por vez); cada pedido cobre vários quadros. */
  private pollGpu() {
    if (this.gpuBusy) return;
    this.gpuBusy = true;
    const pool = (this.renderer.backend as unknown as { timestampQueryPool?: Record<string, { timestamps: Map<string, number> } | undefined> }).timestampQueryPool?.render;
    this.renderer.resolveTimestampsAsync('render').then(
      () => {
        // Os uids são `r:<chamada>:<contexto>:f<quadro>`: agrupa por quadro e, dentro dele, soma por contexto.
        const frames = new Map<number, Map<number, number>>();
        for (const [uid, d] of pool?.timestamps ?? []) {
          const [, , id, f] = uid.split(':');
          const fr = Number(f.slice(1));
          let per = frames.get(fr);
          if (!per) frames.set(fr, (per = new Map()));
          per.set(Number(id), (per.get(Number(id)) ?? 0) + d);
        }
        for (const [fr, per] of frames) {
          if (fr <= this.gpuLastFrame) continue;
          this.gpuLastFrame = fr;
          let total = 0;
          for (const [id, d] of per) {
            total += d;
            let p = this.gpuPasses.get(id);
            if (!p) this.gpuPasses.set(id, (p = { label: this.gpuLabels.get(id) ?? String(id), ms: [] }));
            p.ms.push(d);
          }
          this.gpuFrames.push(total);
          this.gpuAvg = this.gpuAvg ? this.gpuAvg + (total - this.gpuAvg) * 0.1 : total;
        }
        if (this.gpuFrames.length > 4000) {
          this.gpuFrames.splice(0, 2000);
          for (const p of this.gpuPasses.values()) p.ms.splice(0, 2000);
        }
      },
      () => {},
    ).finally(() => (this.gpuBusy = false));
  }

  /** Tempo de GPU dos quadros resolvidos desde `gpuTake()` (ms por quadro, soma dos passes) e por passe; zera o acúmulo. */
  gpuTake(): { frames: number[]; passes: { label: string; ms: number[] }[] } {
    const out = { frames: this.gpuFrames, passes: [...this.gpuPasses.values()] };
    this.gpuFrames = [];
    this.gpuPasses = new Map();
    return out;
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
    return { calls: info.render.drawCalls, triangles: info.render.triangles, chunks: this.chunks.size, pools: this.pools.size, instances: inst, groundTris: tris, life: this.life.counts(), eggSky: this.eggSky.k, backend: this.backend, shadowDraws: shadowCount.draws, shadowPasses: shadowCount.passes, range: this.range.stats() };
  }

  setPreview(def: TileDef | null, angle: number, stack: number) {
    // Relevo por peça: a pilha mostra o relevo da peça da vez (setores em degraus acima do menor, sem vizinhas).
    let levels: BuildOpts['levels'];
    this.handLevel = 0;
    if (def && this.pieceRelief && !this.flatDraw) {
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
    // Qualquer outro valor filtra pelo prefixo da chave (`?gallery=wonder:`, `?gallery=gate`, `?gallery=egg:`), maiores.
    const keys = [...this.lib.geos.keys()].filter((k) => !k.startsWith('roof:') && (only !== 'casas' || k.startsWith('wall:')) && (!only || only === 'casas' || k.startsWith(only)));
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
        const mesh = new THREE.InstancedMesh(instGeometry(gg, 1, hue ? new Float32Array(new THREE.Color(hue).toArray()) : undefined), this.lib.material(kk), 1);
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
    const s = this.sky;
    FX.ambient.value.copy(s.hemiSky).multiplyScalar(0.45 * s.hemiI).add(tmpColor.copy(s.sun).multiplyScalar(0.3 * s.sunI));
  }

  /** Onda que corre pelo chão em volta da peça que acabou de assentar. */
  ripple(x: number, z: number, strength = 1, age = 0) {
    U.ripple.value.set(x, z, this.time - age, strength);
  }

  tick(realDt: number) {
    this.ticks++;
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
    U.gust.value = this.theme?.atmos?.wind ?? 1;
    U.landSway.value = landing !== 'base' && !this.reducedMotion ? 1 : 0;
    this.applySeason(false, dt);
    // Veleiros ao largo (brisa): só no mar aberto, sem a cordilheira em volta (as cordas cruzariam a serra).
    const sea = this.life.sea;
    sea.on = this.brisa && this.theme?.surround === 'mar' && !this.theme.relief?.range;
    if (sea.on) {
      sea.y = this.voidMesh.position.y;
      sea.r = this.voidGoal;
      sea.wx = U.wind.value.x;
      sea.wz = U.wind.value.y;
    }
    this.stepWeather(dt);
    if (this.sluiceFx.length) this.tickSluiceFx(dt);
    if (this.ascentWait.length) this.tickAscents(dt);
    this.stepSky(realDt);
    this.voidU.radius.value += (this.voidGoal - this.voidU.radius.value) * Math.min(1, realDt / 1.2);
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
    slotFocus.value.z += (this.slotNearGoal - slotFocus.value.z) * (1 - Math.exp(-realDt * 9));
    this.rig.snap = this.reducedMotion;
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
    this.stepNeighbors(dt);
    this.restamp();
    this.stepTrace(dt);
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
    this.auroraDome.visible = this.quality !== 'low' && U.aurora.value > 0.01;
    this.auroraDome.position.copy(this.camera.position);
    this.stepEggSky(dt);
    // As nuvens aparecem quando a câmera sobe bem acima delas (não no nível Baixo).
    // Vistas de cima: com a câmera inclinada até perto delas, as nuvens somem.
    const cloudHigh = THREE.MathUtils.smoothstep(this.camera.position.y, CLOUD_TOP + 1.5, CLOUD_TOP + 4);
    // Com a base de maquete não há nuvens: a ilha está sobre uma mesa.
    CL.fade.value = this.quality === 'low' || this.mini.base ? 0 : THREE.MathUtils.smoothstep(this.rig.dist, 20, 28) * cloudHigh;
    CL.focus.value.set(this.rig.target.x, this.rig.target.z, this.rig.dist);
    const surround = this.theme.surround;
    this.clouds.update(dt, this.camera, this.rig.target, this.rig.dist, this.isle, this.boardCells, surround === 'areia' || surround === 'chapada');

    // Foco da profundidade de campo: o ponto que a câmera olha.
    P.focus.value = eye;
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
    // Com cascatas (Ultra e Cinema) vale a mesma regra, com limiares mais finos: o mapa é de 4096
    // sobre um recorte pequeno. O sol se mover mais de ~0,4°, a câmera andar ou girar, uma peça
    // assentar (shadowClock forçado) ou passarem 0,25 s (árvores ao vento, barcos, moinhos) refaz.
    const cam = this.camera;
    let csmDue = false;
    if (this.csm) {
      const lit = this.csm.lights;
      if (lit.length && !this.csmGated) {
        // As cascatas nascem como cópia da sombra do sol (autoUpdate ligado) e desenham no
        // primeiro quadro; depois disso só quando pedimos.
        this.csmGated = true;
        csmDue = true;
      }
      if (this.csmGated) {
        // O mapa próprio do sol não é lido com cascatas: não há motivo para redesenhá-lo.
        this.sun.shadow.autoUpdate = false;
        for (const l of lit) l.shadow!.autoUpdate = false;
      }
      csmDue ||= this.shadowClock >= 0.25
        || sd.dot(this.csmSun) < 0.99998
        || cam.position.distanceToSquared(this.csmCamPos) > 0.0225
        || cam.quaternion.angleTo(this.csmCamQuat) > 0.006;
    }
    const shadowDue = this.csm ? csmDue
      : this.shadowClock >= 0.25
        || Math.hypot(tx - this.shadowAt.x, tz - this.shadowAt.y) > 0.35
        || Math.abs(ext - this.shadowDist) > 0.38;
    if (shadowDue) {
      this.shadowAt.set(tx, tz);
      this.shadowDist = ext;
      this.shadowClock = 0;
      if (!this.csm) this.sun.shadow.needsUpdate = true;
      else {
        for (const l of this.csm.lights) l.shadow!.needsUpdate = true;
        this.csmSun.copy(sd);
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
        if (this.csm.maxFar !== far && this.csm.camera) {
          this.csm.maxFar = far;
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

    // Fantasma: flutua e gira suavemente até a orientação escolhida.
    if (this.ghost && this.ghost.group.visible) {
      const g = this.ghost.group;
      const k = 1 - Math.exp(-realDt * 16);
      g.position.x += (this.ghostTarget.x - g.position.x) * k;
      g.position.z += (this.ghostTarget.z - g.position.z) * k;
      const bob = this.reducedMotion ? 0 : Math.sin(this.time * 2.4) * 0.025;
      g.position.y += (this.ghostTarget.y + bob - g.position.y) * k;
      const inner = this.ghost.inner;
      inner.rotation.y += (-this.ghostAngle - inner.rotation.y) * (1 - Math.exp(-realDt * 18));
      // Inclina na direção em que desliza, como uma bandeja carregada.
      const kv = 1 - Math.exp(-realDt * 10);
      this.ghostVel.x += ((g.position.x - this.ghostPrev.x) / Math.max(realDt, 1e-3) - this.ghostVel.x) * kv;
      this.ghostVel.y += ((g.position.z - this.ghostPrev.z) / Math.max(realDt, 1e-3) - this.ghostVel.y) * kv;
      this.ghostPrev.copy(g.position);
      const lean = this.reducedMotion ? 0 : 0.035;
      g.rotation.x = THREE.MathUtils.clamp(this.ghostVel.y * lean, -0.22, 0.22);
      g.rotation.z = THREE.MathUtils.clamp(-this.ghostVel.x * lean, -0.22, 0.22);
      for (let i = 0; i < 6; i++) if (this.markers[i].visible) this.markers[i].position.copy(g.position).add(this.markerLocal[i]);
      // De perto o anel é um fio discreto; de longe ele fica fino na tela e volta a ser a marca de onde a peça cai.
      this.hoverMat.opacity = (HOVER_OPACITY + (HOVER_FAR - HOVER_OPACITY) * THREE.MathUtils.smoothstep(this.rig.dist, 10, 24)) * (1 - HOVER_LIGHT_CUT * this.hoverLight);
    }

    this.stepHalos(dt);
    this.stepSprings(dt);
    this.stepCenter(dt);
    this.stepWonder(dt);

    // Peças caindo (a curva está em `landing.ts`).
    const still: Drop[] = [];
    const contactT = contactAt(landing, this.reducedMotion);
    for (const d of this.drops) {
      d.t += dt;
      const g = d.live.group;
      // A inclinação do fantasma se desfaz na queda.
      g.rotation.x *= Math.exp(-dt * 14);
      g.rotation.z *= Math.exp(-dt * 14);
      const pose = landingPose(d.t, d.y0 - d.ly, landing, this.reducedMotion);
      g.position.y = d.ly + pose.dy;
      g.scale.set(pose.sxz, pose.sy, pose.sxz);
      if (d.t >= contactT) {
        const tt = d.t - contactT;
        if (!d.landed) {
          d.landed = true;
          // A onda das vizinhas (A11) e a do chão nascem com a idade que o contato já tem neste quadro: som, poeira e ondas batem juntos.
          this.startWave(d.placed, this.time - tt);
          this.ripple(g.position.x, g.position.z, 1, tt);
          if (landing === 'base') this.burst(g.position.x, g.position.z, 'dust', 22);
          else this.sprites.dustRing(g.position.x, g.position.z, tc(this.theme.smoke), 30, this.heightAt(g.position.x, g.position.z));
          this.fireEggs(d.placed);
          if (this.theme.sluice) this.playSluice(d.placed);
          if (this.theme.ascent) this.noteAscents(d.placed);
          if (landing !== 'base') this.landBirds(d.placed, d.fx);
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
          for (const p of d.live.worldOf('scaffold')) this.burst(p.x, p.z, 'dust', 8);
        }
        d.live.setDecoScale((i, n, key) => {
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
      } else still.push(d);
    }
    this.drops = still;

    // Paisagem viva: refaz poucas peças por quadro (o pior quadro de uma jogada que desenvolve muitas fica limitado).
    if (this.hillQueue.length) this.drainHills(HILL_BUDGET_MS);
    if (this.livingQueue.length) this.drainLiving(2);
    if (this.grows.length) this.tickGrow();

    // Nível de detalhe: de longe, metade das plantas basta (as parcelas já têm a cor da cultura).
    // Entre 11,5 e 14,5 de distância, cada planta dessa metade afunda no chão na sua vez.
    // Ultra e Cinema guardam o detalhe fino até mais longe (a mesma conta da densidade de decoração).
    const reach = this.quality === 'cinema' ? 1.6 : this.quality === 'ultra' ? 1.35 : 1;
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
    this.setFarTrees(this.rig.dist > treeEdge + (this.farTrees ? -0.4 : 0.4));
    // Árvores de miniatura: as que a câmera vê de perto passam para a forma da vista de jogo e, da Alta para cima, as que
    // rodeiam o alvo da câmera, para a forma cheia.
    this.syncTrees(!this.farTrees, this.closeTrees && this.rig.dist < TREE_CLOSE * reach + (this.closeOn ? 0.4 : -0.4), treeEdge * (this.rig.eye / this.rig.dist), Math.round(MID_MAX * reach));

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
    // Aldeões só de perto, com o mesmo limiar da metade fina das plantas.
    this.life.folkNear = this.rig.dist < 13 * reach;
    this.life.watch = !!LUZ[this.luzPreset]?.night?.lamps && !this.luzesBase;
    this.life.night = U.night.value;
    this.life.phase = phaseOfTod(this.timeOfDay);
    this.life.update(dt, this.rig.dist / reach);
    this.harbors?.tick(dt);
    this.life.wakes(this.rig.target.x, this.rig.target.z);
    this.spawnSmoke(dt);
    this.spawnMist(dt);
    this.sprites.update(dt);
    this.updateFxUniforms();
    this.slots.visible = this.slotCount > 0 && this.showSlots;
    this.infl.visible = this.infl.count > 0 && this.showSlots;
    // Grão: um padrão novo a cada quadro (passageiro, não precisa de semente). Sem o nó, o uniforme não entra no shader.
    P.grainSeed.value = Math.floor(Math.random() * 3e6);

    // Uma peça pode ter mudado o contorno da baía ao assentar neste quadro.
    seaMap.flush();
    const restore = warmZoom && this.prepareZoom(shadowDue);
    try {
      if (this.post) this.post.pipeline.render();
      else this.renderer.render(this.scene, this.camera);
    } finally {
      if (restore) restore();
    }
    // As malhas aposentadas saem depois do desenho: as que as substituíram já seguram os programas de shader.
    sweepRetired();
    if (this.gpuOn) this.pollGpu();

    this.preview.render(realDt);
  }
}
