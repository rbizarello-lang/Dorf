import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, cross, exp, float, floor, fract, hash, instanceIndex, mix, mod, normalize, positionGeometry, positionPrevious, sin, smoothstep, step, texture, uniform, uv, vec2, vec3, dot, cos } from 'three/tsl';
import { mulberry32 } from '../core/rng';
import { WIND_FREQ, WIND_SPEED } from '../core/worldRhythm';
import { AR, FRONT, FRONT_LEN, FRONT_SPEED, clearingAt } from './front';
import { FX } from './fx';
import { U, cloudClear, noiseTex } from './materials';
import { PLUME, bakePlume } from './plumeBake';

// Protótipos do ar (`?ar=`, ver front.ts): véus de chuva, fachos e arco-íris depois dela, fumaça em coluna e fitas de vento.
// Um draw call por malha; tudo anda no shader, pelo tempo do mundo.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

function strips(n: number, sx: number, sy: number, attrs: Record<string, number>) {
  const base = new THREE.PlaneGeometry(1, 1, sx, sy);
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(base.index);
  g.setAttribute('position', base.getAttribute('position'));
  g.setAttribute('uv', base.getAttribute('uv'));
  for (const [k, size] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size));
  g.instanceCount = n;
  return g;
}
const seeds = (g: THREE.InstancedBufferGeometry, name: string, seed: number) => {
  const a = g.getAttribute(name) as THREE.InstancedBufferAttribute, R = mulberry32(seed);
  for (let i = 0; i < a.array.length; i++) (a.array as Float32Array)[i] = R();
};
const soft = (additive: boolean) => new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, order: number) => {
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = order;
  return o;
};
const gust = (xz: N, drift: N): N => texture(noiseTex, xz.mul(WIND_FREQ.gust).sub(drift.mul(WIND_SPEED.gust * WIND_FREQ.gust))).level(float(0)).g;

export class AirLayer {
  readonly group = new THREE.Group();
  /** Ilha (centro e raio), para a frente e o arco. */
  private isle = { x: 0, z: 0, r: 6 };
  private age = -1;
  private bowSet = false;
  private bow = { at: uniform(new THREE.Vector3()), side: uniform(new THREE.Vector3(1, 0, 0)), r: uniform(8), k: uniform(0) };
  private center = uniform(new THREE.Vector2());
  private reach = uniform(8);
  private smokeColor = uniform(new THREE.Color('#ffffff'));
  private share = uniform(0.4);
  private plumes: THREE.InstancedBufferGeometry | null = null;
  /** Milissegundos do cálculo da folha de fumaça na abertura. */
  bakeMs = 0;

  constructor() {
    if (AR.has('frente')) this.group.add(this.veils());
    if (AR.has('sol')) this.group.add(this.shafts(), this.rainbow());
    if (AR.has('vento')) this.group.add(this.ribbons());
    if (AR.has('fumaca')) this.group.add(this.columns());
  }

  /** Véus de chuva: cartões altos dentro da frente, que se leem com a ilha inteira na tela. */
  private veils() {
    const g = strips(34, 1, 1, { aS: 4 });
    seeds(g, 'aS', 5);
    const s = attribute('aS', 'vec4');
    const m = soft(false);
    const perp = vec2(FRONT.dir.y.negate(), FRONT.dir.x);
    const place = (lead: N) => {
      const along = lead.sub(1.2).sub(s.x.mul(FRONT_LEN - 2.4));
      const across = s.y.sub(0.5).mul(2).mul(this.reach.add(2)).add(dot(this.center, perp));
      return FRONT.dir.mul(along).add(perp.mul(across));
    };
    const H = 3.4, W = 3.6;
    m.positionNode = Fn(() => {
      const c = place(FRONT.lead).toVar(), p0 = place(FRONT.lead.sub(U.dt.mul(FRONT_SPEED))).toVar();
      const y = positionGeometry.y.add(0.5);
      // A chuva cai inclinada para o rumo do vento: o alto do véu vai atrás.
      const local = vec3(FX.right.x, 0, FX.right.z).normalize().mul(positionGeometry.x.mul(W).mul(s.w.mul(0.6).add(0.8)));
      const lean = vec3(FRONT.dir.x, 0, FRONT.dir.y).mul(y.mul(-0.75));
      const up = vec3(0, y.mul(H).sub(0.15), 0);
      positionPrevious.assign(vec3(p0.x, 0, p0.y).add(local).add(lean).add(up));
      return vec3(c.x, 0, c.y).add(local).add(lean).add(up);
    })();
    const q = uv();
    // Riscos: o ruído esticado na vertical, descendo; duas camadas de larguras diferentes.
    const fine = texture(noiseTex, vec2(q.x.mul(4.2).add(s.z.mul(9)), q.y.mul(0.2).add(U.time.mul(0.34)).add(s.w))).b;
    const wide = texture(noiseTex, vec2(q.x.mul(0.8).add(s.w.mul(5)), q.y.mul(0.07).add(U.time.mul(0.17)).add(s.z))).g;
    const rain = smoothstep(0.45, 0.8, fine).mul(0.6).add(smoothstep(0.3, 0.8, wide).mul(0.4));
    // A neve não risca: fica só o véu mole.
    const streak = mix(rain, smoothstep(0.25, 0.85, wide).mul(0.55), FRONT.snow);
    const edge = smoothstep(0, 0.32, q.x).mul(smoothstep(1, 0.68, q.x)).mul(smoothstep(1, 0.35, q.y)).mul(smoothstep(0, 0.07, q.y));
    m.colorNode = mix(vec3(0.72, 0.79, 0.88), vec3(0.95, 0.97, 1), streak).mul(FX.ambient);
    m.opacityNode = streak.mul(edge).mul(FRONT.on).mul(0.17);
    return mesh(g, m, 3);
  }

  /** Fachos de sol onde as nuvens abrem, na faixa que a chuva acabou de deixar. */
  private shafts() {
    const g = strips(30, 1, 1, { aS: 4 });
    seeds(g, 'aS', 11);
    const s = attribute('aS', 'vec4');
    const m = soft(true);
    const LEN = 6.5;
    const base = Fn(() => {
      const box = this.reach.add(1).mul(2);
      const d = U.windDrift.mul(WIND_SPEED.cloud);
      return this.center.add(fract(s.xy.add(d.div(box))).sub(0.5).mul(box));
    })().toVar();
    m.positionNode = Fn(() => {
      const foot = vec3(base.x, 0, base.y);
      const axis = normalize(U.sunDir);
      const side = normalize(cross(axis, cameraPosition.sub(foot)));
      const y = positionGeometry.y.add(0.5);
      const p = foot.add(axis.mul(y.mul(LEN))).add(side.mul(positionGeometry.x.mul(s.z.mul(1.1).add(0.6)).mul(y.mul(-0.35).add(1.15)))).toVar();
      positionPrevious.assign(p);
      return p;
    })();
    const q = uv();
    const k = smoothstep(0, 0.45, q.x).mul(smoothstep(1, 0.55, q.x)).mul(smoothstep(0, 0.16, q.y)).mul(smoothstep(1, 0.3, q.y));
    m.colorNode = (U.sun as N).mul(vec3(1, 0.9, 0.7));
    m.opacityNode = k.mul((clearingAt(base) as N).toVarying()).mul((smoothstep(0.6, 0.95, cloudClear(base)) as N).toVarying()).mul(s.w.mul(0.5).add(0.5)).mul(smoothstep(this.reach.mul(0.85), this.reach.mul(0.5), base.sub(this.center).length()) as N).mul(float(1).sub(U.night)).mul(0.2);
    return mesh(g, m, 4);
  }

  private rainbow() {
    const g = new THREE.RingGeometry(0.84, 1, 96, 1, 0, Math.PI);
    const m = soft(false);
    m.positionNode = Fn(() => {
      const p = this.bow.at.add(this.bow.side.mul(positionGeometry.x.mul(this.bow.r))).add(vec3(0, positionGeometry.y.mul(this.bow.r).mul(0.62), 0)).toVar();
      positionPrevious.assign(p);
      return p;
    })();
    const r = (positionGeometry.xy as N).length().sub(0.84).div(0.16);
    const band = (c: number, w: number) => smoothstep(w, 0, r.sub(c).abs());
    const col = vec3(1, 0.36, 0.3).mul(band(0.8, 0.22)).add(vec3(1, 0.78, 0.3).mul(band(0.63, 0.2))).add(vec3(0.45, 0.95, 0.5).mul(band(0.47, 0.2))).add(vec3(0.35, 0.65, 1).mul(band(0.32, 0.2))).add(vec3(0.66, 0.45, 1).mul(band(0.18, 0.18)));
    m.colorNode = col.mul(0.55).add(0.45).mul(FX.ambient).mul(1.15);
    m.opacityNode = smoothstep(0, 0.3, r).mul(smoothstep(1, 0.75, r)).mul(smoothstep(0.02, 0.4, positionGeometry.y)).mul(this.bow.k).mul(float(1).sub(U.night)).mul(0.42);
    return mesh(g, m, 1);
  }

  /** Fitas de vento: traços claros e finos que correm com a rajada e às vezes dão uma volta. */
  private ribbons() {
    const n = 8, g = strips(n, 56, 1, { aS: 4 });
    seeds(g, 'aS', 23);
    const s = attribute('aS', 'vec4');
    const m = soft(false);
    const LIFE = 7, PATH = 6.2, TAIL = 2.6;
    const at = (t: N) => {
      const c = t.div(LIFE).add(s.x);
      const turn = floor(c), k = fract(c);
      const id = turn.mul(13).add(float(instanceIndex).mul(101)).add(7);
      const box = this.reach.mul(1.2);
      const start = this.center.add(vec2(hash(id), hash(id.add(1))).sub(0.5).mul(box)).sub(U.wind.mul(PATH * 0.5));
      const head = k.mul(PATH + TAIL);
      const u = uv().x;
      const point = (uu: N) => {
        const d = head.sub(uu.oneMinus().mul(TAIL)).clamp(0, PATH);
        const perp = vec2(U.wind.y.negate(), U.wind.x);
        const side = sin(d.mul(1.25).add(hash(id.add(2)).mul(6.28))).mul(0.22);
        // A volta: num trecho do caminho o traço sobe, recua e desce (um laço em pé, no rumo do vento).
        const L0 = hash(id.add(3)).mul(1.5).add(2.2), a = d.sub(L0).div(1.7).clamp(0, 1).mul(6.2832), on = step(0.45, hash(id.add(4)));
        const along = d.add(sin(a).mul(0.3).mul(on)).sub(d.sub(L0).clamp(0, 1.7).mul(0.55).mul(on));
        const y = hash(id.add(5)).mul(0.5).add(0.75).add(cos(a).oneMinus().mul(0.27).mul(on)).add(sin(d.mul(0.8)).mul(0.07));
        const xz = start.add(U.wind.mul(along)).add(perp.mul(side));
        return vec3(xz.x, y, xz.y);
      };
      const p = point(u), tan = point(u.add(0.012)).sub(point(u.sub(0.012)));
      const side = normalize(cross(tan.add(vec3(0, 1e-4, 0)), cameraPosition.sub(p)));
      const w = sin(u.mul(3.1416)).pow(0.7).mul(0.0085).mul(FX.scale);
      return { p: p.add(side.mul(positionGeometry.y.mul(2).mul(w))), k, xz: p.xz };
    };
    m.positionNode = Fn(() => {
      const now = at(U.time);
      positionPrevious.assign(at(U.time.sub(U.dt)).p);
      return now.p;
    })();
    const c = fract(U.time.div(LIFE).add(s.x));
    const u = uv().x;
    m.colorNode = vec3(1, 1, 0.98).mul(FX.ambient);
    m.opacityNode = sin(u.mul(3.1416)).mul(smoothstep(0, 0.15, c)).mul(smoothstep(1, 0.72, c)).mul(smoothstep(1, 0.55, uv().y.sub(0.5).abs().mul(2))).mul(0.3);
    return mesh(g, m, 3);
  }

  /** Uma coluna por chaminé acesa: cartão dobrado pelo vento, com a folha de quadros calculada na abertura. */
  private columns() {
    const t0 = performance.now();
    const { w, h, cols, rows } = PLUME, frames = cols * rows;
    const tex = new THREE.DataTexture(bakePlume(), cols * w, rows * h, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    this.bakeMs = performance.now() - t0;
    const g = strips(1, 1, 10, { aC: 4 });
    g.instanceCount = 0;
    this.plumes = g;
    const a = attribute('aC', 'vec4');
    const m = soft(false);
    m.fog = true;
    const size = float(1).add(fract(a.w.mul(7.3)).mul(0.5)).mul(0.62);
    const at = (drift: N) => {
      const y = positionGeometry.y.add(0.5);
      const gu = smoothstep(0.3, 0.7, gust(a.xz, drift));
      const bend = y.pow(1.7).mul(gu.mul(0.34).add(0.08)).mul(size);
      const p = a.xyz.add(vec3(U.wind.x, 0, U.wind.y).mul(bend)).add(vec3(0, y.mul(size).mul(0.72).mul(gu.mul(-0.28).add(1)).sub(0.015), 0));
      return p.add(vec3(FX.right.x, 0, FX.right.z).normalize().mul(positionGeometry.x.mul(0.36).mul(size)));
    };
    m.positionNode = Fn(() => {
      positionPrevious.assign(at(U.windDrift.sub(U.wind.mul(U.dt))));
      return at(U.windDrift);
    })();
    const f = U.time.mul(7).add(a.w.mul(frames * 5));
    const read = (i: N) => {
      const k = mod(i, frames);
      const cell = vec2(mod(k, cols), floor(k.div(cols)));
      return texture(tex, cell.add(uv().mul(vec2((w - 1) / w, (h - 1) / h)).add(vec2(0.5 / w, 0.5 / h))).div(vec2(cols, rows)));
    };
    const s = mix(read(floor(f)), read(floor(f).add(1)), fract(f));
    // Luz: o sol pela esquerda, pela direita ou por cima conforme o rumo dele na tela, mais o céu.
    const across = dot(normalize(U.sunDir), FX.right).mul(0.5).add(0.5);
    const sun = mix(s.r, s.g, across).mul(0.6).add(s.b.mul(0.5));
    m.colorNode = (this.smokeColor as N).mul((FX.ambient as N).mul(0.62).add((U.sun as N).mul(sun).mul(float(1).sub(U.night.mul(0.75))).mul(0.5)));
    // Quantas chaminés estão acesas: mais no frio e à noite, menos no verão ao meio-dia.
    const lit = smoothstep(0, 0.08, this.share.sub(fract(a.w.mul(3.7))));
    m.opacityNode = s.a.mul(lit).mul(0.72).mul(float(1).sub(exp(uv().y.mul(-60))));
    return mesh(g, m, 2);
  }

  /** Lista de chaminés do mapa (x, y, z já no mundo), só quando muda. */
  setChimneys(list: Float32Array) {
    const g = this.plumes;
    if (!g) return;
    g.setAttribute('aC', new THREE.InstancedBufferAttribute(list, 4));
    g.instanceCount = list.length / 4;
  }

  setIsle(x: number, z: number, r: number) {
    this.isle = { x, z, r };
    this.center.value.set(x, z);
    this.reach.value = r;
  }

  /** Começa a frente de chuva ou de neve; `age` = segundos já andados (capturas). */
  startFront(kind: 'rain' | 'snow', age = 0) {
    FRONT.dir.value.copy(U.wind.value);
    FRONT.snow.value = kind === 'snow' ? 1 : 0;
    FRONT.on.value = 1;
    this.age = age;
    this.bowSet = false;
  }

  /** Segundos que a frente leva para atravessar a ilha. */
  get crossing() {
    return (this.isle.r * 2 + FRONT_LEN + 3) / FRONT_SPEED;
  }

  /** Força da chuva sobre a ilha como um todo (luz geral e som). */
  get strength() {
    if (this.age < 0) return 0;
    const u = this.age / this.crossing;
    return THREE.MathUtils.smoothstep(u, 0.02, 0.3) * (1 - THREE.MathUtils.smoothstep(u, 0.62, 1));
  }

  tick(dt: number, camera: THREE.Camera, smoke: string, cold: number) {
    this.smokeColor.value.set(smoke).lerp(new THREE.Color(1, 1, 1), 0.45);
    this.share.value = Math.min(1, 0.5 + 0.4 * cold + 0.25 * U.night.value);
    if (this.age < 0) return;
    this.age += dt;
    const s0 = this.isle.x * FRONT.dir.value.x + this.isle.z * FRONT.dir.value.y - this.isle.r - 2;
    FRONT.lead.value = s0 + this.age * FRONT_SPEED;
    const over = this.age - this.crossing;
    // Depois da última faixa molhada secar, a frente sai de cena.
    FRONT.on.value = 1 - THREE.MathUtils.smoothstep(over, 25, 45);
    this.bow.k.value = FRONT.snow.value ? 0 : THREE.MathUtils.smoothstep(over, -13, -4) * (1 - THREE.MathUtils.smoothstep(over, 12, 24));
    const dir = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2).setY(0).normalize();
    if (this.bow.k.value < 0.01 || !this.bowSet) {
      this.bowSet = true;
      this.bow.at.value.set(this.isle.x, -0.3, this.isle.z).addScaledVector(dir, -this.isle.r * 0.3);
      this.bow.side.value.set(dir.z, 0, -dir.x);
      this.bow.r.value = this.isle.r * 0.68;
    }
    if (over > 45) this.age = -1;
  }

  /** A chuva em curso, para o clima do jogo. */
  get active() {
    return this.age >= 0 && this.age < this.crossing;
  }
}
