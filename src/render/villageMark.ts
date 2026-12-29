// Vila com centro (A6 da direção de arte): a peça que a regra pura de `core/villageCore.ts` escolhe em cada vila grande leva o marco do
// miolo, o kit mais alto do tema numa escala que passa de `MARK_MIN` vezes a casa mais alta; as casas da borda da vila ficam mais baixas
// (`rhythm`). Só aparência. `?miolo=base` volta à vila de antes (`setCoreBase`).
import type * as THREE from 'three/webgpu';
import { gardenTile } from '../core/gardens';
import type { CoreCell } from '../core/villageCore';
import { T } from '../core/tiles';
import type { Landmark, Theme } from '../themes/types';
import { jardinsLigados } from './kits/jardins';
import { marcoSails } from './kits/marcos';

/**
 * Cubo das pás dos marcos que as têm, no espaço do kit: [altura, avanço à frente, escala das pás sobre a do marco]. O de galeria vem do
 * ateliê (A7, `marcoSails`): eixo mais à frente, para a galeria caber, e pás maiores, que levam o moinho a 1,72 vez a casa com a pá em pé.
 */
export const SAIL_HUB: Partial<Record<Landmark, [number, number, number]>> = { windmill: [0.255, 0.078, 1], stellingmolen: marcoSails('stellingmolen')! };

/**
 * Raio de chão que o marco pede em volta do centro, na escala 1: o canto mais afastado do kit (os marcos do ateliê chegam a 0,412 no
 * mundo, o teto do Astra) ou o giro das pás do moinho de galeria. `tests/marcos.ts` confere contra a geometria.
 */
export const MARK_SPAN: Partial<Record<Landmark, number>> = { stellingmolen: 0.23, stave: 0.331, kerk: 0.22, bulbo: 0.22, campanile: 0.193, pilone: 0.195, capela: 0.194, romanica: 0.22, meetinghouse: 0.195, bizantina: 0.142, pigeonnier: 0.22, schoolhouse: 0.22, kilise: 0.134, matriz: 0.22, ermida: 0.22, gojunoto: 0.188, jinja: 0.22 };

/** O marco do miolo mede pelo menos isto sobre a casa mais alta possível, em qualquer era (pedido do Roger: 1,6 é o piso, não a meta). */
export const MARK_MIN = 1.6;
/** Escala de todo marco sobre o kit (a mesma `LANDMARK_SCALE` do `tileBuilder`). */
const MARK_BASE = 1.25;
/** A escala do marco do tema no tabuleiro. */
export const markScale = (theme: Theme) => MARK_BASE * (theme.landmarkScale ?? 1);
/** Teto do sorteio de lote e de altura da casa dominante no `tileBuilder` (que lê daqui); o corpo comprido sai × 0,9. */
export const HOUSE_LOT_MAX = 1.95, HOUSE_HEIGHT_MAX = 1.12;
const HOUSE_TOP = HOUSE_LOT_MAX * HOUSE_HEIGHT_MAX;
/**
 * Raio de chão (`MARK_SPAN`, ou a meia-largura do kit) que o marco do miolo pode tomar crescendo por igual; o que faltar vai só na altura.
 * Medido: com a reserva de chão acima de ~0,45 a casa dominante não cabe em setor nenhum e a peça fica sem casas (o pilone de sempre
 * toma 0,40 e fica com elas).
 */
const MARK_FOOT = 0.42;

/** O marco do miolo do tema, medido em `Lib.applyTheme`. */
export interface CoreMark {
  /** Lote do kit (`landmark` ou `landmark:<i>`) e o tipo. */
  key: string;
  kind: Landmark;
  /** Escala por igual sobre a do marco de sempre (`LANDMARK_SCALE × landmarkScale`), e o que sobra só na altura. */
  scale: number;
  lift: number;
  /** Raio de chão do kit na escala 1 (a maior meia-largura). */
  foot: number;
  /** Para os testes e os ganchos: a altura do marco e a da casa mais alta, na escala do mundo da peça. */
  height: number;
  house: number;
}

/**
 * Escolhe o marco do miolo (o `coreMark` do tema ou, sem ele, o kit mais alto; o moinho conta com as pás em pé) e a escala que o põe acima de `MARK_MIN` vezes a
 * casa mais alta de TODAS as eras: a escala fica constante no tema, então a virada de era (que só troca a geometria das casas) não pede
 * refazer peça nenhuma. `eraTops[e][i]` é o topo da casa `i` na era `e`.
 */
export function measureCoreMark(theme: Theme, geos: ReadonlyMap<string, THREE.BufferGeometry>, eraTops: number[][]): CoreMark | null {
  if (theme.landmark === 'none') return null;
  const box = (k: string) => {
    const g = geos.get(k);
    if (!g) return null;
    g.computeBoundingBox();
    return g.boundingBox!;
  };
  const house = Math.max(...eraTops.flatMap((era) => era.map((t, i) => t * (theme.houses[i].body === 'long' ? 0.9 : 1)))) * HOUSE_TOP;
  const sails = box('sails');
  const sailR = sails ? Math.max(sails.max.y, -sails.min.y, sails.max.x, -sails.min.x) : 0;
  const all: [string, Landmark][] = [['landmark', theme.landmark], ...(theme.landmarks ?? []).map((m, i) => [`landmark:${i}`, m.kind] as [string, Landmark])];
  const marks = theme.coreMark && all.some(([, k]) => k === theme.coreMark) ? all.filter(([, k]) => k === theme.coreMark) : all;
  let best: CoreMark | null = null;
  const base = markScale(theme);
  for (const [key, kind] of marks) {
    const b = box(key);
    if (!b) continue;
    const hub = SAIL_HUB[kind];
    const top = Math.max(b.max.y, hub ? hub[0] + sailR * hub[2] : 0);
    if (best && top * base <= best.height) continue;
    const foot = Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z);
    const need = Math.max(1, (MARK_MIN * house) / (top * base));
    const scale = Math.max(1, Math.min(need, MARK_FOOT / ((MARK_SPAN[kind] ?? foot) * base)));
    best = { key, kind, scale, lift: need / scale, foot, height: top * base, house };
  }
  if (best) best.height *= best.scale * best.lift;
  return best;
}

/** O que a regra do marco lê de uma peça além das bordas: `Placed` serve; o fantasma passa o que a jogada ergueria. */
export interface CoreHost extends CoreCell {
  readonly def: { readonly special?: unknown; readonly seed?: number };
  readonly index?: number;
  readonly eraMark?: number;
  readonly site?: unknown;
  readonly wonder?: boolean;
}

/**
 * A peça pode levar o marco do miolo: sem rio nem trilho (a água e a via passam pelo meio), não é o Centro nem peça especial e não tem
 * marco de era, sítio, canteiro de maravilha ou casa com jardim (que já ocupam o meio). Só da peça, nunca da ordem das jogadas.
 */
export const canHostCore = (c: CoreHost) =>
  c.index !== 0 && !c.def.special && !c.eraMark && !c.site && !c.wonder && !c.edges.includes(T.Water) && !c.edges.includes(T.Rail) &&
  !(jardinsLigados() && gardenTile(c.edges, c.def.seed ?? 0));

/**
 * Ritmo de alturas: a casa de peça com poucas bordas de vila (a borda da vila) e a da beira da peça ficam mais baixas; o miolo fica na
 * altura de sempre. Nunca sobe: a casa mais alta continua a de antes (a conta do marco não muda e o piso de porta continua valendo).
 */
const RHYTHM = [1, 0.8, 0.87, 0.94, 1, 1, 1];
export function rhythm(villageEdges: number, r: number): number {
  if (coreBase) return 1;
  return RHYTHM[Math.min(6, villageEdges)] * (1 - 0.08 * Math.min(1, Math.max(0, (r - 0.45) / 0.55)));
}

export let coreBase = false;
export const setCoreBase = (on: boolean) => {
  coreBase = on;
};
