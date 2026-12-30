import * as THREE from 'three/webgpu';
import type { Part } from '../lib';
import { tuft } from './arvore';
import type { Theme } from '../../themes/types';

// Árvores-assinatura dos temas (estudo da vegetação, docs/propostas/vegetacao/). Cada tema tinha a mata montada com as
// mesmas formas genéricas (conífera de três saias, copa redonda, álamo em coluna) e só a cor mudava; aqui ficam as
// espécies que identificam o lugar pela SILHUETA. Aqui ficam os nomes delas (o desenho está nos arquivos `arvores-*.ts`,
// `miniTree`) e o sub-bosque (mais abaixo). Só importa o TIPO de lib.ts (sem ciclo de módulos).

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
  | 'larch' // lariço: andares rasos de ramos pendentes (copa clara e leve)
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
  | 'oldelm' // o olmo velho do largo da vila: o mesmo vaso, de folha miúda e com o outono no alto
  | 'whitepine' // pinheiro-branco: mastro reto com bandejas horizontais desencontradas e o topo torto
  | 'sugarmaple' // bordo-açucareiro no outono: copa oval cheia, amarela embaixo e vermelha em cima
  | 'openpoplar' // choupo de copa aberta: alto e estreito, mas em tufos soltos com o tronco à vista (não a coluna fechada)
  | 'apricot' // damasqueiro em flor: árvore de pomar, baixa, em taça, com as flores em pipoca nos ramos
  | 'apple' // macieira de pomar: baixa, tronco curto e torto que abre em taça podada, copa larga em tufos e maçãs vermelhas
  | 'orange'; // laranjeira de quintal: tronco curto, copa quase esférica, densa e escura que desce ao chão, com laranjas

/** Todas as árvores-assinatura: o teste confere a miniatura de cada uma, esteja ou não na mata de um tema. */
export const FLORA_GEOS: readonly FloraGeo[] = ['pollard', 'alder', 'doum', 'sugi', 'momiji', 'buriti', 'tortuosa', 'scots', 'birchbare', 'larch', 'arolla', 'ipe', 'mango', 'rowan', 'akamatsu', 'tamarisk', 'plane', 'aleppo', 'oldolive', 'elm', 'oldelm', 'whitepine', 'sugarmaple', 'openpoplar', 'apricot', 'apple', 'orange'];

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
  | 'tuft' // tufo de folhas finas do prado
  | 'tussock' // touceira alta, de folhas que arqueiam (capim do cerrado, da estepe)
  | 'fern' // roseta baixa de frondes deitadas (o chão da mata de cedros)
  | 'straw'; // poucas hastes secas e finas, de pé (o que sobra acima da neve)
export type FlowerGeo =
  | 'bell' // galanto: sinos que pendem de hastes curvas, de barriga escura (a flor clara que ainda se lê sobre a neve)
  | 'dot' // uma flor aberta e um botão ao lado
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

/** Massas da moita, da maior para a menor: [raio, centro, escala, giro]. */
type BushLobe = [radius: number, center: V3, scale: V3, yaw: number];

/** Raio de partida do tufo de moita: a massa é montada neste tamanho (o das copas pequenas) e encolhida depois. */
const BUD_R = 0.062;

/** A moita é um cacho de massas de folhas, como as copas (`tuft`): de perto, o miolo com a casca de folhas; de longe, a mesma massa lisa. */
function bushMass(lobes: BushLobe[], seed: number, far: boolean, fine = false): Part[] {
  return lobes.map(([r, at, s, yaw], i) => {
    const p = tuft(BUD_R, [0, 0, 0], seed + i * 17, far ? 2 : 0, { s, flat: 0.14, lobes: 0.25, light: [0.6, 1.1], leaves: fine ? (i > 0 ? 14 : 24) : 1.9, low: fine ? 0.92 : undefined, small: !far && !fine && i > 0, leaf: i > 0 ? 1.1 : 1.2 });
    // Um palmo de folha miúda no mesmo tom vira borrão: cada uma fica um pouco mais clara ou mais escura.
    if (fine) for (let sh = p.geo.getAttribute('shade'), k = p.geo.getAttribute('position').count % 3, n = 0; k + 2 < sh.count; k += 3, n++) for (let j = 0; j < 3; j++) sh.setX(k + j, sh.getX(k + j) * (0.8 + ((n * 7) % 10) * 0.048));
    p.geo.scale(r / BUD_R, r / BUD_R, r / BUD_R).rotateY(yaw).translate(...at);
    // `rotateY` só gira a normal do three: a que a folha toma da massa gira à parte.
    (p.geo.getAttribute('nrm') as THREE.BufferAttribute | undefined)?.transformDirection(new THREE.Matrix4().makeRotationY(yaw));
    return far ? p : { ...p, dome: [at[0], at[1] - r * 0.3, at[2]] };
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

function studySumac(far: boolean, accent: Col, fine: boolean): Part[] {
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
    if (fine) for (let j = 0; j < 40; j++) {
      const a = j * 2.39996 + i, spread = 0.0085 * Math.sqrt(1 - j / 41), y = fruit[1] + 0.002 + j * 0.00075;
      parts.push({ geo: new THREE.IcosahedronGeometry(0.0022, 0).translate(fruit[0] + Math.cos(a) * spread, y, fruit[2] + Math.sin(a) * spread), color: accent, grad: [0.62, 1.12, fruit[1], fruit[1] + 0.034] });
    }
    else for (let j = 0; j < 6; j++) {
      const a = j * 2.39996 + i;
      const spread = 0.007 * (1 - j * 0.088);
      const at: V3 = [fruit[0] + Math.cos(a) * spread, fruit[1] + 0.004 + j * 0.0037, fruit[2] + Math.sin(a) * spread];
      parts.push({ geo: new THREE.TetrahedronGeometry(0.0055 - j * 0.00040).rotateY(a).translate(...at), color: accent, grad: [0.72, 1.1, fruit[1], fruit[1] + 0.031] });
    }
    // Duas folhas compostas, com folíolos opostos e um terminal.
    for (let j = 0; j < (fine ? 7 : 2); j++) {
      const a = 0.65 + i * 2.32 + j * 2.66;
      if (fine) {
        // De perto, sete folhas em volta da haste, cada uma com oito pares de folíolos.
        const u = j / 7, from: V3 = [knee[0] + (top[0] - knee[0]) * u, knee[1] + (top[1] - knee[1]) * u, knee[2] + (top[2] - knee[2]) * u], reach = 0.034 + (j % 3) * 0.004;
        const rib = (t: number): V3 => [from[0] + Math.cos(a) * reach * t, from[1] + 0.012 * t - 0.012 * t * t, from[2] + Math.sin(a) * reach * t];
        parts.push(bushShoot(from, rib(1), 0.0009, 1));
        for (let q = 0; q < 8; q++) for (const side of [-1, 1]) parts.push(bushLeaf(rib(0.2 + q * 0.1), a + side * 1.05, 0.0125 - Math.abs(q - 3) * 0.0011, 0.0019, 0.0016, 0.9 + (q % 3) * 0.08));
        parts.push(bushLeaf(rib(0.97), a, 0.01, 0.0019, 0.001));
        continue;
      }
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
/** Chave da moita que leva as frutas (`Theme.berry`): a do tema, ou uma redonda de folhas onde a dele é aberta (varas secas, roseta). */
export const fruitBush = (theme: Theme) => (theme.undergrowth?.bush === 'thorn' || theme.undergrowth?.bush === 'rosette' ? 'bush:fruta' : 'bush');

/** Arbusto do tema. `accent` é a cor fixa da flor ou do fruto. Sem `geo` (ou `round`), a moita redonda. `fine`: a mesma moita com folha miúda, para quem anda na rua. */
export function bushParts(geo: BushGeo | undefined, far: boolean, accent: Col = '#d8527a', fine = false): Part[] {
  const parts = bushShape(geo, far, accent, fine);
  // A linha do morro varia entre as malhas de perto e de longe. Prolonga
  // apenas a saia e as raízes, sem baixar as pontas nem deslocar as flores.
  for (const { geo: shape } of parts) {
    const p = shape.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < 0.014) p.setY(i, y - Math.min(0.018, (0.014 - y) * 0.9));
    }
  }
  return parts;
}

function bushShape(geo: BushGeo | undefined, far: boolean, accent: Col, fine: boolean): Part[] {
  switch (geo) {
    default:
      return bushMass([
        [0.041, [-0.011, 0.032, -0.009], [1.05, 1.04, 0.95], 0.48],
        [0.031, [0.027, 0.021, 0.013], [1.25, 0.86, 0.83], -0.56],
        [0.024, [-0.038, 0.015, 0.016], [1.2, 0.78, 0.87], 0.69],
        [0.022, [0.002, 0.013, -0.037], [0.97, 0.8, 1.21], 0.32],
      ], 301, far, fine);
    case 'tufts': {
      // A massa mais alta termina num ombro só. Os tufos de baixo atravessam a linha da neve.
      const parts = bushMass([
        [0.037, [-0.01, 0.027, -0.011], [1.11, 1.03, 0.92], 0.68],
        [0.027, [0.027, 0.019, 0.011], [1.23, 0.82, 0.84], -0.54],
        [0.023, [-0.032, 0.014, 0.022], [1.18, 0.78, 0.84], 0.76],
      ], 221, far, fine);
      const roots: [V3, V3][] = [
        [[-0.01, -0.012, -0.006], [-0.023, 0.041, -0.021]],
        [[0.016, -0.011, 0.011], [0.048, 0.041, 0.02]],
        [[-0.022, -0.013, 0.018], [-0.047, 0.029, 0.035]],
      ];
      roots.forEach(([root, tip], i) => {
        parts.push(bushShoot(root, tip, 0.0061));
        if (!far) parts.push(...bushRosette(tip, fine ? 11 : 4, 0.019, fine ? 0.0018 : 0.0025, 0.007, i * 1.4));
      });
      return parts;
    }
    case 'cushion':
      return bushMass([
        [0.039, [-0.01, 0.015, -0.006], [1.38, 0.55, 0.96], 0.53],
        [0.026, [0.035, 0.011, 0.018], [1.27, 0.56, 0.92], -0.65],
        [0.025, [-0.035, 0.01, 0.026], [1.22, 0.54, 0.89], 0.75],
      ], 201, far, fine);
    case 'bloom': {
      const parts = bushMass([
        [0.039, [-0.012, 0.025, 0.006], [1.19, 0.86, 1.02], 0.33],
        [0.028, [0.027, 0.022, -0.014], [1.12, 0.83, 0.93], -0.51],
      ], 211, far, fine);
      const heads: V3[] = [[-0.014, 0.058, 0.005], [0.026, 0.044, -0.014], [-0.033, 0.048, 0.027], [0.012, 0.051, 0.021], [-0.029, 0.054, -0.012]];
      if (fine) {
        // De perto, a flor tem o tamanho de flor: muitas, cada uma na ponta de uma folha da copa.
        for (const { geo: { attributes: { position: p, nrm } } } of [...parts]) for (let i = p.count - 1, n = 0; i > p.count * 0.12; i -= 57, n++) {
          if (nrm.getY(i) < 0.12) continue;
          const at: V3 = [p.getX(i), p.getY(i) + 0.0006, p.getZ(i)];
          for (let j = 0; j < 5; j++) parts.push({ ...bushLeaf(at, j * Math.PI * 0.4 + n, 0.0046 + (n % 3) * 0.0005, 0.0019, 0.0016), color: accent, tint: 0 });
          parts.push({ geo: new THREE.IcosahedronGeometry(0.0011, 0).translate(at[0], at[1] + 0.0009, at[2]), color: '#e8ad64' });
        }
        return parts;
      }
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
      // Mato seco: varas finas que abrem rentes ao chão, forquilhadas, com poucas folhas duras nas pontas.
      const parts: Part[] = [], n = far ? 5 : fine ? 22 : 8;
      for (let i = 0; i < n; i++) {
        const a = i * (far ? 1.257 : 2.4) + 0.3, d = 0.03 + (i % 4) * 0.009 - (i > 7 ? 0.012 * ((i % 5) / 4) : 0), h = 0.066 - (i % 4) * 0.011 - (i > 7 ? (i % 3) * 0.004 : 0);
        const tip: V3 = [Math.cos(a) * d, h, Math.sin(a) * d], knee: V3 = [tip[0] * 0.5, h * 0.62, tip[2] * 0.5];
        parts.push(bushShoot([tip[0] * 0.1, -0.004, tip[2] * 0.1], tip, far ? 0.007 : fine ? 0.0021 : 0.0036, far ? 0.9 : 0));
        if (far) continue;
        const b = a + (i % 2 ? 1.1 : -1.1), side: V3 = [knee[0] + Math.cos(b) * 0.02, knee[1] + 0.013, knee[2] + Math.sin(b) * 0.02];
        parts.push(bushShoot(knee, side, fine ? 0.0013 : 0.0022));
        if (fine) {
          // Folhinhas duras aos pares, ao longo da vara e do galho.
          for (let k = 0; k < 9; k++) for (const e of [-1, 1]) {
            const t = 0.42 + k * 0.066, on: V3 = k < 6 ? [tip[0] * (0.1 + 0.9 * t), h * t, tip[2] * (0.1 + 0.9 * t)] : [knee[0] + (side[0] - knee[0]) * (k - 5) * 0.32, knee[1] + 0.013 * (k - 5) * 0.32, knee[2] + (side[2] - knee[2]) * (k - 5) * 0.32];
            parts.push(bushLeaf(on, a + e * (0.9 + (k % 3) * 0.3) + k, 0.0058 + (k % 2) * 0.0012, 0.0014, 0.0026, 0.88 + (k % 3) * 0.1));
          }
          continue;
        }
        for (const [k, at] of [tip, side, knee].entries()) parts.push({ geo: frond(0.006, 0.0042, 0.016, a + k * 1.9, 0.002, [at[0] * 0.94, at[1] * 0.95, at[2] * 0.94]), color: '#fff', tint: 1 });
      }
      if (far) parts.push({ geo: new THREE.OctahedronGeometry(0.03, 0).scale(1.2, 0.5, 1.2).translate(0, 0.026, 0), color: '#fff', tint: 1, grad: [0.7, 1, 0, 0.05] });
      return parts;
    }
    case 'sumac':
      return studySumac(far, accent, fine);
    case 'rosette': {
      // Roseta rente ao chão (bromélia, gravatá): as folhas nascem no pé e abrem em taça. Com o caule de antes ela lia como uma
      // palmeirinha de brinquedo.
      const at: V3 = [0.002, 0.001, 0];
      const parts = bushRosette(at, far ? 5 : fine ? 21 : 10, 0.054, fine ? 0.0038 : 0.0056, 0.034, 0.7);
      if (!far) parts.push(...bushRosette(at, fine ? 15 : 7, 0.034, fine ? 0.0034 : 0.0048, 0.062, 1.9));
      return parts;
    }
  }
}

/** Folha de capim que arqueia: base larga, dobra no meio e ponta fina que pende (3 triângulos; de longe, 1). */
function blade(h: number, w: number, lean: number, ang: number, far: boolean, from: V3 = [0, 0, 0], twist = 0): THREE.BufferGeometry {
  const c = Math.cos(ang), s = Math.sin(ang), tx = Math.cos(ang + twist), tz = Math.sin(ang + twist);
  const P = (e: number, t: number, y: number): V3 => [from[0] + c * lean * t - tz * e, from[1] + y * h, from[2] + s * lean * t + tx * e];
  if (far) return flat(P(-w * 1.5, 0, 0), P(w * 1.5, 0, 0), P(0, 0.8, 0.96));
  const a = P(-w, 0, 0), b = P(w, 0, 0), d = P(-w * 0.72, 0.36, 0.62), e = P(w * 0.72, 0.36, 0.62), tip = P(0, 1, 0.94);
  return flat(a, b, e, a, e, d, d, e, tip);
}

/** Capim do tema: vai no material das plantas (duas faces, balança pelo pé). `far` é a touceira da vista aberta, com a mesma altura e o mesmo chão. */
export function grassParts(geo: GrassGeo | undefined, far = false): Part[] {
  const G = (n: number, make: (i: number) => THREE.BufferGeometry, grad: Grad, color: Col = '#fff', tint = 1): Part[] => Array.from({ length: n }, (_, i) => ({ geo: make(i), color, tint, grad }));
  const at = (i: number, d: number, k = 2.4): V3 => [Math.cos(i * k) * d, 0, Math.sin(i * k) * d];
  switch (geo) {
    case 'tussock': {
      // Touceira do cerrado e da estepe: folhas longas em chafariz e três hastes de semente acima delas.
      const parts = G(far ? 5 : 11, (i) => blade(0.05 + (i % 4) * 0.009, 0.0028, 0.026 + (i % 3) * 0.013, i * (far ? 1.26 : 2.4), far, at(i, 0.005)), [0.66, 1.16, 0, 0.075]);
      if (!far) for (let i = 0; i < 3; i++) {
        const top: V3 = [Math.cos(i * 2.2) * 0.018, 0.088 + i * 0.006, Math.sin(i * 2.2) * 0.018];
        parts.push({ geo: flat([-0.0009, 0, 0], [0.0009, 0, 0], top), color: '#d9c48a', tint: 0.4 }, { geo: frond(0.018, 0.0028, 0.008, i * 2.2, 0.006, [top[0] * 0.9, top[1] - 0.009, top[2] * 0.9]), color: '#d2b26e', tint: 0.35 });
      }
      return parts;
    }
    case 'fern': {
      // Samambaia: frondes que sobem e pendem na ponta, com folíolos finos presos à nervura, menores para o alto. Largos e abertos, como
      // eram, eles liam como setas de papel picado sobre o campo.
      const n = far ? 4 : 6, parts: Part[] = [];
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + 0.4 + (i % 2) * 0.2, len = 0.044 + (i % 3) * 0.007, h = 0.038 + (i % 2) * 0.01, c = Math.cos(ang), s = Math.sin(ang);
        const P = (t: number, e = 0, dy = 0): V3 => [c * len * t - s * e, h * Math.sin(Math.min(1, t * 1.06) * 2.3) + 0.002 + dy, s * len * t + c * e];
        if (far) { parts.push({ geo: flat(P(0), P(0.5, 0.013), P(1), P(0), P(1), P(0.5, -0.013)), color: '#fff', tint: 1, grad: [0.74, 1.08, 0, 0.03] }); continue; }
        // A lâmina do meio é inteira, do pé à ponta, e os folíolos nascem dela com a base larga: soltos, eles boiavam no ar.
        const v: V3[] = [], wide = (t: number) => 0.0042 * Math.sin(Math.min(1, 0.22 + t * 0.78) * Math.PI) + 0.0006;
        for (let k = 0; k < 4; k++) {
          const a = k / 4, b = (k + 1) / 4, l0 = P(a, -wide(a)), r0 = P(a, wide(a)), l1 = P(b, -wide(b)), r1 = P(b, wide(b));
          v.push(l0, r1, r0, l0, l1, r1);
        }
        for (let k = 0; k < 6; k++) {
          const t = 0.18 + k * 0.125, w = 0.0125 * [0.74, 1, 0.94, 0.78, 0.58, 0.4][k];
          for (const g of [1, -1]) v.push(P(t - 0.05, g * wide(t) * 0.5), P(t + 0.07, g * w, -0.0025), P(t + 0.075, g * wide(t) * 0.5));
        }
        parts.push({ geo: flat(...v), color: '#fff', tint: 1, grad: [0.62, 1.14, 0, 0.046] });
      }
      return parts;
    }
    case 'straw': {
      // Palha seca acima da neve: hastes finas e curvas com a espiga no alto. A cor é quase fixa (a do capim do tema, no Inverno, é a da neve).
      const parts = G(far ? 3 : 7, (i) => blade(0.044 + (i % 3) * 0.009, 0.0016, 0.014 + (i % 4) * 0.006, i * (far ? 2.1 : 2.4), far, at(i, 0.007)), [0.78, 1.12, 0, 0.06], '#c2ac74', 0.25);
      if (!far) for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + 0.6, top: V3 = [Math.cos(a) * 0.013, 0.062 + i * 0.006, Math.sin(a) * 0.013];
        parts.push({ geo: flat([-0.0008, 0, 0], [0.0008, 0, 0], top), color: '#b49c66', tint: 0.2 }, { geo: frond(0.015, 0.0024, 0.006, a, 0.003, top), color: '#cdb67c', tint: 0.2 });
      }
      return parts;
    }
    default:
      // Tufo do prado: folhas finas e curvas de alturas diferentes, da cor do pasto (o tufo de quatro lanças escuras lia como espeto).
      return G(far ? 4 : 7, (i) => blade(0.026 + ((i * 5) % 4) * 0.0055, 0.0021, 0.01 + (i % 3) * 0.006, i * (far ? 1.6 : 2.4), far, at(i, 0.0035 + (i % 3) * 0.003), 0.5), [0.8, 1.26, 0, 0.042]);
  }
}

/** Uma flor aberta: haste, corola de `n` pétalas em taça e o olho. `small`: pétala de uma face só. De longe, a corola é uma pinta de duas faces. */
function bloomAt(at: V3, r: number, n: number, cup: number, yaw: number, far: boolean, eye: Col, foot: V3 = [at[0] * 0.6, 0, at[2] * 0.6], small = false): Part[] {
  const [x, y, z] = at;
  if (far) return [{ geo: flat([x - r, y, z], [x, y + r * 0.4, z + r], [x + r, y, z], [x - r, y, z], [x + r, y, z], [x, y + r * 0.4, z - r]), color: '#fff', tint: 1 }];
  const petals: V3[] = [], w = Math.sin(Math.PI / n) * 0.96;
  for (let i = 0; i < n; i++) {
    const a = yaw + (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = r * (0.92 + (i % 2) * 0.12);
    if (small) {
      petals.push([x, y, z], [x + c * k - s * k * w * 0.8, y + cup, z + s * k + c * k * w * 0.8], [x + c * k + s * k * w * 0.8, y + cup, z + s * k - c * k * w * 0.8]);
      continue;
    }
    // Pétala em pipa: nasce no miolo, alarga a dois terços e fecha numa ponta um pouco caída.
    const l: V3 = [x + c * k * 0.68 - s * k * w, y + cup * 0.72, z + s * k * 0.68 + c * k * w], q: V3 = [x + c * k * 0.68 + s * k * w, y + cup * 0.72, z + s * k * 0.68 - c * k * w];
    petals.push([x, y, z], l, q, l, [x + c * k, y + cup * 0.86, z + s * k], q);
  }
  const er = r * (small ? 0.34 : 0.27), ey = y + cup * (small ? 0.62 : 0.3);
  return [
    { geo: flat([foot[0] - 0.0009, 0, foot[2]], [foot[0] + 0.0009, 0, foot[2]], [x, y, z]), color: LEAF },
    { geo: flat(...petals), color: '#fff', tint: 1, grad: [0.8, 1.08, y, y + Math.max(0.002, cup)] },
    { geo: small ? flat([x - er, ey, z - er * 0.6], [x, ey, z + er], [x + er, ey, z - er * 0.6]) : flat([x - er, ey, z - er], [x, ey + er, z], [x + er, ey, z - er], [x + er, ey, z - er], [x, ey + er, z], [x, ey, z + er * 1.2], [x, ey, z + er * 1.2], [x, ey + er, z], [x - er, ey, z - er]), color: eye },
  ];
}

/** Flor do tema. A cor da instância é a das pétalas; `far` é a da vista aberta, com as mesmas cabeças no mesmo lugar. */
export function flowerParts(geo: FlowerGeo | undefined, far = false): Part[] {
  const leafAt = (ang: number, len: number, w: number, h: number, from: V3 = [0, 0, 0]): Part => ({ geo: frond(h, w, len, ang, h * 0.4, from), color: LEAF, grad: [0.8, 1.15, 0, h] });
  switch (geo) {
    case 'carpet': {
      // Cinco flores miúdas em alturas diferentes, cada uma na sua haste, sobre folhas de verdade: de longe, a mancha de cor do pasto florido.
      const parts: Part[] = [];
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4 + 0.3, d = i ? 0.017 + (i % 3) * 0.009 : 0;
        parts.push(...bloomAt([Math.cos(a) * d, 0.017 + ((i * 3) % 5) * 0.0032, Math.sin(a) * d], 0.0088 + (i % 2) * 0.0014, 5, 0.0036, i * 1.3, far, '#f0c64a', undefined, i % 2 === 0));
      }
      for (let i = 0; i < (far ? 2 : 3); i++) parts.push(leafAt(i * 1.9 + 1.1, 0.018, 0.0045, 0.009, [Math.cos(i * 2.4) * 0.006, 0, Math.sin(i * 2.4) * 0.006]));
      return parts;
    }
    case 'bell': {
      // Galanto: cada haste sobe e dobra, e o sino pende dela. De lado ele não junta neve e a sombra da boca o recorta do chão claro.
      const parts: Part[] = [], n = far ? 2 : 4;
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + 0.5, d = 0.006 + (i % 3) * 0.006, h = 0.034 + ((i * 3) % 4) * 0.004, c = Math.cos(a), s = Math.sin(a);
        const top: V3 = [c * d, h, s * d], tip: V3 = [c * (d + 0.01), h - 0.004, s * (d + 0.01)];
        if (!far) parts.push({ geo: flat([c * d * 0.4 - s * 0.0011, 0, s * d * 0.4 + c * 0.0011], [c * d * 0.4 + s * 0.0011, 0, s * d * 0.4 - c * 0.0011], top, [top[0], h - 0.0024, top[2]], tip, top), color: LEAF });
        parts.push({ geo: new THREE.ConeGeometry(far ? 0.008 : 0.0066, 0.0135, far ? 3 : 5, 1, true).translate(tip[0], tip[1] - 0.0062, tip[2]), color: '#fff', tint: 1, grad: [0.6, 1.05, tip[1] - 0.013, tip[1]] });
      }
      for (let i = 0; i < (far ? 1 : 3); i++) parts.push(leafAt(i * 2.1 + 1.4, 0.013, 0.0036, 0.021));
      return parts;
    }
    case 'stalk': {
      // Haste alta com a coroa de pétalas finas, os estames compridos e duas folhas em fita no pé.
      const top: V3 = [0.002, 0.05, 0], parts: Part[] = [{ geo: flat([-0.0016, 0, 0], [0.0016, 0, 0], top), color: LEAF }];
      const n = far ? 4 : 7;
      for (let i = 0; i < n; i++) parts.push({ geo: frond(0.011 + (i % 2) * 0.004, far ? 0.006 : 0.004, 0.02, (i / n) * Math.PI * 2, 0.005, top), color: '#fff', tint: 1 });
      if (far) return parts;
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.3; parts.push({ geo: flat([top[0] - 0.0005, top[1], 0], [top[0] + 0.0005, top[1], 0], [top[0] + Math.cos(a) * 0.012, top[1] + 0.017, Math.sin(a) * 0.012]), color: '#fbeec0' }); }
      parts.push(leafAt(0.6, 0.024, 0.003, 0.02), leafAt(3.5, 0.022, 0.003, 0.024));
      return parts;
    }
    default: {
      // Uma flor maior e um botão irmão ao lado.
      const parts = bloomAt([0, 0.026, 0], 0.0125, 6, 0.0055, 0.2, far, '#f0c64a');
      if (far) return [...parts, leafAt(0.8, 0.013, 0.004, 0.008)];
      return [...parts, ...bloomAt([0.013, 0.018, 0.007], 0.0075, 5, 0.0048, 1.1, false, '#f0c64a', [0.003, 0, 0.002]), leafAt(0.8, 0.015, 0.0036, 0.01), leafAt(2.9, 0.015, 0.0036, 0.009), leafAt(4.9, 0.013, 0.0036, 0.011)];
    }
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
