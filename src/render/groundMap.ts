import * as THREE from 'three/webgpu';
import { hexToWorld, worldToHex } from '../core/hex';
import { FLUID_AMP } from './fluid';
import { onMagra } from './magra';
import type { TileBuild } from './tileBuilder';

// Mapa do chão visto de cima, para a luz que não vem do sol nem do céu:
//   RGB = cor do chão (terreno e água), que o chão iluminado rebate nas paredes e nas copas;
//   A = luz dos lampiões em volta das casas com janela, que acende à noite.
// Ao lado vai a cobertura (RG8): em R, 255 onde alguma peça já pintou; em G, o peso da plantação ali. Os mipmaps do RGB, que tem 0 no
// vazio, saem multiplicados pela cobertura; dividir um pelo outro dá a cor média só das peças
// (a costura de cor entre peças, em makeGroundMaterial), e G por R dá a parte dela que é lavoura (onde a pintura das fileiras acaba).
// A altura do chão (R8, `HEIGHT_RANGE` = 255) fica numa terceira textura: em platô de nível 1 ou 2 os materiais medem o
// ponto a partir do chão da casa (poças de lampião e luz rebatida), não do y absoluto.
// A altura do chão (`relief`, meio ponto flutuante) de cada texel vai numa quarta textura: o material do chão tira dela a normal
// SUAVE (diferença central), no lugar da normal plana de cada triângulo, e as encostas deixam de ter as quinas retas em 60 graus.
// O campo de terreno (`land`, RGBA8) guarda os pesos [prado, mata, plantação, vila] de cada texel, que o material do chão lê
// borrado e deslocado por ruído do mundo: é o que faz as manchas de terreno atravessarem as emendas (modo Relevo).
// Uma textura só, alinhada ao mundo, cobre o tabuleiro inteiro. Como os blocos estáticos, só
// cresce: cada peça que assenta pinta a sua parte, rasterizada na CPU a partir da geometria.

/** Lado da textura em texels e o meio-lado coberto no mundo (texel de 0,1). */
export const GROUND_SIZE = 1024;
export const GROUND_EXTENT = 51.2;
const TEXEL = (GROUND_EXTENT * 2) / GROUND_SIZE;
const GROUND_PIXELS = GROUND_SIZE * GROUND_SIZE;
const PAINT_HEIGHT = GROUND_PIXELS;
const PAINT_LAND = GROUND_PIXELS * 2;
/** A peça escreveu o peso da plantação no texel (o decalque não escreve, e guardar o valor da vizinha o traria de volta depois de ela sair). */
const PAINT_SOIL = GROUND_PIXELS * 4;
/** O peso da plantação vai nos 8 bits de cima do endereço do carimbo. */
const PAINT_CROP = 2 ** 24;
/** Altura do chão que o byte 255 da textura de alturas representa (o platô mais alto, nível 2, tem 0,6). */
export const HEIGHT_RANGE = 1;
/** Raio da poça de luz de um lampião (desvio da gaussiana, em unidades do mundo). */
const LANTERN_SIGMA = 0.17;

/** Altura de um texel sem peça (o fundo da ilha, -TILE_T). */
let RELIEF_VOID = THREE.DataUtils.toHalfFloat(-0.28);
onMagra((m) => {
  RELIEF_VOID = THREE.DataUtils.toHalfFloat(-m.tileT);
});
const to8 = (v: number) => (v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255));

/** Campo contínuo: menor componente vertical da normal de um triângulo de chão que ainda entra no mapa (~75 graus). */
const STEEPEST = 0.25;

export class GroundMap {
  /** Encaixe fluido (Relevo e Terra) ligado: a encosta íngreme também entra no mapa. Não basta ver `land`, que fica alocado depois de sair do modo. */
  steep = false;
  readonly data = new Uint8Array(GROUND_SIZE * GROUND_SIZE * 4);
  readonly texture: THREE.DataTexture;
  /** Dois bytes por texel: a cobertura e o peso da plantação. */
  readonly cover = new Uint8Array(GROUND_SIZE * GROUND_SIZE * 2);
  readonly coverTexture: THREE.DataTexture;
  /** Altura do chão da casa (peça) em cada texel, em fração de `HEIGHT_RANGE`; 0 onde não há peça. */
  readonly height = new Uint8Array(GROUND_SIZE * GROUND_SIZE);
  readonly heightTexture: THREE.DataTexture;
  /** Sombra de contato em volta das casas (0 a 255): o chão escurece junto da parede (material do chão). */
  readonly shade = new Uint8Array(GROUND_SIZE * GROUND_SIZE);
  readonly shadeTexture: THREE.DataTexture;
  /** Campo de terreno: pesos por vértice (`TileBuild.splat`) rasterizados no mundo; 0 onde nenhuma peça tem terreno (rio, estrada, vazio). */
  private landBytes = new Uint8Array(0);
  get land() { return this.landBytes; }
  readonly landTexture: THREE.DataTexture;
  /** Altura do chão no mundo (half float; `RELIEF_VOID` onde não há peça: o fundo da ilha, para a borda da costa não ganhar um degrau). */
  readonly relief = new Uint16Array(GROUND_SIZE * GROUND_SIZE).fill(RELIEF_VOID);
  readonly reliefTexture: THREE.DataTexture;
  private dirty = false;
  // O carimbo guarda os texels escritos pela peça, sem o fundo nem a luz que já havia no mapa.
  private painted: number[] = [];
  private paintFlags: Uint8Array | null = null;
  readonly lanternSigma = LANTERN_SIGMA;
  /** Pré-visualizações empilhadas (fantasma e peças caindo): o que havia sob cada uma, para `unpreview` devolver. */
  private previews: Preview[] = [];

  constructor(withLand = true) {
    const t = new THREE.DataTexture(this.data, GROUND_SIZE, GROUND_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.magFilter = THREE.LinearFilter;
    // As mipmaps borram a cor do chão: quanto mais alto o ponto, mais largo o chão que ele vê.
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    this.texture = t;
    const c = new THREE.DataTexture(this.cover, GROUND_SIZE, GROUND_SIZE, THREE.RGFormat, THREE.UnsignedByteType);
    c.wrapS = c.wrapT = THREE.ClampToEdgeWrapping;
    c.magFilter = THREE.LinearFilter;
    c.minFilter = THREE.LinearMipmapLinearFilter;
    c.generateMipmaps = true;
    c.colorSpace = THREE.NoColorSpace;
    c.needsUpdate = true;
    this.coverTexture = c;
    const h = new THREE.DataTexture(this.height, GROUND_SIZE, GROUND_SIZE, THREE.RedFormat, THREE.UnsignedByteType);
    h.wrapS = h.wrapT = THREE.ClampToEdgeWrapping;
    h.magFilter = h.minFilter = THREE.LinearFilter;
    h.generateMipmaps = false;
    h.colorSpace = THREE.NoColorSpace;
    h.needsUpdate = true;
    this.heightTexture = h;
    const sh = new THREE.DataTexture(this.shade, GROUND_SIZE, GROUND_SIZE, THREE.RedFormat, THREE.UnsignedByteType);
    sh.wrapS = sh.wrapT = THREE.ClampToEdgeWrapping;
    sh.magFilter = sh.minFilter = THREE.LinearFilter;
    sh.generateMipmaps = false;
    sh.colorSpace = THREE.NoColorSpace;
    sh.needsUpdate = true;
    this.shadeTexture = sh;
    // Mipmaps: o material lê um nível borrado (a mancha de terreno não tem a quina do hexágono).
    const ld = new THREE.DataTexture(null, GROUND_SIZE, GROUND_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
    ld.wrapS = ld.wrapT = THREE.ClampToEdgeWrapping;
    ld.magFilter = THREE.LinearFilter;
    ld.minFilter = THREE.LinearMipmapLinearFilter;
    ld.generateMipmaps = true;
    ld.colorSpace = THREE.NoColorSpace;
    this.landTexture = ld;
    if (withLand) this.enableLand();
    const rl = new THREE.DataTexture(this.relief, GROUND_SIZE, GROUND_SIZE, THREE.RedFormat, THREE.HalfFloatType);
    rl.wrapS = rl.wrapT = THREE.ClampToEdgeWrapping;
    rl.magFilter = rl.minFilter = THREE.LinearFilter;
    rl.generateMipmaps = false;
    rl.colorSpace = THREE.NoColorSpace;
    rl.needsUpdate = true;
    this.reliefTexture = rl;
  }

  /** Os 4 MiB de pesos só são lidos pelo material do encaixe fluido. A textura
   * mantém a identidade nas trocas de modo e recebe os dados antes da primeira peça. */
  enableLand() {
    if (this.land.length) return;
    this.landBytes = new Uint8Array(GROUND_PIXELS * 4);
    this.landTexture.image.data = this.landBytes;
    this.landTexture.needsUpdate = true;
  }

  clear() {
    this.data.fill(0);
    this.cover.fill(0);
    this.height.fill(0);
    this.shade.fill(0);
    this.land.fill(0);
    this.relief.fill(RELIEF_VOID);
    this.previews.length = 0;
    this.dirty = true;
  }

  /** Apaga as saias antigas de uma casa vazia antes de repintar todas as vizinhas. Preserva a luz dos lampiões. */
  clearEmptyCell(q: number, r: number, unwarp: (x: number, z: number) => readonly [number, number]) {
    const { x, z } = hexToWorld(q, r);
    const reach = 1 + FLUID_AMP;
    const x0 = Math.max(0, Math.floor((x - reach + GROUND_EXTENT) / TEXEL)), x1 = Math.min(GROUND_SIZE - 1, Math.ceil((x + reach + GROUND_EXTENT) / TEXEL));
    const y0 = Math.max(0, Math.floor((z - reach + GROUND_EXTENT) / TEXEL)), y1 = Math.min(GROUND_SIZE - 1, Math.ceil((z + reach + GROUND_EXTENT) / TEXEL));
    for (let row = y0; row <= y1; row++) for (let col = x0; col <= x1; col++) {
      const [wx, wz] = unwarp((col + 0.5) * TEXEL - GROUND_EXTENT, (row + 0.5) * TEXEL - GROUND_EXTENT);
      const [cq, cr] = worldToHex(wx, wz);
      if (cq !== q || cr !== r) continue;
      const p = row * GROUND_SIZE + col;
      this.data.fill(0, p * 4, p * 4 + 3);
      this.cover[p * 2] = this.cover[p * 2 + 1] = this.height[p] = 0;
      this.land.fill(0, p * 4, p * 4 + 4);
      this.relief[p] = RELIEF_VOID;
    }
    this.dirty = true;
  }

  /**
   * Pinta uma peça que ainda não assentou (o fantasma, a peça caindo) no mapa, como `add` faria, guardando o que havia embaixo.
   * Assim o campo de terreno, a normal suave e a cobertura já valem na peça viva e nas vizinhas, e o pouso não troca de desenho.
   * Quem chama devolve tudo com `unpreview` antes de pintar de verdade (`add`) ou de mudar a pré-visualização.
   */
  preview(b: TileBuild, m: THREE.Matrix4, water: THREE.Color) {
    const e = m.elements;
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (const pos of [b.pos, b.water]) {
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i], y = pos[i + 1], z = pos[i + 2];
        const u = (e[0] * x + e[4] * y + e[8] * z + e[12] + GROUND_EXTENT) / TEXEL - 0.5;
        const v = (e[2] * x + e[6] * y + e[10] * z + e[14] + GROUND_EXTENT) / TEXEL - 0.5;
        if (u < u0) u0 = u;
        if (u > u1) u1 = u;
        if (v < v0) v0 = v;
        if (v > v1) v1 = v;
      }
    }
    if (!(u1 >= u0)) return;
    const x0 = Math.max(0, Math.floor(u0) - 1), x1 = Math.min(GROUND_SIZE - 1, Math.ceil(u1) + 1);
    const y0 = Math.max(0, Math.floor(v0) - 1), y1 = Math.min(GROUND_SIZE - 1, Math.ceil(v1) + 1);
    if (x1 < x0 || y1 < y0) return;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const keep: Preview = { x0, y0, w, h, data: new Uint8Array(w * h * 4), cover: new Uint8Array(w * h * 2), height: new Uint8Array(w * h), land: this.land.length ? new Uint8Array(w * h * 4) : null, relief: new Uint16Array(w * h) };
    for (let y = 0; y < h; y++) {
      const i = (y0 + y) * GROUND_SIZE + x0;
      keep.data.set(this.data.subarray(i * 4, (i + w) * 4), y * w * 4);
      keep.land?.set(this.land.subarray(i * 4, (i + w) * 4), y * w * 4);
      keep.cover.set(this.cover.subarray(i * 2, (i + w) * 2), y * w * 2);
      keep.height.set(this.height.subarray(i, i + w), y * w);
      keep.relief.set(this.relief.subarray(i, i + w), y * w);
    }
    this.previews.push(keep);
    this.add(b, m, water);
  }

  /** Devolve o que as pré-visualizações cobriram, da última para a primeira. */
  unpreview() {
    for (let k = this.previews.length - 1; k >= 0; k--) {
      const p = this.previews[k];
      for (let y = 0; y < p.h; y++) {
        const i = (p.y0 + y) * GROUND_SIZE + p.x0;
        this.data.set(p.data.subarray(y * p.w * 4, (y + 1) * p.w * 4), i * 4);
        if (p.land) this.land.set(p.land.subarray(y * p.w * 4, (y + 1) * p.w * 4), i * 4);
        this.cover.set(p.cover.subarray(y * p.w * 2, (y + 1) * p.w * 2), i * 2);
        this.height.set(p.height.subarray(y * p.w, (y + 1) * p.w), i);
        this.relief.set(p.relief.subarray(y * p.w, (y + 1) * p.w), i);
      }
    }
    if (this.previews.length) this.dirty = true;
    this.previews.length = 0;
  }

  /** Pinta o chão e a água de uma peça já posta no mundo pela matriz `m`. */
  add(b: TileBuild, m: THREE.Matrix4, water: THREE.Color, capture = false): Uint32Array | undefined {
    const flags = capture ? (this.paintFlags ??= new Uint8Array(GROUND_PIXELS)) : null;
    this.raster(b.pos, m, (i, out) => out.setRGB(b.col[i * 3], b.col[i * 3 + 1], b.col[i * 3 + 2]), b.splat, b.groundEnd, b.terraceStart, flags, b.mound);
    // A água vista de cima: a cor do tema, mais escura que o leito (ela absorve).
    const w = water.clone().multiplyScalar(0.55);
    this.raster(b.water, m, (_, out) => out.copy(w), undefined, 0, 0, flags);
    this.dirty = true;
    if (!flags) return;
    const stamp = new Uint32Array(this.painted.length * 4);
    let k = 0;
    for (const p of this.painted) {
      const i = p * 4;
      stamp[k++] = p + (flags[p] & 2 ? PAINT_HEIGHT : 0) + (flags[p] & 4 ? PAINT_LAND : 0) + (flags[p] & 8 ? PAINT_SOIL + this.cover[p * 2 + 1] * PAINT_CROP : 0);
      stamp[k++] = this.data[i] | (this.data[i + 1] << 8) | (this.data[i + 2] << 16) | (this.height[p] << 24);
      stamp[k++] = this.land.length ? this.land[i] | (this.land[i + 1] << 8) | (this.land[i + 2] << 16) | (this.land[i + 3] << 24) : 0;
      stamp[k++] = this.relief[p];
      flags[p] = 0;
    }
    this.painted.length = 0;
    return stamp;
  }

  /** Recompõe o chão na ordem do replay sem rasterizar de novo as peças que conservaram a forma. */
  stamp(paint: Uint32Array) {
    for (let k = 0; k < paint.length; k += 4) {
      const at = paint[k], p = at & (GROUND_PIXELS - 1), i = p * 4, rgb = paint[k + 1];
      this.data[i] = rgb & 255;
      this.data[i + 1] = (rgb >>> 8) & 255;
      this.data[i + 2] = (rgb >>> 16) & 255;
      this.height[p] = rgb >>> 24;
      this.cover[p * 2] = 255;
      if (at & PAINT_SOIL) this.cover[p * 2 + 1] = at >>> 24;
      if (at & PAINT_HEIGHT) this.relief[p] = paint[k + 3];
      if (at & PAINT_LAND) {
        const land = paint[k + 2];
        this.land[i] = land & 255;
        this.land[i + 1] = (land >>> 8) & 255;
        this.land[i + 2] = (land >>> 16) & 255;
        this.land[i + 3] = land >>> 24;
      }
    }
    this.dirty = true;
  }

  /** Soma a poça de luz de um lampião em (x, z), com força `amp` no centro (0 a 1). */
  lantern(x: number, z: number, amp: number, sigma = LANTERN_SIGMA) {
    this.pool(x, z, amp, sigma, false);
  }

  /**
   * Tira a poça que `lantern` somou com os mesmos números (a luz que mudou de lugar quando a peça foi refeita). A soma é
   * 1 − (1 − a)(1 − g), então a volta é 1 − (1 − a) / (1 − g): as poças vizinhas ficam, a menos do arredondamento de 8 bits.
   */
  unlantern(x: number, z: number, amp: number, sigma = LANTERN_SIGMA) {
    this.pool(x, z, amp, sigma, true);
  }

  private pool(x: number, z: number, amp: number, sigma: number, undo: boolean) {
    const cu = (x + GROUND_EXTENT) / TEXEL - 0.5, cv = (z + GROUND_EXTENT) / TEXEL - 0.5;
    const r = Math.ceil((3 * sigma) / TEXEL);
    const k = (TEXEL * TEXEL) / (2 * sigma * sigma);
    const u0 = Math.round(cu), v0 = Math.round(cv);
    for (let v = Math.max(0, v0 - r); v <= Math.min(GROUND_SIZE - 1, v0 + r); v++) {
      for (let u = Math.max(0, u0 - r); u <= Math.min(GROUND_SIZE - 1, u0 + r); u++) {
        const g = Math.min(0.98, amp * Math.exp(-((u - cu) ** 2 + (v - cv) ** 2) * k));
        const i = (v * GROUND_SIZE + u) * 4 + 3;
        const dark = 1 - this.data[i] / 255;
        // Poças que se cruzam somam sem estourar: 1 − (1 − a)(1 − g).
        this.data[i] = to8(undo ? Math.max(0, 1 - dark / (1 - g)) : 1 - dark * (1 - g));
      }
    }
    this.dirty = true;
  }

  /** Soma a sombra de contato de uma casa em (x, z): mancha macia de desvio `sigma` e força `amp` (0 a 1) no centro. */
  contact(x: number, z: number, amp: number, sigma: number) {
    const cu = (x + GROUND_EXTENT) / TEXEL - 0.5, cv = (z + GROUND_EXTENT) / TEXEL - 0.5;
    const r = Math.ceil((2.5 * sigma) / TEXEL);
    const k = (TEXEL * TEXEL) / (2 * sigma * sigma);
    const u0 = Math.round(cu), v0 = Math.round(cv);
    for (let v = Math.max(0, v0 - r); v <= Math.min(GROUND_SIZE - 1, v0 + r); v++) {
      for (let u = Math.max(0, u0 - r); u <= Math.min(GROUND_SIZE - 1, u0 + r); u++) {
        const g = amp * Math.exp(-((u - cu) ** 2 + (v - cv) ** 2) * k);
        const i = v * GROUND_SIZE + u;
        this.shade[i] = to8(1 - (1 - this.shade[i] / 255) * (1 - g));
      }
    }
    this.dirty = true;
  }

  /** Envia a textura se algo mudou (uma vez por quadro). */
  /** Depuração (`__ghostCost`): quantas vezes os mapas foram reenviados à GPU. */
  uploads = 0;
  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    this.uploads++;
    this.texture.needsUpdate = true;
    this.coverTexture.needsUpdate = true;
    this.heightTexture.needsUpdate = true;
    this.shadeTexture.needsUpdate = true;
    if (this.land.length) this.landTexture.needsUpdate = true;
    this.reliefTexture.needsUpdate = true;
  }

  /**
   * Rasteriza os triângulos virados para cima, inclusive as faces de arrimo que ligam dois pisos:
   * cada texel cujo centro cai num triângulo recebe a cor interpolada dos vértices.
   */
  private raster(pos: Float32Array, m: THREE.Matrix4, colorAt: (vertex: number, out: THREE.Color) => void, splat?: Float32Array, groundEnd = 0, terraceStart = groundEnd, paint: Uint8Array | null = null, mound?: [number, number]) {
    const e = m.elements;
    const level = to8(e[13] / HEIGHT_RANGE);
    const c0 = new THREE.Color(), c1 = new THREE.Color(), c2 = new THREE.Color();
    const u = [0, 0, 0], v = [0, 0, 0], wy = [0, 0, 0];
    for (let t = 0; t < pos.length; t += 9) {
      // Normal da face no espaço da peça: a matriz só gira em torno de y, então o y vale no mundo.
      const ax = pos[t + 3] - pos[t], ay = pos[t + 4] - pos[t + 1], az = pos[t + 5] - pos[t + 2];
      const bx = pos[t + 6] - pos[t], by = pos[t + 7] - pos[t + 1], bz = pos[t + 8] - pos[t + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const hasRelief = t < groundEnd || (!!mound && t >= mound[0] && t < mound[1]);
      // No campo contínuo (Relevo e Terra) a encosta de 60 a 75 graus também é chão: fora do mapa ela abria furos ovais, sem terreno nem normal.
      const steepest = hasRelief && this.steep ? STEEPEST : 0.5;
      if (ny <= 0 || (!(hasRelief && t >= terraceStart) && ny < steepest * Math.hypot(nx, ny, nz))) continue;
      for (let k = 0; k < 3; k++) {
        const x = pos[t + k * 3], y = pos[t + k * 3 + 1], z = pos[t + k * 3 + 2];
        u[k] = (e[0] * x + e[4] * y + e[8] * z + e[12] + GROUND_EXTENT) / TEXEL - 0.5;
        v[k] = (e[2] * x + e[6] * y + e[10] * z + e[14] + GROUND_EXTENT) / TEXEL - 0.5;
      }
      const area = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0]);
      if (Math.abs(area) < 1e-9) continue;
      const vi = t / 3;
      // A parede de falésia (prado e vila cheios, `tileBuilder`) não é terreno: os pesos dela marcam a parede; mata e plantação cheias são o piso de tijolo (`laid`).
      const soil = !!splat && splat[vi * 4] + splat[vi * 4 + 3] < 1.5 && splat[vi * 4 + 1] + splat[vi * 4 + 2] < 1.5 && splat[vi * 4] + splat[vi * 4 + 1] + splat[vi * 4 + 2] + splat[vi * 4 + 3] + splat[vi * 4 + 4] + splat[vi * 4 + 5] + splat[vi * 4 + 6] + splat[vi * 4 + 7] + splat[vi * 4 + 8] + splat[vi * 4 + 9] + splat[vi * 4 + 10] + splat[vi * 4 + 11] > 0.05;
      const hasLand = soil && this.land.length > 0;
      colorAt(vi, c0);
      colorAt(vi + 1, c1);
      colorAt(vi + 2, c2);
      // Altura de cada vértice no mundo (só o chão e o morro: os decalques, as parcelas e as ruas não entram no relevo).
      if (hasRelief) for (let k = 0; k < 3; k++) wy[k] = e[1] * pos[t + k * 3] + e[5] * pos[t + k * 3 + 1] + e[9] * pos[t + k * 3 + 2] + e[13];
      const umin = Math.max(0, Math.ceil(Math.min(u[0], u[1], u[2]) - 1e-6));
      const umax = Math.min(GROUND_SIZE - 1, Math.floor(Math.max(u[0], u[1], u[2]) + 1e-6));
      const vmin = Math.max(0, Math.ceil(Math.min(v[0], v[1], v[2]) - 1e-6));
      const vmax = Math.min(GROUND_SIZE - 1, Math.floor(Math.max(v[0], v[1], v[2]) + 1e-6));
      for (let py = vmin; py <= vmax; py++) {
        for (let px = umin; px <= umax; px++) {
          // Coordenadas baricêntricas do centro do texel (com folga para não abrir frestas).
          const w1 = ((px - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (py - v[0])) / area;
          const w2 = ((u[1] - u[0]) * (py - v[0]) - (px - u[0]) * (v[1] - v[0])) / area;
          const w0 = 1 - w1 - w2;
          if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
          const p = py * GROUND_SIZE + px;
          const i = p * 4;
          if (paint) {
            if (!paint[p]) this.painted.push(p);
            paint[p] |= 1 | (hasRelief ? 2 : 0) | (hasLand ? 4 : 0) | (soil || !splat ? 8 : 0);
          }
          this.data[i] = to8(c0.r * w0 + c1.r * w1 + c2.r * w2);
          this.data[i + 1] = to8(c0.g * w0 + c1.g * w1 + c2.g * w2);
          this.data[i + 2] = to8(c0.b * w0 + c1.b * w1 + c2.b * w2);
          this.cover[p * 2] = 255;
          if (soil) this.cover[p * 2 + 1] = to8(splat![vi * 4 + 2] * w0 + splat![vi * 4 + 6] * w1 + splat![vi * 4 + 10] * w2);
          else if (!splat) this.cover[p * 2 + 1] = 0;
          this.height[py * GROUND_SIZE + px] = level;
          if (hasRelief) this.relief[py * GROUND_SIZE + px] = THREE.DataUtils.toHalfFloat(wy[0] * w0 + wy[1] * w1 + wy[2] * w2);
          // Triângulo sem terreno (estrada, trilho: pesos 0 ou só a marca do piso, 0,001) deixa o campo como estava: o terreno por baixo continua valendo.
          if (hasLand) {
            const si = vi * 4;
            for (let c = 0; c < 4; c++) this.land[i + c] = to8(splat![si + c] * w0 + splat![si + 4 + c] * w1 + splat![si + 8 + c] * w2);
          }
        }
      }
    }
  }
}

/** O que havia no retângulo (x0, y0, w × h texels) do mapa antes de uma pré-visualização. */
interface Preview {
  x0: number;
  y0: number;
  w: number;
  h: number;
  data: Uint8Array;
  cover: Uint8Array;
  height: Uint8Array;
  land: Uint8Array | null;
  relief: Uint16Array;
}

/** O mapa do tabuleiro (um só por página): o World pinta, os materiais leem. */
export const groundMap = new GroundMap(false);
