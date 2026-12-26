import type { HouseKind } from '../../themes/types';
import { type Face, Obra, type P2, type Skin, arc, steps, vault } from './fachada';

/**
 * As casas da Holanda vistas da rua: a de canal com a empena de cada época (escalonada, de bico, de pescoço, de sino), a casa baixa, a larga
 * de dois andares, o celeiro de tábua e a casa de madeira e junco da primeira era. Tijolo, pedra e oclusão conferidos com o Blender
 * (`scripts/blender/casas.py`). Medidas em centésimos, iguais às do corpo de cada casa em `BODY` (lib.ts).
 */
const BRICK: Skin = { color: '#ffffff', tint: 1 }, SOLDIER: Skin = { color: '#d8b8a8', tint: 1 };
const FRAME: Skin = { color: '#f7f1e4' }, IRON: Skin = { color: '#2b2a2c' }, GOLD: Skin = { color: '#dca846' }, STEP: Skin = { color: '#b9b2a4' }, SOCK: Skin = { color: '#a8a093' };
const BEAM: Skin = { color: '#4a3428' }, TILE: Skin = { color: '#ffffff', tint: 1 };

interface Look { stone: Skin; carved: Skin; door: Skin; panel: Skin; glass: Skin }

/** Vão com caixilho: moldura em arco, vidro, montante, travessa e pinázios, peitoril e a verga de tijolo em pé com a chave de pedra. */
function sash(f: Face, L: Look, u: number, v0: number, v1: number, w: number, o: { panes?: boolean; lintel?: boolean; shutters?: Skin; leaves?: readonly number[] } = {}) {
  const a = u - w / 2, b = u + w / 2, rise = w * 0.16, vm = v0 + (v1 - v0) * 0.6;
  f.band(vault(a, b, v0, v1, rise), vault(a + 0.22, b - 0.22, v0 + 0.22, v1 - 0.2, rise), -0.46, -0.16, FRAME);
  f.pane(a + 0.1, b - 0.1, v0 + 0.1, v1 - 0.1, -0.44, L.glass);
  f.bar(u - 0.09, u + 0.09, v0 + 0.2, v1 - 0.2, -0.44, -0.22, FRAME);
  f.bar(a + 0.2, b - 0.2, vm - 0.1, vm + 0.1, -0.44, -0.2, FRAME);
  if (o.panes !== false) {
    for (const s of [-1, 1]) f.bar(u + s * w * 0.22 - 0.025, u + s * w * 0.22 + 0.025, v0 + 0.2, v1 - 0.3, -0.44, -0.36, FRAME);
    for (const v of steps(v0 + 0.2, v1 - 0.2, 5).slice(1, -1)) if (Math.abs(v - vm) > 0.25) f.bar(a + 0.2, b - 0.2, v - 0.025, v + 0.025, -0.44, -0.36, FRAME);
  }
  f.slab(a - 0.16, b + 0.16, v0 - 0.26, v0 + 0.02, -0.3, 0.22, L.stone);
  if (o.lintel !== false) {
    // A verga cobre os cantos do vão, que a parede recorta reto: o arco é a borda de baixo dela.
    const low = arc(a, b, v1 - rise, rise), up = arc(a - 0.12, b + 0.12, v1 + 0.24, rise + 0.06);
    f.plate([[a - 0.12, v1 - rise], ...low.slice().reverse(), [b + 0.12, v1 - rise], ...up], -0.3, 0.07, SOLDIER);
    for (const [t, k] of [[0, 0.2], [-0.92, 0.17], [0.92, 0.17]] as const) {
      const c = u + (t * w) / 2, vb = v1 - rise + rise * (1 - t * t);
      f.plate([[c - k * 0.8, vb - 0.02], [c + k * 0.8, vb - 0.02], [c + k + t * 0.1, vb + 0.7], [c - k + t * 0.1, vb + 0.7]], -0.2, 0.14, L.stone);
    }
  }
  if (o.shutters) for (const s of o.leaves ?? [-1, 1]) {
    // Folhas abertas contra a parede, com as almofadas e as dobradiças.
    const c = u + s * (w * 0.75 + 0.12), k = w * 0.24;
    f.slab(c - k, c + k, v0, v1 - rise, 0, 0.14, o.shutters, 0.04);
    for (const [p, q] of [[0.08, 0.46], [0.54, 0.92]]) f.slab(c - k * 0.68, c + k * 0.68, v0 + (v1 - rise - v0) * p, v0 + (v1 - rise - v0) * q, 0.1, 0.2, o.shutters, 0.05);
  }
}

/** Porta da rua: portal de pedra, folha de almofadas, bandeira de vidro e a soleira. */
function portal(f: Face, L: Look, u: number, top: number, w = 2.3, stoop = 3) {
  const a = u - w / 2, b = u + w / 2, foot = 0.3 * stoop, light = top - 1.75;
  f.band([[a - 0.35, foot], [b + 0.35, foot], [b + 0.35, top + 0.45], [a - 0.35, top + 0.45]], [[a + 0.13, foot], [b - 0.13, foot], [b - 0.13, top - 0.05], [a + 0.13, top - 0.05]], -0.5, 0.22, L.stone);
  f.band([[a - 0.35, foot], [b + 0.35, foot], [b + 0.35, top + 0.45], [a - 0.35, top + 0.45]], [[a - 0.34, foot], [b + 0.34, foot], [b + 0.34, top + 0.44], [a - 0.34, top + 0.44]], 0, 0.22, L.stone, true, 'fora');
  f.slab(a - 0.6, b + 0.6, top + 0.4, top + 0.75, -0.1, 0.5, L.stone, 0.09);
  f.plate([[a, foot], [b, foot], [b, light], [a, light]], -0.5, -0.36, L.door);
  f.bar(a, b, light - 0.1, light + 0.16, -0.5, -0.2, FRAME);
  f.pane(a + 0.1, b - 0.1, light + 0.1, top - 0.02, -0.43, L.glass);
  for (let i = 1; i < 4; i++) f.bar(a + (w * i) / 4 - 0.03, a + (w * i) / 4 + 0.03, light + 0.1, top, -0.43, -0.33, FRAME);
  const h = light - foot - 0.2;
  for (const s of [-1, 1]) for (const [p, q] of [[0.05, 0.36], [0.42, 0.68], [0.74, 0.97]]) f.slab(u + s * w * 0.22 - w * 0.165, u + s * w * 0.22 + w * 0.165, foot + h * p, foot + h * q, -0.36, -0.27, L.panel, 0.07);
  f.slab(u - 0.06, u + 0.06, foot + h * 0.44, foot + h * 0.5, -0.36, -0.18, GOLD, 0.03);
  for (let i = 0; i < stoop; i++) f.slab(a - 0.5 - i * 0.12, b + 0.5 + i * 0.12, 0, foot - i * 0.3, 0, 0.9 + i * 0.55, STEP);
  if (stoop > 1) for (const s of [-1, 1]) {
    const c = u + s * (w / 2 + 0.55);
    f.slab(c - 0.07, c + 0.07, foot - 0.1, foot + 1.9, 0.72, 0.86, IRON, 0.02);
    f.bar(c - 0.05, c + 0.05, foot + 1.8, foot + 1.9, 0, 0.8, IRON);
  }
}

/** Porta de carga do armazém e do sótão: duas folhas de tábua, ferragens e moldura de pedra em arco. */
function hatch(f: Face, L: Look, u: number, v0: number, v1: number, w: number) {
  const a = u - w / 2, b = u + w / 2;
  f.band(vault(a - 0.25, b + 0.25, v0 - 0.1, v1 + 0.3, 0.6), vault(a + 0.05, b - 0.05, v0, v1 - 0.05, 0.5), -0.35, 0.1, L.stone);
  for (const s of [-1, 1]) {
    const [p, q] = s < 0 ? [a, u - 0.03] : [u + 0.03, b];
    f.plate([[p, v0], [q, v0], [q, v1], [p, v1]], -0.5, -0.32, L.door);
    for (const t of [0.35, 0.65]) f.bar(p + (q - p) * t - 0.02, p + (q - p) * t + 0.02, v0, v1, -0.32, -0.28, L.panel);
    for (const v of [v0 + (v1 - v0) * 0.2, v0 + (v1 - v0) * 0.76]) f.slab(p + 0.05, q - 0.05, v, v + 0.13, -0.32, -0.23, IRON, 0.02);
  }
  f.slab(a - 0.45, b + 0.45, v0 - 0.45, v0 - 0.08, -0.2, 0.3, L.stone);
}

/** Viga de içar com a roldana e o gancho. */
function hoist(f: Face, v: number) {
  f.slab(-0.16, 0.16, v, v + 0.36, -0.3, 1.9, BEAM, 0.04);
  f.slab(-0.05, 0.05, v - 0.85, v, 1.62, 1.72, IRON, 0.02);
  f.slab(-0.13, 0.13, v - 1.05, v - 0.75, 1.56, 1.76, IRON, 0.05);
}

/** Cordão de arenito com o filete por baixo. */
const course = (f: Face, L: Look, half: number, v: number, out = 0.24) => {
  f.slab(-half - out, half + out, v, v + 0.3, -0.1, out, L.stone, 0.07);
  f.bar(-half - out / 2, half + out / 2, v - 0.16, v, 0, out / 2, L.stone);
};
/** Âncoras de ferro das vigas, uma cruz sobre cada pilar entre janelas. */
const anchors = (f: Face, us: readonly number[], v: number) => us.forEach((u) => {
  f.slab(u - 0.05, u + 0.05, v, v + 0.55, 0, 0.12, IRON, 0.02);
  f.slab(u - 0.18, u + 0.18, v + 0.22, v + 0.32, 0, 0.12, IRON, 0.02);
});
/** Cunhais de pedra alternados com o tijolo, fora dos cordões. */
function quoins(f: Face, L: Look, half: number, top: number, skip: readonly number[]) {
  for (let i = 0, v = 0.9; v + 0.6 < top; i++, v += 2.25) {
    if (skip.some((s) => Math.abs(v + 0.3 - s) < 0.6)) continue;
    for (const s of [-1, 1]) {
      const e = half + 0.06, d = half - (i % 2 ? 0.8 : 0.45);
      f.slab(Math.min(s * e, s * d), Math.max(s * e, s * d), v, v + 0.62, -0.1, 0.07, L.stone, 0.05);
    }
  }
}

type Gable = 'stepgable' | 'spout' | 'neck' | 'bell';
/** Voluta em três discos, cada um mais saliente. */
const scroll = (f: Face, L: Look, u: number, v: number, r: number) => {
  for (const [k, n, s] of [[1, 0.25, L.stone], [0.62, 0.32, L.carved], [0.26, 0.4, L.stone]] as const) f.plate(steps(0, Math.PI * 2, 12).slice(0, 12).map((t): P2 => [u + r * k * Math.cos(t), v + r * k * Math.sin(t)]), -0.3, n, s);
};
/** Meia largura da empena na altura `v`. */
const OUTLINE: Record<Gable, (v: number) => number> = {
  // Cada degrau cobre a água do telhado que passa atrás dele.
  stepgable: (v) => (v < 21.6 ? 5.05 : v < 23.3 ? 4.15 : v < 25 ? 3.2 : v < 26.7 ? 2.25 : v < 29.6 ? 1.2 : 0),
  spout: (v) => (v < 20 ? 5 : v < 30.4 ? 5.25 - (v - 20) * 0.385 : v < 32.4 ? 1.2 : 0),
  neck: (v) => (v < 21 ? 5 : v < 31.2 ? 2.5 : 0),
  bell: (v) => (v < 21 ? 5 : v < 31 ? 2.35 + 2.65 * (1 - (v - 21) / 10) ** 2.6 : 0),
};
const TOP: Record<Gable, number> = { stepgable: 29.6, spout: 32.4, neck: 31.2, bell: 31 };

/** O remate da empena, em pedra. */
function crown(f: Face, L: Look, g: Gable) {
  const hw = OUTLINE[g];
  if (g === 'stepgable') {
    for (const [v, u] of [[21.6, 5.05], [23.3, 4.15], [25, 3.2], [26.7, 2.25]]) for (const s of [-1, 1]) {
      const i = hw(v + 0.1) - 0.05;
      f.slab(Math.min(s * (u + 0.2), s * i), Math.max(s * (u + 0.2), s * i), v - 0.02, v + 0.32, -1, 0.2, L.stone);
    }
    f.slab(-1.45, 1.45, 29.6, 29.95, -1, 0.24, L.stone);
    f.plate([[-0.55, 29.95], [0.55, 29.95], [0.12, 32], [-0.12, 32]], -0.75, -0.05, L.stone);
    f.slab(-0.24, 0.24, 31.9, 32.35, -0.65, -0.15, GOLD, 0.12);
    f.slab(-0.62, 0.62, 27, 28.2, 0, 0.14, L.stone, 0.1);
    f.slab(-0.42, 0.42, 27.18, 28.02, 0.1, 0.2, L.carved, 0.06);
  } else if (g === 'spout') {
    const rake: P2[] = [20, 23.5, 27, 30.4].map((v): P2 => [hw(v - 0.01 + (v === 20 ? 0.02 : 0)), v]);
    for (const s of [-1, 1]) {
      const out = rake.map(([u, v]): P2 => [s * (u + 0.22), v]), inn = rake.map(([u, v]): P2 => [s * (u - 0.32), v]);
      if (s > 0) f.band(out, inn, -1, 0.18, L.stone, false, 'fora');
      else f.band(out.reverse(), inn.reverse(), -1, 0.18, L.stone, false, 'fora');
      f.slab(Math.min(s * 5.5, s * 4.5), Math.max(s * 5.5, s * 4.5), 19.9, 20.4, -1, 0.3, L.stone);
    }
    f.slab(-1.5, 1.5, 32.4, 32.8, -1, 0.3, L.stone);
    f.slab(-1.35, 1.35, 30.3, 30.6, -0.2, 0.2, L.stone);
  } else {
    if (g === 'neck') {
      for (const s of [-1, 1]) {
        // A garra em S que apoia o pescoço, com a folha por cima e a voluta em cada ponta.
        const c = steps(0, 1, 12).map((t): P2 => [s * (2.85 + 2.1 * (1 - t) ** 2.2 + 0.12 * Math.sin(t * Math.PI * 2)), 20.95 + 8.2 * t]);
        f.plate([[s * 2.45, 20.95], ...c, [s * 2.45, 29.15]], -0.6, 0.12, L.stone);
        f.plate([[s * 2.75, 21.9], ...c.slice(1, 7).map(([u, v]): P2 => [u - s * 0.5, v])], 0.05, 0.22, L.carved);
        scroll(f, L, s * 4.5, 21.6, 0.62);
        scroll(f, L, s * 2.75, 29.05, 0.5);
      }
    } else {
      const curve = steps(21, 30.99, 12).map((v): P2 => [hw(v), v]);
      for (const s of [-1, 1]) {
        const out = curve.map(([u, v]): P2 => [s * (u + 0.2), v]), inn = curve.map(([u, v]): P2 => [s * (u - 0.36), v]);
        if (s > 0) f.band(out, inn, -1, 0.2, L.stone, false, 'fora');
        else f.band(out.reverse(), inn.reverse(), -1, 0.2, L.stone, false, 'fora');
        scroll(f, L, s * 4.62, 21.05, 0.75);
      }
    }
    const w = hw(30.9);
    f.slab(-w - 0.35, w + 0.35, TOP[g] - 0.2, TOP[g] + 0.15, -1, 0.4, L.stone, 0.08);
    f.plate(arc(-w - 0.2, w + 0.2, TOP[g] + 0.15, 1.35, 10), -0.85, 0.3, L.stone);
    f.plate(arc(-w + 0.35, w - 0.35, TOP[g] + 0.35, 0.9, 8), 0.2, 0.38, L.carved);
    f.slab(-0.3, 0.3, TOP[g] + 1.35, TOP[g] + 1.7, -0.5, 0.1, L.stone);
    f.slab(-0.34, 0.34, TOP[g] + 1.7, TOP[g] + 2.36, -0.54, 0.14, GOLD, 0.2);
  }
}

/** Telhas flamengas: a onda de cada fiada. */
const pantile = (i: number) => [0.18, -0.03, -0.12][i % 3];
/** Chaminé de tijolo com a cinta, o chapéu de pedra e dois potes. */
function chimney(o: Obra, x: number, z: number, y0: number, y1: number, w = 1) {
  const brick: Skin = { color: '#a04c34' };
  o.block(x - w, x + w, y0, y1, z - w, z + w, brick);
  o.block(x - w - 0.12, x + w + 0.12, y1 - 0.75, y1 - 0.5, z - w - 0.12, z + w + 0.12, { color: '#b65b3d' }, 1);
  o.block(x - w - 0.2, x + w + 0.2, y1, y1 + 0.4, z - w - 0.2, z + w + 0.2, { color: '#e2d8c2' }, 0.9);
  for (const s of [-1, 1]) o.tube([x, y1 + 0.4, z + s * w * 0.5], [x, y1 + 1.3, z + s * w * 0.5], 0.34, 0.26, 7, { color: '#b65b3d' });
}

function canalHouse(o: Obra, L: Look, g: Gable) {
  const top = 20, rh = g === 'stepgable' ? 8.5 : 10, store = g === 'spout';
  o.body(10, 13, 35, (f, side, half) => {
    if (side === 'lado') {
      const wins = [-2.9, 2.9].flatMap((u) => [[u, 9, 13.1], [u, 15, 18.9]] as const);
      f.wall([-4.5, 0, 4.5, -half, half], [0, 0.8, 2.6, 7.6, 8.5, 11, 13.9, 14.7, 17, 19.6, top], () => half, wins.map(([u, a, b]) => [u - 1, u + 1, a, b]), 0.5, BRICK);
      for (const [u, a, b] of wins) sash(f, L, u, a, b, 2, { panes: false });
      for (const v of [7.9, 14.1]) course(f, L, half - 0.2, v, 0.2);
      f.slab(-half, half, 0, 0.8, 0, 0.12, SOCK, 0.05);
      f.slab(-half + 0.6, half - 0.6, 19.75, 20.2, 0, 0.62, FRAME, 0.1);
      return;
    }
    const front = side === 'frente';
    const bays = store ? [-3.15, 3.15] : [-3.05, 0, 3.05], w = store ? 1.9 : 2.1;
    const wins: [number, number, number][] = bays.flatMap((u): [number, number, number][] => [[u, 9, 13.1], [u, 15, 18.9]]);
    const door = store ? 0 : g === 'bell' ? 0 : 3.05;
    for (const u of [-3.05, 0, 3.05]) if (!(front && u === door) && !(store && u === 0)) wins.push([store ? Math.sign(u) * 3.15 : u, 2.3, 6.8]);
    const loads: [number, number, number][] = store ? [[9, 12.9, 2.3], [15, 18.7, 2.3], [21.6, 25.2, 2.1]] : [[22.4, g === 'stepgable' ? 25.4 : 26.4, 1.9]];
    const holes: [number, number, number, number][] = [...wins.map(([u, a, b]): [number, number, number, number] => [u - w / 2, u + w / 2, a, b]), ...loads.map(([a, b, k]): [number, number, number, number] => [-k / 2, k / 2, a, b])];
    if (front) holes.push([door - 1.15, door + 1.15, 0.9, 7]);
    const vs = [0, 0.8, 2, 5, 7.6, 8.6, 11, 13.9, 14.7, 17, 19.6, ...(g === 'stepgable' ? [21.6, 23.3, 25, 26.7, 28.2] : g === 'spout' ? [20, 22, 24, 27, 30.4] : g === 'bell' ? steps(21, 31, 12) : [21, 24.5, 27.5, 29.5]), TOP[g]];
    f.wall([-half, -4.4, -1.5, 1.5, 4.4, half, -hwIn(g), hwIn(g)], vs, OUTLINE[g], holes, 0.5, BRICK);
    for (const [u, a, b] of wins) sash(f, L, u, a, b, w, { panes: front, shutters: front && store ? L.door : undefined, leaves: [Math.sign(u)] });
    for (const [a, b, k] of loads) hatch(f, L, 0, a, b, k);
    for (const v of [7.9, 14.1, 20]) course(f, L, half, v);
    for (const v of [8.35, 14.55]) anchors(f, [-1.52, 1.52], v);
    if (!store) quoins(f, L, half, 20, [7.9, 14.1, 20]);
    f.slab(-half - 0.1, front ? door - 1.7 : half + 0.1, 0, 0.8, 0, 0.12, SOCK);
    if (front && door < 3) f.slab(door + 1.7, half + 0.1, 0, 0.8, 0, 0.12, SOCK);
    crown(f, L, g);
    // A empena vista de trás, por cima do telhado.
    const back = steps(top, TOP[g], g === 'bell' ? 8 : 10);
    for (let i = 0; i + 1 < back.length; i++) {
      const a = back[i], b = back[i + 1], p = OUTLINE[g](a + 0.02), q = g === 'stepgable' || g === 'neck' ? OUTLINE[g](a + 0.02) : OUTLINE[g](b - 0.02);
      f.reverse([[-p, a], [p, a], [q, b], [-q, b]], -0.95, BRICK);
    }
    if (g === 'stepgable' || g === 'neck') f.edges(back, OUTLINE[g], -0.95, 0, BRICK);
    if (front) {
      portal(f, L, door, 7);
      hoist(f, g === 'stepgable' ? 26 : store ? 26.3 : 28);
    }
  });
  for (const s of [1, -1]) o.slope([s * 5.55, top - 0.1, s * 5.7], [s * 5.55, top - 0.1, -s * 5.7], [-s * 5.55, rh + 0.2, 0], 10, 33, 0.3, pantile, TILE);
  for (const t of steps(0, 8, 9).slice(0, 8)) o.tube([0, top + rh + 0.05, -5.7 + t * 1.425], [0, top + rh + 0.05, -5.7 + t * 1.425 + 1.55], 0.48, 0.4, 7, TILE);
  chimney(o, 1.3, -1.56, top + rh * 0.45, top + rh + 1.9);
  return top + rh;
}
/** Meia largura do corpo da empena por dentro da borda, uma linha da malha da parede. */
const hwIn = (g: Gable) => (g === 'neck' ? 2.5 : g === 'stepgable' ? 2.25 : 3.2);

/** Casa de tijolo com a cumeeira paralela à rua: a baixa, de um andar, e a larga, de dois. */
function brickHouse(o: Obra, L: Look, w: number, h: number, d: number, floors: number) {
  const rh = 7, eave = 1.3, cols = floors > 1 ? [-5.4, 0, 5.4] : [-4.2, 4.2], ww = floors > 1 ? 2.3 : 2.5;
  const rows: [number, number][] = floors > 1 ? [[2.4, 6.4], [9.2, 12.9]] : [[3.6, 8]];
  o.body(w, d, h + rh + 1, (f, side, half) => {
    const flank = side === 'lado', front = side === 'frente';
    const wins = (flank ? [0] : cols).flatMap((u) => rows.map(([a, b]): [number, number, number] => [u, a, b])).filter(([u, a]) => flank || a > 7 || Math.abs(u) > 1 || !front);
    const holes: [number, number, number, number][] = wins.map(([u, a, b]) => [u - ww / 2, u + ww / 2, a, b]);
    if (front) holes.push([-1.2, 1.2, 0.6, 6.7]);
    if (flank) holes.push([-0.9, 0.9, h + 1.3, h + 3.7]);
    const slope = (v: number) => (v <= h ? half : Math.max(0, (half * (h + rh - 0.35 - v)) / (rh - 0.35)));
    f.wall([-half, half, ...steps(-half, half, 6)], [0, 0.8, 2.6, 5, 7.4, h - 1.2, h, ...(flank ? steps(h, h + rh - 0.36, 6) : [])], slope, holes, 0.5, BRICK);
    for (const [u, a, b] of wins) sash(f, L, u, a, b, ww, { panes: !flank, shutters: !flank && a < 7 ? L.door : undefined });
    f.slab(-half - 0.08, front ? -1.7 : half + 0.08, 0, 0.8, 0, 0.12, SOCK);
    if (front) {
      f.slab(1.7, half + 0.08, 0, 0.8, 0, 0.12, SOCK);
      portal(f, L, 0, 6.7, 2.4, 2);
    }
    if (floors > 1) course(f, L, half, 7.6), anchors(f, flank ? [-3.6, 3.6] : [-7.6, -2.7, 2.7, 7.6], 8);
    if (flank) {
      sash(f, L, 0, h + 1.3, h + 3.7, 1.8, { panes: false });
      // As duas tábuas do beiral da empena, uma de cada lado.
      for (const s of [-1, 1]) {
        const a: P2 = [s * (half + 0.7), h - 1.1], b: P2 = [0, h + rh - 0.35], q: P2[] = [a, b, [0, b[1] - 0.8], [a[0] - s * 0.75, a[1]]];
        f.plate(q, 0, 0.75, FRAME);
      }
    } else {
      f.slab(-half, half, h - 0.75, h - 0.05, 0, 0.45, FRAME, 0.1);
      f.slab(-half - 0.6, half + 0.6, h - 1.55, h - 1.15, 1.05, 1.5, { color: '#5b5f5c' }, 0.12);
      quoins(f, L, half, h, floors > 1 ? [7.6, h] : [h]);
    }
  });
  const e = w / 2 + 0.85, z = d / 2 + eave, y = h - (rh * eave) / (d / 2) + 0.45;
  for (const s of [1, -1]) o.slope([-s * e, y, s * z], [s * e, y, s * z], [0, h + rh - y, -s * z], 9, Math.round(e) * 6, 0.3, pantile, TILE);
  const n = Math.round(e * 1.3);
  for (let i = 0; i < n; i++) o.tube([-e + (i * 2 * e) / n, h + rh + 0.1, 0], [-e + ((i + 1) * 2 * e) / n + 0.12, h + rh + 0.1, 0], 0.48, 0.4, 7, TILE);
  chimney(o, w * 0.26, -d * 0.12, h + rh * 0.45, h + rh + 1.4);
  return h + rh;
}

/** Tábuas em pé com o mata-junta, cantoneiras e o soco de tijolo. */
function boards(f: Face, trim: Skin, half: number, h: number, holes: readonly (readonly [number, number, number, number])[]) {
  for (let u = -half + 1.15; u < half - 0.6; u += 1.15) {
    const cut = holes.filter(([a, b]) => u > a - 0.35 && u < b + 0.35);
    let v = 0.7;
    for (const [, , a, b] of [...cut].sort((p, q) => p[2] - q[2])) {
      if (a - 0.35 > v) f.bar(u - 0.09, u + 0.09, v, a - 0.35, 0, 0.1, BRICK);
      v = b + 0.35;
    }
    if (v < h - 0.6) f.bar(u - 0.09, u + 0.09, v, h - 0.6, 0, 0.1, BRICK);
  }
  for (const s of [-1, 1]) f.slab(Math.min(s * (half + 0.2), s * (half - 0.7)), Math.max(s * (half + 0.2), s * (half - 0.7)), 0.7, h, 0, 0.2, trim, 0.06);
  f.slab(-half - 0.15, half + 0.15, 0, 0.7, 0, 0.18, SOCK);
  f.slab(-half - 0.1, half + 0.1, h - 0.7, h, 0, 0.24, trim, 0.06);
}
/** Janela pequena de madeira, de duas folhas de vidro miúdo. */
function casement(f: Face, L: Look, trim: Skin, u: number, v0: number, v1: number, w: number) {
  const a = u - w / 2, b = u + w / 2;
  f.band([[a - 0.3, v0 - 0.3], [b + 0.3, v0 - 0.3], [b + 0.3, v1 + 0.3], [a - 0.3, v1 + 0.3]], [[a, v0], [b, v0], [b, v1], [a, v1]], -0.45, 0.16, trim);
  f.pane(a, b, v0, v1, -0.4, L.glass);
  f.bar(u - 0.1, u + 0.1, v0, v1, -0.4, -0.15, trim);
  for (const v of steps(v0, v1, 3).slice(1, -1)) f.bar(a, b, v - 0.035, v + 0.035, -0.4, -0.28, trim);
  f.slab(a - 0.5, b + 0.5, v0 - 0.5, v0 - 0.25, 0, 0.4, trim);
}
/** Porta de tábua com travessas e dobradiças compridas; `w` largo = o portão de duas folhas do celeiro. */
function plank(f: Face, L: Look, trim: Skin, u: number, h: number, w: number) {
  const a = u - w / 2, b = u + w / 2, n = Math.round(w / 0.55), two = w > 3;
  f.band([[b + 0.35, 0.25], [b + 0.35, h + 0.35], [a - 0.35, h + 0.35], [a - 0.35, 0.25]], [[b, 0.25], [b, h], [a, h], [a, 0.25]], -0.4, 0.2, trim, false);
  for (let i = 0; i < n; i++) f.slab(a + (w * i) / n + 0.015, a + (w * (i + 1)) / n - 0.015, 0.25, h, -0.4, -0.2 - (i % 2) * 0.03, L.door, 0.03);
  for (const [p, q] of two ? [[a, u - 0.05], [u + 0.05, b]] : [[a, b]]) for (const t of [0.18, 0.8]) f.slab(p + 0.05, q - 0.15, h * t, h * t + 0.22, -0.2, -0.08, two ? L.panel : IRON, 0.03);
  f.slab(a - 0.6, b + 0.6, 0, 0.25, 0, 1.3, STEP);
}

/** Celeiro de tábua com o anexo, e a casa de madeira e junco da primeira era (`reed`), com ou sem o anexo. */
function timberHouse(o: Obra, L: Look, trim: Skin, w: number, h: number, d: number, annex: boolean, reed: boolean) {
  const cx = annex ? -3.2 : 0, rh = reed ? 10.5 : 7, barn = annex && !reed;
  // Com junco a empena olha para a rua; com telha, para os lados.
  o.body(w, d, h + rh + 1, (f, side, half) => {
    const flank = side === 'lado', front = side === 'frente', gable = flank !== reed;
    const dw = barn ? 4.6 : 2.4, dh = barn ? 6.4 : 6;
    const wins: [number, number, number][] = flank ? [[0, 4.4, 7]] : front ? (barn ? [] : [[-4.2, 4.2, 7], [4.2, 4.2, 7]]) : [[-3, 4.4, 7], [3, 4.4, 7]];
    const holes: [number, number, number, number][] = wins.filter(([u]) => Math.abs(u) + 1.2 < half).map(([u, a, b]) => [u - 1.1, u + 1.1, a, b]);
    if (front) holes.push([-dw / 2, dw / 2, 0.25, dh]);
    const loft: [number, number, number, number] = [-0.95, 0.95, h + 2, h + 4.5];
    const slope = (v: number) => (v <= h ? half : Math.max(0, (half * (h + rh - 0.4 - v)) / (rh - 0.4)));
    f.wall([-half, half, ...steps(-half, half, 5)], [0, 0.7, 3, 6, h - 0.8, h, ...(gable ? steps(h, h + rh - 0.41, 6) : [])], slope, gable ? [...holes, loft] : holes, 0.45, BRICK);
    boards(f, trim, half, h, holes);
    for (const [a, b, p, q] of holes) if (p > 1) casement(f, L, trim, (a + b) / 2, p, q, 2.2);
    if (front) plank(f, L, trim, 0, dh, dw);
    if (!gable) return;
    f.band([[-1.25, h + 1.7], [1.25, h + 1.7], [1.25, h + 4.8], [-1.25, h + 4.8]], [[-0.95, h + 2], [0.95, h + 2], [0.95, h + 4.5], [-0.95, h + 4.5]], -0.4, 0.15, trim);
    f.plate([[-0.95, h + 2], [0.95, h + 2], [0.95, h + 4.5], [-0.95, h + 4.5]], -0.4, -0.25, L.door);
    for (const v of [h + 2.4, h + 3.8]) f.slab(-0.9, 0.9, v, v + 0.16, -0.25, -0.16, IRON, 0.02);
    for (let u = -half + 1.15; u < half - 0.6; u += 1.15) {
      const v1 = h + ((half - Math.abs(u)) * (rh - 0.4)) / half - 0.5, v0 = Math.abs(u) < 1.35 ? h + 4.9 : h;
      if (v1 > v0 + 0.3) f.bar(u - 0.09, u + 0.09, v0, v1, 0, 0.1, BRICK);
    }
    for (const s of [-1, 1]) f.plate([[s * (half + 0.9), h - (reed ? 1.8 : 1.35)], [0, h + rh - 0.4], [0, h + rh - 1.2], [s * (half + 0.1), h - (reed ? 1.8 : 1.35)]], 0, reed ? 1.1 : 0.7, trim);
  }, cx, [-1, 1]);
  if (annex) o.body(7.6, 8.8, 11, (f, side, half) => {
    const flank = side === 'lado', hole: [number, number, number, number][] = flank || side === 'frente' ? [[-1, 1, 2.6, 4.6]] : [];
    f.wall([-half, half, ...steps(-half, half, 4)], [0, 0.7, 2.4, 5, 5.8, ...(flank ? steps(5.8, 9.5, 4) : [])], (v) => (v <= 5.8 ? half : Math.max(0, (half * (9.55 - v)) / 3.75)), hole, 0.45, BRICK);
    boards(f, trim, half, 5.2, hole);
    if (hole.length) casement(f, L, trim, 0, 2.6, 4.6, 2);
    if (flank) for (const s of [-1, 1]) f.plate([[s * (half + 0.8), 4.7], [0, 9.5], [0, 8.8], [s * (half + 0.1), 4.7]], 0, 0.5, trim);
  }, 6.2, [1]);
  // Junco: camadas grossas de borda desfiada, a cumeeira de torrões e as varas que a prendem.
  const thatch: Skin = { color: '#a89a72', tint: 0.22 };
  const straw = (i: number, r: number) => ((Math.sin(i * 12.9898 + r * 78.233) * 43758.5453) % 1) * 0.16;
  if (reed) {
    const x = w / 2 + 1.5, z = d / 2 + 1.4, y = h - 1.9;
    for (const s of [1, -1]) o.slope([cx + s * x, y, s * z], [cx + s * x, y, -s * z], [-s * x, h + rh - y - 0.5, 0], 13, 28, 0.24, straw, thatch, 0.9);
    o.tube([cx, h + rh + 0.25, -z - 0.1], [cx, h + rh + 0.25, z + 0.1], 0.75, 0.75, 7, { color: '#7f7556' });
    for (const t of steps(-z + 0.8, z - 0.8, 7)) for (const s of [-1, 1]) o.tube([cx - s * 0.35, h + rh + 1.25, t], [cx + s * 1.25, h + rh - 0.9, t], 0.09, 0.09, 4, { color: '#6a5a42' });
  } else {
    const x = w / 2 + 0.8, z = d / 2 + 1.2, y = h - 0.95;
    for (const s of [1, -1]) o.slope([cx - s * x, y, s * z], [cx + s * x, y, s * z], [0, h + rh - y, -s * z], 8, 39, 0.3, pantile, TILE);
    for (let i = 0; i < 9; i++) o.tube([cx - x + (i * 2 * x) / 9, h + rh + 0.1, 0], [cx - x + ((i + 1) * 2 * x) / 9 + 0.12, h + rh + 0.1, 0], 0.48, 0.4, 7, TILE);
  }
  if (annex) for (const s of [1, -1]) o.slope([6.2 - s * 4.4, 5, s * 5.4], [6.2 + s * 4.4, 5, s * 5.4], [0, 4.9, -s * 5.4], reed ? 6 : 5, 24, 0.28, reed ? straw : pantile, reed ? thatch : TILE, reed ? 0.7 : 0);
  chimney(o, w * (reed ? 0.13 : 0.26) + cx, -d * 0.12, h + rh * 0.45, h + rh + 1.4, 0.85);
  return h + rh;
}

/** A casa do tipo `k` na forma da rua, ou nada se a Holanda não a desenha. */
export function dutchHouse(k: HouseKind, win: string) {
  const stone: Skin = { color: k.trim ?? '#f1e6d2' }, door = k.door ?? '#5a4030';
  const L: Look = { stone, carved: { color: '#e4d8bc' }, door: { color: door }, panel: { color: door === '#263a2e' ? '#2f4738' : '#6d3a2e' }, glass: { color: win, glow: k.bright ?? 1 } };
  const o = new Obra(), g = k.roof;
  let ridge: number;
  if (k.trimStyle === 'tijolo' && k.body === 'tall' && (g === 'stepgable' || g === 'spout' || g === 'neck' || g === 'bell')) ridge = canalHouse(o, L, g);
  else if (k.trimStyle === 'tijolo' && g === 'gable' && k.body === 'cottage') ridge = brickHouse(o, { ...L, door: { color: '#2f4d3c' }, panel: { color: '#3b5e4a' } }, 14, 11, 12, 1);
  else if (k.trimStyle === 'tijolo' && g === 'gable' && k.body === 'sobrado') ridge = brickHouse(o, { ...L, door: { color: '#2f4d3c' }, panel: { color: '#3b5e4a' } }, 17, 15, 12, 2);
  else if (k.trimStyle === 'tabuado' && (k.body === 'cottage' || k.body === 'annex') && (g === 'reed' || g === 'gable')) {
    const annex = k.body === 'annex';
    ridge = timberHouse(o, { ...L, door: { color: '#5a4030' }, panel: { color: '#4a3428' } }, stone, annex ? 12 : 14, annex ? 10 : 11, 12, annex, g === 'reed');
  } else return null;
  return o.build(k.scale, ridge + 0.4);
}
