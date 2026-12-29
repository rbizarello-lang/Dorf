import * as THREE from 'three/webgpu';
import { tempests } from './boardClarity';
import { Fn, If, dot, exp, float, floor, fract, hash, length, max, mix, smoothstep, uniform, vec2, vec3 } from 'three/tsl';

// Clima em frente (docs/propostas/clima-e-ar): a chuva, a neve e o clima próprio do tema ATRAVESSAM a ilha no rumo do vento. Um
// número só (`lead`, a posição da beira da frente ao longo do vento) decide, em cada ponto do mundo, se o tempo está em cima dele,
// se está molhado (ou coberto de neve ou areia) e há quanto tempo passou: não há mapa de molhado para guardar nem passe para pintar.
// As leituras de textura, os anéis e a névoa ficam num `If` sobre `FRONT.on`; com tempo seco sobram poucas contas por pixel (a cor
// molhada e dois Fresnel, multiplicados por zero).

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

const AR_PARTS = ['frente', 'fumaca'] as const;
type ArPart = (typeof AR_PARTS)[number];
/** Partes ligadas (padrão: todas). `?ar=base` volta ao clima e à fumaça de antes (os nós nem entram nos shaders); `?ar=frente` liga só essa. */
export function parseAr(v: string | null): ReadonlySet<ArPart> {
  if (v === null || v === '1') return new Set(AR_PARTS);
  return new Set(AR_PARTS.filter((k) => v.split(',').includes(k)));
}
export const AR = parseAr(typeof window === 'undefined' ? null : new URLSearchParams(window.location?.search).get('ar'));

/** O tempo que passa em frente (`Theme.ownWeather` escolhe o do tema; chuva e neve existem em todos). */
export type FrontKind = 'rain' | 'storm' | 'snow' | 'blizzard' | 'sand' | 'fog';
export interface FrontSpec {
  /** Unidades do mundo por segundo (a casa tem 2 de ponta a ponta) e largura da faixa. Ritmo calmo (pedido do Roger, 05/12/2026). */
  speed: number;
  len: number;
  /** Quanto molha (0 a 1), quanto cobre o chão (neve, areia) e em quantos segundos-largura isso some atrás da frente. */
  wet: number;
  coat: number;
  dry: number;
  /** Sombra da nuvem sobre o chão (0 a 1). */
  gloom: number;
  /** Véus: altura, largura, inclinação do alto para trás, opacidade, 1 = riscos de chuva e 0 = massa mole; na massa, `rush` a estica em fiapos no rumo do vento e `fall` é a queda por segundo. */
  veil: { h: number; w: number; lean: number; alpha: number; streak: number; rush: number; fall: number };
  /** Névoa colada no chão dentro da frente: densidade e altura de escala. */
  fog: number;
  fogH: number;
}
export const FRONTS: Record<FrontKind, FrontSpec> = {
  storm: { speed: 0.6, len: 10, wet: 1, coat: 0, dry: 18, gloom: 0.85, veil: { h: 4.2, w: 4.2, lean: 1.15, alpha: 0.24, streak: 1, rush: 0, fall: 0 }, fog: 0.1, fogH: 0.8 },
  rain: { speed: 0.55, len: 8, wet: 1, coat: 0, dry: 14, gloom: 0.62, veil: { h: 3.4, w: 3.8, lean: 0.75, alpha: 0.2, streak: 1, rush: 0, fall: 0 }, fog: 0.05, fogH: 0.5 },
  snow: { speed: 0.55, len: 8, wet: 0, coat: 1, dry: 14, gloom: 0.5, veil: { h: 3.2, w: 3.8, lean: 0.6, alpha: 0.16, streak: 0, rush: 0, fall: 0.14 }, fog: 0.06, fogH: 0.5 },
  blizzard: { speed: 0.7, len: 11, wet: 0, coat: 1, dry: 16, gloom: 0.55, veil: { h: 2.8, w: 5, lean: 1.7, alpha: tempests ? 0.15 : 0.2, streak: 0, rush: 1, fall: 0.03 }, fog: 0.22, fogH: 0.6 },
  // Parede baixa e densa, mais fechada na dianteira (`FRONT.wall`), que deixa areia assentada; antes era um véu ralo.
  sand: tempests
    ? { speed: 0.6, len: 9, wet: 0, coat: 0.78, dry: 18, gloom: 0.5, veil: { h: 1.9, w: 5.2, lean: 0.7, alpha: 0.42, streak: 0, rush: 1, fall: 0 }, fog: 0.45, fogH: 0.5 }
    : { speed: 0.6, len: 9, wet: 0, coat: 0.5, dry: 16, gloom: 0.45, veil: { h: 2.4, w: 5.2, lean: 1.1, alpha: 0.2, streak: 0, rush: 1, fall: 0 }, fog: 0.2, fogH: 0.6 },
  fog: { speed: 0.45, len: 13, wet: 0.3, coat: 0, dry: 8, gloom: 0.22, veil: { h: 0.85, w: 5.5, lean: 0, alpha: 0.2, streak: 0, rush: 0.25, fall: 0 }, fog: 1.1, fogH: 0.2 },
};

export const FRONT = {
  dir: uniform(new THREE.Vector2(1, 0)),
  /** Posição da beira da frente ao longo de `dir`. */
  lead: uniform(-1e3),
  on: uniform(0),
  /** 1 = a qualidade desenha poças e anéis das gotas (Alta para cima). */
  fine: uniform(1),
  speed: uniform(0.55),
  len: uniform(8),
  dry: uniform(14),
  wet: uniform(1),
  gloom: uniform(0.6),
  /** Cor do que assenta (rgb) e quanto cobre (w). */
  coat: uniform(new THREE.Vector4(1, 1, 1, 0)),
  /** Névoa da frente: tom que multiplica a cor da névoa da hora (rgb) e densidade (w). */
  fog: uniform(new THREE.Vector4(1, 1, 1, 0)),
  fogH: uniform(0.4),
  streak: uniform(1),
  rush: uniform(0),
  fall: uniform(0),
  alpha: uniform(0.2),
  lean: uniform(0.75),
  /** Altura e largura do véu. */
  size: uniform(new THREE.Vector2(3.4, 3.8)),
  /** 1 = parede: o véu fecha na dianteira da frente e rareia atrás (tempestade de areia). */
  wall: uniform(0),
  /** Mar sob a frente: 1 = arrepiado, mais = picado, com cristas (tempestade). */
  rough: uniform(1),
  /** Relâmpago dentro da nuvem: o lugar ao longo da frente (x) e a força (y). */
  flash: uniform(new THREE.Vector2()),
  veilA: uniform(new THREE.Color('#b8c9e0')),
  veilB: uniform(new THREE.Color('#f2f7ff')),
};

/** Quanto a beira da frente já passou do ponto (negativo = ainda não chegou). A beira ondula, para não ser uma régua. */
const past = (p: N): N => {
  const side = dot(p, vec2(FRONT.dir.y.negate(), FRONT.dir.x));
  return FRONT.lead.sub(dot(p, FRONT.dir)).add(side.mul(0.7).sin().mul(0.5)).add(side.mul(0.23).add(1.7).sin().mul(0.9));
};
const inside = (e: N): N => smoothstep(0, 2, e).mul(float(1).sub(smoothstep(FRONT.len.sub(2.5), FRONT.len, e)));
const cover = (e: N): N => smoothstep(0.3, 4.5, e).mul(exp(max(e.sub(FRONT.len), 0).div(FRONT.dry).negate()));

/** Força da frente no ponto agora (0 a 1). */
export const rainAt = (p: N): N => inside(past(p).toVar()).mul(FRONT.on);
/** `past` na CPU. */
function pastCpu(x: number, z: number): number {
  const d = FRONT.dir.value, side = -d.y * x + d.x * z;
  return FRONT.lead.value - (x * d.x + z * d.y) + Math.sin(side * 0.7) * 0.5 + Math.sin(side * 0.23 + 1.7) * 0.9;
}
/** O mesmo `rainAt` na CPU (respingos, som). */
export function rainAtCpu(x: number, z: number): number {
  const e = pastCpu(x, z), len = FRONT.len.value;
  const S = THREE.MathUtils.smoothstep;
  return S(e, 0, 2) * (1 - S(e, len - 2.5, len)) * FRONT.on.value;
}
/** O que a frente deixou no chão na CPU: `wet` é o `wetAt`, `coat` o `coatAt` (neve ou areia). */
export function laidAtCpu(x: number, z: number, what: 'wet' | 'coat'): number {
  const e = pastCpu(x, z), k = what === 'wet' ? FRONT.wet.value : FRONT.coat.value.w;
  return THREE.MathUtils.smoothstep(e, 0.3, 4.5) * Math.exp(-Math.max(e - FRONT.len.value, 0) / FRONT.dry.value) * k * FRONT.on.value;
}
/** Chão molhado ou coberto: a poeira só sobe onde isto é quase zero. */
export const soakedAtCpu = (x: number, z: number) => Math.max(laidAtCpu(x, z, 'wet'), laidAtCpu(x, z, 'coat'));
/** Só calcula com a frente no mapa; fora disso devolve zero sem gastar. */
const gated = (f: (e: N) => N) => Fn(([p]: [N]) => {
  const out = float(0).toVar();
  If(FRONT.on.greaterThan(0.001), () => {
    out.assign(f(past(p).toVar()).mul(FRONT.on));
  });
  return out;
});
/** Sombra da nuvem: mais larga que a chuva, chega antes. */
export const gloomAt = gated((e) => smoothstep(-3, 1.5, e).mul(float(1).sub(smoothstep(FRONT.len.sub(1.5), FRONT.len.add(1.5), e))).mul(FRONT.gloom));
/** Molhado (0 a 1): sobe com a chuva e seca devagar atrás dela. */
export const wetAt = gated((e) => cover(e).mul(FRONT.wet));
/** Neve ou areia assentada (a cor é `FRONT.coat.rgb`). */
export const coatAt = gated((e) => cover(e).mul(FRONT.coat.w));
/** Névoa da frente: entra e sai macia. */
export const frontFog = (p: N): N => {
  const e = past(p).toVar();
  return smoothstep(-1, 3, e).mul(float(1).sub(smoothstep(FRONT.len.sub(3.5), FRONT.len.add(1), e))).mul(FRONT.on).mul(FRONT.fog.w);
};
/** Rajada que corre na dianteira da chuva: arrepia a água antes de a chuva chegar. */
export const squallAt = (p: N): N => {
  const e = past(p).toVar();
  return smoothstep(-5, -0.5, e).mul(float(1).sub(smoothstep(FRONT.len.sub(2), FRONT.len, e))).mul(FRONT.on);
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
/** Anéis na água (rio e lago): zero sem conta quando não chove ou a câmera está longe. */
export const ringsOnWater = Fn(([p, t, near]: [N, N, N]) => {
  const out = vec3(0).toVar();
  If(FRONT.on.mul(FRONT.streak).mul(FRONT.fine).mul(near).greaterThan(0.001), () => {
    out.assign(rainRings(p, t).mul(rainAt(p)).mul(near));
  });
  return out;
});

/** Escurece e satura como superfície porosa molhada. */
export const wetColor = (c: N, w: N): N => mix(c, max(c, 0).pow(vec3(1.32)).mul(0.86), w);
/** Põe a neve ou a areia da frente por cima da cor (`k` = quanto da face pega). */
export const coated = (c: N, p: N, k: N): N => mix(c, FRONT.coat.xyz, coatAt(p).mul(k));

const FLASH_EVERY = 12;
/** Sorteio de 0 a 1 do `n`-ésimo relâmpago (`k` = qual deles): sai do número, e o vídeo repete o mesmo. */
const dice = (n: number, k: number) => {
  const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/**
 * Relâmpago da tempestade aos `age` segundos: um clarão lento e distante, um a cada 12 s em média (nunca menos de 9), que acende em meio segundo e apaga em
 * dois. `side` (-1 a 1) é o lugar na largura da frente, `k` a força e `n` o número dele (o trovão conta por aqui).
 */
export function flashAt(age: number): { side: number; k: number; n: number; delay: number } {
  const n = Math.floor(age / FLASH_EVERY), t = age - n * FLASH_EVERY - 1 - dice(n, 1) * 3, S = THREE.MathUtils.smoothstep;
  return { side: dice(n, 2) * 2 - 1, k: S(t, 0, 0.5) * (1 - S(t, 0.5, 2.5)) * (0.65 + 0.35 * dice(n, 3)), n, delay: 1.4 + dice(n, 4) * 1.6 };
}
