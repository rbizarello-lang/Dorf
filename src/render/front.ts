import * as THREE from 'three/webgpu';
import { Fn, dot, exp, float, floor, fract, hash, length, max, mix, smoothstep, uniform, vec2, vec3 } from 'three/tsl';

// Protótipo da avaliação de clima (docs/propostas/clima-e-ar): tudo atrás de `?ar=`; sem a chave nenhum destes nós entra nos shaders.
// A chuva é uma FRENTE que atravessa a ilha no rumo do vento. Um número só (`lead`, a posição da beira da frente ao longo do
// vento) decide, em cada ponto do mundo, se está chovendo, se está molhado e há quanto tempo parou de chover: não há mapa de
// molhado para guardar nem passe para pintar.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

const AR_PARTS = ['frente', 'fumaca', 'vento', 'sol'] as const;
export type ArPart = (typeof AR_PARTS)[number];
const asked = typeof window === 'undefined' ? null : new URLSearchParams(window.location?.search).get('ar');
/** Partes ligadas: `?ar=1` liga todas, `?ar=frente,vento` só essas. */
export const AR: ReadonlySet<ArPart> = new Set(asked === '1' ? AR_PARTS : AR_PARTS.filter((k) => asked?.split(',').includes(k)));

/** Velocidade da frente (unidades do mundo por segundo; a peça tem 2 de ponta a ponta), largura dela e comprimento da secagem. */
export const FRONT_SPEED = 0.55, FRONT_LEN = 8;
const FRONT_DRY = 14;

export const FRONT = {
  dir: uniform(new THREE.Vector2(1, 0)),
  /** Posição da beira da frente ao longo de `dir`. */
  lead: uniform(-1e3),
  on: uniform(0),
  /** 1 = neve (assenta) em vez de chuva (molha). */
  snow: uniform(0),
};

/** Quanto a beira da frente já passou do ponto (negativo = ainda não chegou). A beira ondula, para não ser uma régua. */
const past = (p: N): N => {
  const side = dot(p, vec2(FRONT.dir.y.negate(), FRONT.dir.x));
  return FRONT.lead.sub(dot(p, FRONT.dir)).add(side.mul(0.7).sin().mul(0.5)).add(side.mul(0.23).add(1.7).sin().mul(0.9));
};
/** Precipitação no ponto agora (0 a 1). */
export const rainAt = (p: N): N => {
  const e = past(p).toVar();
  return smoothstep(0, 2, e).mul(float(1).sub(smoothstep(FRONT_LEN - 2.5, FRONT_LEN, e))).mul(FRONT.on);
};
/** O mesmo `rainAt` na CPU (respingos). */
export function rainAtCpu(x: number, z: number): number {
  const d = FRONT.dir.value, side = -d.y * x + d.x * z;
  const e = FRONT.lead.value - (x * d.x + z * d.y) + Math.sin(side * 0.7) * 0.5 + Math.sin(side * 0.23 + 1.7) * 0.9;
  const S = THREE.MathUtils.smoothstep;
  return S(e, 0, 2) * (1 - S(e, FRONT_LEN - 2.5, FRONT_LEN)) * FRONT.on.value;
}
/** Sombra da nuvem de chuva: mais larga que a chuva, chega antes. */
export const gloomAt = (p: N): N => {
  const e = past(p).toVar();
  return smoothstep(-3, 1.5, e).mul(float(1).sub(smoothstep(FRONT_LEN - 1.5, FRONT_LEN + 1.5, e))).mul(FRONT.on);
};
const coverAt = (p: N): N => {
  const e = past(p).toVar();
  return smoothstep(0.3, 4.5, e).mul(exp(max(e.sub(FRONT_LEN), 0).div(FRONT_DRY).negate())).mul(FRONT.on);
};
/** Molhado (0 a 1): sobe com a chuva e seca devagar atrás dela. */
export const wetAt = (p: N): N => coverAt(p).mul(float(1).sub(FRONT.snow));
/** Neve que assentou. */
export const settledAt = (p: N): N => coverAt(p).mul(FRONT.snow);
/** Faixa logo atrás da frente, onde o sol volta. */
export const clearingAt = (p: N): N => {
  const e = past(p).toVar();
  return smoothstep(FRONT_LEN - 1, FRONT_LEN + 1.5, e).mul(float(1).sub(smoothstep(FRONT_LEN + 5, FRONT_LEN + 11, e))).mul(FRONT.on);
};

/** Anéis das gotas: (inclinação x, inclinação z, crista). Duas grades de células, um anel por célula a cada ciclo. */
export const rainRings = Fn(([p, t]: [N, N]) => {
  const out = vec3(0).toVar();
  for (const [cell, rate, k] of [[0.17, 0.75, 11], [0.11, 0.95, 47]] as const) {
    const q: N = p.div(cell).add(k * 0.31);
    const c = floor(q) as N;
    const seed = c.x.add(512).add(c.y.add(512).mul(1024)).mul(4).add(k);
    const cyc = t.mul(rate).add(hash(seed));
    const age = fract(cyc), turn = floor(cyc).mul(7);
    const at = vec2(hash(seed.add(1).add(turn)), hash(seed.add(2).add(turn))).mul(0.5).add(0.25);
    const rel = fract(q).sub(at).mul(cell);
    const r = length(rel).max(1e-4);
    const x = r.sub(age.mul(cell * 0.42)).div(cell * 0.05);
    const g = exp(x.mul(x).negate()).mul(float(1).sub(age)).mul(smoothstep(0, 0.08, age));
    out.addAssign(vec3(rel.div(r).mul(x.mul(g).mul(-0.9)), g));
  }
  return out;
});

/** Escurece e satura como superfície porosa molhada. */
export const wetColor = (c: N, w: N): N => mix(c, max(c, 0).pow(vec3(1.32)).mul(0.86), w);
