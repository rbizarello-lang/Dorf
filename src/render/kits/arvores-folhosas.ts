import { baseCrowns } from '../crowns';
import * as THREE from 'three/webgpu';
import type { Part } from '../lib';
import type { TreeGeo } from '../../themes/types';
import { bole, bough, crown, parts, rnd, roots, tuft, type Col, type Lod, type V3 } from './arvore';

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
        bole([[0, 0, 0], [0.008, 0.05, 0.002], fork], 0.03, 0.023, trunk, lod, { fork: true }),
        roots(3, 0.03, 0.07, trunk, lod, 5),
        arms.map(([at, r, k]) => [bough(fork, [at[0] * 0.85, at[1] - 0.018, at[2] * 0.85], 0.018, 0.009, trunk, lod), crown(r, at, 300 + k, lod, { s: [1.15, 0.8, 1.1], sprigs: 3, sprig: 0.5 })]).flat(),
        crown(0.07, [0.0, 0.285, 0.01], 310, lod, { s: [1.15, 0.8, 1.15], light: [0.9, 1.14], sprigs: 2, sprig: 0.5 }),
      );
    }
    case 'round': {
      // Copa redonda genérica: tronco que abre cedo em três braços e cinco tufos (um maior no meio, quatro em volta, um
      // no alto), com vãos entre eles. Cabe na mesma caixa da bola de antes (raio 0,1 em y 0,21).
      const fork: V3 = [0.004, !baseCrowns && lod === 2 ? 0.205 : 0.105, 0];
      const tufts: [V3, number, V3][] = [[[-0.058, 0.185, 0.03], 0.056, [1.1, 0.85, 1.05]], [[0.062, 0.2, -0.032], 0.058, [1.05, 0.88, 1.1]], [[0.01, 0.175, 0.07], 0.046, [1.1, 0.8, 1]], [[-0.012, 0.28, -0.008], 0.05, [1.1, 0.85, 1.1]]];
      return parts(
        bole([[0, 0, 0], [0.006, 0.05, 0.002], fork], 0.026, 0.02, trunk, lod, { fork: true, flare: 0.5 }),
        roots(3, 0.026, 0.06, trunk, lod, 6),
        tufts.slice(0, 3).map(([at]) => bough(fork, [at[0] * 0.8, at[1] - 0.018, at[2] * 0.8], 0.0155, 0.008, trunk, lod)),
        bough([0.004, 0.11, 0], [-0.004, 0.235, 0], 0.014, 0.007, trunk, lod),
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
        bole(path, 0.016, 0.009, bark, lod, { fork: true, flare: 0.45, light: [0.8, 1.04], bark: 0.04 }),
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
        bole([[0, 0, 0], [0.004, 0.04, 0.002], fork], 0.026, 0.022, trunk, lod, { fork: true, flare: 0.5 }),
        roots(3, 0.024, 0.055, trunk, lod, 8),
        lobes.slice(0, 2).map(([at]) => bough(fork, [at[0] * 0.7, at[1] - 0.016, at[2] * 0.7], 0.0175, 0.009, trunk, lod, 0.006)),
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
        bole([[0, 0, 0], [-0.004, 0.13, 0.002], [0.006, 0.27, -0.002], top], 0.016, 0.0085, trunk, lod, { fork: true, flare: 0.55, bark: 0.14 }),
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
      // Salgueiro-chorão: o fuste inclinado abre em braços, e cada braço carrega um ombro de copa numa altura. De cada ombro pendem
      // mechas estreitas que se abaulam para fora e acabam em ponta, cada uma num comprimento. O que diz "chorão" são os vãos: entre
      // as mechas aparecem o escuro de dentro e o tronco. Cortina inteira em volta lia como sino, ou água-viva.
      const fork: V3 = [0.016, 0.115, 0.004];
      const domes: { at: V3; r: number; hem: number }[] = [
        { at: [0.014, 0.246, 0.002], r: 0.082, hem: 0.1 },
        { at: [-0.058, 0.228, 0.03], r: 0.05, hem: 0.045 },
        { at: [0.078, 0.24, 0.016], r: 0.05, hem: 0.06 },
        { at: [0.02, 0.205, 0.07], r: 0.044, hem: 0.035 },
        { at: [0.018, 0.216, -0.066], r: 0.046, hem: 0.05 },
      ];
      const out: Part[] = parts(
        bole([[0, 0, 0], [0.008, 0.055, 0.002], fork], 0.026, 0.019, trunk, lod, { fork: true, flare: 0.55 }),
        lod === 0 && roots(3, 0.02, 0.04, trunk, lod, 22),
        domes.slice(1).map(({ at }) => lod < 2 && bough(fork, [at[0] * 0.9, at[1] - 0.012, at[2] * 0.9], 0.011, 0.005, trunk, 1)),
        lod < 2
          ? domes.map(({ at, r }, i) => tuft(r, at, 460 + i, lod, { s: i ? [1.1, 0.62, 1.1] : [1.12, 0.66, 1.12], light: [0.72, 1.12], small: i > 0 }))
          : tuft(0.105, [0.012, 0.236, 0.004], 460, lod, { s: [1.12, 0.6, 1.1], light: [0.7, 1.12] }),
      );
      const half = [0.0082, 0.0145, 0.026][lod], tris: number[] = [], shd: number[] = [];
      const cut = lod === 0 ? [0, 0.22, 0.6, 1] : lod === 1 ? [0, 0.3, 1] : [0, 1];
      domes.forEach(({ at, r, hem }, d) => {
        const n = d === 0 ? [14, 8, 7][lod] : [10, 7, 5][lod];
        const away = Math.atan2(at[2], at[0]);
        for (let i = 0; i < n; i++) {
          // O ombro do alto solta mechas em toda a volta; os de baixo, só para fora, senão elas se cruzam no meio da copa.
          const a = d === 0 ? ((i + 0.5 * rnd(i, 71)) / n) * Math.PI * 2 : away + ((i + 0.5) / n - 0.5) * 3.9 + (rnd(i, d + 72) - 0.5) * 0.25;
          const long = rnd(i * 3 + d, 73), end = hem + 0.075 * long * long, w = half * (0.8 + 0.45 * rnd(i, d + 74)), lum = 0.84 + 0.3 * rnd(i + 5, d + 75);
          const ca = Math.cos(a), sa = Math.sin(a), y0 = at[1] + r * 0.46;
          // Eixo da mecha: sai do ombro, abaula e cai quase a prumo; a largura cresce até o meio e fecha em ponta.
          const row = (t: number): { l: V3; m: V3; r: V3; f: number } => {
            const reach = r * (0.55 + 0.72 * Math.min(1, t * 2.4) ** 0.6 + 0.12 * t), y = y0 + (end - y0) * t ** 1.45, k = w * (t < 0.6 ? 0.7 + 0.6 * t : 1.06 * (1 - (t - 0.6) / 0.4));
            const x = at[0] + ca * reach, z = at[2] + sa * reach, b = lod === 0 ? w * 0.45 : 0;
            return { l: [x - sa * k, y, z + ca * k], m: [x + ca * b, y, z + sa * b], r: [x + sa * k, y, z - ca * k], f: lum * (0.72 + 0.44 * (1 - Math.abs(t - 0.45) * 1.5)) };
          };
          // Virada para fora do eixo da mecha: o material das árvores só tem a frente.
          const face = (p: V3, q: V3, u: V3, fp: number, fq: number, fu: number) => {
            const nx = (q[1] - p[1]) * (u[2] - p[2]) - (q[2] - p[2]) * (u[1] - p[1]), nz = (q[0] - p[0]) * (u[1] - p[1]) - (q[1] - p[1]) * (u[0] - p[0]);
            if (nx * ca + nz * sa < 0) { tris.push(...p, ...u, ...q); shd.push(fp, fu, fq); } else { tris.push(...p, ...q, ...u); shd.push(fp, fq, fu); }
          };
          const strip = (a0: V3, a1: V3, b0: V3, b1: V3, f0: number, f1: number, last: boolean) => { face(a0, b0, b1, f0, f1, f1); if (!last) face(a0, b1, a1, f0, f1, f0); };
          for (let c = 0; c + 1 < cut.length; c++) {
            const p = row(cut[c]), q = row(cut[c + 1]), last = c + 2 === cut.length;
            if (last) { if (lod === 0) { face(p.l, q.m, p.m, p.f * 0.9, q.f, p.f); face(p.m, q.m, p.r, p.f, q.f, p.f * 0.9); } else face(p.l, q.m, p.r, p.f, q.f, p.f); }
            else if (lod === 0) { strip(p.l, p.m, q.l, q.m, p.f * 0.9, q.f, false); strip(p.m, p.r, q.m, q.r, p.f, q.f * 0.9, false); } else strip(p.l, p.r, q.l, q.r, p.f, q.f, false);
          }
        }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
      g.setAttribute('shade', new THREE.Float32BufferAttribute(shd, 1));
      g.computeVertexNormals();
      out.push({ geo: g, color: '#fff', tint: 1, round: true });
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
      if (lod === 2) {
        const fork: V3 = [0.003, 0.19, 0];
        return parts(
          bole([[0, 0, 0], fork], 0.024, 0.019, trunk, lod, { fork: true, flare: 0.6 }),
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
          bole([[0, 0, 0], [-0.004, 0.09, 0.002], fork], 0.024, 0.019, trunk, lod, { fork: true, flare: 0.6 }),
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
      const fork: V3 = [0.003, 0.19, 0];
      // Na vista de jogo o fuste é uma reta só: o ombro da forquilha usa os triângulos que ela poupa.
      const stem = bole(lod === 1 ? [[0, 0, 0], fork] : [[0, 0, 0], [-0.004, 0.09, 0.002], fork], 0.024, 0.019, trunk, lod, { fork: true, flare: lod === 1 ? 0.3 : 0.6 });
      const n = 4;
      const tips = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + 0.3;
        return [Math.cos(a), Math.sin(a)];
      });
      const reach = 0.122;
      const arms = tips.map(([x, z]) => bough([fork[0], 0.18, 0], [x * reach, 0.396, z * reach], 0.0155, 0.009, trunk, lod));
      return parts(
        stem, arms,
        roots(3, 0.022, 0.05, trunk, lod, 16),
        crown(0.11, [0, 0.443, 0], 500, lod, { s: [1.35, 0.69, 1.35], flat: 0.13, light: [0.82, 1.14], sprigs: 2, sprig: 0.45, up: 0.6, mid: 2 }),
        tips.map(([x, z], i) => crown(0.068, [x * 0.132, 0.394, z * 0.132], 501 + i, lod, { s: [1.1, 0.8, 1.1], light: [0.7, 1.04], sprigs: 0, mid: 1.25 })),
      );
    }
    case 'oldelm': {
      // O olmo velho do largo: o jogo o desenha com o dobro do tamanho (`Theme.squareTree`), então a folha é miúda, rente e em muito
      // maior número, para não crescer junto. O outono sobe pela taça: os lobos de baixo na cor da instância, o alto já alaranjado.
      const fork: V3 = [0.003, 0.19, 0];
      const top = '#d9641f', red = '#c8421f';
      if (lod === 2) {
        return parts(
          bole([[0, 0, 0], fork], 0.024, 0.019, trunk, lod, { fork: true, flare: 0.6 }),
          bough([fork[0], 0.183, fork[2]], [-0.113, 0.417, 0.018], 0.014, 0.009, trunk, lod),
          bough([fork[0], 0.183, fork[2]], [0.107, 0.418, -0.014], 0.014, 0.009, trunk, lod),
          // Lado a lado e desencontradas: uma massa dentro da outra lia como um alvo visto de cima.
          tuft(0.115, [-0.022, 0.405, 0.012], 501, lod, { s: [1.45, 0.68, 1.4], flat: 0.26, broad: true, light: [0.6, 1.12] }),
          tuft(0.098, [0.05, 0.45, -0.03], 500, lod, { s: [1.25, 0.72, 1.3], flat: 0.2, color: top, tint: 0.3, light: [0.74, 1.24] }),
        );
      }
      const n = 4, fine = { blunt: true, leaf: 0.85, leaves: 1.5, mid: 1.1 };
      const tips = Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * Math.PI * 2 + 0.3, r = 0.106 + (i % 2) * 0.012; return [Math.cos(a) * r, 0.392 + (i % 3) * 0.012, Math.sin(a) * r]; });
      return parts(
        bole(lod === 1 ? [[0, 0, 0], fork] : [[0, 0, 0], [-0.004, 0.09, 0.002], fork], 0.024, 0.019, trunk, lod, { fork: true, flare: lod === 1 ? 0.3 : 0.6 }),
        tips.map(([x, y, z]) => bough([fork[0], 0.18, 0], [x * 0.9, y, z * 0.9], 0.0145, 0.008, trunk, lod)),
        roots(3, 0.022, 0.05, trunk, lod, 16),
        tips.map((at, i) => tuft(0.078, at, 501 + i, lod, { ...fine, s: [1.14, 0.8, 1.14], lobes: 0.3, light: [0.6, 1.08] })),
        tuft(0.104, [0.006, 0.456, -0.004], 500, lod, { ...fine, s: [1.3, 0.7, 1.3], flat: 0.2, lobes: 0.3, color: top, tint: 0.3, light: [0.72, 1.2] }),
        lod === 0 && tuft(0.044, [-0.062, 0.515, 0.04], 507, lod, { ...fine, s: [1.15, 0.78, 1.15], color: red, tint: 0.3, light: [0.86, 1.18] }),
      );
    }
    case 'plane': {
      // Plátano podado: tronco claro e malhado que acaba num nó; quatro braços grossos em cotovelo erguem uma copa em
      // mesa, de tufos achatados lado a lado, com um tufo no meio.
      const bark = '#bdb49c', head: V3 = [0, 0.15, 0];
      const n = 4;
      const arm = (i: number) => { const a = (i / n) * Math.PI * 2 + 0.6; return { el: [Math.cos(a) * 0.07, 0.195, Math.sin(a) * 0.07] as V3, tip: [Math.cos(a) * 0.1, 0.27, Math.sin(a) * 0.1] as V3 }; };
      return parts(
        bole([[0, 0, 0], [0.003, 0.08, 0.001], head], 0.031, 0.026, bark, lod, { fork: true, flare: 0.4, bark: 0.2, light: [0.84, 1.06] }),
        lod < 2 && [[0.05, 0.0285, '#8d8a72'], [0.108, 0.0272, '#9a957c']].map(([y, r, c]) => ({ geo: new THREE.CylinderGeometry(+r * 0.97, +r, 0.02, lod === 0 ? 7 : 5, 1, true).translate(0.002, +y, 0), color: c as string })),
        tuft(0.036, [0, 0.155, 0], 510, lod, { color: bark, s: [1.2, 0.7, 1.2], lobes: 0.25, small: true, leaf: 0 }),
        Array.from({ length: n }, (_, i) => {
          const { el, tip } = arm(i);
          const end: V3 = baseCrowns ? tip : [tip[0], lod === 2 ? 0.3 : 0.312, tip[2]];
          if (!baseCrowns && lod === 2) return bough(head, end, 0.018, 0.011, bark, 1);
          return bough(head, [el, end], 0.018, 0.01, bark, lod);
        }),
        Array.from({ length: n }, (_, i) => { const { tip } = arm(i); return crown(0.08, [tip[0], 0.3, tip[2]], 511 + i, lod, { s: [1.2, 0.52, 1.2], flat: 0.5, light: [0.74, 1.1], sprigs: 0, leaves: 1.3, leaf: 0.8 }); }),
        crown(0.09, [0, 0.33, 0], 520, lod, { leaves: 1.3, leaf: 0.8, s: [1.25, 0.5, 1.25], flat: 0.5, light: [0.84, 1.12], sprigs: 1, sprig: 0.45 }),
      );
    }
    default:
      return null;
  }
}
