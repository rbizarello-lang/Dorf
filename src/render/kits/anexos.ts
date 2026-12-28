import * as THREE from 'three/webgpu';
import type { Theme } from '../../themes/types';
import { prism } from './cidade';
import { lathe, loft, type SPart, type V3 } from './escultura';
import type { Prims } from './inverno';

// O anexo do quintal (`shed`): o depósito, o paiol ou o telheiro atrás da casa grande da rua. Até 28/12/2026 ele era uma casa comum em
// escala 0,75 a 0,9, com a porta e as janelas na metade do tamanho de uma pessoa, e lia como casa de brinquedo (pedido do Roger).
// Agora é uma construção de serviço desenhada no tamanho dela: um cômodo só, porta em que uma pessoa passa (`DOOR_H`) e nenhuma janela de
// moradia. A forma sai do celeiro do tema (`Theme.barn`), que é a mesma tradição de construir. Frente (porta) em +z.

/** Altura da porta: a pessoa do mapa tem 0,07. */
const DOOR_H = 0.074;
/** Paredes: largura e fundo, dentro do bloco de pedra do lote; e a altura, que deixa o beiral acima da cabeça de quem passa. */
const W = 0.1, D = 0.09, H = 0.089;
/** A planta, para quem desvia dele (`ascentLayer.ts`). */
export const SHED_BODY = { w: W, d: D };

type Shed = Theme['barn']['style'];
interface Look {
  /** Telhado: duas águas de empena para a frente ou de beiral para a frente, uma água só (cai para trás) ou laje. */
  roof: 'empena' | 'beiral' | 'uma' | 'laje';
  /** Altura do telhado e quanto ele passa da parede. */
  rise: number;
  over: number;
  /** Do que é a parede: tábua em pé, tronco deitado, esteio com painel claro ou alvenaria lisa. */
  wall: 'tabua' | 'tronco' | 'esteio' | 'massa';
  door: string;
  /** Pé de pedra ou tijolo sob a parede, com a altura dele. */
  base?: readonly [string, number];
  /** O que fica encostado: lenha ao lado, talhas, feno, abóboras; e a neve no telhado. */
  by: 'lenha' | 'talhas' | 'feno' | 'cestos';
  snow?: true;
}
const LOOK: Record<Shed, Look> = {
  schuur: { roof: 'empena', rise: 0.05, over: 0.008, wall: 'tabua', door: '#2f4a38', base: ['#9a5236', 0.012], by: 'lenha' },
  stolp: { roof: 'empena', rise: 0.05, over: 0.008, wall: 'tabua', door: '#2f4a38', base: ['#9a5236', 0.012], by: 'lenha' },
  silos: { roof: 'laje', rise: 0.012, over: 0.002, wall: 'massa', door: '#734332', by: 'talhas' },
  kura: { roof: 'beiral', rise: 0.04, over: 0.014, wall: 'esteio', door: '#5f4e3f', base: ['#8f8a80', 0.01], by: 'feno' },
  paiol: { roof: 'beiral', rise: 0.036, over: 0.014, wall: 'esteio', door: '#2f6fa8', base: ['#8f7a64', 0.012], by: 'cestos' },
  stabbur: { roof: 'empena', rise: 0.044, over: 0.012, wall: 'tronco', door: '#4a3326', base: ['#7d7a76', 0.012], by: 'lenha', snow: true },
  fenil: { roof: 'empena', rise: 0.036, over: 0.014, wall: 'tronco', door: '#4a3326', base: ['#a3a095', 0.024], by: 'lenha' },
  bergerie: { roof: 'uma', rise: 0.026, over: 0.008, wall: 'massa', door: '#7f9a92', by: 'cestos' },
  gambrel: { roof: 'uma', rise: 0.03, over: 0.008, wall: 'tabua', door: '#ede8dc', base: ['#8d877c', 0.01], by: 'cestos' },
  ahir: { roof: 'laje', rise: 0.014, over: 0.003, wall: 'massa', door: '#7a5438', by: 'talhas' },
};

const shade = (c: THREE.ColorRepresentation, f: number) => new THREE.Color(c).multiplyScalar(f);

/** Uma água de telhado: placa de `len` ao longo de x, com a face de baixo na reta de (za, ya) a (zb, yb). */
export const agua = (len: number, za: number, ya: number, zb: number, yb: number, th = 0.006) => {
  if (za > zb) [za, ya, zb, yb] = [zb, yb, za, ya];
  const d = Math.hypot(zb - za, yb - ya);
  return new THREE.BoxGeometry(len, th, d).translate(0, th / 2, 0).rotateX(-Math.atan2(yb - ya, zb - za)).translate(0, (ya + yb) / 2, (za + zb) / 2);
};
/** Tronco de pirâmide de base retangular: de meias medidas (x0, z0) em `y0` a (x1, z1) em `y1`. */
export const tronco = (y0: number, x0: number, z0: number, y1: number, x1: number, z1: number, x = 0, z = 0) => {
  const ring = (y: number, a: number, b: number): V3[] => [[x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b], [x - a, y, z - b]];
  return loft([ring(y0, x0, z0), ring(y1, x1, z1)]);
};

/** `far` é a versão leve do zoom aberto (`Lib.farGeo`): o mesmo corpo, a porta e o telhado, sem mata-juntas, troncos, ferragem nem o que fica à porta. */
export function shedGeometry(P: Prims, { style, colors }: Theme['barn'], far = false): THREE.BufferGeometry {
  const L = LOOK[style], [, , detail] = colors, parts: SPart[] = [];
  // O stolp e o stabbur são de tijolo e de tábua vermelha: o depósito é de tábua alcatroada, com a telha do beiral, e de tronco.
  const wall = style === 'stolp' ? '#3a302a' : colors[0], roof = style === 'stolp' ? '#b3583d' : style === 'fenil' ? '#8d8f90' : colors[1];
  const add = (geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, more: Partial<SPart> = {}) => parts.push({ geo, color, ...more });
  const b = L.base?.[1] ?? 0, fz = D / 2, one = L.roof === 'uma', flat = L.roof === 'laje', dark = shade(wall, 0.68), beam = L.wall === 'esteio' ? detail : dark;
  if (L.base) add(P.box(W + 0.005, b, D + 0.005), L.base[0]);
  // O corpo. Com uma água só a parede da frente é a alta; na laje as paredes fecham para cima, como as de barro.
  const top = (z: number) => H + (one ? L.rise * (0.5 + z / D) : 0), t = flat ? 0.94 : 1;
  const ring = (y: number, hw: number, hd: number): V3[] => [[hw, y, -hd], [hw, y, hd], [-hw, y, hd], [-hw, y, -hd]];
  const lid = ring(0, (W / 2) * t, fz * t).map(([x, , z]): V3 => [x, top(z / t), z]);
  add(loft([ring(b, W / 2, fz), lid]), wall, { grad: [0.82, 1.05, b, H] });
  const face = (z: number, y: number) => z * (1 - (1 - t) * (y / H));

  if (far) { /* só o corpo */ } else if (L.wall === 'tabua') {
    // Mata-juntas nas quatro faces e as tábuas de canto.
    for (const x of [-0.034, 0.034]) add(P.box(0.0025, H - b, 0.002, x, b, fz + 0.0008), dark);
    for (const s of [-1, 1]) for (const z of [-0.024, 0, 0.024]) add(P.box(0.002, H - b, 0.0025, s * (W / 2 + 0.0008), b, z), dark);
    for (const x of [-1, 1]) for (const z of [-1, 1]) add(P.box(0.005, top(z * fz) - b, 0.005, x * (W / 2 - 0.001), b, z * (fz - 0.001)), detail);
  } else if (L.wall === 'tronco') {
    // Fiadas de tronco, com as pontas cruzadas nos cantos.
    for (let y = b + 0.012; y < H - 0.004; y += 0.0165) {
      for (const s of [-1, 1]) add(P.box(W + 0.01, 0.005, 0.0045, 0, y, s * (fz + 0.0008)), dark), add(P.box(0.0045, 0.005, D + 0.01, s * (W / 2 + 0.0008), y + 0.007, 0), dark);
    }
  } else if (L.wall === 'esteio') {
    // Esteios, frechal e travessa à vista.
    for (const x of [-W / 2, W / 2]) for (const z of [-fz, fz]) add(P.box(0.007, H - b, 0.007, x, b, z), beam);
    for (const s of [-1, 1]) {
      add(P.box(W, 0.006, 0.004, 0, H - 0.006, s * (fz + 0.001)), beam);
      add(P.box(0.004, 0.005, D, s * (W / 2 + 0.001), H * 0.55, 0), beam);
      add(P.box(0.004, H - b, 0.005, s * (W / 2 + 0.001), b, 0), beam);
    }
  } else {
    // Alvenaria: pedras de canto na Provença, fiada saliente no barro.
    for (const y of [0.012, 0.036, 0.06]) for (const s of [-1, 1]) add(P.box(0.013, 0.01, 0.003, s * (W / 2 - 0.007) * (y > 0.02 && y < 0.05 ? 1 : 0.97), y, face(fz, y) + 0.0006), detail);
  }

  // A porta: folha, batentes, verga e o ferrolho; por baixo a soleira.
  const dw = 0.034, dx = -0.012, dz = face(fz, 0.03);
  add(P.box(dw, DOOR_H - b * 0.4, 0.003, dx, b * 0.4, dz + 0.0012), L.door);
  if (!far) for (const s of [-1, 1]) add(P.box(0.004, DOOR_H + 0.001 - b * 0.4, 0.005, dx + s * (dw / 2 + 0.002), b * 0.4, dz + 0.001), beam);
  add(P.box(dw + 0.012, 0.005, 0.006, dx, DOOR_H, dz + 0.001), beam);
  if (!far) for (const y of [0.022, 0.056]) add(P.box(dw * 0.86, 0.0028, 0.002, dx, y, dz + 0.0034), shade(L.door, 0.7));
  add(P.box(dw + 0.008, 0.004, 0.01, dx, 0, fz + 0.005), L.base?.[0] ?? detail);

  // O telhado.
  const e = L.over, r = L.rise;
  const slab = (len: number, za: number, ya: number, zb: number, yb: number, c: THREE.ColorRepresentation, th?: number) => add(agua(len, za, ya, zb, yb, th), c, { grad: [0.84, 1.06, H - 0.01, H + r] });
  if (flat) {
    // Laje de barro: a platibanda baixa, o piso e as pontas das vigas de palmeira.
    add(P.box(W * t + 0.006, r, 0.006, 0, H, fz * t), wall), add(P.box(W * t + 0.006, r, 0.006, 0, H, -fz * t), wall);
    for (const s of [-1, 1]) add(P.box(0.006, r, D * t, s * W * 0.5 * t, H, 0), wall);
    add(P.box(W * t, 0.003, D * t, 0, H, 0), roof);
    if (!far) for (const x of [-0.036, -0.018, 0, 0.018, 0.036]) add(P.box(0.005, 0.005, 0.014, x, H - 0.011, fz * t + 0.004), detail);
  } else if (one) {
    slab(W + 2 * e, -fz - e, top(-fz) - (e * r) / D, fz + e, top(fz) + (e * r) / D, roof);
    if (style === 'bergerie') add(P.box(W + 0.004, 0.004, 0.006, 0, H - 0.005, -fz - 0.002), '#ece2cc');
  } else {
    const side = L.roof === 'beiral', half = side ? fz : W / 2, len = (side ? W : D) + 2 * (side ? 0.01 : 0.012), drop = (e * r) / half;
    add(prism(half * 2, r, (side ? W : D) - 0.002, H, 0, 0, side), wall, { grad: [0.95, 1.05, H, H + r] });
    const n = parts.length;
    slab(len, half + e, H - drop, 0, H + r, roof), slab(len, -half - e, H - drop, 0, H + r, roof);
    add(P.box(len + 0.002, 0.005, 0.009, 0, H + r + 0.002, 0), shade(roof, 0.8));
    if (L.snow) slab(len - 0.004, half + e - 0.004, H - drop + 0.0065, 0, H + r + 0.0065, '#eef4f8', 0.005), slab(len - 0.004, -half - e + 0.004, H - drop + 0.0065, 0, H + r + 0.0065, '#eef4f8', 0.005);
    if (!side) for (const p of parts.slice(n)) p.geo.rotateY(Math.PI / 2);
    // Empena de tábua com a portinhola do sótão.
    if (!side) add(P.box(0.018, 0.018, 0.003, 0, H + 0.006, fz + 0.0006), dark);
  }

  if (far) return P.kit(parts);
  // O que fica encostado, do lado livre da porta.
  const x0 = 0.032, z0 = fz + 0.007;
  if (L.by === 'lenha') for (let i = 0; i < 6; i++) add(P.cyl(0.0056, 0.0056, 0.016, 5).rotateX(Math.PI / 2).translate(x0 - 0.011 + (i % 3) * 0.0112, 0.0055 + Math.floor(i / 3) * 0.0102, z0), i % 2 ? '#a5835a' : '#8a6a48');
  else if (L.by === 'talhas') for (const [x, z, h] of [[x0 - 0.004, z0, 0.03], [x0 + 0.012, z0 - 0.002, 0.022]] as const) add(lathe([[h * 0.16, 0], [h * 0.4, h * 0.45], [h * 0.34, h * 0.72], [h * 0.18, h * 0.86], [h * 0.24, h], [0, h]], 7, x, z), '#b0613e');
  else if (L.by === 'feno') add(P.jitter(P.ico(0.02, 1), 0.004, 9).scale(1, 0.9, 0.62).translate(x0, 0.014, z0), '#cdb466');
  else for (const [x, h] of [[x0 - 0.008, 0.016], [x0 + 0.01, 0.013]] as const) add(P.cyl(h * 0.62, h * 0.48, h, 7, x, 0, z0), '#a9824f'), add(P.jitter(P.ico(h * 0.5, 0), 0.001, 4).scale(1, 0.6, 1).translate(x, h, z0), style === 'gambrel' ? '#d9721f' : style === 'paiol' ? '#e3b23c' : '#7a9a4a');
  return P.kit(parts);
}
