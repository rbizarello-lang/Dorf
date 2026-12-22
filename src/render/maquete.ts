import * as THREE from 'three/webgpu';
import { Fn, atan, attribute, float, fwidth, hash, length, min, mix, positionGeometry, positionPrevious, positionWorld, sin, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl';
import type { Theme } from '../themes/types';
import { START_YAW } from './cameraRig';
import { noiseTex } from './materials';

// Estudo "mundo em miniatura" (`?miniatura`, docs/propostas/miniatura/): a base de maquete. O entorno do tabuleiro (mar, areia ou
// papel) deixa de ir até o horizonte: vira um disco preso numa moldura de madeira, pousada numa bancada, com as coisas de quem
// monta maquetes em volta (pincel, potes de tinta, lápis) e uma joaninha do tamanho de uma casa andando pela mesa. São as
// referências de escala que dizem ao olho que a ilha cabe na mão. Só aparência, só com a chave; sem ela nada disto é criado.
//
// A moldura acompanha o raio explorado, que cresce com a partida. O raio entra por uniforme no `positionNode`, com o do quadro
// anterior em `positionPrevious` (o TRAA precisa do vetor de movimento certo, ver `fx.ts`); o resto se move por matriz.

/**
 * Partes do estudo, ligadas por `?miniatura=` (separadas por ponto). Sem valor valem as de `MINI_DEFAULT`.
 * `base` = moldura, bancada e as coisas da mesa; `foco` = desfoque de lente macro pela profundidade (e a faixa leve na Média);
 * `tinta` = cor de maquete pintada (saturação, vinheta, menos bruma, pincelada mais marcada); `lente` = lente de 30° no lugar da de 40°;
 * `inclinado` = plano de foco inclinado na diagonal (na Alta e no Ultra pelo foco macro; no Cinema, pela profundidade de campo).
 */
const MINI_PARTS = ['base', 'foco', 'tinta', 'lente', 'inclinado'] as const;
export type MiniPart = (typeof MINI_PARTS)[number];
export const MINI_DEFAULT: readonly MiniPart[] = ['base', 'foco', 'tinta'];
/** Valores aceitos em `?miniatura=` (lista fixa, invariante 12): vazio ou qualquer subconjunto das partes, na ordem de `MINI_PARTS`. */
export const MINI_SETS: readonly string[] = Array.from({ length: 1 << MINI_PARTS.length }, (_, bits) => MINI_PARTS.filter((_p, i) => bits & (1 << i)).join('.'));

/** Folga entre a borda das casas vazias da fronteira e a face de dentro da moldura. */
export const MAQUETE_MARGIN = 0.9;
/** Altura do tampo da bancada abaixo da superfície do entorno. */
const TABLE_DROP = 0.98;
/** Perfil da moldura: [distância além do raio, altura em relação à superfície do entorno], de dentro para fora. */
const FRAME: [number, number][] = [[0, -0.04], [0, 0.14], [0.03, 0.17], [0.45, 0.17], [0.5, 0.12], [0.5, -0.8], [0.58, -0.86], [0.58, -TABLE_DROP]];
const FRAME_OUT = 0.58;
const SEG = 128;

type N = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const M = {
  radius: uniform(10),
  radiusPrev: uniform(10),
  center: uniform(new THREE.Vector2()),
  frame: uniform(new THREE.Color('#4a3324')),
  table: uniform(new THREE.Color('#8f6d50')),
};

/** Anel de revolução com o raio no uniforme: `position` guarda a direção (x, z de módulo 1) e a altura; `roff`, a distância além do raio. */
function ringGeometry(profile: [number, number][]) {
  const pos: number[] = [], nor: number[] = [], off: number[] = [];
  const R0 = 10;
  for (let s = 0; s + 1 < profile.length; s++) {
    const [o0, y0] = profile[s], [o1, y1] = profile[s + 1];
    const dl = Math.hypot(o1 - o0, y1 - y0);
    // Normal do trecho no plano (raio, altura): o perfil anda de dentro para fora por cima, então o lado de fora fica à esquerda.
    const nr = -(y1 - y0) / dl, ny = (o1 - o0) / dl;
    for (let k = 0; k < SEG; k++) {
      const a0 = (k / SEG) * Math.PI * 2, a1 = ((k + 1) / SEG) * Math.PI * 2;
      const quad = [[a0, o0, y0], [a1, o0, y0], [a1, o1, y1], [a0, o1, y1]];
      // Ordem dos vértices conferida contra a normal pretendida (num raio qualquer): a face da frente olha para fora.
      const w = (i: number) => new THREE.Vector3(Math.cos(quad[i][0]) * (R0 + quad[i][1]), quad[i][2], Math.sin(quad[i][0]) * (R0 + quad[i][1]));
      const am = (a0 + a1) / 2;
      const want = new THREE.Vector3(Math.cos(am) * nr, ny, Math.sin(am) * nr);
      const face = new THREE.Vector3().subVectors(w(1), w(0)).cross(new THREE.Vector3().subVectors(w(2), w(0)));
      const order = face.dot(want) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const i of order) {
        const [a, o, y] = quad[i];
        pos.push(Math.cos(a), y, Math.sin(a));
        nor.push(Math.cos(a) * nr, ny, Math.sin(a) * nr);
        off.push(o);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('roff', new THREE.Float32BufferAttribute(off, 1));
  return g;
}

const ringPosition = Fn(() => {
  const off = attribute('roff', 'float');
  const d = positionGeometry;
  const prev = M.radiusPrev.add(off);
  positionPrevious.assign(vec3(d.x.mul(prev), d.y, d.z.mul(prev)));
  const now = M.radius.add(off);
  return vec3(d.x.mul(now), d.y, d.z.mul(now));
})();

/** Moldura: madeira escura envernizada, com o veio correndo em volta. */
function makeFrameMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.44, metalness: 0 });
  m.envMapIntensity = 0.5;
  m.positionNode = ringPosition;
  const p = positionWorld;
  const q = p.xz.sub(M.center);
  const arc = atan(q.y, q.x).mul(M.radius);
  const across = length(q).mul(1.6).add(p.y.mul(1.2));
  const long = texture(noiseTex, vec2(arc.mul(0.045), across.mul(0.9))).r;
  const fine = texture(noiseTex, vec2(arc.mul(0.17), across.mul(3.1))).g;
  const vein = sin(across.mul(16).add(long.mul(11))).mul(0.5).add(0.5);
  m.colorNode = (M.frame as N).mul(float(0.8).add(long.mul(0.34)).add(fine.mul(0.1))).mul(float(0.93).add(vein.mul(0.1)));
  return m;
}

/** Bancada: tábuas largas de madeira clara, cada uma com o seu tom e o veio ao comprido; escurece ao pé da moldura e longe da maquete. */
function makeTableMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.66, metalness: 0 });
  m.envMapIntensity = 0.3;
  const w = positionWorld.xz;
  // As tábuas correm a ~18° da grade do tabuleiro: paralelas às casas, a mesa pareceria parte do jogo.
  const c = Math.cos(0.31), s = Math.sin(0.31);
  const p = vec2(w.x.mul(c).sub(w.y.mul(s)), w.x.mul(s).add(w.y.mul(c)));
  const PW = 3.4, PL = 19;
  const row = p.y.div(PW).floor();
  const along = p.x.add(hash(row.add(2048)).mul(PL));
  const idx = along.div(PL).floor();
  const tone = hash(row.mul(37).add(idx.mul(91)).add(40000)).sub(0.5);
  const fy = p.y.div(PW).fract(), fx = along.div(PL).fract();
  const edge = min(min(fy, float(1).sub(fy)).mul(PW), min(fx, float(1).sub(fx)).mul(PL));
  // A junta some quando fica mais fina que o pixel (de longe viraria serrilhado).
  const aa = fwidth(w.x).add(fwidth(w.y));
  const gap = smoothstep(aa.add(0.035), aa.mul(0.3), edge).mul(smoothstep(0.12, 0.03, aa));
  const g1 = texture(noiseTex, vec2(along.mul(0.03).add(tone.mul(13)), p.y.mul(0.5).add(row.mul(0.37)))).r;
  const g2 = texture(noiseTex, vec2(along.mul(0.1), p.y.mul(2.1))).g;
  const vein = sin(p.y.mul(8.5).add(g1.mul(13))).mul(0.5).add(0.5);
  let col: N = (M.table as N).mul(float(0.92).add(tone.mul(0.3))).mul(float(0.8).add(g1.mul(0.32)).add(g2.mul(0.1))).mul(float(0.93).add(vein.mul(0.11)));
  col = col.mul(float(1).sub(gap.mul(0.5)));
  // Sombra de contato ao pé da moldura (independe do mapa de sombra, que só cobre a vista) e a "poça de luz" da bancada.
  const r = length(w.sub(M.center));
  const d = r.sub(M.radius.add(FRAME_OUT));
  const contact = float(1).sub(smoothstep(0.7, 0, d).pow(2).mul(0.5));
  const wide = float(1).sub(smoothstep(5, 0, d).mul(0.2));
  const pool = mix(float(0.6), float(1), smoothstep(M.radius.add(36), M.radius.add(5), r));
  m.colorNode = col.mul(contact).mul(wide).mul(pool);
  return m;
}

/** Junta geometrias já pintadas (cor por vértice) numa malha só. */
class Soup {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  add(geo: THREE.BufferGeometry, at: THREE.Matrix4, paint: THREE.ColorRepresentation | ((x: number, y: number, z: number) => THREE.ColorRepresentation), flat = false) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (flat) {
      g = g.clone();
      g.computeVertexNormals();
    }
    const P = g.getAttribute('position'), Nn = g.getAttribute('normal');
    const nm = new THREE.Matrix3().getNormalMatrix(at);
    const v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      c.set(typeof paint === 'function' ? paint(v.x, v.y, v.z) : paint);
      v.applyMatrix4(at);
      n.fromBufferAttribute(Nn, i).applyMatrix3(nm).normalize();
      this.pos.push(v.x, v.y, v.z);
      this.nor.push(n.x, n.y, n.z);
      this.col.push(c.r, c.g, c.b);
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

const lathe = (pts: [number, number][], seg: number) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));

const METAL = '#c3c7cd';

/** Pincel deitado ao longo do x, com a ponta suja de tinta. ~7 de comprimento: perto dele uma casa tem o tamanho de uma ervilha. */
function brush(soup: Soup, m: THREE.Matrix4, handle: string, paint: string) {
  const prof: [number, number][] = [[0.001, 0], [0.05, 0.03], [0.1, 0.6], [0.15, 2.2], [0.16, 3.2], [0.13, 4.4], [0.125, 4.6], [0.137, 4.61], [0.137, 4.76], [0.125, 4.8], [0.12, 5.45], [0.127, 5.5], [0.118, 5.51], [0.15, 5.9], [0.12, 6.3], [0.03, 6.72], [0.001, 6.78]];
  const tip = new THREE.Color(paint), hair = new THREE.Color('#3a2a20');
  soup.add(lathe(prof, 14), m.clone().multiply(at(0, 0.16, 0, 0, 0, -Math.PI / 2)), (_x, y) => (y < 4.605 ? handle : y < 5.505 ? METAL : `#${hair.clone().lerp(tip, THREE.MathUtils.smoothstep(y, 5.75, 6.2)).getHexString()}`));
}

/** Pote de tinta de lata, aberto, com a tinta à vista; `lid` põe a tampa deitada ao lado. */
function pot(soup: Soup, m: THREE.Matrix4, paint: string, lid: boolean) {
  // Os anéis dobrados (0,15/0,16 e 0,47/0,48; 0,455/0,465) põem a troca de cor numa aresta: sem eles a cor escorreria pelo triângulo.
  const prof: [number, number][] = [[0.001, 0], [0.5, 0], [0.52, 0.04], [0.52, 0.15], [0.52, 0.16], [0.52, 0.47], [0.52, 0.48], [0.52, 0.62], [0.5, 0.66], [0.465, 0.66], [0.455, 0.655], [0.44, 0.52], [0.001, 0.52]];
  soup.add(lathe(prof, 20), m, (x, y, z) => (Math.hypot(x, z) < 0.46 && y > 0.3 ? paint : y > 0.155 && y < 0.475 && Math.hypot(x, z) > 0.5 ? paint : METAL));
  if (lid) {
    const top: [number, number][] = [[0.001, 0], [0.53, 0], [0.53, 0.07], [0.48, 0.07], [0.465, 0.03], [0.455, 0.03], [0.001, 0.03]];
    soup.add(lathe(top, 20), m.clone().multiply(at(0.95, 0, 0.55)), (x, y, z) => (Math.hypot(x, z) < 0.46 && y > 0.01 ? paint : METAL));
  }
}

/** Lápis sextavado ao longo do x. */
function pencil(soup: Soup, m: THREE.Matrix4) {
  const lie = (x: number) => m.clone().multiply(at(x, 0.125, 0, 0, 0, -Math.PI / 2));
  soup.add(new THREE.CylinderGeometry(0.14, 0.14, 5.2, 6), lie(0), '#e2ad38', true);
  soup.add(new THREE.CylinderGeometry(0.03, 0.14, 0.5, 6), lie(2.85), '#dcbd92', true);
  soup.add(new THREE.ConeGeometry(0.03, 0.12, 6), lie(3.16), '#34302e', true);
  soup.add(new THREE.CylinderGeometry(0.147, 0.147, 0.34, 10), lie(-2.77), METAL);
  soup.add(new THREE.CylinderGeometry(0.135, 0.135, 0.3, 10), lie(-3.09), '#d88c8c');
}

/** Joaninha: meia casca vermelha de pintas pretas e a cabeça. Do tamanho de uma casa do jogo. */
function ladybugGeometry() {
  const soup = new Soup();
  const spots: [number, number][] = [[0.45, 0.35], [-0.45, 0.35], [0.5, -0.3], [-0.5, -0.3], [0.2, -0.75], [-0.2, -0.75], [0, 0.05]];
  const shell = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  soup.add(shell, at(0, 0, 0).scale(new THREE.Vector3(0.13, 0.11, 0.17)), (x, _y, z) => (Math.abs(x) < 0.035 || spots.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 0.2) ? '#1a1514' : '#c8281c'));
  soup.add(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), at(0, 0, 0.15).scale(new THREE.Vector3(0.075, 0.065, 0.07)), (x, _y, z) => (Math.abs(Math.abs(x) - 0.55) < 0.25 && z > 0 ? '#e9e4da' : '#1a1514'));
  return soup.build();
}

/** Plaqueta de latão com o nome da paisagem, desenhada num canvas (sem arquivo de arte). */
function plaqueTexture(theme: Theme) {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 192;
  const g = cv.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, cv.height);
  grad.addColorStop(0, '#e2c27a');
  grad.addColorStop(0.5, '#c9a556');
  grad.addColorStop(1, '#a8843c');
  g.fillStyle = grad;
  g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = '#6e5424';
  g.lineWidth = 5;
  g.strokeRect(14, 14, cv.width - 28, cv.height - 28);
  g.fillStyle = '#4a3714';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 74px Georgia, "Times New Roman", serif';
  g.fillText(theme.name.toUpperCase(), cv.width / 2, 78, cv.width - 90);
  g.font = 'italic 40px Georgia, "Times New Roman", serif';
  g.fillText(theme.era, cv.width / 2, 142, cv.width - 90);
  for (const [x, y] of [[40, 40], [984, 40], [40, 152], [984, 152]]) {
    g.beginPath();
    g.arc(x, y, 9, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

interface Placed {
  obj: THREE.Object3D;
  /** Ângulo em volta da base a partir da frente (a câmera inicial), distância além da moldura e giro próprio. */
  delta: number;
  out: number;
  turn: number;
}

export class Maquete {
  readonly group = new THREE.Group();
  private frame: THREE.Mesh;
  private table: THREE.Mesh;
  private propMat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.42, metalness: 0 });
  private bug: THREE.Mesh;
  private plaque: THREE.Mesh;
  private plaqueMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.38, metalness: 0.75 });
  private boss: THREE.Mesh;
  private placed: Placed[] = [];
  private bugAngle = 2.2;
  private bugClock = 0;
  private radius = 0;

  constructor() {
    this.frame = new THREE.Mesh(ringGeometry(FRAME), makeFrameMaterial());
    this.frame.frustumCulled = false;
    this.frame.castShadow = true;
    this.frame.receiveShadow = true;
    this.table = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), makeTableMaterial());
    this.table.position.y = -TABLE_DROP;
    this.table.receiveShadow = true;
    this.bug = new THREE.Mesh(ladybugGeometry(), this.propMat);
    this.bug.castShadow = true;
    this.bug.position.y = -TABLE_DROP;
    // Plaqueta sobre um taco de madeira colado na frente da moldura (a face do taco é plana; a moldura, curva).
    this.boss = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.62, 0.3), new THREE.MeshStandardNodeMaterial({ color: '#3f2b1e', roughness: 0.5 }));
    this.boss.castShadow = true;
    this.plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.54), this.plaqueMat);
    this.plaque.position.set(0, 0, 0.156);
    this.boss.add(this.plaque);
    this.boss.position.y = -0.36;
    this.group.add(this.table, this.frame, this.bug, this.boss);
    this.placed.push({ obj: this.boss, delta: 0, out: 0.5 - 0.06 - FRAME_OUT, turn: 0 });
  }

  /** Cores do tema nas tintas e no cabo do pincel, e o nome na plaqueta. */
  setTheme(theme: Theme) {
    const soup = new Soup();
    const paints = [theme.terrainColors[2], theme.terrainColors[3], theme.water, theme.terrainColors[0]];
    // No espaço da base: x = para a direita de quem olha da frente, z = para fora. Cada grupo é posto por `place` depois.
    const pots = new THREE.Matrix4();
    pot(soup, pots.clone().multiply(at(0, 0, 0)), paints[0], true);
    pot(soup, pots.clone().multiply(at(-1.25, 0, 0.5, 0, 0.7)), paints[1], false);
    pot(soup, pots.clone().multiply(at(-0.5, 0, 1.3, 0, 2.1)), paints[2], false);
    this.potsGeo = soup.build();
    const b = new Soup();
    brush(b, new THREE.Matrix4(), theme.ui.accent, paints[0]);
    this.brushGeo = b.build();
    const p = new Soup();
    pencil(p, new THREE.Matrix4());
    this.pencilGeo = p.build();
    this.plaqueMat.map?.dispose();
    this.plaqueMat.map = plaqueTexture(theme);
    this.plaqueMat.needsUpdate = true;
    this.radius = 0; // refaz a malha das coisas da mesa no próximo `update`
  }

  private potsGeo: THREE.BufferGeometry | null = null;
  private brushGeo: THREE.BufferGeometry | null = null;
  private pencilGeo: THREE.BufferGeometry | null = null;
  private parts: THREE.Mesh[] = [];

  /** As coisas da mesa são três malhas pequenas (potes, pincel, lápis), postas por matriz: o vetor de movimento sai certo sozinho. */
  private layProps() {
    for (const m of this.parts) {
      this.group.remove(m);
      m.geometry.dispose();
    }
    this.placed = this.placed.filter((p) => !this.parts.includes(p.obj as THREE.Mesh));
    this.parts = [];
    const lay = (geo: THREE.BufferGeometry | null, delta: number, out: number, turn: number) => {
      if (!geo) return;
      const mesh = new THREE.Mesh(geo, this.propMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.y = -TABLE_DROP;
      this.group.add(mesh);
      this.parts.push(mesh);
      this.placed.push({ obj: mesh, delta, out, turn });
    };
    // Atrás da ilha (o que a câmera de jogo vê além da borda de lá) ficam os potes e o pincel; o lápis fica na frente, à direita.
    lay(this.potsGeo, Math.PI - 0.62, 1.7, 0.4);
    lay(this.brushGeo, Math.PI + 0.5, 1.5, 0.35);
    lay(this.pencilGeo, 1.05, 1.2, -0.3);
  }

  /**
   * Uma vez por quadro. `cx`, `cz` e `radius` = centro e raio da face de dentro da moldura; `y` = altura da superfície do entorno;
   * `dt` = o do mundo (a joaninha para na foto e anda certo no vídeo, invariante 13).
   */
  update(dt: number, cx: number, cz: number, radius: number, y: number) {
    M.radiusPrev.value = M.radius.value;
    M.radius.value = radius;
    M.center.value.set(cx, cz);
    this.group.position.set(cx, y, cz);
    // A bancada não anda com a base: as tábuas ficam presas ao mundo.
    this.table.position.set(-cx, -TABLE_DROP, -cz);
    if (!this.parts.length || this.radius === 0) this.layProps();
    this.radius = radius;
    for (const p of this.placed) {
      const a = START_YAW + p.delta, r = radius + FRAME_OUT + p.out;
      p.obj.position.x = Math.sin(a) * r;
      p.obj.position.z = Math.cos(a) * r;
      p.obj.rotation.y = a + p.turn;
    }
    // Joaninha: anda em volta da base, com paradas (anda ~5 s, para ~2 s) e um vaivém leve.
    this.bugClock += dt;
    const walking = this.bugClock % 7 < 5;
    const r = radius + FRAME_OUT + 0.9 + Math.sin(this.bugAngle * 5.3) * 0.35;
    if (walking) this.bugAngle += (dt * 0.22) / r;
    const a = START_YAW + this.bugAngle;
    this.bug.position.x = Math.sin(a) * r;
    this.bug.position.z = Math.cos(a) * r;
    this.bug.rotation.y = a + Math.PI / 2 + Math.cos(this.bugAngle * 5.3) * 0.25;
  }

  /** Uma malha de cada combinação de material e sombra: o que o aquecimento precisa desenhar para todos os programas existirem. */
  warmList() {
    const seen = new Set<string>(), out: THREE.Mesh[] = [];
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const key = `${(o.material as THREE.Material).uuid}:${o.castShadow}:${o.receiveShadow}`;
      if (!seen.has(key)) out.push(o);
      seen.add(key);
    });
    return out;
  }

  /**
   * Aquecimento: mostra só `mesh`, encolhida a um ponto debaixo do tabuleiro. O driver monta o programa no primeiro desenho mesmo que
   * nenhum pixel saia. Com `null` tudo volta ao normal (e o grupo fica como quem chamou o deixar).
   */
  warm(mesh: THREE.Mesh | null) {
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      // Camadas, e não `visible`: a plaqueta é filha do taco, e pai escondido esconderia a filha.
      o.layers.set(!mesh || o === mesh ? 0 : 31);
      o.frustumCulled = !mesh && o !== this.frame;
    });
    this.group.scale.setScalar(mesh ? 1e-6 : 1);
    if (mesh) this.group.position.y = -8;
  }

  /** Onde está a joaninha (gancho de captura). */
  bugAt() {
    return { x: this.group.position.x + this.bug.position.x, z: this.group.position.z + this.bug.position.z };
  }
}
