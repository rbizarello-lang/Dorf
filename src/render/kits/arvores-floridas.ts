import * as THREE from 'three/webgpu';
import type { Part } from '../lib';
import type { TreeGeo } from '../../themes/types';
import { sweep } from './escultura';
import { bole, bough, crown, parts, rnd, roots, tuft, type Col, type Lod, type V3 } from './arvore';

// Árvores de flor, de cor de outono e de galharia à vista em estilo de miniatura (ferramentas e contrato em arvore.ts):
// a flor e o fruto são tufos pequenos de cor própria sobre os galhos. Um `case` por espécie; espécie sem `case` devolve
// null e fica com o desenho de antes.

/**
 * Galho fino que existe nos três níveis (o `bough` de arvore.ts some no 2): serve às espécies de galharia nua, em que o
 * galho é a própria silhueta. Nível 0: 4 lados e um arco no meio; nível 1: 3 lados; nível 2: 3 lados e só a haste.
 * Com `tint` > 0 a cor da instância o tinge (a galharia nua e tingida do inverno).
 */
function stick(a: V3, b: V3, r0: number, r1: number, color: Col, lod: Lod, o: { tint?: number; sag?: number; shade?: [number, number, number, number] } = {}): Part {
  const sag = o.sag ?? 0.008;
  const pts: V3[] = lod === 0 ? [a, [(a[0] * 0.55 + b[0] * 0.45), (a[1] * 0.55 + b[1] * 0.45) + sag, (a[2] * 0.55 + b[2] * 0.45)], b] : [a, b];
  return { geo: sweep(pts, (t) => { const r = (r0 + (r1 - r0) * t) * (t > 0.99 ? 0.3 : 1); return [r, r]; }, lod === 0 ? 4 : 3, 2, [false, false]), color, tint: o.tint, grad: o.shade, round: lod === 0 };
}

/** Como o `bough`, mas existe também no nível 2 (haste reta de 3 lados): sem ele as massas ficam soltas no ar de longe. */
const arm = (a: V3, b: V3, r0: number, r1: number, color: Col, lod: Lod, sag = 0.012): Part => (lod === 2 ? stick(a, b, r0, r1, color, lod) : bough(a, b, r0, r1, color, lod, sag)!);

/** Bagas de um cacho por nível de detalhe: quantas e de que raio. Na vista de jogo e de longe, uma massa só do tamanho do cacho. */
const BERRIES = [[4, 0.0118], [1, 0.0175], [1, 0.02]] as const;

/** Cacho de bagas: uma no meio e as outras em volta, mais baixas; as de cima pegam mais luz. */
function berries(at: V3, seed: number, lod: Lod, color: string): Part[] {
  const [n, r] = BERRIES[lod];
  return Array.from({ length: n }, (_, j) => {
    const q = (j / Math.max(1, n - 1)) * 6.28 + seed, ring = j === 0 ? 0 : 0.0135, k = r * (0.9 + rnd(j, seed) * 0.25);
    const y = at[1] - (ring ? 0.006 + rnd(j + 5, seed) * 0.008 : 0);
    const g = (lod < 2 ? new THREE.IcosahedronGeometry(k, 0) : new THREE.OctahedronGeometry(k, 0)).rotateZ(0.6 + j).rotateY(j * 1.9 + seed);
    return { geo: g.translate(at[0] + Math.cos(q) * ring, y, at[2] + Math.sin(q) * ring), color, grad: [0.66, 1.24, y - k, y + k], round: true };
  });
}

export function florida(geo: TreeGeo, trunk: Col, lod: Lod): Part[] | null {
  switch (geo) {
    case 'blossom': {
      // Cerejeira: mais larga que alta. O tronco escuro é curto e abre baixo em braços quase deitados; a flor vem em nuvens
      // sobrepostas, em três alturas, com cachos que passam da beira e pendem, e o galho aparece nos vãos por baixo. A copa fica
      // abaixo da do bambu e do cedro: alta e fina, lia como pompom espetado no meio da mata. A cor da flor é a da instância.
      const fork: V3 = [-0.004, 0.078, 0.002];
      // Nuvens da saia: [centro, raio, semente]. As de fora, desiguais, fazem a silhueta; a coroa fecha o alto e se funde nelas.
      const skirt: [V3, number, number][] = [
        [[-0.1, 0.178, 0.034], 0.066, 1], [[0.098, 0.19, -0.03], 0.069, 2], [[0.036, 0.166, 0.1], 0.062, 3], [[-0.034, 0.186, -0.096], 0.063, 4],
      ];
      const pend: V3[] = [[-0.142, 0.136, 0.07], [0.148, 0.146, -0.062], [0.082, 0.132, 0.132], [-0.078, 0.14, -0.136], [-0.05, 0.14, 0.128], [0.142, 0.15, 0.048]];
      const o = { s: [1.2, 0.74, 1.2] as V3, lobes: 0.36 };
      return parts(
        bole([[0, 0, 0], [0.004, 0.012, 0], [0.012, 0.042, 0.004], fork], 0.028, 0.021, trunk, lod, { flare: 0.9 }),
        roots(2, 0.018, 0.06, trunk, lod, 7),
        skirt.map(([at, r, k]) => [arm(fork, [at[0] * 0.8, at[1] - 0.03, at[2] * 0.8], 0.015, 0.007, trunk, lod, 0.014), tuft(r, at, 400 + k, lod, { ...o, light: [0.72, 1.1] })]).flat(),
        crown(0.086, [0.004, 0.232, 0.002], 410, lod, { ...o, light: [0.86, 1.18], sprigs: 2, sprig: 0.42 }),
        // Cachos que pendem da beira, colados na saia e mais fundos na cor: a copa termina em cascata, não em bola.
        lod < 2 && pend.slice(0, lod === 0 ? 6 : 3).map((at, k) => tuft(0.034 + 0.005 * (k % 2), at, 420 + k, lod, { small: true, s: [1.15, 1, 1.15], light: [0.64, 1] })),
      );
    }
    case 'oldolive': {
      // Tronco de séculos: grosso, torcido em dois rumos e com um nó; abre em dois braços e um toco, e a copa são lóbulos
      // prateados e separados, baixos e largos, com o vão escuro entre eles.
      const bark = '#6e6156', fork: V3 = [0.006, 0.098, -0.004];
      const l: V3 = [-0.082, 0.168, 0.02], r: V3 = [0.088, 0.2, -0.022];
      return parts(
        bole([[0, 0, 0], [0.002, 0.014, 0], [0.016, 0.034, 0.008], [-0.012, 0.068, 0.002], fork], 0.036, 0.026, bark, lod, { flare: 0.9, bark: 0.24, light: [0.7, 1.05] }),
        lod === 0 && { geo: new THREE.IcosahedronGeometry(0.03, 0).scale(1.1, 0.8, 1).translate(0.018, 0.052, 0.012), color: bark, round: true },
        roots(3, 0.022, 0.08, bark, lod, 9),
        // De longe cada braço é uma haste só, da forquilha à copa (a oliveira é um terço da mata da Provença).
        lod === 2 ? [arm(fork, l, 0.019, 0.009, bark, lod), arm(fork, r, 0.019, 0.009, bark, lod)] : [
          arm(fork, [-0.038, 0.136, 0.012], 0.019, 0.013, bark, lod, 0.01), arm([-0.038, 0.136, 0.012], l, 0.013, 0.009, bark, lod, 0.01),
          arm(fork, [0.042, 0.152, -0.01], 0.019, 0.013, bark, lod, 0.01), arm([0.042, 0.152, -0.01], r, 0.013, 0.009, bark, lod, 0.01),
        ],
        lod < 2 && arm(fork, [0.002, 0.2, 0.03], 0.01, 0.006, bark, lod),
        crown(0.07, [-0.09, 0.2, 0.022], 430, lod, { s: [1.2, 0.74, 1.1], flat: 0.45, light: [0.74, 1.12], sprigs: 2, sprig: 0.5 }),
        crown(0.066, [0.098, 0.236, -0.026], 431, lod, { s: [1.15, 0.78, 1.1], flat: 0.45, light: [0.76, 1.12], sprigs: 2, sprig: 0.5 }),
        tuft(0.04, [0.004, 0.268, 0.032], 432, lod, { s: [1.15, 0.8, 1.1], light: [0.86, 1.14], small: true }),
      );
    }
    case 'ipe': {
      // Sem folha nenhuma: tronco escuro que abre em taça, cada braço se divide em dois ramos nus e na ponta de cada um
      // pesa um cachinho de flor (a cor da instância), com o galho à mostra entre os cachos e o céu por entre eles.
      const bark = '#3d3029', fork: V3 = [0.004, 0.13, 0];
      const tips: [V3, V3][] = [[[-0.1, 0.3, 0.03], [-0.052, 0.2, 0.012]], [[0.095, 0.32, -0.02], [0.05, 0.215, -0.008]], [[0.01, 0.34, 0.088], [0.006, 0.215, 0.044]], [[-0.024, 0.335, -0.09], [-0.01, 0.21, -0.045]], [[0.0, 0.41, 0.0], [0.002, 0.26, 0.0]]];
      const out: Part[] = parts(bole([[0, 0, 0], [0.01, 0.07, 0.003], fork], 0.024, 0.016, bark, lod, { flare: 0.8, bark: 0.2 }));
      tips.forEach(([t, mid], i) => {
        const r = i === 4 ? 0.054 : 0.062 - (i % 2) * 0.006;
        if (lod === 2) out.push(stick(fork, [t[0] * 0.9, t[1] - 0.028, t[2] * 0.9], 0.009, 0.005, bark, lod));
        else out.push(stick(fork, mid, 0.011, 0.008, bark, lod));
        if (lod < 2) out.push(stick(mid, [t[0] * 0.9, t[1] - 0.028, t[2] * 0.9], 0.008, 0.005, bark, lod));
        if (lod < 2 || i % 2 === 0) out.push(...crown(r, t, 70 + i, lod, { s: [1.2, 0.7, 1.2], sprigs: 1, sprig: 0.5, lobes: 0.3 }));
        else out.push(tuft(r, t, 70 + i, lod, { s: [1.2, 0.7, 1.2] }));
      });
      return out;
    }
    case 'apricot': {
      // Árvore de pomar: tronco curto e retorcido, taça aberta e as flores em bolinhas soltas pelos ramos, antes das folhas.
      const bark = '#5a4238', fork: V3 = [0.002, 0.075, 0];
      const out: Part[] = parts(bole([[0, 0, 0], [0.01, 0.04, 0.004], fork], 0.02, 0.015, bark, lod, { flare: 0.8, bark: 0.2 }), roots(2, 0.018, 0.05, bark, lod, 3));
      const n = 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.9, out0 = 0.075 + (i % 2) * 0.02, tip: V3 = [Math.cos(a) * out0, 0.17 + (i % 3) * 0.022, Math.sin(a) * out0];
        const mid: V3 = [Math.cos(a) * out0 * 0.5, 0.115 + (i % 3) * 0.01, Math.sin(a) * out0 * 0.5];
        if (lod === 2) out.push(stick(fork, tip, 0.008, 0.004, bark, lod));
        else out.push(stick(fork, mid, 0.01, 0.007, bark, lod), stick(mid, tip, 0.007, 0.004, bark, lod));
        out.push(tuft(0.046, [tip[0], tip[1] + 0.012, tip[2]], 180 + i, lod, { small: true, s: [1.15, 0.85, 1.15], light: [0.86, 1.14] }));
        // Bolinhas a mais ao longo do ramo (só de perto e na vista de jogo; de longe ficam as da ponta).
        if (lod < 2 && i < 4) out.push(tuft(0.03, [mid[0] * 1.15 + Math.cos(a + 0.5) * 0.02, mid[1] + 0.045, mid[2] * 1.15 + Math.sin(a + 0.5) * 0.02], 190 + i, lod, { small: true, light: [0.9, 1.14] }));
      }
      out.push(tuft(0.05, [0.004, 0.238, 0], 186, lod, { small: true, s: [1.15, 0.85, 1.15], light: [0.9, 1.16] }));
      return out;
    }
    case 'apple': {
      // Macieira de pomar podada em taça: tronco curto e torto, quatro galhos grossos que abrem, uma massa larga e irregular em
      // cada ponta (com tufos colados), uma no centro e um tufo baixo pendendo; as maçãs, de cor fixa, ficam na borda da copa.
      const bark = '#5b4a3f', fork: V3 = [0.004, 0.075, 0.002];
      const out: Part[] = parts(bole([[0, 0, 0], [0.01, 0.04, 0.004], fork], 0.022, 0.017, bark, lod, { flare: 0.8, bark: 0.22 }), roots(2, 0.018, 0.05, bark, lod, 3));
      const apple = (at: V3, r: number): Part => ({ geo: new THREE.OctahedronGeometry(r, 0).translate(...at), color: '#c4302b', grad: [0.85, 1.12, 0.1, 0.3], round: lod === 0 });
      for (let i = 0; i < 4; i++) {
        const a = 0.5 + i * 1.57, o = 0.1, tip: V3 = [Math.cos(a) * o, 0.16 + (i % 2) * 0.012, Math.sin(a) * o];
        out.push(arm(fork, [tip[0] * 0.8, tip[1] - 0.025, tip[2] * 0.8], 0.013, 0.008, bark, lod, 0.012));
        out.push(...crown(0.068, tip, 240 + i, lod, { s: [1.2, 0.74, 1.15], sprigs: 1, sprig: 0.5, light: [0.74, 1.1] }));
        if (lod < 2) out.push(apple([tip[0] + Math.cos(a + 0.5) * 0.08, tip[1] - 0.008, tip[2] + Math.sin(a + 0.5) * 0.08], 0.0135));
        if (lod === 0) out.push(apple([tip[0] + Math.cos(a - 0.7) * 0.062, tip[1] + 0.036, tip[2] + Math.sin(a - 0.7) * 0.062], 0.0125));
      }
      out.push(...crown(0.06, [0, 0.215, 0], 250, lod, { s: [1.2, 0.7, 1.2], sprigs: 1, sprig: 0.5, light: [0.86, 1.14] }));
      if (lod < 2) out.push(tuft(0.036, [0.04, 0.115, -0.06], 251, lod, { small: true, s: [1.2, 0.8, 1.1], light: [0.66, 1] }));
      if (lod === 2) out.push(apple([0.07, 0.17, 0.09], 0.02), apple([-0.09, 0.19, 0.0], 0.02));
      else out.push(apple([0.03, 0.2, 0.052], 0.0135));
      return out;
    }
    case 'orange': {
      // Laranjeira de quintal: tronco curto e grosso quase escondido, uma copa quase esférica e densa (verde-escura, a cor da
      // instância) com tufos colados, uma saia de lóbulos que desce perto do chão e um lóbulo no alto; as laranjas, de cor fixa, aparecem na superfície.
      const bark = '#4f3d33';
      const fruit = (at: V3, r: number): Part => ({ geo: new THREE.OctahedronGeometry(r, 0).translate(...at), color: '#ee8a1c', grad: [0.85, 1.12, 0.1, 0.25], round: lod === 0 });
      const out: Part[] = parts(lod < 2 && bole([[0, 0, 0], [0.004, 0.03, 0], [0.004, 0.065, 0]], 0.032, 0.025, bark, lod, { flare: 0.7 }), roots(3, 0.024, 0.045, bark, lod, 6));
      out.push(...crown(0.115, [0, 0.16, 0], 260, lod, { s: [1.05, 0.95, 1.05], light: [0.66, 1.08], sprigs: 2, sprig: 0.4, up: 0.3 }));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        out.push(tuft(0.07, [Math.cos(a) * 0.085, 0.098, Math.sin(a) * 0.085], 261 + i, lod, { s: [1.1, 0.8, 1.1], light: [0.62, 1] }));
        if (lod < 2 || i < 2) out.push(fruit([Math.cos(a + 0.4) * 0.15, 0.13 + (i % 2) * 0.05, Math.sin(a + 0.4) * 0.15], lod === 2 ? 0.022 : 0.0165));
      }
      out.push(...crown(0.065, [0.01, 0.24, 0], 270, lod, { s: [1.15, 0.78, 1.15], light: [0.88, 1.12], sprigs: 2, sprig: 0.45 }));
      if (lod === 0) out.push(fruit([0.07, 0.22, 0.07], 0.0155), fruit([-0.06, 0.24, -0.05], 0.015));
      return out;
    }
    case 'momiji': {
      // Mais larga que alta: o tronco abre cedo e segura bandejas de folhas finas e horizontais, cada uma com uma
      // segunda camada menor no alto e um pedaço de galho vazando entre elas.
      const fork: V3 = [-0.008, 0.075, 0.004];
      const trays: [V3, number, number][] = [[[-0.07, 0.15, 0.024], 0.095, 21], [[0.065, 0.185, -0.03], 0.092, 22], [[-0.01, 0.238, 0.01], 0.075, 23]];
      const out: Part[] = parts(bole([[0, 0, 0], [-0.004, 0.04, 0.002], fork], 0.022, 0.015, trunk, lod, { flare: 0.7 }), roots(2, 0.02, 0.05, trunk, lod, 4));
      out.push(...parts(arm(fork, [-0.07, 0.13, 0.02], 0.012, 0.007, trunk, lod), arm(fork, [0.06, 0.155, -0.024], 0.012, 0.007, trunk, lod), arm(fork, [-0.012, 0.2, 0.006], 0.01, 0.006, trunk, lod, 0.01)));
      for (const [at, r, k] of trays) {
        out.push(tuft(r, at, k, lod, { s: [1.3, 0.26, 1.15], flat: 0.6, lobes: 0.2, light: [0.74, 1.1] }));
        if (lod < 2) out.push(tuft(r * 0.52, [at[0] + r * 0.28, at[1] + 0.022, at[2] - r * 0.18], k + 40, lod, { small: true, s: [1.3, 0.34, 1.15], flat: 0.5, light: [0.86, 1.16] }));
      }
      return out;
    }
    case 'sugarmaple': {
      // O outono sobe pela copa oval e cheia: a base ainda amarela (a cor da instância) e o alto já vermelho (cor fixa,
      // pouco tingida), cada massa com tufos menores colados; o tronco abre em dois galhos que se perdem na copa.
      const fork: V3 = [0.002, 0.13, 0];
      return parts(
        bole([[0, 0, 0], [0.006, 0.07, 0.002], fork], 0.026, 0.018, trunk, lod, { flare: 0.8 }),
        roots(3, 0.024, 0.06, trunk, lod, 6),
        arm(fork, [-0.05, 0.19, 0.016], 0.012, 0.007, trunk, lod), arm(fork, [0.048, 0.2, -0.016], 0.012, 0.007, trunk, lod),
        crown(0.105, [0, 0.245, 0], 161, lod, { s: [1, 1.14, 1], sprigs: 4, sprig: 0.42, up: 0.1 }),
        crown(0.082, [0.006, 0.318, 0.004], 162, lod, { s: [1.1, 0.95, 1.1], color: '#d8452c', tint: 0.3, sprigs: 3, sprig: 0.45, light: [0.84, 1.14] }),
        tuft(0.05, [-0.07, 0.29, 0.03], 163, lod, { small: true, s: [1.1, 0.8, 1.1], color: '#e2702c', tint: 0.3 }),
      );
    }
    case 'tortuosa': {
      // Casca grossa e escura; o tronco muda de rumo duas vezes (zigue-zague), abre em três galhos retorcidos e a copa é
      // pouca, em tufos pequenos e soltos, com muito galho à vista e o céu passando por entre eles.
      const bark = '#43352c', k1: V3 = [0.03, 0.072, 0.006], k2: V3 = [-0.014, 0.135, -0.01];
      return parts(
        bole([[0, 0, 0], [0.002, 0.014, 0], [0.014, 0.035, 0.004], k1, [0.01, 0.105, -0.004], k2], 0.032, 0.02, bark, lod, { flare: 0.8, bark: 0.3, light: [0.7, 1.05] }),
        roots(3, 0.02, 0.07, bark, lod, 8),
        lod === 0 && { geo: new THREE.IcosahedronGeometry(0.02, 0).scale(1.1, 0.8, 1).translate(0.044, 0.07, 0.01), color: bark, round: true },
        arm(k2, [-0.05, 0.168, 0.01], 0.014, 0.01, bark, lod, 0.012), arm([-0.05, 0.168, 0.01], [-0.093, 0.19, 0.026], 0.01, 0.006, bark, lod, 0.01),
        arm(k2, [0.034, 0.18, -0.02], 0.014, 0.01, bark, lod, 0.012), arm([0.034, 0.18, -0.02], [0.07, 0.206, -0.034], 0.01, 0.006, bark, lod, 0.01),
        arm(k2, [-0.008, 0.2, 0.014], 0.011, 0.007, bark, lod, 0.01), arm([-0.008, 0.2, 0.014], [-0.006, 0.245, 0.034], 0.008, 0.005, bark, lod),
        tuft(0.06, [-0.098, 0.208, 0.026], 31, lod, { s: [1.25, 0.55, 1.1], flat: 0.5, lobes: 0.3, light: [0.76, 1.1] }),
        tuft(0.064, [0.072, 0.226, -0.034], 32, lod, { s: [1.2, 0.55, 1.15], flat: 0.5, lobes: 0.3, light: [0.76, 1.1] }),
        tuft(0.05, [-0.006, 0.266, 0.034], 33, lod, { s: [1.15, 0.6, 1.1], flat: 0.5, lobes: 0.3, light: [0.8, 1.12] }),
      );
    }
    case 'openpoplar': {
      // Alto e estreito como o álamo de Lombardia, mas a copa é de tufos soltos, alternados, com o tronco claro à vista
      // entre eles (e um talo ligando cada tufo ao tronco).
      const bark = '#b5ad9c';
      const out: Part[] = parts(bole([[0, 0, 0], [0.003, 0.17, 0.002], [0.004, 0.34, -0.002], [0.004, 0.5, 0]], 0.019, 0.006, bark, lod, { flare: 0.6, bark: 0.14, light: [0.8, 1.08] }));
      const tufts: [number, number, number, number][] = [[0.19, 0.05, 0.034, 0.4], [0.27, 0.062, -0.04, 2.9], [0.35, 0.066, 0.036, 5.0], [0.44, 0.06, -0.024, 1.6], [0.525, 0.044, 0.006, 0]];
      tufts.forEach(([y, r, off, a], i) => {
        const at: V3 = [Math.cos(a) * off, y, Math.sin(a) * off];
        if (lod < 2 && off > 0.02) out.push(stick([0.004, y - 0.03, 0], [at[0] * 0.8, y - 0.005, at[2] * 0.8], 0.007, 0.004, bark, lod));
        const o = { s: [1, 1.35, 1] as V3, light: [0.76 + i * 0.03, 1.06 + i * 0.02] as [number, number] };
        if (lod === 0 && i % 2 === 0) out.push(...crown(r, at, 170 + i, lod, { ...o, sprigs: 1, sprig: 0.5 })); else out.push(tuft(r, at, 170 + i, lod, o));
      });
      return out;
    }
    case 'tamarisk': {
      // Moita alta, sem tronco: varas finas e escuras que saem do pé em leque e arqueiam; embaixo a folhagem plumosa é
      // verde-acinzentada (cor fixa) e a ponta de cada vara é a pluma de flor, que leva a cor da instância.
      const leaf = '#7c9166', woodc = '#5e4c42';
      const n = 7, out: Part[] = [];
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + 0.2, lean = 0.2 + (i % 3) * 0.17, h = 0.19 + (i % 4) * 0.022, c = Math.cos(a), s = Math.sin(a);
        const at = (t: number, k = 1): V3 => { const d = Math.sin(lean) * h * t * t * 1.15 * k; return [c * d, h * t * Math.cos(lean * 0.6) * k, s * d]; };
        if (lod < 2) out.push(stick(at(0.02), at(0.5), 0.006, 0.004, woodc, lod, { sag: 0 }), stick(at(0.5), at(0.92), 0.004, 0.003, woodc, lod, { sag: 0 }));
        const lp = at(0.45);
        if (lod < 2 || i < 3) out.push(tuft(0.02, [lp[0], lp[1] + h * 0.04, lp[2]], 100 + i, lod, { small: true, color: leaf, s: [1, 3, 1], flat: 0.1, light: [0.72, 1.05] }));
        const pp = at(0.9);
        out.push(tuft(0.018, [pp[0], pp[1] + h * 0.04, pp[2]], 120 + i, lod, { small: true, s: [1, 3.2, 1], flat: 0.1, light: [0.9, 1.14] }));
      }
      return out;
    }
    case 'rowan': {
      // Galharia nua e tingida (o arroxeado do inverno) que sobe e arqueia; cada ramo tem um galhinho e, pendurado na
      // ponta, um cacho de bagas vermelhas (cor fixa), a única cor quente da mata nevada.
      const bark = '#6a5a52', berry = '#cc3527';
      const out: Part[] = parts(bole([[0, 0, 0], [0.006, 0.06, 0.001], [0.004, 0.12, 0]], 0.016, 0.011, bark, lod, { flare: 0.7 }));
      const n = lod === 2 ? 5 : 6;
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + 0.5, out0 = 0.07 + (i % 3) * 0.018, top = 0.25 + (i % 2) * 0.05, c = Math.cos(a), s = Math.sin(a);
        const y0 = 0.11 + (i % 3) * 0.02, tip: V3 = [0.004 + c * out0, top, s * out0];
        const mid: V3 = [0.004 + c * out0 * 0.4, (y0 + top) / 2 + 0.01, s * out0 * 0.4];
        const g: [number, number, number, number] = [0.8, 1.1, 0.1, 0.3];
        if (lod === 2) out.push(stick([0.004, y0, 0], tip, 0.007, 0.003, '#fff', lod, { tint: 1, shade: g }));
        else out.push(stick([0.004, y0, 0], mid, 0.008, 0.006, '#fff', lod, { tint: 1, shade: g }), stick(mid, tip, 0.006, 0.003, '#fff', lod, { tint: 1, shade: g }));
        if (lod < 2) out.push(stick(mid, [mid[0] + c * 0.03 - s * 0.022, mid[1] + 0.06, mid[2] + s * 0.03 + c * 0.022], 0.004, 0.0025, '#fff', lod, { tint: 1, shade: g }));
        // O cacho pende da ponta em guarda-chuva, como o da sorveira: bagas miúdas e redondas, e não poucas e grandes (liam como cubos).
        const bp: V3 = [tip[0] + c * 0.012, tip[1] - 0.012, tip[2] + s * 0.012];
        out.push(...berries(bp, i, lod, berry));
      }
      return out;
    }
    case 'birchbare': {
      // Sem folhas: o tronco branco, riscado de escuro, e uma vassoura de ramos finos e tingidos, cada um com um raminho.
      const white = '#ece8e0', dark = '#3a3430';
      const out: Part[] = parts(bole([[0, 0, 0], [0.003, 0.11, 0.001], [0.005, 0.22, 0]], 0.0165, 0.009, white, lod, { flare: 0.5, bark: 0.04, light: [0.86, 1.04] }));
      if (lod === 0) for (const [y, w] of [[0.05, 0.0155], [0.1, 0.0135], [0.16, 0.011]] as [number, number][]) out.push({ geo: new THREE.CylinderGeometry(w, w + 0.0006, 0.007, 5, 1, true).translate(0.0015 + y * 0.012, y, 0), color: dark });
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + 0.3, lean = 0.16 + (i % 3) * 0.17, h = 0.2 - (i % 3) * 0.03, y0 = 0.14 + (i % 4) * 0.022, c = Math.cos(a), s = Math.sin(a);
        const at = (t: number): V3 => [0.004 + c * Math.sin(lean) * h * t, y0 + Math.cos(lean) * h * t, s * Math.sin(lean) * h * t];
        const g: [number, number, number, number] = [0.8, 1.15, 0.14, 0.38];
        out.push(stick([0.004, y0, 0], at(1), 0.0075, 0.0035, '#fff', lod, { tint: 1, shade: g, sag: 0.004 }));
        if (lod < 2 && i % 2 === 0) { const b = at(0.55); out.push(stick(b, [b[0] + c * 0.05 - s * 0.03, b[1] + 0.07, b[2] + s * 0.05 + c * 0.03], 0.004, 0.002, '#fff', lod, { tint: 1, shade: g, sag: 0.002 })); }
      }
      return out;
    }
    default:
      return null;
  }
}
