import * as THREE from 'three/webgpu';
import { INR, hexToWorld, unkey, worldToHex } from '../core/hex';
import { bayBlend, bayWaterDistance } from './bay';
import { FLUID_AMP } from './fluid';
import { GROUND_EXTENT } from './groundMap';

// Distância de cada ponto do chão até a peça mais próxima, para o mar e a areia em volta do
// tabuleiro (surround do tema, ver `makeVoidMaterial`). Uma textura de um canal só, alinhada
// ao mundo como o `groundMap`: 0 = em cima de uma peça, 1 = DMAX ou mais longe. Como os
// blocos estáticos, só cresce: cada peça que assenta baixa a distância à sua volta (mínimo
// com o que já havia), sem varrer o tabuleiro.

export const SEA_SIZE = 512;
/** Distância máxima guardada, em unidades do mundo (o resto vale "longe"). */
export const SEA_DMAX = 6;
const TEXEL = (GROUND_EXTENT * 2) / SEA_SIZE;

/** Distância euclidiana de (ax, az) (ambos ≥ 0, relativos ao centro) ao hexágono flat-top de apótema INR; negativa dentro. */
function hexDist(ax: number, az: number): number {
  const kx = -0.8660254, ky = 0.5, kz = 0.57735027;
  const dk = 2 * Math.min(kx * ax + ky * az, 0);
  let px = ax - dk * kx, pz = az - dk * ky;
  px -= Math.max(-kz * INR, Math.min(kz * INR, px));
  pz -= INR;
  return Math.hypot(px, pz) * Math.sign(pz);
}

export class SeaMap {
  readonly data = new Uint8Array(SEA_SIZE * SEA_SIZE).fill(255);
  /** A textura recebe a curva das baías. `data` conserva as distâncias brutas para `unpreview`. */
  private pixels = this.data.slice();
  private bayPixels: { i: number; max: number; blend: number }[] = [];
  readonly texture: THREE.DataTexture;
  private dirty = false;
  /**
   * Encaixe fluido: o ponto sem deslocamento de cada texel (x, z). O inverso do deslocamento é um ponto fixo de 4 iterações com 6 senos,
   * e peças vizinhas cobrem os mesmos texels (cada peça varre ~7 unidades em volta): guardado, cada texel é resolvido uma vez só na partida.
   * NaN = ainda não calculado. A função de deslocamento é fixa na partida (`unwarpFn`); trocar de função esvazia o guardado.
   */
  private unwarped: Float32Array | null = null;
  private unwarpFn: ((x: number, z: number) => readonly [number, number]) | null = null;
  /** Pré-visualizações empilhadas: o retângulo (u0, v0, w × h) com o que havia antes. */
  private previews: { u0: number; v0: number; w: number; h: number; data: Uint8Array }[] = [];

  constructor() {
    const t = new THREE.DataTexture(this.pixels, SEA_SIZE, SEA_SIZE, THREE.RedFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    this.texture = t;
  }

  clear() {
    this.data.fill(255);
    this.previews.length = 0;
    this.bayPixels.length = 0;
    this.dirty = true;
  }

  /** Recalcula só os texels das casas afetadas pela curva, no mesmo espaço que a saia. */
  setBays(bays: ReadonlyMap<number, number>, unwarp: (x: number, z: number) => readonly [number, number]) {
    this.bayPixels.length = 0;
    for (const [key, mouth] of bays) {
      const [q, r] = unkey(key);
      const { x, z } = hexToWorld(q, r);
      const reach = 1 + FLUID_AMP;
      const u0 = Math.max(0, Math.floor((x - reach + GROUND_EXTENT) / TEXEL)), u1 = Math.min(SEA_SIZE - 1, Math.ceil((x + reach + GROUND_EXTENT) / TEXEL));
      const v0 = Math.max(0, Math.floor((z - reach + GROUND_EXTENT) / TEXEL)), v1 = Math.min(SEA_SIZE - 1, Math.ceil((z + reach + GROUND_EXTENT) / TEXEL));
      for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) {
        const [wx, wz] = unwarp((u + 0.5) * TEXEL - GROUND_EXTENT, (v + 0.5) * TEXEL - GROUND_EXTENT);
        const [cq, cr] = worldToHex(wx, wz);
        if (cq !== q || cr !== r) continue;
        const dx = wx - x, dz = wz - z;
        const blend = bayBlend(mouth, dx, dz);
        // A espuma do mar aberto é larga demais para a escala da baía. A faixa estreita acompanha as margens, com água visível no meio.
        const distance = bayWaterDistance(mouth, dx, dz) * 1.55;
        if (blend) this.bayPixels.push({ i: v * SEA_SIZE + u, max: distance * 255 / SEA_DMAX, blend });
      }
    }
    this.dirty = true;
  }

  /** Como `add`, para uma peça que ainda não assentou (fantasma, queda): guarda o que havia e `unpreview` devolve. */
  preview(q: number, r: number, margin = 0, unwarp?: (x: number, z: number) => readonly [number, number]) {
    const { x: cx, z: cz } = hexToWorld(q, r);
    const reach = 1 + SEA_DMAX;
    const u0 = Math.max(0, Math.floor((cx - reach + GROUND_EXTENT) / TEXEL)), u1 = Math.min(SEA_SIZE - 1, Math.ceil((cx + reach + GROUND_EXTENT) / TEXEL));
    const v0 = Math.max(0, Math.floor((cz - reach + GROUND_EXTENT) / TEXEL)), v1 = Math.min(SEA_SIZE - 1, Math.ceil((cz + reach + GROUND_EXTENT) / TEXEL));
    const w = u1 - u0 + 1, h = v1 - v0 + 1;
    if (w <= 0 || h <= 0) return;
    const keep = new Uint8Array(w * h);
    for (let v = 0; v < h; v++) keep.set(this.data.subarray((v0 + v) * SEA_SIZE + u0, (v0 + v) * SEA_SIZE + u0 + w), v * w);
    this.previews.push({ u0, v0, w, h, data: keep });
    this.add(q, r, margin, unwarp);
  }

  unpreview() {
    for (let k = this.previews.length - 1; k >= 0; k--) {
      const p = this.previews[k];
      for (let v = 0; v < p.h; v++) this.data.set(p.data.subarray(v * p.w, (v + 1) * p.w), (p.v0 + v) * SEA_SIZE + p.u0);
    }
    if (this.previews.length) this.dirty = true;
    this.previews.length = 0;
  }

  /**
   * Registra a peça da casa (q, r): a distância ao hexágono dela, até DMAX. `margin` alarga o hexágono (a saia de uma peça alta
   * desce para fora dele: a areia e a espuma começam no pé dela, não na borda da peça).
   */
  add(q: number, r: number, margin = 0, unwarp?: (x: number, z: number) => readonly [number, number]) {
    const { x: cx, z: cz } = hexToWorld(q, r);
    if (unwarp !== this.unwarpFn) {
      this.unwarpFn = unwarp ?? null;
      this.unwarped = unwarp ? new Float32Array(SEA_SIZE * SEA_SIZE * 2).fill(NaN) : null;
    }
    const cache = this.unwarped;
    const reach = 1 + SEA_DMAX;
    const u0 = Math.max(0, Math.floor((cx - reach + GROUND_EXTENT) / TEXEL)), u1 = Math.min(SEA_SIZE - 1, Math.ceil((cx + reach + GROUND_EXTENT) / TEXEL));
    const v0 = Math.max(0, Math.floor((cz - reach + GROUND_EXTENT) / TEXEL)), v1 = Math.min(SEA_SIZE - 1, Math.ceil((cz + reach + GROUND_EXTENT) / TEXEL));
    for (let v = v0; v <= v1; v++) {
      for (let u = u0; u <= u1; u++) {
        // Encaixe fluido: a peça foi desenhada deslocada, então a distância é ao hexágono de origem do ponto que o deslocamento leva até aqui.
        let wx = (u + 0.5) * TEXEL - GROUND_EXTENT, wz = (v + 0.5) * TEXEL - GROUND_EXTENT;
        if (unwarp) {
          const k = (v * SEA_SIZE + u) * 2;
          if (cache![k] !== cache![k]) [cache![k], cache![k + 1]] = unwarp(wx, wz);
          wx = cache![k];
          wz = cache![k + 1];
        }
        const az = Math.abs(wz - cz), ax = Math.abs(wx - cx);
        // Distância ao hexágono flat-top: a "norma hexagonal" menos o raio interno (as linhas de mesma distância são hexágonos
        // maiores). No fluido, a distância de verdade (euclidiana): a espuma e a areia dobram os cantos em arco, sem quina.
        const hd = (unwarp ? hexDist(ax, az) : Math.max(az, ax * 0.8660254 + az * 0.5) - INR) - margin;
        const d = hd <= 0 ? 0 : Math.round(Math.min(1, hd / SEA_DMAX) * 255);
        const i = v * SEA_SIZE + u;
        if (d < this.data[i]) this.data[i] = d;
      }
    }
    this.dirty = true;
  }

  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    this.pixels.set(this.data);
    // A curva só aproxima da orla: um fantasma ou uma peça em queda ainda pode cobrir a casa e zerar a distância.
    for (const { i, max, blend } of this.bayPixels) {
      if (this.pixels[i] > max) this.pixels[i] = Math.round(this.pixels[i] + (max - this.pixels[i]) * blend);
    }
    this.texture.needsUpdate = true;
  }
}

/**
 * Poços do pacote `?arte=poco` (A1): as casas vazias fechadas (`enclosedCells`), num canal à parte do `seaMap` e na mesma grade: 1
 * dentro do poço, 0 fora. O World escreve quando a fronteira muda; o material do entorno (mar e seco) e a laje das
 * casas vazias leem uma vez por pixel, e só com a chave.
 */
export class WellMap {
  private readonly pixels = new Uint8Array(SEA_SIZE * SEA_SIZE);
  readonly texture: THREE.DataTexture;
  private painted: [number, number, number, number][] = [];

  constructor() {
    const t = new THREE.DataTexture(this.pixels, SEA_SIZE, SEA_SIZE, THREE.RedFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    this.texture = t;
  }

  /** Valor gravado no ponto (x, z) do mundo, 0 a 255 (testes). */
  at(x: number, z: number): number {
    const u = Math.floor((x + GROUND_EXTENT) / TEXEL), v = Math.floor((z + GROUND_EXTENT) / TEXEL);
    return u < 0 || v < 0 || u >= SEA_SIZE || v >= SEA_SIZE ? 0 : this.pixels[v * SEA_SIZE + u];
  }

  /** Pinta os poços (centros no mundo): cheio até a borda do hexágono e um pouco além (o pé da parede), e some em 0,3. */
  set(centers: readonly { x: number; z: number }[]) {
    if (!centers.length && !this.painted.length) return;
    for (const [u0, u1, v0, v1] of this.painted) for (let v = v0; v <= v1; v++) this.pixels.fill(0, v * SEA_SIZE + u0, v * SEA_SIZE + u1 + 1);
    this.painted.length = 0;
    const reach = 1.5;
    for (const { x, z } of centers) {
      const u0 = Math.max(0, Math.floor((x - reach + GROUND_EXTENT) / TEXEL)), u1 = Math.min(SEA_SIZE - 1, Math.ceil((x + reach + GROUND_EXTENT) / TEXEL));
      const v0 = Math.max(0, Math.floor((z - reach + GROUND_EXTENT) / TEXEL)), v1 = Math.min(SEA_SIZE - 1, Math.ceil((z + reach + GROUND_EXTENT) / TEXEL));
      for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) {
        const hd = hexDist(Math.abs((u + 0.5) * TEXEL - GROUND_EXTENT - x), Math.abs((v + 0.5) * TEXEL - GROUND_EXTENT - z));
        const k = Math.round(255 * Math.min(1, Math.max(0, (0.45 - hd) / 0.3)));
        const i = v * SEA_SIZE + u;
        if (k > this.pixels[i]) this.pixels[i] = k;
      }
      this.painted.push([u0, u1, v0, v1]);
    }
    this.texture.needsUpdate = true;
  }
}

/** Um só por página, como o `groundMap`: o World preenche, o material do vazio lê. */
export const seaMap = new SeaMap();
export const wellMap = new WellMap();
