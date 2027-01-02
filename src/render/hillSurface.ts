import { corner, INR } from '../core/hex';
import type { HillProfile } from '../core/hills';
import { packTerraceFaces, terraceFaces, terraceHeight, TERRACE_STRIDE, type TerraceShape } from './villageTerraces';

const corners = Array.from({ length: 6 }, (_, i) => corner(i));
/** Um triângulo da malha recortado em patamares nunca chega a tantas faces (ver `terrace`). */
const TERRACE_SLOT = 4096;

/**
 * Guarda a cota nos nós da malha do chão (Encostas, modelo do GPT Astra em jogo-entrepostos 75f92e0). Quem pisa no chão (casas,
 * árvores, barcos, aldeões) lê o mesmo triângulo que a GPU desenha, em vez de reavaliar a função de altura.
 * Os nós seguem a grade dos 6 setores: (lado, a, b) com a + b ≤ divisões, o mesmo `V(a, b)` do `buildTile`.
 */
export class HillSurface {
  private stride: number;
  private values: Float32Array;
  // Patamares de vila: por triângulo recortado, onde as faces dele começam em `terraceData` e quantas são (início × TERRACE_SLOT + faces).
  // As faces ficam compactas, 9 números cada, num vetor só: como objetos (face, 3 pontos, 4 números por ponto) eram ~35 MB numa
  // partida de 300 peças, e daqui só se lê a cota.
  private terraces?: Map<number, number>;
  private terraceData: number[] = [];
  peak: number;
  private low = 0;
  /** Sem encosta nenhuma: a cota é zero em todo ponto. */
  get flat() {
    return this.peak === 0 && this.low === 0 && !this.mound;
  }
  /** Tem arrozal em patamares (`Theme.paddyFields.steps`). */
  stepped = false;
  /** Morro ou sopé da serra (`mound.ts`), somado à cota: posto pelo `buildTile` depois que casas e ruas já escolheram o lugar. */
  mound?: (x: number, z: number) => number;
  /** Centro, no espaço da peça, do morro que é relevo do chão (`World.reliefPos`): ele não tem kit. */
  knoll?: readonly [number, number];

  constructor(readonly profile: HillProfile, readonly divisions: number, height: (x: number, z: number, side: number, boundary: boolean) => number) {
    this.stride = divisions + 1;
    this.values = new Float32Array(6 * this.stride * this.stride);
    let peak = 0;
    for (let side = 0; side < 6; side++) {
      const [ax, az] = corners[side], [bx, bz] = corners[(side + 1) % 6];
      const sample = (a: number, b: number) => height((a * ax + b * bx) / divisions, (a * az + b * bz) / divisions, side, a + b === divisions);
      for (let a = 0; a <= divisions; a++) {
        for (let b = 0; b <= divisions - a; b++) {
          // O rio tem 12 subdivisões, a terra tem 6. A boca do leito continua na malha fina: os nós ímpares da borda interpolam os pares.
          const y = divisions === 12 && a + b === divisions && a % 2 ? (sample(a - 1, b + 1) + sample(a + 1, b - 1)) / 2 : sample(a, b);
          this.values[(side * this.stride + a) * this.stride + b] = y;
        }
      }
    }
    // A linha do centro a cada canto é de dois setores, e a função de altura olha o lado (margem, divisa, crista da vizinha): cada setor
    // dava ao mesmo nó a sua cota e a malha abria uma fresta ao longo da linha (junto ao canto entre uma borda de água e uma seca, via-se
    // a parede lateral da peça por ela, como uma lasca escura). O nó fica com a média dos dois, e o centro com a dos seis.
    const at = (side: number, a: number, b: number) => (side * this.stride + a) * this.stride + b;
    for (let k = 0; k < 6; k++) {
      const prev = (k + 5) % 6;
      for (let t = 1; t <= divisions; t++) {
        const i = at(k, t, 0), j = at(prev, 0, t), y = (this.values[i] + this.values[j]) / 2;
        this.values[i] = this.values[j] = y;
      }
    }
    let center = 0;
    for (let k = 0; k < 6; k++) center += this.values[at(k, 0, 0)] / 6;
    for (let k = 0; k < 6; k++) this.values[at(k, 0, 0)] = center;
    for (const y of this.values) {
      peak = Math.max(peak, y);
      this.low = Math.min(this.low, y);
    }
    this.peak = Math.fround(peak);
  }

  node(side: number, a: number, b: number) {
    return this.values[(side * this.stride + a) * this.stride + b];
  }

  /** A mesma grade, sem patamar nenhum. */
  bare(): HillSurface {
    return Object.assign(Object.create(HillSurface.prototype), this, { terraces: undefined, terraceData: [] });
  }

  /** Subdivide só o triângulo que ganhou patamar. A grade original ainda governa as emendas. */
  terrace(side: number, a: number, b: number, upper: boolean, strength: readonly [number, number, number], shape?: TerraceShape) {
    const n = this.node(side, a + 1, b), m = this.node(side, a, b + 1);
    const heights = upper ? [n, this.node(side, a + 1, b + 1), m] as const : [this.node(side, a, b), n, m] as const;
    const faces = terraceFaces(heights, strength, shape);
    for (const { points } of faces) for (const p of points) this.peak = Math.max(this.peak, p.y);
    const index = (side * this.stride + a) * this.stride + b;
    (this.terraces ??= new Map()).set(index * 2 + Number(upper), (this.terraceData.length / TERRACE_STRIDE) * TERRACE_SLOT + faces.length);
    packTerraceFaces(faces, this.terraceData);
    return faces;
  }

  /** Altura no ponto local (x, z) (origem da peça), pela interpolação dos triângulos da malha. */
  at(x: number, z: number, base = false) {
    const h = this.plain(x, z, base);
    return this.mound ? h + this.mound(x, z) : h;
  }

  private plain(x: number, z: number, base: boolean) {
    // Setor de 60° por produtos vetoriais (o `atan2` pesava: o desenho dos decalques chama `at` sete vezes por triângulo). Perto da
    // divisa entre dois setores o sinal é incerto e vale o `atan2`, então o resultado é sempre o de antes.
    let side = -1;
    for (let k = 0; k < 6; k++) {
      const c0 = corners[k], c1 = corners[(k + 1) % 6];
      const s0 = c0[0] * z - c0[1] * x, s1 = c1[0] * z - c1[1] * x;
      if (s0 >= 0 && s1 < 0) {
        if (s0 > 1e-9 && -s1 > 1e-9) side = k;
        break;
      }
    }
    if (side < 0) side = (Math.floor((Math.atan2(z, x) * 3) / Math.PI) + 6) % 6;
    const [ax, az] = corners[side], [bx, bz] = corners[(side + 1) % 6];
    let u = Math.max(0, ((x * bz - z * bx) * this.divisions) / INR), v = Math.max(0, ((z * ax - x * az) * this.divisions) / INR);
    const sum = u + v;
    if (sum > this.divisions) {
      u *= this.divisions / sum;
      v *= this.divisions / sum;
    }
    const a = Math.min(this.divisions, Math.floor(u)), b = Math.min(this.divisions, Math.floor(v)), i = (side * this.stride + a) * this.stride + b;
    if (a + b >= this.divisions) return this.values[i];
    const du = u - a, dv = v - b, h1 = this.values[i + this.stride], h2 = this.values[i + 1];
    const upper = du + dv > 1 && a + b + 1 < this.divisions;
    const slot = base ? undefined : this.terraces?.get(i * 2 + Number(upper));
    if (slot !== undefined) {
      const h = terraceHeight(this.terraceData, Math.floor(slot / TERRACE_SLOT), slot % TERRACE_SLOT, upper ? du + dv - 1 : du, upper ? 1 - du : dv);
      if (h !== undefined) return h;
    }
    if (!upper) return this.values[i] * (1 - du - dv) + h1 * du + h2 * dv;
    return (1 - dv) * h1 + (1 - du) * h2 + (du + dv - 1) * this.values[i + this.stride + 1];
  }

  snapshot(seed: number) {
    const samples: number[] = [];
    for (let side = 0; side < 6; side++) {
      const [ax, az] = corners[side], [bx, bz] = corners[(side + 1) % 6];
      for (let a = 0; a <= this.divisions; a++) for (let b = 0; b <= this.divisions - a; b++) samples.push(this.at((a * ax + b * bx) / this.divisions, (a * az + b * bz) / this.divisions));
    }
    return { seed, stage: this.profile.stage, landform: this.profile.landform, peak: this.peak, samples };
  }
}

/** As superfícies das peças postas, por casa. Toda mudança avisa quem guarda alturas do chão (`Life.invalidateGround`). */
export class Surfaces extends Map<number, HillSurface | undefined> {
  constructor(private changed: () => void) {
    super();
  }

  override set(key: number, hill: HillSurface | undefined) {
    super.set(key, hill);
    this.changed();
    return this;
  }

  override delete(key: number) {
    const had = super.delete(key);
    if (had) this.changed();
    return had;
  }

  override clear() {
    super.clear();
    this.changed();
  }
}
