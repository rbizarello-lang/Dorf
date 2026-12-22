import * as THREE from 'three/webgpu';
import { soften } from './escultura';

type Point = [number, number, number];
type Ring = [number, number, number, number]; // posição no eixo, centro, dois raios
type Range = { start: number; count: number };

type Spot = { x: number; y: number; z: number; ry: number };

/** Três reses em torno da flâmula. O cercado de raio 0,18 acolhe também o focinho abaixado. */
export function penHerd(group: Spot[], pen: Spot, ground: (x: number, z: number) => number,
  clearance: (x: number, z: number) => number = () => Infinity) {
  // Os três giram juntos, sem sorteio. Perto de uma casa o trio pode ficar um pouco mais
  // compacto, mas nunca ao custo de encostar uma cabeça na outra ou de perder um animal na fundação.
  let best = -Infinity, angle = 0, radius = 0, ox = 0, oz = 0;
  for (const r of [0.093, 0.086, 0.08]) {
    for (let j = 0; j < 12; j++) {
      const turn = j * Math.PI / 18 - pen.ry;
      // No aperto, descentraliza o grupo dentro da cerca em vez de encolher as reses.
      for (let k = 0; k <= 12; k++) {
        const shift = k ? 0.014 + 0.093 - r : 0;
        const dx = Math.cos(k * Math.PI / 6) * shift, dz = Math.sin(k * Math.PI / 6) * shift;
        let margin = 0.085;
        for (let i = 0; i < group.length; i++) {
          const t = turn + i * 2 * Math.PI / 3;
          margin = Math.min(margin, clearance(pen.x + dx + Math.cos(t) * r, pen.z + dz + Math.sin(t) * r));
        }
        const score = margin + 0.25 * r - shift * 0.15;
        if (score > best) {
          best = score;
          angle = turn;
          radius = r;
          ox = dx;
          oz = dz;
        }
        if (!k && margin >= 0.085) break;
      }
    }
  }
  if (!radius) return;
  group.forEach((a, i) => {
    const t = angle + i * 2 * Math.PI / 3;
    a.x = pen.x + ox + Math.cos(t) * radius;
    a.z = pen.z + oz + Math.sin(t) * radius;
    a.y = ground(a.x, a.z);
  });
}

/** Uma busca curta só ao montar a peça. Se não houver vaga segura, conserva o ponto original. */
export function spaceHerd(herd: Spot[], open: (x: number, z: number) => boolean, ground: (x: number, z: number) => number,
  safe: (x: number, z: number) => boolean = () => true) {
  for (let i = 0; i < herd.length; i++) {
    const a = herd[i];
    const apart = (x: number, z: number) => {
      for (let j = 0; j < i; j++) if ((herd[j].x - x) ** 2 + (herd[j].z - z) ** 2 < 0.17 ** 2) return false;
      return true;
    };
    if (apart(a.x, a.z) && safe(a.x, a.z)) continue;
    for (let j = 0; j < 24; j++) {
      const angle = a.ry + j * Math.PI / 6, radius = j < 12 ? 0.16 : 0.23;
      const x = a.x + Math.cos(angle) * radius, z = a.z + Math.sin(angle) * radius;
      if (!apart(x, z) || !open(x, z) || !safe(x, z)) continue;
      a.x = x;
      a.z = z;
      a.y = ground(x, z);
      break;
    }
  }
}

// Três silhuetas na mesma geometria. A câmera seleciona uma faixa para o rebanho
// inteiro, inclusive depois de crescer o pool. Não há troca de material nem cópia de vértices.
export function selectHerdDetail(g: THREE.BufferGeometry, distance: number) {
  const ranges: Range[] | undefined = g.userData.herd;
  if (!ranges) return;
  const last = g.drawRange.start;
  const detail = distance < (last === ranges[2].start ? 5 : 4.5) ? 2
    : distance > (last === ranges[0].start ? 13.5 : 14.5) ? 0 : 1;
  const { start, count } = ranges[detail];
  if (last !== start) g.setDrawRange(start, count);
}

/** Quadrúpedes de pasto. Medidas em milésimos da unidade de jogo, focinho em +X, pés no chão. */
export function herdGeometry(kind: 'cow' | 'sheep' | 'goat') {
  const sheep = kind === 'sheep', goat = kind === 'goat';
  const scale = sheep ? 0.94 : goat ? 0.86 : 1;
  const pos: number[] = [], colors: number[] = [], tint: number[] = [], neck: number[] = [];
  let headPart = false;
  const cream = new THREE.Color(0xfff6df), black = new THREE.Color(0x332e32), hoof = new THREE.Color(0x493932);
  const rose = new THREE.Color(0xdf998a), eye = new THREE.Color(0x181418);
  const fleece = new THREE.Color(0xfff6df), chin = new THREE.Color(0x59433a), horn = new THREE.Color(0xb9956b);
  function tri(a: Point, b: Point, c: Point, color: THREE.Color) {
    for (const p of [a, b, c]) {
      pos.push(p[0] * scale / 1000, p[1] * scale / 1000, p[2] * scale / 1000);
      const shade = color === fleece ? Math.min(1, 0.62 + p[1] * 0.007) : 1;
      colors.push(color.r * shade, color.g * shade, color.b * shade);
      tint.push(color === fleece ? 0.92 : color === cream ? 0.16 : 0);
      neck.push(headPart && p[0] > 21 ? scale : 0);
    }
  }
  // As manchas acompanham os triângulos dos flancos, sem decalques sobrepostos.
  function loft(rings: Ring[], n: number, coat: (j: number, i: number) => THREE.Color, leg?: [number, number]) {
    const slices = rings.map(([x, y, h, w], j) => Array.from({ length: n }, (_, i): Point => {
      const t = (i + 0.5) * 2 * Math.PI / n;
      // A lã forma ondas largas no dorso e nos flancos, com os mesmos vértices.
      const wool = sheep && !headPart && !leg ? 1 + 0.085 * Math.cos(j * 2.7 + t * 3) : 1;
      return leg ? [leg[0] + y + h * Math.cos(t), x, leg[1] - w * Math.sin(t)]
        : [x, y + h * Math.cos(t) * wool, w * Math.sin(t) * wool];
    }));
    for (let j = 1; j < slices.length; j++) {
      const a = slices[j - 1], b = slices[j];
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n;
        tri(a[i], a[k], b[k], coat(j, i));
        tri(a[i], b[k], b[i], coat(j, i + 0.5));
      }
    }
    const a = slices[0], b = slices[slices.length - 1];
    for (let i = 1; i < n - 1; i++) {
      tri(a[0], a[i + 1], a[i], coat(1, 0));
      if (!leg) tri(b[0], b[i], b[i + 1], coat(slices.length - 1, 0));
    }
  }
  const ranges: Range[] = [];
  for (let level = 0; level < 3; level++) {
    const start = tint.length, near = level === 2, far = level === 0;
    if (sheep || goat) {
      // A lã desce até o joelho. Na cabra o ventre sobe, a cernelha aparece e os chifres recuam.
      const trunk: Ring[] = sheep
        ? [[-36, 43, 10, 9], [-30, 43, 20, 19], [-18, 42, 24, 23], [-3, 42, 25, 24], [12, 42, 24, 22], [25, 43, 20, 19], [32, 44, 12, 12]]
        : [[-32, 45, 9, 7], [-26, 46, 14, 12], [-15, 44, 15, 13], [-2, 42, 15, 14], [11, 43, 14, 13], [21, 46, 14, 11], [29, 49, 9, 8]];
      loft(trunk.filter((_, i) => near || i % (far ? 3 : 2) === 0), 4 + level * 2, () => fleece);
      const head: Ring[] = sheep
        ? [[21, 46, 12, 11], [32, 50, 14, 12], [41, 50, 13, 12], [51, 43, 9, 9], [58, 39, 6, 7]]
        : [[21, 47, 12, 9], [31, 57, 11, 9], [40, 61, 11, 9], [50, 55, 8, 7], [59, 49, 6, 6]];
      headPart = true;
      const profile = head.filter((_, i) => near || i % 2 === 0);
      loft(profile, far ? 4 : 6, j => j === profile.length - 1 ? chin : sheep && j >= 2 ? black : fleece);
      if (sheep && !far) loft([[28, 59, 4, 6], [37, 60, 7, 12], [44, 59, 3, 7]], 4, () => fleece);
      for (const side of [-1, 1]) {
        headPart = false;
        for (const x of [-20, 20]) {
          const leg: Ring[] = [[0, 1, 4.6, 4], [6, 0, 4, 3.6], [18, x < 0 ? -3 : 0, 3, 3], [38, 0, 7, 6]];
          loft(leg.filter((_, i) => near || i === 0 || i === 3 || (!far && i === 2)), near ? 4 : 3,
            j => j === 1 || sheep ? hoof : fleece, [x + side * 2, side * 8]);
        }
        headPart = true;
        const y = sheep ? 54 : 64;
        const a: Point = [34, y, side * 5], b: Point = [43, y + 3, side * 6], tip: Point = [32, y + (sheep ? -6 : 1), side * 21];
        tri(a, b, tip, chin);
        tri(b, a, tip, chin);
        if (goat) {
          const curl: Ring[] = [[67, 0, 3.5, 3], [76, -2, 2.5, 2], [82, -10, 0.6, 0.6]];
          loft(curl.filter((_, i) => near || i !== 1), 3, () => horn, [37, side * 5]);
        }
        if (near) {
          const z = (sheep ? 10 : 7.8) * side;
          const eyeA: Point = [43, y - 5, z], eyeB: Point = [47, y - 3, z], eyeC: Point = [43, y - 1, z];
          tri(eyeA, eyeB, eyeC, eye);
          tri(eyeC, eyeB, eyeA, eye);
        }
      }
      if (goat && !far) loft([[34, -3, 1, 1], [47, 0, 4, 3]], 3, () => chin, [50, 0]);
      headPart = false;
      if (!far) loft(sheep ? [[27, -36, 3, 3], [44, -33, 6, 6]] : [[45, -28, 4, 4], [60, -39, 2, 2]], 4, () => fleece, [0, 0]);
      ranges.push({ start, count: tint.length - start });
      continue;
    }
    const body: Ring[] = [[-34, 46, 11, 9], [-29, 46, 16, 15], [-18, 45, 18, 16], [-5, 44, 19, 17],
      [10, 45, 18, 16], [22, 46, 16, 15], [32, 47, 11, 9]];
    const n = 4 + level * 2;
    loft(body.filter((_, i) => far ? i % 3 === 0 : near || (i !== 1 && i !== 5)), n, (j, i) => {
      const side = Math.sin((i + 1) * 2 * Math.PI / n);
      const up = Math.cos((i + 1) * 2 * Math.PI / n);
      const hip = near ? 2 : 1;
      return j <= hip + up * 0.8 + side * 0.6 || (j >= level * 2 + 1 - up - side * 0.55 && up > -0.85) ? black : cream;
    });
    const head: Ring[] = [[21, 47, 12, 11], [35, 53, 12, 9], [43, 53, 13, 12], [54, 46, 8, 8], [62, 44, 6, 8]];
    const face = head.filter((_, i) => near || (i !== 1 && (i !== 3 || !far)));
    headPart = true;
    loft(face, far ? 4 : 6, (j, i) => j === face.length - 1 ? rose : i >= 5 && j > 1 ? cream : black);
    for (const side of [-1, 1]) {
      headPart = false;
      for (const x of [-23, 21]) {
        const leg: Ring[] = [[0, 1, 5, 4], [6, 0, 4, 3.5], [17, x < 0 ? -2 : 0, 4, 4], [38, 0, 8, 7]];
        loft(leg.filter((_, i) => i === 0 || i === 3 || near || (i === 1 && !far)), near ? 4 : 3,
          j => j === 1 && !far ? hoof : cream, [x + side * 2, side * 8]);
      }
      headPart = true;
      const a: Point = [37, 56, side * 6], b: Point = [45, 61, side * 7], tip: Point = [35, 59, side * 20];
      tri(a, b, tip, black);
      tri(b, a, tip, black);
      if (near) {
        const rim: Point = [40, 56, side * 16];
        tri(a, tip, rim, black);
        tri(a, rim, tip, black);
        tri(b, rim, tip, black);
        tri(b, tip, rim, black);
        const z = side * 9;
        tri([46, 54, z], [49, 56, z], [46, 58, z], eye);
        tri([46, 58, z], [49, 56, z], [46, 54, z], eye);
        tri([62.1, 44, side * 5 + 1.5], [62.1, 44, side * 5 - 1.5], [62.1, 46, side * 5], hoof);
      }
    }
    headPart = false;
    if (!far) {
      loft([[13, -36, 3, 3], [21, -37, 2, 2], [55, -33, 2, 2]], 3, j => j === 1 ? black : cream, [0, 0]);
    }
    ranges.push({ start, count: tint.length - start });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 1));
  g.setAttribute('neck', new THREE.Float32BufferAttribute(neck, 1));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(tint.length), 1));
  g.computeVertexNormals();
  // O mesmo ponto pertence a três malhas sobrepostas. Nunca misture as normais de distâncias diferentes.
  if (sheep || goat) for (const { start, count } of ranges) soften(g, start, count, sheep ? 52 : 46);
  g.computeBoundingSphere();
  g.userData.herd = ranges;
  g.setDrawRange(ranges[1].start, ranges[1].count);
  return g;
}
