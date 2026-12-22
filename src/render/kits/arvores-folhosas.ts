import { foliageStudy } from '../boardClarity';
import { baseCrowns } from '../crowns';
import * as THREE from 'three/webgpu';
import type { Part } from '../lib';
import type { TreeGeo } from '../../themes/types';
import { bole, bough, crown, parts, roots, tuft, type Col, type Lod, type V3 } from './arvore';

// Folhosas em estilo de miniatura (ferramentas e contrato em arvore.ts): copa em tufos sobre galhos à vista.
// Um `case` por espécie; espécie sem `case` devolve null e fica com o desenho de antes.

export function folhosa(geo: TreeGeo, trunk: Col, lod: Lod): Part[] | null {
  switch (geo) {
    case 'oak': {
      // Carvalho: tronco curto e grosso que abre cedo em três braços; a copa é mais larga que alta, em três massas
      // desiguais com o vão entre elas, e uma menor no alto.
      // Sem os braços no último nível, o fuste precisa entrar na massa da copa.
      const fork: V3 = [0.004, !baseCrowns && lod === 2 ? 0.215 : 0.11, 0];
      const arms: [V3, number, number][] = [[[-0.095, 0.2, 0.03], 0.082, 1], [[0.09, 0.215, -0.035], 0.088, 2], [[0.005, 0.2, 0.1], 0.07, 3]];
      return parts(
        bole([[0, 0, 0], [0.008, 0.05, 0.002], fork], 0.03, 0.023, trunk, lod),
        roots(3, 0.03, 0.07, trunk, lod, 5),
        arms.map(([at, r, k]) => [bough(fork, [at[0] * 0.8, at[1] - 0.03, at[2] * 0.8], 0.017, 0.009, trunk, lod), crown(r, at, 300 + k, lod, { s: [1.15, 0.8, 1.1], sprigs: 3, sprig: 0.5 })]).flat(),
        crown(0.07, [0.0, 0.285, 0.01], 310, lod, { s: [1.15, 0.8, 1.15], light: [0.9, 1.14], sprigs: 2, sprig: 0.5 }),
      );
    }
    case 'round': {
      // Copa redonda genérica: tronco que abre cedo em três braços e cinco tufos (um maior no meio, quatro em volta, um
      // no alto), com vãos entre eles. Cabe na mesma caixa da bola de antes (raio 0,1 em y 0,21).
      const fork: V3 = [0.004, !baseCrowns && lod === 2 ? 0.205 : 0.105, 0];
      const tufts: [V3, number, V3][] = [[[-0.058, 0.185, 0.03], 0.056, [1.1, 0.85, 1.05]], [[0.062, 0.2, -0.032], 0.058, [1.05, 0.88, 1.1]], [[0.01, 0.175, 0.07], 0.046, [1.1, 0.8, 1]], [[-0.012, 0.28, -0.008], 0.05, [1.1, 0.85, 1.1]]];
      return parts(
        bole([[0, 0, 0], [0.006, 0.05, 0.002], fork], 0.026, 0.02, trunk, lod, { flare: 0.5 }),
        roots(3, 0.026, 0.06, trunk, lod, 6),
        tufts.slice(0, 3).map(([at]) => bough(fork, [at[0] * 0.75, at[1] - 0.04, at[2] * 0.75], 0.014, 0.008, trunk, lod)),
        bough([0.004, 0.11, 0], [-0.004, 0.235, 0], 0.012, 0.007, trunk, lod),
        crown(0.075, [0.0, 0.225, 0.0], 400, lod, { s: [1.2, 0.95, 1.15], sprigs: 2, sprig: 0.5 }),
        tufts.map(([at, r, s], i) => crown(r, at, 401 + i, lod, { s, sprigs: 1, sprig: 0.5 })),
      );
    }
    case 'birch': {
      // Bétula: tronco branco com riscas escuras que se curva um pouco, galhos finos para cima e uma copa pequena e
      // leve em três tufos esticados na vertical, com ar entre eles.
      const bark = '#ece8e0', dark = '#3a3430', top: V3 = [0.012, 0.215, 0];
      const path: V3[] = [[0, 0, 0], [-0.004, 0.07, 0.002], [0.006, 0.14, 0], top];
      const bands: [number, number][] = [[0.04, 0.0155], [0.085, 0.0148], [0.12, 0.0138], [0.165, 0.0125]];
      return parts(
        bole(path, 0.016, 0.009, bark, lod, { flare: 0.45, light: [0.8, 1.04], bark: 0.04 }),
        lod < 2 && bands.map(([y, r], i) => ({ geo: new THREE.CylinderGeometry(r * 0.96, r, 0.007 + (i % 2) * 0.004, lod === 0 ? 7 : 5, 1, true).translate(0.0 + (y > 0.1 ? 0.004 : -0.003), y, 0), color: dark })),
        bough([0.006, 0.14, 0], [-0.034, 0.215, 0.012], 0.007, 0.004, bark, lod),
        bough(top, [0.044, 0.255, -0.01], 0.006, 0.003, bark, lod),
        crown(0.052, [0.012, 0.265, 0.0], 410, lod, { s: [0.85, 1.35, 0.85], light: [0.85, 1.14], sprigs: 3, sprig: 0.5 }),
        crown(0.04, [-0.036, 0.215, 0.012], 411, lod, { s: [1, 1.05, 1], sprigs: 1 }),
        crown(0.034, [0.046, 0.245, -0.01], 412, lod, { s: [1, 1.1, 1], sprigs: 1 }),
      );
    }
    case 'puff': {
      // Moita-árvore gorda e baixa: tronco curto que se abre logo, e uma copa mais larga que alta feita de sete tufos
      // achatados, os de baixo quase pousados no chão, com fendas escuras entre eles.
      const fork: V3 = [0.003, !baseCrowns && lod === 2 ? 0.16 : 0.072, 0];
      const lobes: [V3, number, V3][] = [[[-0.085, 0.15, 0.04], 0.062, [1.2, 0.85, 1.1]], [[0.088, 0.155, -0.03], 0.064, [1.2, 0.85, 1.1]], [[0.02, 0.14, 0.092], 0.052, [1.15, 0.8, 1.1]], [[-0.025, 0.145, -0.088], 0.054, [1.15, 0.8, 1.1]]];
      return parts(
        bole([[0, 0, 0], [0.004, 0.04, 0.002], fork], 0.026, 0.022, trunk, lod, { flare: 0.5 }),
        roots(3, 0.024, 0.055, trunk, lod, 8),
        lobes.slice(0, 2).map(([at]) => bough(fork, [at[0] * 0.6, at[1] - 0.03, at[2] * 0.6], 0.014, 0.009, trunk, lod, 0.006)),
        crown(0.085, [0, 0.175, 0], 420, lod, { s: [1.32, 0.92, 1.28], sprigs: 3, sprig: 0.45 }),
        lobes.map(([at, r, s], i) => crown(r, at, 421 + i, lod, { s, sprigs: 1, sprig: 0.5 })),
        crown(0.052, [0.01, 0.235, 0.01], 430, lod, { s: [1.2, 0.8, 1.15], light: [0.9, 1.14], sprigs: 0 }),
      );
    }
    case 'alder': {
      // Amieiro desramado: fuste comprido, fino e limpo, com um toco de rebrota no meio; a copa é um penacho estreito
      // de quatro tufos empilhados lá em cima.
      const top: V3 = [0.004, 0.4, 0];
      return parts(
        bole([[0, 0, 0], [-0.004, 0.13, 0.002], [0.006, 0.27, -0.002], top], 0.016, 0.0085, trunk, lod, { flare: 0.55, bark: 0.14 }),
        lod === 0 && bough([0.002, 0.17, 0], [0.018, 0.205, 0.008], 0.005, 0.003, trunk, lod, 0.002),
        bough([0.004, 0.35, 0], [-0.034, 0.4, 0.02], 0.005, 0.003, trunk, lod, 0.003),
        bough([0.004, 0.37, 0], [0.036, 0.405, -0.02], 0.005, 0.003, trunk, lod, 0.003),
        crown(0.06, [0.004, 0.47, 0], 441, lod, { s: [0.95, 1.4, 0.95], light: [0.8, 1.12], sprigs: 3, sprig: 0.5, up: 0.5 }),
        crown(0.042, [-0.036, 0.402, 0.022], 442, lod, { s: [1.05, 1, 1.05], sprigs: 1 }),
        crown(0.04, [0.04, 0.41, -0.02], 443, lod, { s: [1.05, 1, 1.05], sprigs: 1 }),
        tuft(0.034, [0.002, 0.54, 0.004], 444, lod, { s: [1, 1.1, 1], light: [0.9, 1.15] }),
      );
    }
    case 'pollard': {
      // Salgueiro-de-cabeça: tronco grosso e curto que acaba num nó (a cabeça de calos); dali saem varas eretas, cada
      // uma com um penacho de folhas na ponta, em volta de um tufo no miolo da vassoura.
      const head: V3 = [0.006, 0.135, 0];
      // As varas são curtas e abrem em leque: os penachos se tocam e fazem a vassoura redonda do salgueiro podado.
      const rods: [number, number, number][] = [[0.4, 0.07, 0.17], [1.5, 0.08, 0.14], [2.7, 0.066, 0.19], [3.8, 0.082, 0.15], [5.1, 0.07, 0.18]];
      return parts(
        bole([[0, 0, 0], [0.002, 0.07, 0.002], head], 0.036, 0.029, trunk, lod, { flare: 0.45, bark: 0.16 }),
        roots(3, 0.034, 0.07, trunk, lod, 9),
        tuft(0.042, [0.006, 0.14, 0], 450, lod, { color: trunk, s: [1.2, 0.72, 1.2], lobes: 0.3, light: [0.7, 1] }),
        crown(0.062, [0.006, 0.3, 0], 451, lod, { s: [1.15, 0.95, 1.15], light: [0.9, 1.14], sprigs: 1, sprig: 0.5 }),
        rods.map(([a, out, h], i) => {
          const tip: V3 = [0.006 + Math.cos(a) * out, 0.15 + h, Math.sin(a) * out];
          const from: V3 = [0.006 + Math.cos(a) * 0.012, 0.15, Math.sin(a) * 0.012];
          // Na versão de longe o galho não existe: uma vara de 3 lados segura o penacho.
          return [lod === 2 ? bole([from, tip], 0.0075, 0.004, trunk, lod, { flare: 0 }) : bough(from, tip, 0.0075, 0.004, trunk, lod, 0.004), tuft(0.043, [tip[0], tip[1] + 0.012, tip[2]], 452 + i, lod, { s: [1.05, 1.25, 1.05], flat: 0.15, light: [0.82, 1.14] })];
        }),
      );
    }
    case 'willow': {
      // Salgueiro-chorão: tronco inclinado que abre em dois braços e, por cima, uma cortina de ramos que cai quase até o
      // chão. A silhueta é um monte de feno, mais largo que alto e mais largo embaixo que no alto, não um chapéu: a cortina
      // nasce por cima da copa e desce abrindo, então nada se projeta para fora da franja (a copa saliente sobre uma saia
      // mais estreita lia como água-viva). No nível 2 a cortina é um cone aberto.
      const fork: V3 = [0.016, 0.11, 0.004];
      const out: Part[] = parts(
        bole([[0, 0, 0], [0.008, 0.055, 0.002], fork], 0.026, 0.019, trunk, lod, { flare: 0.55 }),
        lod === 0 && roots(3, 0.02, 0.04, trunk, lod, 22),
        bough(fork, [-0.035, 0.2, 0.025], 0.011, 0.006, trunk, lod === 0 ? 1 : lod),
        bough(fork, [0.06, 0.21, -0.02], 0.011, 0.006, trunk, lod === 0 ? 1 : lod),
        crown(0.08, [0.015, 0.226, 0], 460, lod, { s: [1.3, 0.6, 1.3], light: [0.8, 1.12], sprigs: 0 }),
      );
      const cx = 0.015;
      if (lod === 2) {
        out.push({ geo: new THREE.CylinderGeometry(0.1, 0.145, 0.205, 6, 1, true).translate(cx, 0.142, 0), color: '#fff', tint: 1, grad: [0.7, 1.05, 0.04, 0.24] });
        return out;
      }
      // A cortina são cascatas: lâminas em arco que nascem por cima da copa, cada uma num ponto da beira, se abaulam para
      // fora e caem abrindo, com a barra em ramos de comprimentos desiguais. As cascatas se sobrepõem em duas camadas (as de
      // dentro mais escuras), e o alto de cada uma fica numa altura: a copa sai irregular e a cortina, em mechas. Duas
      // cascatas acabam alto e mostram o tronco.
      const m = lod === 0 ? 10 : 6, cols = lod === 0 ? 9 : 5, half = (Math.PI / m) * 1.3;
      const r01 = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
      for (let c = 0; c < m; c++) {
        const th = (c / m) * Math.PI * 2 + 0.35 + 0.3 * r01(c, 1), inner = c % 2 === 1, win = c === 1 || c === Math.floor(m / 2) + 1;
        const rs = 0.114 * (inner ? 0.9 : 1), top = 0.252 + 0.016 * r01(c, 2), hem = win ? 0.14 : 0.04 + 0.04 * r01(c, 3);
        const rows: { r: number; y: number }[] = [{ r: rs * 0.45, y: top }, { r: rs, y: top - 0.034 }, { r: rs * 1.12, y: (top - 0.034 + hem) / 2 + 0.012 }, { r: rs * 1.25, y: hem }];
        const grid: V3[][] = rows.map((row, ri) => Array.from({ length: cols }, (_, j): V3 => {
          const u = j / (cols - 1), a = th - half + 2 * half * u, edge = (1 - 0.05 * Math.abs(u * 2 - 1)) * (ri < 2 ? 1 : j % 2 ? 1.035 : 0.95);
          const y = ri < 3 ? row.y : row.y - (j % 2 ? 0.012 + 0.028 * r01(c * 9 + j, 4) : -0.012);
          return [cx + Math.cos(a) * row.r * edge, y, Math.sin(a) * row.r * edge];
        }));
        const v: number[] = [], shd: number[] = [];
        const put = (p: V3, j: number) => { v.push(...p); shd.push((0.68 + 0.52 * THREE.MathUtils.clamp((0.26 - p[1]) / 0.2, 0, 1)) * (j % 2 ? 1 : 0.86) * (inner ? 0.84 : 1)); };
        for (let ri = 0; ri + 1 < grid.length; ri++) for (let j = 0; j + 1 < cols; j++) {
          const quad: [V3, number][][] = [[[grid[ri][j], j], [grid[ri + 1][j], j], [grid[ri + 1][j + 1], j + 1]], [[grid[ri][j], j], [grid[ri + 1][j + 1], j + 1], [grid[ri][j + 1], j + 1]]];
          for (const t of quad) {
            // Virada para fora do eixo da árvore (o material das árvores só tem a frente).
            const [a, b, d] = t.map((q) => q[0]);
            const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
            const nx = uy * wz - uz * wy, nz = ux * wy - uy * wx, mx = (a[0] + b[0] + d[0]) / 3 - cx, mz = (a[2] + b[2] + d[2]) / 3;
            const tri = nx * mx + nz * mz < 0 ? [t[0], t[2], t[1]] : t;
            for (const [p, j] of tri) put(p, j);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        g.setAttribute('shade', new THREE.Float32BufferAttribute(shd, 1));
        g.computeVertexNormals();
        out.push({ geo: g, color: '#fff', tint: 1, round: true });
      }
      return out;
    }
    case 'mango': {
      // Mangueira: domo denso, largo e escuro que desce quase ao chão, de lóbulos sobrepostos (seis em volta, um grande
      // no meio e um no alto), com o tronco só entrevisto embaixo.
      const lo: [number, number, number][] = [[0.3, 0.1, 0.075], [1.5, 0.105, 0.072], [2.6, 0.1, 0.07], [3.7, 0.105, 0.074], [4.7, 0.1, 0.07], [5.6, 0.098, 0.068]];
      return parts(
        lod < 2 && bole([[0, 0, 0], [0.004, 0.06, 0.002], [0.004, 0.11, 0]], 0.034, 0.027, trunk, lod, { flare: 0.5 }),
        crown(0.115, [0, 0.165, 0], 480, lod, { s: [1.25, 0.8, 1.25], light: [0.66, 1.06], sprigs: 1, sprig: 0.4, up: 0.4 }),
        lo.map(([a, r, rad], i) => tuft(rad, [Math.cos(a) * r, 0.1 + (i % 2) * 0.015, Math.sin(a) * r], 481 + i, lod, { s: [1.15, 0.75, 1.15], light: [0.62, 1] })),
        crown(0.08, [-0.02, 0.25, 0.02], 490, lod, { s: [1.2, 0.72, 1.15], light: [0.86, 1.12], sprigs: 1, sprig: 0.45 }),
      );
    }
    case 'elm': {
      if (foliageStudy && lod === 2) {
        const fork: V3 = [0.003, 0.19, 0];
        return parts(
          bole([[0, 0, 0], fork], 0.024, 0.019, trunk, lod, { flare: 0.6 }),
          bough([fork[0], 0.183, fork[2]], [-0.113, 0.417, 0.018], 0.014, 0.009, trunk, lod),
          bough([fork[0], 0.183, fork[2]], [0.107, 0.418, -0.014], 0.014, 0.009, trunk, lod),
          tuft(0.12, [0, 0.416, 0], 501, lod, { s: [1.74, 0.67, 1.67], flat: 0.26, broad: true, light: [0.72, 1.08] }),
          tuft(0.11, [0, 0.453, 0], 500, lod, { s: [1.19, 0.65, 1.3], flat: 0.15, light: [0.82, 1.12] }),
        );
      }
      if (baseCrowns) {
        // Olmo em vaso: fuste limpo até um terço, cinco galhos que sobem abrindo em taça, copa larga e chata no alto e,
        // na beira dela, tufos mais baixos com as pontas pendendo.
        const fork: V3 = [0.003, 0.19, 0];
        const n = 4;
        const tips = Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * Math.PI * 2 + 0.3; return [Math.cos(a) * 0.12, 0.4, Math.sin(a) * 0.12]; });
        return parts(
          bole([[0, 0, 0], [-0.004, 0.09, 0.002], fork], 0.024, 0.019, trunk, lod, { flare: 0.6 }),
          roots(3, 0.022, 0.05, trunk, lod, 16),
          tips.map((tp) => bough([fork[0], fork[1] - 0.005, fork[2]], [tp[0] * 0.95, tp[1] - 0.01, tp[2] * 0.95], 0.012, 0.006, trunk, lod, 0.012)),
          crown(0.11, [0, 0.455, 0], 500, lod, { s: [1.3, 0.5, 1.3], light: [0.82, 1.14], sprigs: 2, sprig: 0.45, up: 0.6 }),
          tips.map((_, i) => {
            const a = (i / n) * Math.PI * 2 + 0.3;
            return crown(0.058, [Math.cos(a) * 0.15, 0.385, Math.sin(a) * 0.15], 501 + i, lod, { s: [1.1, 0.78, 1.1], light: [0.7, 1.04], sprigs: 0 });
          }),
        );
      }
      // A forquilha é parte da silhueta, em especial no olmo grande da praça.
      // De longe os braços viram três hastes e dois volumes substituem os tufos.
      const fork: V3 = [0.003, 0.19, 0];
      const stem = bole([[0, 0, 0], [-0.004, 0.09, 0.002], fork], 0.024, 0.019, trunk, lod, { flare: 0.6 });
      const n = lod === 2 ? 3 : 4;
      const tips = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + 0.3;
        return [Math.cos(a), Math.sin(a)];
      });
      const reach = lod === 2 ? 0.087 : 0.122;
      const arms = tips.map(([x, z]) => bough([fork[0], 0.18, 0], [x * reach, 0.396, z * reach], 0.014, 0.009, trunk, lod === 2 ? 1 : lod));
      if (lod === 2) return parts(
        stem, arms,
        tuft(0.12, [0, 0.399, 0], 501, 1, { s: [1.62, 0.56, 1.62], flat: 0.1, light: [0.7, 1.04] }),
        tuft(0.11, [0, 0.449, 0], 500, 1, { s: [1.3, 0.66, 1.3], flat: 0.15, light: [0.82, 1.14] }),
      );
      return parts(
        stem, arms,
        roots(3, 0.022, 0.05, trunk, lod, 16),
        crown(0.11, [0, 0.443, 0], 500, lod, { s: [1.35, 0.69, 1.35], flat: 0.13, light: [0.82, 1.14], sprigs: 2, sprig: 0.45, up: 0.6 }),
        tips.map(([x, z], i) => crown(0.068, [x * 0.132, 0.394, z * 0.132], 501 + i, lod, { s: [1.1, 0.8, 1.1], light: [0.7, 1.04], sprigs: 0 })),
      );
    }
    case 'plane': {
      // Plátano podado: tronco claro e malhado que acaba num nó; quatro braços grossos em cotovelo erguem uma copa em
      // mesa, de tufos achatados lado a lado, com um tufo no meio.
      const bark = '#bdb49c', head: V3 = [0, 0.15, 0];
      const n = 4;
      const arm = (i: number) => { const a = (i / n) * Math.PI * 2 + 0.6; return { el: [Math.cos(a) * 0.07, 0.195, Math.sin(a) * 0.07] as V3, tip: [Math.cos(a) * 0.1, 0.27, Math.sin(a) * 0.1] as V3 }; };
      return parts(
        bole([[0, 0, 0], [0.003, 0.08, 0.001], head], 0.031, 0.026, bark, lod, { flare: 0.4, bark: 0.2, light: [0.84, 1.06] }),
        lod < 2 && [[0.05, 0.0285, '#8d8a72'], [0.108, 0.0272, '#9a957c']].map(([y, r, c]) => ({ geo: new THREE.CylinderGeometry(+r * 0.97, +r, 0.02, lod === 0 ? 7 : 5, 1, true).translate(0.002, +y, 0), color: c as string })),
        tuft(0.036, [0, 0.155, 0], 510, lod, { color: bark, s: [1.2, 0.7, 1.2], lobes: 0.25, small: true }),
        Array.from({ length: n }, (_, i) => {
          const { el, tip } = arm(i);
          const end: V3 = baseCrowns ? tip : [tip[0], 0.3, tip[2]];
          if (!baseCrowns && lod === 2) return bough(head, end, 0.018, 0.011, bark, 1);
          return [bough(head, el, 0.018, 0.014, bark, lod, 0.004), bough(el, end, 0.014, 0.01, bark, lod, 0.004)];
        }),
        Array.from({ length: n }, (_, i) => { const { tip } = arm(i); return crown(0.08, [tip[0], 0.3, tip[2]], 511 + i, lod, { s: [1.2, 0.52, 1.2], flat: 0.5, light: [0.74, 1.1], sprigs: 0 }); }),
        crown(0.09, [0, 0.33, 0], 520, lod, { s: [1.25, 0.5, 1.25], flat: 0.5, light: [0.84, 1.12], sprigs: 1, sprig: 0.45 }),
      );
    }
    default:
      return null;
  }
}
