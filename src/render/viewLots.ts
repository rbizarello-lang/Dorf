import * as THREE from 'three/webgpu';
import { KitMesh } from './kitMesh';
import { instGeometry } from './lib';
import type { Pool } from './pool';
import { retire } from './retire';
import { widen } from './updateRange';

// Plantas rasteiras (lavoura, capim, flores): só as que estão na tela vão à placa.
//
// O lote de um tipo de planta cobre o mapa inteiro e não tem como ser recortado: com 300 peças na Holanda, a câmera na vila mandava
// 1,35 milhão de triângulos de tulipa, flor e capim, um terço da cena, quase todos fora do quadro. Aqui cada lote grande ganha uma
// segunda malha só com as plantas do quadro (mais uma margem), desenhada no lugar da dele: a imagem é a mesma e não há draw call a
// mais. Dividir o lote por região (`?lotes=`) poupa menos e custa chamadas. Estas plantas não fazem sombra, então nenhum outro passe
// precisa das que ficam de fora. Vale também na vista de jogo e de longe: com 1.000 peças, a 22 de distância, quatro em cada cinco
// plantas ainda estão fora do quadro. Lote que aparece quase todo é desenhado inteiro, sem cópia, menos na
// forma do meio, que o lote não tem.

/** `?plantas=base` desenha os lotes inteiros, como antes. */
export const plantsInView = typeof window === 'undefined' || new URLSearchParams(window.location?.search).get('plantas') !== 'base';

/**
 * A lista vale enquanto a câmera anda menos de `STEP` e gira menos de `TURN` (radianos). Ela leva as plantas até `SLACK` fora do
 * quadro (o passo, mais o corpo da planta) e, para o giro, uma margem que cresce com a distância: ao longe um giro pequeno varre muito.
 */
const STEP = 0.6, TURN = 0.04, SLACK = 1.2;
/** Lote pequeno não paga a segunda malha. */
const MIN = 300;
/** Com mais do que esta parte do lote no quadro, a cópia custaria mais do que poupa. */
const MOST = 0.75;

const vp = new THREE.Matrix4();

export class ViewLots {
  private readonly lots = new Map<Pool, { mesh?: KitMesh; whole: boolean; geo: THREE.BufferGeometry; cap: number; rev: number; round: number; at: Float32Array }>();
  private readonly eye = new THREE.Vector3(1e9, 1e9, 1e9);
  private readonly pose = new THREE.Quaternion();
  private lens = 0;
  private round = 0;

  constructor(private readonly root: THREE.Object3D) {}

  /**
   * Troca a malha dos lotes `pools` (já com a visibilidade do quadro decidida) pela das plantas na tela. Com `on` falso, devolve
   * os lotes inteiros. Chamado a cada quadro, depois de a câmera andar. `shape` dá a forma em que as plantas do lote são desenhadas
   * nesta vista (`Lib.midGeo`), quando não é a do próprio lote.
   */
  sync(pools: Iterable<Pool>, on: boolean, camera: THREE.PerspectiveCamera, shape?: (p: Pool) => THREE.BufferGeometry | null) {
    if (!on) {
      for (const lot of this.lots.values()) if (lot.mesh) lot.mesh.visible = false;
      return;
    }
    const lens = camera.projectionMatrix.elements[0] * 1e3 + camera.projectionMatrix.elements[5];
    if (camera.position.distanceTo(this.eye) > STEP || camera.quaternion.angleTo(this.pose) > TURN || Math.abs(lens - this.lens) > 1) {
      this.eye.copy(camera.position);
      this.pose.copy(camera.quaternion);
      this.lens = lens;
      this.round++;
      camera.updateMatrixWorld();
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    }
    for (const p of pools) {
      let lot = this.lots.get(p);
      const use = p.mesh.visible && p.live >= MIN;
      if (!use) {
        if (lot?.mesh) lot.mesh.visible = false;
        continue;
      }
      const geo = shape?.(p) ?? p.shape;
      if (!lot || lot.geo !== geo || lot.rev !== p.rev || lot.round !== this.round) lot = this.fill(p, lot, geo);
      p.mesh.visible = lot.whole;
      if (lot.mesh) lot.mesh.visible = !lot.whole && lot.mesh.count > 0;
    }
  }

  private fill(p: Pool, lot: ReturnType<typeof this.lots.get>, geo: THREE.BufferGeometry) {
    const from = p.mesh.instanceMatrix.array as Float32Array, tone = p.mesh.geometry.getAttribute('iColor').array as Float32Array;
    const e = vp.elements;
    // Um passo de `SLACK` no mundo muda a coordenada de recorte até isto (e `w` até `SLACK`).
    const px = Math.hypot(e[0], e[4], e[8]), py = Math.hypot(e[1], e[5], e[9]);
    const sx = SLACK * (px + 1), sy = SLACK * (py + 1);
    // Um giro de `TURN` em qualquer eixo muda a coordenada em até esta fração de `w`.
    const kx = 1 + TURN * (px + px / py + 1 / px + 1 / py), ky = 1 + TURN * (py + py / px + 1 / px + 1 / py);
    // As posições à parte, juntas: com a câmera andando só elas são lidas do lote inteiro (as matrizes são cinco vezes maiores).
    let at = lot?.at;
    if (!at || lot!.rev !== p.rev) {
      if (!at || at.length < p.count * 3) at = new Float32Array(Math.ceil(p.count * 1.5) * 3);
      for (let i = 0, o = 0, a = 0; i < p.count; i++, o += 16, a += 3) {
        // Vaga solta (escala zero): `NaN` reprova em qualquer comparação.
        at[a] = from[o] === 0 && from[o + 2] === 0 && from[o + 5] === 0 ? NaN : from[o + 12];
        at[a + 1] = from[o + 13];
        at[a + 2] = from[o + 14];
      }
    }
    const [e0, e1, , e3, e4, e5, , e7, e8, e9, , e11, e12, e13, , e15] = e;
    const seen = this.seen;
    seen.length = 0;
    for (let i = 0, a = 0; i < p.count; i++, a += 3) {
      const x = at[a], y = at[a + 1], z = at[a + 2];
      const w = e3 * x + e7 * y + e11 * z + e15;
      if (w >= -SLACK && Math.abs(e0 * x + e4 * y + e8 * z + e12) <= w * kx + sx && Math.abs(e1 * x + e5 * y + e9 * z + e13) <= w * ky + sy) seen.push(i);
    }
    if (!lot) this.lots.set(p, (lot = { whole: false, geo, cap: 0, rev: 0, round: 0, at }));
    lot.at = at;
    lot.rev = p.rev;
    lot.round = this.round;
    // Na forma do meio não há atalho: a malha do lote só tem a forma dele, e o campo todo à vista ia à placa com a planta cheia.
    lot.whole = geo === p.shape && seen.length > p.live * MOST;
    if (lot.geo !== geo || (!lot.whole && lot.cap < seen.length)) {
      if (lot.mesh) this.drop(lot.mesh);
      lot.mesh = undefined;
      lot.geo = geo;
      lot.cap = 0;
    }
    if (lot.whole) return lot;
    if (!lot.mesh) {
      const cap = Math.max(1024, Math.ceil(seen.length * 1.5));
      const mesh = new KitMesh(instGeometry(geo, cap), p.mesh.material as THREE.Material, cap);
      mesh.receiveShadow = true;
      // Já é o recorte do quadro.
      mesh.frustumCulled = false;
      this.root.add(mesh);
      lot.mesh = mesh;
      lot.cap = cap;
    }
    const im = lot.mesh.instanceMatrix, ic = lot.mesh.geometry.getAttribute('iColor') as THREE.InstancedBufferAttribute;
    const to = im.array as Float32Array, dye = ic.array as Float32Array;
    // A sebe do chá usa o material dos esculpidos, que sorteia a pincelada pela vaga: a planta leva a que tem no lote (como as casas em
    // `StreetHouses`), senão a tinta dela trocaria a cada lista nova.
    const own = !!(p.mesh.material as THREE.Material).userData.melts;
    for (let n = 0; n < seen.length; n++) {
      const a = seen[n] * 16, b = n * 16, c = seen[n] * 3, d = n * 3;
      // Na mão: `subarray` por planta custaria mais que a cópia.
      for (let k = 0; k < 16; k++) to[b + k] = from[a + k];
      if (own) to[b + 7] = (seen[n] + 1) / 65536;
      dye[d] = tone[c];
      dye[d + 1] = tone[c + 1];
      dye[d + 2] = tone[c + 2];
    }
    lot.mesh.count = seen.length;
    if (seen.length) {
      widen(im, 0, seen.length * 16);
      widen(ic, 0, seen.length * 3);
      im.needsUpdate = ic.needsUpdate = true;
      // A vaga trocou de planta, a planta não andou: sem isto o TRAA leria um salto e borraria um quadro.
      lot.mesh.settle();
    }
    return lot;
  }
  private readonly seen: number[] = [];

  /** Quantas plantas foram à placa e em quantos lotes (`window.__arvores`). */
  stats() {
    const live = [...this.lots.values()].filter((l) => l.mesh?.visible);
    return { lots: live.length, plants: live.reduce((n, l) => n + l.mesh!.count, 0) };
  }

  private drop(mesh: KitMesh) {
    this.root.remove(mesh);
    mesh.geometry.dispose();
    retire(mesh);
  }

  /** Reconstrução do mapa: os lotes de origem saíram. */
  clear() {
    for (const lot of this.lots.values()) if (lot.mesh) this.drop(lot.mesh);
    this.lots.clear();
    this.eye.setScalar(1e9);
  }
}
