import type { HouseKind } from '../../themes/types';
import { TABUINHA, type Telha, type Vao, boards, caixilho, chamine, corpo, dado, duasAguas, folha, moldura, peitoril, porta, rect, vao, vaso } from './esquadrias';
import { type Face, Obra, type P2, type Skin, steps, vault } from './fachada';

/**
 * As casas dos Alpes vistas da rua: o chalé de base caiada e madeira em cima, com o balcão recortado e os gerânios sob o beiral largo; a casa
 * engadina de cal riscada (esgrafito), de janela funda e portão em arco; a casa de pedra com o balcão do milho; e, na primeira era, a de
 * tábuas sobre pedra. Todas de empena para a rua, com tabuinha presa por pedras ou lajes.
 */
const STONE: Skin = { color: '#8f897d' }, ROCK: Skin = { color: '#8d8d86' }, GERANIUM = ['#cf3a2c', '#e0503c', '#b82f2a'], LEAF = ['#4f7038', '#5f8042'];
const LAJE: Telha = { row: 1.7, pitch: 1.55, cols: 1, lip: 0.3, wave: (i, r) => dado(i, r) * 0.2, skin: { color: '#ffffff', tint: 1 } };

interface Look { wall: Skin; trim: Skin; door: Skin; dark: Skin; glass: Skin; stone: boolean }

/** A folha e a flor da floreira, em bolotas. */
function floreira(o: Obra, x0: number, x1: number, y: number, z: number, box: Skin) {
  o.part = 'wall';
  o.block(x0, x1, y, y + 0.5, z - 0.3, z + 0.3, box, 0.9);
  const n = Math.round((x1 - x0) / 0.42);
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / n, k = 0.24 + dado(i, x0) * 0.12, red = i % 4 !== 1;
    vaso(o, x, y + 0.4 + dado(i, 3) * 0.12, z + (dado(i, 5) - 0.4) * 0.35, [[k * 0.6, 0], [k, k * 0.8], [0, k * 1.7]], { color: red ? GERANIUM[i % 3] : LEAF[i % 2] }, 5);
    if (red) vaso(o, x + 0.1, y + 0.34, z + 0.22, [[0.1, -0.3], [0.26, 0], [0, 0.22]], { color: LEAF[i % 2] }, 4);
  }
  o.part = 'roof';
}

/** Balcão de madeira na frente: piso, mãos-francesas, pontaletes e o parapeito de tábuas recortadas (ou de varas, na casa de pedra). */
function balcao(o: Obra, X: number, y: number, z: number, out: number, wood: Skin, kind: 'tabua' | 'vara', roofY?: number) {
  o.part = 'wall';
  const f = z + out, h = 1.75;
  o.block(-X, X, y - 0.28, y, z, f, wood, 0.7);
  for (const u of steps(-X + 0.6, X - 0.6, Math.round(X / 2.2))) {
    o.block(u - 0.18, u + 0.18, y - 0.62, y - 0.28, z, f - 0.1, wood, 0.8);
    o.tube([u, y - 1.7, z + 0.05], [u, y - 0.55, f - 0.6], 0.15, 0.15, 5, wood);
  }
  const post = steps(-X + 0.15, X - 0.15, Math.max(2, Math.round(X / 3.2)));
  for (const u of post) o.block(u - 0.15, u + 0.15, y, roofY ?? y + h, f - 0.32, f - 0.02, wood);
  if (kind === 'tabua') {
    // Tábuas com a cintura recortada: juntas em cima e embaixo, vazadas no meio.
    const n = Math.round((2 * X) / 0.52), w = (2 * X) / n;
    for (let i = 0; i < n; i++) {
      const u = -X + w * (i + 0.5), b = f - 0.14;
      for (const [v0, v1, a0, a1] of [[0.12, 0.55, 0.47, 0.47], [0.55, 0.82, 0.47, 0.26], [0.82, 1.1, 0.26, 0.47], [1.1, h - 0.1, 0.47, 0.47]] as const) {
        const q = (s: number) => [[u - w * a0 * s, y + v0, b + (s > 0 ? 0.05 : -0.05)], [u + w * a0 * s, y + v0, b + (s > 0 ? 0.05 : -0.05)], [u + w * a1 * s, y + v1, b + (s > 0 ? 0.05 : -0.05)], [u - w * a1 * s, y + v1, b + (s > 0 ? 0.05 : -0.05)]] as const;
        o.quad(...q(1), wood, 0.86, 1.02);
        o.quad(...q(-1), wood, 0.6);
      }
    }
  } else for (const v of [0.45, 0.95]) o.tube([-X, y + v, f - 0.16], [X, y + v, f - 0.16], 0.09, 0.09, 5, wood);
  o.block(-X - 0.05, X + 0.05, y + h - 0.12, y + h + 0.06, f - 0.34, f + 0.04, wood, 1);
  for (const s of [-1, 1]) for (const v of [0.45, 0.95, h - 0.05]) o.tube([s * (X - 0.12), y + v, z], [s * (X - 0.12), y + v, f - 0.2], 0.09, 0.09, 4, wood);
  o.part = 'roof';
}

/** O telhado de empena para a rua, com as terças à vista e as tábuas do beiral; devolve a cumeeira. */
function cobertura(o: Obra, w: number, h: number, d: number, tan: number, es: number, ef: number, stone: boolean, wood: Skin) {
  const X = w / 2 + es, Z = d / 2 + ef, y = h - es * tan + 0.35, top = h + (w / 2) * tan + 0.35;
  duasAguas(o, stone ? LAJE : { ...TABUINHA, row: 1.35 }, X, Z, y, top, { along: 'z' });
  for (const s of [1, -1]) {
    // Terças: a da cumeeira, as do meio e as do beiral, com a ponta recortada.
    for (const k of [0, -0.5, 0.5, -1, 1]) {
      const x = k * (w / 2 - 0.1), yy = h + (w / 2 - Math.abs(x)) * tan + 0.05;
      o.block(x - 0.22, x + 0.22, yy - 0.55, yy - 0.05, Math.min(s * d / 2, s * (Z - 0.35)), Math.max(s * d / 2, s * (Z - 0.35)), wood, 0.7);
    }
    for (const e of [-1, 1]) {
      const z = s * (Z + 0.05), q = [[e * X, y + 0.18, z], [0, top + 0.18, z], [0, top - 0.55, z], [e * X, y - 0.5, z]] as const;
      if (e * s > 0) o.quad(q[0], q[1], q[2], q[3], wood, 1, 0.8);
      else o.quad(q[3], q[2], q[1], q[0], wood, 0.8, 1);
    }
  }
  if (stone) for (let i = 0, n = Math.round(Z / 0.8); i < n; i++) o.block(-0.75 - dado(i) * 0.2, 0.75 + dado(i, 2) * 0.2, top + 0.25, top + 0.55 + dado(i, 4) * 0.12, -Z + (i * 2 * Z) / n + 0.04, -Z + ((i + 1) * 2 * Z) / n - 0.04, { ...LAJE.skin, color: '#d6d6d6' }, 0.8);
  else {
    for (const s of [-1, 1]) o.quad([s < 0 ? -0.75 : 0, top + (s < 0 ? 0.05 : 0.42), Z + 0.1], [s < 0 ? 0 : 0.75, top + (s < 0 ? 0.42 : 0.05), Z + 0.1], [s < 0 ? 0 : 0.75, top + (s < 0 ? 0.42 : 0.05), -Z - 0.1], [s < 0 ? -0.75 : 0, top + (s < 0 ? 0.05 : 0.42), -Z - 0.1], wood, 1);
    // Varas ao comprido e as pedras que seguram a tabuinha.
    for (const s of [-1, 1]) for (const k of [0.3, 0.68]) {
      const x = s * X * k, yy = top - X * k * tan + 0.34;
      o.tube([x, yy, -Z + 0.3], [x, yy, Z - 0.3], 0.1, 0.1, 4, wood);
      for (let i = 0; i < 4; i++) {
        const z = -Z + 1.6 + ((i + dado(i, k * 9 + s)) * (2 * Z - 2.4)) / 4, r = 0.42 + dado(i, k + s) * 0.2;
        vaso(o, x - s * 0.35, yy - 0.12, z, [[r * 0.9, 0], [r, r * 0.35], [r * 0.55, r * 0.75], [0, r * 0.82]], ROCK, 6);
      }
    }
  }
  return top + 0.6;
}
/** Chaminé de pedra com a laje sobre pés. */
const fogo = (o: Obra, y0: number, y1: number) => {
  chamine(o, 1.9, -1.45, y0, y1, 0.75, 0.75, { color: '#7a6a60' }, STONE);
  o.block(1.1, 2.7, y1 + 0.35, y1 + 0.8, -2.1, -0.8, { color: '#2a2320' }, 0.8);
  o.block(0.85, 2.95, y1 + 0.8, y1 + 1.05, -2.5, -0.4, STONE, 0.9);
};
/** Janela do sótão na empena. */
const sotao = (f: Face, L: Look, v: Vao, s: Skin) => { moldura(f, v, 0.25, s, 0.12), caixilho(f, v, L.glass, s, 2, 2); };

/** Chalé: a base caiada até o piso do balcão e a madeira em cima. */
function chale(o: Obra, L: Look, w: number, h: number, d: number, lime: Skin) {
  const two = h > 13, base = two ? 7 : 5.6, tan = 0.4466, cols = two ? [-5.6, 5.6] : [-4.6, 4.6], up = h - base, rise = (w / 2) * tan;
  const door = vao(0, 0.45, 5.2, 2.6), green: Skin = L.door;
  corpo(o, { w, d, h: base, wall: lime, eave: 1.2 }, (side) => [...(side === 'lado' ? [0] : cols).map((u) => vao(u, two ? 2.8 : 2.4, two ? 5.7 : 4.6, 2.1)), ...(side === 'frente' ? [door] : [])], (f, side, half, all) => {
    for (const v of all) if (v !== door) {
      moldura(f, v, 0.28, L.trim, 0.12);
      caixilho(f, v, L.glass, { color: '#efe8da' }, 2, 2, { leaf: true });
      if (side !== 'lado') for (const e of [-1, 1]) folha(f, e < 0 ? [v[0] - 1.35, v[0] - 0.33, v[2], v[3]] : [v[1] + 0.33, v[1] + 1.35, v[2], v[3]], 0.02, green, 'tabua', L.dark);
      peitoril(f, v, L.trim, 0.45, 0.3, 0.55);
    }
    for (let u = -half - 0.1, i = 0; u < half; i++) {
      const e = Math.min(half + 0.12, u + 1.1 + dado(i, side === 'lado' ? 2 : 1) * 1.2);
      if (side !== 'frente' || e < door[0] - 0.4 || u > door[1] + 0.4) f.slab(u + 0.03, e - 0.03, 0, 0.8 + dado(i, 5) * 0.3, 0, 0.16, STONE, 0.1);
      u = e;
    }
    if (side !== 'frente') return;
    moldura(f, door, 0.42, L.trim, 0.22, true);
    porta(f, door, L.door, 'tabua', { alt: L.dark, step: STONE });
  });
  // O andar de madeira, um pouco saliente, com as vigas do piso à vista.
  corpo(o, { w: w + 0.5, d: d + 0.5, h: up, y: base, wall: L.wall, rise, gable: 'frente', eave: 1.8 }, (side) => {
    if (side === 'lado') return [vao(0, two ? 2.6 : 1.4, two ? 5.4 : 3.6, 2.1)];
    const v = two ? [-5.6, 0, 5.6].map((u) => vao(u, u ? 2.4 : 0.2, 5.5, u ? 2.2 : 2.4)) : [-4.4, 0, 4.4].map((u) => vao(u, u ? 2.1 : 0.2, 4.4, u ? 1.8 : 2));
    return [...v, vao(0, up + 0.7, up + rise - 1.1, 1.5)];
  }, (f, side, half, all) => {
    all.forEach((v, i) => {
      if (side !== 'lado' && i === all.length - 1) return sotao(f, L, v, L.trim);
      moldura(f, v, 0.32, L.trim, 0.18, v[2] < 1);
      caixilho(f, v, L.glass, { color: '#e8dcc6' }, 2, v[2] < 1 ? 4 : 2, { leaf: true });
      if (v[2] > 1) peitoril(f, v, L.trim, 0.4, 0.34, 0.5);
    });
    for (const s of [-1, 1]) f.slab(Math.min(s * (half + 0.12), s * (half - 0.45)), Math.max(s * (half + 0.12), s * (half - 0.45)), 0, up, 0, 0.18, L.trim, 0.06);
    f.slab(-half - 0.1, half + 0.1, 0, 0.5, 0, 0.3, L.trim, 0.08);
    if (side === 'lado') return;
    // Friso recortado ao pé da empena.
    f.slab(-half, half, up - 0.1, up + 0.22, 0, 0.24, L.trim, 0.06);
    const n = Math.round(half / 0.36);
    for (let i = 0; i < n; i++) { const u = -half + ((i + 0.5) * 2 * half) / n, k = (half / n) * 0.82; f.plate([[u - k, up - 0.1], [u - k, up - 0.32], [u, up - 0.56], [u + k, up - 0.32], [u + k, up - 0.1]], 0, 0.17, L.trim); }
  });
  const y = two ? base + 0.3 : base + 0.25;
  balcao(o, w / 2 + 0.5, y, d / 2 + 0.25, 1.9, L.trim, 'tabua', two ? h - 0.6 : undefined);
  floreira(o, -w / 2 + 0.3, w / 2 - 0.3, y + 1.25, d / 2 + 2.5, L.trim);
  const ridge = cobertura(o, w + 0.5, h, d + 0.5, tan, 2.4, 3, false, L.trim);
  fogo(o, h + rise * 0.55, ridge + 0.9);
  return ridge;
}

/** Casa engadina: a cal riscada em cunhais, molduras, frisos e rosetas, a janela em funil e o portão em arco. */
function engadina(o: Obra, L: Look, w: number, h: number, d: number) {
  const tan = 0.5463, rise = (w / 2) * tan, gate: Vao = vao(0, 0.3, 6.7, 3.8), pale: Skin = { color: '#f6f1e8' };
  const win = (f: Face, v: Vao, small = false) => {
    const [a, b, c, e] = v, t = small ? 0.4 : 0.6;
    // Funil: a parede grossa abre para fora, com a faixa riscada em volta.
    f.band(rect(a - t, b + t, c - t, e + t), rect(a, b, c, e), -0.1, 0.045, L.trim, true, 'fora');
    const g = 0.42, q = rect(a, b, c, e), p = rect(a + g, b - g, c + g * 0.8, e - g * 0.6);
    f.band(q, p, -0.55, -0.32, pale);
    caixilho(f, [a + g, b - g, c + g * 0.8, e - g * 0.6], L.glass, { color: '#7a5a3e' }, 2, 2, { deep: 0.5, t: 0.14 });
    if (small) return;
    // Remate em volutas simples sobre a janela.
    const m = (a + b) / 2;
    f.plate([[a - 0.3, e + t + 0.1], [b + 0.3, e + t + 0.1], [m + 0.35, e + t + 0.85], [m - 0.35, e + t + 0.85]], 0, 0.045, L.trim);
    f.plate(steps(0, Math.PI * 2, 8).slice(0, 8).map((r): P2 => [m + 0.2 * Math.cos(r), e + t + 0.45 + 0.2 * Math.sin(r)]), 0.03, 0.08, pale);
  };
  corpo(o, { w, d, h, wall: L.wall, rise, gable: 'frente', eave: 1, deep: 0.6 }, (side) => {
    if (side === 'lado') return [vao(0, 2.7, 6, 2.7), vao(0, 9.4, 12.6, 2.7)];
    return [...[-5.4, 5.4].map((u) => vao(u, 2.7, 6, 2.8)), ...(side === 'frente' ? [-5.4, 0] : [-5.4, 0, 5.4]).map((u) => vao(u, 9.4, 12.6, 2.7)), vao(0, h + 1.2, h + 2.7, 1.3), ...(side === 'frente' ? [gate] : [])];
  }, (f, side, half, all) => {
    for (const v of all) if (v !== gate) win(f, v, v[2] > h);
    for (const s of [-1, 1]) for (let i = 0, v = 0.6; v + 1.4 < h; i++, v += 1.62) {
      const k = i % 2 ? 0.85 : 1.45, a = s * half, b = s * (half - k);
      f.plate(rect(Math.min(a, b), Math.max(a, b), v, v + 1.4), 0, 0.05, L.trim);
      f.plate(rect(Math.min(a, b) + 0.2, Math.max(a, b) - 0.2, v + 0.2, v + 1.2), 0.03, 0.09, pale);
    }
    // A faixa entre os andares, de ondas, e o filete sob o beiral.
    const n = Math.round(half / 0.62);
    f.bar(-half, half, 7.35, 7.47, 0, 0.05, L.trim), f.bar(-half, half, 8.05, 8.17, 0, 0.05, L.trim);
    for (let i = 0; i < n; i++) { const u = -half + ((i + 0.5) * 2 * half) / n, k = half / n; if (Math.abs(u) < half - 1.6) f.plate([[u - k, 7.47], [u, 7.47], [u + k, 8.05], [u, 8.05]], 0, 0.05, L.trim); }
    f.slab(-half - 0.06, half + 0.06, 0, 0.55, 0, 0.14, STONE, 0.07);
    if (side === 'lado') return;
    f.bar(-half + 0.6, half - 0.6, h - 0.5, h - 0.36, 0, 0.05, L.trim);
    for (const u of steps(-half + 2.4, half - 2.4, 8)) if (Math.abs(u) > 0.9) f.plate([[u, h + 0.02], [u + 0.42, h + 0.5], [u, h + 0.98], [u - 0.42, h + 0.5]], 0, 0.05, L.trim), f.plate([[u, h + 0.28], [u + 0.2, h + 0.5], [u, h + 0.72], [u - 0.2, h + 0.5]], 0.03, 0.08, pale);
    if (side !== 'frente') return;
    // Portão em arco por onde entrava o feno, com a portinhola de gente numa das folhas.
    const [a, b, c, e] = gate, arcV = vault(a, b, c, e - 0.05, 1.75, 10), out = vault(a - 0.85, b + 0.85, c, e + 0.85, 2.3, 10);
    f.band([...out.slice(1), out[0]], [...arcV.slice(1), arcV[0]], -0.6, 0.06, L.trim, false, 'ambas');
    f.plate(arcV, -0.62, -0.5, L.dark);
    folha(f, [a + 0.1, -0.05, c, e - 1.7], -0.5, L.door, 'tabua', L.dark);
    folha(f, [0.05, b - 0.1, c, e - 1.7], -0.5, L.door, 'tabua', L.dark);
    f.slab(a, b, e - 1.75, e - 1.45, -0.5, -0.25, L.door, 0.05);
    f.slab(a - 0.6, b + 0.6, 0, c, 0, 1.2, STONE, 0.08);
  });
  // O balcão fechado (Erker) no andar de cima.
  corpo(o, { w: 4.4, d: 1.6, h: 4.7, wall: L.wall, cx: 5.5, cz: d / 2 + 0.75, y: 8.7, deep: 0.4 }, (side) => (side === 'frente' ? [vao(0, 1, 3.8, 2.4)] : []), (f, side, half, all) => {
    if (side === 'fundo') return;
    f.slab(-half - 0.1, half + 0.1, -0.05, 0.3, 0, 0.14, L.trim, 0.06);
    if (side === 'frente') win(f, all[0], true);
  });
  o.part = 'wall';
  for (let i = 0; i < 3; i++) o.block(5.5 - 2.1 + i * 0.35, 5.5 + 2.1 - i * 0.35, 8.7 - (i + 1) * 0.42, 8.72 - i * 0.42, d / 2 - 0.05, d / 2 + 1.5 - i * 0.45, L.trim, 0.8);
  o.part = 'roof';
  o.slope([3, 13.35, d / 2 + 2], [8, 13.35, d / 2 + 2], [0, 0.6, -2], 2, 4, 0.18, LAJE.wave, { color: '#8b8d8c' });
  const ridge = cobertura(o, w, h, d, tan, 1.4, 1.5, true, { color: '#5a4636' });
  fogo(o, h + rise * 0.6, ridge + 1.2);
  return ridge;
}

/** Casa de pedra com o balcão onde seca o milho. */
function rustica(o: Obra, L: Look, w: number, h: number, d: number) {
  const two = h > 13, tan = 0.5463, rise = (w / 2) * tan, cols = two ? [-5.4, 5.4] : [-4.4, 4.4], granite: Skin = { color: '#cfc7b6' }, door = vao(0, 0.4, 5.9, 2.5), y = two ? 7.1 : 8.2;
  corpo(o, { w, d, h, wall: L.wall, rise, gable: 'frente', eave: 1, deep: 0.65 }, (side) => {
    const low = (side === 'lado' ? [0] : cols).map((u) => vao(u, 2.9, 5.9, 2.1));
    if (two) low.push(...(side === 'lado' ? [vao(0, 9.6, 12.4, 2)] : [-5.2, 0, 5.2].map((u) => vao(u, side === 'frente' && !u ? 7.4 : 9.3, 12.4, 2.1))));
    if (side !== 'lado') low.push(vao(0, h + (two ? 1 : 1.2), h + rise - 1.5, 1.2));
    return side === 'frente' ? [...low, door] : low;
  }, (f, side, half, all) => {
    // Pedras graúdas nas quinas e soltas pela parede, com as vergas de granito.
    for (const s of [-1, 1]) for (let i = 0, v = 0.1; v + 1 < h; i++) {
      const hh = 0.8 + dado(i, s) * 0.45, k = (i % 2 ? 0.8 : 1.5) + dado(i, 4) * 0.3, a = s * (half + 0.08), b = s * (half - k);
      f.slab(Math.min(a, b), Math.max(a, b), v, v + hh - 0.05, -0.1, 0.13 + dado(i, 6) * 0.06, i % 3 ? { ...L.wall, tint: 0.97 } : granite, 0.12);
      v += hh;
    }
    for (let i = 0; i < 26; i++) {
      const u = (dado(i, half) - 0.5) * 2 * (half - 1.8), v = 0.6 + dado(i, half + 3) * (h - 1.7), k = 0.45 + dado(i, 8) * 0.5, g = 0.28 + dado(i, 9) * 0.22;
      if (all.every(([a, b, c, e]) => u + k < a - 0.4 || u - k > b + 0.4 || v + g < c - 0.5 || v - g > e + 0.8)) f.slab(u - k, u + k, v - g, v + g, -0.05, 0.09, i % 4 ? { ...L.wall, color: '#cfcfcf', tint: 0.97 } : granite, 0.1);
    }
    for (const v of all) if (v !== door) {
      caixilho(f, v, L.glass, L.trim, 2, v[2] > h ? 2 : 3, { deep: 0.55, leaf: true });
      f.slab(v[0] - 0.45, v[1] + 0.45, v[3], v[3] + 0.55, -0.3, 0.16, granite, 0.08);
      if (v[2] > 8 || v[2] < 7) f.slab(v[0] - 0.3, v[1] + 0.3, v[2] - 0.32, v[2], -0.3, 0.26, granite, 0.07);
    }
    if (side !== 'frente') return;
    f.slab(door[0] - 0.8, door[1] + 0.8, door[3], door[3] + 0.8, -0.4, 0.24, granite, 0.12);
    for (const s of [door[0] - 0.55, door[1]]) f.slab(s, s + 0.55, 0.4, door[3], -0.4, 0.14, granite, 0.09);
    porta(f, door, L.door, 'tabua', { alt: L.dark, step: STONE });
  });
  const X = w * 0.41;
  balcao(o, X, y, d / 2, 2, L.trim, 'vara', two ? h - 0.4 : h + 0.6);
  // As réstias de milho penduradas na trave.
  o.part = 'wall';
  const bar = two ? h - 1.6 : h + 0.3;
  o.tube([-X, bar, d / 2 + 1.84], [X, bar, d / 2 + 1.84], 0.1, 0.1, 5, L.trim);
  for (let i = 0, n = Math.round(X * 2.1); i < n; i++) {
    const x = -X + 0.5 + (i * (2 * X - 1)) / (n - 1), y1 = bar - 0.05 - dado(i, 2) * 0.1;
    for (let j = 0; j < 3; j++) o.tube([x + (dado(i, j) - 0.5) * 0.2, y1 - j * 0.34, d / 2 + 1.84], [x + (dado(i, j + 4) - 0.5) * 0.3, y1 - 0.42 - j * 0.34, d / 2 + 1.9], 0.13, 0.07, 5, { color: ['#dba63c', '#e3b54a', '#c98f2e'][(i + j) % 3] });
  }
  o.part = 'roof';
  const ridge = cobertura(o, w, h, d, tan, 1.4, 1.5, true, L.trim);
  fogo(o, h + rise * 0.6, ridge + 1);
  return ridge;
}

/** A casa de tábuas em pé sobre pedra, da primeira era. */
function mazot(o: Obra, L: Look, w: number, h: number, d: number) {
  const tan = L.stone ? 0.5463 : 0.4466, rise = (w / 2) * tan, door = vao(0, 0.5, 6, 2.4);
  corpo(o, { w, d, h, wall: L.wall, rise, gable: 'frente', eave: 1.5 }, (side) => [...(side === 'lado' ? [0] : [-4.4, 4.4]).map((u) => vao(u, 3.6, 6.3, 2)), ...(side === 'frente' ? [door] : []), ...(side === 'lado' ? [] : [vao(0, h + 0.7, h + rise - 1, 1.2)])], (f, side, half, all) => {
    boards(f, L.wall, L.trim, STONE, half, h, all.filter((v) => v[2] < h));
    for (let u = -half - 0.2, i = 0; u < half; i++) {
      const e = Math.min(half + 0.25, u + 1.1 + dado(i, half) * 1.1);
      if (side !== 'frente' || e < door[0] - 0.4 || u > door[1] + 0.4) f.slab(u + 0.03, e - 0.03, 0, 1.1 + dado(i, 5) * 0.35, 0, 0.32, STONE, 0.12);
      u = e;
    }
    for (const v of all) if (v !== door) {
      if (v[2] > h) { sotao(f, L, v, L.trim); continue; }
      moldura(f, v, 0.32, L.trim, 0.18);
      caixilho(f, v, L.glass, L.trim, 2, 2, { leaf: true });
      if (side !== 'lado') folha(f, [v[1] + 0.35, v[1] + 1.4, v[2], v[3]], 0.12, L.door, 'tabua', L.dark);
    }
    if (side !== 'frente') return;
    moldura(f, door, 0.42, L.trim, 0.22, true);
    porta(f, door, L.door, 'tabua', { alt: L.dark, step: STONE });
  });
  const ridge = cobertura(o, w, h, d, tan, L.stone ? 1.4 : 2.4, L.stone ? 1.4 : 2.8, L.stone, L.trim);
  fogo(o, h + rise * 0.55, ridge + 0.9);
  return ridge;
}

/** A casa do tipo `k` na forma da rua, ou nada se os Alpes não a desenham. */
export function alpineHouse(k: HouseKind, win: string) {
  const size = { cottage: [14, 11, 12], sobrado: [17, 15, 12] }[k.body as string], stone = k.roof === 'lajes';
  if (!size || (k.roof !== 'chalet' && !stone)) return null;
  const [w, h, d] = size, o = new Obra(), door = k.door ?? '#5a4030';
  const L: Look = { wall: { color: k.tone ?? '#ffffff', tint: 1 }, trim: { color: k.trim ?? '#4a3324' }, door: { color: door }, dark: { color: door === '#3f5a40' ? '#334a34' : '#4a3226' }, glass: { color: win, glow: k.bright ?? 1 }, stone };
  let ridge: number;
  if (k.trimStyle === 'chale' && !stone) ridge = chale(o, L, w, h, d, { color: k.base ?? '#f3eee4' });
  else if (k.trimStyle === 'esgrafito' && stone && h > 13) ridge = engadina(o, L, w, h, d);
  else if (k.trimStyle === 'pedra' && stone) ridge = rustica(o, L, w, h, d);
  else if (k.trimStyle === 'tabuado' && h < 13) ridge = mazot(o, L, w, h, d);
  else return null;
  return o.build(k.scale, ridge);
}
