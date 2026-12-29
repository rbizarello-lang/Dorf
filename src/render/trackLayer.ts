import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cross, float, length, max, mix, positionGeometry, positionPrevious, smoothstep, step, texture, uniform, uv, vec2, vec3 } from 'three/tsl';
import { FX } from './fx';
import { noiseTex } from './materials';

// Rastros de quem anda (docs/propostas/efeitos-de-chao): passos, cascos, rodas e esquis na neve, na areia e no barro. Uma malha só, com
// vagas em anel: a marca nova toma a vaga da mais velha, a idade sai no shader (nascimento contra o relógio dos rastros), e na CPU só se
// escreve quando alguém dá um passo. Só aparência: fora do save e das regras.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

/** Quantas marcas cabem no mapa ao mesmo tempo (dois triângulos cada). */
export const TRACK_CAP = 1600;
const GAIT = { foot: 0, hoof: 1, wheel: 2, ski: 3 } as const;
export type Tread = keyof typeof GAIT;
/** Onde a marca fica: a cor da cova, quanto ela escurece o chão e por quantos segundos do mundo dura. A areia corre e a apaga antes. */
export const SOILS = {
  snow: { color: [0.1, 0.17, 0.34], alpha: 0.5, life: 55 },
  sand: { color: [0.26, 0.14, 0.05], alpha: 0.42, life: 22 },
  mud: { color: [0.03, 0.016, 0.01], alpha: 0.72, life: 38 },
} as const;
export type Soil = keyof typeof SOILS;

/** O chão que guarda marca no ponto: neve assentada, barro (via solta e molhada) ou areia; em terra seca, relva e calçada, nenhum. */
export function soilAt(o: { snow: number; loose: boolean; sandy: boolean; wet: number }): Soil | null {
  if (o.snow > 0.5) return 'snow';
  if (o.loose && o.wet > 0.35) return 'mud';
  return o.sandy ? 'sand' : null;
}

export class TrackLayer {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private at: THREE.InstancedBufferAttribute;
  private dir: THREE.InstancedBufferAttribute;
  private look: THREE.InstancedBufferAttribute;
  private now = uniform(0);
  private next = 0;
  private filled = 0;
  /** Relógio até o qual ainda há marca à vista. */
  private last = -1;

  constructor() {
    const base = new THREE.PlaneGeometry(1, 1);
    this.geo.setIndex(base.index);
    this.geo.setAttribute('position', base.getAttribute('position'));
    this.geo.setAttribute('uv', base.getAttribute('uv'));
    const attr = (name: string) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(TRACK_CAP * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(name, a);
      return a;
    };
    // `tAt`: ponto e nascimento. `tDir`: o comprimento ao longo do rumo (x, y, z do mundo) e a largura. `tLook`: andar, chão, duração, semente.
    this.at = attr('tAt');
    this.dir = attr('tDir');
    this.look = attr('tLook');
    this.geo.instanceCount = 0;
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const at = attribute('tAt', 'vec4') as N, dir = attribute('tDir', 'vec4') as N, look = attribute('tLook', 'vec4') as N;
    m.positionNode = Fn(() => {
      const along = dir.xyz, side = cross(along, vec3(0, 1, 0)).normalize().mul(dir.w);
      const p = at.xyz.add(along.mul(positionGeometry.x)).add(side.mul(positionGeometry.y)).toVar();
      positionPrevious.assign(p);
      return p;
    })();
    const q = uv().sub(0.5) as N, gait = look.x, soil = look.y;
    const oval = (c: N, r: N): N => float(1).sub(smoothstep(0.7, 1.05, length(q.sub(c).div(r))));
    // Dois pés alternados; quatro cascos, dois a dois; dois sulcos corridos, largos na roda e finos no esqui.
    const foot = max(oval(vec2(-0.25, 0.24), vec2(0.17, 0.19)), oval(vec2(0.25, -0.24), vec2(0.17, 0.19)));
    const hoof = max(max(oval(vec2(-0.33, 0.25), vec2(0.09, 0.15)), oval(vec2(-0.08, -0.25), vec2(0.09, 0.15))), max(oval(vec2(0.17, 0.27), vec2(0.09, 0.15)), oval(vec2(0.4, -0.23), vec2(0.09, 0.15))));
    const rut = (w: number): N => float(1).sub(smoothstep(w * 0.5, w, abs(abs(q.y).sub(0.36))));
    const shape = mix(mix(foot, hoof, step(0.5, gait)), mix(rut(0.12), rut(0.07), step(2.5, gait)), step(1.5, gait));
    const age = max((this.now as N).sub(at.w), 0).div(look.z);
    // Some aos pedaços: o ruído decide quais trechos enchem primeiro.
    const worn = texture(noiseTex, at.xz.mul(0.9).add(q.mul(0.03)).add(look.w)).g;
    const fade = float(1).sub(smoothstep(worn.mul(0.5).add(0.15), worn.mul(0.35).add(0.65), age)).mul(smoothstep(0, 0.002, age));
    const pick = (f: (s: (typeof SOILS)[Soil]) => N): N => mix(mix(f(SOILS.snow), f(SOILS.sand), step(0.5, soil)), f(SOILS.mud), step(1.5, soil));
    m.colorNode = pick((s) => vec3(...s.color)).mul(FX.ambient);
    // De longe os sulcos são o que se lê; as pegadas viram poeira de pixels e se apagam.
    const far = length((FX.focus as N).sub(at.xyz));
    m.opacityNode = shape.mul(fade).mul(pick((s) => float(s.alpha))).mul(float(1).sub(smoothstep(9, 14, far))).min(0.8);
    this.mesh = new THREE.Mesh(this.geo, m);
    this.mesh.name = 'rastros';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 1;
  }

  /** Uma marca do ponto `a` ao ponto `b` (o passo que acabou de ser dado), com a largura `w`. */
  add(a: THREE.Vector3Like, b: THREE.Vector3Like, w: number, gait: Tread, soil: Soil) {
    const i = this.next;
    this.next = (i + 1) % TRACK_CAP;
    this.filled = Math.min(TRACK_CAP, Math.max(this.filled, i + 1));
    const life = SOILS[soil].life * (0.85 + Math.random() * 0.3);
    this.at.setXYZW(i, (a.x + b.x) / 2, (a.y + b.y) / 2 + 0.003, (a.z + b.z) / 2, this.now.value);
    this.dir.setXYZW(i, b.x - a.x, b.y - a.y, b.z - a.z, w);
    this.look.setXYZW(i, GAIT[gait], soil === 'snow' ? 0 : soil === 'sand' ? 1 : 2, life, Math.random());
    for (const t of [this.at, this.dir, this.look]) {
      t.addUpdateRange(i * 4, 4);
      t.needsUpdate = true;
    }
    this.last = Math.max(this.last, this.now.value + life);
    this.geo.instanceCount = this.filled;
    this.mesh.visible = true;
  }

  /** Quantas marcas ainda estão à vista (testes e `__elenco`). */
  get alive() {
    let n = 0;
    for (let i = 0; i < this.filled; i++) if (this.now.value - this.at.getW(i) < this.look.getZ(i)) n++;
    return n;
  }

  /** `rush`: quantas vezes mais depressa o vento e a neve que cai enchem as marcas (1 = tempo calmo). */
  tick(dt: number, rush = 1) {
    this.now.value += dt * rush;
    if (this.mesh.visible && this.now.value > this.last) this.clear();
  }

  clear() {
    this.next = this.filled = 0;
    this.last = -1;
    this.now.value = 0;
    this.geo.instanceCount = 0;
    this.mesh.visible = false;
  }
}
