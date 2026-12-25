import * as THREE from 'three/webgpu';
import type { FlagCut, FlagStyle, Theme } from '../../themes/types';
import { flapTint } from '../flap';
import type { Prims } from './inverno';
import type { SPart } from './escultura';

// As bandeiras de cada tema (`Theme.flag`): o pano nasce já ondulado pelo vento, com o corte e o desenho da época, e tremula no material
// (`flagFlap`). O campo é a cor da casa de quem joga (a cor da instância); o desenho (faixas, cruz, estrela) tem cor própria.

export interface ClothPart {
  geo: THREE.BufferGeometry;
  color: string;
  /** 1 = a cor da instância (o campo); 0 = a cor da parte. */
  tint: number;
}

type UV = readonly [number, number];
type XYZ = [number, number, number];
/**
 * Onde cai o ponto (u, v) do pano, a normal ali e quanto ele tremula (0 no mastro, 1 na ponta). `v` = 1 é a beira de cima. `axis` diz ao
 * longo de quê ele ondula (0 = u, 1 = v): a dobra, a normal e o peso saem só dessa medida, então as linhas de dobra são retas.
 */
interface Sheet {
  axis: 0 | 1;
  at: (u: number, v: number) => { p: XYZ; n: XYZ; w: number };
}
/** O peso de tremular pela distância do mastro (0 a 1) e pela altura do pano. */
export type Sway = (t: number, h: number) => number;

/** Quanto o desenho posto por cima do campo sai dele em cada face, sobre o comprimento do pano. */
const LIFT = 0.009;

/** Pano preso ao mastro por um lado: três dobras que crescem até a ponta, que também cai um pouco. */
function flying(len: number, h: number, y: number, sway: Sway, phase = 0): Sheet {
  const wave = (u: number) => Math.sin(u * 7.4 + 0.5 + phase) * len * 0.085 * Math.min(1, u * 1.7);
  return { axis: 0, at: (u, v) => {
    const d = (wave(u + 0.01) - wave(u - 0.01)) / (0.02 * len), l = Math.hypot(d, 1);
    return { p: [len * u, y + h * (v - 0.5) - len * 0.1 * u * u, wave(u)], n: [-d / l, 0, 1 / l], w: sway(u, h) };
  } };
}

/** Pano estreito que pende de uma vara no alto do mastro (nobori): a vara prende o alto e a barra de baixo balança. */
function hanging(wide: number, tall: number, top: number, sway: Sway): Sheet {
  const wave = (d: number) => Math.sin(d * 5.6 + 0.6) * tall * 0.032 * d;
  return { axis: 1, at: (u, v) => {
    const d = 1 - v, s = (wave(d + 0.01) - wave(d - 0.01)) / (0.02 * tall), l = Math.hypot(s, 1);
    return { p: [wide * u, top - tall * d, wave(d)], n: [0, s / l, 1 / l], w: sway(d * 0.5, wide) };
  } };
}

/**
 * As linhas de dobra: as que o desenho pede (`marks`, a cota de cada vértice dele) e, nos vãos largos, as do próprio pano. Com o campo e o
 * desenho cortados nas mesmas linhas, os dois são sempre a mesma superfície, também ao tremular: o desenho nunca afunda no campo.
 */
function creases(folds: number, marks: readonly number[] = []) {
  const at = [0, ...marks, 1].sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 1e-4), out = [0];
  for (let i = 1; i < at.length; i++) {
    const n = Math.max(1, Math.round((at[i] - at[i - 1]) * folds));
    for (let k = 1; k <= n; k++) out.push(at[i - 1] + ((at[i] - at[i - 1]) * k) / n);
  }
  return out;
}

/** Recorta o polígono convexo na faixa de `a` a `b` ao longo do eixo `x` (0 = u, 1 = v). */
function slice(poly: readonly UV[], x: 0 | 1, a: number, b: number): UV[] {
  const cut = (src: readonly UV[], at: number, keep: (u: number) => boolean) => {
    const out: UV[] = [], y = 1 - x;
    src.forEach((p, i) => {
      const q = src[(i + 1) % src.length];
      if (keep(p[x])) out.push(p);
      if (keep(p[x]) === keep(q[x]) || p[x] === at || q[x] === at) return;
      const side = p[y] + ((q[y] - p[y]) * (at - p[x])) / (q[x] - p[x]);
      out.push(x ? [side, at] : [at, side]);
    });
    return out;
  };
  return cut(cut(poly, a, (u) => u >= a), b, (u) => u <= b);
}

/** Uma parte do desenho: polígonos convexos em (u, v), as duas faces, com a normal contínua de dobra a dobra. */
function cloth(lines: readonly number[], sheet: Sheet, polys: readonly (readonly UV[])[], color: string, tint = 0, lift = 0): ClothPart {
  const pos: number[] = [], nrm: number[] = [], flap: number[] = [];
  const put = ([u, v]: UV, side: number) => {
    const { p, n, w } = sheet.at(u, v);
    pos.push(p[0] + n[0] * lift * side, p[1] + n[1] * lift * side, p[2] + n[2] * lift * side);
    nrm.push(n[0] * side, n[1] * side, n[2] * side);
    flap.push(w);
  };
  for (const poly of polys) for (let k = 0; k + 1 < lines.length; k++) {
    const s = slice(poly, sheet.axis, lines[k], lines[k + 1]);
    for (let i = 1; i + 1 < s.length; i++) {
      const area = (s[i][0] - s[0][0]) * (s[i + 1][1] - s[0][1]) - (s[i][1] - s[0][1]) * (s[i + 1][0] - s[0][0]);
      if (Math.abs(area) < 1e-7) continue;
      const [a, b, c] = area > 0 ? [s[0], s[i], s[i + 1]] : [s[0], s[i + 1], s[i]];
      put(a, 1), put(b, 1), put(c, 1);
      put(a, -1), put(c, -1), put(b, -1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('cloth', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('flap', new THREE.Float32BufferAttribute(flap, 1));
  return { geo, color, tint };
}

type Tail<A> = A extends [unknown, ...infer R] ? R : never;
const rect = (u0: number, v0: number, u1: number, v1: number): UV[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
const FIELD = '#ffffff';

/** A cor do campo das bandeiras: a da época ou, para quem a escolheu, a da casa (`dress`). */
export const flagField = (theme: Theme) => theme.flag?.field ?? theme.ui.accent;

/** O comprimento e a altura do pano de cada corte, sobre a medida pedida. */
const SHAPE: Record<FlagCut, readonly [number, number]> = {
  faixas: [1.1, 1.15], fitas: [1.45, 0.42], nobori: [0.46, 1.3], divino: [0.86, 1.3], nordica: [1.25, 1.05], cruz: [0.8, 1.36], palas: [1.05, 1.15], listras: [1.15, 1.2], labaro: [1.1, 1.25],
};

/**
 * O pano (e a vara, no nobori) de uma bandeira de medida `len` × `h`, com o mastro em x = 0, solto para +x e com o meio na altura `y`.
 * `folds` = em quantos pedaços ele dobra, no mínimo; `sway` = o peso de tremular (o de `flap.ts`, na escala da peça).
 */
export function clothParts({ cut, colors }: FlagStyle, len: number, h: number, y: number, folds = 7, sway: Sway = (t, tall) => flapTint(t, tall) - 1): ClothPart[] {
  let lines = creases(folds);
  const patch = (...a: Tail<Parameters<typeof cloth>>) => cloth(lines, ...a), over = LIFT * len;
  const L = len * SHAPE[cut][0], H = h * SHAPE[cut][1];
  const [a, b = a] = colors;
  if (cut === 'nobori') {
    const top = y + h / 2, tall = len * SHAPE.nobori[1], s = hanging(L, tall, top, sway);
    // O círculo do brasão (mon) no alto e a barra clara embaixo.
    const mon = Array.from({ length: 10 }, (_, i): UV => [0.5 + 0.3 * Math.cos((i * Math.PI) / 5), 0.74 + 0.3 * (L / tall) * Math.sin((i * Math.PI) / 5)]);
    lines = creases(folds, [0.1, 0.14, 0.2, ...mon.map((p) => p[1])]);
    const rod = new THREE.CylinderGeometry(len * 0.014, len * 0.014, L * 1.1, 4).rotateZ(Math.PI / 2).translate(L * 0.52, top, 0).toNonIndexed();
    return [
      patch(s, [rect(0, 0.2, 1, 1)], FIELD, 1), patch(s, [rect(0, 0, 1, 0.1), rect(0, 0.14, 1, 0.2)], a), patch(s, [rect(0, 0.1, 1, 0.14)], FIELD, 1),
      patch(s, [mon], a, 0, over), { geo: rod, color: b, tint: 0 },
    ];
  }
  const s = flying(L, H, y, sway);
  switch (cut) {
    case 'faixas':
      return [patch(s, [rect(0, 2 / 3, 1, 1)], FIELD, 1), patch(s, [rect(0, 1 / 3, 1, 2 / 3)], a), patch(s, [rect(0, 0, 1, 1 / 3)], b)];
    case 'fitas': {
      // Duas fitas de linho compridas, uma sobre a outra, cada uma na sua onda.
      const low = flying(L * 0.82, H, y - h * 0.44, sway, 1.7);
      const ribbon: UV[] = [[0, 0.1], [0.9, 0.1], [1, 0.5], [0.9, 0.9], [0, 0.9]];
      return [patch(flying(L, H, y + h * 0.2, sway), [ribbon], FIELD, 1), patch(low, [ribbon], a)];
    }
    case 'divino': {
      // A bandeira da folia: o Divino em pomba branca que desce, e as fitas na ponta.
      const wing = (m: number): UV[] => [[0.5, 0.62], [0.5 + m * 0.12, 0.52], [0.5 + m * 0.36, 0.62], [0.5 + m * 0.24, 0.76]];
      const dove: UV[][] = [[[0.5, 0.86], [0.44, 0.66], [0.47, 0.34], [0.53, 0.34], [0.56, 0.66]], wing(1), wing(-1), [[0.47, 0.36], [0.38, 0.18], [0.62, 0.18], [0.53, 0.36]]];
      const long: Sheet = { axis: 0, at: (u, v) => s.at(u * 1.32, v) }; // as fitas seguem a onda do pano para fora dele
      const ribbons = patch(long, [rect(0.755, 0.84, 1, 0.94), rect(0.755, 0.45, 0.93, 0.55), rect(0.755, 0.06, 1, 0.16)], b);
      lines = creases(folds, dove.flat().map((p) => p[0]));
      return [patch(s, [rect(0, 0, 1, 1)], FIELD, 1), patch(s, dove, a, 0, over), ribbons];
    }
    case 'nordica': {
      const e = 0.765, bar: UV[][] = [rect(0.28, 0, 0.4, 1), rect(0, 0.42, 0.28, 0.58), [[0.4, 0.42], [e, 0.42], [0.72, 0.5], [0.4, 0.5]], [[0.4, 0.5], [0.72, 0.5], [e, 0.58], [0.4, 0.58]]];
      return [patch(s, [rect(0, 0, 0.28, 0.42), rect(0, 0.58, 0.28, 1), [[0.4, 0], [1, 0], [e, 0.42], [0.4, 0.42]], [[0.4, 0.58], [e, 0.58], [1, 1], [0.4, 1]]], FIELD, 1), patch(s, bar, a)];
    }
    case 'cruz':
      lines = creases(folds, [0.2, 0.41, 0.59, 0.8]);
      return [patch(s, [rect(0, 0, 1, 1)], FIELD, 1), patch(s, [rect(0.41, 0.2, 0.59, 0.8), rect(0.2, 0.41, 0.41, 0.59), rect(0.59, 0.41, 0.8, 0.59)], a, 0, over)];
    case 'palas': {
      const pale = (from: number) => Array.from({ length: 4 }, (_, i) => rect((2 * i + from) / 9, 0, (2 * i + from + 1) / 9, 1));
      return [patch(s, [...pale(0), rect(8 / 9, 0, 1, 1)], FIELD, 1), patch(s, pale(1), a)];
    }
    case 'listras': {
      const row = (i: number) => rect(i > 2 ? 0.42 : 0, i / 7, 1, (i + 1) / 7);
      const star = Array.from({ length: 10 }, (_, i): UV => {
        const r = i % 2 ? 0.075 : 0.19, t = Math.PI / 2 + (i * Math.PI) / 5;
        return [0.21 + r * Math.cos(t) * (H / L), 0.714 + r * Math.sin(t)];
      });
      const stripes = creases(folds, [0.42]), canton = creases(1, [...stripes, ...star.map((p) => p[0])]).filter((u) => u < 0.4201);
      // A listra que passa por baixo do quartel leva as dobras dele só na beira de cima: o pano não abre ali, e as outras ficam leves.
      const under: UV[] = [[0, 2 / 7], [0.42, 2 / 7], ...[...canton].reverse().map((u): UV => [u, 3 / 7])];
      lines = stripes;
      return [
        patch(s, [row(0), under, rect(0.42, 2 / 7, 1, 3 / 7), row(4), row(6)], FIELD, 1), patch(s, [1, 3, 5].map(row), a),
        cloth(canton, s, [rect(0, 3 / 7, 0.42, 1)], b), cloth(canton, s, star.map((p, i) => [[0.21, 0.714], p, star[(i + 1) % 10]]), a, 0, over),
      ];
    }
    case 'labaro': {
      lines = creases(folds, [0.1, 0.215, 0.285, 0.4, 0.5, 0.56]);
      // O bandon bizantino: o campo com a cruz de ouro e três pontas que se soltam.
      const tail = (i: number): UV[] => [[0.56, i / 3], [1, (i + 0.5) / 3], [0.56, (i + 1) / 3]];
      return [
        patch(s, [rect(0, 0, 0.5, 1), tail(0), tail(2)], FIELD, 1), patch(s, [rect(0.5, 0, 0.56, 1), tail(1)], a),
        patch(s, [rect(0.215, 0.16, 0.285, 0.84), rect(0.1, 0.5, 0.215, 0.62), rect(0.285, 0.5, 0.4, 0.62)], a, 0, over),
      ];
    }
  }
}

/** O pano parado das maravilhas de paisagem, girado de `ry` em torno do mastro (a normal gira junto): sem o peso de tremular. */
export function stillCloth(flag: FlagStyle, len: number, h: number, y: number, ry: number) {
  const parts = clothParts(flag, len, h, y, 5), turn = new THREE.Matrix4().makeRotationY(ry);
  for (const { geo } of parts) {
    geo.applyMatrix4(turn).deleteAttribute('flap');
    (geo.attributes.cloth as THREE.BufferAttribute | undefined)?.applyMatrix4(turn);
  }
  return parts;
}

const VANE = '#d2a441', VANE_IRON = '#4a4038';

/** Grimpa (cata-vento) na cumeeira: a haste de ferro, os quatro braços dos rumos, a seta e a chapa dourada recortada, virada ao vento. */
export function vaneParts(P: Prims, x: number, y: number): SPart[] {
  const plate = (pts: readonly (readonly [number, number])[], color: string): SPart => {
    const v: number[] = [];
    for (let i = 1; i + 1 < pts.length; i++) for (const [a, b, c, s] of [[0, i, i + 1, 1], [0, i + 1, i, -1]]) for (const k of [a, b, c]) v.push(pts[k][0], pts[k][1], s * 0.0009);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    return { geo: geo.rotateY(-0.5).translate(x, y, 0), color };
  };
  const rod = (r0: number, r1: number, len: number) => new THREE.CylinderGeometry(r0, r1, len, 3, 1, true).toNonIndexed();
  const arm = () => rod(0.0014, 0.0014, 0.03).rotateZ(Math.PI / 2);
  return [
    { geo: rod(0.002, 0.0028, 0.088).translate(x, y + 0.044, 0), color: VANE_IRON },
    // Os braços dos rumos são varetas de três lados.
    { geo: arm().translate(x, y + 0.046, 0), color: VANE_IRON }, { geo: arm().rotateY(Math.PI / 2).translate(x, y + 0.046, 0), color: VANE_IRON },
    { geo: P.oct(0.0046).translate(x, y + 0.058, 0), color: VANE },
    // A chapa de rabo recortado de um lado e a ponta de lança do outro.
    plate([[0, 0.067], [0.024, 0.064], [0.036, 0.066], [0.029, 0.073]], VANE), plate([[0, 0.067], [0.029, 0.073], [0.038, 0.083], [0, 0.084]], VANE),
    plate([[-0.03, 0.0755], [-0.017, 0.07], [-0.017, 0.081]], VANE), plate([[-0.017, 0.0745], [0, 0.0745], [0, 0.0765], [-0.017, 0.0765]], VANE_IRON),
  ];
}
