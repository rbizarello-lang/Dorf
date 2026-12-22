import { baseCrowns } from '../crowns';
import * as THREE from 'three/webgpu';
import type { Part } from '../lib';
import { tuft } from './arvore';
import { foliageStudy } from '../boardClarity';

// Árvores-assinatura dos temas (estudo da vegetação, docs/propostas/vegetacao/). Cada tema tinha a mata montada com as
// mesmas formas genéricas (conífera de três saias, copa redonda, álamo em coluna) e só a cor mudava; aqui ficam as
// espécies que identificam o lugar pela SILHUETA. Arquivo à parte, como os kits de tema: lib.ts só chama `floraParts`
// num `case` e junta as partes com o `kit()` dele. Só importa o TIPO de lib.ts (sem ciclo de módulos).
//
// Contrato das partes, como nas árvores de lib.ts: `color: '#fff', tint: 1` é a folhagem (a cor da instância a tinge,
// e o `softCanopy` arredonda a luz dela); o resto (tronco, galho, casca) tem cor fixa. O pé fica na origem. A medida
// de referência é a conífera de lib.ts, com 0,47 de altura. `far` é a versão leve de longe (`Lib.farGeo`): as mesmas
// massas com octaedros e cones de 3 lados, sem tronco onde a copa o esconde.

export type FloraGeo =
  | 'pollard' // salgueiro de talhadia alta (knotwilg): tronco curto e grosso, cabeça nodosa e vassoura de varas (valas da Holanda)
  | 'alder' // amieiro desramado de alameda: fuste alto, fino e quase nu, com um penacho no alto (a alameda de Hobbema)
  | 'doum' // palmeira-dum: tronco que se bifurca em Y, cada ponta com uma bola de leques (o Nilo)
  | 'sugi' // cedro-japonês: fuste avermelhado e chama escura muito alta e estreita (alamedas de santuário)
  | 'momiji' // bordo japonês: baixo e largo, em camadas horizontais
  | 'buriti' // buriti: poste claro com uma bola de leques e saia de folhas secas (veredas)
  | 'tortuosa' // árvore torta do cerrado: tronco escuro em zigue-zague, copas pequenas e ralas com os galhos à vista
  | 'scots' // pinheiro-silvestre: tronco nu e alaranjado, copa em nuvens chatas só no alto
  | 'birchbare' // bétula sem folhas: tronco branco e vassoura de ramos finos (o inverno)
  | 'larch' // lariço: andares rasos e separados, com o tronco à vista entre eles (copa clara e rala)
  | 'arolla' // pinheiro-cembro: coluna densa e escura de topo arredondado, com mais de uma ponta (limite das árvores)
  // Onda 2 do estudo: as florações e as árvores que faltavam, e as dos temas novos.
  | 'ipe' // ipê em flor, sem folhas: galhos escuros abertos em taça e cachos de cor na ponta de cada um (a seca do cerrado)
  | 'mango' // mangueira: tronco curto e grosso sob uma cúpula larga, densa e baixa, que quase toca o chão (o quintal de Minas)
  | 'rowan' // sorveira no inverno: ramos finos e nus, com cachos de bagas vermelhas pendurados na ponta
  | 'akamatsu' // pinheiro-vermelho do Japão: tronco avermelhado em S, inclinado, com a copa em bandejas soltas
  | 'tamarisk' // tamargueira: moita alta de varas arqueadas, cada uma com uma pluma (a margem do Nilo)
  | 'plane' // plátano podado em candelabro: tronco claro e malhado, braços grossos e a copa em mesa (a praça da Provença)
  | 'aleppo' // pinheiro-de-alepo: tronco torto e deitado pelo vento, copa clara amontoada de um lado só
  | 'oldolive' // oliveira velha: tronco grosso e retorcido que se abre em dois, com dois lóbulos de copa prateada
  | 'elm' // olmo-americano: fuste limpo que se abre em vaso e segura um guarda-chuva largo, de pontas caídas
  | 'whitepine' // pinheiro-branco: mastro reto com bandejas horizontais desencontradas e o topo torto
  | 'sugarmaple' // bordo-açucareiro no outono: copa oval cheia, amarela embaixo e vermelha em cima
  | 'openpoplar' // choupo de copa aberta: alto e estreito, mas em tufos soltos com o tronco à vista (não a coluna fechada)
  | 'apricot' // damasqueiro em flor: árvore de pomar, baixa, em taça, com as flores em pipoca nos ramos
  | 'apple' // macieira de pomar: baixa, tronco curto e torto que abre em taça podada, copa larga em tufos e maçãs vermelhas
  | 'orange'; // laranjeira de quintal: tronco curto, copa quase esférica, densa e escura que desce ao chão, com laranjas

/** Todas as formas deste arquivo: o teste monta cada uma, esteja ou não na mata de um tema. */
export const FLORA_GEOS: readonly FloraGeo[] = ['pollard', 'alder', 'doum', 'sugi', 'momiji', 'buriti', 'tortuosa', 'scots', 'birchbare', 'larch', 'arolla', 'ipe', 'mango', 'rowan', 'akamatsu', 'tamarisk', 'plane', 'aleppo', 'oldolive', 'elm', 'whitepine', 'sugarmaple', 'openpoplar', 'apricot', 'apple', 'orange'];

type V3 = [number, number, number];
type Col = THREE.ColorRepresentation;
type Grad = [number, number, number, number];

/** Tronco ou galho de seção redonda entre dois pontos, mais fino na ponta. */
function limb(a: V3, b: V3, r0: number, r1: number, seg = 5) {
  const va = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(va);
  const g = new THREE.CylinderGeometry(r1, r0, dir.length(), seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  return g.translate(a[0] + dir.x / 2, a[1] + dir.y / 2, a[2] + dir.z / 2);
}

/** Mesma posição, mesmo deslocamento (a malha não abre frestas): a copa deixa de ser um sólido regular. */
function jitter(geo: THREE.BufferGeometry, amount: number, seed: number) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position as THREE.BufferAttribute;
  const h = (x: number, y: number, z: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed) * 43758.5453;
    return s - Math.floor(s) - 0.5;
  };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    pos.setXYZ(i, x + h(x, y, z) * amount, y + h(y, z, x) * amount * 0.6, z + h(z, x, y) * amount);
  }
  return g;
}

export function floraParts(geo: FloraGeo, trunk: Col, far: boolean): Part[] {
  /** Massa de copa: icosaedro de perto, octaedro de longe, achatado ou esticado e posto no lugar. */
  const blob = (r: number, s: V3, at: V3, seed: number, grad?: Grad): Part => ({
    geo: (far ? new THREE.OctahedronGeometry(r, 0) : jitter(new THREE.IcosahedronGeometry(r, 0), r * 0.2, seed)).scale(...s).translate(...at),
    color: '#fff',
    tint: 1,
    grad,
  });
  /** Saia ou ponta de copa: cone aberto embaixo. */
  const skirt = (r: number, h: number, y: number, seg = 5, grad?: Grad, x = 0, z = 0): Part => ({
    geo: new THREE.ConeGeometry(r, h, far ? 3 : seg, 1, true).translate(x, y + h / 2, z),
    color: '#fff',
    tint: 1,
    grad,
  });
  const wood = (a: V3, b: V3, r0: number, r1: number, color: Col = trunk, grad?: Grad): Part => ({ geo: limb(a, b, r0, r1, far ? 3 : 5), color, grad });

  switch (geo) {
    case 'pollard': {
      // O tronco é metade da árvore: grosso, curto e um pouco torto, com a "cabeça" de calos de onde saem as varas.
      const parts: Part[] = [wood([0, 0, 0], [0.006, 0.13, 0], 0.036, 0.03, trunk, [0.8, 1.05, 0, 0.13])];
      if (!far) parts.push({ geo: jitter(new THREE.IcosahedronGeometry(0.042, 0), 0.01, 3).scale(1.15, 0.7, 1.15).translate(0.006, 0.135, 0), color: trunk });
      // A vassoura: uma touca baixa de folhagem e as varas eretas furando por cima dela.
      parts.push(blob(0.088, [1.2, 0.62, 1.2], [0.006, 0.205, 0], 41, [0.78, 1.08, 0.15, 0.3]));
      const n = far ? 3 : 7;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.4, lean = 0.3 + (i % 3) * 0.12, h = 0.15 + (i % 2) * 0.035;
        const g = new THREE.ConeGeometry(0.02, h, 3, 1, true).translate(0, h / 2, 0).rotateZ(-lean).rotateY(a).translate(0.006 + Math.cos(a) * 0.035, 0.17, -Math.sin(a) * 0.035);
        parts.push({ geo: g, color: '#fff', tint: 1, grad: [0.85, 1.12, 0.17, 0.34] });
      }
      return parts;
    }
    case 'alder': {
      // Desramado para lenha: o fuste sobe limpo, quase sem rebrota, e a copa é só o penacho do alto (a alameda de Hobbema).
      const parts: Part[] = [wood([0, 0, 0], [0.004, 0.4, 0], 0.015, 0.008, trunk, [0.8, 1.05, 0, 0.4])];
      if (!far) {
        // Um tufo só de rebrota no fuste: com três a árvore lia como espeto, e o que a pintura mostra é a vara nua.
        parts.push(blob(0.024, [1.25, 0.85, 1.25], [0.016, 0.2, 0.006], 5));
      }
      parts.push(blob(0.078, [1, 1.35, 1], [0.004, 0.455, 0], 8, [0.8, 1.1, 0.35, 0.56]));
      if (!far) parts.push(blob(0.05, [1.05, 1, 1.05], [-0.036, 0.39, 0.022], 9), blob(0.042, [1.05, 1, 1.05], [0.04, 0.4, -0.02], 7));
      return parts;
    }
    case 'doum': {
      // Bifurca em Y e um dos braços bifurca de novo: três cabeças de leque em alturas diferentes.
      const base: V3 = [0.004, 0.15, 0], heads: V3[] = [[-0.085, 0.36, 0.02], [0.05, 0.3, -0.03], [0.1, 0.4, 0.04]], knee: V3 = [0.055, 0.25, -0.004];
      const parts: Part[] = [wood([0, 0, 0], base, 0.026, 0.02, trunk, [0.8, 1.05, 0, 0.15]), wood(base, heads[0], 0.018, 0.012), wood(base, knee, 0.018, 0.015), wood(knee, heads[1], 0.013, 0.01), wood(knee, heads[2], 0.014, 0.011)];
      heads.forEach(([x, y, z], k) => {
        parts.push({ geo: new THREE.OctahedronGeometry(0.046, 0).scale(1.15, 0.8, 1.15).translate(x, y + 0.012, z), color: '#fff', tint: 1, grad: [0.8, 1.1, y - 0.03, y + 0.06] });
        if (far) return;
        // Leques duros, em todas as direções (a copa da dum é uma bola, não a pluma caída da tamareira).
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + k * 0.7, up = i % 2 ? 0.25 : -0.35;
          const leaf = new THREE.ConeGeometry(0.03, 0.1, 3, 1).scale(1, 1, 0.35).rotateZ(-Math.PI / 2 + up).translate(0.07, 0.012 + up * 0.06, 0).rotateY(a).translate(x, y, z);
          parts.push({ geo: leaf, color: '#fff', tint: 1 });
        }
      });
      return parts;
    }
    case 'sugi': {
      // A chama: o fuste nu embaixo, um ombro curto e a ponta comprida. É a árvore mais alta do jogo (0,62).
      const bark = '#8a5238';
      return [
        ...(far ? [] : [wood([0, 0, 0], [0, 0.16, 0], 0.02, 0.014, bark, [0.8, 1.05, 0, 0.16])]),
        { geo: new THREE.CylinderGeometry(0.068, 0.042, 0.1, far ? 3 : 6, 1, true).translate(0, 0.17, 0), color: '#fff', tint: 1, grad: [0.72, 0.9, 0.12, 0.62] },
        skirt(0.068, 0.4, 0.22, 6, [0.82, 1.08, 0.12, 0.62]),
      ];
    }
    case 'momiji': {
      // Mais larga que alta: o tronco abre cedo e segura camadas horizontais que se sobrepõem.
      const parts: Part[] = [];
      if (!far) parts.push(wood([0, 0, 0], [-0.008, 0.07, 0.004], 0.02, 0.014, trunk), wood([-0.008, 0.07, 0.004], [-0.07, 0.14, 0.02], 0.012, 0.007), wood([-0.008, 0.07, 0.004], [0.06, 0.16, -0.024], 0.012, 0.007));
      parts.push(blob(0.095, [1.3, 0.3, 1.15], [-0.07, 0.15, 0.024], 21, [0.74, 1.1, 0.12, 0.2]));
      parts.push(blob(0.092, [1.3, 0.3, 1.15], [0.065, 0.185, -0.03], 22, [0.76, 1.1, 0.15, 0.23]));
      parts.push(blob(0.075, [1.25, 0.34, 1.1], [-0.01, 0.235, 0.01], 23, [0.82, 1.12, 0.2, 0.27]));
      return parts;
    }
    case 'buriti': {
      const top = 0.42;
      const parts: Part[] = [wood([0, 0, 0], [0, top, 0], 0.018, 0.013, '#a39a8a', [0.8, 1.05, 0, top])];
      // Saia de folhas secas pendurada sob a copa.
      if (!far) parts.push({ geo: new THREE.ConeGeometry(0.03, 0.08, 5, 1, true).rotateX(Math.PI).translate(0, top - 0.035, 0), color: '#8a6a3c' });
      parts.push({ geo: new THREE.OctahedronGeometry(0.06, 0).scale(1.2, 0.95, 1.2).translate(0, top + 0.03, 0), color: '#fff', tint: 1, grad: [0.78, 1.1, top - 0.03, top + 0.1] });
      if (far) return parts;
      // Leques em roda, um anel para cima e outro caído: de longe é uma bola no alto de um poste.
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2, up = i % 2 ? 0.55 : -0.3;
        const fan = new THREE.OctahedronGeometry(0.05, 0).scale(1, 0.14, 0.72).translate(0.085, 0, 0).rotateZ(up).rotateY(a).translate(0, top + 0.03, 0);
        parts.push({ geo: fan, color: '#fff', tint: 1 });
      }
      return parts;
    }
    case 'tortuosa': {
      // Casca grossa e escura; o tronco muda de rumo duas vezes e abre em dois galhos, com a folhagem em tufos soltos.
      const bark = '#43352c', k1: V3 = [0.028, 0.07, 0.006], k2: V3 = [-0.012, 0.135, -0.01];
      const parts: Part[] = [wood([0, 0, 0], k1, 0.026, 0.021, bark), wood(k1, k2, 0.021, 0.017, bark)];
      if (!far) parts.push(wood(k2, [-0.085, 0.19, 0.022], 0.014, 0.008, bark), wood(k2, [0.06, 0.2, -0.03], 0.014, 0.008, bark), wood(k2, [-0.004, 0.24, 0.03], 0.012, 0.007, bark));
      parts.push(blob(0.068, [1.25, 0.55, 1.1], [-0.095, 0.205, 0.026], 31, [0.76, 1.1, 0.17, 0.25]));
      parts.push(blob(0.074, [1.2, 0.55, 1.15], [0.07, 0.22, -0.034], 32, [0.76, 1.1, 0.18, 0.27]));
      parts.push(blob(0.056, [1.15, 0.6, 1.1], [-0.006, 0.265, 0.034], 33, [0.8, 1.12, 0.23, 0.3]));
      return parts;
    }
    case 'scots': {
      // Dois terços de tronco nu: cinza embaixo, alaranjado em cima (a casca fina do alto), e a copa em nuvens chatas.
      const mid: V3 = [0.01, 0.15, 0], top: V3 = [-0.006, 0.37, 0.004];
      const parts: Part[] = [wood([0, 0, 0], mid, 0.02, 0.016, '#6b584c', [0.85, 1.05, 0, 0.15]), wood(mid, top, 0.016, 0.011, '#c9783f')];
      if (!far) parts.push(wood([0.004, 0.24, 0.002], [0.07, 0.3, 0.02], 0.008, 0.005, '#c9783f'), wood([0.002, 0.2, 0], [-0.04, 0.215, -0.012], 0.006, 0.003, '#6b584c'));
      parts.push(blob(0.09, [1.3, 0.42, 1.15], [-0.012, 0.4, 0.006], 51, [0.74, 1.1, 0.36, 0.44]));
      parts.push(blob(0.062, [1.25, 0.45, 1.1], [0.078, 0.325, 0.024], 52, [0.74, 1.08, 0.3, 0.36]));
      parts.push(blob(0.056, [1.15, 0.5, 1.05], [-0.03, 0.455, -0.012], 53, [0.85, 1.12, 0.43, 0.49]));
      return parts;
    }
    case 'birchbare': {
      // Sem folhas: o tronco branco com as marcas escuras e a vassoura de ramos finos. A cor da instância tinge os ramos.
      const parts: Part[] = [wood([0, 0, 0], [0.004, 0.22, 0], 0.014, 0.009, '#ece8e0')];
      if (!far) {
        parts.push({ geo: new THREE.CylinderGeometry(0.0145, 0.0145, 0.008, 5, 1, true).translate(0.001, 0.05, 0), color: '#3a3430' });
        parts.push({ geo: new THREE.CylinderGeometry(0.0125, 0.0125, 0.008, 5, 1, true).translate(0.002, 0.12, 0), color: '#3a3430' });
      }
      const n = far ? 4 : 9;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.3, lean = 0.16 + (i % 3) * 0.17, h = 0.2 - (i % 3) * 0.03, y0 = 0.14 + (i % 4) * 0.022;
        const g = new THREE.ConeGeometry(far ? 0.014 : 0.0085, h, 3, 1, true).translate(0, h / 2, 0).rotateZ(-lean).rotateY(a).translate(0.003, y0, 0);
        parts.push({ geo: g, color: '#fff', tint: 1, grad: [0.8, 1.15, 0.14, 0.38] });
      }
      return parts;
    }
    case 'larch': {
      // Andares rasos com o tronco à vista entre eles: a copa deixa passar a luz (a conífera de lib.ts tem 3 saias altas e fechadas).
      const parts: Part[] = [wood([0, 0, 0], [0, 0.46, 0], 0.016, 0.005, trunk, [0.8, 1.05, 0, 0.46])];
      const tiers: [number, number, number][] = [[0.1, 0.095, 0.075], [0.19, 0.08, 0.07], [0.275, 0.064, 0.065], [0.355, 0.046, 0.06]];
      tiers.forEach(([y, r, h], i) => {
        if (far && i % 2) return;
        parts.push({ geo: new THREE.ConeGeometry(r, far ? h * 1.6 : h, far ? 3 : 6, 1, true).rotateY(i * 0.5).translate(i % 2 ? 0.004 : -0.004, y + h / 2, 0), color: '#fff', tint: 1, grad: [0.82 + i * 0.04, 1.02 + i * 0.03, y, y + h] });
      });
      parts.push(skirt(0.022, 0.085, 0.42, 4, [0.95, 1.12, 0.42, 0.5]));
      return parts;
    }
    case 'arolla':
      // Coluna larga e fechada desde o pé, com o topo arredondado e mais de uma ponta (o vento quebra a guia).
      return [
        ...(far ? [] : [wood([0, 0, 0], [0, 0.08, 0], 0.026, 0.022, trunk)]),
        blob(0.082, [0.95, 1.75, 0.95], [0, 0.2, 0], 61, [0.72, 1.02, 0.06, 0.4]),
        blob(0.052, [0.9, 1.5, 0.9], [0.034, 0.345, 0.012], 62, [0.85, 1.08, 0.26, 0.43]),
        blob(0.046, [0.9, 1.45, 0.9], [-0.036, 0.315, -0.018], 63, [0.82, 1.06, 0.24, 0.39]),
      ];
    case 'ipe': {
      // Sem folha nenhuma: o que se vê é a galharia escura em taça e, na ponta de cada galho, um cacho de flor.
      const bark = '#3d3029', fork: V3 = [0.004, 0.13, 0];
      const tips: V3[] = [[-0.1, 0.3, 0.03], [0.095, 0.32, -0.02], [0.01, 0.36, 0.085], [-0.02, 0.34, -0.09], [0.0, 0.41, 0.0]];
      const parts: Part[] = [wood([0, 0, 0], fork, 0.022, 0.017, bark)];
      tips.forEach((t, i) => {
        if (!far || i < 2) parts.push(wood(fork, [t[0] * 0.92, t[1] - 0.03, t[2] * 0.92], 0.012, 0.006, bark));
        if (far && i > 2) return;
        const r = i === 4 ? 0.056 : 0.064 - (i % 2) * 0.006;
        parts.push(blob(far ? r * 1.25 : r, [1.2, 0.72, 1.2], t, 70 + i, [0.86, 1.14, t[1] - 0.04, t[1] + 0.04]));
      });
      return parts;
    }
    case 'mango': {
      // A copa é mais larga que alta e desce quase ao chão: de longe é um monte escuro e redondo, com o tronco escondido.
      const parts: Part[] = [];
      if (!far) parts.push(wood([0, 0, 0], [0.004, 0.1, 0], 0.034, 0.028, trunk));
      parts.push(blob(0.15, [1.2, 0.74, 1.2], [0, 0.155, 0], 81, [0.66, 1.06, 0.05, 0.27]));
      if (!far) {
        parts.push(blob(0.085, [1.15, 0.7, 1.1], [0.12, 0.115, 0.03], 82, [0.66, 1, 0.06, 0.18]));
        parts.push(blob(0.08, [1.1, 0.7, 1.15], [-0.11, 0.12, -0.05], 83, [0.66, 1, 0.06, 0.18]));
      }
      parts.push(blob(0.09, [1.15, 0.7, 1.15], [-0.02, 0.25, 0.02], 84, [0.9, 1.12, 0.2, 0.31]));
      return parts;
    }
    case 'rowan': {
      // Ramos nus que sobem e arqueiam; o cacho de bagas pende da ponta e é a única cor quente da mata nevada.
      const bark = '#6a5a52', berry = '#c2362c';
      const parts: Part[] = [wood([0, 0, 0], [0.004, 0.12, 0], 0.013, 0.01, bark)];
      const n = far ? 3 : 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.5, out = 0.07 + (i % 3) * 0.018, top = 0.25 + (i % 2) * 0.05;
        const tip: V3 = [0.004 + Math.cos(a) * out, top, Math.sin(a) * out];
        // Os ramos levam a cor da instância (o arroxeado da galharia de inverno); a baga é cor fixa.
        parts.push({ geo: limb([0.004, 0.11 + (i % 3) * 0.02, 0], tip, 0.007, 0.003, 3), color: '#fff', tint: 1, grad: [0.8, 1.1, 0.1, 0.3] });
        parts.push({ geo: (far ? new THREE.OctahedronGeometry(0.032, 0) : jitter(new THREE.IcosahedronGeometry(0.025, 0), 0.006, 60 + i)).scale(1.2, 0.85, 1.2).translate(tip[0] + Math.cos(a) * 0.014, tip[1] - 0.014, tip[2] + Math.sin(a) * 0.014), color: berry, grad: [0.8, 1.12, 0.2, 0.32] });
      }
      return parts;
    }
    case 'akamatsu': {
      // O tronco faz um S e pende para um lado; cada braço segura uma bandeja de agulhas, em alturas e tamanhos desiguais.
      const bark = '#9a5a3e', k1: V3 = [0.05, 0.13, 0.01], k2: V3 = [0.012, 0.25, -0.006], top: V3 = [0.075, 0.35, 0.012];
      const parts: Part[] = [wood([0, 0, 0], k1, 0.022, 0.018, bark, [0.8, 1.05, 0, 0.13]), wood(k1, k2, 0.018, 0.014, bark), wood(k2, top, 0.014, 0.009, bark)];
      if (!far) parts.push(wood(k2, [-0.075, 0.27, 0.02], 0.009, 0.005, bark), wood(k1, [0.13, 0.19, -0.02], 0.008, 0.004, bark));
      parts.push(blob(0.092, [1.3, 0.34, 1.15], [0.085, 0.37, 0.014], 91, [0.72, 1.1, 0.34, 0.4]));
      parts.push(blob(0.07, [1.25, 0.36, 1.1], [-0.085, 0.285, 0.024], 92, [0.72, 1.08, 0.26, 0.31]));
      parts.push(blob(0.052, [1.25, 0.4, 1.1], [0.14, 0.205, -0.022], 93, [0.72, 1.06, 0.18, 0.23]));
      return parts;
    }
    case 'tamarisk': {
      // Moita alta, sem tronco: varas finas que saem do pé em leque e arqueiam; o pé é verde-acinzentado (cor fixa) e a ponta
      // de cada vara é a pluma de flor, que leva a cor da instância.
      const parts: Part[] = [];
      const n = far ? 4 : 7;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.2 + (i % 2) * 0.25, lean = 0.2 + (i % 3) * 0.17, h = 0.19 + (i % 4) * 0.022;
        const place = (g: THREE.BufferGeometry) => g.rotateZ(-lean).rotateY(a);
        const leaf = jitter(new THREE.OctahedronGeometry(far ? 0.024 : 0.022, 0), far ? 0 : 0.005, 100 + i).scale(1, 3.2, 1).translate(0, h * 0.42, 0);
        parts.push({ geo: place(leaf), color: '#7c9166', grad: [0.72, 1.05, 0.02, 0.16] });
        const plume = (far ? new THREE.OctahedronGeometry(0.02, 0) : jitter(new THREE.IcosahedronGeometry(0.016, 0), 0.004, 120 + i)).scale(1, 3.4, 1).translate(0, h * 0.86, 0);
        parts.push({ geo: place(plume), color: '#fff', tint: 1, grad: [0.9, 1.14, 0.12, 0.25] });
      }
      return parts;
    }
    case 'plane': {
      // Podado todo ano: o tronco claro e malhado acaba num nó, de onde sobem braços grossos; a copa fecha por cima em mesa.
      const bark = '#bdb49c', head: V3 = [0, 0.15, 0];
      const parts: Part[] = [wood([0, 0, 0], head, 0.03, 0.026, bark, [0.82, 1.06, 0, 0.15])];
      if (!far) {
        // As placas de casca que se soltam: duas manchas mais escuras no fuste.
        parts.push({ geo: new THREE.CylinderGeometry(0.0285, 0.0295, 0.022, 5, 1, true).translate(0, 0.05, 0), color: '#8d8a72' });
        parts.push({ geo: new THREE.CylinderGeometry(0.0275, 0.028, 0.018, 5, 1, true).translate(0, 0.108, 0), color: '#9a957c' });
      }
      const n = far ? 3 : 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.6, elbow: V3 = [Math.cos(a) * 0.075, 0.19, Math.sin(a) * 0.075], tip: V3 = [Math.cos(a) * 0.1, 0.27, Math.sin(a) * 0.1];
        const end: V3 = baseCrowns ? tip : [tip[0], 0.3, tip[2]];
        if (far) {
          if (!baseCrowns) parts.push(wood(head, end, 0.018, 0.01, bark));
        }
        else parts.push(wood(head, elbow, 0.018, 0.014, bark), wood(elbow, end, 0.014, 0.01, bark));
        parts.push(blob(0.082, [1.15, 0.52, 1.15], [tip[0], 0.3, tip[2]], 110 + i, [0.74, 1.08, 0.26, 0.34]));
      }
      parts.push(blob(0.09, [1.2, 0.5, 1.2], [0, 0.325, 0], 115, [0.82, 1.1, 0.29, 0.37]));
      return parts;
    }
    case 'aleppo': {
      // O vento deita o tronco, e a copa se amontoa do lado de lá, em bolas claras e desiguais (não a mesa do pinheiro-manso).
      const bark = '#8f8072', k1: V3 = [0.04, 0.13, 0.008], k2: V3 = [0.1, 0.25, 0.0];
      const parts: Part[] = [wood([0, 0, 0], k1, 0.021, 0.017, bark, [0.8, 1.05, 0, 0.13]), wood(k1, k2, 0.017, 0.011, bark)];
      if (!far) parts.push(wood(k1, [-0.03, 0.22, -0.01], 0.009, 0.005, bark));
      parts.push(blob(0.088, [1.15, 0.82, 1.1], [0.115, 0.31, 0.004], 121, [0.72, 1.1, 0.25, 0.38]));
      parts.push(blob(0.062, [1.1, 0.85, 1.1], [0.03, 0.33, 0.03], 122, [0.76, 1.1, 0.28, 0.38]));
      parts.push(blob(0.05, [1.1, 0.8, 1.05], [-0.04, 0.25, -0.014], 123, [0.74, 1.06, 0.21, 0.29]));
      if (!far) parts.push(blob(0.052, [1.1, 0.85, 1.1], [0.17, 0.25, -0.02], 124, [0.72, 1.04, 0.21, 0.29]));
      return parts;
    }
    case 'oldolive': {
      // Tronco de séculos: curto, grosso e torcido, abre em dois braços; a copa são dois lóbulos baixos, com o vão entre eles.
      const bark = '#6e6156', fork: V3 = [0.012, 0.075, 0.004];
      const parts: Part[] = [wood([0, 0, 0], fork, 0.036, 0.028, bark)];
      if (!far) {
        parts.push({ geo: jitter(new THREE.IcosahedronGeometry(0.034, 0), 0.01, 7).scale(1.1, 0.75, 1.05).translate(0.006, 0.04, 0), color: bark });
        parts.push(wood(fork, [-0.075, 0.15, 0.016], 0.02, 0.012, bark), wood(fork, [0.082, 0.185, -0.02], 0.019, 0.011, bark));
      }
      parts.push(blob(0.07, [1.15, 0.85, 1.1], [-0.088, 0.19, 0.02], 131, [0.74, 1.1, 0.13, 0.25]));
      parts.push(blob(0.066, [1.1, 0.9, 1.1], [0.094, 0.23, -0.026], 132, [0.76, 1.1, 0.17, 0.29]));
      if (!far) parts.push(blob(0.042, [1.1, 0.8, 1.1], [0.012, 0.275, 0.03], 133, [0.84, 1.12, 0.24, 0.31]));
      return parts;
    }
    case 'elm': {
      // O vaso: fuste limpo até um terço, galhos que sobem abrindo, e a copa larga lá em cima, com as pontas pendendo.
      const fork: V3 = [0, 0.19, 0];
      const parts: Part[] = [wood([0, 0, 0], fork, 0.024, 0.02, trunk, [0.8, 1.05, 0, 0.19])];
      if (far && !baseCrowns) parts.push(wood(fork, [0, 0.435, 0], 0.013, 0.008));
      const n = far ? 3 : 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.3, tip: V3 = [Math.cos(a) * 0.12, 0.4, Math.sin(a) * 0.12];
        if (!far || !baseCrowns) parts.push(wood(fork, tip, 0.012, 0.006));
        // As pontas caídas: um lóbulo mais baixo na beira do guarda-chuva.
        parts.push(blob(far ? 0.075 : 0.062, [1.1, 0.8, 1.1], [Math.cos(a) * 0.15, 0.385, Math.sin(a) * 0.15], 140 + i, [0.7, 1.02, 0.33, 0.43]));
      }
      if (baseCrowns) parts.push(blob(0.125, [1.3, 0.46, 1.3], [0, 0.45, 0], 146, [0.82, 1.12, 0.4, 0.5]));
      else parts.push(blob(0.125, [1.3, 0.62, 1.3], [0, 0.435, 0], 146, [0.82, 1.12, 0.4, 0.5]));
      return parts;
    }
    case 'whitepine': {
      // Bandejas horizontais em alturas desencontradas, com o mastro à vista entre elas, e o topo virado pelo vento.
      const parts: Part[] = [wood([0, 0, 0], [0.004, 0.52, 0], 0.02, 0.006, '#5c4a40', [0.8, 1.05, 0, 0.52])];
      const tiers: [number, number, number, number][] = [[0.17, 0.115, 0.03, 0.6], [0.25, 0.1, -0.03, 2.2], [0.33, 0.085, 0.026, 4.1], [0.41, 0.066, -0.022, 5.6], [0.48, 0.05, 0.02, 1.2]];
      tiers.forEach(([y, r, off, a], i) => {
        if (far && i % 2) return;
        parts.push(blob(r, [1.25, far ? 0.34 : 0.22, 0.95], [Math.cos(a) * Math.abs(off), y, Math.sin(a) * Math.abs(off)], 150 + i, [0.74 + i * 0.03, 1.04 + i * 0.02, y - 0.02, y + 0.02]));
      });
      parts.push({ geo: new THREE.ConeGeometry(0.026, 0.09, far ? 3 : 4, 1, true).translate(0, 0.045, 0).rotateZ(-0.3).translate(0.006, 0.5, 0), color: '#fff', tint: 1, grad: [0.95, 1.12, 0.5, 0.59] });
      return parts;
    }
    case 'sugarmaple': {
      // O outono sobe pela copa: a base ainda amarela (a cor da instância) e o alto já vermelho (cor fixa, pouco tingida).
      const parts: Part[] = [];
      if (!far) parts.push(wood([0, 0, 0], [0, 0.12, 0], 0.022, 0.017, trunk));
      parts.push(blob(0.108, [1.02, 1.2, 1.02], [0, 0.24, 0], 161, [0.8, 1.08, 0.12, 0.36]));
      parts.push({ geo: (far ? new THREE.OctahedronGeometry(0.086, 0) : jitter(new THREE.IcosahedronGeometry(0.082, 0), 0.016, 162)).scale(1.12, 0.95, 1.12).translate(0.006, 0.315, 0.004), color: '#d8452c', tint: 0.3 });
      if (!far) parts.push({ geo: jitter(new THREE.IcosahedronGeometry(0.05, 0), 0.01, 163).scale(1.1, 0.8, 1.1).translate(-0.07, 0.29, 0.03), color: '#e2702c', tint: 0.3 });
      return parts;
    }
    case 'openpoplar': {
      // Alto e estreito como o álamo de Lombardia, mas a copa é de tufos soltos, alternados, com o tronco claro entre eles.
      const bark = '#b5ad9c';
      const parts: Part[] = [wood([0, 0, 0], [0.004, 0.5, 0], 0.018, 0.006, bark, [0.8, 1.05, 0, 0.5])];
      const tufts: [number, number, number, number][] = [[0.19, 0.05, 0.034, 0.4], [0.27, 0.062, -0.04, 2.9], [0.35, 0.066, 0.036, 5.0], [0.44, 0.06, -0.024, 1.6], [0.525, 0.044, 0.006, 0]];
      tufts.forEach(([y, r, off, a], i) => {
        if (far && (i === 0 || i === 3)) return;
        parts.push(blob(far ? r * 1.2 : r, [1, 1.35, 1], [Math.cos(a) * off, y, Math.sin(a) * off], 170 + i, [0.76 + i * 0.03, 1.06 + i * 0.02, y - 0.06, y + 0.07]));
      });
      return parts;
    }
    case 'apricot': {
      // Árvore de pomar: tronco curto, taça aberta e as flores em bolinhas soltas pelos ramos, antes das folhas.
      const bark = '#5a4238', fork: V3 = [0, 0.07, 0];
      const parts: Part[] = [wood([0, 0, 0], fork, 0.018, 0.015, bark)];
      const n = far ? 3 : 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.9, out = 0.075 + (i % 2) * 0.02, tip: V3 = [Math.cos(a) * out, 0.17 + (i % 3) * 0.022, Math.sin(a) * out];
        if (!far) parts.push(wood(fork, tip, 0.009, 0.004, bark));
        parts.push(blob(far ? 0.06 : 0.044, [1.15, 0.85, 1.15], [tip[0], tip[1] + 0.012, tip[2]], 180 + i, [0.86, 1.12, 0.14, 0.24]));
      }
      parts.push(blob(0.05, [1.15, 0.85, 1.15], [0.004, 0.235, 0], 186, [0.9, 1.14, 0.2, 0.28]));
      return parts;
    }
    case 'apple': {
      // Pomar podado em taça: tronco curto e torto, quatro galhos grossos que abrem, uma massa de folhas em cada ponta e as
      // maçãs (cor fixa, vermelhas) salpicadas na borda da copa.
      const bark = '#5b4a3f', fork: V3 = [0.004, 0.075, 0.002];
      const parts: Part[] = [wood([0, 0, 0], [0.012, 0.035, 0.004], 0.03, 0.026, bark), wood([0.012, 0.035, 0.004], fork, 0.026, 0.02, bark)];
      const fruit = (at: V3, r: number): Part => ({ geo: new THREE.OctahedronGeometry(r, 0).translate(...at), color: '#c4302b', grad: [0.85, 1.12, 0.1, 0.3] });
      for (let i = 0; i < 4; i++) {
        const a = 0.5 + i * 1.57, out = 0.1, tip: V3 = [Math.cos(a) * out, 0.16 + (i % 2) * 0.012, Math.sin(a) * out];
        if (!far) parts.push(wood(fork, [tip[0] * 0.8, tip[1] - 0.025, tip[2] * 0.8], 0.012, 0.008, bark));
        parts.push(blob(far ? 0.085 : 0.068, [1.2, 0.74, 1.15], tip, 200 + i, [0.74, 1.1, 0.12, 0.24]));
        if (!far) parts.push(fruit([tip[0] + Math.cos(a + 0.5) * 0.075, tip[1] - 0.008, tip[2] + Math.sin(a + 0.5) * 0.075], 0.013), fruit([tip[0] + Math.cos(a - 0.7) * 0.06, tip[1] + 0.034, tip[2] + Math.sin(a - 0.7) * 0.06], 0.012));
      }
      parts.push(blob(far ? 0.075 : 0.06, [1.2, 0.7, 1.2], [0, 0.215, 0], 210, [0.86, 1.12, 0.18, 0.26]));
      if (!far) parts.push(fruit([0.03, 0.2, 0.05], 0.013));
      return parts;
    }
    case 'orange': {
      // Copa quase esférica e densa, que desce perto do chão: uma massa grande, uma saia de lóbulos em volta e um no alto;
      // as laranjas (cor fixa) aparecem na superfície.
      const bark = '#4f3d33';
      const parts: Part[] = [];
      if (!far) parts.push(wood([0, 0, 0], [0.004, 0.065, 0], 0.03, 0.024, bark));
      parts.push(blob(0.115, [1.05, 0.95, 1.05], [0, 0.16, 0], 220, [0.66, 1.08, 0.06, 0.27]));
      for (let i = 0; i < (far ? 3 : 5); i++) {
        const a = (i / (far ? 3 : 5)) * Math.PI * 2 + 0.4;
        parts.push(blob(far ? 0.085 : 0.07, [1.1, 0.8, 1.1], [Math.cos(a) * 0.085, 0.095, Math.sin(a) * 0.085], 221 + i, [0.62, 1, 0.05, 0.16]));
        if (!far) parts.push({ geo: new THREE.OctahedronGeometry(0.016, 0).translate(Math.cos(a + 0.4) * 0.15, 0.13 + (i % 2) * 0.05, Math.sin(a + 0.4) * 0.15), color: '#ee8a1c', grad: [0.85, 1.12, 0.1, 0.25] });
      }
      parts.push(blob(far ? 0.075 : 0.065, [1.15, 0.78, 1.15], [0.01, 0.24, 0], 230, [0.88, 1.12, 0.2, 0.3]));
      return parts;
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Sub-bosque (onda 3 do estudo): arbusto, capim, flor, planta de margem e planta d'água com forma por tema
// (`Theme.undergrowth`). As chaves dos lotes não mudam (`bush`, `grass`, `flower`, `reed`, `lily`): trocar a forma não
// custa draw call. O valor padrão de cada lugar (`round`, `tuft`, `dot`, `reed`, `lily`) é a forma de sempre, de lib.ts.

export type BushGeo =
  | 'round' // a bola de sempre
  | 'cushion' // almofada rasteira e larga (urze, zimbro anão, a garrigue)
  | 'tufts' // dois ou três montinhos altos e irregulares com raminhos de fora: a moita sob a neve que ainda lê como planta (zimbro do Inverno)
  | 'bloom' // moita baixa coberta de flores na cor de `bushAccent` (alpenrose, azaleia)
  | 'thorn' // moita de espinhos, aberta em estrela (o mato seco da beira do deserto e da estepe)
  | 'sumac' // hastes eretas, cada uma com um tufo de folhas e uma espiga na cor de `bushAccent` (sumagre)
  | 'rosette'; // caule curto e escuro com uma roseta de folhas duras no alto (canela-de-ema)
export type GrassGeo =
  | 'tuft' // o tufo de sempre
  | 'tussock' // touceira alta, de folhas que arqueiam (capim do cerrado, da estepe)
  | 'fern' // roseta baixa de frondes deitadas (o chão da mata de cedros)
  | 'straw'; // poucas hastes secas e finas, de pé (o que sobra acima da neve)
export type FlowerGeo =
  | 'dot' // uma flor por haste, como sempre
  | 'carpet' // várias cabeças miúdas rentes ao chão: lê como mancha de cor (pasto florido, prado de feno)
  | 'stalk'; // haste alta com uma coroa de pétalas finas (lírio-aranha, sempre-viva)
export type ReedGeo =
  | 'reed' // o junco de sempre
  | 'cattail' // taboa: folhas em fita e espigas escuras em charuto
  | 'papyrus' // papiro: caule nu e alto com um penacho em estrela
  | 'dry'; // caniço seco, cor de palha (a margem no inverno)
export type LilyGeo =
  | 'lily' // a folha redonda com um botão, de sempre
  | 'lotus'; // lótus: a folha e uma flor aberta, erguida acima dela, na cor de `lilyFlower`

/** Triângulos soltos, um a cada três pontos. */
function flat(...pts: V3[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts.flat()), 3));
  return g;
}

/** Folha em pipa que sai de `from`, sobe `h`, pende `lean` na direção `ang` e fecha em ponta (2 triângulos). */
function frond(h: number, w: number, lean: number, ang: number, droop = 0, from: V3 = [0, 0, 0]) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const P = (side: number, t: number, dy = 0): V3 => [from[0] + c * lean * t - s * side, from[1] + h * t + dy, from[2] + s * lean * t + c * side];
  const base = P(0, 0), l = P(-w, 0.6), r = P(w, 0.6), tip = P(0, 1, -droop);
  return flat(base, r, l, l, r, tip);
}

const LEAF: Col = '#557f3e';

/** Raio de partida do tufo de arbusto: com ele o `tuft` da vista de jogo tem 20 faces (abaixo disso, 8), e a massa é encolhida depois. */
const BUD_R = 0.062;

/**
 * Um tufo de moita (05/12/2026, pedido do Roger: "melhorar definição e detalhes" dos arbustos, que liam como gemas facetadas): a
 * massa de espuma das árvores de miniatura (`tuft`, lóbulos de ruído, fundo dos vãos mais escuro, normais suaves) no tamanho de um
 * arbusto. De perto, 20 faces; de longe (`far`), 8, no mesmo lugar e do mesmo tamanho.
 */
function bud(r: number, at: V3, seed: number, far: boolean, s: V3 = [1, 1, 1], flat = 0.45): Part {
  // Base mais fechada, topo iluminado e transição curta até o chão.
  const p = tuft(BUD_R, [0, 0, 0], seed, far ? 2 : 1, { s, lobes: 0.3, flat: foliageStudy ? flat * 0.46 : flat, light: foliageStudy ? [0.54, 1.14] : [0.7, 1.12] });
  p.geo.scale(r / BUD_R, r / BUD_R, r / BUD_R).translate(at[0], at[1], at[2]);
  return p;
}

/** Raminho miúdo que fura a massa (só de perto): três lados, na cor da folhagem um pouco mais escura no pé. */
const sprig = (x: number, z: number, y: number, len: number, lean: number, ang: number): Part => ({
  geo: new THREE.ConeGeometry(0.005, len, 3, 1).translate(0, len / 2, 0).rotateZ(lean).rotateY(ang).translate(x, y, z),
  color: '#fff',
  tint: 1,
  grad: [0.62, 0.95, y, y + len],
});

/** `?arbustos=base`: as moitas de antes dos tufos (a gema de 20 faces, a almofada e a moita florida de uma massa só), para capturas antes e depois. */
let BUSH_BASE = false;
export function setBushBase(on: boolean) {
  BUSH_BASE = on;
}

/** As moitas de antes (`?arbustos=base`); null = a bola de sempre, em lib.ts. */
function bushBefore(geo: BushGeo | undefined, far: boolean, accent: Col): Part[] | null {
  const mound = (r: number, s: V3, at: V3, seed: number, grad: Grad): Part => ({ geo: (far ? new THREE.OctahedronGeometry(r, 0) : jitter(new THREE.IcosahedronGeometry(r, 0), r * 0.2, seed)).scale(...s).translate(...at), color: '#fff', tint: 1, grad });
  if (geo === 'cushion' || geo === 'tufts') {
    const parts = [mound(0.05, [1.5, 0.46, 1.3], [0, 0.016, 0], 201, [0.74, 1.1, 0, 0.04])];
    if (!far) parts.push({ geo: new THREE.OctahedronGeometry(0.034, 0).scale(1.35, 0.5, 1.2).translate(0.05, 0.013, 0.032), color: '#fff', tint: 1, grad: [0.74, 1.06, 0, 0.03] });
    return parts;
  }
  if (geo === 'bloom') {
    const parts = [mound(0.05, [1.15, 0.78, 1.15], [0, 0.03, 0], 211, [0.72, 1.04, 0, 0.07])];
    if (far) parts.push({ geo: new THREE.OctahedronGeometry(0.032, 0).scale(1.2, 0.34, 1.2).translate(0, 0.066, 0), color: accent });
    else
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.5, d = i ? 0.034 : 0;
        parts.push({ geo: new THREE.TetrahedronGeometry(0.015, 0).rotateY(i).translate(Math.cos(a) * d, i ? 0.058 : 0.072, Math.sin(a) * d), color: accent });
      }
    return parts;
  }
  return null;
}

type BushLobe = [radius: number, center: V3, scale: V3, yaw: number];

function bushMass(lobes: BushLobe[], seed: number, far: boolean): Part[] {
  return lobes.flatMap(([r, at, s, yaw], i) => {
    const grad: Grad = [0.52, 1.05, at[1] - r * s[1], at[1] + r * s[1]];
    if (far) {
      const p = tuft(BUD_R, [0, 0, 0], seed + i * 17, 2, {
        s, flat: 0.14, lobes: 0.25, light: [0.52, 1.01],
      });
      p.geo.scale(r / BUD_R, r / BUD_R, r / BUD_R).rotateY(yaw).translate(...at);
      return [p];
    }
    // Anéis deslocados quebram a linha regular sem abrir juntas entre as faces.
    const geo = new THREE.SphereGeometry(r, 7, 4);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v);
      const a = Math.atan2(z, x);
      const j = 1 + 0.16 * Math.sin(a * 3 + y / r * 2.7 + seed + i)
        + 0.09 * Math.cos(a * 5 + y / r * 3.3 + yaw);
      const upper = Math.max(0, y / r);
      pos.setXYZ(v, x * j + upper * r * 0.16, y + Math.hypot(x, z) * (j - 1) * 0.38, z * j);
    }
    geo.scale(...s).rotateY(yaw).translate(...at);
    const collar: V3 = [at[0], at[1] + r * s[1] * 0.51, at[2]];
    return [
      { geo, color: '#fff', tint: 1, grad },
      ...bushRosette(collar, 4, r * Math.max(s[0], s[2]) * 1.07, r * 0.16, r * 0.25, yaw + i * 0.73),
    ];
  });
}

function bushShoot(from: V3, to: V3, radius: number, tint = 0): Part {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const direction = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
  const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
  return {
    geo: new THREE.ConeGeometry(radius, length, 3, 1, true)
      .translate(0, length / 2, 0).applyQuaternion(rotation).translate(...from),
    color: tint ? '#fff' : '#62503a', tint,
    grad: [0.58, 0.96, from[1], to[1]],
  };
}

/** Folha dobrada em torno da nervura, com a ponta curvada para baixo. */
function bushLeaf(at: V3, a: number, length: number, width: number, rise: number, shade = 1): Part {
  const c = Math.cos(a), s = Math.sin(a);
  const point = (t: number, w: number, y: number): V3 =>
    [at[0] + c * length * t - s * w, at[1] + rise * t + y, at[2] + s * length * t + c * w];
  const center = point(0.47, 0, width * 0.56);
  const left = point(0.40, -width, -width * 0.17);
  const right = point(0.53, width * 0.85, -width * 0.27);
  const tip = point(1, width * 0.20, -width * 0.66);
  return {
    geo: flat(at, right, center, at, center, left, center, right, tip, left, center, tip),
    color: '#fff', tint: 1,
    grad: [shade * 0.70, shade * 1.12, at[1] - width, at[1] + rise + width],
  };
}

function bushRosette(at: V3, count: number, length: number, width: number, rise: number, yaw: number): Part[] {
  return Array.from({ length: count }, (_, i) =>
    bushLeaf(at, yaw + i * 2.39996, length * (0.73 + (i % 4) * 0.12), width, rise * (0.72 + (i % 3) * 0.23), 0.86 + (i % 4) * 0.09));
}

function studySumac(far: boolean, accent: Col): Part[] {
  const tops: V3[] = [[-0.029, 0.042, 0.012], [0.018, 0.071, -0.014], [0.037, 0.054, 0.022]];
  return tops.flatMap((top, i) => {
    const root: V3 = [0.002, -0.008, 0];
    const knee: V3 = [top[0] * 0.42, top[1] * 0.51, top[2] * 0.69];
    const fruit: V3 = [top[0] * 1.06, top[1] + 0.007, top[2] * 1.04];
    const head = (radius: number, height: number, at: V3, sides: number): Part => ({
      geo: new THREE.ConeGeometry(radius, height, sides, 1, true).rotateZ(i === 1 ? -0.16 : 0.29).translate(...at),
      color: accent, grad: [0.61, 1.04, top[1], top[1] + 0.04],
    });
    if (far) {
      const a = 0.7 + i * 2.3;
      return [
        bushShoot(root, top, 0.005),
        { geo: frond(0.007, 0.013, 0.035, a, 0.014, top), color: '#fff', tint: 1 },
        head(0.01, 0.037, [fruit[0], fruit[1] + 0.015, fruit[2]], 3),
      ];
    }
    const parts = [
      { geo: limb(root, knee, 0.0047, 0.0035, 3), color: '#62503a' },
      { geo: limb(knee, fruit, 0.0035, 0.0022, 3), color: '#72553d' },
      head(0.008, 0.033, [fruit[0], fruit[1] + 0.014, fruit[2]], 5),
    ];
    // Bagas sobrepostas e cada vez menores, presas ao mesmo eixo do cacho.
    for (let j = 0; j < 6; j++) {
      const a = j * 2.39996 + i;
      const spread = 0.007 * (1 - j * 0.088);
      const at: V3 = [fruit[0] + Math.cos(a) * spread, fruit[1] + 0.004 + j * 0.0037, fruit[2] + Math.sin(a) * spread];
      parts.push({ geo: new THREE.TetrahedronGeometry(0.0055 - j * 0.00040).rotateY(a).translate(...at), color: accent, grad: [0.72, 1.1, fruit[1], fruit[1] + 0.031] });
    }
    // Duas folhas compostas, com folíolos opostos e um terminal.
    for (let j = 0; j < 2; j++) {
      const a = 0.65 + i * 2.32 + j * 2.66;
      const base: V3 = j === 0 ? top : [(top[0] + knee[0]) / 2, (top[1] + knee[1]) / 2, (top[2] + knee[2]) / 2];
      const along = (t: number): V3 => [base[0] + Math.cos(a) * 0.033 * t, base[1] + 0.006 * t, base[2] + Math.sin(a) * 0.033 * t];
      parts.push(bushShoot(base, along(1), 0.0016, 1));
      for (const t of [0.29, 0.62]) {
        parts.push(bushLeaf(along(t), a - 0.91, 0.017 - t * 0.004, 0.0031, 0.004));
        parts.push(bushLeaf(along(t + 0.055), a + 1.03, 0.017 - t * 0.004, 0.0034, 0.0035, 0.91));
      }
      parts.push(bushLeaf(along(0.85), a, 0.012, 0.0032, 0.002));
    }
    return parts;
  });
}
export function bushStudy(geo: BushGeo | undefined, far: boolean, accent: Col): Part[] | null {
  const parts = bushShape(geo, far, accent);
  // A linha do morro varia entre as malhas de perto e de longe. Prolonga
  // apenas a saia e as raízes, sem baixar as pontas nem deslocar as flores.
  for (const { geo: shape } of parts ?? []) {
    const p = shape.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < 0.014) p.setY(i, y - Math.min(0.018, (0.014 - y) * 0.9));
    }
  }
  return parts;
}

function bushShape(geo: BushGeo | undefined, far: boolean, accent: Col): Part[] | null {
  switch (geo) {
    case undefined:
    case 'round':
      return bushMass([
        [0.041, [-0.011, 0.032, -0.009], [1.05, 1.04, 0.95], 0.48],
        [0.031, [0.027, 0.021, 0.013], [1.25, 0.86, 0.83], -0.56],
        [0.024, [-0.038, 0.015, 0.016], [1.2, 0.78, 0.87], 0.69],
        [0.022, [0.002, 0.013, -0.037], [0.97, 0.8, 1.21], 0.32],
      ], 301, far);
    case 'tufts': {
      // A massa mais alta termina num ombro só. Os tufos de baixo atravessam a linha da neve.
      const parts = bushMass([
        [0.037, [-0.01, 0.027, -0.011], [1.11, 1.03, 0.92], 0.68],
        [0.027, [0.027, 0.019, 0.011], [1.23, 0.82, 0.84], -0.54],
        [0.023, [-0.032, 0.014, 0.022], [1.18, 0.78, 0.84], 0.76],
      ], 221, far);
      const roots: [V3, V3][] = [
        [[-0.01, -0.012, -0.006], [-0.023, 0.041, -0.021]],
        [[0.016, -0.011, 0.011], [0.048, 0.041, 0.02]],
        [[-0.022, -0.013, 0.018], [-0.047, 0.029, 0.035]],
      ];
      roots.forEach(([root, tip], i) => {
        parts.push(bushShoot(root, tip, 0.0061));
        if (!far) parts.push(...bushRosette(tip, 4, 0.019, 0.0025, 0.007, i * 1.4));
      });
      return parts;
    }
    case 'cushion':
      return bushMass([
        [0.039, [-0.01, 0.015, -0.006], [1.38, 0.55, 0.96], 0.53],
        [0.026, [0.035, 0.011, 0.018], [1.27, 0.56, 0.92], -0.65],
        [0.025, [-0.035, 0.01, 0.026], [1.22, 0.54, 0.89], 0.75],
      ], 201, far);
    case 'bloom': {
      const parts = bushMass([
        [0.039, [-0.012, 0.025, 0.006], [1.19, 0.86, 1.02], 0.33],
        [0.028, [0.027, 0.022, -0.014], [1.12, 0.83, 0.93], -0.51],
      ], 211, far);
      const heads: V3[] = [[-0.014, 0.058, 0.005], [0.026, 0.044, -0.014], [-0.033, 0.048, 0.027], [0.012, 0.051, 0.021], [-0.029, 0.054, -0.012]];
      heads.slice(0, far ? 2 : heads.length).forEach((at, i) => {
        if (far) {
          parts.push({ geo: new THREE.OctahedronGeometry(0.014).scale(1, 0.39, 1).translate(...at), color: accent });
          return;
        }
        for (let j = 0; j < 5; j++) {
          const petal = bushLeaf(at, j * Math.PI * 0.4 + i, 0.010 + (j % 2) * 0.003, 0.004, 0.003);
          parts.push({ ...petal, color: accent, tint: 0 });
        }
        parts.push({ geo: new THREE.OctahedronGeometry(0.0031).scale(1, 0.73, 1).translate(at[0], at[1] + 0.002, at[2]), color: '#e8ad64' });
      });
      return parts;
    }
    case 'thorn': {
      const parts = bushMass([
        [0.029, [-0.006, 0.012, -0.002], [1.18, 0.62, 0.84], 0.45],
        [0.022, [0.02, 0.011, 0.013], [1.21, 0.6, 0.78], -0.64],
      ], 251, far);
      const tips: V3[] = [[-0.043, 0.062, -0.008], [0.014, 0.085, -0.022], [0.047, 0.05, 0.019], [-0.015, 0.063, 0.036]];
      tips.forEach((tip, i) => {
        const knee: V3 = [tip[0] * 0.57, tip[1] * 0.68, tip[2] * 0.39];
        const root: V3 = [i * 0.006 - 0.011, 0.004, 0.002];
        parts.push(bushShoot(root, far ? tip : knee, 0.008, far ? 0.75 : 0));
        if (!far) {
          parts.push(bushShoot([knee[0] * 0.69, knee[1] * 0.72, knee[2] * 0.69], tip, 0.004));
          parts.push(...bushRosette(knee, 3, 0.019, 0.0028, 0.009, i * 1.4));
        }
      });
      return parts;
    }
    case 'sumac':
      return studySumac(far, accent);
    case 'rosette': {
      const at: V3 = [0.004, 0.043, 0];
      const parts: Part[] = [bushShoot([0, -0.009, 0], [0.004, 0.063, 0], 0.012)];
      parts.push(...bushRosette(at, far ? 4 : 9, 0.048, 0.0052, 0.023, 0.7));
      if (!far) parts.push(...bushRosette(at, 6, 0.038, 0.0044, 0.048, 1.9));
      return parts;
    }
    default:
      return null;
  }
}

/** A moita é das de tufos (e não a de antes nem uma das formas abertas)? */
export const bushIsMini = (geo: BushGeo | undefined) => !BUSH_BASE && (geo === undefined || geo === 'round' || geo === 'cushion' || geo === 'tufts' || geo === 'bloom');

/** Arbusto do tema. `accent` é a cor fixa da flor ou do fruto. Sem `geo` (ou `round`), a moita redonda de três tufos. */
export function bushParts(geo: BushGeo | undefined, far: boolean, accent: Col = '#d8527a'): Part[] | null {
  if (BUSH_BASE && (geo === undefined || geo === 'round' || geo === 'cushion' || geo === 'tufts' || geo === 'bloom')) return bushBefore(geo, far, accent);
  if (foliageStudy && !BUSH_BASE) {
    const parts = bushStudy(geo, far, accent);
    if (parts) return parts;
  }
  switch (geo) {
    case undefined:
    case 'round': {
      // Três tufos de tamanhos diferentes encostados (a silhueta deixa de ser uma bola) e, de perto, dois raminhos de fora.
      const parts = [bud(0.036, [0, 0.03, 0], 301, far, [1.15, 0.9, 1.05]), bud(0.028, [0.033, 0.022, 0.016], 303, far), bud(0.024, [-0.027, 0.02, 0.022], 307, far, [1.05, 0.9, 1])];
      if (!far) parts.push(bud(0.017, [0.006, 0.054, -0.012], 311, false), sprig(-0.02, -0.014, 0.03, 0.03, 0.5, 0.8), sprig(0.03, -0.006, 0.026, 0.026, -0.55, -0.4));
      return parts;
    }
    case 'cushion': {
      // Almofada rasteira (urze, zimbro anão, a garrigue): tufos baixos e largos encostados, que não leem mais como uma placa.
      const parts = [bud(0.036, [0, 0.016, 0], 201, far, [1.35, 0.62, 1.2], 0.6), bud(0.027, [0.04, 0.012, 0.022], 203, far, [1.25, 0.6, 1.15], 0.6), bud(0.024, [-0.034, 0.011, 0.02], 207, far, [1.2, 0.62, 1.2], 0.6)];
      if (!far) parts.push(bud(0.018, [0.01, 0.03, -0.018], 209, false, [1.1, 0.7, 1.1]));
      return parts;
    }
    case 'tufts': {
      // Moita sob a neve (zimbro do Inverno): a almofada achatada, com neve no topo, lia como uma placa poligonal solta no prado
      // nevado. Aqui ela é alta e encaroçada, o verde fica nos flancos (a neve só pega o que está virado para cima) e os raminhos
      // furam a neve.
      const parts = [bud(0.034, [0, 0.024, 0], 221, far, [1.1, 0.95, 1]), bud(0.027, [0.036, 0.018, 0.016], 223, far, [1, 0.9, 1.1]), bud(0.021, [-0.028, 0.015, 0.024], 227, far, [1.05, 0.85, 1])];
      if (!far) parts.push(sprig(0.006, -0.012, 0.03, 0.034, 0.3, 0.5), sprig(0.03, 0.026, 0.026, 0.03, -0.4, 2.1), sprig(-0.02, 0.01, 0.024, 0.03, 0.5, -1.2));
      return parts;
    }
    case 'bloom': {
      const parts = [bud(0.04, [0, 0.03, 0], 211, far, [1.1, 0.85, 1.1]), bud(0.027, [0.035, 0.024, -0.02], 213, far)];
      if (far) parts.push({ geo: new THREE.OctahedronGeometry(0.032, 0).scale(1.2, 0.34, 1.2).translate(0, 0.066, 0), color: accent });
      else
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.5, d = i ? 0.034 : 0;
          parts.push({ geo: new THREE.TetrahedronGeometry(0.014, 0).rotateY(i).translate(Math.cos(a) * d, i ? 0.056 : 0.07, Math.sin(a) * d), color: accent });
        }
      return parts;
    }
    case 'thorn': {
      const parts: Part[] = [{ geo: new THREE.OctahedronGeometry(0.026, 0).scale(1.2, 0.8, 1.2).translate(0, 0.02, 0), color: '#fff', tint: 1, grad: [0.7, 1, 0, 0.04] }];
      const n = far ? 3 : 7;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.3, lean = 0.55 + (i % 3) * 0.3, h = 0.07 + (i % 2) * 0.018;
        parts.push({ geo: new THREE.ConeGeometry(far ? 0.013 : 0.009, h, 3, 1).translate(0, h / 2, 0).rotateZ(-lean).rotateY(a).translate(0, 0.012, 0), color: '#fff', tint: 1, grad: [0.78, 1.14, 0.01, 0.08] });
      }
      return parts;
    }
    case 'sumac': {
      const parts: Part[] = [];
      const n = far ? 1 : 3;
      for (let i = 0; i < n; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.7, top: V3 = far ? [0, 0.07, 0] : [Math.cos(a) * 0.03, 0.062 + i * 0.012, Math.sin(a) * 0.03];
        if (!far) parts.push({ geo: limb([0, 0, 0], top, 0.005, 0.003, 3), color: '#5a4238' });
        parts.push({ geo: new THREE.OctahedronGeometry(far ? 0.045 : 0.03, 0).scale(1.3, 0.42, 1.3).translate(top[0], top[1], top[2]), color: '#fff', tint: 1, grad: [0.78, 1.1, 0.04, 0.1] });
        parts.push({ geo: new THREE.ConeGeometry(far ? 0.016 : 0.011, 0.042, 4, 1).translate(top[0], top[1] + 0.028, top[2]), color: accent });
      }
      return parts;
    }
    case 'rosette': {
      const parts: Part[] = [{ geo: limb([0, 0, 0], [0.004, 0.045, 0], 0.012, 0.01, far ? 3 : 5), color: '#3d322b' }];
      if (far) parts.push({ geo: new THREE.OctahedronGeometry(0.036, 0).scale(1.2, 0.7, 1.2).translate(0.004, 0.06, 0), color: '#fff', tint: 1 });
      else
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2, lean = i === 6 ? 0 : 0.75 + (i % 2) * 0.3;
          parts.push({ geo: new THREE.ConeGeometry(0.008, 0.06, 3, 1).translate(0, 0.03, 0).rotateZ(-lean).rotateY(a).translate(0.004, 0.042, 0), color: '#fff', tint: 1, grad: [0.76, 1.14, 0.04, 0.1] });
        }
      return parts;
    }
    default:
      return null;
  }
}

/** Capim do tema, ou null para o tufo de sempre. Vai no material das plantas (duas faces, balança pelo pé). */
export function grassParts(geo: GrassGeo | undefined): Part[] | null {
  switch (geo) {
    case 'tussock':
      return Array.from({ length: 7 }, (_, i) => ({ geo: frond(0.066 + (i % 3) * 0.012, 0.0052, 0.018 + (i % 4) * 0.01, (i / 7) * Math.PI * 2 + i * 0.3, 0.012), color: '#fff', tint: 1, grad: [0.58, 1.14, 0, 0.08] as Grad }));
    case 'fern':
      return Array.from({ length: 5 }, (_, i) => ({ geo: frond(0.02 + (i % 2) * 0.008, 0.013, 0.05 + (i % 3) * 0.008, (i / 5) * Math.PI * 2 + 0.4, 0.008), color: '#fff', tint: 1, grad: [0.62, 1.1, 0, 0.03] as Grad }));
    case 'straw':
      // Palha seca: a cor é quase fixa (a do capim do tema, no Inverno, é a da neve).
      return Array.from({ length: 3 }, (_, i) => ({ geo: frond(0.058 + i * 0.012, 0.003, 0.006 + i * 0.006, i * 2.3 + 0.5, 0.004, [Math.cos(i * 2.3) * 0.008, 0, Math.sin(i * 2.3) * 0.008]), color: '#c2ac74', tint: 0.25, grad: [0.7, 1.1, 0, 0.07] as Grad }));
    default:
      return null;
  }
}

/** Flor do tema, ou null para a de sempre. A cor da instância é a da flor. */
export function flowerParts(geo: FlowerGeo | undefined): Part[] | null {
  switch (geo) {
    case 'carpet': {
      const parts: Part[] = [];
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4 + 0.3, d = i ? 0.018 + (i % 3) * 0.009 : 0;
        parts.push({ geo: new THREE.TetrahedronGeometry(0.0095, 0).rotateY(i * 1.3).translate(Math.cos(a) * d, 0.012 + (i % 2) * 0.005, Math.sin(a) * d), color: '#fff', tint: 1 });
      }
      parts.push({ geo: frond(0.012, 0.008, 0.02, 1.1), color: LEAF }, { geo: frond(0.012, 0.008, 0.02, 4.0), color: LEAF });
      return parts;
    }
    case 'stalk': {
      const top: V3 = [0.002, 0.05, 0];
      const parts: Part[] = [{ geo: flat([-0.002, 0, 0], [0.002, 0, 0], top), color: LEAF }];
      for (let i = 0; i < 6; i++) parts.push({ geo: frond(0.012, 0.0045, 0.02, (i / 6) * Math.PI * 2, 0.004, top), color: '#fff', tint: 1 });
      return parts;
    }
    default:
      return null;
  }
}

/** Planta de margem do tema, ou null para o junco de sempre. Cores fixas (a instância é branca); `head` é a da espiga ou do penacho. */
export function reedParts(geo: ReedGeo | undefined, head?: Col): Part[] | null {
  switch (geo) {
    case 'cattail': {
      const parts: Part[] = Array.from({ length: 4 }, (_, i) => ({ geo: frond(0.066 + (i % 2) * 0.014, 0.004, 0.008 + (i % 3) * 0.006, i * 1.7 + 0.3, 0.006), color: '#5c8a44', grad: [0.6, 1.1, 0, 0.08] as Grad }));
      for (const [x, z, y] of [[0.007, 0.004, 0.074], [-0.006, -0.005, 0.088]]) {
        parts.push({ geo: flat([x - 0.0015, 0, z], [x + 0.0015, 0, z], [x, y, z]), color: '#5c8a44' });
        parts.push({ geo: new THREE.OctahedronGeometry(0.0055, 0).scale(1, 3.2, 1).translate(x, y, z), color: head ?? '#6a4630' });
      }
      return parts;
    }
    case 'papyrus': {
      const parts: Part[] = [];
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + 0.4, h = 0.085 + i * 0.014, top: V3 = [Math.cos(a) * (0.006 + i * 0.006), h, Math.sin(a) * (0.006 + i * 0.006)];
        parts.push({ geo: flat([top[0] * 0.3 - 0.002, 0, top[2] * 0.3], [top[0] * 0.3 + 0.002, 0, top[2] * 0.3], top), color: '#5f9a4a', grad: [0.6, 1.05, 0, 0.1] });
        for (let k = 0; k < 5; k++) parts.push({ geo: frond(0.014, 0.003, 0.024, (k / 5) * Math.PI * 2 + i, 0.006, top), color: head ?? '#a9c060' });
      }
      return parts;
    }
    case 'dry':
      return Array.from({ length: 5 }, (_, i) => ({ geo: frond(0.06 + (i % 3) * 0.012, 0.0036, 0.008 + (i % 2) * 0.008, (i / 5) * Math.PI * 2 + i * 0.4, 0.008), color: head ?? '#cdbf94', grad: [0.66, 1.08, 0, 0.08] as Grad }));
    default:
      return null;
  }
}

/** Planta d'água do tema, ou null para a de sempre. A cor da instância tinge a folha; `flower` é a cor fixa da flor. */
export function lilyParts(geo: LilyGeo | undefined, flower: Col = '#f3a8c4'): Part[] | null {
  if (geo !== 'lotus') return null;
  const parts: Part[] = [{ geo: new THREE.CylinderGeometry(0.035, 0.035, 0.006, 7).translate(0, 0.014, 0), color: '#fff', tint: 1 }];
  const at: V3 = [0.012, 0.017, 0.006];
  for (let i = 0; i < 6; i++) parts.push({ geo: new THREE.ConeGeometry(0.007, 0.03, 3, 1).translate(0, 0.015, 0).rotateZ(-0.62).rotateY((i / 6) * Math.PI * 2).translate(...at), color: flower });
  parts.push({ geo: new THREE.OctahedronGeometry(0.006, 0).translate(at[0], at[1] + 0.012, at[2]), color: '#f2cf5a' });
  return parts;
}
