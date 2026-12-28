// A praça do Centro que cresce com o nível da vila (`core/levels.ts`): entre uma era e outra a vila se prepara para a seguinte (andaime, lenha e
// pedra ao pé do Centro) e a praça ganha, um nível de cada vez, a feira, as árvores com flores, a luz de rua, a feira grande e, no último, as
// bandeiras. Nada some quando o nível sobe, fora o canteiro da obra. Só aparência, com os kits que o tema já tem: são decorações da peça
// inicial (`buildTile`), que o `World` refaz na virada do nível. Sem sorteio: as posições saem da pegada do Centro de cada era.
import * as THREE from 'three/webgpu';
import { PLAZA_AT } from '../core/levels';
import type { Theme } from '../themes/types';

/** Direções em que se mede a pegada do Centro (`Lib.centerRoom`): a 0 é a frente dele (+z), e a conta anda de +z para +x. */
export const ROOMS = 48;
const STEP = (Math.PI * 2) / ROOMS;
/** Faixa de altura que barra o que fica na praça (o beiral alto passa por cima). */
const LOW = 0.02, HIGH = 0.17;
/** Até onde vai a praça: a borda do chão batido, um pouco antes das primeiras casas. */
const RIM = 0.64;
/** Folga entre o Centro e o que se põe em volta dele, e entre dois vizinhos. */
const GAP = 0.014;
/** Distância mínima entre duas luzes: mais perto, as poças somam e o chão claro da praça estoura à noite. */
const LAMP_GAP = 0.3;

/** O que a peça inicial precisa saber para arrumar a praça. */
export interface PlazaSpec {
  /** Nível da vila, de 0 a 9. */
  level: number;
  /** A era seguinte está em obra: andaime e material ao pé do Centro. */
  works: boolean;
  /** `Lib.centerRoom` da era de agora. */
  room: readonly number[];
}

/** A distância do meio até onde a geometria do Centro chega em cada direção, na escala do tema. */
export function centerRoom(geo: THREE.BufferGeometry, scale: number): number[] {
  const out = new Array<number>(ROOMS).fill(0), p = geo.getAttribute('position'), idx = geo.index, n = idx ? idx.count : p.count;
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], N = 6;
  for (let i = 0; i < n; i += 3) {
    v.forEach((o, k) => o.fromBufferAttribute(p, idx ? idx.getX(i + k) : i + k).multiplyScalar(scale));
    if (Math.max(v[0].y, v[1].y, v[2].y) < LOW || Math.min(v[0].y, v[1].y, v[2].y) > HIGH) continue;
    for (let a = 0; a <= N; a++) for (let b = 0; b <= N - a; b++) {
      const c = N - a - b, y = (v[0].y * a + v[1].y * b + v[2].y * c) / N;
      if (y > HIGH) continue;
      const x = (v[0].x * a + v[1].x * b + v[2].x * c) / N, z = (v[0].z * a + v[1].z * b + v[2].z * c) / N;
      const k = (Math.round(Math.atan2(x, z) / STEP) + ROOMS) % ROOMS;
      out[k] = Math.max(out[k], Math.hypot(x, z));
    }
  }
  return out;
}

/** Uma coisa posta na praça: o kit, o lugar, para onde a frente (+z) olha, a escala e a cor. `who` é gente parada, que se mexe. */
interface PlazaItem {
  key: string;
  x: number;
  z: number;
  ry: number;
  s: number | [number, number, number];
  color: string;
  who?: boolean;
}

/**
 * O que há na praça neste nível. `open(x, z, r)` diz se o chão ali é livre de rua, água e casa. Cada coisa procura lugar em volta da direção
 * que lhe cabe, encostada no Centro; a que não acha fica de fora. A frente do Centro fica aberta.
 */
export function plazaItems(theme: Theme, spec: PlazaSpec, flag: string, open: (x: number, z: number, r: number) => boolean): PlazaItem[] {
  const out: PlazaItem[] = [], used: [number, number, number][] = [], { level, room } = spec, det = theme.details;
  /** Lugar para algo de raio `r` perto da direção `deg` (0 = a frente, 90 = +x), a `LAMP_GAP` ou mais das luzes `lights`, ou nada. */
  const spot = (deg: number, r: number, reach = 7, front = 0, lights: { x: number; z: number }[] = []): [number, number, number] | null => {
    const k0 = Math.round((deg * Math.PI) / 180 / STEP);
    for (let n = 0; n <= reach * 2; n++) {
      const k = k0 + (n % 2 ? 1 : -1) * Math.ceil(n / 2), a = k * STEP, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      if (off < front) continue;
      // O mais longe que o Centro chega na faixa de direções que a coisa cobre.
      const half = Math.ceil(Math.asin(Math.min(1, (r + GAP) / 0.42)) / STEP);
      let far = 0.24;
      for (let j = -half; j <= half; j++) far = Math.max(far, room[(((k + j) % ROOMS) + ROOMS) % ROOMS]);
      // Os monumentos conquistados ficam entre as cabanas (`World.monumentSpots`), a 60°, 180° e 300°: o lugar deles é guardado sempre.
      if (Math.min(...[1.047, Math.PI, 5.236].map((m) => Math.abs(Math.atan2(Math.sin(a - m), Math.cos(a - m))))) < 0.24 + r) far = Math.max(far, 0.23 * (theme.centerScale ?? 1) + 0.05);
      const d = far + GAP + r, x = Math.sin(a) * d, z = Math.cos(a) * d;
      if (d + r * 0.6 > RIM || used.some(([ux, uz, ur]) => Math.hypot(ux - x, uz - z) < ur + r + GAP) || lights.some((o) => Math.hypot(o.x - x, o.z - z) < LAMP_GAP) || !open(x, z, r)) continue;
      used.push([x, z, r]);
      return [x, z, a];
    }
    return null;
  };
  const put = (key: string, at: [number, number, number], s: PlazaItem['s'], color: string, turn = 0, who = false) => out.push({ key, x: at[0], z: at[1], ry: at[2] + turn, s, color, who });

  /** A banca de frente para fora, com quem vende ao lado dela. */
  const stall = (deg: number, i: number) => {
    const at = det?.stalls?.length ? spot(deg, 0.05, 8, 0.4) : null;
    if (!at) return;
    put('prop:banca', at, 1.5, det!.stalls![i % det!.stalls!.length]);
    const side = i % 2 ? 1 : -1, x = at[0] + Math.cos(at[2]) * 0.066 * side, z = at[1] - Math.sin(at[2]) * 0.066 * side;
    if (open(x, z, 0.01)) put('folk:plain', [x, z, at[2]], 1, i % 2 ? theme.ui.accent : theme.houses[i % theme.houses.length].roofs[0], 0, true);
  };

  if (level >= PLAZA_AT.fair) for (const [i, deg] of [45, 318, 100].entries()) stall(deg, i);
  if (level >= PLAZA_AT.trees) {
    const sq = theme.squareTree;
    for (const [i, deg] of [128, 285].entries()) {
      const at = spot(deg, 0.03, 9, 0.5);
      if (!at) continue;
      if (sq) put(`tree:${sq.geo}`, at, (sq.scale ?? 1) * 0.62, sq.colors[i % sq.colors.length], i * 2);
      // Um canteiro de flores do lugar em volta do pé.
      for (let k = 0; k < 6; k++) {
        const a = k * 1.047 + i, x = at[0] + Math.sin(a) * 0.034, z = at[1] + Math.cos(a) * 0.034;
        put('flower', [x, z, a], 1.15, theme.flowers[(k + i) % theme.flowers.length]);
      }
    }
  }
  if (level >= PLAZA_AT.lamps && theme.streetLight) for (const deg of [20, 320, 80, 260, 170]) {
    const at = spot(deg, 0.016, 8, 0.2, out.filter((o) => o.key === 'prop:luz'));
    if (at) put('prop:luz', at, 1.1, theme.streetLight.color);
  }
  if (level >= PLAZA_AT.market) for (const [i, deg] of [262, 170, 215].entries()) stall(deg, i + 3);
  if (level >= PLAZA_AT.market) {
    // As mercadorias do lugar entre as bancas: as que o tema põe na praça das outras peças.
    const goods = (det?.scatter ?? []).filter((g) => g.where === 'praca' && g.kit !== 'banca');
    if (goods.length) for (const [i, deg] of [68, 298, 120, 240].entries()) {
      const g = goods[i % goods.length], at = spot(deg, 0.035, 8, 0.4);
      if (at) put(`prop:${g.kit}`, at, 1.35, g.colors[i % g.colors.length]);
    }
  }
  if (level >= PLAZA_AT.flags) {
    // Dois mastros guardam a frente; os outros vão em volta, com os fios de bandeirolas entre eles.
    for (const deg of [16, 344, 110, 250]) {
      const at = spot(deg, 0.014, 14, 0.15);
      if (at) put('pennant', at, 1.6, flag, -at[2]);
    }
    if (det?.bunting?.length) for (const [i, deg] of [60, 300, 155, 215].entries()) {
      const at = spot(deg, 0.045, 7, 0.3);
      if (at) put('prop:bandeirolas', at, 1.7, det.bunting[i % det.bunting.length]);
    }
  }
  if (spec.works) {
    // Na praça apertada (rua e casa dos dois lados), o andaime menor.
    const wide = spot(72, 0.065, 24, 0.4), up = wide ?? spot(72, 0.045, 24, 0.4);
    if (up) {
      const a = up[2] + 0.12;
      put('scaffold', up, wide ? [0.85, 0.2, 0.55] : [0.6, 0.2, 0.42], '#ffffff', 0.12);
      // O alicerce de pedra já marca o lugar, debaixo do andaime.
      for (let k = 0; k < 6; k++) {
        const u = ((k % 3) - 1) * 0.034, v = k < 3 ? -0.016 : 0.016;
        put('rock', [up[0] + Math.cos(a) * u + Math.sin(a) * v, up[1] - Math.sin(a) * u + Math.cos(a) * v, k * 1.7], [0.62, 1.1, 0.5], theme.rock);
      }
    }
    const wood = spot(292, 0.045, 24, 0.4);
    if (wood) put('woodpile', wood, 1.45, '#ffffff', Math.PI / 2);
  }
  return out;
}
