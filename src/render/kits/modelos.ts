// Piloto de modelos prontos (`?modelos`): desfaz o binário de `modelos.data.ts` (gerado por scripts/modelos.mjs a partir de
// acervos CC0) num kit igual aos desenhados em código: triângulos soltos com `color`, `tint` e `glow`, sombreamento por face.
// Não há textura nem esqueleto, e nada é baixado: o modelo viaja dentro do arquivo único do jogo.
import * as THREE from 'three/webgpu';
import { MODELOS, MODELOS_LONGE, PRIMARIAS, type ModeloId } from './modelos.data';

export { MODELOS, MODELOS_LONGE, PRIMARIAS, type ModeloId };

/** Os ids dos modelos, para listas e validação. */
export const MODELO_IDS = Object.keys(MODELOS) as ModeloId[];

/** Tom guardado (0 a 255) de um vértice de cor primária que vale "igual à primária" (ver o formato em scripts/modelos.mjs). */
const TONE_UNIT = 200;

/**
 * Geometria do modelo `id`, no formato dos kits. As partes de cor primária do modelo (o casco do bote, a lona da barraca)
 * recebem `primary`, se vier; sem ela ficam em branco com `tint` = 1, e é a cor da instância que as pinta.
 * `far` pede a versão leve de longe (`MODELOS_LONGE`); devolve null se o modelo não tem uma.
 */
export function modeloGeometry(id: ModeloId, primary?: THREE.ColorRepresentation): THREE.BufferGeometry;
export function modeloGeometry(id: ModeloId, primary: THREE.ColorRepresentation | undefined, far: true): THREE.BufferGeometry | null;
export function modeloGeometry(id: ModeloId, primary?: THREE.ColorRepresentation, far = false): THREE.BufferGeometry | null {
  const data = far ? MODELOS_LONGE[id] : MODELOS[id];
  if (!data) return null;
  const bin = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const dv = new DataView(bin.buffer);
  const nv = dv.getUint16(0, true), nt = dv.getUint16(2, true);
  const min = [0, 1, 2].map((k) => dv.getFloat32(4 + k * 4, true)), span = [0, 1, 2].map((k) => dv.getFloat32(16 + k * 4, true));
  const vp = 28, vc = vp + nv * 6, ix = vc + nv * 4, wide = nv > 256;
  const pos = new Float32Array(nt * 9), col = new Float32Array(nt * 9), tint = new Float32Array(nt * 3), glow = new Float32Array(nt * 3);
  const c = new THREE.Color(), prim = primary === undefined ? null : new THREE.Color(primary);
  for (let i = 0; i < nt * 3; i++) {
    const v = wide ? dv.getUint16(ix + i * 2, true) : bin[ix + i];
    for (let k = 0; k < 3; k++) pos[i * 3 + k] = min[k] + (dv.getUint16(vp + v * 6 + k * 2, true) / 65535) * span[k];
    const o = vc + v * 4;
    if (bin[o + 3] === 1) {
      const f = bin[o] / TONE_UNIT;
      if (prim) c.copy(prim).multiplyScalar(f);
      else c.setScalar(f), (tint[i] = 1);
    } else {
      c.setRGB(bin[o] / 255, bin[o + 1] / 255, bin[o + 2] / 255, THREE.SRGBColorSpace);
      // Papel 2: acende à noite, como as janelas (a chama do lampião).
      if (bin[o + 3] === 2) glow[i] = 1;
    }
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 1));
  g.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  g.computeVertexNormals();
  return g;
}
