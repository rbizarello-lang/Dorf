// O corpo do cachorro (`kits/cao.ts`): onde cada vértice dele está numa hora do passo, sentado, farejando ou olhando para o lado.
//
// Como em `gait.ts`, a conta é uma só, sobre as operações que recebe (`Ops`): com nós de TSL é o shader (`joints`, materials.ts), com números
// roda no teste (`tests/cachorro.ts`). A pata manda: a que apoia fica parada no chão enquanto o corpo passa, a outra vem pelo ar, e os ossos
// de cima dobram o que for preciso para ligá-la ao corpo. O corpo inteiro (tronco, pescoço, cauda, ombro e quadril) gira como uma coisa só,
// então sentar é baixar a garupa: as patas ficam no chão e o joelho e o jarrete se fecham sozinhos.
//
// Medidas em milésimos do kit, com o cão parado olhando para +x. `joint` = [0, altura do quadril, quanto segue a parte, parte e lado].
import type { Ops } from './gait';

/** As partes, no peso do passo (`joint.w`, com o sinal do lado: + é z positivo). */
export const DOG = { body: 100, tail: 110, fore: 120, hind: 130 } as const;
/** Quanto ele anda num ciclo das quatro patas, a passo inteiro. */
export const PACE = 36;

/** Os ossos do cão parado, [x, y]: ombro, cotovelo, punho e pata; quadril, joelho, jarrete e pata; raiz do pescoço, nuca e raiz da cauda. */
export const BONES = {
  fore: [[7.2, 21.6], [4.7, 14], [7.7, 5.4], [8.9, 1.1]],
  hind: [[-12, 21], [-8.4, 13.4], [-14.9, 7.6], [-13.1, 1.1]],
  neck: [8.6, 23.4], nape: [15.6, 32.6], tail: [-15.6, 23.6],
} as const;
const HIP = BONES.hind[0][1];
/** O corpo gira em torno da cernelha. */
const PIVOT = [8.4, 20] as const;
/** Sentado: o giro do corpo (rad), quanto a pata de trás vem à frente e quanto o jarrete deita. */
const SIT = { pitch: 0.78, reach: 13.4, hock: 1.22 };
/** Do andar (uma pata por vez) ao trote (em diagonal), pela força do passo. */
const TROT = [0.68, 0.96] as const;

export interface Mood<T> {
  /** Hora do passo, em ciclos, e a força dele (0 a 1). */
  phase: T;
  go: T;
  who: T;
  time: T;
  /** Sentado (0 a 1), focinho no chão (0 a 1; negativo ergue a cabeça), cabeça para o lado (rad) e rabo abanando (0 a 1). */
  sit: T;
  dip: T;
  yaw: T;
  wag: T;
}

/** Quanto o vértice em `p` (unidades do kit) sai do lugar, e quanto a parte dele girou no plano do corpo (`turn`, para a normal). */
export function dog<T>(o: Ops<T>, p: { x: T; y: T; z: T }, joint: { y: T; z: T; w: T }, m: Mood<T>): { x: T; y: T; z: T; turn: T } {
  const { n, add, mul, sub, div, min, max, sin, cos, keep } = o, TAU = Math.PI * 2;
  const one = n(1), zero = n(0);
  const clamp = (a: T, lo: number, hi: number) => min(max(a, n(lo)), n(hi));
  const ease = (lo: number, hi: number, x: T) => { const t = keep(clamp(div(sub(x, n(lo)), n(hi - lo)), 0, 1)); return mul(t, t, sub(n(3), mul(n(2), t))); };
  const mix = (a: T, b: T, t: T) => add(a, mul(sub(b, a), t));
  const neg = (a: T) => mul(n(-1), a);
  /** (x, y) girado de `a`, para a frente e para cima. */
  const turn = (x: T, y: T, a: T): [T, T] => { const c = keep(cos(a)), s = keep(sin(a)); return [sub(mul(x, c), mul(y, s)), add(mul(y, c), mul(x, s))]; };

  const unit = keep(div(joint.y, n(HIP))), x = keep(div(p.x, unit)), y = keep(div(p.y, unit)), z = keep(div(p.z, unit)), k = joint.z;
  const side = keep(sub(mul(n(2), o.step(zero, joint.w)), one)), code = keep(mul(joint.w, side));
  const is = (part: number) => mul(o.step(n(part - 0.5), code), sub(one, o.step(n(part + 9.5), code)));
  const { phase, go, sit, dip } = m, down = keep(max(dip, zero)), low = keep(ease(0.1, 1, sit)), trot = keep(ease(TROT[0], TROT[1], go));

  // ---- o corpo: baixa quando as pernas se abrem, sobe e desce duas vezes por ciclo no trote, e pende um pouco para a pata que apoia
  const beat = keep(sin(mul(n(TAU * 2), sub(phase, n(0.06)))));
  const pitch = keep(add(mul(low, n(SIT.pitch)), mul(down, n(-0.1)), mul(go, n(0.014), beat)));
  const dx = add(mul(low, n(0.9)), mul(down, n(0.5))), dy = keep(add(mul(low, n(1.1)), mul(down, n(-1.9)), mul(go, sub(mul(beat, mix(n(0.16), n(0.5), trot)), n(0.95)))));
  const body = (bx: T, by: T): [T, T] => { const [a, b] = turn(sub(bx, n(PIVOT[0])), sub(by, n(PIVOT[1])), pitch); return [add(a, n(PIVOT[0]), dx), add(b, n(PIVOT[1]), dy)]; };
  const [bodyX, bodyY] = body(x, y);

  // ---- pescoço (k de 0 a 1) e cabeça (de 1 a 2): desfazem o giro do corpo, acenam no andar e descem ao chão para farejar
  const bend = keep(clamp(k, 0, 1)), nod = keep(clamp(sub(k, one), 0, 1));
  const level = keep(neg(add(mul(low, n(SIT.pitch * 0.5)), mul(go, n(0.03), beat))));
  const neckBy = keep(add(level, mul(down, n(-1.2)), mul(go, sub(one, trot), n(0.05), sin(mul(n(TAU * 2), sub(phase, n(0.3)))))));
  const headBy = keep(add(level, mul(down, n(-0.42)), mul(min(dip, zero), n(-0.5))));
  const about = (at: readonly [number, number], qx: T, qy: T, a: T): [T, T] => { const [a0, b0] = turn(sub(qx, n(at[0])), sub(qy, n(at[1])), a); return [add(a0, n(at[0])), add(b0, n(at[1]))]; };
  const [hx, hy] = about(BONES.nape, x, y, mul(headBy, nod)), [nx, ny] = about(BONES.neck, hx, hy, mul(neckBy, bend)), [ux, uy] = body(nx, ny);
  // Olhar para o lado: a cabeça vira na nuca e o pescoço acompanha um pouco.
  const [px, py] = about(BONES.neck, n(BONES.nape[0]), n(BONES.nape[1]), neckBy), [napeX] = body(px, py), [neckX] = body(n(BONES.neck[0]), n(BONES.neck[1]));
  const spin = (at: T, qx: T, qz: T, a: T): [T, T] => { const [a0, b0] = turn(sub(qx, at), qz, a); return [add(a0, at), b0]; };
  const [vx, vz] = spin(napeX, ux, z, mul(m.yaw, nod, n(0.68))), [wx, wz] = spin(neckX, vx, vz, mul(m.yaw, bend, n(0.32)));
  // O peito enche e esvazia.
  const breath = mul(n(0.018), sub(one, bend), sin(add(mul(m.time, n(1.9)), m.who)));

  // ---- cauda (k de 0 na raiz a 1 na ponta): sobe com o trote, deita no chão de quem senta e abana
  const lift = mul(k, add(mul(low, n(-0.8)), mul(go, n(-0.12)), mul(m.wag, sub(one, low), n(-0.2))));
  const swing = keep(mul(k, add(mul(m.wag, n(0.62), sin(add(mul(m.time, n(8.4)), m.who))), mul(n(0.14), sin(add(mul(m.time, n(1.3)), mul(m.who, n(2.1))))), mul(go, n(0.16), sin(mul(n(TAU), phase))))));
  const [tx, ty] = about(BONES.tail, x, y, lift), [sx, sy] = body(tx, ty), [rootX] = body(n(BONES.tail[0]), n(BONES.tail[1])), [cx, cz] = spin(rootX, sx, z, swing);

  // ---- patas
  const hind = keep(is(DOG.hind)), at = (i: number, c: 0 | 1) => mix(n(BONES.fore[i][c]), n(BONES.hind[i][c]), hind);
  const from = (i: number, j: number) => Math.hypot(BONES.fore[i][0] - BONES.fore[j][0], BONES.fore[i][1] - BONES.fore[j][1]), back = (i: number, j: number) => Math.hypot(BONES.hind[i][0] - BONES.hind[j][0], BONES.hind[i][1] - BONES.hind[j][1]);
  const lean = (b: readonly (readonly [number, number])[], i: number) => Math.atan2(b[i + 1][0] - b[i][0], b[i][1] - b[i + 1][1]);
  const duty = keep(mix(n(0.66), n(0.52), trot));
  // Andando: trás, frente, trás, frente, um lado e depois o outro. No trote a da frente vai com a de trás do lado contrário.
  const u = keep(o.fract(add(phase, mul(n(0.25), sub(one, side)), mul(sub(hind, one), mix(n(0.25), n(0.5), trot)))));
  const s = keep(clamp(div(sub(u, duty), sub(one, duty)), 0, 1)), s2 = keep(mul(s, s)), s3 = keep(mul(s2, s)), air = keep(o.step(duty, u));
  const travel = keep(mul(go, n(PACE))), half = keep(mul(travel, duty, n(0.5)));
  const ground = sub(half, mul(travel, u)), fly = sub(mul(half, add(mul(n(-4), s3), mul(n(6), s2), n(-1))), mul(travel, sub(one, duty), add(mul(n(2), s3), mul(n(-3), s2), s)));
  const step = keep(mix(ground, fly, air));
  // Ao sentar, uma pata de trás vem à frente e depois a outra.
  const came = keep(mul(hind, ease(0, 0.66, add(sit, mul(n(-0.17), sub(one, side))))));
  const footX = keep(add(at(3, 0), step, mul(came, n(SIT.reach)))), footY = keep(add(mul(go, n(4), s, sub(one, s), mix(n(3.4), n(2.7), hind), mix(n(0.7), n(1), trot)), mul(came, sub(one, came), n(5))));
  const push = n(-0.6), tilt = keep(add(mul(go, mix(mul(push, ease(0.5, 1, div(u, duty))), add(mul(push, sub(one, ease(0, 0.8, s))), mul(n(-5.2), s, sub(one, s), sub(one, s))), air)), mul(came, n(SIT.hock))));
  const toe = mul(tilt, air, ease(0.1, 0.5, s));
  const [ox, oy] = turn(sub(at(2, 0), at(3, 0)), sub(at(2, 1), at(3, 1)), tilt), ankleX = add(footX, ox), ankleY = add(footY, at(3, 1), oy);
  // A espádua escorrega sobre as costelas e dá alcance à pata da frente.
  const [jx, jy] = body(at(0, 0), at(0, 1)), topX = keep(add(jx, mul(step, mix(n(0.24), n(0.06), hind)))), topY = keep(jy);
  const l1 = mix(n(from(0, 1)), n(back(0, 1)), hind), l2 = mix(n(from(1, 2)), n(back(1, 2)), hind), ex = keep(sub(ankleX, topX)), ey = keep(sub(ankleY, topY));
  const reach = keep(min(max(o.sqrt(add(mul(ex, ex), mul(ey, ey))), n(2)), sub(add(l1, l2), n(0.02))));
  const near = o.acos(clamp(div(add(mul(l1, l1), mul(reach, reach), neg(mul(l2, l2))), mul(n(2), l1, reach)), -1, 1));
  const inner = o.acos(clamp(div(add(mul(l1, l1), mul(l2, l2), neg(mul(reach, reach))), mul(n(2), l1, l2)), -1, 1));
  // O joelho aponta para a frente e o cotovelo para trás.
  const knee = keep(sub(mul(n(2), hind), one)), a1 = keep(add(o.angle(ex, neg(ey)), mul(knee, near))), a2 = sub(a1, mul(knee, sub(n(Math.PI), inner)));
  const d1 = keep(sub(a1, mix(n(lean(BONES.fore, 0)), n(lean(BONES.hind, 0)), hind))), d2 = keep(sub(a2, mix(n(lean(BONES.fore, 1)), n(lean(BONES.hind, 1)), hind)));
  const bone = (i: number, a: T, atX: T, atY: T): [T, T] => { const [a0, b0] = turn(sub(x, at(i, 0)), sub(y, at(i, 1)), a); return [add(a0, atX), add(b0, atY)]; };
  const [q1x, q1y] = bone(0, d1, topX, topY), [q2x, q2y] = bone(1, d2, add(topX, mul(l1, sin(a1))), sub(topY, mul(l1, cos(a1)))), soleY = add(footY, at(3, 1)), [q3x, q3y] = bone(3, tilt, footX, soleY), [q4x, q4y] = bone(3, toe, footX, soleY);
  // k: de −1 (o corpo) a 0 (o osso de cima), 1 (o de baixo), 2 (o pé) e 3 (os dedos).
  const w1 = keep(clamp(add(k, one), 0, 1)), w2 = keep(clamp(k, 0, 1)), w3 = keep(clamp(sub(k, one), 0, 1)), w4 = keep(clamp(sub(k, n(2)), 0, 1));
  const chain = (b: T, q1: T, q2: T, q3: T, q4: T) => mix(mix(mix(mix(b, q1, w1), q2, w2), q3, w3), q4, w4);
  // Sentado, a coxa abre para fora.
  const splay = mul(came, side, w1, sub(one, w3), n(1.7));

  const isBody = keep(is(DOG.body)), isTail = keep(is(DOG.tail)), isLeg = keep(sub(one, add(isBody, isTail)));
  const pick = (b: T, t: T, l: T) => add(mul(isBody, b), mul(isTail, t), mul(isLeg, l));
  return {
    x: mul(unit, sub(pick(wx, cx, chain(bodyX, q1x, q2x, q3x, q4x)), x)),
    y: mul(unit, sub(pick(uy, sy, chain(bodyY, q1y, q2y, q3y, q4y)), y)),
    z: mul(unit, sub(pick(mul(wz, add(one, breath)), cz, add(z, splay)), z)),
    turn: pick(add(pitch, mul(headBy, nod), mul(neckBy, bend)), add(pitch, lift), chain(pitch, d1, d2, tilt, toe)),
  };
}

const ramp = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Distância de (x, y) ao osso de `a` a `b`. */
const off = (x: number, y: number, a: readonly [number, number], b: readonly [number, number]) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
};
/**
 * A junta de cada ponto do cão, só pelo lugar dele: vale para a pele contínua da rua e para as partes soltas do mapa, e muda aos poucos do
 * tronco para a coxa e o pescoço, senão a pele rasgaria ali.
 */
export function rig(x: number, y: number, z: number): [number, number, number, number] {
  const s = z < 0 ? -1 : 1, wide = ramp(0.6, 2.6, Math.abs(z));
  for (const [part, b, r] of [[DOG.hind, BONES.hind, 5.4], [DOG.fore, BONES.fore, 4.2]] as const) {
    const [top, bend, ankle, foot] = b, near = Math.min(off(x, y, top, bend), off(x, y, bend, ankle), off(x, y, ankle, foot));
    // Do tronco para a coxa: quanto mais longe do osso, mais ela é corpo. Abaixo do ventre, o que está à volta do osso já é só perna.
    const thigh = (1 - ramp(r * 0.45, r, near)) * wide * (1 - ramp(top[1] - 1.5, top[1] + 3, y)), below = ramp(bend[1] + 1.6, bend[1] - 1.4, y);
    const hold = thigh + ((1 - ramp(r * 0.8, r * 1.15, near)) * ramp(0.4, 1.4, Math.abs(z)) - thigh) * below;
    if (hold < 0.001) continue;
    if (y > ankle[1] + 1.6) return [0, HIP, hold - 1 + ramp(bend[1] + 1.8, bend[1] - 2.2, y) * ramp(0.7, 1, hold), s * part];
    return [0, HIP, 1 + ramp(ankle[1] + 1.6, ankle[1] - 1.6, y) + ramp(foot[0] - 0.6, foot[0] + 1.2, x) * ramp(foot[1] + 2.6, foot[1] + 1, y), s * part];
  }
  const [ax, ay] = BONES.neck, [bx, by] = BONES.nape, L = Math.hypot(bx - ax, by - ay), t = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L;
  return [0, HIP, x < 4 ? 0 : ramp(-1.5, L * 0.85, t) + ramp(L - 3, L + 1, (t * 1.6 + (x - ax) * 0.9) / 1.95), DOG.body];
}
/** A da cauda, com `k` de 0 na raiz a 1 na ponta, e a do que está preso à cabeça. */
export const tailRig = (k: number): [number, number, number, number] => [0, HIP, k, DOG.tail];
export const HEAD: [number, number, number, number] = [0, HIP, 2, DOG.body];
