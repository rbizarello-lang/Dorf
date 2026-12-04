// Cordilheira do entorno (`Theme.relief.range`): as montanhas grandes ficam EM VOLTA do tabuleiro, não nas peças. Só aparência:
// regras, pontuação e replay não leem nada daqui. Tudo é função pura da semente (onde fica cada maciço e de que tamanho) e do
// CONJUNTO de peças assentadas (a que distância está a peça mais próxima), nunca da ordem das jogadas.
//
// Duas leis seguram o tamanho de cada maciço, pela distância `d` do centro dele ao centro da peça mais próxima:
//   1. pé: a base (raio r × escala, vezes o alcance real do molde) nunca entra no anel das casas vazias da fronteira (`RANGE_FOOT`);
//   2. vista: nenhum ponto do maciço passa da linha de quem olha de uma casa da fronteira para fora na inclinação mais baixa da
//      curva do zoom (32°, tan = 0,62): um ponto a `ρ` do eixo e de altura `y` (em medidas do molde) cumpre
//      y × h × escala ≤ `RANGE_SIGHT` × (d - RANGE_FOOT_SIGHT - ρ × r × escala). O maciço não é um cone: os ombros ficam acima da
//      reta do cume ao pé, então a conta usa a coroa do molde de verdade (`massifProfile`), no pior giro. Nenhuma peça nem casa
//      vazia fica escondida atrás de um maciço nas inclinações do jogo.
// O tabuleiro cresce e a serra recua: o maciço perto da peça nova encolhe até sumir (o vale se abre).
import { hexToWorld } from './hex';
import { MASSIF_KINDS, ROOF_STEP, massifProfile, type MassifForm } from './massif';

/** Passo da grade dos maciços, em unidades do mundo (o passo entre casas é ~1,73). */
const RANGE_GRID = 4.6;
/** Até que distância da peça mais próxima há maciços (além disso a névoa de alcance já levou tudo para o fundo). */
export const RANGE_REACH = 21;
/**
 * Distância mínima do pé do maciço ao centro da peça mais próxima: o anel das casas vazias (centro a 1,73, canto a 2,73) fica livre,
 * com folga para o encaixe fluido, que desloca o desenho da casa em até 0,3 (`FLUID_AMP`).
 */
const RANGE_FOOT = 3.1;
/** Linha de vista: tangente da inclinação mais baixa da curva do zoom (0,56 rad), com folga, a partir da borda da casa vazia. */
export const RANGE_SIGHT = 0.58;
export const RANGE_FOOT_SIGHT = 2.75;
/** Abaixo desta escala o maciço não aparece (um cume do tamanho de uma pedra na beira do tabuleiro não lê como serra). */
const RANGE_MIN = 0.3;

export interface RangeSpec {
  /** Altura dos maiores cumes, em unidades do mundo (a peça tem raio 1; a serra da peça tem ~0,9). */
  height: number;
  /** Fração das casas da grade com maciço (0 a 1). */
  density: number;
  /** Largura da base em relação à altura (1 = encosta média de 45°; menor = mais íngreme). */
  spread: number;
  /** Forma dos maciços (`core/massif.ts`). */
  form: MassifForm;
  /**
   * Os gigantes: a fração `share` dos maciços, os mais altos do sorteio, troca de forma e cresce `scale` vezes (altura e base).
   * É o vulcão solitário no horizonte de morros, ou a serra de rocha acima do mar de morros. Ocupam o último molde.
   */
  giant?: { form: MassifForm; scale: number; share: number };
}

export interface RangeSite {
  i: number;
  j: number;
  x: number;
  z: number;
  /** Raio da base e altura do cume, em tamanho cheio. */
  r: number;
  h: number;
  ry: number;
  /** Forma e molde (0 a `MASSIF_KINDS` - 1) do maciço, e o tom (0 a 1). */
  form: MassifForm;
  kind: number;
  tone: number;
}

function hash(seed: number, i: number, j: number, k: number): number {
  let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed | 0, 2246822519) + Math.imul(k, 3266489917)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = Math.imul(n ^ (n >>> 16), 2246822519);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}

/** O maciço da casa (i, j) da grade, ou null se ela fica vazia. Função só da semente e do tema. */
function rangeSite(seed: number, i: number, j: number, spec: RangeSpec): RangeSite | null {
  const s = seed ^ 0x51e77a;
  if (hash(s, i, j, 0) >= spec.density) return null;
  // Linhas alternadas deslocadas meia casa (grade triangular) e um sorteio de até 30% do passo: a serra não se alinha em fileiras.
  const x = (i + (j & 1) * 0.5 + (hash(s, i, j, 1) - 0.5) * 0.6) * RANGE_GRID;
  const z = (j + (hash(s, i, j, 2) - 0.5) * 0.6) * RANGE_GRID * 0.87;
  // Tamanho: muitos médios e alguns gigantes (o quadrado do sorteio empurra para baixo).
  const big = hash(s, i, j, 3);
  // Com gigantes no tema, os mais altos do sorteio trocam de forma e ficam com o último molde; os outros dividem os primeiros.
  const giant = spec.giant && big >= 1 - spec.giant.share ? spec.giant : null;
  const grow = giant ? giant.scale : 1;
  const h = spec.height * (0.5 + 0.5 * big * big + 0.12 * hash(s, i, j, 4)) * grow;
  const r = h * spec.spread * (0.85 + 0.3 * hash(s, i, j, 5));
  const kinds = spec.giant ? MASSIF_KINDS - 1 : MASSIF_KINDS;
  const kind = giant ? MASSIF_KINDS - 1 : Math.floor(hash(s, i, j, 7) * kinds) % kinds;
  return { i, j, x, z, r, h, ry: hash(s, i, j, 6) * Math.PI * 2, form: giant ? giant.form : spec.form, kind, tone: hash(s, i, j, 8) };
}

/**
 * O termo da lei da vista para um raio de inclinação `slope` (tangente): o maior `y × h + slope × ρ × r` da coroa do molde. Um
 * maciço de escala k fica abaixo do raio que parte de um ponto a `D` do eixo quando k × rangeCrown ≤ slope × D.
 */
export function rangeCrown(site: { r: number; h: number; form: MassifForm; kind: number }, slope: number): number {
  let top = 0;
  for (const [rho, y] of massifProfile(site.form, site.kind).crown) top = Math.max(top, y * site.h + slope * rho * site.r);
  return top;
}

/**
 * Teto do maciço em tamanho cheio a `rho` raios do eixo ou mais longe (0 fora do pé): nenhum ponto da superfície dali para fora
 * passa dele. Sai das faces do molde (`MassifProfile.roof`, exato a cada `ROOF_STEP`), não só dos vértices; no cume vale a altura
 * cheia, e os ombros contam (o cone do cume ao pé ficaria até 12% da altura abaixo deles).
 */
export function rangeTop(site: { h: number; form: MassifForm; kind: number }, rho: number): number {
  const roof = massifProfile(site.form, site.kind).roof;
  return roof[Math.min(roof.length - 1, Math.max(0, Math.floor(rho / ROOF_STEP)))] * site.h;
}

/** Escala (0 a 1) do maciço cuja peça mais próxima está a `d` do centro dele: as duas leis acima, com a entrada suave. */
function rangeScale(site: RangeSite, d: number): number {
  const reach = Math.max(1, massifProfile(site.form, site.kind).reach);
  const k = Math.min(1, (d - RANGE_FOOT) / (site.r * reach), (RANGE_SIGHT * (d - RANGE_FOOT_SIGHT)) / rangeCrown(site, RANGE_SIGHT));
  return k < RANGE_MIN ? 0 : k;
}

/**
 * Os maciços à vista para um conjunto de peças (casas axiais): cada um com a distância à peça mais próxima e a escala.
 * Recalcula tudo do zero (algumas centenas de casas da grade × as peças): a resposta não depende da ordem das jogadas.
 */
export function rangeSites(seed: number, tiles: Iterable<{ q: number; r: number }>, spec: RangeSpec): { site: RangeSite; d: number; scale: number }[] {
  const pts: number[] = [];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const t of tiles) {
    const { x, z } = hexToWorld(t.q, t.r);
    pts.push(x, z);
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  const out: { site: RangeSite; d: number; scale: number }[] = [];
  if (!pts.length) return out;
  const gz = RANGE_GRID * 0.87, pad = RANGE_REACH + RANGE_GRID;
  for (let j = Math.floor((z0 - pad) / gz); j <= Math.ceil((z1 + pad) / gz); j++) {
    for (let i = Math.floor((x0 - pad) / RANGE_GRID) - 1; i <= Math.ceil((x1 + pad) / RANGE_GRID); i++) {
      const site = rangeSite(seed, i, j, spec);
      if (!site) continue;
      let d2 = Infinity;
      for (let k = 0; k < pts.length; k += 2) {
        const dx = pts[k] - site.x, dz = pts[k + 1] - site.z, v = dx * dx + dz * dz;
        if (v < d2) d2 = v;
      }
      const d = Math.sqrt(d2);
      if (d > RANGE_REACH) continue;
      const scale = rangeScale(site, d);
      if (scale > 0) out.push({ site, d, scale });
    }
  }
  return out;
}
