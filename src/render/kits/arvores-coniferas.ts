import { foliageStudy } from '../boardClarity';
import type { Part } from '../lib';
import type { TreeGeo } from '../../themes/types';
import { bole, bough, crown, parts, roots, rnd, skirt, tuft, type Col, type Lod, type V3 } from './arvore';

// Coníferas em estilo de miniatura (ferramentas e contrato em arvore.ts): andares de ramos em estrela, com as pontas
// caídas e o tronco à vista embaixo, ou "nuvens" achatadas de agulhas sobre galhos. Um `case` por espécie; espécie
// sem `case` devolve null e fica com o desenho de antes.

/** Coluna de andares de saia: `[y, raio, altura]` por andar, cada um com um pequeno desvio do eixo e giro próprio.
 *  De longe ficam os andares pares (mais altos para cobrir o vão); o da ponta guarda a altura da árvore. */
function tierStack(tiers: [number, number, number][], lod: Lod, seed: number, o: { star?: number; droop?: number; wob?: number; lo?: number } = {}): Part[] {
  const wob = o.wob ?? 0.006, last = tiers.length - 1;
  return tiers
    .map((t, i) => [t, i] as const)
    .filter(([, i]) => lod < 2 || i % 2 === 0 || i === last)
    .map(([[y, r, h], i]) => {
      const k = lod === 2 ? 1.7 : 1;
      const dx = (rnd(i, seed) - 0.5) * 2 * wob, dz = (rnd(i + 40, seed) - 0.5) * 2 * wob;
      const t = i / Math.max(1, last), lo = o.lo ?? 0.7;
      return skirt(r, i === last ? h : h * k, i === last && lod === 2 ? y : y, lod, { turn: i * 0.9 + rnd(i + 9, seed) * 0.7, star: (o.star ?? 0.26) * (0.8 + rnd(i + 20, seed) * 0.5), droop: o.droop ?? 0.2, light: [lo + t * 0.1, 1.0 + t * 0.1] }, dx, dz);
    });
}

export function conifera(geo: TreeGeo, trunk: Col, lod: Lod): Part[] | null {
  switch (geo) {
    case 'conifer': {
      // Abeto de taiga: cinco andares que encolhem para a ponta, cada um girado em relação ao de baixo.
      const tiers: [number, number, number][] = [[0.085, 0.118, 0.1], [0.155, 0.1, 0.1], [0.225, 0.08, 0.095], [0.295, 0.06, 0.09], [0.36, 0.04, 0.1]];
      return parts(
        lod < 2 && bole([[0, 0, 0], [0.002, 0.2, 0], [0, 0.42, 0]], 0.02, 0.005, trunk, lod, { flare: 0.9 }),
        roots(3, 0.02, 0.045, trunk, lod, 2),
        // De longe ficam três andares (um sim, um não), mais altos para cobrir o vão; o da ponta guarda a altura da árvore.
        tiers.filter((_, i) => lod < 2 || i % 2 === 0).map(([y, r, h], i) => skirt(r, lod === 2 && i < 2 ? h * 1.7 : h, y, lod, { turn: i * 0.9, light: [0.7 + i * 0.04, 1.0 + i * 0.03] })),
      );
    }
    case 'spire': {
      // Abeto estreito: coluna fina de sete andares curtos e de largura irregular, ponta em espeto; bem mais alto que largo.
      const tiers: [number, number, number][] = [[0.07, 0.066, 0.085], [0.12, 0.058, 0.08], [0.17, 0.05, 0.075], [0.22, 0.043, 0.07], [0.268, 0.035, 0.065], [0.315, 0.027, 0.06], [0.36, 0.018, 0.085]];
      tiers[1][1] *= 0.9; tiers[3][1] *= 1.1; tiers[4][1] *= 0.92;
      return parts(
        lod < 2 && bole([[0, 0, 0], [0.002, 0.14, 0.001], [0, 0.3, 0]], 0.016, 0.005, trunk, lod, { flare: 0.9 }),
        roots(3, 0.016, 0.035, trunk, lod, 4),
        tierStack(tiers, lod, 11, { star: 0.3, droop: 0.16, wob: 0.005, lo: 0.66 }),
      );
    }
    case 'scots': {
      // Pinheiro-silvestre: dois terços de tronco nu (cinza embaixo, alaranjado no alto) e a copa em poucas nuvens chatas no topo.
      const mid: V3 = [0.01, 0.15, 0], top: V3 = [-0.006, 0.37, 0.004], hi = '#c9783f', lo = '#6b584c';
      const cl = (r: number, at: V3, s: number, g: [number, number]) => crown(r, at, s, lod, { s: [1.3, 0.46, 1.15], sprigs: 3, sprig: 0.5, light: g, up: 0.1 });
      return parts(
        bole([[0, 0, 0], [0.006, 0.07, 0.002], mid], 0.021, 0.016, lo, lod, { flare: 0.8, light: [0.8, 1.05] }),
        bole([mid, [0.002, 0.26, 0.002], top], 0.016, 0.011, hi, lod, { flare: 0, light: [0.95, 1.1], bark: 0.14 }),
        roots(3, 0.02, 0.05, lo, lod, 8),
        bough([0.004, 0.24, 0.002], [0.07, 0.3, 0.02], 0.008, 0.005, hi, lod),
        bough([0.002, 0.2, 0], [-0.04, 0.215, -0.012], 0.006, 0.003, lo, lod),
        bough([-0.003, 0.33, 0.003], [-0.035, 0.435, -0.012], 0.006, 0.003, hi, lod),
        cl(0.09, [-0.012, 0.4, 0.006], 51, [0.78, 1.1]),
        cl(0.062, [0.078, 0.325, 0.024], 52, [0.78, 1.08]),
        cl(0.056, [-0.03, 0.455, -0.012], 53, [0.88, 1.12]),
      );
    }
    case 'cypress': {
      // Cipreste: uma chama só, de contorno ondulado: tufos altos enterrados uns nos outros (cada um cobre quase o vizinho) e raminhos saindo do contorno.
      const col: [number, number, number, number][] = [[0.11, 0.055, 0.003, 0.9], [0.18, 0.054, -0.004, 0.86], [0.25, 0.05, 0.004, 0.8], [0.32, 0.045, -0.003, 0.74], [0.385, 0.036, 0.002, 0.64]];
      const sprig = (r: number, at: V3, k: number) => tuft(r, at, 260 + k, lod, { s: [0.8, 1.5, 0.8], flat: 0.05, lobes: 0.14, small: true, light: [0.8, 1.08] });
      return parts(
        lod < 2 && bole([[0, 0, 0], [0.002, 0.04, 0], [0, 0.1, 0]], 0.015, 0.011, trunk, lod, { flare: 0.9 }),
        col.map(([y, r, x, w], i) => tuft(r, [x, y, -x * 0.7], 200 + i, lod, { s: [w, 2.0, w], flat: 0.05, lobes: 0.2, light: [0.64 + i * 0.05, 1.04 + i * 0.03] })),
        sprig(0.022, [0.036, 0.22, 0.008], 1),
        sprig(0.02, [-0.034, 0.3, -0.006], 2),
        sprig(0.018, [0.026, 0.355, 0.01], 3),
      );
    }
    case 'umbrella': {
      // Pinheiro-manso: tronco alto e nu que se curva, e a copa em guarda-sol: uma mesa de tufos achatados com duas bandejas menores coladas.
      const top: V3 = [0.004, 0.235, 0];
      const cl = (r: number, at: V3, s: number, sx: V3, n: number, g: [number, number]) => crown(r, at, s, lod, { s: sx, sprigs: n, sprig: 0.45, light: g, up: 0.1, flat: 0.5 });
      return parts(
        bole([[0, 0, 0], [0.01, 0.1, 0.002], [0.001, 0.17, -0.002], top], 0.02, 0.011, trunk, lod, { flare: 0.9 }),
        roots(3, 0.018, 0.045, trunk, lod, 6),
        bough(top, [-0.07, 0.25, 0.03], 0.007, 0.004, trunk, lod),
        bough(top, [0.07, 0.255, -0.035], 0.007, 0.004, trunk, lod),
        cl(0.1, [0.006, 0.272, 0], 301, [1.55, 0.4, 1.45], 4, [0.74, 1.12]),
        cl(0.05, [-0.08, 0.245, 0.03], 302, [1.3, 0.5, 1.2], 1, [0.7, 1.05]),
        cl(0.046, [0.075, 0.25, -0.04], 303, [1.3, 0.5, 1.2], 1, [0.7, 1.05]),
      );
    }
    case 'sugi': {
      // Cedro japonês: a árvore mais alta do jogo; fuste reto avermelhado à vista embaixo e entre os andares, copa cônica estreita.
      const tiers: [number, number, number][] = [[0.17, 0.066, 0.1], [0.25, 0.06, 0.1], [0.32, 0.054, 0.095], [0.39, 0.047, 0.09], [0.455, 0.04, 0.085], [0.515, 0.03, 0.08], [0.56, 0.017, 0.065]];
      const bark = '#8a5238';
      return parts(
        bole([[0, 0, 0], [0.002, 0.2, 0.001], [0, 0.42, 0]], 0.02, 0.008, bark, lod, { flare: 0.9, light: [0.8, 1.06], bark: 0.14 }),
        roots(3, 0.02, 0.045, bark, lod, 9),
        tierStack(tiers, lod, 17, { star: 0.28, droop: 0.2, wob: 0.004, lo: 0.7 }),
      );
    }
    case 'larch': {
      // Lariço: cônico e leve; andares baixos e ralos de ramos longos e pendentes, com o tronco à vista entre eles.
      const tiers: [number, number, number][] = [[0.1, 0.098, 0.065], [0.18, 0.086, 0.06], [0.255, 0.072, 0.058], [0.325, 0.057, 0.055], [0.385, 0.04, 0.05], [0.425, 0.022, 0.07]];
      return parts(
        bole([[0, 0, 0], [0.002, 0.2, 0.002], [0, 0.46, 0]], 0.016, 0.005, trunk, lod, { flare: 0.8, light: [0.8, 1.05] }),
        roots(3, 0.016, 0.04, trunk, lod, 12),
        tierStack(tiers, lod, 23, { star: 0.4, droop: 0.45, wob: 0.006, lo: 0.82 }),
      );
    }
    case 'arolla': {
      // Pinheiro-cembro: atarracado e denso, de andares gordos e pouco recortados que começam perto do chão; no alto, o
      // ápice e uma ponta de candelabro ao lado (a árvore velha de altitude). Mais baixo e bem mais largo que o abeto.
      const tiers: [number, number, number][] = [[0.062, 0.118, 0.125], [0.14, 0.106, 0.12], [0.212, 0.086, 0.115], [0.278, 0.062, 0.11]];
      return parts(
        lod < 2 && bole([[0, 0, 0], [0.003, 0.1, 0], [0, 0.26, 0]], 0.03, 0.012, trunk, lod, { flare: 0.8 }),
        roots(3, 0.028, 0.055, trunk, lod, 14),
        tierStack(tiers, lod, 31, { star: 0.14, droop: 0.3, wob: 0.009, lo: 0.64 }),
        lod < 2 && skirt(0.03, 0.085, 0.33, lod, { turn: 0.4, star: 0.1, droop: 0.2, light: [0.8, 1.1] }, 0.03, 0.008),
      );
    }
    case 'akamatsu': {
      // Pinheiro-vermelho japonês: tronco avermelhado em S que pende para um lado; cada braço segura uma nuvem de agulhas achatada, em alturas soltas.
      const bark = '#9a5a3e', k1: V3 = [0.05, 0.13, 0.01], k2: V3 = [0.012, 0.25, -0.006], top: V3 = [0.075, 0.35, 0.012];
      const cl = (r: number, at: V3, s: number, g: [number, number]) => crown(r, at, s, lod, { s: [1.3, 0.38, 1.15], sprigs: 2, sprig: 0.5, light: g, up: 0.1 });
      return parts(
        bole([[0, 0, 0], [0.012, 0.05, 0.002], k1, k2, top], 0.022, 0.009, bark, lod, { flare: 0.8, light: [0.8, 1.05] }),
        roots(3, 0.02, 0.05, bark, lod, 15),
        bough(k2, [-0.075, 0.27, 0.02], 0.009, 0.005, bark, lod),
        bough(k1, [0.13, 0.19, -0.02], 0.008, 0.004, bark, lod),
        cl(0.092, [0.085, 0.37, 0.014], 91, [0.76, 1.12]),
        cl(0.07, [-0.085, 0.285, 0.024], 92, [0.74, 1.08]),
        cl(0.052, [0.14, 0.205, -0.022], 93, [0.72, 1.05]),
      );
    }
    case 'aleppo': {
      // Pinheiro-de-alepo: o vento deita o tronco, e a copa se amontoa do lado de lá em bolas claras e desiguais.
      const bark = '#8f8072', k1: V3 = [0.04, 0.13, 0.008], k2: V3 = [0.1, 0.25, 0.0];
      const cl = (r: number, at: V3, s: number, n: number, g: [number, number]) => crown(r, at, s, lod, { s: [1.12, 0.82, 1.08], sprigs: n, sprig: 0.5, light: g, up: 0.3 });
      return parts(
        bole([[0, 0, 0], k1, k2], 0.021, 0.011, bark, lod, { flare: 0.8, light: [0.8, 1.05] }),
        roots(3, 0.02, 0.05, bark, lod, 16),
        bough(k1, [-0.03, 0.22, -0.01], 0.009, 0.005, bark, lod),
        bough(k2, [0.17, 0.24, -0.02], 0.007, 0.004, bark, lod),
        cl(0.088, [0.115, 0.31, 0.004], 121, 3, [0.78, 1.14]),
        cl(0.062, [0.03, 0.33, 0.03], 122, 2, [0.8, 1.14]),
        cl(0.05, [-0.04, 0.25, -0.014], 123, 1, [0.76, 1.08]),
        cl(0.052, [0.17, 0.25, -0.02], 124, 1, [0.74, 1.06]),
      );
    }
    case 'whitepine': {
      // Pinheiro-branco: mastro alto à vista com bandejas horizontais em alturas desencontradas e o topo virado pelo vento.
      const trays: [number, number, number, number][] = [[0.17, 0.115, 0.03, 0.6], [0.25, 0.1, -0.03, 2.2], [0.33, 0.085, 0.026, 4.1], [0.41, 0.066, -0.022, 5.6], [0.48, 0.05, 0.02, 1.2]];
      const mast: V3[] = [[0, 0, 0], [0.003, 0.17, 0.001], [0.001, 0.34, -0.002], [0.004, 0.5, 0]];
      return parts(
        bole(mast, 0.02, 0.006, '#5c4a40', lod, { flare: 0.8, light: [0.8, 1.05] }),
        roots(3, 0.018, 0.04, '#5c4a40', lod, 18),
        trays.map(([y, r, off, a], i) => {
          // Mantém as cinco alturas mesmo de longe. Só os anéis menores perdem uma ponta.
          if (foliageStudy && lod === 2) return tuft(r, [Math.cos(a) * Math.abs(off), y, Math.sin(a) * Math.abs(off)], 150 + i, lod, { s: [1.28, 0.34, 0.98], light: [0.72 + i * 0.03, 1.1], flat: 0.4, small: i > 0 });
          const at: V3 = [Math.cos(a) * Math.abs(off), y, Math.sin(a) * Math.abs(off)];
          return [bough([0.002, y - 0.012, 0], at, 0.005, 0.003, '#5c4a40', lod, 0.004), crown(r, at, 150 + i, lod, { s: [1.28, 0.3, 0.98], sprigs: i < 3 ? 1 : 0, sprig: 0.45, light: [0.72 + i * 0.03, 1.1], up: 0.1, flat: 0.5 })];
        }).flat(),
        skirt(0.026, 0.09, 0.46, lod, { turn: 0.5, star: 0.2, droop: 0.1, light: [0.95, 1.12] }, 0.012, 0),
      );
    }
    case 'niwaki': {
      // Pinheiro podado de jardim: tronco torcido que abre em galhos, e uma "nuvem" achatada de agulhas na ponta de cada um.
      const path: V3[] = [[0, 0, 0], [-0.012, 0.11, 0.006], [0.02, 0.21, -0.008], [0.004, 0.3, 0.004]];
      const cl = (r: number, at: V3, s: number, g: [number, number]) => crown(r, at, s, lod, { s: [1.3, 0.34, 1.1], sprigs: 2, sprig: 0.5, light: g, up: 0.1, flat: 0.5 });
      return parts(
        bole(path, 0.03, 0.012, trunk, lod, { flare: 0.7 }),
        roots(3, 0.026, 0.06, trunk, lod, 19),
        bough([-0.012, 0.12, 0.006], [-0.07, 0.155, 0.03], 0.012, 0.007, trunk, lod),
        bough([0.02, 0.21, -0.008], [0.075, 0.24, -0.03], 0.012, 0.007, trunk, lod),
        cl(0.075, [-0.07, 0.165, 0.03], 401, [0.72, 1.1]),
        cl(0.07, [0.075, 0.25, -0.028], 402, [0.76, 1.12]),
        cl(0.055, [0.004, 0.325, 0.004], 403, [0.84, 1.14]),
      );
    }
    default:
      return null;
  }
}
