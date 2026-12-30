// O andar da gente (`kits/gente.ts`, `kits/genteDeRua.ts`): onde cada vértice de uma pessoa está numa hora do passo.
//
// A conta é uma só, escrita sobre as operações que recebe (`Ops`): com nós de TSL ela é o shader (`joints`, materials.ts), com números
// ela roda no teste, que mede o pé no chão (`tests/andar.ts`). A perna sai do pé para o quadril: o pé que apoia fica parado no chão enquanto
// o corpo passa por cima dele (calcanhar, planta, ponta), o outro vem pelo ar, e a coxa e a canela são os dois ossos que ligam o quadril
// a ele. Assim o pé não patina nem afunda, em qualquer tamanho de perna.
//
// Medidas em alturas do quadril, que é a altura do pivô da perna (a pessoa pisa em y = 0); as do mapa e as da rua têm a mesma proporção.

/** Quanto a pessoa anda num ciclo (dois passos), em unidades do kit. */
export const STRIDE = 0.052;
/** Vaivém da perna de bicho (rad), que gira inteira. */
export const SWING = 0.55;
/** Parte do ciclo em que o pé fica no chão: acima de 0,5 há sempre um, e por um instante os dois. */
const DUTY = 0.62;
/** O passo do boneco do mapa, de perna curta, não passa disto por ciclo (alturas do quadril). */
const LONGEST = 1.75;
const THIGH = 0.469, SHIN = 0.404, ANKLE = 0.127;
/** Do tornozelo à bola do pé e ao calcanhar. */
const BALL = 0.13, HEEL = 0.094;
/** Quanto a ponta do pé sobe ao tocar o chão e o calcanhar ao deixá-lo (rad). */
const STRIKE = 0.3, PUSH = 0.78;
/** O corpo desce quando as pernas se abrem: o meio e a variação, em unidades do kit. */
const DROP = 0.0013, HEAVE = 0.0009;

/** As juntas de gente no peso do passo (`joint.w`, com o sinal do lado: + é z positivo): a dezena é a parte, o resto o ajuste dela. */
export const PART = { leg: 20, arm: 30, body: 40, skirt: 50, head: 60, wheel: 70, tool: 80 } as const;
/** Na perna: a pele à mostra não leva a cor sorteada da calça. */
export const BARE = 1;
/** Na perna e na saia: quem anda de saia comprida dá passos mais curtos, e mais deles. */
export const GOWN = 2, GOWN_STEP = 0.7;
/** A partir daqui a junta é de gente. */
export const HUMAN = 15;

export interface Ops<T> {
  n(v: number): T;
  add(...a: T[]): T;
  mul(...a: T[]): T;
  sub(a: T, b: T): T;
  div(a: T, b: T): T;
  min(a: T, b: T): T;
  max(a: T, b: T): T;
  sin(a: T): T;
  cos(a: T): T;
  acos(a: T): T;
  /** Ângulo do vetor (x, y). */
  angle(y: T, x: T): T;
  sqrt(a: T): T;
  fract(a: T): T;
  /** 1 se `x` ≥ `edge`. */
  step(edge: T, x: T): T;
  /** Guarda numa variável o que se usa mais de uma vez. */
  keep(a: T): T;
}

export const NUMBERS: Ops<number> = {
  n: (v) => v,
  add: (...a) => a.reduce((s, v) => s + v, 0),
  mul: (...a) => a.reduce((s, v) => s * v, 1),
  sub: (a, b) => a - b,
  div: (a, b) => a / b,
  min: Math.min,
  max: Math.max,
  sin: Math.sin,
  cos: Math.cos,
  acos: Math.acos,
  angle: Math.atan2,
  sqrt: Math.sqrt,
  fract: (a) => a - Math.floor(a),
  step: (edge, x) => (x >= edge ? 1 : 0),
  keep: (a) => a,
};

const TAU = Math.PI * 2;

/** Quanto o corpo desce nesta hora do passo (`phase` em ciclos, `go` = força do passo, 0 a 1). */
export const heave = <T>(o: Ops<T>, phase: T, go: T) => o.mul(go, o.add(o.n(DROP), o.mul(o.n(HEAVE), o.cos(o.mul(o.n(2 * TAU), o.sub(phase, o.n(0.06)))))));

export interface Moment<T> {
  /** Hora do passo, em ciclos (0 = o calcanhar do lado + toca o chão). */
  phase: T;
  /** Força do passo: 0 parado, 1 passo inteiro. */
  go: T;
  /** Quanto o corpo desceu (`heave`): só no lote que anda a pé. */
  low: T;
  /** Quem é, de 0 a 15, para os gestos não saírem em coro. */
  who: T;
  time: T;
}

/** Quanto o vértice em `p` (unidades do kit) sai do lugar; `joint` = [pivô x, pivô y, quanto segue a parte de baixo, parte e lado]. */
export function human<T>(o: Ops<T>, p: { x: T; y: T; z: T }, joint: { x: T; y: T; z: T; w: T }, m: Moment<T>): { x: T; y: T; z: T } {
  const { n, add, mul, sub, div, min, max, sin, cos, keep } = o;
  const one = n(1), zero = n(0);
  const clamp = (a: T, lo: number, hi: number) => min(max(a, n(lo)), n(hi));
  const ease = (lo: number, hi: number, x: T) => { const t = keep(clamp(div(sub(x, n(lo)), n(hi - lo)), 0, 1)); return mul(t, t, sub(n(3), mul(n(2), t))); };
  const mix = (a: T, b: T, t: T) => add(a, mul(sub(b, a), t));
  /** (x, y) girado de `a`, para a frente e para cima. */
  const turn = (x: T, y: T, a: T): [T, T] => { const c = keep(cos(a)), s = keep(sin(a)); return [sub(mul(x, c), mul(y, s)), add(mul(y, c), mul(x, s))]; };

  const side = keep(sub(mul(n(2), o.step(zero, joint.w)), one)), code = keep(mul(joint.w, side));
  const is = (part: number) => mul(o.step(n(part - 0.5), code), sub(one, o.step(n(part + 9.5), code)));
  const { phase, go } = m, k = joint.z;
  const dx = keep(sub(p.x, joint.x)), dy = keep(sub(p.y, joint.y)), h = joint.y;
  const beat = keep(cos(mul(n(TAU), sub(phase, n(0.03)))));

  // ---- perna
  const u = keep(o.fract(add(phase, mul(n(0.25), sub(one, side))))), gown = o.step(n(GOWN / 10 - 0.05), o.fract(div(code, n(10))));
  const travel = keep(mul(go, min(n(STRIDE), mul(h, n(LONGEST))), sub(one, mul(gown, n(1 - GOWN_STEP)))));
  /** O tornozelo de um pé inclinado de `a`, apoiado no ponto que está `ahead` à frente dele. */
  const over = (ahead: number, a: T) => { const [x, y] = turn(mul(h, n(-ahead)), mul(h, n(ANKLE)), a); return [add(x, mul(h, n(ahead))), y] as const; };
  const calm = keep(sub(one, mul(gown, n(0.85))));
  const strike = keep(mul(go, calm, n(STRIKE), sub(one, ease(0, 0.13, u)))), push = keep(mul(go, calm, n(-PUSH), ease(0.3, DUTY + 0.04, u)));
  const [hx, hy] = over(-HEEL, strike), [bx, by] = over(BALL, push);
  const flat = keep(mul(h, n(ANKLE))), way = (at: T) => mul(travel, sub(add(n(0.29), mul(gown, n(0.07))), at));
  const sx = add(way(u), hx, bx), sy = sub(add(hy, by), flat);
  // Pelo ar: sai e chega com a velocidade do chão, para o pé não dar tranco.
  const s = keep(clamp(div(sub(u, n(DUTY)), n(1 - DUTY)), 0, 1)), s2 = keep(mul(s, s)), s3 = keep(mul(s2, s));
  const [ex, ey] = over(BALL, mul(go, calm, n(-PUSH * 0.986))), [ax, ay] = over(-HEEL, mul(go, calm, n(STRIKE)));
  const glide = mul(travel, n(DUTY - 1));
  const fx = add(mul(add(way(n(DUTY)), ex), add(mul(n(2), s3), mul(n(-3), s2), one)), mul(glide, add(s3, mul(n(-2), s2), s)), mul(add(way(zero), ax), sub(mul(n(3), s2), mul(n(2), s3))), mul(glide, sub(s3, s2)));
  const fy = add(mix(ey, ay, ease(0, 1, s)), mul(go, calm, h, n(0.3), s, sub(one, s)));
  const air = keep(o.step(n(DUTY), u));
  const footX = keep(mix(sx, fx, air)), footY = keep(add(sub(mix(sy, fy, air), h), m.low));
  const tilt = mix(add(strike, push), mul(go, calm, mix(n(-PUSH * 0.986), n(STRIKE), ease(0, 0.8, s))), air);
  // Os dois ossos: o joelho dobra para a frente o que faltar.
  const l1 = keep(mul(h, n(THIGH))), l2 = keep(mul(h, n(SHIN)));
  const reach = keep(clampTo(o, o.sqrt(add(mul(footX, footX), mul(footY, footY))), mul(h, n(0.3)), add(l1, l2)));
  const lean = keep(o.angle(footX, mul(n(-1), footY)));
  const near = o.acos(clamp(div(add(mul(l1, l1), mul(reach, reach), mul(n(-1), l2, l2)), mul(n(2), l1, reach)), -1, 1));
  const inner = o.acos(clamp(div(add(mul(l1, l1), mul(l2, l2), mul(n(-1), reach, reach)), mul(n(2), l1, l2)), -1, 1));
  const thigh = keep(add(lean, near)), shin = keep(sub(thigh, sub(n(Math.PI), inner)));
  const [tx, ty] = turn(dx, dy, thigh), [kx, ky] = turn(zero, mul(n(-1), l1), thigh), [cx, cy] = turn(dx, add(dy, l1), shin), [mx, my] = turn(zero, mul(n(-1), l2), shin);
  // A ponta do pé fica no chão enquanto o calcanhar sobe, e só acompanha o resto depois de sair dele.
  const toe = mix(strike, mul(tilt, ease(0, 0.35, s)), air), ball = keep(mul(h, n(BALL))), low = keep(add(dy, l1, l2));
  const [sX, sY] = turn(dx, low, tilt), [qX, qY] = turn(ball, mul(n(-1), flat), tilt), [tX, tY] = turn(sub(dx, ball), add(low, flat), toe);
  const tip = keep(ease(BALL * 0.8, BALL * 1.35, div(dx, h)));
  const px = mix(sX, add(qX, tX), tip), py = mix(sY, add(qY, tY), tip);
  const calf = clamp(k, 0, 1), foot = clamp(sub(k, one), 0, 1);
  const legX = mix(mix(tx, add(kx, cx), calf), add(kx, mx, px), foot), legY = mix(mix(ty, add(ky, cy), calf), add(ky, my, py), foot);

  // ---- braço: ao contrário da perna do mesmo lado, com o cotovelo que fecha na frente; parado, um gesto de vez em quando
  const busy = sub(code, n(PART.arm)), fore = keep(mul(side, n(-1), beat));
  const mood = add(mul(m.time, n(0.31)), mul(m.who, n(1.7)));
  const talk = keep(mul(sub(one, go), ease(0.7, 0.95, sin(mood)), o.step(zero, mul(side, sin(add(mul(m.who, n(2.3)), one))))));
  const wave = sin(mul(m.time, n(2.6)));
  const lift = keep(add(mul(go, sub(mul(n(0.31), fore), add(busy, n(0.02)))), mul(talk, add(n(0.3), mul(n(0.07), wave)))));
  const flex = add(mul(go, add(n(0.1), mul(n(0.24), max(fore, zero)))), mul(talk, add(n(1.15), mul(n(0.16), wave))));
  const half = mul(h, n(-0.235)), [ux, uy] = turn(dx, dy, lift), [ox, oy] = turn(zero, half, lift), [wx, wy] = turn(dx, sub(dy, half), add(lift, flex));
  const armX = mix(ux, add(ox, wx), k), armY = mix(uy, add(oy, wy), k);

  // ---- tronco: os ombros vão com os braços e o quadril com as pernas
  const isArm = keep(is(PART.arm)), isBody = is(PART.body), isSkirt = is(PART.skirt), isHead = is(PART.head), isLeg = is(PART.leg), isWheel = is(PART.wheel);
  const spin = keep(mul(go, beat, n(0.1), add(mul(isBody, k), mul(isArm, sub(one, o.step(n(0.01), busy))), mul(isSkirt, k, n(-0.8)))));
  // ---- cabeça: quem espera olha em volta, quem anda olha a estrada
  const gaze = keep(mul(isHead, clamp(mul(n(1.9), sin(add(mul(m.time, n(0.27)), mul(m.who, n(2.1)), mul(joint.x, n(40))))), -1, 1), mix(n(0.42), n(0.1), go)));
  const yaw = keep(add(spin, gaze)), cyaw = sub(cos(yaw), one), syaw = sin(yaw);
  // ---- saia: a barra acompanha as pernas de cada lado e abre com elas
  const reachX = mul(travel, n(0.17), beat), across = clamp(div(p.z, mul(h, n(0.2))), -1, 1), open = keep(mul(isSkirt, k, go, n(0.12)));
  // (a aba do casaco comprido vai com a coxa do lado dela, senão o joelho a fura)
  const flap = mul(n(-1), dy, sin(thigh), min(mul(across, side, n(2)), one));
  const hem = add(mul(isSkirt, mix(flap, mul(k, reachX, across), gown)), mul(dx, open, add(one, mul(beat, beat))));
  // ---- roda do carrinho de mão, de cinco raios: quatro quintos de volta por ciclo
  const [rx, ry] = turn(dx, dy, mul(phase, n(-TAU * 0.8)));

  // ---- ferramenta: vai para o ombro de quem anda (`k` = quanto gira)
  const isTool = keep(is(PART.tool)), [qx, qy] = turn(dx, dy, mul(k, ease(0.35, 0.9, go)));

  const still = sub(one, add(isLeg, isArm, isWheel, isTool));
  return {
    x: add(sub(add(mul(isLeg, legX), mul(isArm, armX), mul(isWheel, rx), mul(isTool, qx), mul(still, dx)), dx), hem, sub(mul(dx, cyaw), mul(p.z, syaw))),
    y: sub(add(mul(isLeg, legY), mul(isArm, armY), mul(isWheel, ry), mul(isTool, qy), mul(still, dy)), dy),
    z: add(mul(dx, syaw), mul(p.z, add(cyaw, open))),
  };
}

const clampTo = <T>(o: Ops<T>, a: T, lo: T, hi: T) => o.min(o.max(a, lo), hi);
