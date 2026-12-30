import * as THREE from 'three/webgpu';
import { cameraPosition, Fn, abs, atan, attribute, clamp, cos, dot, exp, float, fract, length, max, mix, normalize, positionGeometry, positionPrevious, sin, smoothstep, step, texture, uniform, uv, vec2, vec3 } from 'three/tsl';
import type { Board } from '../core/board';
import { hexToWorld } from '../core/hex';
import { T } from '../core/tiles';
import type { Theme, WeatherKind } from '../themes/types';
import { AR, rainAt } from './front';
import { FALL, U, noiseTex } from './materials';
import { FALL_D, RAPID_MARK } from './relief';
import { atmosphereStudy, livingSoil, soilDust } from './boardClarity';

// Efeitos de partículas, todos em "sprites" voltados para a câmera:
//   Sprites: poeira, fumaça e brilhos, simulados na CPU (algumas centenas);
//   Weather: neve, pétalas, folhas, poeira e pólen, simulados no shader (custo zero de CPU);
//   Fireflies: vaga-lumes sobre prados e matas à noite, também no shader.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

/** Eixos da câmera e o ponto que ela olha (atualizados pelo World a cada quadro). */
export const FX = {
  right: uniform(new THREE.Vector3(1, 0, 0)),
  up: uniform(new THREE.Vector3(0, 1, 0)),
  focus: uniform(new THREE.Vector3()),
  /** Meia largura e altura da caixa onde o clima acontece, em volta do foco. */
  box: uniform(new THREE.Vector2(10, 3)),
  /** Escala das partículas (cresce com a distância da câmera, para continuarem visíveis). */
  scale: uniform(1),
  /** Quanto de luz há (as partículas não são iluminadas; escurecem à noite). */
  ambient: uniform(new THREE.Color(1, 1, 1)),
  /** A luz que o chão plano recebe (sol mais céu): a poeira a usa, para ter a cor da terra e não a do céu. */
  ground: uniform(new THREE.Color(1, 1, 1)),
};

/** Geometria de quadrado instanciada (sem InstancedMesh: atributos próprios por instância). */
function quad(n: number, attrs: Record<string, number>) {
  const base = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(base.index);
  g.setAttribute('position', base.getAttribute('position'));
  g.setAttribute('uv', base.getAttribute('uv'));
  for (const [name, size] of Object.entries(attrs)) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size));
  g.instanceCount = 0;
  return g;
}

/**
 * Quadrado virado para a câmera, já no espaço do mundo. A posição anterior (`positionPrevious`, que o TRAA usa para o vetor de
 * movimento) passa a ser a da partícula no quadro anterior (`prev`): o vetor é o movimento dela mais o da câmera, e o TRAA a
 * acompanha. Sem isso a anterior era o vértice cru do quadrado, perto da origem do mundo, e cada
 * partícula gravava um movimento enorme e falso por cima do cenário (o vetor de movimento não é misturado pelo alfa): o TRAA
 * perdia a história nesses pixels, que ficavam serrilhados e tremiam, ou puxava a cor de outro lugar e deixava rastros de
 * contorno soltos no ar. A chuva, a neve, as pétalas, a fumaça das chaminés e os vaga-lumes cobrem muito da tela.
 */
const billboard = (center: N, local: N, prev: N) =>
  Fn(() => {
    const side = FX.right.mul(local.x).add(FX.up.mul(local.y));
    const p = center.add(side).toVar();
    positionPrevious.assign(prev.add(side));
    return p;
  })();

// ---------------------------------------------------------------- sprites na CPU

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  grow: number;
  color: THREE.Color;
  alpha: number;
  drag: number;
  gravity: number;
  seed: number;
  /** Fumaça de chaminé com a brisa (`Sprites.air`): a bola segue o vento do lugar a cada passo, e a rajada a deita mais. */
  carry?: boolean;
  /** Pó de terra: baixo, com grão e na luz do chão (`FX.ground`). */
  grit?: boolean;
}

/** Vento no ponto para a fumaça com a brisa: rumo (x, z) e rajada de 0 a 1. */
export type Air = (x: number, z: number) => { x: number; z: number; gust: number };

class SpriteLayer {
  readonly mesh: THREE.Mesh;
  private list: Particle[] = [];
  private geo: THREE.InstancedBufferGeometry;

  constructor(
    private cap: number,
    additive: boolean,
    private plume = false,
  ) {
    // `sSeed`: o sorteio da partícula, a idade dela, de 0 a 1, e se é pó de terra.
    this.geo = quad(cap, { sPos: 4, sCol: 4, sSeed: 3, sVel: 3 });
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: true });
    const sp = attribute('sPos', 'vec4');
    const sc = attribute('sCol', 'vec4');
    const seed = attribute('sSeed', 'vec3').x as N;
    // A posição do quadro anterior sai da velocidade da partícula (`sVel`, por segundo do mundo, como o `U.dt`).
    // O pó de terra nasce rente ao chão: puxado para a câmera, o cartão não entra no terreno, que o cortaria numa linha reta.
    const at = additive || plume || !soilDust ? sp.xyz : sp.xyz.add(normalize(cameraPosition.sub(sp.xyz)).mul((attribute('sSeed', 'vec3') as N).z.mul(sp.w).mul(0.45)));
    m.positionNode = billboard(at, positionGeometry.xy.mul(sp.w), at.sub(attribute('sVel', 'vec3').mul(U.dt)));
    const d = length(uv().sub(0.5));
    if (plume && AR.has('fumaca')) {
      // Vapor e fumaça de quem anda (locomotiva, facho da muralha): as volutas das chaminés (`AirLayer.columns`), uma a uma. O ruído passa de
      // uma para a vizinha (`seed` cresce de voluta em voluta), o lado do sol clareia, e com a idade só sobra o miolo dos rolos.
      const age = (attribute('sSeed', 'vec3') as N).y;
      const onScreen = (v: N) => vec2(dot(v, FX.right), dot(v, FX.up));
      const q = positionGeometry.xy.mul(sp.w).mul(1.5).add(vec2(seed.mul(0.11), seed.mul(0.043))).toVarying() as N;
      const puffy = (p: N): N => texture(noiseTex, p.mul(0.62)).g.mul(0.6).add(texture(noiseTex, p.mul(1.9)).g.mul(0.4));
      const here = puffy(q);
      const disc = float(1).sub(smoothstep(0.05, 1, d.mul(2)));
      const sun = here.sub(puffy(q.add(onScreen(normalize(U.sunDir)).mul(0.05)))).mul(4).add(0.55).clamp(0.12, 1);
      m.colorNode = sc.rgb.mul((FX.ambient as N).mul(0.44).add((U.sun as N).mul(sun).mul(float(1).sub(U.night.mul(0.75))).mul(0.5)));
      const worn = age.mul(0.24).add(0.14), body = mix(float(0.8), here, smoothstep(0.05, 0.4, age));
      m.opacityNode = sc.a.mul(disc).mul(smoothstep(worn, worn.add(0.42), body)).min(0.96);
    } else if (plume) {
      // A borda se dissolve antes do limite do quadrado. O ruído acompanha a
      // partícula, para não cintilar durante o movimento da câmera.
      const q = uv().sub(0.5);
      const noise = texture(noiseTex, uv().mul(0.28).add(vec2(seed, seed.mul(1.7)))).a;
      const radius = length(q.mul(vec2(1.24, 1))).add(noise.sub(0.5).mul(0.18));
      m.colorNode = sc.rgb.mul(FX.ambient);
      m.opacityNode = sc.a.mul(float(1).sub(smoothstep(0.04, 0.41, radius)));
    } else {
      // Bordas irregulares (fumaça "fofa"): o ruído come o contorno do disco.
      const puff = texture(noiseTex, uv().mul(0.35).add(vec2(seed, seed.mul(1.7)))).a;
      const soft = smoothstep(0.5, 0.12, d.add(puff.sub(0.5).mul(additive ? 0 : 0.35)));
      if (additive || !soilDust) {
        m.colorNode = additive ? sc.rgb : sc.rgb.mul(FX.ambient);
        m.opacityNode = sc.a.mul(soft);
      } else {
        // Pó de terra: uma nuvem achatada que se rasga em fiapos com a idade, em vez de uma bola que incha e some por igual, como vapor.
        // O grão fino é o que diz que é terra; o rolo mais cheio fica mais escuro embaixo e pega sol em cima.
        const s3 = attribute('sSeed', 'vec3') as N, q = uv().sub(0.5) as N;
        const roll = texture(noiseTex, uv().mul(0.42).add(vec2(seed.mul(1.3), seed.mul(2.1)))).g as N;
        const grain = texture(noiseTex, uv().mul(1.9).add(vec2(seed.mul(3.7), seed))).b as N;
        const flat = float(1).sub(smoothstep(0.12, 0.5, length(q.mul(vec2(1, 1.45))).add(puff.sub(0.5).mul(0.3))));
        const torn = smoothstep(s3.y.mul(0.5).sub(0.05), s3.y.mul(0.5).add(0.5), roll.mul(0.66).add(grain.mul(0.34)));
        m.colorNode = mix(sc.rgb.mul(FX.ambient), sc.rgb.mul(FX.ground).mul(roll.mul(0.3).add(q.y.mul(0.24)).add(grain.mul(0.2)).add(0.8)), s3.z);
        m.opacityNode = sc.a.mul(mix(soft, flat.mul(torn), s3.z));
      }
    }
    this.mesh = new THREE.Mesh(this.geo, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  get count() {
    return this.list.length;
  }

  add(p: Particle) {
    if (this.list.length < this.cap) this.list.push(p);
  }

  update(dt: number, air: Air | null = null) {
    const pos = this.geo.getAttribute('sPos') as THREE.InstancedBufferAttribute;
    const col = this.geo.getAttribute('sCol') as THREE.InstancedBufferAttribute;
    const sd = this.geo.getAttribute('sSeed') as THREE.InstancedBufferAttribute;
    const vel = this.geo.getAttribute('sVel') as THREE.InstancedBufferAttribute;
    const out: Particle[] = [];
    let i = 0;
    for (const p of this.list) {
      p.age += dt;
      if (p.age >= p.life) continue;
      // Idade negativa: a partícula ainda vai sair da chaminé.
      if (p.age < 0) {
        out.push(p);
        continue;
      }
      if (p.carry && air) {
        // A coluna acompanha o vento de agora, não só o da saída: puxa a velocidade de lado para a do ar, mais forte na rajada.
        const a = air(p.x, p.z), push = 0.05 + 0.11 * a.gust, k = 1 - Math.exp(-dt * 1.2);
        p.vx += (a.x * push - p.vx) * k;
        p.vz += (a.z * push - p.vz) * k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vz *= k;
      p.vy = p.vy * k - p.gravity * dt;
      const t = p.age / p.life;
      const fade = this.plume ? Math.min(1, t * 14) * (1 - t) : Math.min(1, t * 6) * (1 - t) * (p.grit ? 1 : 1 - t);
      pos.setXYZW(i, p.x, p.y, p.z, p.size * (1 + p.grow * t));
      col.setXYZW(i, p.color.r, p.color.g, p.color.b, p.alpha * fade);
      sd.setXYZ(i, p.seed, t, p.grit ? 1 : 0);
      // O passo deste quadro (antes do arrasto, que é pequeno): o TRAA acompanha a partícula em vez de apagá-la na média.
      vel.setXYZ(i, p.vx, p.vy, p.vz);
      out.push(p);
      i++;
    }
    this.list = out;
    this.geo.instanceCount = i;
    if (!i) return; // sem partícula à vista não há o que enviar
    pos.needsUpdate = col.needsUpdate = sd.needsUpdate = vel.needsUpdate = true;
  }

  clear() {
    this.list = [];
    this.geo.instanceCount = 0;
  }
}

/**
 * Espuma da bacia de uma cachoeira (R3), sobre a água da peça baixa. Atributo `fdat`: x = distância à borda da peça, y = lado,
 * z = meia-largura do rio, w = semente. Linha de impacto onde a lâmina toca a água e rastro rendado que a correnteza leva
 * para dentro da peça; transparente, sem escrever profundidade, com um fio de desvio para não brigar com a água.
 */
export function makeFoamMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const d = attribute('fdat', 'vec4');
  const b = d.x, s = d.y, W = d.z;
  const t = U.time;
  const across = abs(s).div(W);
  const hit = exp(b.sub(FALL_D).div(0.03).pow2().negate()).mul(float(1).sub(smoothstep(0.55, 1, across).mul(0.6)));
  const wake = float(1).sub(smoothstep(FALL_D, 0.21, b)).mul(smoothstep(0.015, 0.06, b)).mul(0.62);
  // O rendado anda para dentro da peça (b cresce): a coordenada soma o tempo com sinal negativo.
  const q = vec2(s.mul(5.5).add(d.w.mul(13)), b.mul(7).sub(t.mul(0.45)));
  const n = texture(noiseTex, q).b.mul(0.6).add(texture(noiseTex, q.mul(1.9).add(vec2(0.4, t.mul(-0.2)))).b.mul(0.4));
  const lace = smoothstep(0.34, 0.6, n);
  const side = float(1).sub(smoothstep(0.72, 1, across));
  const fall = clamp(hit.mul(0.55).add(hit.mul(lace).mul(0.45)).add(wake.mul(lace)), 0, 1).mul(side).mul(0.92);
  // Corredeira (semente acima de `RAPID_MARK`): línguas compridas entre as pedras. O começo e o fim de cada uma ondulam ao longo da borda,
  // então não sobra linha reta atravessando o rio; `b` negativo é rio acima.
  const wob = texture(noiseTex, vec2(s.mul(0.9).add(d.w.mul(7)), 0.31)).g.sub(0.5);
  const run = b.add(wob.mul(0.22));
  const streak = texture(noiseTex, vec2(s.mul(1.5).add(d.w.mul(5)), b.mul(0.7).sub(t.mul(0.12)))).b;
  const fleck = texture(noiseTex, vec2(s.mul(3.3).add(d.w.mul(11)), b.mul(2.1).sub(t.mul(0.2)))).b;
  const tongue = smoothstep(0.4, 0.66, streak.mul(0.6).add(fleck.mul(0.4)));
  // A malha começa em b = -0,1 (`RAPID_UP`): a espuma apaga antes dela, sem beira reta.
  const rapid = smoothstep(-0.1, -0.05, b).mul(smoothstep(-0.07, 0.02, run)).mul(float(1).sub(smoothstep(0.04, 0.34, run))).mul(tongue).mul(float(1).sub(smoothstep(0.8, 1, across)));
  m.opacityNode = mix(fall, rapid.mul(0.85), step(RAPID_MARK, d.w));
  m.colorNode = (FALL.foam as N).mul(FX.ambient);
  return m;
}

const WHITE = new THREE.Color(1, 1, 1);
/** A cor do pó que sai de um ponto do mundo; `null` = ali não sobe. */
export type Soil = (x: number, z: number) => THREE.Color | null;
const SPLASH = new THREE.Color(0.95, 0.97, 1);

/** Partículas macias (poeira e vapor de quem trabalha) vivas ao mesmo tempo; o que passa disso não nasce. */
const SOFT = 420;

/** Poeira, brilhos aditivos e fumaça das chaminés. */
export class Sprites {
  readonly group = new THREE.Group();
  private soft = new SpriteLayer(SOFT, false);
  private glow = new SpriteLayer(420, true);
  private plumes = new SpriteLayer(240, false, true);

  constructor() {
    this.group.add(this.soft.mesh, this.glow.mesh, this.plumes.mesh);
  }

  /** Quanto do lote de poeira está em uso, de 0 a 1. */
  get dustLoad() {
    return this.soft.count / SOFT;
  }

  get count() {
    return this.soft.count + this.glow.count + this.plumes.count;
  }

  /**
   * Pó de terra (`soilDust`) que sai de um círculo de raio `r`: a cor é a do chão debaixo de cada partícula (`soil`; `null` = ali não sobe pó, como
   * na água e no barro) e a altura também (`ground`), senão na encosta ele nasceria enterrado. Fica baixo, corre para fora, freia e assenta.
   */
  soilPuff(x: number, z: number, soil: Soil, ground: (x: number, z: number) => number, n: number, r: number, hex = false) {
    for (let i = 0; i < n; i++) {
      const a = ((i + Math.random() * 0.7) / n) * Math.PI * 2 + (n < 3 ? Math.random() * 6.3 : 0), c = Math.cos(a), s = Math.sin(a);
      // No pouso ele sai do contorno do hexágono (vértices em 0°, 60°...), não de um círculo.
      const sector = (((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6;
      const d = hex ? (r * Math.cos(Math.PI / 6)) / Math.cos(sector) : r * (0.9 + Math.random() * 0.25);
      const px = x + c * d, pz = z + s * d;
      // A cor é a de dentro da peça: na divisa o ponto cairia na vizinha.
      const color = soil(x + c * d * 0.9, z + s * d * 0.9);
      if (!color) continue;
      // Corre rente à ladeira: `run` é até onde o arrasto o deixa ir, e a subida acompanha a do chão nesse trecho.
      const sp = (0.12 + Math.random() * 0.16) * (r < 0.4 ? 0.7 : 1), y = ground(px, pz), run = sp / 1.9;
      const climb = (ground(px + c * run, pz + s * run) - y) / run;
      this.soft.add({ x: px, y: y + 0.03, z: pz, vx: c * sp, vy: 0.035 + Math.random() * 0.05 + climb * sp, vz: s * sp, age: 0, life: 1.4 + Math.random() * 0.8, size: 0.11 + Math.random() * 0.08, grow: 1.5, color: color.multiplyScalar(1 + Math.random() * 0.2), alpha: 0.95, drag: 1.9, gravity: 0.03, seed: Math.random(), grit: true });
    }
  }

  /** Anel de poeira quando a peça assenta. */
  dust(x: number, z: number, color: THREE.Color, n: number, y0 = 0) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const r = 0.82 + Math.random() * 0.15;
      const sp = 0.35 + Math.random() * 0.45;
      this.soft.add({ x: x + Math.cos(a) * r, y: y0 + 0.02, z: z + Math.sin(a) * r, vx: Math.cos(a) * sp, vy: 0.12 + Math.random() * 0.18, vz: Math.sin(a) * sp, age: 0, life: 0.8 + Math.random() * 0.5, size: 0.16 + Math.random() * 0.12, grow: 1.6, color, alpha: 0.55, drag: 3, gravity: 0.05, seed: Math.random() });
    }
  }

  /**
   * Poeira do pouso novo (`landing.ts`): rente ao chão, saindo do contorno do hexágono (não de um círculo), devagar e mais demorada
   * que a de `dust`. Lê como o ar empurrado pela peça, não como uma explosão.
   */
  dustRing(x: number, z: number, color: THREE.Color, n: number, y0 = 0) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.15;
      // Raio do hexágono (vértices em 0°, 60°...) na direção a.
      const sector = (((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6;
      const r = (0.92 * Math.cos(Math.PI / 6)) / Math.cos(sector);
      const sp = 0.22 + Math.random() * 0.2;
      this.soft.add({ x: x + Math.cos(a) * r, y: y0 + 0.012, z: z + Math.sin(a) * r, vx: Math.cos(a) * sp, vy: 0.03 + Math.random() * 0.04, vz: Math.sin(a) * sp, age: 0, life: 1.3 + Math.random() * 0.5, size: 0.09 + Math.random() * 0.06, grow: 2.2, color, alpha: 0.42, drag: 2.2, gravity: 0.01, seed: Math.random() });
    }
  }

  /** Faíscas douradas que sobem e caem (encaixe perfeito, missão, peça cercada). */
  sparkle(x: number, z: number, color: THREE.Color, n: number, y = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.6;
      const sp = 0.2 + Math.random() * 0.4;
      this.glow.add({ x: x + Math.cos(a) * r, y: y + 0.1 + Math.random() * 0.2, z: z + Math.sin(a) * r, vx: Math.cos(a) * sp, vy: 0.9 + Math.random() * 0.9, vz: Math.sin(a) * sp, age: 0, life: 0.9 + Math.random() * 0.7, size: 0.05 + Math.random() * 0.05, grow: -0.6, color, alpha: 1.6, drag: 0.8, gravity: 1.6, seed: Math.random() });
    }
  }

  /** Respingo de peixe: gotas brancas que sobem um palmo e caem de volta na água. */
  splash(x: number, y: number, z: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.05 + Math.random() * 0.08;
      this.glow.add({ x: x + Math.cos(a) * 0.01, y: y + 0.005, z: z + Math.sin(a) * 0.01, vx: Math.cos(a) * sp, vy: 0.35 + Math.random() * 0.25, vz: Math.sin(a) * sp, age: 0, life: 0.45 + Math.random() * 0.2, size: 0.012 + Math.random() * 0.01, grow: -0.4, color: SPLASH, alpha: 0.9, drag: 0.5, gravity: 2.2, seed: Math.random() });
    }
  }

  /** Respingo de uma gota de chuva no chão: duas ou três gotículas que pulam um dedo e caem; `k` = escala da partícula pelo zoom. */
  rainSplash(x: number, y: number, z: number, k: number) {
    const n = 2 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.05 + Math.random() * 0.07) * k;
      this.glow.add({ x, y: y + 0.012, z, vx: Math.cos(a) * sp, vy: (0.16 + Math.random() * 0.16) * k, vz: Math.sin(a) * sp, age: 0, life: 0.32 + Math.random() * 0.16, size: (0.024 + Math.random() * 0.012) * k, grow: -0.4, color: SPLASH, alpha: 0.6, drag: 0.5, gravity: 2.6 * k, seed: Math.random() });
    }
  }

  /** Névoa do pé de uma cachoeira: uma bola mole e clara que sobe devagar e se afasta da queda (`nx`, `nz` = saída). */
  mist(x: number, y: number, z: number, nx: number, nz: number, color: THREE.Color) {
    const sp = 0.012 + Math.random() * 0.02;
    this.soft.add({ x: x + (Math.random() - 0.5) * 0.12, y, z: z + (Math.random() - 0.5) * 0.12, vx: -nx * sp + (Math.random() - 0.5) * 0.02, vy: 0.05 + Math.random() * 0.05, vz: -nz * sp + (Math.random() - 0.5) * 0.02, age: 0, life: 1.6 + Math.random() * 0.8, size: 0.06 + Math.random() * 0.04, grow: 1.7, color, alpha: 0.32, drag: 0.8, gravity: -0.015, seed: Math.random() });
  }

  /** Poeira (ou neve solta) que a roda levanta: rente à via, fica para trás e se desfaz; `k` = tamanho pelo afastamento da câmera. */
  wheelDust(x: number, y: number, z: number, color: THREE.Color, k: number) {
    if (soilDust && livingSoil) {
      const w = U.wind.value;
      this.soft.add({ x: x + (Math.random() - 0.5) * 0.04, y: y + 0.016 * k, z: z + (Math.random() - 0.5) * 0.04, vx: w.x * 0.03 + (Math.random() - 0.5) * 0.02, vy: 0.02 * k, vz: w.y * 0.03 + (Math.random() - 0.5) * 0.02, age: 0, life: 2.2 + Math.random(), size: 0.062 * k, grow: 2.1, color: color.multiplyScalar(1.06 + Math.random() * 0.16), alpha: 1, drag: 0.8, gravity: 0.006, seed: Math.random(), grit: true });
      return;
    }
    if (livingSoil) {
      // Pó solto é mais claro que o chão de onde sai; na cor exata da via ele some contra ela. O vento o leva para o lado.
      const w = U.wind.value;
      this.soft.add({ x: x + (Math.random() - 0.5) * 0.04, y: y + 0.014 * k, z: z + (Math.random() - 0.5) * 0.04, vx: w.x * 0.03 + (Math.random() - 0.5) * 0.02, vy: 0.026 * k, vz: w.y * 0.03 + (Math.random() - 0.5) * 0.02, age: 0, life: 2.2 + Math.random(), size: 0.044 * k, grow: 2.3, color: color.clone().lerp(WHITE, 0.3), alpha: 0.6, drag: 0.8, gravity: 0.004, seed: Math.random() });
      return;
    }
    this.soft.add({ x: x + (Math.random() - 0.5) * 0.03, y: y + 0.012 * k, z: z + (Math.random() - 0.5) * 0.03, vx: (Math.random() - 0.5) * 0.02, vy: 0.022 * k, vz: (Math.random() - 0.5) * 0.02, age: 0, life: 1.7 + Math.random() * 0.8, size: 0.034 * k, grow: 1.9, color, alpha: 0.5, drag: 0.8, gravity: 0.004, seed: Math.random() });
  }

  private rolled = 0;

  /**
   * Fumaça de quem anda. Uma voluta por vez, pequena na boca, que cresce e se desfaz: em fila bem junta elas fazem um penacho. Com `?ar=base`,
   * três sopros próximos formam uma coluna que alarga e perde densidade ao subir.
   */
  smoke(x: number, y: number, z: number, color: THREE.Color, wind: THREE.Vector2, size = 1) {
    const c = color.clone().lerp(WHITE, 0.35);
    if (AR.has('fumaca')) {
      // De longe o penacho é o sinal do trem: engrossa e fica mais cheio, além do tamanho que quem chama já dá.
      const r = 0.85 + Math.random() * 0.3, far = 1 + 0.3 * Math.max(size - 1, 0);
      this.plumes.add({ x, y, z, vx: wind.x * 0.05 + (Math.random() - 0.5) * 0.014, vy: 0.15 + Math.random() * 0.02, vz: wind.y * 0.05 + (Math.random() - 0.5) * 0.014, age: 0, life: 2.8 + Math.random() * 0.8, size: 0.062 * r * size * far, grow: 3.2, color: c, alpha: 0.95 * far * far, drag: 0.5, gravity: -0.01, seed: this.rolled++ % 512, carry: true });
      return;
    }
    for (let k = 0; k < 3; k++) {
      this.plumes.add({ x, y, z, vx: wind.x * 0.06, vy: 0.12 + Math.random() * 0.025, vz: wind.y * 0.06, age: -k * 0.24, life: 2.6 + Math.random() * 0.8, size: (0.069 + Math.random() * 0.012) * size, grow: 1.6, color: c, alpha: 0.43, drag: 0.4, gravity: -0.01, seed: Math.random(), carry: !!this.air });
    }
  }

  /** Brisa (A12, padrão; `?brisa=0` desliga): o vento no ponto, para a fumaça das chaminés deitar com a rajada; null = a fumaça de sempre. */
  air: Air | null = null;

  update(dt: number) {
    this.soft.update(dt);
    this.glow.update(dt);
    this.plumes.update(dt, this.air);
  }

  clear() {
    this.soft.clear();
    this.glow.clear();
    this.plumes.clear();
  }
}

// ---------------------------------------------------------------- clima no shader

/**
 * Parâmetros de cada tipo de clima (o tema escolhe o tipo, as cores e a densidade). `fall` é a queda e `drift` o quanto do
 * caminho do vento a partícula acompanha, em unidades do mundo por segundo. Ritmo calmo de propósito (pedido do Roger em
 * 05/12/2026, "movimentos devem ser mais lentos"): a casa tem ~0,3 de altura, então a neve a 0,3 por segundo descia uma casa
 * inteira por segundo. A neve, as pétalas e as folhas caem e derivam a ~60% do que faziam (a mesma inclinação de antes), a chuva a ~75%, e a poeira corre a metade.
 */
const KINDS: Record<Exclude<WeatherKind, 'none'> | 'grit', { size: number; fall: [number, number]; drift: number; sway: number; spin: number; flutter: number; aspect: number; glow: number; count: number; soft?: boolean; alpha?: number }> = {
  snow: { size: 0.035, fall: [0.12, 0.22], drift: 0.09, sway: 0.12, spin: 0, flutter: 0, aspect: 1, glow: 0.15, count: 900 },
  petals: { size: 0.07, fall: [0.1, 0.19], drift: 0.21, sway: 0.25, spin: 1.5, flutter: 0.85, aspect: 0.62, glow: 0.05, count: 520 },
  leaves: { size: 0.075, fall: [0.14, 0.25], drift: 0.18, sway: 0.3, spin: 1.9, flutter: 0.8, aspect: 0.42, glow: 0, count: 380 },
  dust: { size: 0.022, fall: [0.02, 0.06], drift: 0.45, sway: 0.08, spin: 0, flutter: 0, aspect: 1, glow: 0.05, count: 700, soft: true },
  // Areia no vento: fiapos finos e quase deitados, no rumo em que correm (`rush`).
  grit: { size: 0.3, fall: [0.03, 0.1], drift: 0.8, sway: 0.05, spin: 0, flutter: 0, aspect: 0.03, glow: 0.05, count: 1500, alpha: 0.42 },
  pollen: { size: 0.022, fall: [0.015, 0.05], drift: 0.25, sway: 0.18, spin: 0, flutter: 0, aspect: 1, glow: 0.45, count: 420, soft: true },
  // Chuva: riscos finos e translúcidos, muitos, caindo inclinados pelo vento (antes eram 1000 fusos brancos e largos, opacos a
  // 90%, que liam como agulhas de gelo). A largura do risco é a da tela, então `aspect` baixo = um pixel ou dois.
  rain: { size: 0.26, fall: [2.6, 3.5], drift: 0.7, sway: 0, spin: 0, flutter: 0, aspect: 0.032, glow: 0.2, count: 1800, alpha: 0.7 },
};

export class Weather {
  readonly mesh: THREE.Mesh;
  private geo: THREE.InstancedBufferGeometry;
  private max = 2000;
  private u = {
    size: uniform(0.03),
    fallMin: uniform(0.2),
    fallMax: uniform(0.4),
    drift: uniform(0.2),
    sway: uniform(0.1),
    spin: uniform(0),
    flutter: uniform(0),
    aspect: uniform(1),
    glow: uniform(0),
    c1: uniform(new THREE.Color('#ffffff')),
    c2: uniform(new THREE.Color('#ffffff')),
    /** Opacidade geral (o clima tocável entra e sai por aqui). */
    amount: uniform(1),
    /** 1 = chuva: sem rotação aleatória, risco inclinado pelo vento e mais claro na ponta de baixo. */
    upright: uniform(0),
    /** 1 = fiapo de areia: o comprimento é o do movimento visto pela câmera, e quem vem de frente encurta. */
    rush: uniform(0),
    /** 1 = grão miúdo de borda difusa (pólen e poeira): de disco cheio, perto da câmera, eles liam como lâmpadas acesas de dia. */
    soft: uniform(0),
    /** Opacidade máxima de cada partícula (a chuva é um véu de riscos finos, não agulhas brancas). */
    alpha: uniform(0.9),
  };
  private want = 0;

  /** 1 = a precipitação só cai dentro da frente (front.ts). */
  readonly front = uniform(0);
  constructor(private local = false) {
    this.geo = quad(this.max, { wSeed: 4 });
    const seeds = this.geo.getAttribute('wSeed') as THREE.InstancedBufferAttribute;
    for (let i = 0; i < this.max; i++) seeds.setXYZW(i, Math.random(), Math.random(), Math.random(), Math.random());
    const u = this.u;
    const s = attribute('wSeed', 'vec4');
    const t = U.time;
    const W = FX.box.x.mul(2);
    const H = FX.box.y;
    const speed = mix(u.fallMin, u.fallMax, s.w);
    // Presa ao mundo, mas sempre dentro de uma caixa em volta do foco da câmera.
    const wrap = (seed: N, d: N, c: N) => c.add(fract(seed.mul(W).add(d).sub(c).div(W)).sub(0.5).mul(W));
    // `gone` é o caminho do vento até o instante `tt` (`U.windDrift`, não `wind` × tempo: ver o comentário do uniforme).
    const at = (tt: N, gone: N) => {
      const drift = gone.mul(u.drift);
      const x = wrap(s.x, drift.x, FX.focus.x).add(sin(tt.mul(0.9).add(s.w.mul(20))).mul(u.sway));
      const z = wrap(s.z, drift.y, FX.focus.z).add(cos(tt.mul(0.75).add(s.x.mul(20))).mul(u.sway));
      const y = float(1).sub(fract(s.y.add(tt.mul(speed).div(H)))).mul(H).sub(0.15);
      return vec3(x, y, z);
    };
    const pos = at(t, U.windDrift).toVar();
    const px = pos.x, py = pos.y, pz = pos.z;
    // Cada gota ou floco grava o próprio movimento (a posição no quadro anterior): o TRAA acompanha a partícula em vez de
    // apagá-la na média com o fundo.
    const before = at(t.sub(U.dt), U.windDrift.sub(U.wind.mul(U.dt)));
    // A chuva cai inclinada pelo vento: o risco segue a direção do movimento na tela (o vento visto pelo eixo lateral da câmera
    // contra a queda), igual para todas as gotas; os outros climas giram ao acaso.
    const lateral = dot(vec3(U.wind.x, 0, U.wind.y).mul(u.drift), FX.right);
    const lean = atan(lateral.div(speed));
    const ang = mix(t.mul(u.spin).mul(s.y.sub(0.5).mul(2)).add(s.z.mul(6.283)), lean, u.upright);
    const flip = mix(float(1), abs(sin(t.mul(2.2).add(s.x.mul(30)))).max(0.15), u.flutter);
    // O grão miúdo varia mais de tamanho: muitos pontinhos e poucos maiores.
    const sz = u.size.mul(FX.scale).mul(mix(s.w.mul(0.6).add(0.7), s.w.mul(s.w).mul(0.65).add(0.55), u.soft));
    const lx = positionGeometry.x.mul(sz).mul(u.aspect).mul(flip);
    // Rastro mais curto nas gotas lentas. O vento e o deslocamento continuam os mesmos.
    const ly = atmosphereStudy ? positionGeometry.y.mul(sz).mul(mix(float(1), s.w.mul(0.42).add(0.45), u.upright)) : positionGeometry.y.mul(sz);
    const run = mix(float(1), abs(lateral).div(u.drift.max(0.01)).min(1).mul(0.9).add(0.1), u.rush);
    const lr = ly.mul(run);
    const rx = lx.mul(cos(ang)).sub(lr.mul(sin(ang)));
    const ry = lx.mul(sin(ang)).add(lr.mul(cos(ang)));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true });
    m.positionNode = billboard(pos, vec2(rx, ry), before);
    const d = length(uv().sub(0.5).mul(2));
    // Risco de chuva: fino no meio da largura e com a cabeça embaixo, que se apaga num rastro para cima.
    const across = abs(uv().x.sub(0.5)).mul(2);
    const v = uv().y;
    const streak = smoothstep(1, 0.15, across).mul(smoothstep(0, 0.12, v)).mul(float(1).sub(v).pow(1.6));
    const shape = mix(mix(smoothstep(1, 0.55, d), smoothstep(1, 0.15, d).mul(0.85), u.soft), streak, u.upright);
    const edge = max(abs(px.sub(FX.focus.x)), abs(pz.sub(FX.focus.z))).div(FX.box.x);
    const fade = smoothstep(1, 0.75, edge).mul(smoothstep(-0.15, 0.08, py)).mul(smoothstep(H.sub(0.15), H.sub(0.6), py));
    m.colorNode = mix(u.c1, u.c2, s.x).mul(FX.ambient.mul(float(1).sub(u.glow)).add(u.glow));
    // Na chuva cada gota tem a sua força (umas mais perto do olho que outras), o que tira o ar de cortina uniforme.
    const each = mix(float(1), s.z.mul(0.7).add(0.3), u.upright);
    m.opacityNode = shape.mul(fade).mul(u.alpha).mul(each).mul(u.amount).mul(this.local ? mix(float(1), rainAt(pos.xz).toVarying(), this.front) : 1);
    this.mesh = new THREE.Mesh(this.geo, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }

  setTheme(theme: Theme) {
    const w = theme.weather;
    if (w.kind === 'none') {
      this.want = 0;
      return;
    }
    this.setKind(w.kind, w.colors, w.density);
    // Só o ar de todo dia do tema: o clima tocável (sol, areia) tem tamanho e opacidade calibrados para o disco cheio.
    this.u.soft.value = KINDS[w.kind].soft ? 1 : 0;
  }

  /** Escolhe o tipo, as cores e a densidade (o tema, ou o clima tocável). */
  setKind(kind: Exclude<WeatherKind, 'none'> | 'grit', colors: [string, string], density: number, sizeMul = 1, driftMul = 1) {
    const k = KINDS[kind];
    const u = this.u;
    u.size.value = k.size * sizeMul;
    u.fallMin.value = k.fall[0];
    u.fallMax.value = k.fall[1];
    u.drift.value = k.drift * driftMul;
    u.sway.value = k.sway;
    u.spin.value = k.spin;
    u.flutter.value = k.flutter;
    u.aspect.value = k.aspect;
    u.glow.value = k.glow;
    u.upright.value = kind === 'rain' || kind === 'grit' ? 1 : 0;
    u.rush.value = kind === 'grit' ? 1 : 0;
    u.soft.value = 0;
    u.alpha.value = k.alpha ?? 0.9;
    u.c1.value.set(colors[0]);
    u.c2.value.set(colors[1]);
    this.want = Math.min(this.max, Math.round(k.count * density));
  }

  /** Opacidade geral, de 0 a 1. */
  setAmount(a: number) {
    this.u.amount.value = a;
  }

  /** Densidade pela qualidade (1 = cheia, 0 = desliga). */
  setDetail(f: number) {
    this.geo.instanceCount = Math.round(this.want * f);
  }

  get count() {
    return this.geo.instanceCount;
  }
}

// ---------------------------------------------------------------- vaga-lumes

export class Fireflies {
  readonly mesh: THREE.Mesh;
  private geo: THREE.InstancedBufferGeometry;
  private max = 140;

  constructor() {
    this.geo = quad(this.max, { fBase: 4 });
    const b = attribute('fBase', 'vec4');
    const t = U.time;
    const ph = b.w;
    const at = (tt: N) => b.xyz.add(vec3(sin(tt.mul(0.55).add(ph.mul(7))).mul(0.16), sin(tt.mul(1.2).add(ph.mul(3))).mul(0.05).add(0.1), cos(tt.mul(0.47).add(ph.mul(5))).mul(0.16)));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
    m.positionNode = billboard(at(t), positionGeometry.xy.mul(FX.scale.mul(0.03)), at(t.sub(U.dt)));
    const blink = smoothstep(0.55, 0.95, sin(t.mul(1.7).add(ph.mul(20))).mul(0.5).add(0.5));
    // Vaga-lume é de noite quente: some com a neve (o Inverno e a estação fria dos outros temas).
    const night = smoothstep(0.55, 0.9, U.night).mul(float(1).sub(U.snow.clamp(0, 1)));
    const d = length(uv().sub(0.5).mul(2));
    m.colorNode = vec3(0.85, 1, 0.45).mul(2.2);
    m.opacityNode = smoothstep(1, 0.1, d).mul(blink).mul(night);
    this.mesh = new THREE.Mesh(this.geo, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }

  /** Espalha os vaga-lumes sobre peças com prado ou floresta (refeito quando o mapa cresce). */
  sync(board: Board) {
    const spots: { x: number; z: number }[] = [];
    for (const p of board.list) {
      const green = p.edges.filter((e) => e === T.Grass || e === T.Forest).length;
      if (green >= 2) spots.push(hexToWorld(p.q, p.r));
    }
    const a = this.geo.getAttribute('fBase') as THREE.InstancedBufferAttribute;
    const n = spots.length ? Math.min(this.max, spots.length * 3) : 0;
    for (let i = 0; i < n; i++) {
      const s = spots[Math.floor(Math.random() * spots.length)];
      const r = Math.random() * 0.75, ang = Math.random() * Math.PI * 2;
      a.setXYZW(i, s.x + Math.cos(ang) * r, 0.02 + Math.random() * 0.12, s.z + Math.sin(ang) * r, Math.random());
    }
    a.needsUpdate = true;
    this.geo.instanceCount = n;
  }
}
