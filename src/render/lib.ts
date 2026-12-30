import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { centerRoom, ROOMS } from './plaza';
import { housesAtEra, kindEras } from '../themes/progress';
import type { SiteKind } from '../core/sites';
import { hillGeometry, peakGeometry, reliefBase } from './relief';
import { paintCover } from './serra';
import { atlanticGeometry, graniteGeometry } from './kits/rio';
import { miniTree, streetTree, type Lod } from './kits/arvore';
import { bushParts, floraParts, flowerParts, fruitBush, grassParts, lilyParts, reedParts } from './kits/flora';
import { awningRoofParts, crocodileGeometry, ibisGeometry, mesaGeometry, oxGeometry, pylonGateGeometry, shadufGeometry, terraceWallParts, TERRACE } from './kits/egito';
import { barrowFigure, goodFigure } from './kits/carga';
import { barqueFigure, marcherFigure } from './kits/cortejo';
import { DROVE_PARTS, droveFigure } from './kits/tropa';
import { desalpeFigure } from './kits/desalpe';
import { perusFigure } from './kits/perus';
import { transumanciaFigure } from './kits/transumancia';
import { FETES } from './fete';
import { cairnGeometry, climberGeometry, ropeGeometry } from './kits/chamonix';
import { heronGeometry, niwakiGeometry } from './kits/oriental';
import * as rice from './kits/arrozal';
import { millWheelGeometry, waterMillGeometry } from './kits/moinho';
import { anteaterGeometry, coffeeBloomGeometry, colonialRoof, engenhoGeometry, macawGeometry, manedWolfGeometry, muleGeometry, oxcartGeometry, porteiraGeometry, rheaGeometry, termiteMoundGeometry, zebuGeometry, type KitTools } from './kits/brasil';
import { coffeeBloomParts, coffeeParts, papyrusParts } from './kits/moitas';
import { makeFoamMaterial } from './fx';
import { flapTint } from './flap';
import type { Foot } from './walkGrid';
import { FALL, FIRE_H, U, leafTint, makeDecoMaterials, makeFallMaterial, makeGroundMaterial, makeWaterMaterial, type MatKey } from './materials';
import { plantNear, wallCode } from './streetDetail';
import type { EggKit } from '../core/eggs';
import { bulbParts, drawbridgeParts, duckParts, dutchGableParts, goldenTulipParts, poplarParts, tjalkParts, tulipParts, windmillParts } from './kits/holanda';
import * as inv from './kits/inverno';
import { tunCenterParts } from './kits/nordico';
import { heddalParts } from './kits/heddal';
import { terminusGeometry } from './kits/terminus';
import * as seg from './kits/segredos';
import * as ach from './kits/achados';
import * as anc from './kits/ancias';
import { shedGeometry } from './kits/anexos';
import * as cid from './kits/cidade';
import { VIA, viaductGeometry, viaductTrain, type ViaductDeck, type ViaductGeo } from './kits/viaduto';
import type { ViaductPlan, WallPlan } from '../core/wonderSpan';
import { guardGeometry, wallGeometry as muralhaGeometry, type WallGeo } from './kits/muralha';
import { alpeCenterParts, fenilGeometry, ibexGeometry, landwasserParts, marmotGeometry, raccardGeometry } from './kits/alpes';
import { temploCenterParts } from './kits/nilo';
import { camaraCenterParts, matosinhosParts } from './kits/minas';
import * as edo from './kits/edo';
import { ianqueChimney, ianqueGables, ianqueRoof, ianqueTrim, isIanqueRoof, troncosTrim, type Chimney } from './kits/ianque';
import { loft, sculpt, type V3 } from './kits/escultura';
import { dairyHerd, epochPieces, figures, gardenStudy, ironRoads, sites, sitesLong } from './boardClarity';
import { EPOCH_ALT, EPOCH_KEY, epochFlame, epochGeometry } from './kits/epoca';
import { jardimGeometry, jardimVerde, JARDIM_KEY, VERDE_KEY } from './kits/jardins';
import { platformGeometry } from './kits/epoca/plataforma';
import { dairyCow } from './kits/dairyCow';
import { beastFigure, hasFigure } from './kits/bichos';
import { clothParts, vaneParts } from './kits/bandeiras';
import { boatFigure, hasBoat, towboatFigure } from './kits/barcos';
import { still, withLods } from './kits/figura';
import { folkFigure, type Tool } from './kits/gente';
import { depotGeometry, trainPart } from './kits/trens';
import { TRAIN_SCALE, trainFigure, vehicleFigure, vehicleScale, type VehicleLook, type VehiclePart, towHorseFigure } from './kits/veiculos';
import * as prov from './kits/provenca';
import * as ni from './kits/novainglaterra';
import * as ofi from './kits/oficios';
import { clayGranary, hivesGeometry, storeGeometry } from './kits/paiois';
import * as pesca from './kits/pesca';
import * as cap from './kits/capadocia';
import { tufoCenterParts } from './kits/capadocia';
import { CARVED_ROOFS, carvedParts, carvedTop, type CarvedRoof } from './kits/escavadas';
import * as portais from './kits/portais';
import * as aves from './kits/aves';
import { bandCrop } from './tulipFields';
import { cartGeometry, celeiroKura, celeiroNilo, celeiroPaiol, celeiroStabbur, farmhouseGeometry, tankGeometry } from './kits/celeiros';
import { dogGeometry, henGeometry, propGeometry, scarecrowGeometry } from './kits/vila';
import { flameGeometry, streetLightGeometry } from './kits/luzes';
import { measureCoreMark, type CoreMark } from './villageMark';
import { isMarco, marcoGeometry } from './kits/marcos';
import { finish } from './slices';
import { gatesOf, type FlagStyle, type AnimalKind, type BoatKind, type BodyStyle, type BridgeStyle, type CenterCrown, type CropStyle, type EpochChoice, type EpochPiece, type GateStyle, type HatStyle, type HouseKind, type Landmark, type PropKit, type RoofStyle, type Theme, type TreeGeo, type VehicleKind } from '../themes/types';

// Biblioteca de "kits": geometrias low-poly com cor por vértice, montadas por tema.
// Cada chave vira um InstancedMesh (1 draw call para milhares de cópias).
// Atributos extras por vértice:
//   tint = 1 → a cor da instância tinge esta parte (copa, parede); 0 → cor fixa (tronco, janela). No material de copa, só décimos
//   inteiros: o centésimo abaixo do décimo (0,99) é a marca da massa de copa (`LEAF_MARK`, em materials.ts)
//   glow = 1 → parte acende à noite (janelas, luzes)

type Col = THREE.ColorRepresentation;

export interface Part {
  geo: THREE.BufferGeometry;
  color: Col;
  tint?: number;
  glow?: number;
  /** Gradiente vertical: fator de cor na base e no topo, entre y0 e y1. */
  grad?: [number, number, number, number];
  /** Faixas de valor: a peça é fatiada nos planos horizontais `ys` e cada faixa (de baixo para cima) leva o fator `f` (telhas, base de pedra). */
  bands?: { ys: number[]; f: number[] };
  /** Centro da massa: a normal de cada vértice sai dele (a luz corre pela copa inteira, e não folha a folha), com um terço da normal da face. */
  dome?: readonly [number, number, number];
  /** Normais suaves: a parte é soldada por posição e a luz corre por ela sem quina (tufo de copa, tronco). Sem `bands`. */
  round?: boolean;
  /** Fica na casa leve de longe mesmo sendo um fio (`farParts`): a cruzeta clara sobre o vidro aceso ainda se lê. */
  farKeep?: boolean;
}

/**
 * Fatia os triângulos nos planos y = `ys` (crescentes) e devolve a malha nova com a faixa de cada vértice.
 * Recorte de polígono convexo: a forma não muda, só ganha vértices onde a cor pode saltar.
 */
function sliceBands(g: THREE.BufferGeometry, ys: number[]): { geo: THREE.BufferGeometry; band: number[] } {
  type V = [number, number, number];
  const pos = g.attributes.position as THREE.BufferAttribute;
  const out: number[] = [];
  const band: number[] = [];
  const clip = (poly: V[], c: number, above: boolean): V[] => {
    const r: V[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const da = a[1] - c, db = b[1] - c;
      if (above ? da >= 0 : da <= 0) r.push(a);
      if (da * db < 0) {
        const t = da / (da - db);
        r.push([a[0] + (b[0] - a[0]) * t, c, a[2] + (b[2] - a[2]) * t]);
      }
    }
    return r;
  };
  for (let i = 0; i < pos.count; i += 3) {
    let polys: V[][] = [[0, 1, 2].map((k) => [pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k)] as V)];
    for (const c of ys) {
      const next: V[][] = [];
      for (const p of polys) for (const q of [clip(p, c, false), clip(p, c, true)]) if (q.length >= 3) next.push(q);
      polys = next;
    }
    for (const p of polys) {
      const cy = p.reduce((a, v) => a + v[1], 0) / p.length;
      const bi = ys.filter((c) => cy > c).length;
      for (let k = 1; k < p.length - 1; k++) {
        const a = p[0], b = p[k], c = p[k + 1];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (nx * nx + ny * ny + nz * nz < 1e-12) continue;
        out.push(...a, ...b, ...c);
        band.push(bi, bi, bi);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(out), 3));
  return { geo, band };
}

/** Fio de cumeeira: prisma de 3 faces (6 triângulos) ao longo de x, ou de z com `alongZ`, com o topo em `y`. */
const ridge = (len: number, y: number, cx = 0, alongZ = false) => {
  const g = new THREE.CylinderGeometry(0.0055, 0.0055, len, 3, 1, true).rotateZ(Math.PI / 2);
  return (alongZ ? g.rotateY(Math.PI / 2) : g).translate(cx, y - 0.004, 0);
};

/** Faixas de valor de um telhado de `y0` a `y1`: 0,92 / 1 / 1,06 de baixo para cima. */
const roofBands = (y0: number, y1: number): Part['bands'] => ({ ys: [y0 + (y1 - y0) / 3, y0 + ((y1 - y0) * 2) / 3], f: [0.92, 1, 1.06] });

const tmpC = new THREE.Color();

/** Normais suaves de uma malha de triângulos soltos: a média, por posição, das faces que se tocam ali (peso da área). */
function roundNormals(g: THREE.BufferGeometry) {
  const pos = g.attributes.position as THREE.BufferAttribute, n = pos.count;
  const acc = new Map<string, [number, number, number]>();
  const keys: string[] = new Array(n);
  const q = (v: number) => Math.round(v * 2e4);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    b.sub(a); c.sub(a); b.cross(c);
    for (let k = 0; k < 3; k++) {
      const key = (keys[i + k] = `${q(pos.getX(i + k))},${q(pos.getY(i + k))},${q(pos.getZ(i + k))}`);
      const s = acc.get(key);
      if (s) { s[0] += b.x; s[1] += b.y; s[2] += b.z; } else acc.set(key, [b.x, b.y, b.z]);
    }
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const s = acc.get(keys[i])!, l = Math.hypot(s[0], s[1], s[2]) || 1;
    out[i * 3] = s[0] / l; out[i * 3 + 1] = s[1] / l; out[i * 3 + 2] = s[2] / l;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}

/**
 * Casa leve de longe (A8): os fios de menos de um pixel saem (as tábuas, os balaústres, o corrimão: parte cuja segunda
 * maior medida não passa de `FAR_LINE`, fora a cruzeta, `farKeep`) e as faixas de valor de três tons (o telhado) viram o degradê dos mesmos tons, sem fatiar.
 * A base de pedra (duas faixas) segue fatiada: é a mancha que mais se lê de longe.
 */
const FAR_LINE = 0.004;
function farParts(parts: Part[]): Part[] {
  const out: Part[] = [];
  const bb = new THREE.Box3(), size = new THREE.Vector3();
  for (const p of parts) {
    p.geo.computeBoundingBox();
    bb.copy(p.geo.boundingBox!).getSize(size);
    const dims = [size.x, size.y, size.z].sort((a, b) => b - a);
    if (dims[1] < FAR_LINE && !p.farKeep) continue;
    if (p.bands && p.bands.f.length >= 3 && !p.grad) {
      const ys = p.bands.ys, step = ys[1] - ys[0];
      out.push({ ...p, bands: undefined, grad: [p.bands.f[0], p.bands.f[p.bands.f.length - 1], ys[0] - step, ys[ys.length - 1] + step] });
    } else out.push(p);
  }
  return out;
}

/**
 * Tira da casa montada os triângulos que a vista nunca alcança: o fundo das peças apoiadas no chão e as faces inteiras dentro do
 * corpo (o lado de dentro dos cunhais, a emenda da base de pedra). A sombra não muda: o passe de sombra do three desenha as costas
 * das faces (`shadowSide` de `FrontSide`), e o que sai fica no pé da casa ou atrás das paredes dela, que seguem lançando a mesma
 * silhueta. `boxes` são os corpos fechados [cx, w, h, d]; exportada para o teste conferir a regra numa casa montada à mão.
 */
export function cullHidden(g: THREE.BufferGeometry, boxes: [number, number, number, number][]): THREE.BufferGeometry {
  const pos = g.attributes.position.array as ArrayLike<number>, n = g.attributes.position.count;
  const nor = g.attributes.normal.array as ArrayLike<number>;
  const e = 1e-4, keep: number[] = [];
  const hid = (t: number) => {
    const y0 = pos[t * 3 + 1], y1 = pos[t * 3 + 4], y2 = pos[t * 3 + 7];
    if (nor[t * 3 + 1] < -0.9 && Math.max(y0, y1, y2) < 1e-3) return true;
    const cx = (pos[t * 3] + pos[t * 3 + 3] + pos[t * 3 + 6]) / 3, cy = (y0 + y1 + y2) / 3, cz = (pos[t * 3 + 2] + pos[t * 3 + 5] + pos[t * 3 + 8]) / 3;
    // Dentro de verdade: os três vértices na caixa fechada (a face da cinta que passa da parede fica) e o centro fora das faces dela
    // (a própria parede fica).
    return boxes.some(([bx, w, h, d]) => {
      for (let k = 0; k < 3; k++) {
        const x = pos[t * 3 + k * 3] - bx, y = pos[t * 3 + k * 3 + 1], z = pos[t * 3 + k * 3 + 2];
        if (Math.abs(x) > w / 2 + 1e-5 || y < -1e-5 || y > h + 1e-5 || Math.abs(z) > d / 2 + 1e-5) return false;
      }
      return Math.abs(cx - bx) < w / 2 - e && cy > e && cy < h - e && Math.abs(cz) < d / 2 - e;
    });
  };
  // Sai de dois em dois triângulos, alinhados de 6 em 6 vértices: a luz de cada vidro é um par assim (`tests/vbuf.ts`), e um
  // triângulo solto a menos desalinharia todos os vidros seguintes.
  for (let t = 0; t < n; t += 6) {
    if (t + 3 < n && hid(t) && hid(t + 3)) continue;
    keep.push(t);
    if (t + 3 < n) keep.push(t + 3);
  }
  if (keep.length * 3 === n) return g;
  const out = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) {
    const s = a.itemSize, src = a.array as Float32Array, arr = new Float32Array(keep.length * 3 * s);
    keep.forEach((t, i) => arr.set(src.subarray(t * s, (t + 3) * s), i * 3 * s));
    out.setAttribute(k, new THREE.BufferAttribute(arr, s));
  }
  g.dispose();
  return out;
}

function kit(parts: Part[], far = false): THREE.BufferGeometry {
  if (far) parts = farParts(parts);
  const geos = parts.map((p) => {
    let g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    // `shade` (opcional, um fator por vértice) entra na cor: as ferramentas das árvores escurecem o vão entre os tufos com ele.
    const shade = p.bands ? null : ((g.attributes.shade as THREE.BufferAttribute | undefined)?.array ?? null);
    // `nrm` (opcional): a normal pronta, que as folhas da copa tomam da massa em que nascem.
    const nrm = p.bands ? null : ((g.attributes.nrm as THREE.BufferAttribute | undefined) ?? null);
    // `flap` (só o pano de `flagGeo`): peso de tremular, somado ao `tint` do pano (que vale 1) para o material separar a cor do peso.
    const flap = (g.attributes.flap as THREE.BufferAttribute | undefined)?.array ?? null;
    // `cloth` (`kits/bandeiras.ts`): a normal contínua do pano ondulado, a mesma nas partes que se encostam, para ele não abrir ao tremular.
    const cloth = g.attributes.cloth as THREE.BufferAttribute | undefined;
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    let band: number[] | null = null;
    if (p.bands) ({ geo: g, band } = sliceBands(g, p.bands.ys));
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    const tint = new Float32Array(n).fill(p.tint ?? 0);
    // A massa de copa leva o `tint` um centésimo abaixo do décimo (0,99 em vez de 1; 0,29 em vez de 0,3): é a marca com que o material
    // pinta a folhagem só nela, e não na fronde nem na agulha.
    if (nrm && p.tint) tint.fill(leafTint(p.tint));
    // Só o pano que já leva a cor da instância (`tint` 1) tremula: no de cor fixa (a flâmula da cerca) o peso tingiria o pano.
    const flapOn = flap && (p.tint ?? 0) >= 1;
    if (flapOn) for (let i = 0; i < n; i++) tint[i] += flap[i];
    else if (flap && cloth) for (let i = 0; i < n; i++) tint[i] = -flap[i];
    const glow = new Float32Array(n).fill(p.glow ?? 0);
    tmpC.set(p.color);
    const pos = g.attributes.position;
    for (let i = 0; i < n; i++) {
      let f = band ? p.bands!.f[band[i]] : 1;
      if (shade) f *= shade[i];
      if (p.grad) {
        const [a, b, y0, y1] = p.grad;
        const t = THREE.MathUtils.clamp((pos.getY(i) - y0) / (y1 - y0 || 1), 0, 1);
        f *= a + (b - a) * t;
      }
      col[i * 3] = tmpC.r * f;
      col[i * 3 + 1] = tmpC.g * f;
      col[i * 3 + 2] = tmpC.b * f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('tint', new THREE.BufferAttribute(tint, 1));
    g.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
    // A normal é da parte (os triângulos são soltos, então a conta por parte dá o mesmo que a da malha junta).
    if (cloth ?? nrm) g.setAttribute('normal', (cloth ?? nrm)!.clone());
    else if (p.round && !p.bands) roundNormals(g);
    else g.computeVertexNormals();
    if (p.dome) {
      const nor = g.attributes.normal as THREE.BufferAttribute, [cx, cy, cz] = p.dome, e = new THREE.Vector3(), f = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        e.set(pos.getX(i) - cx, pos.getY(i) - cy, pos.getZ(i) - cz).normalize().multiplyScalar(0.68).addScaledVector(f.fromBufferAttribute(nor, i), 0.32).normalize();
        nor.setXYZ(i, e.x, e.y, e.z);
      }
    }
    // Pano: o material desloca cada vértice pela normal da própria face maior (`decoMaterial`, `flap`), então o filete de 2 mm da borda
    // (que divide os vértices com as faces) leva a normal de uma face maior, senão a borda abriria do pano quando ele dobra.
    if (flapOn && !cloth) {
      const nor = g.attributes.normal as THREE.BufferAttribute;
      for (let i = 0; i < n; i++) if (Math.abs(nor.getZ(i)) < 0.5) nor.setXYZ(i, 0, 0, 1);
    }
    return g;
  });
  return mergeGeometries(geos)!;
}

// ---------------------------------------------------------------- primitivas

const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
// Árvore leve de longe (treeGeometry com `farTree`): mesmas medidas e partes, com bem menos faces.
// Copas viram octaedros (tetraedros as pequenas), o tronco vira um cartão de 2 triângulos e os cones, 3 lados sem fundo.
let farTree = false;
// Dentro de treeGeometry: troncos e cones sem tampa (o fundo da saia e o topo do tronco ficam sob a copa e a vista nunca os alcança).
let treeBuild = false;
// Plantação leve de longe (`cropFarGeometry`, O6 do plano de otimização): junto com `farTree`, o tufo fica com no máximo três folhas,
// mais largas, e as bolinhas (`oct`: frutos, capulhos, flores) viram tetraedros. As cores e os degradês das partes não mudam.
let farCrop = false;
// Na plantação de longe (`farCrop`) o cartão da haste é mais largo (2,6 raios: a largura média que a haste de 3 lados mostra de lado),
// o cone tem 4 lados e tampa (a umbela do papiro, de cabeça para baixo, é vista de cima pela tampa) e a copa vira octaedro, um pouco
// mais largo que a esfera de 20 faces, para cobrir o mesmo chão (o tetraedro baixaria a moita em um terço; `tests/crop-far.ts` mede).
const cyl = (rt: number, rb: number, h: number, seg: number, x = 0, y = 0, z = 0) => (farTree ? new THREE.PlaneGeometry(rb * (farCrop ? 2.6 : 2), h) : new THREE.CylinderGeometry(rt, rb, h, seg, 1, treeBuild)).translate(x, y + h / 2, z);
const cone = (r: number, h: number, seg: number, x = 0, y = 0, z = 0) => (farCrop ? new THREE.ConeGeometry(r, h, 4, 1, false) : farTree ? new THREE.ConeGeometry(r, h, 3, 1, true) : new THREE.ConeGeometry(r, h, seg, 1, treeBuild)).translate(x, y + h / 2, z);
const ico = (r: number, detail = 0) => (farCrop ? new THREE.OctahedronGeometry(r, 0).scale(1.18, 1.05, 1.18) : farTree ? (r < 0.08 ? new THREE.TetrahedronGeometry(r * 1.25, 0) : new THREE.OctahedronGeometry(r, 0)) : new THREE.IcosahedronGeometry(r, detail));
const oct = (r: number) => (farCrop ? new THREE.TetrahedronGeometry(r * 1.2, 0) : new THREE.OctahedronGeometry(r, 0));

function jitter(geo: THREE.BufferGeometry, amount: number, seed: number) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position as THREE.BufferAttribute;
  // Mesma posição → mesmo deslocamento, para a malha não abrir frestas.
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

/** As primitivas que os kits de src/render/kits/ recebem (eles não importam este arquivo). */
const TOOLS: KitTools = { kit, box, cyl, jitter, roofBands };

/** Triângulo avulso (lâminas de capim/trigo). */
function tri(a: number[], b: number[], c: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c]), 3));
  return g;
}

/** Lâmina em forma de pipa (base estreita, espiga larga, ponta): 2 triângulos. */
function blade(h: number, w: number, lean: number, ang: number, earAt = 0.68, droop = 0) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const P = (x: number, y: number, z: number) => [x * c - z * s + lean * c * y / h, y, x * s + z * c + lean * s * y / h];
  const top = P(droop, h, 0);
  const l = P(-w, h * earAt, 0), r = P(w, h * earAt, 0);
  const bl = P(-w * 0.35, 0, 0), br = P(w * 0.35, 0, 0);
  return [tri(bl, br, r), tri(bl, r, l), tri(l, r, top)];
}

/** Casco de barco: caixa com proa e popa afinadas. */
function hull(len: number, w: number, h: number) {
  const g = new THREE.BoxGeometry(len, h, w, 4, 1, 1).toNonIndexed();
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = Math.abs(x) / (len / 2);
    const taper = t > 0.45 ? 1 - (t - 0.45) / 0.55 : 1;
    const lift = t > 0.6 ? (t - 0.6) * h * 1.2 : 0;
    p.setXYZ(i, x, y + h / 2 + lift * (y > 0 ? 1 : 0.4), z * Math.max(0.05, taper) * (y < 0 ? 0.7 : 1));
  }
  return g;
}

/** Afina o topo: x e z encolhem até o fator `k` na altura máxima (paredes inclinadas, pilones). */
function taper(geo: THREE.BufferGeometry, k: number) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const cx = (min.x + max.x) / 2, cz = (min.z + max.z) / 2;
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - min.y) / (max.y - min.y || 1);
    const f = 1 + (k - 1) * t;
    pos.setXYZ(i, cx + (pos.getX(i) - cx) * f, pos.getY(i), cz + (pos.getZ(i) - cz) * f);
  }
  return g;
}

/** Inclina para o lado: desloca x proporcionalmente à altura (`dx` no topo). */
function lean(geo: THREE.BufferGeometry, dx: number) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox!;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) + (dx * (pos.getY(i) - min.y)) / (max.y - min.y || 1));
  return geo;
}

/** Pirâmide de base retangular (telhados de quatro águas pequenos). */
const pyramid = (w: number, h: number, d: number, y: number) => new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(w, h, d).translate(0, y + h / 2, 0);

/** Barra de seção quadrada entre dois pontos (treliças, cabos, pernas inclinadas). */
function strut(a: [number, number, number], b: [number, number, number], t: number) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const g = new THREE.BoxGeometry(t, dir.length(), t);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

/** Trapézio vertical voltado para +z (portas e nichos incas). */
function trapezoid(wb: number, wt: number, h: number) {
  const g = new THREE.BufferGeometry();
  const v = [-wb / 2, 0, 0, wb / 2, 0, 0, wt / 2, h, 0, -wb / 2, 0, 0, wt / 2, h, 0, -wt / 2, h, 0];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  return g;
}

/** As primitivas que os kits de tema (src/render/kits/) recebem por injeção, sem import em ciclo. */
export const PRIMS: inv.Prims = {
  kit, box, cyl, cone, oct, ico, jitter, strut, taper, pyramid,
  get far() {
    return farCrop;
  },
};

// ---------------------------------------------------------------- casas

export interface HouseMeta {
  /** Meias dimensões máximas com beiral, nas quatro eras e nos dois níveis de detalhe. */
  eaves?: [number, number];
  /** Altura da parede e topo do telhado (escala 1). */
  h: number;
  top: number;
  /** Ponto de saída da fumaça, ou null. */
  chimney: [number, number, number] | null;
}

export const BODY: Record<BodyStyle, { w: number; h: number; d: number }> = {
  cottage: { w: 0.14, h: 0.11, d: 0.12 },
  long: { w: 0.24, h: 0.085, d: 0.11 },
  cube: { w: 0.12, h: 0.1, d: 0.12 },
  tall: { w: 0.1, h: 0.2, d: 0.13 },
  sobrado: { w: 0.17, h: 0.15, d: 0.12 },
  round: { w: 0.14, h: 0.09, d: 0.14 },
  // Só o corpo principal; o anexo (ANNEX) fica ao lado, no +x.
  annex: { w: 0.12, h: 0.1, d: 0.12 },
  terrace: TERRACE,
};

/** Anexo baixo da casa `annex`: o corpo principal desliza `ox` para trás e o anexo encosta na lateral. */
const ANNEX = { ox: -0.032, cx: 0.062, w: 0.076, h: 0.058, d: 0.088, rh: 0.04 };

function shift(parts: Part[], dx: number) {
  for (const p of parts) p.geo.translate(dx, 0, 0);
}

const DOOR = '#4a3326';
/** Relva seca do telhado de turfa nórdico. */
const TURF = '#6f6a46';
/** O telhado de turfa do estudo da arquitetura (relva inteira, casca e tronco no beiral, abertura de fumaça); `?arquitetura=base` volta à faixa verde e à chaminé. */
let turfStudy = true;
export function setTurfStudy(on: boolean) {
  turfStudy = on;
}
/** Sombra da verga no alto da porta recuada (A8). */
const LINTEL_SHADE = '#221a15';
/** Degradê do vidro de altura `gh` a partir de `y`: a verga sombreia o alto do vão (A8). */
const VAO_GLASS = (y: number, gh: number): [number, number, number, number] => [1.02, 0.84, y, y + gh];
/** Peitoril saliente sob a janela (A8): só a tampa, montada voltada para +z, girada para a face e posta no pé da janela. */
function sill(sw: number, x: number, y: number, z: number, rot: number, trim?: Col): Part {
  const dp = 0.0065;
  const geo = new THREE.PlaneGeometry(sw, dp).rotateX(-Math.PI / 2).translate(0, 0, dp / 2).rotateY(rot).translate(x, y, z);
  return trim ? { geo, color: trim } : { geo, color: '#ffffff', tint: 1, grad: [1.12, 1.12, 0, 1] };
}

/** Cor da porta: a do tema (`door`) ou, onde há madeira aparente, a madeira escurecida; senão o marrom padrão. */
const doorColor = (k: HouseKind): Col => k.door ?? (k.trim ? new THREE.Color(k.trim).multiplyScalar(0.6) : DOOR);

// Janelas e porta são planos a poucos milésimos da parede; cada camada fica uma casa acima da outra
// para não brigar na profundidade: enxaimel 0,002, moldura 0,0025, vidro e porta 0,0035.
const Z_BEAM = 0.002, Z_FRAME = 0.0025, Z_GLASS = 0.0035;
/** Moldura de pedra clara das janelas e da porta da casa provençal (`trimStyle: 'persiana'`). */
const SHUTTER_FRAME = '#ece3cf';

function windowsFor(style: BodyStyle, win: Col, w: number, h: number, d: number, bright = 1, trim?: Col, door: Col = DOOR, cross = false, slit = false, far = false, shutters = false): Part[] {
  const parts: Part[] = [];
  const M = 0.005; // largura da moldura além do vidro
  // Moldura só onde o tema tem `trim` (poupa 2 triângulos por janela nos outros).
  // Na casa provençal (`persiana`) a moldura é de pedra clara e a cor do `trim` vai para as persianas.
  const frame = (geo: THREE.BufferGeometry): Part => ({ geo, color: shutters ? SHUTTER_FRAME : trim ?? '#fff' });
  // Janelas são planos (2 triângulos) voltados para fora da parede.
  const pane = (gw: number, gh: number, x: number, y: number, z: number, rotY: number) => new THREE.PlaneGeometry(gw, gh).rotateY(rotY).translate(x, y + gh / 2, z);
  // Vidro com moldura um pouco atrás; `lx`/`lz` é a posição na parede, sem o recuo.
  const glass = (gw: number, gh: number, x: number, y: number, z: number, face: 'x' | 'z') => {
    const sgn = face === 'z' ? Math.sign(z) : Math.sign(x);
    const at = (off: number) => (face === 'z' ? [x, z + sgn * off] : [x + sgn * off, z]);
    const rot = face === 'z' ? (z > 0 ? 0 : Math.PI) : x > 0 ? Math.PI / 2 : -Math.PI / 2;
    const [fx, fz2] = at(Z_FRAME);
    // Janela em fenda (`slit`): sem moldura, só o vão.
    if (trim && !slit) parts.push(frame(pane(gw + 2 * M, gh + 2 * M, fx, y - M, fz2, rot)));
    // Persianas abertas contra a parede, uma folha de cada lado da moldura, um fio à frente dela; ficam também de longe (são a
    // cor da casa provençal). O degradê escurece o pé da folha, como a sombra das tábuas.
    if (shutters && trim) {
      // A folha cobre a beira da moldura (a dobradiça é nela), meio milímetro à frente, e mede meia janela.
      const lw = gw * 0.5, along = gw / 2 + lw / 2 + 0.002, zl = Z_FRAME + 0.0005;
      for (const sd of [-1, 1]) {
        const [sxp, szp] = face === 'z' ? [x + sd * along, at(zl)[1]] : [at(zl)[0], z + sd * along];
        parts.push({ geo: pane(lw, gh + 2 * M, sxp, y - M, szp, rot), color: trim, grad: [0.82, 1.06, y - M, y + gh + M], farKeep: true });
      }
    }
    const [gx, gz] = at(Z_GLASS);
    // O vidro escurece para o alto: a verga faz sombra no vão (só cor, nenhum triângulo a mais; igual de perto e de longe).
    parts.push({ geo: pane(gw, gh, gx, y, gz, rot), color: win, glow: bright, grad: VAO_GLASS(y, gh) });
    // De perto, o peitoril: a tampa saliente sob a janela pega o sol (2 triângulos), na cor da moldura ou um tom acima da parede.
    // Só na frente e nos fundos, as fachadas da rua: nas empenas laterais ele não pagava o custo.
    if (!far && !slit && face === 'z') parts.push(sill(gw + 2 * M + 0.004, x, y - (trim ? M : 0), z, rot, trim));
    // Janela de cruzeta (fachada de tijolo): montante e travessa na cor da moldura, só na frente e nos fundos.
    if (cross && trim && face === 'z') {
      const cz = z + sgn * (Z_GLASS + 0.0008), bar = 0.0036;
      parts.push({ ...frame(pane(bar, gh, x, y, cz, rot)), farKeep: true }, { ...frame(pane(gw, bar, x, y + gh * 0.6, cz, rot)), farKeep: true });
    }
  };
  const fz = d / 2, bz = -d / 2;
  const sx = w / 2;
  // Porta (e a moldura dela) na fachada +z.
  const doorPart = (dw: number, dh: number, z: number, x = 0, rot = 0) => {
    if (trim) parts.push(frame(pane(dw + 2 * M, dh + M, x, 0, z + Z_FRAME, rot)));
    // A porta recuada escurece para o alto e, de perto, ganha a faixa de sombra sob a verga (2 triângulos).
    parts.push({ geo: pane(dw, dh, x, 0, z + Z_GLASS, rot), color: door, grad: [1.08, 0.7, 0, dh] });
    if (!far) parts.push({ geo: pane(dw, dh * 0.14, x, dh * 0.86, z + Z_GLASS + 0.0005, rot), color: LINTEL_SHADE });
  };
  if (style === 'round') {
    for (const a of [0.9, -0.9, Math.PI - 0.6, Math.PI + 0.6]) {
      const r = w / 2 + Z_GLASS;
      if (trim) parts.push(frame(new THREE.PlaneGeometry(0.026 + 2 * M, 0.032 + 2 * M).rotateY(a).translate(Math.sin(a) * (w / 2 + Z_FRAME), h * 0.5, Math.cos(a) * (w / 2 + Z_FRAME))));
      parts.push({ geo: new THREE.PlaneGeometry(0.026, 0.032).rotateY(a).translate(Math.sin(a) * r, h * 0.5, Math.cos(a) * r), color: win, glow: bright });
    }
    doorPart(0.04, 0.058, w / 2);
    return parts;
  }
  const sobrado = style === 'sobrado';
  const floors = style === 'tall' ? 3 : sobrado ? 2 : 1;
  // Com persianas cada janela ocupa o dobro da largura: a casa de aldeia alta fica com uma janela por andar, o mas com uma de
  // cada lado da porta, a casa térrea com as duas mais afastadas da porta e a bastide com os três vãos mais juntos (as folhas de
  // fora param antes dos cunhais de pedra).
  const cols = shutters && style === 'tall' ? [0] : shutters && style === 'long' ? [-0.075, 0.075] : shutters && sobrado ? [-0.05, 0, 0.05] : shutters && style === 'cottage' ? [-0.048, 0.048] : style === 'long' ? [-0.09, -0.05, 0.05, 0.09] : style === 'tall' ? [-0.024, 0.024] : sobrado ? [-0.054, 0, 0.054] : [-0.042, 0.042];
  // Em fenda: a janela pequena e alta da casa de tijolo de barro, perto do teto (a luz entra, o calor não). A janela provençal é
  // mais estreita e mais alta que larga.
  // Na casa térrea a janela é menor: com as folhas, a de dentro não pode tocar a moldura da porta nem a de fora passar da quina.
  const ws = slit ? 0.012 : shutters ? (style === 'cottage' ? 0.018 : sobrado ? 0.022 : 0.024) : style === 'cube' ? 0.026 : 0.03;
  const wh = slit ? 0.02 : shutters ? ws * 1.38 : ws * 1.2;
  const up = slit ? 0.018 : 0;
  for (let f = 0; f < floors; f++) {
    const y = up + (sobrado ? 0.03 + f * 0.066 : floors > 1 ? 0.035 + f * 0.058 : h * 0.42);
    for (const x of cols) {
      if (f === 0 && Math.abs(x) < 0.03 && style !== 'long') continue;
      glass(ws, wh, x, y, fz, 'z');
      glass(ws, wh, x, y, bz, 'z');
    }
  }
  // A casa alta e estreita costuma dividir a parede com a vizinha, e fica sem janela de lado; a da Provença (`persiana`) também aparece
  // solta, e a empena cega de três andares lia como um caixote: uma janela só, no andar de cima.
  if (style === 'tall' && shutters) {
    const y = up + 0.035 + (floors - 1) * 0.058;
    glass(ws, wh, sx, y, d * 0.12, 'x');
    glass(ws, wh, -sx, y, -d * 0.12, 'x');
  }
  if (style !== 'tall') {
    for (const y of sobrado ? [0.03, 0.096] : [h * 0.42]) {
      glass(ws, wh, sx, y + up, 0, 'x');
      glass(ws, wh, -sx, y + up, 0, 'x');
    }
  }
  doorPart(0.04, style === 'tall' ? 0.062 : 0.056, fz);
  return parts;
}

/**
 * Casario caiado (`trimStyle: 'caiado'`): parede lisa de cal com cunhais nos cantos e cimalha de cor, e no sobrado a cinta
 * entre os andares e a sacada de ferro sobre a porta. As molduras de janela e porta vêm de `windowsFor` (mesma cor).
 */
function caiadoTrim(style: BodyStyle, trim: Col, w: number, h: number, d: number): Part[] {
  const t = 0.01;
  const parts: Part[] = [];
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) parts.push({ geo: box(t, h, t, x, 0, z), color: trim });
  // Cimalha sob o beiral.
  parts.push({ geo: box(w + 0.006, 0.005, d + 0.006, 0, h - 0.016), color: trim });
  if (style !== 'sobrado') return parts;
  parts.push({ geo: box(w + 0.006, 0.006, d + 0.006, 0, 0.07), color: trim });
  // Sacada de ferro: laje, corrimão e balaústres, na frente (+z), debaixo da janela do meio do andar de cima.
  const iron = '#2a2622', z0 = d / 2, hw = 0.036;
  parts.push({ geo: box(hw * 2, 0.004, 0.022, 0, 0.074, z0 + 0.008), color: iron });
  parts.push({ geo: box(hw * 2, 0.002, 0.002, 0, 0.09, z0 + 0.018), color: iron });
  for (const x of [-hw, hw]) {
    parts.push({ geo: box(0.002, 0.002, 0.02, x, 0.09, z0 + 0.008), color: iron });
    parts.push({ geo: box(0.002, 0.014, 0.002, x, 0.077, z0 + 0.018), color: iron });
  }
  for (let i = 0; i < 3; i++) parts.push({ geo: box(0.0015, 0.012, 0.0015, -hw / 2 + i * (hw / 2), 0.078, z0 + 0.018), color: iron });
  return parts;
}

/**
 * Casario mineiro (`trimStyle: 'rotula'`): a parede caiada com os cunhais e a cimalha de madeira pintada e, no sobrado, a cinta
 * entre os andares e o balcão de madeira de peitoril fechado em treliça (rótula e muxarabi), que só ao longo do século XIX deu
 * lugar ao ferro do `caiado`.
 */
function rotulaTrim(style: BodyStyle, trim: Col, w: number, h: number, d: number): Part[] {
  const t = 0.007;
  const parts: Part[] = [];
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) parts.push({ geo: box(t, h, t, x, 0, z), color: trim });
  parts.push({ geo: box(w + 0.005, 0.004, d + 0.005, 0, h - 0.012), color: trim });
  if (style !== 'sobrado') return parts;
  parts.push({ geo: box(w + 0.004, 0.003, d + 0.004, 0, 0.07), color: trim });
  // Balcão: o piso de tábua, o peitoril fechado na cor da esquadria e a treliça de ripas um tom abaixo, com o corrimão.
  const z0 = d / 2, hw = 0.04, dark = new THREE.Color(trim).multiplyScalar(0.7), wood = '#5a3b2a';
  parts.push({ geo: box(hw * 2 + 0.004, 0.004, 0.024, 0, 0.074, z0 + 0.011), color: wood });
  parts.push({ geo: box(hw * 2, 0.016, 0.003, 0, 0.078, z0 + 0.021), color: trim });
  for (const x of [-hw, hw]) parts.push({ geo: box(0.003, 0.016, 0.022, x, 0.078, z0 + 0.011), color: trim });
  for (let i = 0; i < 5; i++) parts.push({ geo: box(0.0018, 0.014, 0.0012, -hw + ((i + 0.5) * hw * 2) / 5, 0.079, z0 + 0.0228), color: dark });
  parts.push({ geo: box(hw * 2 + 0.004, 0.003, 0.004, 0, 0.094, z0 + 0.021), color: dark });
  return parts;
}

/** O acabamento da casa pelo estilo do tema (`HouseKind.trimStyle`): cada estilo é a madeira, a cal ou a pintura do lugar. */
function trimParts(k: HouseKind, win: Col, w: number, h: number, d: number): Part[] {
  const trim = k.trim!;
  switch (k.trimStyle) {
    case 'caiado': return caiadoTrim(k.body, trim, w, h, d);
    case 'rotula': return rotulaTrim(k.body, trim, w, h, d);
    case 'faixa': return faixaTrim(k.body, trim, w, h, d);
    case 'batente': return batenteTrim(k.body, trim, w, h, d);
    case 'tabuado': return tabuadoTrim(k.body, trim, w, h, d);
    case 'laft': return laftTrim(k.body, w, h, d);
    case 'koshi': return trimFor(k.body, trim, w, h, d, false).concat(koshiSlats(k.body, trim, w, d));
    case 'machiya': return machiyaTrim(k.body, trim, w, h, d);
    case 'tijolo': return tijoloTrim(k.body, trim, w, h, d);
    case 'chale': return chaleTrim(k.body, trim, w, h, d);
    case 'esgrafito': return esgrafitoTrim(k, win, w, h, d);
    case 'pedra': return pedraTrim(k.body, trim, w, h, d);
    // Nova Inglaterra: a casa de tábuas com as persianas na cor da porta, e a cabana de troncos da primeira era.
    case 'ianque': return ianqueTrim(k.body, k.roof, trim, k.door ?? '#2f4a3a', win, w, h, d);
    case 'troncos': return troncosTrim(TOOLS, trim, w, h, d);
    case 'persiana': return persianaTrim(k.body, w, h, d);
    default: return trimFor(k.body, trim, w, h, d);
  }
}

/** Andares do corpo (para cintas e frisos entre eles). */
const floorLines = (style: BodyStyle, h: number) => (style === 'tall' ? [0.066, 0.124] : style === 'sobrado' ? [0.07] : []).filter((y) => y < h - 0.02);

/**
 * Adobe pintado (`faixa`, Egito): friso largo na cor do `trim` logo abaixo da laje, com um filete de ocre-vermelho por
 * baixo, o mesmo friso entre os andares e a verga sobre a porta. Nada de madeira na fachada: é a parede de barro rebocada.
 */
/**
 * Casa caiada do Nilo (`batente`, Deir el-Medina): a cor fica só na porta. Verga pintada sobre o batente (o batente é a moldura
 * da porta, na cor do `trim`), um friso ocre fino sob o parapeito e a cinta entre os andares do sobrado. Sem faixa na parede.
 */
function batenteTrim(style: BodyStyle, trim: Col, w: number, h: number, d: number): Part[] {
  const ochre = '#c08a4a';
  if (style === 'round') return [{ geo: cyl(w / 2 + 0.002, w / 2 + 0.002, 0.004, 12, 0, h - 0.012), color: ochre }];
  const parts: Part[] = [{ geo: box(w + 0.003, 0.004, d + 0.003, 0, h - 0.012), color: ochre }];
  for (const y of floorLines(style, h)) parts.push({ geo: box(w + 0.003, 0.004, d + 0.003, 0, y), color: ochre });
  const dh = style === 'tall' ? 0.062 : 0.056;
  parts.push({ geo: box(0.06, 0.008, 0.006, 0, dh + 0.004, d / 2 + 0.002), color: trim });
  return parts;
}

function faixaTrim(style: BodyStyle, trim: Col, w: number, h: number, d: number): Part[] {
  const ochre = '#b5533a';
  if (style === 'round') {
    return [
      { geo: cyl(w / 2 + 0.003, w / 2 + 0.003, 0.012, 12, 0, h - 0.02), color: trim },
      { geo: cyl(w / 2 + 0.003, w / 2 + 0.003, 0.003, 12, 0, h - 0.025), color: ochre },
    ];
  }
  const band = (y: number, hh: number, color: Col): Part => ({ geo: box(w + 0.004, hh, d + 0.004, 0, y), color });
  const parts: Part[] = [band(h - 0.02, 0.012, trim), band(h - 0.025, 0.003, ochre)];
  for (const y of floorLines(style, h)) parts.push(band(y, 0.006, trim));
  // Verga de pedra pintada sobre a porta (a porta tem 0,056 a 0,062 de altura).
  const dh = style === 'tall' ? 0.062 : 0.056;
  parts.push({ geo: box(0.058, 0.007, 0.006, 0, dh + 0.004, d / 2 + 0.002), color: trim });
  return parts;
}

/** Madeira dos troncos da casa nórdica (`laft`): a parede, as juntas e as cabeças cruzadas nos cantos. */
const LAFT_LOG = '#a07a52', LAFT_GAP = '#4a3626', LAFT_END = '#6e5236';

/**
 * Casa de troncos deitados (`laft`, nórdica, de antes da tábua pintada): a parede é de madeira natural (`wallGeometry`), com as
 * juntas escuras entre os troncos e, nos cantos, as cabeças dos troncos que se cruzam e passam da parede. Sem moldura pintada.
 */
function laftTrim(style: BodyStyle, w: number, h: number, d: number): Part[] {
  if (style === 'round') return [];
  const parts: Part[] = [];
  const faces: [number, number, number, number][] = [
    [w, 0, 0, d / 2 + Z_BEAM],
    [w, Math.PI, 0, -d / 2 - Z_BEAM],
    [d, Math.PI / 2, w / 2 + Z_BEAM, 0],
    [d, -Math.PI / 2, -w / 2 - Z_BEAM, 0],
  ];
  const n = Math.max(3, Math.round(h / 0.022));
  for (const [len, rot, ox, oz] of faces) {
    for (let i = 1; i < n; i++) parts.push({ geo: new THREE.PlaneGeometry(len, 0.0028).rotateY(rot).translate(ox, (i * h) / n, oz), color: LAFT_GAP });
  }
  // As cabeças cruzadas: um toco que passa do canto nas duas direções, da altura da parede.
  const t = 0.016;
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) parts.push({ geo: box(t, h, t, x, 0, z), color: LAFT_END, grad: [0.85, 1.05, 0, h] });
  return parts;
}

/**
 * Casa de tábuas (`tabuado`, nórdica): tábuas verticais na cor da própria parede, um pouco mais escuras (o mata-junta),
 * cunhais e testeira sob o beiral na cor do `trim` (a madeira branca da casa vermelha) e a cinta entre os andares.
 */
function tabuadoTrim(style: BodyStyle, trim: Col, w: number, h: number, d: number): Part[] {
  if (style === 'round') return [{ geo: cyl(w / 2 + 0.004, w / 2 + 0.004, 0.01, 12, 0, h - 0.012), color: trim }];
  const t = 0.01;
  const parts: Part[] = [];
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) parts.push({ geo: box(t, h, t, x, 0, z), color: trim });
  parts.push({ geo: box(w + 0.006, 0.008, d + 0.006, 0, h - 0.012), color: trim });
  for (const y of floorLines(style, h)) parts.push({ geo: box(w + 0.004, 0.005, d + 0.004, 0, y), color: trim });
  const faces: [number, number, number, number][] = [
    [w, 0, 0, d / 2 + Z_BEAM],
    [w, Math.PI, 0, -d / 2 - Z_BEAM],
    [d, Math.PI / 2, w / 2 + Z_BEAM, 0],
    [d, -Math.PI / 2, -w / 2 - Z_BEAM, 0],
  ];
  const bh = h * 0.7, by = h * 0.3 - 0.002;
  for (const [len, rot, ox, oz] of faces) {
    const n = Math.max(2, Math.round(len / 0.026));
    for (let i = 1; i < n; i++) {
      const x = -len / 2 + (i * len) / n;
      parts.push({ geo: new THREE.PlaneGeometry(0.0035, bh - 0.012).rotateY(rot).translate(ox + Math.cos(rot) * x, by + (bh - 0.012) / 2, oz - Math.sin(rot) * x), color: '#c4c4c4', tint: 1 });
    }
  }
  return parts;
}

/**
 * Fachada de tijolo (`tijolo`, a casa de canal holandesa do século XVII): parede lisa, sem madeira aparente, com cordões
 * claros de arenito entre os andares e sob a empena, e o degrau de pedra à porta. As janelas de cruzeta vêm de `windowsFor`.
 * O enxaimel de escoras é da casa alemã; em Amsterdã a fachada de madeira já tinha dado lugar ao tijolo
 * (docs/propostas/arquitetura/ESTUDO.md). Sai com menos triângulos que o enxaimel.
 */
function tijoloTrim(style: BodyStyle, trim: Col, w: number, h: number, d: number): Part[] {
  if (style === 'round') return [{ geo: cyl(w / 2 + 0.003, w / 2 + 0.003, 0.006, 12, 0, h - 0.012), color: trim }];
  // Os cordões passam entre as molduras das janelas de cada andar (ver as alturas em `windowsFor`).
  const ys = style === 'tall' ? [0.078, 0.139] : floorLines(style, h);
  const parts: Part[] = [...ys, h - 0.006].map((y) => ({ geo: box(w + 2 * Z_BEAM, 0.0045, d + 2 * Z_BEAM, 0, y), color: trim }));
  parts.push({ geo: box(0.056, 0.007, 0.016, 0, 0, d / 2 + 0.008), color: '#b9b2a4' });
  return parts;
}

/** Altura da base de alvenaria da casa de dois materiais (`HouseKind.base`): o térreo do sobrado, 40% da casa térrea. */
const baseTop = (style: BodyStyle, h: number) => (style === 'sobrado' ? 0.07 : style === 'tall' ? 0.066 : h * 0.4);

/**
 * Chalé alpino (`chale`): o balcão de madeira corrido na fachada da rua, com o parapeito de tábua e a floreira de gerânios
 * vermelhos por cima. No sobrado fica no andar de cima; na casa térrea, sob a empena, à sombra do beiral do telhado `chalet`.
 * A parede de dois materiais (base caiada, madeira em cima) vem de `HouseKind.base`, em `wallGeometry`.
 */
function chaleTrim(style: BodyStyle, trim: Col, w: number, h: number, d: number): Part[] {
  if (style === 'round') return [];
  const y = style === 'sobrado' || style === 'tall' ? baseTop(style, h) : h - 0.016;
  const bw = w + 0.014, z0 = d / 2, out = 0.022;
  const parts: Part[] = [
    { geo: box(bw, 0.004, out, 0, y, z0 + out / 2), color: trim },
    { geo: box(bw, 0.013, 0.003, 0, y + 0.004, z0 + out - 0.0015), color: trim },
    { geo: box(bw * 0.86, 0.006, 0.006, 0, y + 0.016, z0 + out - 0.001), color: '#cf3a2c' },
  ];
  // As laterais do parapeito: um plano por lado, visto de fora.
  for (const sg of [-1, 1]) parts.push({ geo: new THREE.PlaneGeometry(out, 0.013).rotateY((sg * Math.PI) / 2).translate((sg * bw) / 2, y + 0.0105, z0 + out / 2), color: trim });
  return parts;
}

/** As quatro fachadas de um corpo: [comprimento, giro em y, deslocamento (x, z) do plano], a `Z_BEAM` da parede. */
const facesOf = (w: number, d: number): [number, number, number, number][] => [
  [w, 0, 0, d / 2 + Z_BEAM],
  [w, Math.PI, 0, -d / 2 - Z_BEAM],
  [d, Math.PI / 2, w / 2 + Z_BEAM, 0],
  [d, -Math.PI / 2, -w / 2 - Z_BEAM, 0],
];
/** Um plano de `gw` × `gh` deitado numa fachada de `facesOf`, com o pé em `y` e o meio a `x` do centro dela. */
const onWall = (g: THREE.BufferGeometry, x: number, y: number, [, rot, ox, oz]: [number, number, number, number]) => g.translate(x, y, 0).rotateY(rot).translate(ox, 0, oz);

/** Inclinação do telhado de lajes (`lajes`): a empena de alvenaria da parede (`wallGeometry`) e as águas usam a mesma. */
const LAJES_PITCH = 0.5;

/**
 * Casa engadina (`esgrafito`): a parede grossa de cal riscada até aparecer o reboco cinzento de baixo. Cunhais de blocos
 * alternados nos quatro cantos, friso de losangos sob a empena, o portão em arco por onde entrava o carro de feno e, no
 * sobrado, o balcão fechado (Erker) no andar de cima. As molduras de janela vêm de `windowsFor`, na mesma cor. Tudo em planos
 * sobre a parede, menos o balcão.
 */
function esgrafitoTrim(k: HouseKind, win: Col, w: number, h: number, d: number): Part[] {
  const style = k.body, trim = k.trim!;
  if (style === 'round') return [];
  const parts: Part[] = [];
  const faces = facesOf(w, d);
  const n = Math.max(3, Math.round(h / 0.036)), bh = h / n;
  for (const f of faces) {
    for (const sg of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const bw = i % 2 ? 0.007 : 0.0125;
        parts.push({ geo: onWall(new THREE.PlaneGeometry(bw, bh * 0.82), sg * (f[0] / 2 - bw / 2), i * bh + bh / 2, f), color: trim });
      }
    }
    // Filete sob a linha do beiral, nas quatro fachadas.
    parts.push({ geo: onWall(new THREE.PlaneGeometry(f[0] - 0.03, 0.0026), 0, h - 0.0055, f), color: trim });
  }
  // Friso de losangos na fachada da rua, no pé da empena (entre o filete e as janelas de cima não há lugar).
  const span = w - 0.07, m = Math.max(3, Math.round(span / 0.016));
  for (let i = 0; i < m; i++) parts.push({ geo: onWall(new THREE.PlaneGeometry(0.0068, 0.0068).rotateZ(Math.PI / 4), -span / 2 + (i + 0.5) * (span / m), h + 0.0075, faces[0]), color: trim });
  // Portão em arco: a moldura riscada e a folha de madeira por cima da porta reta de `windowsFor`.
  const dh = style === 'tall' ? 0.062 : 0.056, z0 = d / 2;
  parts.push({ geo: new THREE.CircleGeometry(0.025, 7, 0, Math.PI).translate(0, dh, z0 + Z_FRAME), color: trim });
  parts.push({ geo: new THREE.CircleGeometry(0.02, 7, 0, Math.PI).translate(0, dh, z0 + Z_GLASS), color: doorColor(k) });
  if (style !== 'sobrado') return parts;
  // Balcão fechado no andar de cima, sobre a janela da direita: caixa na cor da parede, mísula, cobertura de laje e a janela.
  const ex = 0.054, ey = 0.089, ew = 0.046, eh = 0.048, out = 0.015;
  parts.push({ geo: box(ew, eh, out, ex, ey, z0 + out / 2), color: '#ffffff', tint: 1 });
  parts.push({ geo: box(ew * 0.7, 0.007, out * 0.7, ex, ey - 0.007, z0 + out * 0.35), color: trim });
  parts.push({ geo: box(ew + 0.008, 0.005, out + 0.005, ex, ey + eh, z0 + out / 2), color: '#8b8d8c' });
  parts.push({ geo: new THREE.PlaneGeometry(0.034, 0.034).translate(ex, ey + eh / 2 + 0.002, z0 + out + 0.0008), color: trim });
  parts.push({ geo: new THREE.PlaneGeometry(0.026, 0.026).translate(ex, ey + eh / 2 + 0.002, z0 + out + 0.0016), color: win, glow: k.bright ?? 1 });
  return parts;
}

/**
 * Casa de pedra (`pedra`, o rústico do Vale de Aosta, do Ticino e da Valtellina): pedra aparente, com pedras mais escuras
 * marcadas na parede (planos na cor dela), verga clara de granito sobre a porta e o balcão de madeira aberto na fachada da
 * rua, com as espigas de milho a secar na trave. Sem cal e sem gerânios: é o que a separa do chalé.
 */
/**
 * Casa provençal (`trimStyle: 'persiana'`): a cor está nas persianas (`windowsFor`) e na porta; aqui só o que cada tipo tem de
 * seu. A casa de aldeia alta ganha a trave da polia do sótão sobre a janela de cima, por onde subia a forragem; o mas comprido,
 * a parreira armada na frente da porta (fachada sul); o sobrado, que é a bastide, os cunhais de pedra clara em blocos alternados
 * na fachada da porta e o patamar de dois degraus.
 */
function persianaTrim(style: BodyStyle, w: number, h: number, d: number): Part[] {
  const parts: Part[] = [];
  const wood = '#5a4636';
  if (style === 'tall') {
    parts.push({ geo: box(0.004, 0.004, 0.024, 0, h - 0.009, d / 2 + 0.012), color: wood });
    parts.push({ geo: new THREE.CylinderGeometry(0.0035, 0.0035, 0.0025, 6, 1, true).rotateZ(Math.PI / 2).translate(0.0012, h - 0.013, d / 2 + 0.021), color: '#3a3430' });
    parts.push({ geo: box(0.0008, 0.032, 0.0008, 0, h - 0.045, d / 2 + 0.0245), color: '#cfc2a0' });
  } else if (style === 'long') {
    parts.push(...prov.treilleParts(d / 2, 0.064, 0.064));
  } else if (style === 'sobrado') {
    // Cunhais: blocos de pedra de comprimento alternado, planos sobre a fachada da porta.
    const n = 5, bh = h / n;
    for (const sx of [1, -1]) for (let i = 0; i < n; i++) {
      const bw = i % 2 ? 0.006 : 0.01;
      parts.push({ geo: new THREE.PlaneGeometry(bw, bh - 0.0018).translate(sx * (w / 2 - bw / 2), i * bh + bh / 2, d / 2 + Z_BEAM), color: SHUTTER_FRAME, farKeep: i === 2 });
    }
    parts.push({ geo: box(0.07, 0.005, 0.02, 0, 0, d / 2 + 0.01), color: '#d8ceb8' }, { geo: box(0.054, 0.005, 0.011, 0, 0.005, d / 2 + 0.0055), color: '#e2d8c4' });
  }
  return parts;
}

function pedraTrim(style: BodyStyle, trim: Col, w: number, h: number, d: number): Part[] {
  if (style === 'round') return [];
  const parts: Part[] = [];
  const two = style === 'sobrado' || style === 'tall';
  // Fiadas livres das janelas: o pé da parede, entre os andares e sob o beiral.
  const rows = two ? [0.01, 0.079, h - 0.012] : [0.012, h - 0.014];
  const jog = [0.004, -0.006, 0.002, -0.004, 0.006];
  facesOf(w, d).forEach((f, fi) => {
    rows.forEach((y, ri) => {
      const n = Math.max(2, Math.round(f[0] / 0.042));
      for (let i = 0; i < n; i++) {
        const x = -f[0] / 2 + (i + 0.5) * (f[0] / n) + jog[(i + ri + fi) % 5];
        // A porta fica livre na fachada da rua.
        if (fi === 0 && ri === 0 && Math.abs(x) < 0.034) continue;
        const sw = (i + ri) % 2 ? 0.02 : 0.027;
        // Duas em cada três são um pouco mais escuras que a parede; a terceira, um pouco mais clara. Todas na cor dela: o granito
        // claro de cor própria lia como um adesivo colado na parede.
        const light = (i + ri + fi) % 3 === 0;
        parts.push({ geo: onWall(new THREE.PlaneGeometry(sw, 0.0095), x, y, f), color: light ? '#f2efe8' : '#cdcdcd', tint: 1 });
      }
    });
  });
  const dh = style === 'tall' ? 0.062 : 0.056, z0 = d / 2;
  parts.push({ geo: box(0.058, 0.007, 0.005, 0, dh + 0.004, z0 + 0.0015), color: '#c9c4b8' });
  // Balcão aberto: piso de tábua, dois pontaletes, a trave e as réstias de milho penduradas nela.
  const y = two ? baseTop(style, h) : h - 0.02, bw = w * 0.82, out = 0.02, rail = two ? 0.03 : 0.016;
  parts.push({ geo: box(bw, 0.004, out, 0, y, z0 + out / 2), color: trim });
  for (const sg of [-1, 1]) parts.push({ geo: box(0.004, rail, 0.004, (sg * (bw - 0.004)) / 2, y + 0.004, z0 + out - 0.002), color: trim });
  parts.push({ geo: box(bw, 0.003, 0.004, 0, y + 0.004 + rail, z0 + out - 0.002), color: trim });
  const cobs = two ? 6 : 5, ch = rail * 0.56;
  for (let i = 0; i < cobs; i++) parts.push({ geo: new THREE.PlaneGeometry(0.0085, ch).translate((i - (cobs - 1) / 2) * (bw * 0.8 / cobs), y + 0.004 + rail - ch / 2, z0 + out + 0.0004), color: i % 2 ? '#dba63c' : '#e3b54a' });
  return parts;
}

/** Treliça de ripas verticais (`koshi`) no térreo da frente da machiya, por cima das janelas de baixo. */
function koshiSlats(style: BodyStyle, trim: Col, w: number, d: number): Part[] {
  if (style === 'round') return [];
  const parts: Part[] = [];
  const top = style === 'tall' ? 0.06 : 0.052, lo = 0.016, half = w / 2 - 0.014;
  for (let x = -half; x <= half + 1e-6; x += 0.0085) {
    // Deixa o vão da porta livre.
    if (Math.abs(x) < 0.026) continue;
    parts.push({ geo: new THREE.PlaneGeometry(0.0026, top - lo).translate(x, lo + (top - lo) / 2, d / 2 + Z_GLASS + 0.001), color: trim });
  }
  parts.push({ geo: new THREE.PlaneGeometry(w - 0.02, 0.004).translate(0, top, d / 2 + Z_GLASS + 0.001), color: trim });
  return parts;
}

/** Telha cinza de forno do alpendre e reboco claro do andar de cima da machiya. */
const KAWARA = '#4b5462', SHIKKUI = '#e9e0cc', TIMBER = '#43332a';
/**
 * Machiya (`trimStyle: 'machiya'`, a casa de comerciante do Japão de Edo): no térreo, a treliça de ripas (`koshi`) e a
 * cortina de pano (`noren`) sobre a porta; entre os andares do sobrado, o alpendre de telha (`hisashi`); no andar de cima,
 * baixo, o pano de reboco claro com as janelas de fenda (`mushiko-mado`). No corpo `cube` é o armazém de taipa caiada
 * (`kura`): rodapé de ladrilho escuro e a aba de telha sobre a porta.
 */
function machiyaTrim(style: BodyStyle, trim: Col, w: number, h: number, d: number): Part[] {
  if (style === 'round') return [];
  const z0 = d / 2, parts: Part[] = [];
  if (style === 'cube') {
    facesOf(w, d).forEach((f) => parts.push({ geo: onWall(new THREE.PlaneGeometry(f[0], h * 0.3), 0, h * 0.15, f), color: '#3c424c' }));
    parts.push({ geo: new THREE.BoxGeometry(0.056, 0.004, 0.016).rotateX(0.3).translate(0, 0.064, z0 + 0.007), color: KAWARA });
    return parts;
  }
  // Estrutura aparente: esteios escuros nos cantos, a viga sob o beiral e o rodapé de tábua nos lados e no fundo.
  const two = style === 'sobrado' || style === 'tall', wains = two ? 0.022 : Math.min(0.03, h * 0.42 - 0.008);
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) parts.push({ geo: box(0.007, h, 0.007, x, 0, z), color: TIMBER });
  facesOf(w, d).slice(1).forEach((f) => {
    parts.push({ geo: onWall(new THREE.PlaneGeometry(f[0], wains), 0, wains / 2, f), color: TIMBER });
    parts.push({ geo: onWall(new THREE.PlaneGeometry(f[0], 0.006), 0, h - 0.004, f), color: TIMBER });
    if (two) parts.push({ geo: onWall(new THREE.PlaneGeometry(f[0], 0.006), 0, 0.071, f), color: TIMBER });
  });
  parts.push(...koshiSlats(style, trim, w, d));
  // Noren: o pano de anil (ou de vermelho-óxido na casa comprida) sobre a porta, com o emblema claro.
  const dh = style === 'tall' ? 0.062 : 0.056;
  parts.push({ geo: new THREE.PlaneGeometry(0.046, 0.016).translate(0, dh - 0.006, z0 + Z_GLASS + 0.0016), color: style === 'long' ? '#8a3a2c' : '#2f4f7a' });
  parts.push({ geo: new THREE.PlaneGeometry(0.007, 0.007).rotateZ(Math.PI / 4).translate(0, dh - 0.006, z0 + Z_GLASS + 0.0022), color: '#efe6d2' });
  if (!two) return parts;
  // Alpendre de telha entre os andares e o pano de reboco do andar de cima, atrás das janelas.
  const fy = style === 'tall' ? 0.066 : 0.07, out = 0.024, ph = h - fy - 0.022;
  parts.push({ geo: new THREE.BoxGeometry(w + 0.012, 0.005, out + 0.004).rotateX(0.32).translate(0, fy + 0.002, z0 + out / 2), color: KAWARA });
  parts.push({ geo: new THREE.PlaneGeometry(w - 0.016, ph).translate(0, fy + 0.01 + ph / 2, z0 + Z_BEAM), color: SHIKKUI });
  if (style !== 'sobrado') return parts;
  // Janelas de fenda: duas barras de reboco por cima de cada janela do andar de cima.
  for (const cx of [-0.054, 0, 0.054]) for (const o of [-0.0055, 0.0055]) parts.push({ geo: new THREE.PlaneGeometry(0.0034, 0.036).translate(cx + o, 0.114, z0 + Z_GLASS + 0.001), color: SHIKKUI });
  return parts;
}

function trimFor(style: BodyStyle, trim: Col, w: number, h: number, d: number, braces = true): Part[] {
  if (style === 'round') return [{ geo: cyl(w / 2 + 0.004, w / 2 + 0.004, 0.012, 12, 0, h - 0.012), color: trim }];
  const t = 0.012;
  const parts: Part[] = [];
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) parts.push({ geo: box(t, h, t, x, 0, z), color: trim });
  const beams = style === 'tall' ? [0.066, 0.124] : [h * 0.62];
  // Cada fachada: [comprimento, giro em y, deslocamento (x, z) do plano].
  const faces: [number, number, number, number][] = [
    [w, 0, 0, d / 2 + Z_BEAM],
    [w, Math.PI, 0, -d / 2 - Z_BEAM],
    [d, Math.PI / 2, w / 2 + Z_BEAM, 0],
    [d, -Math.PI / 2, -w / 2 - Z_BEAM, 0],
  ];
  for (const [len, rot, ox, oz] of faces) {
    for (const y of beams) parts.push({ geo: new THREE.PlaneGeometry(len + t, t).rotateY(rot).translate(ox, y + t / 2, oz), color: trim });
    if (!braces) continue;
    // Diagonais (escoras) nos cantos de cada painel acima de uma viga, inclinadas para dentro.
    const tops = [...beams.slice(1), h];
    beams.forEach((y0, i) => {
      const y1 = tops[i] - 0.004, run = Math.min(0.045, len * 0.3);
      for (const sgn of [-1, 1]) {
        const x0 = sgn * (len / 2 - t / 2), x1 = sgn * (len / 2 - t / 2 - run), yy0 = y0 + t;
        const L = Math.hypot(x1 - x0, y1 - yy0);
        const g = new THREE.PlaneGeometry(L, t * 0.8).rotateZ(Math.atan2(y1 - yy0, x1 - x0)).translate((x0 + x1) / 2, (yy0 + y1) / 2, 0).rotateY(rot).translate(ox, 0, oz);
        parts.push({ geo: g, color: trim });
      }
    });
  }
  return parts;
}

// A base escura (faixa de baixo, 35% mais escura) faz o papel do antigo soco: separa a casa do chão claro.
function wallGeometry(k: HouseKind, win: Col, far = false) {
  // Casa escavada da Capadócia: a rocha com a fachada talhada sai inteira do kit (a primeira era, sem `trim`, é a cela crua).
  if (CARVED_ROOFS.has(k.roof)) {
    const g = sculpt(PRIMS, carvedParts(k.roof as CarvedRoof, 'wall', { tone: k.tone, win, door: doorColor(k), bright: k.bright ?? 1, painted: !!k.trim, far }));
    return k.scale ? g.scale(k.scale, k.scale, k.scale) : g;
  }
  const { w, h, d } = BODY[k.body];
  const body = k.body === 'round' ? cyl(w / 2, w / 2, h, 12) : box(w, h, d);
  // Duas faixas de valor: base de pedra 35% mais escura (30% da altura) e reboco em cima.
  // A cal riscada e a pedra aparente descem até o chão quase na mesma cor: o soco delas é só um tom abaixo.
  const sock = k.trimStyle === 'esgrafito' ? 0.87 : k.trimStyle === 'pedra' ? 0.8 : k.trimStyle === 'batente' ? 0.74 : k.trimStyle === 'rotula' ? 0.88 : k.trimStyle === 'machiya' ? 0.8 : k.trimStyle === 'persiana' ? 0.9 : 0.65;
  // A casa de tábuas e a cabana de troncos da Nova Inglaterra assentam num alicerce baixo de pedra, não num soco alto.
  const low = k.trimStyle === 'ianque' || k.trimStyle === 'troncos';
  const base = (hh: number) => (low ? { ys: [0.012], f: [0.6, 1] } : { ys: [hh * 0.3], f: [sock, 1] });
  // Casa de dois materiais (`HouseKind.base`): a alvenaria de baixo tem cor própria e só a madeira de cima leva a cor sorteada.
  const hb = k.base && k.body !== 'round' ? baseTop(k.body, h) : 0;
  const walls: Part[] = hb
    ? [{ geo: box(w, hb, d), color: k.base!, bands: { ys: [hb * 0.3], f: [0.82, 1] } }, { geo: box(w, h - hb, d, 0, hb), color: k.tone ?? '#ffffff', tint: 1, grad: [0.9, 1.04, hb, h] }]
    : k.trimStyle === 'laft'
      // Tronco natural: a cor sorteada (a tinta de Falun que vem depois) não tinge; o tom da era o escurece.
      ? [{ geo: body, color: new THREE.Color(LAFT_LOG).multiply(new THREE.Color(k.tone ?? '#ffffff')), bands: base(h) }]
      : [{ geo: body, color: k.tone ?? '#ffffff', tint: 1, bands: base(h) }];
  // Telhado de lajes: a empena é de alvenaria, então sobe com a parede e leva a cor dela (o telhado só põe as águas).
  if (k.roof === 'lajes' && k.body !== 'round') {
    const gh = (w / 2) * Math.tan(LAJES_PITCH);
    for (const sg of [1, -1]) walls.push({ geo: tri([(-sg * w) / 2, h, (sg * d) / 2], [(sg * w) / 2, h, (sg * d) / 2], [0, h + gh, (sg * d) / 2]), color: k.tone ?? '#ffffff', tint: 1 });
    walls.push({ geo: new THREE.PlaneGeometry(0.012, 0.018).translate(0, h + gh * 0.42, d / 2 + Z_GLASS), color: '#2a2320' });
  }
  // Machiya: a empena sob as duas águas de telha é da parede e leva a cor dela.
  if (k.roof === 'kirizuma' && k.body !== 'round') {
    const gh = edo.kirizumaRise(d) - 0.012;
    for (const sg of [1, -1]) walls.push({ geo: tri([(sg * w) / 2, h, (sg * d) / 2], [(sg * w) / 2, h, (-sg * d) / 2], [(sg * w) / 2, h + gh, 0]), color: k.tone ?? '#ffffff', tint: 1 });
  }
  // Nova Inglaterra: as empenas de tábua da Cape, da saltbox e do frontão do Revival Grego são parede, na cor dela.
  if (isIanqueRoof(k.roof) && k.body !== 'round') walls.push(...ianqueGables(k.roof, w, h, d).map((geo) => ({ geo, color: k.tone ?? '#ffffff', tint: 1 })));
  // Terraço egípcio: o parapeito é a própria parede que passa do piso do terraço, então sobe com ela e leva a cor dela.
  if (k.roof === 'terraco' && k.body !== 'round' && k.body !== 'terrace') walls.push(...parapet(w, d, h, TERRACO_RIM).map((geo) => ({ geo, color: k.tone ?? '#ffffff', tint: 1 })));
  // A casa de troncos não tem moldura pintada: a esquadria é da madeira dos troncos e a porta, de tábua escura (a cor do `trim` é a
  // da tábua pintada que vem nas eras seguintes).
  const laft = k.trimStyle === 'laft';
  const parts: Part[] = [...walls, ...windowsFor(k.body, win, w, h, d, k.bright, laft ? LAFT_END : k.trim, laft ? LAFT_GAP : doorColor(k), k.trimStyle === 'tijolo', k.trimStyle === 'batente', far, k.trimStyle === 'persiana')];
  if (k.trim) parts.push(...trimParts(k, win, w, h, d));
  const regional = gardenStudy && k.architecture;
  if (regional) parts.push(...regionalWallParts(k, win, w, h, d));
  if (k.body === 'terrace' && regional !== 'stepped') parts.push(...terraceWallParts(win, doorColor(k), k.bright, k.roof === 'terraco'));
  if (k.body === 'annex') {
    shift(parts, ANNEX.ox);
    const a = ANNEX;
    parts.push(
      k.trimStyle === 'laft'
        ? { geo: box(a.w, a.h, a.d, a.cx, 0, 0), color: new THREE.Color(LAFT_LOG).multiply(new THREE.Color(k.tone ?? '#ffffff')), bands: base(a.h) }
        : { geo: box(a.w, a.h, a.d, a.cx, 0, 0), color: k.tone ?? '#ffffff', tint: 1, bands: base(a.h) },
      { geo: new THREE.PlaneGeometry(0.026, 0.03).translate(a.cx, a.h * 0.65, a.d / 2 + Z_GLASS), color: win, glow: k.bright ?? 1, grad: VAO_GLASS(a.h * 0.65 - 0.015, 0.03) },
      { geo: new THREE.PlaneGeometry(0.026, 0.03).rotateY(Math.PI / 2).translate(a.cx + a.w / 2 + Z_GLASS, a.h * 0.65, 0), color: win, glow: k.bright ?? 1, grad: VAO_GLASS(a.h * 0.65 - 0.015, 0.03) },
    );
  }
  // Corpos fechados, para tirar as faces escondidas dentro deles (o cilindro da casa redonda só perde o fundo).
  const boxes: [number, number, number, number][] = k.body === 'round' ? [] : k.body === 'annex' ? [[ANNEX.ox, w, h, d], [ANNEX.cx, ANNEX.w, ANNEX.h, ANNEX.d]] : [[0, w, h, d]];
  const g = cullHidden(kit(parts, far), boxes);
  return k.scale ? g.scale(k.scale, k.scale, k.scale) : g;
}

/** Altura e espessura do parapeito do terraço egípcio (`roof: 'terraco'`). */
const TERRACO_RIM = 0.018, TERRACO_T = 0.009;
/** Parapeito em volta de uma laje de `w` por `d` na altura `y`: quatro muretas, as da frente e do fundo por cima das laterais. */
function parapet(w: number, d: number, y: number, hh: number): THREE.BufferGeometry[] {
  const t = TERRACO_T, e = 0.003;
  return [
    box(w + 2 * e, hh, t, 0, y, d / 2 + e - t / 2),
    box(w + 2 * e, hh, t, 0, y, -d / 2 - e + t / 2),
    box(t, hh, d + 2 * e - 2 * t, w / 2 + e - t / 2, y, 0),
    box(t, hh, d + 2 * e - 2 * t, -w / 2 - e + t / 2, y, 0),
  ];
}

// A sala recuada deixa o terraço aberto para a frente e a escada junto à lateral.
const STONE_ROOM = { w: 0.075, h: 0.062, d: 0.052, x: -0.017, z: -0.024, slab: 0.01 };

function regionalWallParts(k: HouseKind, win: Col, w: number, h: number, d: number): Part[] {
  const style = k.architecture;
  const parts: Part[] = [];
  if (style === 'ashlar' || style === 'stepped' || style === 'drum') {
    // Aduelas em torno da verga: a pedra destaca o portal da fachada de tufo.
    const z = d / 2 + Z_GLASS + 0.001, y = 0.052;
    const point = (r: number, i: number): V3 => [r * Math.cos(i * Math.PI / 5), y + r * Math.sin(i * Math.PI / 5), z];
    for (let i = 0; i < 5; i++) {
      const a = point(0.025, i), b = point(0.033, i), c = point(0.033, i + 1), e = point(0.025, i + 1);
      parts.push({ geo: tri(a, b, c), color: '#e8c4a1' }, { geo: tri(a, c, e), color: '#e8c4a1' });
      parts.push({ geo: tri([0, y, z], a, e), color: doorColor(k) });
    }
    if (style === 'stepped') {
      const r = STONE_ROOM, yy = h + r.slab;
      parts.push({ geo: box(r.w, r.h, r.d, r.x, yy, r.z), color: k.tone ?? '#fff', tint: 1, grad: [0.86, 1.06, yy, yy + r.h] });
      const front = r.z + r.d / 2 + Z_GLASS;
      parts.push({ geo: new THREE.PlaneGeometry(0.016, 0.023).translate(r.x - 0.019, yy + 0.033, front), color: win, glow: k.bright ?? 1 });
      if (k.body === 'terrace') {
        parts.push({ geo: new THREE.PlaneGeometry(0.025, 0.044).translate(r.x + 0.012, yy + 0.022, front), color: doorColor(k) });
        for (let i = 0; i < 5; i++) {
          const rise = ((i + 1) / 5) * yy;
          parts.push({ geo: box(0.023, rise, d / 5, w / 2 + 0.009, 0, d * (0.4 - i / 5)), color: k.tone ?? '#fff', tint: 1, grad: [0.8, 1, 0, yy] });
        }
      }
    }
  } else {
    // Juntas horizontais do tabuado, por trás das esquadrias.
    for (const z of [-1, 1]) for (const y of [0.32, 0.48, 0.64, 0.8]) {
      parts.push({
        geo: new THREE.PlaneGeometry(w, 0.0018).rotateY(z > 0 ? 0 : Math.PI).translate(0, h * y, z * (d / 2 + 0.001)),
        color: '#ded5cb', tint: 1,
      });
    }
  }
  return parts;
}

function regionalRoof(style: NonNullable<HouseKind['architecture']>, w: number, h: number, d: number): { parts: Part[]; top: number } {
  const overhang = 0.012, x = w / 2 + overhang, z = d / 2 + overhang;
  const surfaces = (geo: THREE.BufferGeometry, top: number): Part => ({ geo, color: '#fff', tint: 1, grad: [0.83, 1.09, h, top] });
  const ring = (hw: number, y: number, hd: number): V3[] => [[-hw, y, -hd], [hw, y, -hd], [hw, y, hd], [-hw, y, hd]];
  const deck = () => surfaces(box(w + 0.008, 0.01, d + 0.008, 0, h), h + 0.01);
  switch (style) {
    case 'saltbox': {
      // A cumeeira adiantada deixa a água de trás mais longa e baixa.
      const top = h + 0.072;
      const rearEave = h - (top - h) * overhang / (d * 0.71);
      const end = (xx: number): V3[] => [[xx, rearEave, -z], [xx, h, z], [xx, top, d * 0.21]];
      return { parts: [surfaces(loft([end(-x), end(x)]), top)], top };
    }
    case 'frontgable': {
      const top = h + 0.07;
      const end = (zz: number): V3[] => [[-x, h, zz], [x, h, zz], [0, top, zz]];
      return { parts: [surfaces(loft([end(-z), end(z)]), top)], top };
    }
    case 'federal': {
      const top = h + 0.043;
      return { parts: [surfaces(loft([ring(x, h, z), ring(0.001, top, d * 0.2)]), top)], top };
    }
    case 'ashlar': {
      const top = h + 0.025;
      return { parts: [deck(), ...parapet(w, d, h + 0.01, 0.015).map((geo) => surfaces(geo, top))], top };
    }
    case 'stepped': {
      const r = STONE_ROOM, top = h + r.slab + r.h + 0.009;
      return { parts: [deck(), surfaces(box(r.w + 0.009, 0.009, r.d + 0.009, r.x, top - 0.009, r.z), top)], top };
    }
    case 'drum': {
      const r = Math.min(w, d) * 0.43, drum = h + 0.026, top = drum + r * 0.74;
      const dome = new THREE.SphereGeometry(r, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.74, 1).translate(0, drum, 0);
      return { parts: [deck(), surfaces(cyl(r, r, drum - h - 0.01, 8, 0, h + 0.01), drum), surfaces(dome, top)], top };
    }
  }
}

/** Telhado de um tipo de casa, com a flâmula da última era e a escala da era. */
function houseRoof(k: HouseKind, far = false) {
  const r = roofGeometry(k.roof, k.body, k.chimney ?? false, k, k.architecture, far);
  const s = k.scale ?? 1;
  if (s !== 1) {
    r.geo.scale(s, s, s);
    r.top *= s;
    if (r.chim) r.chim = [r.chim[0] * s, r.chim[1] * s, r.chim[2] * s];
  }
  return r;
}

/** O que a casa leva no alto da cumeeira: o cata-vento, a bandeira do lugar ou a flâmula. */
function signalParts({ pennant, flag: banner, vane }: Pick<HouseKind, 'pennant' | 'flag' | 'vane'>, ox: number, top: number, far: boolean): Part[] {
  const parts: Part[] = [];
  if (vane) parts.push(...vaneParts(PRIMS, ox, top - 0.012));
  else if (pennant && banner) {
    // Mastro na cumeeira com a bandeira do lugar (`Theme.flag`), que tremula com a casa (`clothParts`).
    parts.push({ geo: cyl(0.0024, 0.003, 0.092, 5, ox, top - 0.012), color: '#3a3028' }, { geo: oct(0.0052).translate(ox, top + 0.083, 0), color: GOLD });
    for (const p of clothParts(banner, 0.058, 0.034, top + 0.058, far ? 2 : 5)) parts.push({ geo: p.geo.translate(ox, 0, 0), color: p.tint ? pennant : p.color });
  } else if (pennant) {
    // Mastro no alto do telhado e flâmula de rabo de andorinha, parada (a casa é instância estática).
    const px = ox, mh = 0.06;
    parts.push({ geo: cyl(0.0022, 0.0022, mh, 4, px, top - 0.012), color: '#3a3028' });
    const pts = [[0, 0], [0.042, -0.004], [0.03, -0.012], [0, 0], [0.03, -0.012], [0.042, -0.02], [0, 0], [0.042, -0.02], [0, -0.024]].map(([x, y]) => new THREE.Vector3(x, y, 0));
    // As duas faces: a mesma lista na ordem inversa.
    const flag = new THREE.BufferGeometry().setFromPoints([...pts, ...pts.slice().reverse()]).translate(px, top - 0.012 + mh, 0);
    parts.push({ geo: flag, color: pennant });
  }
  return parts;
}
/** O telhado de perto do passeio (`streetHouses.ts`) com o que a casa tem na cumeeira, à altura `top` dele. */
export function roofSignal(k: HouseKind, roof: THREE.BufferGeometry, top: number): THREE.BufferGeometry {
  const size = k.scale ?? 1, parts = signalParts(k, 0, top / size, false);
  if (!parts.length) return roof;
  const signal = kit(parts).scale(size, size, size), both = mergeGeometries([roof, signal])!;
  roof.dispose();
  signal.dispose();
  return both;
}

function roofGeometry(style: RoofStyle, body: BodyStyle, chimney: boolean | 'pedra', { pennant, flag: banner, vane }: Pick<HouseKind, 'pennant' | 'flag' | 'vane'> = {}, architecture?: HouseKind['architecture'], far = false): { geo: THREE.BufferGeometry; top: number; chim: [number, number, number] | null } {
  // Casa escavada da Capadócia (kits/escavadas.ts): o telhado é o alto da rocha ou o chapéu de basalto da chaminé.
  if (CARVED_ROOFS.has(style)) {
    const geo = sculpt(PRIMS, carvedParts(style as CarvedRoof, 'roof', { win: '#fff', door: DOOR, bright: 1, painted: false, far }));
    return { geo, top: carvedTop(style as CarvedRoof), chim: null };
  }
  const { w, h, d } = BODY[body];
  const o = 0.016; // beiral
  const parts: Part[] = [];
  let top = h;
  let chimTop: number | undefined;
  let chimW = 0.018;
  // Telhado que já sabe onde fica a lareira (as casas da Nova Inglaterra): a chaminé de tijolo vai ali.
  let chimSpot: Chimney | undefined;
  const round = body === 'round';
  const regional = gardenStudy ? architecture : undefined;
  if (regional && style !== 'reed' && style !== 'thatch') {
    const roof = regionalRoof(regional, w, h, d);
    parts.push(...roof.parts);
    top = roof.top;
  } else switch (style) {
    case 'flat': {
      parts.push({ geo: box(w + 0.01, 0.014, d + 0.01, 0, h), color: '#fff', tint: 1 });
      parts.push({ geo: box(w + 0.01, 0.012, 0.008, 0, h + 0.014, d / 2), color: '#fff', tint: 1 });
      parts.push({ geo: box(w + 0.01, 0.012, 0.008, 0, h + 0.014, -d / 2), color: '#fff', tint: 1 });
      top = h + 0.026;
      break;
    }
    case 'terraco': {
      if (body === 'terrace') {
        const aw = awningRoofParts(true);
        parts.push(...aw.parts);
        top = aw.top;
        break;
      }
      // Piso de barro batido dentro do parapeito (que é da parede) e o abrigo de esteira num canto do fundo: duas forquilhas
      // e a esteira de junco apoiada no parapeito, onde se dormia no calor e se guardava o grão.
      const fl = 0.006, mat = '#b89a5c';
      parts.push({ geo: box(w - 0.006, fl, d - 0.006, 0, h), color: '#fff', tint: 1 });
      const mx = -w / 2 + 0.036, mz0 = -d / 2 + 0.004, mz1 = -d / 2 + 0.05, yb = h + TERRACO_RIM + 0.012, yf = h + 0.03;
      const len = Math.hypot(mz1 - mz0, yb - yf), tilt = Math.atan2(yb - yf, mz1 - mz0);
      parts.push({ geo: new THREE.BoxGeometry(0.058, 0.003, len).rotateX(tilt).translate(mx, (yb + yf) / 2, (mz0 + mz1) / 2), color: mat, grad: [0.86, 1.08, yf, yb] });
      for (const x of [mx - 0.025, mx + 0.025]) parts.push({ geo: box(0.004, yf - h, 0.004, x, h, mz1 - 0.003), color: '#6a4a2a' });
      // Celeiro de barro em colmeia no canto oposto (o grão da casa ficava no terraço) e duas talhas ao lado.
      const gx = w / 2 - 0.03, gz = d / 2 - 0.032;
      parts.push({ geo: cyl(0.012, 0.017, 0.02, 7, gx, h + fl, gz), color: '#c9ae80', grad: [0.84, 1.06, h, h + 0.03] });
      parts.push({ geo: new THREE.ConeGeometry(0.012, 0.01, 7).translate(gx, h + fl + 0.025, gz), color: '#bfa372' });
      parts.push({ geo: cyl(0.004, 0.006, 0.012, 6, gx - 0.026, h + fl, gz + 0.004), color: '#a8553a' });
      top = h + TERRACO_RIM + 0.014;
      break;
    }
    case 'berco': {
      // Duas abóbadas de berço lado a lado, ao comprido: tijolo de barro, com o tímpano fechado nas pontas.
      const r = d / 4 + 0.003, len = w + 0.006;
      for (const z of [-d / 4, d / 4]) parts.push({ geo: new THREE.CylinderGeometry(r, r, len, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, h, z), color: '#fff', tint: 1, grad: [0.86, 1.08, h, h + r] });
      parts.push({ geo: box(len, 0.006, d + 0.008, 0, h - 0.004), color: '#fff', tint: 1 });
      top = h + r;
      break;
    }
    case 'awning': {
      const aw = awningRoofParts();
      parts.push(...aw.parts);
      top = aw.top;
      break;
    }
    case 'dome': {
      const r = Math.max(w, d) / 2 + 0.004;
      // Sem `glow`: a cúpula não é janela, e com ele a vila ficava salpicada de bolas acesas à noite.
      parts.push({ geo: new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, h, 0), color: '#fff', tint: 1 });
      top = h + r;
      break;
    }
    case 'cone': {
      const r = (round ? w / 2 : Math.max(w, d) / 2) + o;
      const rh = 0.09;
      parts.push({ geo: cone(r, rh, round ? 12 : 4, 0, h, 0).rotateY(round ? 0 : Math.PI / 4), color: '#fff', tint: 1, bands: roofBands(h, h + rh) });
      top = h + rh;
      break;
    }
    case 'canal':
    case 'canal4': {
      const c = (style === 'canal4' ? prov.canalHipRoof : prov.canalRoof)(TOOLS, w, h, d);
      parts.push(...c.parts);
      top = c.top;
      break;
    }
    case 'kirizuma':
    case 'irimoya':
    case 'kayabuki': {
      const c = (style === 'kirizuma' ? edo.kirizumaRoof : style === 'irimoya' ? edo.irimoyaRoof : edo.kayabukiRoof)(TOOLS, w, h, d);
      parts.push(...c.parts);
      top = c.top;
      break;
    }
    case 'cape':
    case 'grega':
    case 'saltbox':
    case 'federal': {
      const c = ianqueRoof(TOOLS, style, w, h, d);
      parts.push(...c.parts);
      top = c.top;
      chimSpot = c.chim;
      break;
    }
    case 'colonial': {
      const c = colonialRoof(TOOLS, w, h, d);
      parts.push(...c.parts);
      top = c.top;
      break;
    }
    case 'hip': {
      const rh = 0.07;
      const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);
      g.scale(w + o * 2, rh, d + o * 2).translate(0, h + rh / 2, 0);
      parts.push({ geo: g, color: '#fff', tint: 1, bands: roofBands(h, h + rh) });
      top = h + rh;
      break;
    }
    case 'pagoda': {
      const a = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(w + 0.05, 0.05, d + 0.05).translate(0, h + 0.025, 0);
      const b = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(w * 0.62, 0.06, d * 0.62).translate(0, h + 0.06, 0);
      parts.push({ geo: a, color: '#fff', tint: 1, bands: roofBands(h, h + 0.05) }, { geo: b, color: '#fff', tint: 1, bands: roofBands(h + 0.03, h + 0.09) });
      parts.push({ geo: box(w * 0.5, 0.02, d * 0.5, 0, h + 0.02), color: '#fff', tint: 1 });
      top = h + 0.09;
      break;
    }
    case 'sape': {
      // Sapé: duas águas grossas de capim com a cumeeira ao comprido e o beiral para a rua (a casa de pau a pique). A cor é a
      // do capim seco; a da instância só a varia de leve.
      const rh = 0.075, ov = 0.026;
      const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
      g.scale(w + ov, rh / 1.5, (d + ov * 1.6) / 1.732).translate(0, h + rh / 3, 0);
      parts.push({ geo: g, color: '#c2a868', tint: 0.2, bands: roofBands(h, h + rh) });
      parts.push({ geo: ridge(w + ov + 0.006, h + rh + 0.003), color: '#9c8650' });
      top = h + rh;
      break;
    }
    case 'thatch': {
      const r = d / 2 + o * 0.8;
      // Meio cilindro deitado: o arco fica para cima depois do rotateZ.
      const g = new THREE.CylinderGeometry(r, r, w + o * 1.5, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
      g.scale(1, 0.8, 1).translate(0, h, 0);
      parts.push({ geo: g, color: '#fff', tint: 1, bands: roofBands(h, h + r * 0.8) });
      top = h + r * 0.8;
      break;
    }
    case 'chalet': {
      // Chalé alpino: duas águas de pouca inclinação (~24°) com a cumeeira ao longo de z e o beiral largo dos quatro lados. Cada
      // água é uma laje de duas camadas (a madeira escura por baixo, a cobertura na cor do telhado por cima), não um prisma
      // cheio: sob o beiral se vê a parede e a empena de tábua. Pedras seguram a cobertura, como nas tabuinhas de verdade.
      const es = 0.026, ef = 0.032, t = 0.006, pitch = 0.42;
      const sx = w / 2 + es, len = d + ef * 2, tan = Math.tan(pitch), cos = Math.cos(pitch), sin = Math.sin(pitch);
      const yEave = h - es * tan, yRidge = yEave + sx * tan, L = sx / cos + 0.004;
      for (const sg of [-1, 1]) {
        const slab = (grow: number, lift: number) => new THREE.BoxGeometry(L + grow, t, len + grow).rotateZ(-sg * pitch).translate((sg * sx) / 2 + sg * sin * lift, (yEave + yRidge) / 2 + cos * lift, 0);
        parts.push({ geo: slab(0.006, t / 2), color: '#4a392d' });
        // Gradiente no lugar das faixas de telha: fatiar a laje inclinada triplicava os triângulos dela.
        parts.push({ geo: slab(0, t * 1.5), color: '#fff', tint: 1, grad: [0.9, 1.07, yEave, yRidge + t * 2] });
        // Três pedras por água, a meia altura.
        for (const kz of [-0.3, 0.02, 0.31]) {
          const px = sg * sx * (0.5 + kz * 0.2), py = yRidge - Math.abs(px) * tan + t * 2 / cos + 0.002;
          // Seixo achatado e irregular, meio enterrado na cobertura: a caixinha clara lia como um tijolo solto.
          const k = Math.round(kz * 10) + (sg > 0 ? 5 : 0), big = 0.85 + (((k * 7) % 5) + 5) % 5 * 0.09;
          parts.push({ geo: jitter(new THREE.OctahedronGeometry(0.0088 * big, 0), 0.0016, 60 + k).scale(1.15, 0.5, 0.9).rotateY(kz * 7.3 + sg).rotateZ(-sg * pitch).translate(px, py, kz * len), color: k % 2 ? '#77776f' : '#6a6a66' });
        }
      }
      parts.push({ geo: ridge(len + 0.008, yRidge + t * 2 / cos + 0.004, 0, true), color: '#3e3028' });
      const gh = (w / 2) * tan;
      for (const sg of [1, -1]) {
        const z = sg * (d / 2);
        // Empena de tábua, no plano da parede; na da rua, a portinhola do sótão.
        parts.push({ geo: tri([(-sg * w) / 2, h, z], [(sg * w) / 2, h, z], [0, h + gh, z]), color: '#5b4333', grad: [1.06, 0.84, h, h + gh] });
        if (sg > 0) parts.push({ geo: new THREE.PlaneGeometry(0.018, 0.016).translate(0, h + gh * 0.36, z + 0.001), color: '#241c17' });
      }
      top = yRidge + t * 2;
      chimTop = top + 0.004;
      chimW = 0.014;
      break;
    }
    case 'lajes': {
      // Lajes de pedra (piode, lose): duas águas baixas com a cumeeira ao longo de z, cada uma em três fiadas grossas que se
      // sobrepõem em degrau, a de cima sobre a de baixo, e pedras de cumeeira. Beiral curto. A empena é da parede (`wallGeometry`).
      const es = 0.014, ef = 0.016, t = 0.0065, tan = Math.tan(LAJES_PITCH), cos = Math.cos(LAJES_PITCH), sin = Math.sin(LAJES_PITCH);
      const sx = w / 2 + es, len = d + ef * 2, yEave = h - es * tan, yRidge = yEave + sx * tan, L = sx / cos;
      for (const sg of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const u0 = i / 3, u1 = Math.min(1, (i + 1) / 3 + 0.06), um = (u0 + u1) / 2, lift = t / 2 + i * 0.0028;
          const g = new THREE.BoxGeometry((u1 - u0) * L, t, len - (i % 2) * 0.007).rotateZ(-sg * LAJES_PITCH);
          parts.push({ geo: g.translate(sg * (sx - um * L * cos + sin * lift), yEave + um * L * sin + cos * lift, 0), color: ['#e4e4e4', '#ffffff', '#f1f1f1'][i], tint: 1 });
        }
      }
      top = yRidge + t + 0.008;
      parts.push({ geo: box(0.016, 0.006, len - 0.004, 0, top - 0.006), color: '#d6d6d6', tint: 1 });
      chimTop = top + 0.006;
      chimW = 0.016;
      break;
    }
    case 'reed': {
      // Junco: duas águas íngremes e grossas com a cumeeira ao longo de z, a empena de tábua para a rua (a casa de madeira de
      // antes do tijolo). A cor é a do junco curtido; a da instância só a varia de leve.
      const rh = 0.105, ov = 0.03;
      const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
      g.scale(d + ov, rh / 1.5, (w + ov) / 1.732).translate(0, h + rh / 3, 0).rotateY(Math.PI / 2);
      parts.push({ geo: g, color: '#a89a72', tint: 0.22, bands: roofBands(h, h + rh) });
      parts.push({ geo: ridge(d + ov + 0.006, h + rh + 0.003, 0, true), color: '#7f7556' });
      for (const sg of [1, -1]) {
        const z = sg * (d / 2 + ov / 2 + 0.0015), gh = rh * (w / (w + ov));
        // Empena de tábua escura, com a portinhola do sótão.
        const gable = tri([(-sg * w) / 2, h, z], [(sg * w) / 2, h, z], [0, h + gh, z]);
        parts.push({ geo: gable, color: '#4c3b2e', grad: [1.05, 0.8, h, h + gh] });
        parts.push({ geo: new THREE.PlaneGeometry(0.02, 0.026).rotateY(sg > 0 ? 0 : Math.PI).translate(0, h + gh * 0.34, z + sg * 0.001), color: '#241c17' });
      }
      top = h + rh;
      break;
    }
    case 'stepgable':
    case 'bell':
    case 'spout':
    case 'neck': {
      const rh = style === 'stepgable' ? 0.085 : 0.1;
      const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
      g.scale(d + 0.01, rh / 1.5, (w + 0.01) / 1.732).translate(0, h + rh / 3, 0).rotateY(Math.PI / 2);
      parts.push({ geo: g, color: '#fff', tint: 1, bands: roofBands(h, h + rh) });
      // Empena escalonada na fachada: degraus da cor da parede (tijolo). Sino e pescoço: kits/holanda.ts.
      if (style !== 'stepgable') parts.push(...dutchGableParts(style, w, d, h, rh, '#a04c34', '#e4d8bc'));
      else
        for (const z of [d / 2 + 0.004, -d / 2 - 0.004]) {
          for (let s = 0; s < 3; s++) {
            const sw = w * (1 - s * 0.3);
            parts.push({ geo: box(sw, rh / 3 + 0.006, 0.012, 0, h + (s * rh) / 3, z), color: '#9a4a32' });
          }
        }
      top = style === 'stepgable' ? h + rh : style === 'spout' ? h + rh * 1.2 : h + rh * 1.4;
      // A chaminé mede-se pela cumeeira, não pelo remate da empena (que passa dela): senão vira um pilar acima do frontão.
      chimTop = h + rh + 0.012;
      break;
    }
    default: {
      // gable / turf: prisma com cumeeira ao longo de x.
      // steep: águas bem inclinadas e beiral curto; cross: um segundo telhado cruza o primeiro.
      const rh = style === 'turf' ? 0.06 : style === 'steep' ? 0.125 : 0.07;
      const oe = style === 'steep' ? 0.008 : o;
      const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
      g.scale(w + oe * 2, rh / 1.5, (d + oe * 2) / 1.732).translate(0, h + rh / 3, 0);
      if (style === 'turf' && turfStudy) {
        // Turfa: relva no telhado inteiro, na cor dela (a cor sorteada não a tinge: a casa que só ganha turfa numa era tem telha
        // vermelha sorteada), a cumeeira um tom abaixo, e no beiral a borda clara da casca de bétula sobre o tronco que segura a terra.
        parts.push({ geo: g, color: TURF, bands: roofBands(h, h + rh) });
        parts.push({ geo: ridge(w + oe * 2 + 0.004, h + rh), color: '#5c583a' });
        for (const sg of [1, -1]) {
          const z = sg * (d / 2 + oe);
          parts.push({ geo: box(w + oe * 2 + 0.003, 0.004, 0.009, 0, h - 0.001, z), color: '#d9cdb2' });
          parts.push({ geo: cyl(0.0045, 0.0045, w + oe * 2 + 0.006, 5, 0, -(w + oe * 2 + 0.006) / 2).rotateZ(Math.PI / 2).translate(0, h - 0.004, z + sg * 0.003), color: '#4e3b2c' });
        }
      } else {
        parts.push({ geo: g, color: '#fff', tint: 1, bands: roofBands(h, h + rh) });
        if (style === 'turf') parts.push({ geo: box(w + o * 2 + 0.004, 0.01, 0.01, 0, h + rh - 0.004), color: '#6a8a3a' });
        // Fio de cumeeira: a cor do próprio telhado bem mais escura.
        else parts.push({ geo: ridge(w + oe * 2 + 0.004, h + rh), color: '#8c8c8c', tint: 1 });
        // Beiral escuro: o telhado se destaca do chão mesmo quando tem a cor dele (neve).
        for (const z of [d / 2 + oe, -d / 2 - oe]) parts.push({ geo: box(w + oe * 2 + 0.003, 0.007, 0.008, 0, h - 0.005, z), color: '#3e3530' });
      }
      top = h + rh;
      if (style === 'cross') {
        const rc = rh * 1.35;
        const c = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
        c.scale(d + o * 2 + 0.034, rc / 1.5, (w * 0.56) / 1.732).translate(0, h + rc / 3, 0).rotateY(Math.PI / 2);
        parts.push({ geo: c, color: '#fff', tint: 1, bands: roofBands(h, h + rc) });
        parts.push({ geo: ridge(d + o * 2 + 0.038, h + rc, 0, true), color: '#8c8c8c', tint: 1 });
        top = h + rc;
      }
    }
  }
  // Anexo: o telhado principal desliza com o corpo e um telhado baixo cobre o volume ao lado.
  const ox = body === 'annex' ? ANNEX.ox : 0;
  if (ox) {
    shift(parts, ox);
    const a = ANNEX;
    if (style === 'flat') parts.push({ geo: box(a.w + 0.01, 0.012, a.d + 0.01, a.cx, a.h), color: '#fff', tint: 1 });
    else {
      const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
      g.scale(a.w + 0.012, a.rh / 1.5, (a.d + o * 1.4) / 1.732).translate(a.cx, a.h + a.rh / 3, 0);
      parts.push({ geo: g, color: '#fff', tint: 1, bands: roofBands(a.h, a.h + a.rh) });
      parts.push({ geo: ridge(a.w + 0.016, a.h + a.rh, a.cx), color: '#8c8c8c', tint: 1 });
    }
  }
  let chim: [number, number, number] | null = null;
  if (chimney && chimSpot && !round && !ox) {
    const c = ianqueChimney(TOOLS, chimSpot, h);
    parts.push(...c.parts);
    chim = c.mouth;
  } else if (chimney && style === 'turf' && turfStudy && !round) {
    // Casa de turfa: sem chaminé, a fumaça sai da abertura de fumaça na água do telhado (o *ljore*), uma caixinha de tábua com a
    // tampa de turfa. Fica no mesmo x e z da chaminé das outras casas: a fumaça do mundo sai desse ponto em todas as eras (só a
    // altura acompanha a era, `Lib.setEra`), e a casa que só tem turfa no começo trocaria de lugar de fumaça.
    const vx = w * 0.26 + ox, vz = -d * 0.12;
    const vy = h + (top - h) * (1 - Math.abs(vz) / (d / 2 + o)) - 0.006;
    parts.push({ geo: box(0.022, 0.024, 0.018, vx, vy, vz), color: '#3a2c22' });
    parts.push({ geo: box(0.03, 0.004, 0.026, vx, vy + 0.024, vz), color: TURF });
    chim = [vx, vy + 0.03, vz];
  } else if (chimney && style !== 'dome' && !round) {
    // Na empena holandesa a cumeeira corre para o fundo e a água é íngreme: a chaminé sai junto da cumeeira, senão vira um poste.
    const cx = w * (chimTop === undefined ? 0.26 : 0.13) + ox;
    const ct = chimTop ?? top;
    const cy = style === 'flat' ? h + 0.02 : h + (ct - h) * 0.45;
    const brick = regional === 'saltbox' || regional === 'federal';
    const px = regional === 'saltbox' ? 0 : cx;
    const pz = regional === 'saltbox' ? d * 0.21 : -d * 0.12;
    const mouth = ct + chimW;
    // Chaminé de pedra (`chimney: 'pedra'`, a casa de tábua nórdica): mais larga, cinza, com a laje por cima.
    const stone = chimney === 'pedra';
    const cw = stone ? chimW * 1.25 : chimW;
    parts.push({ geo: box(cw, ct - cy + chimW, cw, px, cy, pz), color: brick ? '#883e2c' : stone ? '#8a8781' : '#7a6a60', grad: stone ? [0.8, 1.05, cy, mouth] : undefined });
    if (brick) parts.push({ geo: box(chimW + 0.006, 0.004, chimW + 0.006, px, mouth - 0.004, pz), color: '#5a3c31' });
    if (stone) parts.push({ geo: box(cw + 0.008, 0.004, cw + 0.008, px, mouth + 0.003, pz), color: '#5f5c57' });
    chim = [px, mouth + 0.012, pz];
  }
  parts.push(...signalParts({ pennant, flag: banner, vane }, ox, top, far));
  return { geo: kit(parts, far), top, chim };
}

// ---------------------------------------------------------------- árvores

/** Copas de poucas faces (icosaedro, cones de 5 lados): a mata em massa tem 2 a 3× mais árvores por peça, e `softCanopy` alisa as normais. */
function treeGeometry(geo: TreeGeo, trunk: Col): THREE.BufferGeometry {
  const T = (h: number, r = 0.02) => ({ geo: cyl(r * 0.7, r, h, 5), color: trunk, grad: [0.8, 1.05, 0, h] as [number, number, number, number] });
  switch (geo) {
    case 'conifer':
      return kit([
        ...(farTree ? [] : [T(0.1)]), // de longe o tronco some sob a primeira saia
        { geo: cone(0.11, 0.2, 5, 0, 0.09), color: '#fff', tint: 1, grad: [0.78, 1.0, 0.09, 0.47] },
        { geo: cone(0.085, 0.17, 5, 0, 0.2), color: '#fff', tint: 1, grad: [0.85, 1.05, 0.09, 0.47] },
        { geo: cone(0.055, 0.14, 5, 0, 0.31), color: '#fff', tint: 1, grad: [0.9, 1.1, 0.09, 0.47] },
      ]);
    case 'round':
      return kit([...(farTree ? [] : [T(0.13)]), { geo: jitter(ico(0.1, 0), 0.018, 1).scale(1, 1.1, 1).translate(0, 0.21, 0), color: '#fff', tint: 1, grad: [0.8, 1.08, 0.1, 0.32] }]);
    case 'atlantic':
      return atlanticGeometry(TOOLS, trunk, farTree);
    case 'puff':
      // Copa gorda: mais larga que alta, tronco curto. É a silhueta pesada da mata.
      return kit([...(farTree ? [] : [T(0.09, 0.022)]), { geo: jitter(ico(0.098, 0), 0.018, 12).scale(1.28, 0.95, 1.28).translate(0, 0.18, 0), color: '#fff', tint: 1, grad: [0.78, 1.08, 0.08, 0.3] }]);
    case 'spire':
      // Abeto estreito: dois cones esguios, bem mais altos que largos (o conifer tem 3 saias largas).
      return kit([
        ...(farTree ? [] : [T(0.1, 0.016)]),
        { geo: cone(0.06, 0.22, 5, 0, 0.08), color: '#fff', tint: 1, grad: [0.78, 1.0, 0.08, 0.5] },
        { geo: cone(0.04, 0.2, 5, 0, 0.24), color: '#fff', tint: 1, grad: [0.88, 1.1, 0.08, 0.5] },
      ]);
    case 'blossom':
      return kit([
        T(0.14),
        { geo: jitter(ico(0.085, 0), 0.02, 2).translate(0.035, 0.2, 0.01), color: '#fff', tint: 1, grad: [0.85, 1.08, 0.12, 0.34] },
        { geo: jitter(ico(0.075, 0), 0.02, 3).translate(-0.045, 0.22, -0.02), color: '#fff', tint: 1, grad: [0.85, 1.08, 0.12, 0.34] },
        { geo: jitter(ico(0.065, 0), 0.02, 4).translate(0, 0.28, 0.02), color: '#fff', tint: 1, grad: [0.85, 1.08, 0.12, 0.34] },
      ]);
    case 'palm': {
      // D53: a copa tinha 7 folhas finas e sumia de longe (silhueta). Agora são 9 folhas mais largas e uma coroa cheia no topo
      // (o miolo de onde elas saem), que dá volume a distância; de perto continua uma palmeira de folhas arqueadas.
      const parts: Part[] = [];
      let x = 0;
      for (let i = 0; i < 4; i++) {
        parts.push({ geo: cyl(0.015, 0.019, 0.085, 5, x, i * 0.082, 0), color: trunk, grad: [0.85, 1.05, 0, 0.34] });
        x += 0.008;
      }
      parts.push({ geo: oct(0.045).scale(1.15, 0.6, 1.15).translate(x + 0.005, 0.325, 0.005), color: '#fff', tint: 1, grad: [0.85, 1.1, 0.2, 0.35] });
      for (let i = 0; i < 9; i++) {
        const leaf = new THREE.ConeGeometry(0.042, 0.22, 3, 1).rotateZ(-Math.PI / 2 - 0.5).translate(0.095, 0.32, 0).rotateY((i / 9) * Math.PI * 2 + 0.3);
        parts.push({ geo: leaf.translate(x, 0, 0), color: '#fff', tint: 1 });
      }
      parts.push({ geo: oct(0.014).translate(x + 0.01, 0.315, 0.01), color: '#6a4a2a' });
      return kit(parts);
    }
    case 'crystal':
      return kit([
        { geo: oct(0.06).scale(1, 2.6, 1).translate(0, 0.15, 0), color: '#fff', tint: 1 },
        { geo: oct(0.04).scale(1, 2.4, 1).rotateZ(0.35).translate(0.06, 0.09, 0.02), color: '#fff', tint: 1 },
        { geo: oct(0.035).scale(1, 2.2, 1).rotateZ(-0.4).translate(-0.05, 0.08, -0.03), color: '#fff', tint: 1 },
      ]);
    case 'poplar':
      return kit(poplarParts(trunk, farTree));
    case 'cypress':
      return kit([T(0.06, 0.016), { geo: jitter(ico(0.1, 0), 0.012, 5).scale(0.42, 2.0, 0.42).translate(0, 0.25, 0), color: '#fff', tint: 1, grad: [0.75, 1.05, 0.05, 0.45] }]);
    case 'olive':
      return kit([
        { geo: cyl(0.014, 0.024, 0.09, 5).rotateZ(0.25), color: trunk },
        { geo: cyl(0.012, 0.016, 0.06, 5).rotateZ(-0.5).translate(0.03, 0.06, 0), color: trunk },
        { geo: jitter(ico(0.1, 0), 0.02, 6).scale(1.35, 0.62, 1.2).translate(0.01, 0.15, 0), color: '#fff', tint: 1, grad: [0.8, 1.1, 0.1, 0.2] },
      ]);
    case 'oak':
      return kit([
        T(0.13, 0.028),
        { geo: jitter(ico(0.09, 0), 0.02, 7).translate(0, 0.25, 0), color: '#fff', tint: 1, grad: [0.78, 1.08, 0.12, 0.34] },
        { geo: jitter(ico(0.072, 0), 0.016, 8).translate(0.07, 0.19, 0.02), color: '#fff', tint: 1, grad: [0.78, 1.08, 0.12, 0.34] },
        { geo: jitter(ico(0.072, 0), 0.016, 9).translate(-0.06, 0.2, -0.03), color: '#fff', tint: 1, grad: [0.78, 1.08, 0.12, 0.34] },
      ]);
    case 'birch':
      return kit([
        { geo: cyl(0.011, 0.015, 0.22, 5), color: '#ece8e0' },
        { geo: cyl(0.0155, 0.0155, 0.008, 5, 0, 0.05), color: '#3a3430' },
        { geo: cyl(0.0145, 0.0145, 0.008, 5, 0, 0.11), color: '#3a3430' },
        { geo: jitter(ico(0.06, 0), 0.015, 10).scale(0.9, 1.4, 0.9).translate(0.01, 0.24, 0), color: '#fff', tint: 1, grad: [0.85, 1.1, 0.15, 0.32] },
        { geo: jitter(ico(0.045, 0), 0.012, 11).translate(-0.03, 0.18, 0.02), color: '#fff', tint: 1 },
      ]);
    case 'cactus':
      return kit([
        { geo: cyl(0.022, 0.026, 0.26, 8), color: '#fff', tint: 1, grad: [0.85, 1.05, 0, 0.26] },
        { geo: new THREE.SphereGeometry(0.022, farTree ? 4 : 8, farTree ? 2 : 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.26, 0), color: '#fff', tint: 1 },
        { geo: cyl(0.013, 0.013, 0.05, 6).rotateZ(Math.PI / 2).translate(0.04, 0.12, 0), color: '#fff', tint: 1 },
        { geo: cyl(0.013, 0.014, 0.08, 6, 0.064, 0.12, 0), color: '#fff', tint: 1 },
        { geo: cyl(0.012, 0.012, 0.04, 6).rotateZ(Math.PI / 2).translate(-0.035, 0.08, 0), color: '#fff', tint: 1 },
        { geo: cyl(0.012, 0.013, 0.06, 6, -0.055, 0.08, 0), color: '#fff', tint: 1 },
      ]);
    case 'bamboo': {
      const parts: Part[] = [];
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const r = 0.012 + (i % 3) * 0.018;
        const h = 0.28 + (i % 4) * 0.05;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        parts.push({ geo: cyl(0.0055, 0.0065, h, 4, x, 0, z).rotateZ((x > 0 ? -1 : 1) * 0.06), color: '#fff', tint: 1, grad: [0.75, 1.0, 0, 0.4] });
        parts.push({ geo: cone(0.028, 0.07, 4, x, h - 0.05, z).rotateY(a), color: '#fff', tint: 1, grad: [0.9, 1.1, 0.2, 0.45] });
      }
      return kit(parts);
    }
    case 'araucaria': {
      const parts: Part[] = [T(0.36, 0.018)];
      for (const [x, y, z, r] of [
        [0, 0.36, 0, 0.1],
        [0.05, 0.3, 0.02, 0.07],
        [-0.05, 0.31, -0.02, 0.07],
      ] as const) {
        parts.push({ geo: cone(r, 0.05, 8, x, y, z).rotateX(Math.PI).translate(0, 2 * y + 0.05, 0), color: '#fff', tint: 1, grad: [0.8, 1.05, y, y + 0.05] });
        parts.push({ geo: cone(r * 0.95, 0.03, 8, x, y + 0.045, z), color: '#fff', tint: 1 });
      }
      return kit(parts);
    }
    case 'willow': {
      // Copa baixa e larga com cortina de ramos: cones de ponta para baixo em volta.
      const parts: Part[] = [
        { geo: cyl(0.016, 0.026, 0.15, 5).rotateZ(0.12), color: trunk, grad: [0.8, 1.05, 0, 0.15] },
        { geo: jitter(ico(0.09, 0), 0.016, 31).scale(1.25, 0.6, 1.25).translate(0.015, 0.2, 0), color: '#fff', tint: 1, grad: [0.85, 1.1, 0.15, 0.25] },
      ];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        const h = 0.13 + (i % 3) * 0.025;
        const strand = new THREE.ConeGeometry(0.03, h, 4).rotateX(Math.PI).translate(0.015 + Math.cos(a) * 0.088, 0.205 - h / 2, Math.sin(a) * 0.088);
        parts.push({ geo: strand, color: '#fff', tint: 1, grad: [0.72, 1.0, 0.07, 0.2] });
      }
      return kit(parts);
    }
    case 'umbrella':
      return kit([
        { geo: cyl(0.012, 0.02, 0.17, 5).rotateZ(0.1), color: trunk, grad: [0.8, 1.05, 0, 0.17] },
        { geo: cyl(0.01, 0.012, 0.1, 5).rotateZ(-0.18).translate(-0.006, 0.16, 0), color: trunk },
        { geo: jitter(ico(0.1, 0), 0.016, 32).scale(1.55, 0.36, 1.45).translate(0.006, 0.27, 0), color: '#fff', tint: 1, grad: [0.72, 1.1, 0.24, 0.3] },
      ]);
    case 'niwaki':
      return niwakiGeometry(trunk, farTree);
    // Árvores-assinatura do estudo da vegetação (kits/flora.ts).
    case 'pollard':
    case 'alder':
    case 'doum':
    case 'sugi':
    case 'momiji':
    case 'buriti':
    case 'tortuosa':
    case 'scots':
    case 'birchbare':
    case 'larch':
    case 'arolla':
    case 'ipe':
    case 'mango':
    case 'rowan':
    case 'akamatsu':
    case 'tamarisk':
    case 'plane':
    case 'aleppo':
    case 'oldolive':
    case 'elm':
    case 'oldelm':
    case 'whitepine':
    case 'sugarmaple':
    case 'openpoplar':
    case 'apricot':
    case 'apple':
    case 'orange':
      return kit(floraParts(geo, trunk, farTree));
    case 'waxpalm': {
      // Palmeira-de-cera dos Andes: o tronco claro e altíssimo é o que a identifica. D53: copa com 8 folhas largas e coroa cheia.
      const parts: Part[] = [{ geo: cyl(0.011, 0.015, 0.46, 5), color: '#d8d2c2', grad: [0.85, 1.05, 0, 0.46] }];
      parts.push({ geo: oct(0.032).scale(1.2, 0.65, 1.2).translate(0, 0.455, 0), color: '#fff', tint: 1, grad: [0.85, 1.1, 0.2, 0.35] });
      for (let i = 0; i < 8; i++) {
        const leaf = new THREE.ConeGeometry(0.036, 0.16, 3, 1).rotateZ(-Math.PI / 2 - 0.55).translate(0.068, 0.45, 0).rotateY((i / 8) * Math.PI * 2 + 0.4);
        parts.push({ geo: leaf, color: '#fff', tint: 1 });
      }
      parts.push({ geo: oct(0.014).translate(0, 0.45, 0), color: '#5a6a3a' });
      return kit(parts);
    }
  }
}

/**
 * `?arvores=base`: as árvores de antes das de miniatura (para capturas antes e depois com o mesmo build). Com o padrão, a espécie
 * que tem desenho de miniatura (`miniTree`, kits/arvore.ts) sai em três níveis de detalhe; as outras ficam como eram.
 */
let treeBase = false;
export function setTreeBase(on: boolean) {
  treeBase = on;
}
/** Na árvore de miniatura cada tufo tem a sua luz: a copa só puxa um tanto para o elipsoide, para o conjunto ter um lado claro. */
const MINI_SOFT = 0.4;

/** Suavidade da copa (`softCanopy`): as formas esguias ficam menos lisas, para a quina da copa existir de longe. */
const SOFT: Partial<Record<TreeGeo, number>> = { cypress: 0.45, spire: 0.5, sugi: 0.5, larch: 0.4, pollard: 0.6, whitepine: 0.4, openpoplar: 0.55, tamarisk: 0.4 };

/**
 * Copas perenes: a estação (primavera clara, outono ocre) não as tinge, só a neve (material `evergreen`). Também estão aqui as que
 * não são perenes e já trazem a cor de uma estação só (o bordo `momiji`, o ipê em flor, o bordo de outono, o damasqueiro em flor),
 * e a galharia nua da sorveira.
 */
const EVERGREEN: ReadonlySet<string> = new Set<TreeGeo>(['conifer', 'spire', 'cypress', 'umbrella', 'araucaria', 'bamboo', 'niwaki', 'sugi', 'scots', 'arolla', 'momiji', 'akamatsu', 'aleppo', 'whitepine', 'olive', 'oldolive', 'mango', 'orange', 'ipe', 'sugarmaple', 'apricot', 'rowan']);

/** Formas com ponta, folha ou cristal: a quina é a forma, então ficam facetadas. */
const FACETED: ReadonlySet<TreeGeo> = new Set<TreeGeo>(['crystal', 'cactus', 'palm', 'waxpalm', 'bamboo', 'doum', 'buriti', 'birchbare', 'rowan']);

/**
 * Copa arredondada: a normal das partes tingidas aponta do centro da copa (elipsoide do
 * tamanho dela), com um quarto da normal da face. A luz corre num gradiente, como a copa
 * pintada do Dorfromantik, em vez de acender faceta por faceta. O tronco continua plano.
 */
function softCanopy(g: THREE.BufferGeometry, soft = 0.75): THREE.BufferGeometry {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nrm = g.attributes.normal as THREE.BufferAttribute;
  const tint = g.attributes.tint as THREE.BufferAttribute;
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) if (tint.getX(i) > 0.5) box.expandByPoint(v.fromBufferAttribute(pos, i));
  if (box.isEmpty()) return g;
  const c = box.getCenter(new THREE.Vector3());
  const ext = box.getSize(new THREE.Vector3()).multiplyScalar(0.5).max(new THREE.Vector3(1e-3, 1e-3, 1e-3));
  // O centro desce um pouco: a copa fica mais clara no alto e escura embaixo, sem polo duro.
  c.y -= ext.y * 0.25;
  const f = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    if (tint.getX(i) <= 0.5) continue;
    v.fromBufferAttribute(pos, i).sub(c).divide(ext).divide(ext).normalize();
    f.fromBufferAttribute(nrm, i);
    v.multiplyScalar(soft).addScaledVector(f, 1 - soft).normalize();
    nrm.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/**
 * Volume da copa para o material: `vol` = (altura normalizada dentro da copa, 0 na base e 1 no topo; distância ao eixo da copa,
 * 0 no eixo e 1 na borda). Só os vértices tingidos (a copa) levam valor; o tronco fica em (0, 0) e não balança. A silhueta não muda.
 */
function crownVol(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const tint = g.attributes.tint as THREE.BufferAttribute;
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) if (tint.getX(i) > 0.5) box.expandByPoint(v.fromBufferAttribute(pos, i));
  const vol = new Float32Array(pos.count * 2);
  if (!box.isEmpty()) {
    const c = box.getCenter(new THREE.Vector3());
    const h = Math.max(box.max.y - box.min.y, 1e-3);
    const rx = Math.max((box.max.x - box.min.x) / 2, (box.max.z - box.min.z) / 2, 1e-3);
    for (let i = 0; i < pos.count; i++) {
      if (tint.getX(i) <= 0.5) continue;
      vol[i * 2] = THREE.MathUtils.clamp((pos.getY(i) - box.min.y) / h, 0, 1);
      vol[i * 2 + 1] = Math.min(Math.hypot(pos.getX(i) - c.x, pos.getZ(i) - c.z) / rx, 1);
    }
  }
  g.setAttribute('vol', new THREE.BufferAttribute(vol, 2));
  return g;
}

// ---------------------------------------------------------------- plantações

interface CropLayout {
  rowGap: number;
  step: number;
  scale: [number, number];
  /** Cada fileira com uma cor (tulipas, quinoa). */
  rowColor: boolean;
  /** Fração das posições da grade que ganham planta (omitido = todas): o gelo tem poucos buracos, não uma lavoura. */
  sparse?: number;
  /**
   * A fileira é uma sebe contínua (o chá do chabatake): cada planta vira um trecho `row:<estilo>` (kits/arrozal.ts) esticado até
   * o passo da fileira, com passo fixo (`TEA_ROW_STEP`, não cai com a qualidade: a sebe não pode abrir buracos).
   */
  row?: boolean;
}

export const CROP_LAYOUT: Record<CropStyle, CropLayout> = {
  wheat: { rowGap: 0.05, step: 0.04, scale: [0.95, 1.2], rowColor: false },
  barley: { rowGap: 0.05, step: 0.04, scale: [0.95, 1.15], rowColor: false },
  spelt: { rowGap: 0.05, step: 0.04, scale: [0.95, 1.15], rowColor: false },
  rice: { rowGap: 0.044, step: 0.036, scale: [0.9, 1.1], rowColor: false },
  corn: { rowGap: 0.06, step: 0.05, scale: [0.85, 1.1], rowColor: false },
  sugarcane: { rowGap: 0.065, step: 0.05, scale: [0.9, 1.15], rowColor: false },
  tulip: { rowGap: 0.036, step: 0.028, scale: [1.05, 1.3], rowColor: true },
  lavender: { rowGap: 0.052, step: 0.04, scale: [0.8, 1.0], rowColor: false },
  sunflower: { rowGap: 0.05, step: 0.036, scale: [1.05, 1.3], rowColor: false },
  vineyard: { rowGap: 0.065, step: 0.045, scale: [1, 1.1], rowColor: false },
  gobelet: { rowGap: 0.082, step: 0.078, scale: [0.9, 1.1], rowColor: false },
  cassava: { rowGap: 0.06, step: 0.048, scale: [0.85, 1.15], rowColor: false },
  papyrus: { rowGap: 0.06, step: 0.05, scale: [0.85, 1.15], rowColor: false },
  tea: { rowGap: 0.06, step: 0.05, scale: [0.95, 1.1], rowColor: false, row: true },
  coffee: { rowGap: 0.06, step: 0.05, scale: [0.9, 1.1], rowColor: false },
  coffeebloom: { rowGap: 0.06, step: 0.05, scale: [0.9, 1.1], rowColor: false },
  cotton: { rowGap: 0.055, step: 0.045, scale: [0.9, 1.1], rowColor: false },
  quinoa: { rowGap: 0.05, step: 0.042, scale: [0.9, 1.15], rowColor: true },
  potato: { rowGap: 0.058, step: 0.042, scale: [0.9, 1.1], rowColor: false },
  flax: { rowGap: 0.042, step: 0.03, scale: [0.95, 1.2], rowColor: false },
  bulb: { rowGap: 0.036, step: 0.028, scale: [1.05, 1.3], rowColor: true },
  mulberry: { rowGap: 0.066, step: 0.05, scale: [0.9, 1.1], rowColor: false },
  hydro: { rowGap: 0.06, step: 0.05, scale: [0.9, 1.1], rowColor: false },
  icefield: { rowGap: 0.1, step: 0.09, scale: [0.85, 1.25], rowColor: false, sparse: 0.6 },
  shock: { rowGap: 0.11, step: 0.1, scale: [0.9, 1.1], rowColor: false, sparse: 0.85 },
  pumpkin: { rowGap: 0.07, step: 0.06, scale: [0.85, 1.2], rowColor: false, sparse: 0.85 },
};

function tuft(n: number, h: number, w: number, spread: number, earAt: number, droop = 0, seed = 1): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  // De longe (`farCrop`): no máximo três folhas, mais largas na mesma conta, para o tufo cobrir quase o mesmo chão (com duas, as
  // folhas ficariam opostas, numa linha só).
  if (farCrop && n > 3) {
    w *= Math.sqrt(n / 3);
    n = 3;
  }
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + r() * 0.8;
    const hh = h * (0.8 + r() * 0.35);
    const bs = blade(hh, w, spread * (0.5 + r()), ang, earAt, droop);
    const ox = Math.cos(ang) * spread * 0.4, oz = Math.sin(ang) * spread * 0.4;
    for (const b of bs) out.push(b.translate(ox, 0, oz));
  }
  return out;
}

/**
 * Espelta, trigo e cevada (`EARS`): colmos finos, cada um com a sua espiga, que engorda no terço de baixo e afina para as duas pontas,
 * pende um pouco e acaba nas aristas (a barba da cevada é a mais comprida). A espiga leva a normal puxada para o céu e o degradê acima da
 * cor da instância: recebe a luz como o chão e lê como seara dourada; em lâmina de pé ela saía escura. Altura da cintura ao peito de
 * quem colhe: até 29/12/2026 o trigo e a cevada tinham de 0,11 a 0,14, até o dobro do aldeão (0,068). 54 a 63 triângulos por planta
 * (a lâmina tinha 15). De longe sobram quatro espigas compridas, até o pé.
 */
const EARS = {
  spelt: { seed: 29, n: 6, top: 0.05, ear: 0.024, w: 0.0044, lean: 0.006, out: 0.0135, awn: 0.004 },
  wheat: { seed: 3, n: 7, top: 0.037, ear: 0.018, w: 0.0042, lean: 0.005, out: 0.0165, awn: 0.005 },
  barley: { seed: 5, n: 7, top: 0.032, ear: 0.016, w: 0.0036, lean: 0.009, out: 0.0155, awn: 0.013 },
} as const;
function earGeometry(style: keyof typeof EARS): THREE.BufferGeometry {
  const E = EARS[style], stems: Part[] = [], ears: Part[] = [];
  let s: number = E.seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const n = farCrop ? 4 : E.n;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (farCrop ? 0 : r() * 0.8), c = Math.cos(a), k = Math.sin(a), out = E.out * (i % 3 === 0 && !farCrop ? 0.35 : 1) + (i % 2) * 0.004;
    const x = c * out, z = k * out, top = E.top + r() * 0.014 + (farCrop ? E.awn * 0.85 : 0), lean = E.lean + r() * 0.007;
    // Ponto do eixo da planta na altura `t` (0 no chão, 1 na ponta da espiga), `u` para fora e `e` de lado.
    const at = (t: number, u = 0, e = 0) => [x + c * (lean * 1.6 * t * t + u) - k * e, top * t, z + k * (lean * 1.6 * t * t + u) + c * e];
    const foot = farCrop ? 0 : 1 - E.ear / top, belly = farCrop ? 0 : foot + (1 - foot) * 0.36, w = farCrop ? E.w * 0.98 + E.awn * 0.11 : E.w;
    const ring = [0, 1, 2].map((j) => at(belly, Math.cos(j * 2.0944) * w, Math.sin(j * 2.0944) * w)), tip = at(1), neck = at(foot);
    const tone = 0.93 + r() * 0.16, grad: Part['grad'] = farCrop ? [1.45, 2.5, 0, top] : [tone * 1.6, tone * 2.9, top * foot, top];
    for (let j = 0; j < 3; j++) {
      ears.push({ geo: tri(ring[j], tip, ring[(j + 1) % 3]), color: '#fff', tint: 1, grad });
      if (!farCrop) ears.push({ geo: tri(neck, ring[j], ring[(j + 1) % 3]), color: '#fff', tint: 1, grad });
    }
    if (farCrop) continue;
    // Aristas: duas farpas que abrem da ponta.
    const long = E.awn / top;
    for (const e of [-1, 1]) stems.push({ geo: tri(at(0.93, 0, e * -0.0006), at(0.93, 0, e * 0.0014), at(1 + long, 0.002, e * E.awn * 0.42)), color: '#fff', tint: 1, grad: [1.5, 2.2, top * 0.9, top + E.awn] });
    stems.push({ geo: tri(at(0, 0, -0.0019), at(0, 0, 0.0019), at(foot + 0.08)), color: '#fff', tint: 1, grad: [0.72, 1.5, 0, top] });
  }
  const g = kit([...ears, ...stems]);
  const nor = g.attributes.normal as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < ears.length * 3; i++) {
    v.fromBufferAttribute(nor, i).add(new THREE.Vector3(0, 2.6, 0)).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/**
 * Plantação leve de longe (O6 do plano de otimização): a mesma planta de `cropGeometry`, com as mesmas cores, degradês e medidas,
 * montada com as primitivas de longe (`farTree` e `farCrop`: haste em cartão, cone de 4 lados, copa em octaedro, no máximo três
 * folhas por tufo, frutos em tetraedro, menos folhas nos kits que as contam). O `World` troca o lote inteiro por ela no zoom aberto, junto
 * com as árvores (`CloseTrees.setFarTrees`); a metade fina das plantas (`~`) já está escondida a essa distância.
 */
function cropFarGeometry(style: CropStyle, build: () => THREE.BufferGeometry | null = () => cropGeometry(style)): THREE.BufferGeometry | null {
  farTree = farCrop = true;
  try {
    return build();
  } finally {
    farTree = farCrop = false;
  }
}

function cropGeometry(style: CropStyle): THREE.BufferGeometry {
  const G = '#5f8a3a';
  const green = (g: THREE.BufferGeometry[]): Part[] => g.map((geo) => ({ geo, color: G }));
  const tinted = (g: THREE.BufferGeometry[], grad: [number, number, number, number]): Part[] => g.map((geo) => ({ geo, color: '#fff', tint: 1, grad }));
  switch (style) {
    case 'wheat':
    case 'barley':
    case 'spelt':
      return earGeometry(style);
    case 'rice':
      return kit(tinted(tuft(8, 0.047, farCrop ? 0.0053 : 0.0044, 0.018, 0.74, 0.006, 7), [0.68, 1.14, 0, 0.048]));
    case 'corn': {
      const parts: Part[] = [{ geo: cyl(0.004, 0.006, 0.13, 3), color: '#fff', tint: 1, grad: [0.7, 1, 0, 0.13] }];
      parts.push(...tinted(tuft(3, 0.075, 0.009, 0.03, 0.5, 0.02, 9), [0.7, 1.05, 0, 0.08]));
      parts.push({ geo: cone(0.012, 0.03, 3, 0, 0.125), color: '#e3c25a' });
      parts.push({ geo: oct(0.009).scale(0.8, 1.8, 0.8).translate(0.008, 0.07, 0), color: '#e8c860' });
      // Uma vez e meia quem colhe, não mais que o dobro.
      return kit(parts).scale(0.9, 0.7, 0.9);
    }
    case 'sugarcane': {
      const parts: Part[] = [];
      for (const [x, z, h] of [
        [0, 0, 0.15],
        [0.012, 0.01, 0.13],
        [-0.01, 0.008, 0.14],
      ])
        parts.push({ geo: cyl(0.0035, 0.0045, h, 3, x, 0, z), color: '#fff', tint: 1, grad: [0.65, 1, 0, 0.15] });
      parts.push(...tinted(tuft(4, 0.08, 0.007, 0.035, 0.5, 0.03, 11).map((g) => g.translate(0, 0.07, 0)), [0.8, 1.1, 0.07, 0.15]));
      return kit(parts).scale(0.95, 0.8, 0.95);
    }
    case 'tulip':
      return kit(tulipParts(false, farCrop));
    case 'lavender':
      return kit([
        ...green(tuft(2, 0.025, 0.006, 0.012, 0.5, 0, 17)),
        { geo: jitter(ico(0.024, 0), 0.004, 12).scale(1.25, 0.8, 0.85).translate(0, 0.034, 0), color: '#fff', tint: 1, grad: [0.72, 1.12, 0.02, 0.06] },
      ]);
    case 'sunflower':
      return kit([
        { geo: cyl(0.003, 0.004, 0.1, 3), color: G },
        ...green(tuft(2, 0.05, 0.01, 0.02, 0.5, 0.01, 19)),
        { geo: new THREE.CircleGeometry(0.026, 6).rotateY(Math.PI / 2).rotateZ(-0.3).translate(0.004, 0.1, 0), color: '#fff', tint: 1 },
        { geo: new THREE.CircleGeometry(0.009, 6).rotateY(Math.PI / 2).rotateZ(-0.3).translate(0.0055, 0.1, 0), color: '#5a3a1a' },
      ]);
    case 'vineyard':
      return kit([
        { geo: box(0.005, 0.07, 0.005), color: '#6a4a32' },
        { geo: jitter(ico(0.028, 0), 0.006, 13).scale(1.6, 0.9, 0.8).translate(0, 0.05, 0), color: '#fff', tint: 1, grad: [0.8, 1.05, 0.03, 0.08] },
        { geo: oct(0.007).translate(0.012, 0.03, 0.012), color: '#5a2a5a' },
        { geo: oct(0.007).translate(-0.014, 0.032, -0.012), color: '#5a2a5a' },
      ]);
    case 'papyrus': {
      if (!farCrop) return kit(papyrusParts());
      const parts: Part[] = [];
      for (const [x, z, h] of [
        [0, 0, 0.13],
        [0.012, -0.008, 0.11],
        [-0.01, 0.01, 0.12],
      ]) {
        parts.push({ geo: cyl(0.0018, 0.0025, h, 3, x, 0, z), color: '#fff', tint: 1, grad: [0.85, 1.25, 0, h] });
        parts.push({ geo: cone(0.0235, 0.012, 6, x, h - 0.006, z).rotateX(Math.PI).translate(0, 2 * h + 0.002, 0), color: '#fff', tint: 1, grad: [1.06, 1.12, 0, h] });
      }
      return kit(parts);
    }
    case 'tea':
      return kit([{ geo: jitter(ico(0.032, 0), 0.005, 14).scale(1.2, 0.7, 1).translate(0, 0.02, 0), color: '#fff', tint: 1, grad: [0.75, 1.1, 0, 0.04] }]);
    case 'coffeebloom':
      return farCrop ? coffeeBloomGeometry(TOOLS) : kit(coffeeBloomParts());
    case 'coffee':
      if (!farCrop) return kit(coffeeParts());
      return kit([
        { geo: jitter(ico(0.028, 0), 0.006, 15).scale(1.17, 1.24, 1.17).translate(0, 0.036, 0), color: '#fff', tint: 1, grad: [0.74, 1.12, 0, 0.065] },
        { geo: oct(0.006).translate(0.02, 0.035, 0.01), color: '#c0282a' },
        { geo: oct(0.006).translate(-0.018, 0.04, -0.012), color: '#c0282a' },
        { geo: oct(0.006).translate(0.004, 0.05, 0.022), color: '#c0282a' },
      ]);
    case 'cotton':
      return kit([
        { geo: jitter(ico(0.024, 0), 0.005, 16).translate(0, 0.03, 0), color: '#4f7a3a' },
        { geo: oct(0.009).translate(0.015, 0.045, 0.008), color: '#fff', tint: 1 },
        { geo: oct(0.009).translate(-0.014, 0.042, -0.01), color: '#fff', tint: 1 },
        { geo: oct(0.008).translate(0.002, 0.055, -0.004), color: '#fff', tint: 1 },
      ]);
    case 'quinoa':
      return kit([...green(tuft(3, 0.05, 0.006, 0.014, 0.5, 0, 21)), { geo: oct(0.012).scale(0.9, 2.2, 0.9).translate(0, 0.07, 0), color: '#fff', tint: 1, grad: [0.8, 1.1, 0.05, 0.1] }]);
    case 'potato':
      // Leira de terra com a touceira por cima; flores brancas e lilases salpicadas.
      return kit([
        { geo: jitter(ico(0.024, 0), 0.004, 33).scale(1.3, 0.45, 1.1).translate(0, 0.004, 0), color: '#6a4e34' },
        { geo: jitter(ico(0.024, 0), 0.005, 34).scale(1.2, 0.75, 1.1).translate(0, 0.024, 0), color: '#fff', tint: 1, grad: [0.72, 1.08, 0.008, 0.042] },
        { geo: oct(0.0055).translate(0.012, 0.042, 0.006), color: '#f4f0f6' },
        { geo: oct(0.0055).translate(-0.01, 0.04, -0.008), color: '#c8b0dc' },
      ]);
    case 'bulb':
      return kit(bulbParts());
    case 'shock':
      return ni.cornShockGeometry(PRIMS).scale(0.86, 0.78, 0.86);
    case 'pumpkin':
      return ni.pumpkinGeometry(PRIMS);
    case 'flax':
      return kit([
        ...green(tuft(4, 0.075, 0.0035, 0.01, 0.85, 0.004, 35)),
        ...[
          [0.006, 0.078, 0.003],
          [-0.006, 0.072, -0.004],
          [0.001, 0.084, -0.006],
        ].map(([x, y, z]) => ({ geo: oct(0.006).scale(1.2, 0.6, 1.2).translate(x, y, z), color: '#fff', tint: 1 })),
      ]).scale(1, 0.58, 1);
    case 'mulberry':
      // Amoreira cortada baixa (como nos amoreirais de seda): toco nodoso e copa redonda.
      return kit([
        { geo: cyl(0.005, 0.008, 0.04, 4), color: '#6a5040' },
        { geo: cyl(0.003, 0.004, 0.025, 4).rotateZ(0.6).translate(0.006, 0.03, 0), color: '#6a5040' },
        { geo: jitter(ico(0.03, 0), 0.006, 36).scale(1.1, 0.85, 1.1).translate(0, 0.058, 0), color: '#fff', tint: 1, grad: [0.75, 1.08, 0.035, 0.085] },
      ]);
    case 'gobelet': {
      // Vinha em taça (cepa baixa, sem estaca nem arame, Provença e Capadócia): o toco torto se abre em quatro braços curtos e
      // cada braço carrega um tufo de folhas; os quatro tufos fazem uma taça baixa e larga, com os cachos à sombra dela. As cepas ficam
      // soltas, com a terra à vista entre elas (`CROP_LAYOUT`): coladas, a vinha lia como um tapete de alface. Três braços e três tufos,
      // de madeira sem tampa (~110 triângulos): com quatro de cada e as tampas a cepa custava 160, e a vinha cobre meia Provença.
      // De longe o toco vira um cartão e os braços, que a taça esconde, saem.
      const stem = (rt: number, rb: number, h: number, seg: number) => (farCrop ? new THREE.PlaneGeometry(rb * 2, h) : new THREE.CylinderGeometry(rt, rb, h, seg, 1, true)).translate(0, h / 2, 0);
      const parts: Part[] = [{ geo: stem(0.0045, farCrop ? 0.0085 : 0.0065, 0.022, 4).rotateZ(0.12), color: '#5a4030' }];
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.4, ax = Math.cos(a), az = Math.sin(a);
        if (!farCrop) parts.push({ geo: stem(0.0022, 0.0034, 0.018, 3).rotateZ(-0.75).rotateY(-a).translate(ax * 0.002, 0.018, az * 0.002), color: '#5a4030' });
        const tx = ax * 0.013, ty = 0.033 + (k % 2) * 0.004, tz = az * 0.013;
        if (farCrop) parts.push({ geo: jitter(ico(0.014, 0), 0.003, 40 + k).scale(1.15, 0.8, 1.15).translate(tx, ty, tz), color: '#fff', tint: 1, grad: [0.5, 1.02, 0.024, 0.045] });
        else {
          // De perto cada tufo é um miolo escuro sob folhas largas e abertas (losango dobrado na nervura), em duas alturas: o icosaedro
          // sozinho lia como uma bola de plástico, e três deles, como um trevo.
          parts.push({ geo: oct(0.0105).scale(1.1, 0.62, 1.1).translate(tx, ty - 0.002, tz), color: '#9a9a9a', tint: 1, grad: [0.6, 0.86, 0.024, 0.045] });
          for (let f = 0; f < 7; f++) {
            const up = f > 4, b = (up ? f * 2.7 : (f / 5) * Math.PI * 2) + k * 0.9, cb = Math.cos(b), sb = Math.sin(b), y = ty + (up ? 0.0072 : 0.0025) + (f % 2) * 0.0014, r0 = up ? -0.003 : 0.004, len = up ? 0.0125 : 0.0145, hw = up ? 0.0062 : 0.0074;
            const at = (u: number, e: number, dy: number): [number, number, number] => [tx + cb * (r0 + len * u) - sb * e, y + dy, tz + sb * (r0 + len * u) + cb * e];
            const root = at(0, 0, 0.0008), tip = at(1, 0, -0.0052), l = at(0.46, -hw, -0.0014), r = at(0.46, hw, -0.0014), shade = 0.9 + ((f * 3 + k) % 4) * 0.075;
            parts.push({ geo: tri(root, r, tip), color: '#fff', tint: 1, grad: [shade * 0.82, shade * 1.12, y - 0.005, y + 0.001] }, { geo: tri(root, tip, l), color: '#fff', tint: 1, grad: [shade * 0.76, shade * 1.02, y - 0.005, y + 0.001] });
          }
        }
      }
      parts.push({ geo: oct(0.006).scale(0.8, 1.3, 0.8).translate(0.008, 0.021, 0.004), color: '#4a2246' });
      return kit(parts);
    }
    case 'cassava': {
      // Mandioca da roça mineira: três hastes finas e claras, cada uma com uma estrela de folhas palmadas no alto.
      const parts: Part[] = [];
      for (const [x, z, h, k] of [
        [0, 0, 0.075, 0],
        [0.011, 0.007, 0.062, 1],
        [-0.009, 0.009, 0.068, 2],
      ]) {
        parts.push({ geo: cyl(0.0018, 0.0026, h, 3, x, 0, z), color: '#a08468' });
        // De longe, três folhas mais largas em vez de cinco.
        const leaves = farCrop ? 3 : 5;
        for (let j = 0; j < leaves; j++) {
          const a = (j / leaves) * Math.PI * 2 + k * 0.7;
          parts.push({ geo: new THREE.PlaneGeometry(farCrop ? 0.01 : 0.006, 0.026).translate(0, 0.013, 0).rotateX(-1.05).rotateY(-a + Math.PI / 2).translate(x, h - 0.004, z), color: '#fff', tint: 1, grad: [0.78, 1.08, h - 0.03, h] });
        }
      }
      return kit(parts);
    }
    case 'icefield':
      return inv.icefieldGeometry(PRIMS);
    case 'hydro':
      return kit([
        { geo: box(0.05, 0.012, 0.03), color: '#cfd6de' },
        { geo: jitter(ico(0.022, 0), 0.004, 17).scale(1.3, 0.8, 0.9).translate(0, 0.022, 0), color: '#fff', tint: 1, glow: 1 },
      ]);
  }
}

// ---------------------------------------------------------------- marcos

/** Marcos com pás (`sails`): o moinho baixo do pôlder e o de galeria da cidade. */
const SAIL_MARKS: ReadonlySet<Landmark> = new Set(['windmill', 'stellingmolen']);

function landmarkGeometry(kind: Landmark, [wall, roof, det]: [string, string, string], win: Col, far = false, tints?: Record<string, string>): THREE.BufferGeometry | null {
  // Os 17 marcos do ateliê (A7): a geometria do Blender, gerada pelo porte (`kits/marcos.ts`), com as cores dele.
  if (isMarco(kind)) return marcoGeometry(kind, far, tints);
  const gable = (w: number, rh: number, d: number, y: number) => new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(w, rh / 1.5, d / 1.732).translate(0, y + rh / 3, 0);
  const pyr = (w: number, h: number, d: number, y: number) => new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(w, h, d).translate(0, y + h / 2, 0);
  switch (kind) {
    case 'church':
      return kit([
        { geo: box(0.3, 0.14, 0.15), color: wall },
        { geo: gable(0.32, 0.1, 0.17, 0.14), color: roof },
        { geo: box(0.09, 0.3, 0.09, -0.19, 0, 0), color: wall },
        { geo: pyr(0.1, 0.16, 0.1, 0.3).translate(-0.19, 0, 0), color: roof },
        { geo: box(0.006, 0.04, 0.03, -0.235, 0.2, 0), color: win, glow: 1 },
        { geo: box(0.006, 0.05, 0.03, -0.236, 0, 0), color: DOOR },
        ...[-0.08, 0, 0.08].map((x) => ({ geo: box(0.025, 0.05, 0.006, x, 0.05, 0.076), color: win, glow: 1 })),
        { geo: oct(0.012).translate(-0.19, 0.49, 0), color: det },
      ]);
    case 'baroque':
      return kit([
        { geo: box(0.2, 0.17, 0.26), color: wall },
        { geo: gable(0.22, 0.09, 0.28, 0.17).rotateY(Math.PI / 2), color: roof },
        ...[-0.085, 0.085].flatMap((z) => [
          { geo: box(0.08, 0.28, 0.08, 0.1, 0, z), color: wall },
          { geo: new THREE.SphereGeometry(0.035, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0.1, 0.28, z), color: det },
          { geo: box(0.006, 0.04, 0.025, 0.141, 0.19, z), color: win, glow: 1 },
          { geo: box(0.084, 0.012, 0.084, 0.1, 0.2, z), color: det },
        ]),
        { geo: box(0.006, 0.07, 0.05, 0.101, 0, 0), color: det },
        { geo: box(0.006, 0.03, 0.03, 0.101, 0.1, 0), color: win, glow: 1 },
      ]);
    case 'tower':
      return kit([
        { geo: box(0.1, 0.42, 0.1), color: wall, grad: [0.85, 1.05, 0, 0.42] },
        ...[
          [-0.035, -0.035],
          [0.035, -0.035],
          [-0.035, 0.035],
          [0.035, 0.035],
        ].map(([x, z]) => ({ geo: box(0.024, 0.03, 0.024, x, 0.42, z), color: wall })),
        ...[0.12, 0.22, 0.32].map((y) => ({ geo: box(0.018, 0.028, 0.006, 0, y, 0.051), color: win, glow: 1 })),
        { geo: box(0.16, 0.1, 0.12, 0.1, 0, 0), color: wall },
        { geo: gable(0.18, 0.06, 0.14, 0.1).translate(0.1, 0, 0), color: roof },
      ]);
    case 'pagoda': {
      const parts: Part[] = [];
      let y = 0;
      for (let i = 0; i < 3; i++) {
        const s = 1 - i * 0.22;
        parts.push({ geo: box(0.16 * s, 0.08, 0.16 * s, 0, y), color: wall });
        parts.push({ geo: box(0.008, 0.035, 0.05 * s, 0.081 * s, y + 0.025), color: win, glow: 1 });
        parts.push({ geo: pyr(0.3 * s, 0.07, 0.3 * s, y + 0.07), color: roof });
        y += 0.1;
      }
      parts.push({ geo: cyl(0.006, 0.008, 0.1, 5, 0, y + 0.02), color: det });
      parts.push({ geo: box(0.16, 0.02, 0.16), color: '#8a7a6a' });
      return kit(parts);
    }
    case 'pyramid':
      return kit([
        { geo: pyr(0.42, 0.34, 0.42, 0), color: wall, grad: [0.85, 1.06, 0, 0.34] },
        { geo: pyr(0.07, 0.056, 0.07, 0.29), color: det },
      ]);
    case 'obelisk':
      return kit([
        { geo: box(0.1, 0.03, 0.1), color: roof },
        { geo: cyl(0.018, 0.028, 0.34, 4, 0, 0.03).rotateY(Math.PI / 4), color: wall },
        { geo: pyr(0.028, 0.035, 0.028, 0.37), color: det },
      ]);
    case 'windmill':
      return windmillBody(wall, roof, det, win);
    case 'temple':
      return kit([
        { geo: box(0.32, 0.03, 0.24), color: roof },
        { geo: box(0.28, 0.03, 0.2, 0, 0.03), color: roof },
        { geo: box(0.24, 0.03, 0.16, 0, 0.06), color: roof },
        { geo: box(0.18, 0.12, 0.12, 0, 0.09), color: wall },
        ...[-0.07, -0.023, 0.023, 0.07].map((x) => ({ geo: cyl(0.009, 0.009, 0.12, 6, x, 0.09, 0.075), color: wall })),
        { geo: box(0.2, 0.02, 0.17, 0, 0.21), color: wall },
        { geo: gable(0.21, 0.06, 0.18, 0.23), color: det },
        { geo: box(0.03, 0.06, 0.006, 0, 0.09, 0.061), color: DOOR },
      ]);
    case 'watertower': {
      // Caixa d'água de ferrovia: tonel de madeira com aros de ferro sobre cavalete.
      const parts: Part[] = [];
      const legW = '#5a4636';
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) parts.push({ geo: strut([x * 0.065, 0, z * 0.065], [x * 0.05, 0.21, z * 0.05], 0.012), color: legW });
      for (const s of [1, -1]) {
        parts.push({ geo: strut([-0.062, 0.02, s * 0.058], [0.055, 0.19, s * 0.052], 0.005), color: legW });
        parts.push({ geo: strut([0.062, 0.02, s * 0.058], [-0.055, 0.19, s * 0.052], 0.005), color: legW });
        parts.push({ geo: strut([s * 0.058, 0.02, -0.062], [s * 0.052, 0.19, 0.055], 0.005), color: legW });
      }
      parts.push({ geo: box(0.15, 0.01, 0.15, 0, 0.205), color: legW });
      parts.push({ geo: cyl(0.074, 0.078, 0.1, 12, 0, 0.215), color: wall, grad: [0.85, 1.05, 0.215, 0.315] });
      for (const y of [0.228, 0.262, 0.296]) parts.push({ geo: cyl(0.08, 0.08, 0.005, 12, 0, y), color: det });
      parts.push({ geo: cone(0.088, 0.055, 12, 0, 0.315), color: roof });
      // Bica que desce para encher o tênder da locomotiva.
      parts.push({ geo: strut([0.07, 0.24, 0], [0.13, 0.17, 0], 0.01), color: det });
      parts.push({ geo: box(0.04, 0.008, 0.04), color: '#8a7a6a' });
      return kit(parts);
    }
    case 'hall': {
      // Salão nórdico: telhado íngreme e tábuas cruzadas nas empenas, com cabeças de dragão.
      const parts: Part[] = [
        { geo: box(0.36, 0.022, 0.17), color: '#6a5d52' },
        { geo: box(0.34, 0.075, 0.15), color: wall, grad: [0.85, 1.05, 0, 0.075] },
        { geo: gable(0.37, 0.14, 0.2, 0.075), color: roof },
        { geo: box(0.03, 0.05, 0.006, 0.04, 0, 0.076), color: DOOR },
        { geo: box(0.018, 0.02, 0.006, -0.08, 0.035, 0.076), color: win, glow: 1 },
        { geo: box(0.018, 0.02, 0.006, -0.08, 0.035, -0.076), color: win, glow: 1 },
      ];
      for (const s of [1, -1]) {
        const x = s * 0.185;
        parts.push({ geo: new THREE.BoxGeometry(0.008, 0.08, 0.012).rotateX(0.7).translate(x, 0.215, 0.012), color: roof });
        parts.push({ geo: new THREE.BoxGeometry(0.008, 0.08, 0.012).rotateX(-0.7).translate(x, 0.215, -0.012), color: roof });
        parts.push({ geo: cone(0.01, 0.04, 4).rotateZ(-s * 1.15).translate(x + s * 0.016, 0.24, 0.026), color: det });
        parts.push({ geo: cone(0.01, 0.04, 4).rotateZ(-s * 1.15).translate(x + s * 0.016, 0.24, -0.026), color: det });
      }
      return kit(parts);
    }
    case 'pylon': {
      // Templo do Novo Império: pilone de duas torres inclinadas, portal no meio e obeliscos à frente.
      const parts: Part[] = [{ geo: box(0.34, 0.016, 0.34, 0, 0, -0.04), color: det }];
      for (const s of [1, -1]) {
        parts.push({ geo: taper(box(0.12, 0.2, 0.07, s * 0.085, 0.016, 0.04), 0.78), color: wall, grad: [0.88, 1.05, 0, 0.22] });
        parts.push({ geo: box(0.1, 0.012, 0.062, s * 0.085, 0.216, 0.04), color: wall });
        parts.push({ geo: box(0.09, 0.006, 0.004, s * 0.085, 0.12, 0.072), color: det });
        // Obelisco: fuste de base quadrada e piramídio dourado.
        parts.push({ geo: box(0.03, 0.012, 0.03, s * 0.07, 0.016, 0.125), color: det });
        parts.push({ geo: cyl(0.0085, 0.013, 0.17, 4, s * 0.07, 0.028, 0.125).rotateY(Math.PI / 4), color: wall });
        parts.push({ geo: pyr(0.013, 0.02, 0.013, 0.198).translate(s * 0.07, 0, 0.125), color: roof });
      }
      parts.push({ geo: box(0.05, 0.15, 0.05, 0, 0.016, 0.04), color: wall });
      parts.push({ geo: box(0.026, 0.07, 0.004, 0, 0.016, 0.066), color: DOOR });
      parts.push({ geo: box(0.2, 0.1, 0.17, 0, 0.016, -0.1), color: wall, grad: [0.9, 1.04, 0, 0.12] });
      parts.push({ geo: box(0.12, 0.08, 0.06, 0, 0.016, -0.2), color: wall });
      parts.push({ geo: box(0.004, 0.016, 0.03, 0.1, 0.08, -0.1), color: win, glow: 1 });
      parts.push({ geo: box(0.004, 0.016, 0.03, -0.1, 0.08, -0.1), color: win, glow: 1 });
      return kit(parts);
    }
    case 'kancha': {
      // Templo inca: pedra sem colunas, paredes que se inclinam para dentro, nichos e
      // porta trapezoidais e telhado alto de palha.
      const stone = (w: number, h: number, d: number, x: number, z: number, ry: number): Part[] => {
        const parts: Part[] = [
          { geo: taper(box(w, h, d, 0, 0.02), 0.9).rotateY(ry).translate(x, 0, z), color: wall, grad: [0.85, 1.05, 0.02, 0.02 + h] },
          { geo: gable(w + 0.03, 0.11, d + 0.04, 0.02 + h).rotateY(ry).translate(x, 0, z), color: roof, grad: [0.85, 1.08, 0.02 + h, 0.13 + h] },
        ];
        const fz = d / 2 + 0.0015;
        const front = (g: THREE.BufferGeometry) => g.rotateY(ry).translate(x, 0, z);
        parts.push({ geo: front(trapezoid(0.034, 0.024, 0.06).translate(0, 0.02, fz)), color: DOOR });
        for (const nx of [-w * 0.3, w * 0.3]) parts.push({ geo: front(trapezoid(0.02, 0.014, 0.028).translate(nx, 0.05, fz - 0.001)), color: '#4a443c' });
        parts.push({ geo: front(trapezoid(0.02, 0.014, 0.02).translate(0, 0.088, fz - 0.002)), color: win, glow: 1 });
        return parts;
      };
      return kit([
        { geo: box(0.34, 0.02, 0.28), color: det },
        ...stone(0.22, 0.1, 0.12, 0, -0.06, 0),
        ...stone(0.12, 0.08, 0.09, 0.1, 0.08, -Math.PI / 2),
        { geo: box(0.1, 0.035, 0.022, -0.09, 0.02, 0.1), color: wall },
      ]);
    }
    case 'dome':
      return kit([
        { geo: cyl(0.22, 0.23, 0.03, 16), color: wall },
        { geo: new THREE.SphereGeometry(0.21, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.03, 0), color: roof, glow: 0.3 },
        { geo: cyl(0.004, 0.004, 0.12, 4, 0.05, 0.2, 0), color: wall },
        { geo: oct(0.012).translate(0.05, 0.33, 0), color: det, glow: 1 },
      ]);
    default:
      return null;
  }
}

function windmillBody(wall: Col, roof: Col, det: Col, win: Col) {
  // Moinho holandês (kits/holanda.ts): só a Holanda usa o moinho de vento.
  return kit(windmillParts(String(wall), String(roof), String(det), String(win), DOOR));
}

/**
 * Pás do moinho: giram em torno do eixo z, centro em (0,0,0). Cada braço leva a grade de travessas, a tábua da frente e a lona presa
 * só na parte de dentro, recolhida antes da ponta, e a pá inteira torcida contra o vento: a tábua branca maciça de antes não deixava
 * ver o céu pela grade, que é o desenho do moinho holandês. ~550 triângulos, um moinho por vila.
 */
function sailsGeometry(det: Col, sail: Col) {
  const parts: Part[] = [{ geo: cyl(0.012, 0.012, 0.03, 6).rotateX(Math.PI / 2).translate(0, 0, -0.015), color: det }];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const put = (geo: THREE.BufferGeometry, color: Col, grad?: Part['grad']) => parts.push({ geo: geo.rotateY(-0.2).rotateZ(a), color, grad });
    parts.push({ geo: box(0.0075, 0.152, 0.006, 0, 0.01, 0).rotateZ(a), color: det });
    put(box(0.0026, 0.114, 0.0026, 0.0375, 0.045, 0.002), det);
    put(box(0.0075, 0.114, 0.002, -0.0072, 0.045, 0.002), det);
    for (let k = 0; k < 7; k++) put(box(0.036, 0.0023, 0.0023, 0.0195, 0.045 + k * 0.0186, 0.002), det);
    // A lona, à frente da grade, acaba em viés: enrolada antes da ponta.
    const cloth = box(0.0325, 0.082, 0.0014, 0.0195, 0.0468, 0.0042), pos = cloth.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) if (pos.getY(v) > 0.1 && pos.getX(v) > 0.02) pos.setY(v, pos.getY(v) - 0.013);
    put(cloth, sail);
  }
  return kit(parts);
}

/** Roda d'água: gira em torno do eixo x. */
function wheelGeometry(wood: Col) {
  const parts: Part[] = [{ geo: cyl(0.008, 0.008, 0.05, 6).rotateZ(Math.PI / 2).translate(-0.025, 0, 0), color: '#4a3a30' }];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push({ geo: box(0.03, 0.006, 0.07, 0, -0.003, 0).translate(0, 0.035, 0).rotateX(a), color: wood });
    parts.push({ geo: box(0.004, 0.004, 0.06, 0.012, -0.002, 0).translate(0, 0.0, 0.03).rotateX(a), color: '#5a4032' });
  }
  parts.push({ geo: new THREE.TorusGeometry(0.06, 0.005, 4, 12).rotateY(Math.PI / 2).translate(0.014, 0, 0), color: '#5a4032' });
  parts.push({ geo: new THREE.TorusGeometry(0.06, 0.005, 4, 12).rotateY(Math.PI / 2).translate(-0.014, 0, 0), color: '#5a4032' });
  return kit(parts);
}

// ---------------------------------------------------------------- portais e pontes

/** Portal sobre a estrada: a via passa ao longo de z, os pilares ficam fora dela em x. */
function gateGeometry(style: GateStyle, [main, top]: [string, string], win: string): THREE.BufferGeometry {
  switch (style) {
    case 'torii':
      return kit([
        ...[-0.12, 0.12].flatMap((x) => [
          { geo: cyl(0.009, 0.011, 0.16, 6, x), color: main },
          { geo: cyl(0.013, 0.013, 0.014, 6, x), color: top },
        ]),
        { geo: box(0.28, 0.012, 0.012, 0, 0.11), color: main },
        { geo: box(0.012, 0.03, 0.008, 0, 0.122), color: main },
        { geo: box(0.3, 0.012, 0.016, 0, 0.152), color: main },
        // Kasagi: a travessa de cima, preta, com as pontas erguidas.
        { geo: box(0.26, 0.012, 0.022, 0, 0.164), color: top },
        ...[1, -1].map((s) => ({ geo: new THREE.BoxGeometry(0.05, 0.012, 0.022).rotateZ(s * 0.22).translate(s * 0.15, 0.174, 0), color: top })),
      ]);
    case 'paifang': {
      const parts: Part[] = [];
      for (const [x, h] of [
        [-0.15, 0.12],
        [-0.065, 0.16],
        [0.065, 0.16],
        [0.15, 0.12],
      ] as const) {
        parts.push({ geo: cyl(0.008, 0.009, h, 6, x), color: main }, { geo: box(0.022, 0.014, 0.022, x), color: '#9a948a' });
      }
      parts.push({ geo: box(0.15, 0.022, 0.012, 0, 0.13), color: main }, { geo: box(0.06, 0.03, 0.006, 0, 0.098), color: top });
      for (const x of [-0.108, 0.108]) parts.push({ geo: box(0.1, 0.016, 0.012, x, 0.098), color: main });
      // Telhadinhos de beiral largo: o do meio mais alto.
      parts.push({ geo: pyramid(0.21, 0.035, 0.06, 0.152), color: top }, { geo: box(0.17, 0.006, 0.028, 0, 0.183), color: top });
      for (const x of [-0.112, 0.112]) parts.push({ geo: pyramid(0.12, 0.028, 0.05, 0.12).translate(x, 0, 0), color: top });
      return kit(parts);
    }
    case 'brick':
      return portais.stadspoortGeometry(PRIMS, [main, top], win);
    case 'pylon':
      return pylonGateGeometry([main, top]);
    case 'porteira':
      return porteiraGeometry(TOOLS, [main, top]);
    case 'dragon':
      return inv.dragonGateGeometry(PRIMS, [main, top]);
    case 'portail':
      return portais.portailGeometry(PRIMS, [main, top]);
    case 'arbor':
      return portais.arborGeometry(PRIMS, [main, top]);
    case 'kervansaray':
      return portais.kervansarayGeometry(PRIMS, [main, top]);
    case 'inca':
      // Portal de pedra trapezoidal (como o Inti Punku): ombreiras que se inclinam para dentro.
      return kit([
        ...[1, -1].flatMap((s) => [
          { geo: lean(taper(box(0.06, 0.13, 0.07, s * 0.14, 0), 0.82), -s * 0.02), color: main, grad: [0.85, 1.05, 0, 0.13] as [number, number, number, number] },
          { geo: box(0.05, 0.03, 0.08, s * 0.15), color: top },
        ]),
        { geo: box(0.3, 0.035, 0.07, 0, 0.13), color: main },
        { geo: box(0.32, 0.008, 0.074, 0, 0.165), color: top },
      ]);
  }
}

/** Ponte sobre o rio: atravessa ao longo de x (de margem a margem), a água corre em z. */
function bridgeGeometry(style: BridgeStyle, [main, det]: [string, string]): THREE.BufferGeometry {
  const L = 0.31;
  const parts: Part[] = [];
  /** Trechos retos ao longo de uma curva y(x): tábuas do tabuleiro, corrimões, cabos. */
  const along = (y: (x: number) => number, n: number, x0: number, x1: number, h: number, w: number, z: number, color: string) => {
    for (let i = 0; i < n; i++) {
      const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n;
      const ang = Math.atan2(y(b) - y(a), b - a);
      parts.push({ geo: new THREE.BoxGeometry(Math.hypot(b - a, y(b) - y(a)) + 0.002, h, w).rotateZ(ang).translate((a + b) / 2, (y(a) + y(b)) / 2, z), color });
    }
  };
  switch (style) {
    case 'stone': {
      // Arco de pedra: perfil extrudado (tabuleiro em lombada, intradorso em arco).
      const H = 0.085;
      const deck = (x: number) => H * (1 - (x / L) ** 2) + 0.012;
      const sh = new THREE.Shape();
      sh.moveTo(-L, -0.03);
      for (let i = 0; i <= 12; i++) {
        const x = -L + (2 * L * i) / 12;
        sh.lineTo(x, deck(x));
      }
      sh.lineTo(L, -0.03);
      const rx = 0.2, ry = 0.085;
      for (let i = 0; i <= 10; i++) {
        const x = rx - (2 * rx * i) / 10;
        sh.lineTo(x, -0.03 + ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)));
      }
      sh.closePath();
      const body = new THREE.ExtrudeGeometry(sh, { depth: 0.09, bevelEnabled: false }).translate(0, 0, -0.045);
      parts.push({ geo: body, color: main, grad: [0.75, 1.05, -0.03, 0.1] });
      along((x) => deck(x) + 0.008, 8, -L, L, 0.018, 0.012, 0.04, det);
      along((x) => deck(x) + 0.008, 8, -L, L, 0.018, 0.012, -0.04, det);
      return kit(parts);
    }
    case 'draw':
      return kit(drawbridgeParts(main, det));
    case 'covered':
      return ni.coveredBridgeGeometry(PRIMS, main, det);
    case 'wood': {
      // Arco alto de madeira: tabuleiro em lombada sobre vigas cruzadas, guarda-corpo pintado.
      // Alto o bastante para os barcos passarem por baixo.
      const H = 0.13;
      const deck = (x: number) => H * (1 - (x / L) ** 2) + 0.01;
      along(deck, 10, -L, L, 0.01, 0.08, 0, main);
      along((x) => deck(x) - 0.022, 8, -0.27, 0.27, 0.012, 0.012, 0.03, main);
      along((x) => deck(x) - 0.022, 8, -0.27, 0.27, 0.012, 0.012, -0.03, main);
      for (const z of [0.038, -0.038]) {
        along((x) => deck(x) + 0.032, 10, -L + 0.02, L - 0.02, 0.006, 0.006, z, det);
        for (let i = 0; i <= 6; i++) {
          const x = -L + 0.02 + ((2 * L - 0.04) * i) / 6;
          parts.push({ geo: box(0.007, 0.034, 0.007, x, deck(x), z), color: det });
        }
      }
      for (const s of [1, -1]) parts.push({ geo: box(0.05, 0.03, 0.1, s * (L - 0.01), -0.02), color: '#7a7066' });
      return kit(parts);
    }
    case 'rope': {
      // Ponte pênsil: tabuado que cede no meio, dois cabos de mão e cabeceiras de pedra.
      const deck = (x: number) => 0.06 - 0.025 * (1 - (x / 0.27) ** 2);
      for (let i = 0; i <= 18; i++) {
        const x = -0.27 + (0.54 * i) / 18;
        parts.push({ geo: box(0.014, 0.005, 0.07, x, deck(x)), color: main });
      }
      for (const z of [0.036, -0.036]) {
        along((x) => deck(x) + 0.004, 8, -0.27, 0.27, 0.004, 0.004, z, det);
        along((x) => deck(x) + 0.045, 8, -0.27, 0.27, 0.005, 0.005, z, det);
      }
      for (const s of [1, -1]) {
        parts.push({ geo: box(0.05, 0.07, 0.1, s * 0.3, -0.01), color: '#8f897c' });
        for (const z of [0.036, -0.036]) parts.push({ geo: cyl(0.006, 0.007, 0.075, 5, s * 0.285, 0.04, z), color: main });
      }
      return kit(parts);
    }
  }
}

/** Moinho-bomba americano (sem o rotor, que gira à parte): torre de treliça e caixa d'água. */
function windpumpBody(wood: Col) {
  const parts: Part[] = [];
  const top = 0.3;
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  const at = (k: number, y: number): [number, number, number] => {
    const r = 0.045 + (0.012 - 0.045) * (y / top);
    return [corners[k][0] * r, y, corners[k][1] * r];
  };
  for (let k = 0; k < 4; k++) {
    parts.push({ geo: strut(at(k, 0), at(k, top), 0.007), color: wood });
    for (const y of [0.1, 0.2]) parts.push({ geo: strut(at(k, y), at((k + 1) % 4, y), 0.004), color: wood });
    parts.push({ geo: strut(at(k, 0.01), at((k + 1) % 4, 0.1), 0.003), color: wood });
  }
  parts.push({ geo: box(0.03, 0.012, 0.03, 0, top), color: '#5a5a5e' });
  // Leme de cauda, para trás (-z), mantendo o rotor de frente para o vento.
  parts.push({ geo: strut([0, top + 0.012, 0], [0, top + 0.02, -0.1], 0.005), color: '#5a5a5e' });
  parts.push({ geo: box(0.003, 0.04, 0.05, 0, top - 0.002, -0.1), color: '#c9ccd2' });
  // Caixa d'água ao pé da torre.
  parts.push({ geo: cyl(0.045, 0.047, 0.035, 12, 0.07, 0, 0.04), color: wood, grad: [0.8, 1.05, 0, 0.035] });
  parts.push({ geo: cyl(0.04, 0.04, 0.002, 12, 0.07, 0.031, 0.04), color: '#4a7090' });
  parts.push({ geo: strut([0, 0.03, 0], [0.04, 0.034, 0.03], 0.004), color: '#5a5a5e' });
  return kit(parts);
}

/** Rotor de lâminas de aço do moinho-bomba: gira em torno de z, centro em (0,0,0). */
function rotorGeometry() {
  const parts: Part[] = [{ geo: cyl(0.01, 0.01, 0.016, 6).rotateX(Math.PI / 2), color: '#4a4a4e' }];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    parts.push({ geo: new THREE.BoxGeometry(0.012, 0.05, 0.002).rotateY(0.35).translate(0, 0.04, 0).rotateZ(a), color: '#c9ccd2' });
  }
  parts.push({ geo: new THREE.TorusGeometry(0.06, 0.002, 3, 14), color: '#8a8f96' });
  return kit(parts);
}

/** Armazém sobre estacas (estabur): pés de madeira com pedras, sótão em balanço, escada. */
function stiltGeometry(walls: Col, roofs: Col, wood: Col) {
  const parts: Part[] = [];
  for (const x of [-0.035, 0.035]) for (const z of [-0.03, 0.03]) parts.push({ geo: cyl(0.006, 0.007, 0.045, 5, x, 0, z), color: wood }, { geo: cyl(0.012, 0.011, 0.008, 6, x, 0.045, z), color: '#8a8278' });
  parts.push({ geo: box(0.09, 0.06, 0.08, 0, 0.053), color: walls, grad: [0.85, 1.05, 0.05, 0.11] });
  parts.push({ geo: box(0.11, 0.035, 0.1, 0, 0.113), color: walls });
  parts.push({ geo: new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(0.13, 0.04, 0.12 / 1.732).translate(0, 0.148 + 0.02, 0), color: roofs });
  parts.push({ geo: box(0.022, 0.04, 0.004, 0, 0.055, 0.041), color: DOOR });
  parts.push({ geo: strut([0, 0.05, 0.048], [0, 0.0, 0.085], 0.02), color: wood });
  return kit(parts);
}

/** Celeiros do cultivo: cabem na clareira aberta por developBuild, com a frente voltada para +z. */
function barnGeometry({ style, colors: [wall, roof, detail] }: Theme['barn'], far = false) {
  const gable = (w: number, h: number, d: number, y: number) => new THREE.CylinderGeometry(1, 1, 1, 3)
    .rotateX(-Math.PI / 2).scale(w / Math.sqrt(3), h / 1.5, d).translate(0, y + h / 3, 0);
  const door = (w: number, h: number, z: number, y = 0): Part =>
    ({ geo: box(w, h, 0.003, 0, y, z), color: detail });

  switch (style) {
    case 'schuur':
      return kit([
        { geo: box(0.096, 0.042, 0.063), color: wall },
        { geo: gable(0.109, 0.048, 0.075, 0.042), color: roof },
        { geo: box(0.034, 0.032, 0.003, 0, 0, 0.032), color: DOOR },
        door(0.003, 0.032, 0.034),
        { geo: box(0.094, 0.004, 0.064), color: detail },
      ]);
    case 'silos':
      return celeiroNilo(PRIMS, [wall, roof, detail], far).scale(1.2, 1.35, 1.2);
    case 'kura':
      return celeiroKura(PRIMS, [wall, roof, detail]);
    case 'paiol':
      return celeiroPaiol(PRIMS, [wall, roof, detail], far);
    case 'stabbur':
      return celeiroStabbur(PRIMS, [wall, roof, detail]);
    case 'stolp':
      return cid.stolpGeometry(PRIMS, [wall, roof, detail], '#2f4a38', '#f6d8a0', far);
    // Estes quatro foram desenhados com a porta mais baixa que uma pessoa: sobem até ela passar. O celeiro vermelho, maior que a casa na Nova
    // Inglaterra, também alarga (a folga em volta está em `livingBuild.ts`).
    case 'fenil':
      return fenilGeometry(PRIMS, [wall, roof, detail]).scale(1, 1.36, 1);
    case 'bergerie':
      return prov.bergerieGeometry(PRIMS, [wall, roof, detail]).scale(1, 1.36, 1);
    case 'gambrel':
      return ni.gambrelGeometry(PRIMS, [wall, roof, detail]).scale(1.2, 1.32, 1.2);
    case 'ahir':
      return cap.ahirGeometry(PRIMS, [wall, roof, detail]).scale(1, 1.4, 1);
  }
}

// ---------------------------------------------------------------- animais, barcos, veículos

/**
 * Bichos do mapa (pasto, fauna do tema e os dos segredos) 35% maiores que o desenho: no zoom de jogo a vaca tinha um terço
 * da casa e sumia entre as plantas (pedido do Roger em 02/12/2026). O escriba é gente e fica do tamanho dos aldeões.
 */
const BEAST_SCALE = 1.35;
/**
 * Proporção conjunta (item 6 da rodada 3 do visual): o aldeão tem ~0,07 de altura e a casa ~0,3. Com os 35% a mais, alguns bichos
 * passavam de três pessoas (a garça a 0,21, mais alta que a parede da casa; o cervo a 0,14) e brigavam com as casas pelo olho. Teto de
 * altura por bicho, depois da escala: bicho grande até 1,5 pessoa, os de porte médio até ~1,3, as aves pernaltas até ~1,1. Quem já
 * estava abaixo do teto não muda (as vacas e as ovelhas do pedido do Roger ficam como estão).
 */
const BEAST_CAP = 0.105;
const BEAST_CAPS: Partial<Record<AnimalKind, number>> = { heron: 0.078, ibis: 0.072, deer: 0.095, rhea: 0.092, maned: 0.085, fox: 0.06, marmot: 0.05 };
const FETE_FIGURE = { desalpe: desalpeFigure, transumancia: transumanciaFigure, perus: perusFigure };
/**
 * Escala das figuras esculpidas (`kits/figura.ts`), sobre os milésimos em que são desenhadas: a vaca fica com 0,1 de comprimento e o
 * cavalo com 0,09 de altura, para o aldeão de 0,07. De longe o `Life` ainda as aumenta (`Life.grow`).
 */
export const FIGURE = { beast: 1.15, small: 1.3, folk: 1.4, boat: 1.1, towboat: 1.4 };
const SMALL = new Set(['duck', 'hen', 'fox', 'marmot', 'dog', 'ibis', 'heron']);
const beastFig = (kind: string, pied = false) => withLods((d) => beastFigure(kind, d, pied), SMALL.has(kind) ? FIGURE.small : FIGURE.beast);

function beastGeometry(kind: AnimalKind, pied = false): THREE.BufferGeometry {
  if (figures && hasFigure(kind)) return beastFig(kind, pied);
  const g = animalGeometry(kind);
  if (kind === 'scribe') return g;
  g.scale(BEAST_SCALE, BEAST_SCALE, BEAST_SCALE);
  g.computeBoundingBox();
  const h = g.boundingBox!.max.y - Math.min(0, g.boundingBox!.min.y), cap = BEAST_CAPS[kind] ?? BEAST_CAP;
  return h > cap ? g.scale(cap / h, cap / h, cap / h) : g;
}

function animalGeometry(kind: AnimalKind): THREE.BufferGeometry {
  const leg = (x: number, z: number, h: number, c: Col) => ({ geo: box(0.006, h, 0.006, x, 0, z), color: c });
  const legs = (lx: number, lz: number, h: number, c: Col) => [leg(lx, lz, h, c), leg(lx, -lz, h, c), leg(-lx, lz, h, c), leg(-lx, -lz, h, c)];
  switch (kind) {
    case 'sheep':
      return kit([{ geo: jitter(ico(0.022, 1), 0.004, 20).scale(1.35, 0.95, 1).translate(0, 0.036, 0), color: '#fff', tint: 1 }, { geo: box(0.014, 0.016, 0.012, 0.03, 0.03, 0), color: '#2f2a28' }, ...legs(0.014, 0.008, 0.02, '#2f2a28')]);
    case 'goat':
      return kit([{ geo: box(0.04, 0.02, 0.018, 0, 0.022), color: '#fff', tint: 1 }, { geo: box(0.014, 0.014, 0.012, 0.025, 0.036), color: '#fff', tint: 1 }, { geo: cone(0.003, 0.014, 4, 0.024, 0.05, 0.004).rotateZ(-0.4), color: '#6a5a4a' }, ...legs(0.014, 0.007, 0.022, '#5a4a3a')]);
    case 'cow':
      return kit([{ geo: box(0.052, 0.026, 0.024, 0, 0.022), color: '#fff', tint: 1 }, { geo: box(0.018, 0.018, 0.016, 0.034, 0.03), color: '#fff', tint: 1 }, { geo: box(0.006, 0.006, 0.016, 0.044, 0.028), color: '#e8b8a8' }, ...legs(0.018, 0.008, 0.022, '#3a3230')]);
    case 'horse':
      return kit([{ geo: box(0.048, 0.022, 0.017, 0, 0.03), color: '#fff', tint: 1 }, { geo: box(0.012, 0.028, 0.012, 0.026, 0.044).rotateZ(-0.35), color: '#fff', tint: 1 }, { geo: box(0.02, 0.01, 0.01, 0.044, 0.062), color: '#fff', tint: 1 }, { geo: box(0.006, 0.02, 0.004, -0.026, 0.032), color: '#2a2220' }, ...legs(0.017, 0.006, 0.03, '#2a2220')]);
    case 'donkey':
      return kit([{ geo: box(0.04, 0.02, 0.016, 0, 0.026), color: '#fff', tint: 1 }, { geo: box(0.011, 0.024, 0.011, 0.022, 0.038).rotateZ(-0.4), color: '#fff', tint: 1 }, { geo: box(0.018, 0.011, 0.011, 0.036, 0.054), color: '#fff', tint: 1 }, { geo: box(0.008, 0.004, 0.008, 0.045, 0.052), color: '#e8e0d4' }, ...[0.003, -0.003].map((z) => ({ geo: cone(0.003, 0.018, 3, 0.03, 0.06, z).rotateZ(0.3), color: '#4a4038' })), { geo: box(0.004, 0.016, 0.003, -0.022, 0.024), color: '#3a3230' }, ...legs(0.014, 0.006, 0.026, '#4a4038')]);
    case 'buffalo':
      return kit([{ geo: box(0.054, 0.028, 0.026, 0, 0.022), color: '#fff', tint: 1 }, { geo: box(0.018, 0.017, 0.016, 0.034, 0.03), color: '#fff', tint: 1 }, ...[0.012, -0.012].map((z) => ({ geo: cone(0.004, 0.028, 4, 0.034, 0.042, z).rotateX(z > 0 ? 1.4 : -1.4).translate(0, 0.0, 0), color: '#d8ccb8' })), ...legs(0.019, 0.009, 0.022, '#2a2624')]);
    case 'llama':
      return kit([{ geo: box(0.036, 0.02, 0.018, 0, 0.03), color: '#fff', tint: 1 }, { geo: box(0.01, 0.04, 0.01, 0.017, 0.045), color: '#fff', tint: 1 }, { geo: box(0.016, 0.01, 0.01, 0.022, 0.084), color: '#fff', tint: 1 }, { geo: cone(0.003, 0.01, 4, 0.016, 0.094, 0.003), color: '#3a2e28' }, ...legs(0.012, 0.006, 0.03, '#6a5040')]);
    case 'camel':
      return kit([{ geo: box(0.05, 0.022, 0.02, 0, 0.042), color: '#fff', tint: 1 }, { geo: new THREE.SphereGeometry(0.016, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.064, 0), color: '#fff', tint: 1 }, { geo: box(0.01, 0.032, 0.01, 0.03, 0.05).rotateZ(-0.5), color: '#fff', tint: 1 }, { geo: box(0.018, 0.01, 0.01, 0.05, 0.075), color: '#fff', tint: 1 }, ...legs(0.018, 0.007, 0.042, '#8a6a4a')]);
    case 'deer':
      return kit([{ geo: box(0.042, 0.018, 0.014, 0, 0.032), color: '#fff', tint: 1 }, { geo: box(0.009, 0.026, 0.009, 0.022, 0.046).rotateZ(-0.3), color: '#fff', tint: 1 }, { geo: box(0.016, 0.009, 0.009, 0.034, 0.066), color: '#fff', tint: 1 }, { geo: cone(0.012, 0.03, 3, 0.03, 0.072, 0).rotateY(0.6), color: '#e8dcc0' }, ...legs(0.015, 0.005, 0.032, '#4a3a2e')]);
    case 'duck':
      return kit(duckParts());
    case 'ibis':
      return ibisGeometry();
    case 'crocodile':
      return crocodileGeometry();
    case 'ox':
      return oxGeometry();
    case 'heron':
      return heronGeometry();
    case 'zebu':
      return zebuGeometry(TOOLS);
    case 'rhea':
      return rheaGeometry(TOOLS);
    case 'maned':
      return manedWolfGeometry(TOOLS);
    case 'anteater':
      return anteaterGeometry(TOOLS);
    case 'reindeer':
      return inv.reindeerGeometry(PRIMS);
    case 'moose':
      return inv.mooseGeometry(PRIMS);
    case 'fox':
      return inv.foxGeometry(PRIMS);
    case 'crab':
      return seg.crabGeometry(PRIMS);
    case 'mule':
      return seg.looseMuleGeometry(PRIMS);
    case 'scribe':
      return seg.scribeGeometry(PRIMS);
    case 'ibex':
      return ibexGeometry(PRIMS);
    case 'marmot':
      return marmotGeometry(PRIMS);
    case 'rover':
      return kit([
        { geo: box(0.05, 0.016, 0.03, 0, 0.012), color: '#fff', tint: 1 },
        ...[-0.018, 0, 0.018].flatMap((x) => [0.018, -0.018].map((z) => ({ geo: cyl(0.008, 0.008, 0.006, 8).rotateX(Math.PI / 2).translate(x, 0.008, z), color: '#3a3a44' }))),
        { geo: cyl(0.002, 0.002, 0.03, 4, -0.012, 0.028, 0), color: '#9aa3b2' },
        { geo: box(0.014, 0.01, 0.014, 0.018, 0.028), color: '#36d1d1', glow: 1 },
      ]);
  }
}

/** Barco com a bandeira da casa na popa (o pano recebe a cor da instância). */
function boatGeometry(kind: BoatKind, colors: [string, string], part: 'all' | 'hull' = 'all'): THREE.BufferGeometry {
  return mergeGeometries([boatBody(kind, colors, part), boatFlag()])!;
}

/**
 * Estudo da luz: lanternas de bordo e de carroça (`?luz=diorama` e `?luz=base` as tiram, para capturas antes e depois com o mesmo
 * build). São geometria dos kits que já existem (`glow`), então acendem com a noite como as janelas, sem lote nem draw call.
 */
let LANTERNS = true;
export function setLanternBase(on: boolean) {
  LANTERNS = !on;
}

/** Lanterna num gancho: a haste, o vidro aceso à noite e a tampa. `x`, `y`, `z` é o pé da haste; `h` a altura dela. */
const hangLantern = (x: number, y: number, z: number, h: number): Part[] => [
  { geo: cyl(0.0014, 0.0017, h, 4, x, y, z), color: '#3a342c' },
  { geo: box(0.011, 0.012, 0.011, x, y + h - 0.001, z), color: '#ffd98a', glow: 1 },
  { geo: cone(0.0095, 0.006, 4, x, y + h + 0.011, z), color: '#2a2622' },
];

/** Bandeira de popa dos barcos que viajam (a cor da instância é a dela) e, na proa, a lanterna de bordo. */
const boatFlag = () =>
  kit([
    { geo: cyl(0.0015, 0.0018, 0.05, 4, -0.04, 0.012), color: '#4a3a30' },
    { geo: flagGeo(0.028, 0.016, 0.052).rotateY(Math.PI).translate(-0.04, 0, 0), color: '#ffffff', tint: 1 },
    ...(LANTERNS ? hangLantern(0.043, 0.012, 0, 0.026) : []),
  ]);

function boatBody(kind: BoatKind, [hullC, sailC]: [string, string], part: 'all' | 'hull' | 'rig' = 'all'): THREE.BufferGeometry {
  const H = (len: number, w: number, h: number) => ({ geo: hull(len, w, h), color: hullC });
  const mast = (h: number, x = 0) => ({ geo: cyl(0.0025, 0.003, h, 4, x, 0.01), color: '#4a3a30' });
  switch (kind) {
    case 'rowboat':
      return kit([H(0.1, 0.036, 0.016), { geo: box(0.008, 0.004, 0.03, 0.015, 0.014), color: '#6a4a32' }, { geo: box(0.008, 0.004, 0.03, -0.02, 0.014), color: '#6a4a32' }, { geo: box(0.07, 0.003, 0.003, 0, 0.018, 0.03).rotateY(0.3), color: '#6a4a32' }]);
    case 'sailboat':
      return kit([H(0.11, 0.036, 0.018), mast(0.12), { geo: tri([0.004, 0.03, 0], [0.004, 0.13, 0], [0.05, 0.03, 0]), color: sailC }, { geo: tri([0.004, 0.13, 0], [0.004, 0.03, 0], [0.05, 0.03, 0]), color: sailC }]);
    case 'felucca':
      return kit([
        H(0.12, 0.034, 0.016),
        mast(0.07),
        { geo: cyl(0.002, 0.002, 0.16, 4).rotateZ(-0.9).translate(0.005, 0.08, 0), color: '#4a3a30' },
        { geo: tri([-0.058, 0.03, 0], [0.066, 0.135, 0], [0.04, 0.03, 0]), color: sailC },
        { geo: tri([0.066, 0.135, 0], [-0.058, 0.03, 0], [0.04, 0.03, 0]), color: sailC },
      ]);
    case 'junk':
      return kit([
        H(0.12, 0.04, 0.018),
        { geo: box(0.025, 0.02, 0.04, -0.045, 0.016), color: hullC },
        mast(0.12, 0.005),
        { geo: box(0.004, 0.08, 0.06, 0.008, 0.04), color: sailC },
        ...[0.055, 0.075, 0.095].map((y) => ({ geo: box(0.006, 0.003, 0.062, 0.008, y), color: '#4a3a30' })),
      ]);
    case 'longship':
      return kit([
        H(0.16, 0.036, 0.018),
        { geo: cone(0.006, 0.04, 4, 0.08, 0.02).rotateZ(-0.5), color: hullC },
        { geo: cone(0.006, 0.04, 4, -0.08, 0.02).rotateZ(0.5), color: hullC },
        mast(0.1),
        ...[0, 1, 2, 3].map((i) => ({ geo: box(0.004, 0.016, 0.07, 0.004, 0.04 + i * 0.016), color: i % 2 ? '#f3ead8' : sailC })),
        ...[-0.05, -0.025, 0, 0.025, 0.05].flatMap((x) => [0.019, -0.019].map((z) => ({ geo: cyl(0.008, 0.008, 0.003, 6).rotateX(Math.PI / 2).translate(x, 0.02, z), color: '#c9a24a' }))),
      ]);
    case 'barge':
      return kit([H(0.15, 0.04, 0.014), { geo: box(0.04, 0.02, 0.03, -0.02, 0.014), color: sailC }, { geo: box(0.03, 0.016, 0.03, 0.025, 0.014), color: '#8a6a4a' }]);
    case 'canoe':
      return kit([H(0.11, 0.026, 0.012), { geo: box(0.01, 0.022, 0.01, 0.01, 0.012), color: sailC }, { geo: oct(0.006).translate(0.01, 0.04, 0), color: '#6a4a32' }, { geo: box(0.004, 0.004, 0.05, 0.014, 0.024).rotateX(0.5), color: '#6a4a32' }]);
    case 'reedboat': {
      const g = new THREE.CylinderGeometry(0.014, 0.014, 0.11, 6, 4).rotateZ(Math.PI / 2).toNonIndexed();
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const t = Math.abs(x) / 0.055;
        p.setY(i, p.getY(i) * (1 - t * 0.6) + t * t * 0.03 + 0.012);
        p.setZ(i, p.getZ(i) * (1 - t * 0.6));
      }
      return kit([{ geo: g, color: hullC, grad: [0.85, 1.05, 0, 0.04] }, { geo: box(0.01, 0.022, 0.01, 0.0, 0.02), color: sailC }]);
    }
    case 'tjalk':
      return kit(tjalkParts(hullC, sailC, part));
    case 'nile':
      // Barco do Novo Império: pontas recurvadas como umbelas de papiro, vela quadrada mais
      // larga que alta entre duas vergas, remos de governo na popa.
      return kit([
        H(0.13, 0.036, 0.014),
        { geo: cone(0.007, 0.04, 4, 0.062, 0.016).rotateZ(-0.7), color: hullC },
        { geo: cone(0.007, 0.034, 4, -0.062, 0.016).rotateZ(0.8), color: hullC },
        mast(0.11),
        { geo: box(0.003, 0.06, 0.1, 0.002, 0.045), color: sailC },
        { geo: box(0.004, 0.004, 0.11, 0.002, 0.105), color: '#4a3a30' },
        { geo: box(0.004, 0.004, 0.11, 0.002, 0.043), color: '#4a3a30' },
        { geo: box(0.025, 0.014, 0.024, -0.035, 0.014), color: '#8a6a4a' },
        ...[0.012, -0.012].map((z) => ({ geo: strut([-0.05, 0.03, z], [-0.075, 0.0, z * 1.6], 0.003), color: '#4a3a30' })),
      ]);
    case 'paddle':
      // Vapor de roda na popa: casco largo e chato, dois conveses, duas chaminés pretas.
      return kit([
        H(0.15, 0.048, 0.012),
        { geo: box(0.1, 0.022, 0.044, 0.008, 0.014), color: hullC },
        { geo: box(0.102, 0.008, 0.046, 0.008, 0.036), color: sailC },
        { geo: box(0.06, 0.018, 0.034, 0.0, 0.044), color: hullC },
        { geo: box(0.02, 0.014, 0.02, 0.015, 0.062), color: hullC },
        ...[0.009, -0.009].map((z) => ({ geo: cyl(0.0045, 0.005, 0.07, 6, 0.042, 0.04, z), color: '#2a2622' })),
        ...[0.0225, -0.0225].map((z) => ({ geo: box(0.08, 0.008, 0.002, 0.008, 0.022, z), color: '#ffe2a8', glow: 1 })),
        { geo: cyl(0.022, 0.022, 0.04, 8).rotateX(Math.PI / 2).translate(-0.082, 0.022, 0), color: sailC },
        { geo: box(0.004, 0.046, 0.044, -0.082, 0.0), color: '#3a2a22' },
      ]);
    case 'hover':
      return kit([{ geo: cyl(0.04, 0.05, 0.016, 12, 0, 0.004), color: hullC }, { geo: new THREE.SphereGeometry(0.022, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.02, 0), color: sailC, glow: 0.6 }, { geo: cyl(0.052, 0.052, 0.004, 12, 0, 0.004), color: sailC, glow: 1 }]);
  }
}

/** Caixotes da rota. A origem fica na base, para sentar em cima do vagão. Madeira clara, para não sumir no vagão. */
function cargoGeometry() {
  return kit([
    { geo: box(0.034, 0.02, 0.026, -0.01, 0, 0.004), color: '#a56b3c', grad: [0.88, 1.06, 0, 0.02] },
    { geo: box(0.026, 0.016, 0.022, 0.014, 0, -0.006), color: '#6e4428' },
    { geo: box(0.02, 0.014, 0.016, -0.004, 0.02, 0.002), color: '#e4c48a' },
    { geo: box(0.036, 0.003, 0.003, -0.01, 0.018, 0.004), color: '#4a3428' },
  ]);
}

/** Moeda da parada no mercado. O miolo acende à noite; de dia o brilho são as faíscas. */
function coinGeometry() {
  return kit([
    { geo: cyl(0.034, 0.034, 0.006, 10), color: '#d9b44a' },
    { geo: cyl(0.018, 0.018, 0.007, 6, 0, 0.002), color: '#fff6d0', glow: 1 },
  ]);
}

function vehicleGeometry(kind: VehicleKind, [body, det]: [string, string], animal: AnimalKind): { head: THREE.BufferGeometry; car: THREE.BufferGeometry } {
  const wheels = (xs: number[], r: number, z: number): Part[] => xs.flatMap((x) => [z, -z].map((zz) => ({ geo: cyl(r, r, 0.004, 8).rotateX(Math.PI / 2).translate(x, r, zz), color: '#2a2622' })));
  switch (kind) {
    case 'steam':
      return {
        head: kit([
          { geo: cyl(0.018, 0.018, 0.06, 10).rotateZ(Math.PI / 2).translate(0.012, 0.03, 0), color: body },
          { geo: box(0.03, 0.04, 0.036, -0.03, 0.012), color: body },
          { geo: box(0.034, 0.006, 0.04, -0.03, 0.052), color: det },
          { geo: cyl(0.007, 0.005, 0.022, 6, 0.03, 0.044), color: '#2a2622' },
          { geo: box(0.08, 0.008, 0.036, 0, 0.01), color: '#2a2622' },
          { geo: box(0.004, 0.012, 0.012, -0.0145, 0.03, 0.0185), color: '#ffd98a', glow: 1 },
          ...wheels([0.025, 0, -0.03], 0.011, 0.02),
        ]),
        car: kit([{ geo: box(0.065, 0.034, 0.036, 0, 0.014), color: det }, { geo: box(0.069, 0.005, 0.04, 0, 0.048), color: body }, ...[-0.018, 0.018].map((x) => ({ geo: box(0.014, 0.012, 0.037, x, 0.028), color: '#ffe2a8', glow: 1 })), ...wheels([0.022, -0.022], 0.008, 0.019)]),
      };
    case 'maglev':
      return {
        head: kit([{ geo: box(0.06, 0.026, 0.032, -0.006, 0.01), color: body }, { geo: cone(0.018, 0.04, 4, 0.04, 0.0).rotateZ(-Math.PI / 2).translate(0, 0.023, 0).rotateX(Math.PI / 4), color: body }, { geo: box(0.066, 0.006, 0.034, -0.004, 0.02), color: det, glow: 0.6 }]),
        car: kit([{ geo: box(0.07, 0.026, 0.032, 0, 0.01), color: body }, { geo: box(0.07, 0.006, 0.034, 0, 0.02), color: det, glow: 0.6 }]),
      };
    case 'cart':
      return {
        head: animalGeometry('horse'),
        // Caçamba aberta: os caixotes (`cargo`) sentam na borda de cima (y = 0,034).
        car: kit([{ geo: box(0.05, 0.016, 0.034, 0, 0.018), color: body }, ...wheels([0], 0.016, 0.02), { geo: box(0.04, 0.003, 0.003, 0.04, 0.024, 0.01), color: '#5a4032' }, { geo: box(0.04, 0.003, 0.003, 0.04, 0.024, -0.01), color: '#5a4032' }, ...(LANTERNS ? hangLantern(0.022, 0.03, 0.015, 0.016) : [])]),
      };
    case 'oxcart':
      // Carro de boi à frente e, atrás, uma mula de tropa carregada (o comboio da estrada).
      return { head: oxcartGeometry(TOOLS, [body, det]), car: muleGeometry(TOOLS, det) };
    case 'sled':
      return inv.sledGeometry(PRIMS, [body, det]);
    case 'caravan': {
      const a = animal === 'camel' || animal === 'llama' || animal === 'horse' || animal === 'donkey' ? animal : 'horse';
      const pack = (x: number, y: number) => [{ geo: box(0.014, 0.014, 0.03, x, y), color: det }];
      const base = animalGeometry(a);
      const packY = a === 'camel' ? 0.07 : a === 'llama' ? 0.05 : a === 'donkey' ? 0.046 : 0.052;
      return { head: mergeGeometries([base, kit(pack(-0.004, packY))])!, car: mergeGeometries([base.clone(), kit([...pack(-0.004, packY), { geo: box(0.018, 0.01, 0.022, -0.004, packY + 0.014), color: body }])])! };
    }
  }
}

/** Balão de papel de São João: gomos de cor da instância, boca de fogo acesa embaixo (brilha de leve). */
function balloonGeometry() {
  return kit([
    { geo: new THREE.SphereGeometry(0.022, 7, 4).scale(0.85, 1.25, 0.85).translate(0, 0.04, 0), color: '#fff', tint: 1, glow: 0.35, grad: [1.12, 0.85, 0.014, 0.068] },
    { geo: cyl(0.005, 0.009, 0.01, 6, 0, 0.004), color: '#6a4a32' },
    { geo: oct(0.005).translate(0, 0.012, 0), color: '#ffb347', glow: 1 },
  ]);
}

function birdGeometry(color = '#3a3634', glow = 0) {
  return kit([
    { geo: tri([0, 0, 0], [-0.01, 0.004, 0.03], [0.012, 0, 0]), color, glow },
    { geo: tri([0, 0, 0], [0.012, 0, 0], [-0.01, 0.004, -0.03]), color, glow },
    { geo: tri([-0.01, 0.004, 0.03], [0, 0, 0], [0.012, 0, 0]), color, glow },
    { geo: tri([0.012, 0, 0], [0, 0, 0], [-0.01, 0.004, -0.03]), color, glow },
  ]);
}

/**
 * Kits decorativos dos easter eggs de peça (Theme.eggs, efeito 'kit'), chave `egg:<kit>`. Um kit novo entra
 * no tipo `EggKit` (core/eggs.ts) e ganha o seu `case` aqui. A cor da instância tinge as partes com `tint`.
 */
function eggGeometry(kit_: EggKit): THREE.BufferGeometry {
  switch (kit_) {
    case 'bulbo-dourado':
      // Uma tulipa grande de ouro com folhas: o caule e as pétalas brilham de leve.
      return kit([
        { geo: cyl(0.004, 0.005, 0.07, 5), color: '#4f8a3a' },
        { geo: cone(0.022, 0.05, 5, 0, 0.06), color: '#fff', tint: 1, glow: 0.5, grad: [0.85, 1.1, 0.06, 0.11] },
        { geo: cone(0.012, 0.04, 4, 0.016, 0.062).rotateZ(-0.35), color: '#fff', tint: 1, glow: 0.4 },
        { geo: cone(0.012, 0.04, 4, -0.016, 0.062).rotateZ(0.35), color: '#fff', tint: 1, glow: 0.4 },
        { geo: box(0.05, 0.004, 0.012, 0.022, 0.02).rotateZ(0.5), color: '#4f8a3a' },
        { geo: box(0.05, 0.004, 0.012, -0.022, 0.016).rotateZ(-0.5), color: '#4f8a3a' },
      ]);
    case 'tulipa-dourada':
      return kit(goldenTulipParts());
    case 'abadia':
      return prov.abadiaGeometry(PRIMS);
    case 'lavoir':
      return prov.lavoirGeometry(PRIMS);
    case 'acucar':
      return ni.sugarShackGeometry(PRIMS);
    case 'merinos':
      return ni.merinosGeometry(PRIMS);
    case 'pombal':
      return cap.pombalGeometry(PRIMS);
    case 'cidade-subterranea':
      return cap.cidadeSubterraneaGeometry(PRIMS);
    case 'queijo':
      return ach.queijoGeometry(PRIMS);
    case 'menino-dique':
      return ach.meninoDiqueGeometry(PRIMS);
    case 'esfinge':
      return seg.esfingeGeometry(PRIMS);
    case 'gato':
      return ach.bastetGeometry(PRIMS);
    case 'ibis':
      return ach.ibisPescadorGeometry(PRIMS);
    case 'piramide':
      return seg.piramideGeometry(PRIMS);
    case 'profetas':
      return ach.profetasGeometry(PRIMS);
    case 'onca':
      return ach.oncaGeometry(PRIMS);
    case 'troll':
      return ach.trollGeometry(PRIMS);
    case 'mangue':
      return seg.mangueGeometry(PRIMS);
    case 'pouso':
      return seg.pousoGeometry(PRIMS);
    case 'toca':
      return seg.tocaGeometry(PRIMS);
    case 'pegada':
      return seg.pegadaGeometry(PRIMS);
    case 'nilometro':
      return seg.nilometroGeometry(PRIMS);
    case 'estela':
      // Pedra erguida com um anel dourado no alto.
      return kit([
        { geo: box(0.05, 0.012, 0.04), color: '#8a8478', grad: [0.8, 1, 0, 0.012] },
        { geo: box(0.032, 0.11, 0.02, 0, 0.012), color: '#a8a296', grad: [0.85, 1.05, 0.012, 0.12] },
        { geo: cone(0.022, 0.03, 4, 0, 0.122).rotateY(Math.PI / 4), color: '#a8a296' },
        { geo: cyl(0.014, 0.014, 0.004, 8, 0, 0.08).rotateX(Math.PI / 2).translate(0, 0, 0.011), color: '#fff', tint: 1, glow: 0.7 },
      ]);
    case 'cerejeira-milenar':
      return ach.cerejeiraGeometry(PRIMS, '#4e3a30');
    case 'lago-carpa':
      return ach.lagoCarpaGeometry(PRIMS);
    case 'gato-da-sorte':
      return ach.gatoSorteGeometry(PRIMS);
    case 'tilia-ancia':
    case 'sicomoro-ancia':
    case 'jequitiba-ancia':
    case 'freixo-ancia':
    case 'larico-ancia':
    case 'oliveira-ancia':
    case 'carvalho-ancia':
    case 'cinar-ancia':
      return anc.ANCIA_LEAF[kit_] ? crownVol(anc.anciaGeometry(PRIMS, kit_)) : anc.anciaGeometry(PRIMS, kit_);
  }
}

/** Aldeão com lanterna na mão, para a procissão dos easter eggs: a cor da instância tinge a camisa. */
function lanternFolkGeometry(folk: { skin: string; hat: HatStyle; hatColor: string }, wood: Col): THREE.BufferGeometry {
  const f = folkKit('hoe', folk, wood);
  const lamp = kit([
    { geo: box(0.008, 0.01, 0.008, 0.018, 0.05, 0.012), color: '#ffd98a', glow: 1 },
    { geo: box(0.0015, 0.014, 0.0015, 0.018, 0.058, 0.012), color: '#2a2622' },
  ]);
  return mergeGeometries([f, lamp])!;
}

// ---------------------------------------------------------------- aldeões

/**
 * Aldeão de 0,05 de altura (0,07 depois da escala), olhando para +x, com o pé na origem: calça, camisa (cor da
 * instância), cabeça, chapéu do tema e a ferramenta do ofício.
 */
function folkKit(tool: 'axe' | 'hoe' | 'sack' | 'staff' | 'wash' | 'plain' | 'rod' | 'walk' | 'basket' | 'watch' | 'plant' | 'moca', folk: { skin: string; hat: HatStyle; hatColor: string }, wood: Col) {
  const { skin, hat, hatColor } = folk;
  if (tool === 'plant') {
    // Quem planta ou colhe o arroz: de pé na lâmina, o tronco dobrado para a frente (+x), o chapéu de palha largo e cônico virado
    // para a água, um braço no chão e o outro com o maço de mudas. O balanço (`plant` na `Life`) é o corpo descendo e subindo.
    return kit([
      { geo: box(0.009, 0.017, 0.013), color: '#3f4650' },
      { geo: cyl(0.0085, 0.0105, 0.022, 6).rotateZ(-1.05).translate(0.004, 0.017, 0), color: '#ffffff', tint: 1, grad: [0.85, 1.05, 0.014, 0.03] },
      { geo: ico(0.0072).translate(0.024, 0.027, 0), color: skin },
      { geo: cone(0.019, 0.008, 8, 0, 0).rotateZ(-0.9).translate(0.026, 0.03, 0), color: '#d8c07a', grad: [0.82, 1.08, 0, 0.01] },
      { geo: strut([0.014, 0.024, 0.009], [0.026, 0.004, 0.011], 0.0022), color: skin },
      { geo: strut([0.014, 0.024, -0.009], [0.02, 0.012, -0.012], 0.0022), color: skin },
      { geo: cone(0.005, 0.012, 4, 0.021, 0.004, -0.013), color: '#7fb26e' },
    ]).scale(1.4, 1.4, 1.4);
  }
  // A lavadeira fica de joelhos, o tronco inclinado para a frente (+x, onde está a água): a cabeça e o chapéu vão junto.
  const kneel = tool === 'wash';
  const hx = kneel ? 0.0125 : 0, hy = kneel ? -0.014 : 0;
  const parts: Part[] = kneel
    ? [
        { geo: box(0.015, 0.0055, 0.013, -0.003), color: '#4a3f36' },
        { geo: cyl(0.0085, 0.011, 0.022, 6).rotateZ(-0.55).translate(0.001, 0.0045, 0), color: '#ffffff', tint: 1, grad: [0.85, 1.05, 0.0045, 0.026] },
      ]
    : [
        { geo: box(0.009, 0.01, 0.013), color: '#4a3f36' },
        { geo: cyl(0.0085, 0.011, 0.024, 6, 0, 0.009), color: '#ffffff', tint: 1, grad: [0.85, 1.05, 0.009, 0.033] },
      ];
  const head: Part[] = [{ geo: ico(0.0075).translate(0, 0.04, 0), color: skin }];
  if (hat === 'straw') head.push({ geo: cone(0.017, 0.009, 8, 0, 0.044), color: hatColor });
  else if (hat === 'cap') head.push({ geo: cyl(0.0068, 0.0082, 0.006, 6, 0, 0.0445), color: hatColor });
  else if (hat === 'scarf') head.push({ geo: cyl(0.0078, 0.0085, 0.008, 6, 0, 0.041), color: hatColor }, { geo: box(0.004, 0.012, 0.006, -0.008, 0.03), color: hatColor });
  else if (hat === 'hood') head.push({ geo: cone(0.0095, 0.018, 6, 0, 0.037), color: hatColor });
  else if (hat === 'helmet') head.push({ geo: ico(0.0105, 1).translate(0, 0.041, 0), color: hatColor });
  for (const h of head) parts.push(hx || hy ? { ...h, geo: h.geo.translate(hx, hy, 0) } : h);
  if (tool === 'axe') {
    // Machado erguido à frente: o golpe é o corpo inteiro inclinando para a frente.
    parts.push({ geo: strut([0.007, 0.026, 0.009], [0.016, 0.058, 0.009], 0.0025), color: wood });
    parts.push({ geo: box(0.008, 0.009, 0.002, 0.018, 0.05, 0.009), color: '#8a8f96' });
  } else if (tool === 'hoe') {
    parts.push({ geo: strut([0.006, 0.028, 0.009], [0.03, 0.002, 0.009], 0.0022), color: wood });
    parts.push({ geo: box(0.004, 0.003, 0.01, 0.031, 0, 0.009), color: '#8a8f96' });
  } else if (tool === 'staff') {
    // Cajado de pastor: mais alto que ele, com a volta no topo.
    parts.push({ geo: strut([0.008, 0, 0.0095], [0.008, 0.056, 0.0095], 0.002), color: wood });
    parts.push({ geo: strut([0.008, 0.056, 0.0095], [0.0125, 0.0525, 0.0095], 0.002), color: wood });
  } else if (tool === 'plain') {
    // Vendedor: avental claro na frente do corpo e os braços para o balcão.
    parts.push({ geo: box(0.0016, 0.017, 0.012, 0.0098, 0.011), color: '#efe8d8' });
    parts.push({ geo: strut([0.006, 0.03, 0.0095], [0.016, 0.024, 0.006], 0.0022), color: skin }, { geo: strut([0.006, 0.03, -0.0095], [0.016, 0.024, -0.006], 0.0022), color: skin });
  } else if (tool === 'rod') {
    // Pescador: a vara comprida apontada para a água, a linha caindo da ponta e o samburá aos pés.
    parts.push({ geo: strut([0.006, 0.026, 0.009], [0.062, 0.05, 0.009], 0.0014), color: wood });
    parts.push({ geo: box(0.0006, 0.05, 0.0006, 0.062, 0, 0.009), color: '#e8e4d8' });
    parts.push({ geo: cyl(0.005, 0.004, 0.007, 6, -0.004, 0, -0.014), color: '#c9a45c' });
  } else if (tool === 'walk') {
    // Morador de mãos livres: os braços ao lado do corpo (cenas da vila: conversa na praça, o passeio).
    parts.push({ geo: strut([0, 0.03, 0.0098], [0.002, 0.014, 0.011], 0.0024), color: '#ffffff', tint: 1 }, { geo: strut([0, 0.03, -0.0098], [0.002, 0.014, -0.011], 0.0024), color: '#ffffff', tint: 1 });
  } else if (tool === 'watch') {
    // Vigia da noite: o braço estendido com a lanterna pendurada (acende como as janelas) e o bastão na outra mão.
    parts.push({ geo: strut([0.001, 0.03, 0.0098], [0.017, 0.0265, 0.011], 0.0024), color: '#ffffff', tint: 1 });
    parts.push({ geo: strut([0.017, 0.0265, 0.011], [0.017, 0.0215, 0.011], 0.0009), color: '#2a2622' });
    parts.push({ geo: box(0.0078, 0.009, 0.0078, 0.017, 0.0125, 0.011), color: '#ffd98a', glow: 1 });
    parts.push({ geo: cone(0.0062, 0.0042, 4, 0.017, 0.0215, 0.011), color: '#2a2622' });
    parts.push({ geo: strut([0, 0.03, -0.0098], [0.003, 0.021, -0.0112], 0.0024), color: '#ffffff', tint: 1 });
    parts.push({ geo: strut([0.001, 0, -0.0118], [0.004, 0.052, -0.0118], 0.0016), color: wood });
  } else if (tool === 'basket') {
    // Cesto na cabeça, seguro por uma das mãos: a feira, a roupa lavada, a colheita.
    parts.push({ geo: cyl(0.012, 0.009, 0.007, 8, 0, 0.0475), color: '#c9a45c', grad: [0.8, 1.05, 0.0475, 0.0545] });
    parts.push({ geo: cyl(0.011, 0.011, 0.0025, 8, 0, 0.0545), color: '#8fae5a' });
    parts.push({ geo: strut([0, 0.03, 0.0095], [0.001, 0.049, 0.011], 0.0022), color: skin });
  } else if (tool === 'wash') {
    // A pedra de bater na beira e o pano claro sobre ela.
    parts.push({ geo: box(0.014, 0.004, 0.014, 0.024, 0), color: '#8f8a80' });
    parts.push({ geo: box(0.012, 0.0018, 0.01, 0.023, 0.004), color: '#f3eee2' });
  } else {
    parts.push({ geo: box(0.012, 0.014, 0.013, -0.01, 0.024), color: '#c8b088', grad: [0.85, 1.05, 0.024, 0.038] });
  }
  // Um pouco maior que a escala das casas, para ser lido de longe (~0,07 de altura).
  return kit(parts).scale(1.4, 1.4, 1.4);
}

// ---------------------------------------------------------------- sítios descobertos

const MOSS = '#6a8a4a';

/**
 * Kits dos sítios, numa planta de raio ~0,12: ruína (colunas quebradas e um bloco caído),
 * baú aberto com moedas e o animal do tema dormindo ao lado (a cor da instância tinge o
 * animal), relicário dourado num pedestal e torre de vigia de madeira.
 */
function siteGeometries(theme: Theme, chestKit?: THREE.BufferGeometry): Record<string, THREE.BufferGeometry> {
  const rock = theme.rock, wood = theme.trunk;
  const ruin: Part[] = [];
  const cols: [number, number, number][] = [[-0.07, -0.04, 0.12], [-0.02, -0.07, 0.07], [0.05, -0.05, 0.1], [0.07, 0.03, 0.03]];
  for (const [x, z, h] of cols) {
    ruin.push({ geo: cyl(0.016, 0.018, h, 6, x, 0.01, z), color: rock, grad: [0.85, 1.08, 0, 0.12] });
    ruin.push({ geo: cyl(0.0165, 0.0165, 0.006, 6, x, 0.01 + h, z), color: MOSS });
  }
  ruin.push({ geo: box(0.2, 0.012, 0.13, 0, 0, -0.03), color: rock, grad: [0.8, 0.95, 0, 0.012] });
  ruin.push({ geo: box(0.055, 0.026, 0.028).rotateY(0.6).rotateZ(0.12).translate(-0.01, 0.012, 0.06), color: rock });
  ruin.push({ geo: box(0.08, 0.012, 0.02, 0.01, 0.13, -0.055), color: rock });
  const chest: Part[] = [
    { geo: box(0.05, 0.035, 0.035), color: '#7a4a28', grad: [0.85, 1.05, 0, 0.035] },
    { geo: box(0.052, 0.006, 0.037, 0, 0.012), color: GOLD },
    { geo: box(0.05, 0.004, 0.035).rotateX(-1.1).translate(0, 0.045, -0.032), color: '#7a4a28' },
    { geo: box(0.04, 0.004, 0.028, 0, 0.033), color: GOLD, glow: 0.3 },
  ];
  for (let i = 0; i < 5; i++) chest.push({ geo: cyl(0.006, 0.006, 0.002, 6, 0.035 + Math.cos(i * 2.4) * 0.015, 0, 0.02 + Math.sin(i * 2.4) * 0.015), color: GOLD });
  const guard = (figures && hasFigure(theme.animals.kind) ? still(beastFigure(theme.animals.kind, 1), FIGURE.beast) : animalGeometry(theme.animals.kind)).clone().scale(1, 0.6, 1).rotateY(0.8).translate(-0.06, 0, 0.04);
  const relic = kit([
    { geo: box(0.06, 0.012, 0.06), color: rock },
    { geo: cyl(0.016, 0.02, 0.05, 6, 0, 0.012), color: rock, grad: [0.85, 1.05, 0.012, 0.062] },
    { geo: box(0.03, 0.022, 0.02, 0, 0.062), color: GOLD, glow: 0.4 },
    { geo: cone(0.014, 0.016, 4, 0, 0.084).rotateY(Math.PI / 4), color: GOLD, glow: 0.4 },
    { geo: oct(0.006).translate(0, 0.106, 0), color: '#fff2c0', glow: 1 },
  ]).scale(1.5, 1.5, 1.5);
  const lookout: Part[] = [];
  const w = 0.035, h = 0.24;
  for (const [x, z] of [[-w, -w], [w, -w], [-w, w], [w, w]]) lookout.push({ geo: strut([x * 1.5, 0, z * 1.5], [x, h, z], 0.007), color: wood });
  for (const y of [0.08, 0.16]) lookout.push({ geo: box(w * 2.3, 0.005, 0.005, 0, y, w * 1.2), color: wood }, { geo: box(0.005, 0.005, w * 2.3, w * 1.2, y, 0), color: wood });
  lookout.push({ geo: box(0.1, 0.008, 0.1, 0, h), color: wood, grad: [0.9, 1.1, h, h + 0.008] });
  for (const [x, z] of [[-0.046, -0.046], [0.046, -0.046], [-0.046, 0.046], [0.046, 0.046]]) lookout.push({ geo: box(0.006, 0.05, 0.006, x, h, z), color: wood });
  lookout.push({ geo: cone(0.08, 0.05, 4, 0, h + 0.05).rotateY(Math.PI / 4), color: theme.houses[0].roofs[0] });
  return {
    'site:ruin': kit(ruin),
    'site:treasure': mergeGeometries([chestKit ?? kit(chest), guard])!,
    'site:relic': relic,
    'site:lookout': kit(lookout),
  };
}

/**
 * Carimbo de um sítio no mapa de pergaminho, deitado no plano xz, com ~0,6 de largura:
 * arco quebrado (ruína), X (tesouro), estrela de 8 pontas (relíquia) e torre (mirante).
 */
export function stampGeometry(kind: SiteKind | 'spring'): THREE.BufferGeometry {
  const bar = (w: number, h: number, x: number, y: number, rot = 0) => new THREE.PlaneGeometry(w, h).rotateZ(rot).translate(x, y, 0);
  let parts: THREE.BufferGeometry[];
  if (kind === 'ruin') {
    parts = [bar(0.07, 0.3, -0.16, -0.06), bar(0.07, 0.17, 0.16, -0.125), new THREE.RingGeometry(0.125, 0.195, 8, 1, Math.PI * 0.42, Math.PI * 0.58).translate(0, 0.09, 0), bar(0.44, 0.05, 0, -0.22)];
  } else if (kind === 'spring') {
    // Nascente: uma gota com duas ondas em volta.
    const drop = new THREE.Shape();
    drop.moveTo(0, 0.2);
    drop.quadraticCurveTo(0.12, 0.02, 0.1, -0.06);
    drop.absarc(0, -0.06, 0.1, 0, Math.PI, true);
    drop.quadraticCurveTo(-0.12, 0.02, 0, 0.2);
    parts = [new THREE.ShapeGeometry(drop, 8), new THREE.RingGeometry(0.2, 0.235, 24), new THREE.RingGeometry(0.29, 0.315, 24, 1, 0.5, Math.PI * 1.5)];
  } else if (kind === 'treasure') {
    parts = [bar(0.5, 0.08, 0, 0, Math.PI / 4), bar(0.5, 0.08, 0, 0, -Math.PI / 4)];
  } else if (kind === 'relic') {
    const star = new THREE.Shape();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.11 : 0.27;
      if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    parts = [new THREE.ShapeGeometry(star)];
  } else {
    const t = new THREE.Shape();
    t.moveTo(-0.15, -0.25);
    t.lineTo(0.15, -0.25);
    t.lineTo(0.045, 0.14);
    t.lineTo(-0.045, 0.14);
    parts = [new THREE.ShapeGeometry(t), bar(0.2, 0.05, 0, 0.17), new THREE.CircleGeometry(0.035, 6).translate(0, 0.25, 0)];
  }
  const out = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => {
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    return g;
  }))!;
  return out.rotateX(-Math.PI / 2);
}

/** Posto da Estrada Real no pergaminho: um quadrado com um ponto, deitado no plano. */
export function postStampGeometry(): THREE.BufferGeometry {
  const bar = (w: number, h: number, z: number) => new THREE.PlaneGeometry(w, h).translate(0, 0, z);
  const parts = [bar(0.34, 0.34, 0), bar(0.12, 0.12, 0.004)];
  const out = mergeGeometries(parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position') n.deleteAttribute(k);
    return n;
  }))!;
  return out.rotateX(-Math.PI / 2);
}

// ---------------------------------------------------------------- maravilha

/** Altura do pódio da maravilha (a obra cresce a partir dele). */
export const WONDER_PODIUM = 0.05;

/**
 * Maravilha do tema em três partes, todas na planta de ~0,4 de raio, com o +z para a
 * frente: pódio em degraus (aparece no canteiro), corpo (cresce dentro do andaime, com a
 * base em y = 0) e remate (pináculo dourado no topo e quatro flâmulas da casa nos cantos
 * do pódio, só na obra pronta). Devolve também a altura e a largura do corpo.
 */
function wonderGeometry(theme: Theme): { base: THREE.BufferGeometry; body: THREE.BufferGeometry; crown: THREE.BufferGeometry; h: number; w: number } {
  const w = theme.wonder ?? { core: 'castle' as const, colors: theme.landmarkColors };
  const [c0, c1, c2] = w.colors;
  const stone = theme.rock, win = theme.window;
  const P: Part[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<Part> = {}) => P.push({ geo, color, ...extra });
  const gable = (wd: number, rh: number, d: number, y: number) => new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(wd, rh / 1.5, d / 1.732).translate(0, y + rh / 3, 0);
  const windows = (x0: number, x1: number, n: number, y: number, z: number, sz = 0.018) => {
    for (let i = 0; i < n; i++) add(box(sz * 0.7, sz, 0.004, x0 + ((x1 - x0) * (i + 0.5)) / n, y, z), win, { glow: 1 });
  };
  switch (w.core) {
    case 'castle': {
      add(cyl(0.11, 0.12, 0.36, 10), c0, { grad: [0.9, 1.05, 0, 0.36] });
      add(cone(0.14, 0.2, 10, 0, 0.36), c1);
      for (const [x, z] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) {
        add(cyl(0.055, 0.06, 0.24, 8, x, 0, z), c0, { grad: [0.9, 1.05, 0, 0.24] });
        add(cone(0.075, 0.14, 8, x, 0.24, z), c1);
        add(box(0.004, 0.03, 0.03, x, 0.38, z), c2);
      }
      for (const [x, z, ry] of [[0, -0.24, 0], [0, 0.24, 0], [-0.24, 0, Math.PI / 2], [0.24, 0, Math.PI / 2]]) add(box(0.42, 0.1, 0.04).rotateY(ry).translate(x, 0, z), c0);
      add(box(0.06, 0.08, 0.01, 0, 0, 0.26), '#5a4636');
      windows(-0.05, 0.05, 2, 0.2, 0.116);
      break;
    }
    case 'civic': {
      add(box(0.62, 0.24, 0.3), c0, { grad: [0.9, 1.05, 0, 0.24] });
      add(box(0.64, 0.02, 0.32, 0, 0.24), c2);
      add(gable(0.62, 0.08, 0.3, 0.26), c1);
      add(trapezoid(0.24, 0, 0.08).translate(0, 0.26, 0.152), c0);
      add(cyl(0.04, 0.045, 0.08, 8, 0, 0.32), c0);
      add(new THREE.SphereGeometry(0.045, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.4, 0), c1);
      for (const y of [0.06, 0.15]) windows(-0.27, 0.27, 9, y, 0.152);
      add(box(0.06, 0.08, 0.01, 0, 0, 0.152), '#4a3a30');
      break;
    }
    case 'church': {
      add(box(0.26, 0.2, 0.42, 0, 0, -0.04), c0, { grad: [0.9, 1.05, 0, 0.2] });
      add(gable(0.26, 0.12, 0.42, 0.2).translate(0, 0, -0.04), c1);
      for (const x of [-0.12, 0.12]) {
        add(box(0.1, 0.36, 0.1, x, 0, 0.17), c0, { grad: [0.9, 1.05, 0, 0.36] });
        add(box(0.112, 0.014, 0.112, x, 0.24, 0.17), c2);
        add(cone(0.075, 0.12, 4, x, 0.36, 0.17).rotateY(0), c1);
        add(box(0.03, 0.05, 0.004, x, 0.27, 0.222), win, { glow: 0.6 });
      }
      add(box(0.14, 0.24, 0.02, 0, 0, 0.21), c0);
      add(trapezoid(0.14, 0, 0.07).translate(0, 0.24, 0.221), c2);
      add(box(0.05, 0.1, 0.01, 0, 0, 0.222), '#5a3f2e');
      add(oct(0.02).translate(0, 0.16, 0.222), win, { glow: 1 });
      break;
    }
    case 'ice': {
      const blocks: [number, number, number, number, number][] = [[0, 0, 0.2, 0.42, 0.2], [-0.18, -0.06, 0.14, 0.26, 0.14], [0.18, -0.04, 0.14, 0.3, 0.14], [-0.1, 0.17, 0.12, 0.18, 0.12], [0.12, 0.18, 0.11, 0.2, 0.11]];
      for (const [x, z, wd, h, d] of blocks) {
        add(box(wd, h, d, x, 0, z), c0, { glow: 0.4, grad: [0.85, 1.1, 0, h] });
        add(cone(wd * 0.62, h * 0.45, 4, x, h, z).rotateY(0), c1, { glow: 0.4 });
      }
      add(cone(0.05, 0.34, 6, 0, 0.6), c2, { glow: 0.5 });
      add(box(0.06, 0.09, 0.01, 0, 0, 0.101), '#2a4a6a', { glow: 0.6 });
      break;
    }
    case 'tree': {
      add(cyl(0.05, 0.08, 0.3, 8), theme.trunk, { grad: [0.8, 1.05, 0, 0.3] });
      for (const [x, z, a] of [[-0.12, 0, 0.6], [0.12, 0.02, -0.6], [0, -0.1, 0.5]]) add(cyl(0.02, 0.03, 0.16, 6).rotateZ(a).translate(x * 0.5, 0.24, z * 0.5), theme.trunk);
      const blobs: [number, number, number, number][] = [[0, 0.46, 0, 0.2], [-0.2, 0.38, 0.04, 0.15], [0.2, 0.4, -0.02, 0.15], [0.04, 0.38, -0.18, 0.14], [-0.06, 0.4, 0.17, 0.13], [0.14, 0.52, 0.1, 0.12]];
      for (const [x, y, z, r] of blobs) add(jitter(ico(r, 1), r * 0.12, Math.round(r * 100)).translate(x, y, z), c0, { grad: [0.85, 1.12, y - r, y + r] });
      // Torii na frente.
      for (const x of [-0.1, 0.1]) add(cyl(0.012, 0.014, 0.17, 6, x, 0, 0.33), c1);
      add(box(0.27, 0.018, 0.026, 0, 0.17, 0.33), c1);
      add(box(0.24, 0.012, 0.018, 0, 0.13, 0.33), c1);
      add(box(0.29, 0.008, 0.03, 0, 0.188, 0.33), c2);
      break;
    }
    case 'elevator': {
      add(cyl(0.2, 0.24, 0.08, 6), c0, { grad: [0.8, 1.05, 0, 0.08] });
      add(cyl(0.12, 0.16, 0.12, 6, 0, 0.08), c0);
      add(cyl(0.008, 0.012, 1.4, 6, 0, 0.2), c1);
      for (const y of [0.55, 1.05]) add(new THREE.TorusGeometry(0.07, 0.008, 4, 16).rotateX(Math.PI / 2).translate(0, y, 0), c2, { glow: 1 });
      add(box(0.05, 0.06, 0.05, 0, 0.8), c1, { glow: 0.3 });
      for (let i = 0; i < 6; i++) add(box(0.02, 0.02, 0.004, Math.sin((i * Math.PI) / 3) * 0.13, 0.14, Math.cos((i * Math.PI) / 3) * 0.13).rotateY(0), c2, { glow: 1 });
      break;
    }
    case 'pylon': {
      for (const x of [-0.15, 0.15]) {
        add(taper(box(0.2, 0.34, 0.12), 0.72).translate(x, 0, -0.08), c0, { grad: [0.88, 1.05, 0, 0.34] });
        add(box(0.16, 0.016, 0.1, x, 0.34, -0.08), c2);
      }
      add(box(0.1, 0.24, 0.08, 0, 0, -0.08), c0);
      add(box(0.06, 0.15, 0.01, 0, 0, -0.035), '#3a2e24');
      for (const x of [-0.07, 0.07]) {
        add(taper(box(0.035, 0.36, 0.035), 0.55).translate(x, 0, 0.06), c1);
        add(cone(0.014, 0.03, 4, x, 0.36, 0.06), GOLD);
      }
      for (let i = 0; i < 4; i++) for (const x of [-0.12, 0.12]) add(box(0.04, 0.03, 0.06, x, 0, 0.1 + i * 0.07), c1, { grad: [0.9, 1.05, 0, 0.03] }), add(box(0.025, 0.03, 0.02, x, 0.02, 0.125 + i * 0.07), c1);
      break;
    }
    case 'pagoda': {
      const n = w.stories ?? 5;
      const hs = Math.min(0.11, 0.62 / n);
      for (let i = 0; i < n; i++) {
        const r = 0.15 - (0.08 * i) / n, y = i * hs;
        add(cyl(r * 0.78, r * 0.82, hs * 0.72, 8, 0, y), c0, { grad: [0.9, 1.05, y, y + hs * 0.72] });
        add(cone(r * 1.45, hs * 0.42, 8, 0, y + hs * 0.6), c1);
        if (n <= 7) windows(-0.02, 0.02, 1, y + hs * 0.2, r * 0.8);
      }
      add(cyl(0.006, 0.008, 0.16, 5, 0, n * hs), c2);
      for (let k = 0; k < 4; k++) add(cyl(0.02, 0.02, 0.008, 8, 0, n * hs + 0.03 + k * 0.03), c2);
      break;
    }
    case 'hall': {
      add(box(0.22, 0.12, 0.64), c0, { grad: [0.85, 1.05, 0, 0.12] });
      add(taper(gable(0.3, 0.22, 0.66, 0.1), 1), c1);
      for (const z of [-0.33, 0.33]) {
        add(strut([0, 0.12, z], [0, 0.36, z * 1.12], 0.018), c2);
        add(cone(0.016, 0.06, 4).rotateX(z > 0 ? 1.1 : -1.1).translate(0, 0.37, z * 1.16), c2);
      }
      add(box(0.05, 0.08, 0.01, 0, 0, 0.32), '#3a2e24');
      for (const x of [-0.1, 0.1]) add(box(0.01, 0.12, 0.6, x, 0, 0), c2);
      break;
    }
    case 'dome': {
      add(box(0.34, 0.14, 0.4, 0, 0, 0.02), c0, { grad: [0.9, 1.05, 0, 0.14] });
      add(gable(0.34, 0.06, 0.4, 0.14).translate(0, 0, 0.02), c1);
      add(cyl(0.12, 0.12, 0.1, 8, 0, 0.14), c0);
      add(new THREE.SphereGeometry(0.13, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.25, 1).translate(0, 0.24, 0), c1, { grad: [0.85, 1.1, 0.24, 0.4] });
      for (let i = 0; i < 8; i++) add(box(0.006, 0.15, 0.006).rotateZ(0).translate(Math.cos((i * Math.PI) / 4) * 0.095, 0.25, Math.sin((i * Math.PI) / 4) * 0.095).rotateY(0), c2);
      add(cyl(0.022, 0.026, 0.05, 8, 0, 0.4), c2);
      add(cone(0.026, 0.05, 8, 0, 0.45), c1);
      add(box(0.08, 0.5, 0.08, 0.22, 0, -0.2), c0, { grad: [0.88, 1.05, 0, 0.5] });
      add(box(0.09, 0.02, 0.09, 0.22, 0.42, -0.2), c2);
      add(cone(0.06, 0.08, 4, 0.22, 0.5, -0.2).rotateY(0), c1);
      for (const y of [0.06, 0.2, 0.34]) windows(0.2, 0.24, 1, y, -0.159);
      break;
    }
    case 'trestle': {
      const L = 0.68, H = 0.24;
      for (let i = 0; i < 6; i++) {
        const z = -L / 2 + (L * (i + 0.5)) / 6;
        for (const x of [-0.07, 0.07]) add(strut([x * 1.4, 0, z], [x, H, z], 0.012), c0);
        add(strut([-0.09, 0.02, z], [0.075, H - 0.02, z], 0.008), c0);
        add(strut([0.09, 0.02, z], [-0.075, H - 0.02, z], 0.008), c0);
        add(box(0.17, 0.01, 0.01, 0, H * 0.5, z), c0);
      }
      for (const x of [-0.07, 0.07]) add(box(0.012, 0.012, L, x, H - 0.012, 0), c0);
      add(box(0.2, 0.012, L + 0.02, 0, H), c1);
      for (const x of [-0.035, 0.035]) add(box(0.006, 0.008, L + 0.02, x, H + 0.012), c2);
      add(box(0.06, 0.07, 0.12, 0, H + 0.02, 0.1), c2, { grad: [0.8, 1.05, H, H + 0.09] });
      add(cyl(0.012, 0.016, 0.04, 6, 0, H + 0.09, 0.14), '#2a2622');
      break;
    }
    case 'stave':
      P.push(...inv.staveWonderParts(PRIMS, w.colors, win));
      break;
    case 'heddal':
      P.push(...heddalParts(PRIMS, w.colors, win));
      break;
    case 'stadhuis':
      P.push(...cid.stadhuisParts(PRIMS, w.colors, win));
      break;
    case 'landwasser':
      P.push(...landwasserParts(PRIMS, w.colors, win, stone));
      break;
    case 'matosinhos':
      P.push(...matosinhosParts(PRIMS, w.colors, win));
      break;
    case 'porcelana':
      P.push(...edo.porcelanaParts(PRIMS, w.colors, win));
      break;
    case 'roundbarn':
      P.push(...ni.roundBarnParts(PRIMS, w.colors, win));
      break;
    case 'uchisar':
      P.push(...cap.uchisarParts(PRIMS, w.colors, win));
      break;
    case 'papas':
      P.push(...prov.papasParts(PRIMS, w.colors, win));
      break;
    case 'rings': {
      for (let i = 0; i < 6; i++) {
        const r = 0.34 - i * 0.045, y = i * 0.035;
        add(cyl(r, r + 0.01, 0.03, 18, 0, y), c0, { grad: [0.85, 1, y, y + 0.03] });
        add(cyl(r - 0.01, r - 0.01, 0.006, 18, 0, y + 0.03), c1, { grad: [0.9, 1.1, y, y + 0.04] });
      }
      add(cyl(0.1, 0.1, 0.012, 12, 0, 0.21), c2);
      add(box(0.05, 0.22, 0.03, 0, 0, 0.33), stone);
      break;
    }
  }
  // Partes com `soft` (a cúpula da prefeitura) pedem as normais suaves do `sculpt`; o resto sai como sempre.
  const body = P.some((p) => 'soft' in p) ? sculpt(PRIMS, P) : kit(P);
  body.computeBoundingBox();
  const bb = body.boundingBox!;
  const h = bb.max.y, wd = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
  const ph = WONDER_PODIUM;
  const base = kit([
    { geo: box(0.8, ph * 0.5, 0.8), color: stone, grad: [0.8, 1, 0, ph * 0.5] },
    { geo: box(0.7, ph * 0.5, 0.7, 0, ph * 0.5), color: stone, grad: [0.9, 1.1, ph * 0.5, ph] },
    { geo: box(0.2, ph * 0.5, 0.08, 0, 0, 0.42), color: stone },
  ]);
  // O pináculo vai sobre o ponto mais alto do corpo (a média dos vértices do topo): na maioria o meio, mas a torre mais
  // alta do Palácio dos Papas fica num canto, e no meio o pináculo ficaria solto no ar.
  const pos = body.getAttribute('position');
  let tx = 0, tz = 0, tn = 0;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > h - 0.003) (tx += pos.getX(i)), (tz += pos.getZ(i)), tn++;
  const [cx, cz] = tn && Math.hypot(tx / tn, tz / tn) > 0.03 ? [tx / tn, tz / tn] : [0, 0];
  const crown: Part[] = [{ geo: oct(0.03).scale(1, 1.6, 1).translate(cx, ph + h + 0.03, cz), color: GOLD, glow: 0.4 }];
  for (const [x, z] of [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]]) {
    crown.push({ geo: cyl(0.004, 0.005, 0.24, 5, x, ph, z), color: theme.trunk });
    crown.push(...banner(theme, 0.1, 0.055, x, ph + 0.2, z));
  }
  return { base, body, crown: kit(crown), h, w: wd };
}

// ---------------------------------------------------------------- Centro da vila e marco da era

const GOLD = '#d9b44a';
const FIRE = '#ff9a3c';

/** Flâmula triangular apontando para +x, com a base em x = 0 e o meio em y. */
const flagGeo = (len: number, h: number, y: number) => {
  const g = new THREE.CylinderGeometry(h / 2, h / 2, 0.002, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(len / (0.75 * h), 1, 1).translate(len / 3, y, 0);
  // Peso de tremular de cada vértice (0 no mastro, 1 na ponta), lido por `kit` e posto no `tint` (`flap.ts`); sai antes de a bandeira
  // ser girada e posta no kit, então vale em qualquer uso (popa do barco, coroa, cerca, Centro).
  const x = g.attributes.position as THREE.BufferAttribute;
  g.setAttribute('flap', new THREE.BufferAttribute(Float32Array.from({ length: x.count }, (_, i) => flapTint(x.getX(i) / len, h) - 1), 1));
  return g;
};

/** O pano num mastro em (x, z), com o meio em `y`: a bandeira do tema (`Theme.flag`) ou a flâmula lisa. O campo leva a cor da instância. */
const banner = (theme: Theme, len: number, h: number, x: number, y: number, z: number): Part[] =>
  theme.flag ? clothParts(theme.flag, len, h, y).map((p) => ({ ...p, geo: p.geo.translate(x, 0, z) })) : [{ geo: flagGeo(len, h, y).translate(x, 0, z), color: '#ffffff', tint: 1 }];

/** Mastro com flâmula (o pano recebe a cor da instância). */
function pennantGeometry(theme: Theme) {
  const pole = theme.trunk;
  if (theme.flag) {
    return kit([
      { geo: cyl(0.0032, 0.0046, 0.2, 6), color: pole },
      { geo: cyl(0.009, 0.011, 0.008, 6), color: theme.rock },
      { geo: oct(0.0066).translate(0, 0.203, 0), color: GOLD },
      ...banner(theme, 0.1, 0.054, 0, 0.164, 0),
    ]);
  }
  return kit([
    { geo: cyl(0.0032, 0.004, 0.17, 5), color: pole },
    { geo: oct(0.006).translate(0, 0.172, 0), color: GOLD },
    { geo: flagGeo(0.085, 0.046, 0.14), color: '#ffffff', tint: 1 },
  ]);
}

/** Três feixes de cereal em pé, encostados e atados (a colheita, `works.ts`); a cor é a da instância. */
function sheaves() {
  return kit([0, 2.1, 4.2].flatMap((a, i): Part[] => {
    const at = (g: THREE.BufferGeometry) => g.rotateZ(0.2).translate(0.017, 0, 0).rotateY(a);
    return [
      { geo: at(cyl(0.006, 0.014, 0.028, 6)), color: '#ffffff', tint: 1, grad: [0.72, 0.95, 0, 0.03] },
      { geo: at(cyl(0.015 + i * 0.001, 0.006, 0.02, 6).translate(0, 0.028, 0)), color: '#fff4d0', tint: 1 },
      { geo: at(cyl(0.0075, 0.0075, 0.005, 6).translate(0, 0.026, 0)), color: '#8a6234' },
    ];
  }));
}

/** Andaime das obras (`works.ts`): caixa de lado 1, esticada à planta da casa; varas finas de madeira clara e dois passadiços. */
function worksScaffold() {
  const wood = '#b98d58', plank = '#d2ab74', h = 0.5, parts: Part[] = [];
  for (const x of [-h, 0, h]) for (const z of [-h, h]) parts.push({ geo: box(0.015, 1.06, 0.015, x, 0, z), color: wood, grad: [0.75, 1.05, 0, 1] });
  for (const z of [-h, h]) parts.push({ geo: box(0.015, 1.06, 0.015, z, 0, 0), color: wood, grad: [0.75, 1.05, 0, 1] });
  for (const y of [0.45, 0.9]) {
    for (const z of [-h, h]) parts.push({ geo: box(1.08, 0.013, 0.013, 0, y, z), color: wood });
    for (const x of [-h, h]) parts.push({ geo: box(0.013, 0.013, 1.08, x, y, 0), color: wood });
    parts.push({ geo: box(1.02, 0.014, 0.075, 0, y + 0.02, h + 0.04), color: plank });
    parts.push({ geo: box(0.075, 0.014, 1.02, h + 0.04, y + 0.02, 0), color: plank });
  }
  parts.push({ geo: strut([-h, 0.02, h + 0.01], [h, 0.88, h + 0.01], 0.012), color: wood });
  parts.push({ geo: strut([h + 0.01, 0.02, -h], [h + 0.01, 0.88, h], 0.012), color: wood });
  return kit(parts);
}

/**
 * Andaime de obra em altura 1 e planta de 0,15 × 0,15: a peça escala em y até a altura da
 * construção (e em xz até a largura dela). Postes, duas voltas de travessas, uma diagonal e
 * uma plataforma de tábuas.
 */
function scaffoldGeometry(wood: Col) {
  const h = 0.075;
  const parts: Part[] = [];
  for (const [x, z] of [[-h, -h], [h, -h], [-h, h], [h, h]]) parts.push({ geo: box(0.006, 1, 0.006, x, 0, z), color: wood, grad: [0.8, 1.05, 0, 1] });
  for (const y of [0.42, 0.84]) {
    for (const z of [-h, h]) parts.push({ geo: box(0.156, 0.02, 0.004, 0, y, z), color: wood });
    for (const x of [-h, h]) parts.push({ geo: box(0.004, 0.02, 0.156, x, y, 0), color: wood });
  }
  parts.push({ geo: strut([-h, 0.02, h + 0.002], [h, 0.82, h + 0.002], 0.004), color: wood });
  parts.push({ geo: strut([h + 0.002, 0.02, -h], [h + 0.002, 0.4, h], 0.004), color: wood });
  parts.push({ geo: box(0.17, 0.025, 0.05, 0, 0.84, h + 0.02), color: wood, grad: [0.9, 1.1, 0.84, 0.865] });
  return kit(parts);
}

/**
 * Enfeite da praça do Centro, pequeno o bastante para caber entre as cabanas (raio ~0,08).
 * A tora usa a madeira do tema; a estátua é dourada; o relicário tem a cruz acesa à noite.
 */
function monumentGeometry(kind: 'log' | 'statue' | 'reliquary', wood: string): THREE.BufferGeometry {
  if (kind === 'log') {
    return kit([
      { geo: cyl(0.026, 0.03, 0.14, 7).rotateZ(Math.PI / 2).translate(0, 0.03, 0), color: wood, grad: [0.7, 1.08, 0.004, 0.056] },
      { geo: cyl(0.032, 0.032, 0.012, 7).rotateZ(Math.PI / 2).translate(-0.07, 0.03, 0), color: wood },
      { geo: cyl(0.028, 0.028, 0.012, 7).rotateZ(Math.PI / 2).translate(0.07, 0.03, 0), color: wood },
      { geo: box(0.07, 0.006, 0.01, 0, 0.052, 0), color: '#4a301c' },
      { geo: box(0.018, 0.008, 0.018, 0.015, 0.054, 0).rotateY(0.5), color: '#e6d2a4' },
    ]);
  }
  if (kind === 'statue') {
    return kit([
      { geo: box(0.055, 0.012, 0.05), color: '#b7aa96' },
      { geo: cyl(0.02, 0.024, 0.012, 6, 0, 0.012), color: '#d7c4a2' },
      { geo: box(0.022, 0.055, 0.014, 0, 0.024), color: '#e2c15a', grad: [0.85, 1.2, 0.024, 0.08] },
      { geo: new THREE.IcosahedronGeometry(0.014, 0).translate(0, 0.096, 0), color: '#f0d56a' },
      { geo: box(0.01, 0.04, 0.008, -0.02, 0.04).rotateZ(0.6), color: '#e2c15a' },
      { geo: box(0.01, 0.038, 0.008, 0.02, 0.038).rotateZ(-0.8), color: '#e2c15a' },
    ]);
  }
  return kit([
    { geo: box(0.05, 0.01, 0.04), color: '#8d8578' },
    { geo: box(0.038, 0.04, 0.028, 0, 0.01), color: '#efe6d2', grad: [0.9, 1.05, 0.01, 0.05] },
    { geo: box(0.044, 0.01, 0.034, 0, 0.05), color: '#c9a24a' },
    { geo: box(0.006, 0.026, 0.004, 0, 0.06), color: '#f6e7a8', glow: 0.7 },
    { geo: box(0.02, 0.006, 0.004, 0, 0.068), color: '#f6e7a8', glow: 0.7 },
  ]);
}

/** Desloca a geometria para (x, z) virando o +z dela para o centro. */
const facing = (g: THREE.BufferGeometry, x: number, z: number) => g.rotateY(Math.atan2(-x, -z)).translate(x, 0, z);

/**
 * Centro da vila na peça inicial, um por era: fogueira comunal com cabanas, salão comprido,
 * paço com torre e muro, e palácio com torreões e o remate do tema. Cabe num raio de ~0,26.
 */
function centerGeometry(era: number, theme: Theme): THREE.BufferGeometry {
  const [lw, lr, ld] = theme.landmarkColors;
  const hw = theme.houses[0].walls[0], hr = theme.houses[0].roofs[0];
  const win = theme.window, wood = theme.trunk, stone = theme.rock;
  const gable = (w: number, rh: number, d: number, y: number) => new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(w, rh / 1.5, d / 1.732).translate(0, y + rh / 3, 0);
  const pyr = (w: number, h: number, d: number, y: number) => new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(w, h, d).translate(0, y + h / 2, 0);
  // As bandeiras do Centro levam a cor da casa (a cor da instância, posta pelo World).
  const flagpole = (x: number, y: number, z: number, h: number): Part[] => [
    { geo: cyl(0.003, 0.0038, h, 5, x, y, z), color: wood },
    ...(theme.flag ? banner(theme, 0.088, 0.048, x, y + h - 0.03, z) : banner(theme, 0.075, 0.04, x, y + h - 0.026, z)),
  ];
  const parts: Part[] = [];
  if (theme.center === 'waag') {
    // Cidade de canal: das casas de tábua à Waag (kits/cidade.ts), com as bandeiras da casa.
    const tall = theme.houses.find((k) => k.body === 'tall') ?? theme.houses[0];
    const c = cid.waagCenterParts(PRIMS, era, { brick: tall.walls[0], tile: hr, plank: new THREE.Color(tall.walls[0]).multiply(new THREE.Color('#6a5a4c')), sand: '#e4d8bc', slate: '#4d5560', wood, stone, win, door: tall.door ?? DOOR });
    return sculpt(PRIMS, [...c.parts, ...c.flags.flatMap(([x, y, z, h]) => flagpole(x, y, z, h))]);
  }
  if (theme.center === 'templo') {
    // Nilo: do santuário de junco ao templo de pilone (kits/nilo.ts), com os mastros da casa.
    const [sandstone, gold, blue] = theme.landmarkColors;
    const c = temploCenterParts(PRIMS, era, { cal: hw, mud: hr, stone: sandstone, gold, blue, red: '#b5533a', reed: '#b89a5c', green: '#5f8f5a', wood: '#7a5a36', win });
    return sculpt(PRIMS, [...c.parts, ...c.flags.flatMap(([x, y, z, h]) => flagpole(x, y, z, h))]);
  }
  if (theme.center === 'praca') {
    // Provença: da fonte entre cabanons à prefeitura com a torre do relógio (kits/provenca.ts), com as bandeiras da casa.
    const k = theme.houses[0];
    const c = prov.pracaCenterParts(PRIMS, era, { wall: k.walls[0], roof: k.roofs[0], stone: lw, shutter: k.trim ?? '#5f7f6a', iron: '#2e2a28', win, door: k.door ?? DOOR });
    return sculpt(PRIMS, [...c.parts, ...c.flags.flatMap(([x, y, z, h]) => flagpole(x, y, z, h))]);
  }
  if (theme.center === 'tufo' || theme.center === 'patio') {
    // Capadócia: das celas de eremitas à cidade das igrejas, sempre na rocha (kits/capadocia.ts), com as bandeiras da casa.
    // `patio` é a mesma sequência pelo estudo da arquitetura (o mosteiro de pátio no lugar do casarão otomano).
    const k = theme.houses[0];
    const c = tufoCenterParts(PRIMS, era, { tuff: lw, wall: k.walls[0], roof: k.roofs[0], trim: k.trim ?? '#8a5a44', fresco: theme.landmarkColors[2], win, door: k.door ?? DOOR }, { patio: theme.center === 'patio' });
    return sculpt(PRIMS, [...c.parts, ...c.flags.flatMap(([x, y, z, h]) => flagpole(x, y, z, h))]);
  }
  if (theme.center === 'green') {
    // Nova Inglaterra: da cabana de troncos à cidade do moinho (kits/novainglaterra.ts), com as bandeiras da casa.
    const [k, k2] = theme.houses;
    const c = ni.greenCenterParts(PRIMS, era, { white: k.walls[0], red: (k2 ?? k).walls[0], roof: k.roofs[0], shutter: k.trim ?? '#2f4a3a', brick: '#9a4a34', log: '#6e5a44', win, door: k.door ?? DOOR });
    return sculpt(PRIMS, [...c.parts, ...c.flags.flatMap(([x, y, z, h]) => flagpole(x, y, z, h))]);
  }
  if (theme.center === 'camara') {
    // Minas: do rancho de tropeiros à Casa de Câmara e Cadeia (kits/minas.ts), com as bandeiras da casa.
    const [cal, telha, pedra] = theme.landmarkColors;
    const c = camaraCenterParts(PRIMS, era, { cal, telha, pedra, madeira: theme.houses[0].trim ?? '#2f6fa8', ouro: GOLD, sape: '#c2a868', barro: '#c9a47c', pau: wood, win });
    return sculpt(PRIMS, [...c.parts, ...c.flags.flatMap(([x, y, z, h]) => flagpole(x, y, z, h))]);
  }
  if (theme.center === 'joka') {
    // Japão de Edo: da aldeia de colmo à torre do castelo (kits/edo.ts), com as bandeiras da casa.
    const [red, tile, gold] = theme.landmarkColors;
    const c = edo.jokaCenterParts(PRIMS, era, { wood: theme.houses[0].walls[0], plaster: '#efe6d2', tile, stone, thatch: '#b7a26c', red, gold, bark: '#5b4a3c', earth: '#cbb894', win });
    return sculpt(PRIMS, [...c.parts, ...c.flags.flatMap(([x, y, z, h]) => flagpole(x, y, z, h))]);
  }
  if (theme.center === 'tun') {
    // Norte: do sítio de casas longas de turfa à fileira de Bryggen (kits/nordico.ts), com as bandeiras da casa.
    const k = theme.houses[0];
    const c = tunCenterParts(PRIMS, era, { red: k.walls[0], ochre: '#b8863a', white: '#f1ede4', trim: k.trim ?? '#f4f7fb', tar: '#3c3029', log: '#6e5238', turf: '#6e6a48', stone, win, door: k.door ?? DOOR });
    return sculpt(PRIMS, [...c.parts, ...c.flags.flatMap(([x, y, z, h]) => flagpole(x, y, z, h))]);
  }
  if (theme.center === 'alpe') {
    // Alpes: do alpe de verão ao grande hotel (kits/alpes.ts), com as bandeiras da casa.
    const k = theme.houses[0];
    const c = alpeCenterParts(PRIMS, era, { wall: k.base ?? '#f3eee4', wood: k.walls[0], log: new THREE.Color(k.walls[0]).multiplyScalar(0.72), roof: hr, slab: '#9a9ea0', stone, win, door: k.door ?? DOOR, red: '#cf3a2c' });
    return sculpt(PRIMS, [...c.parts, ...c.flags.flatMap(([x, y, z, h]) => flagpole(x, y, z, h))]);
  }
  if (era <= 0) {
    // Fogueira no meio de três cabanas redondas, com as portas voltadas para o fogo.
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (k * Math.PI * 2) / 3;
      const x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15;
      parts.push({ geo: cyl(0.054, 0.06, 0.06, 9, x, 0, z), color: hw, grad: [0.85, 1.05, 0, 0.06] });
      parts.push({ geo: cone(0.076, 0.09, 9, x, 0.058, z), color: hr, grad: [0.9, 1.08, 0.058, 0.148] });
      parts.push({ geo: facing(box(0.024, 0.04, 0.004, 0, 0, 0.059), x, z), color: DOOR });
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      parts.push({ geo: box(0.012, 0.008, 0.012, Math.cos(a) * 0.036, 0, Math.sin(a) * 0.036).rotateY(a), color: stone });
    }
    parts.push({ geo: cyl(0.005, 0.005, 0.05, 5).rotateZ(Math.PI / 2).rotateY(0.6).translate(0, 0.006, 0), color: wood });
    parts.push({ geo: cyl(0.005, 0.005, 0.05, 5).rotateZ(Math.PI / 2).rotateY(-0.6).translate(0, 0.006, 0), color: wood });
    parts.push({ geo: cone(0.022, 0.05, 6, 0, 0.006), color: FIRE, glow: 1 });
    parts.push({ geo: cone(0.012, 0.072, 5, 0.004, 0.006, -0.003), color: '#ffd36a', glow: 1 });
    // Varal com peles secando entre duas cabanas.
    parts.push({ geo: box(0.005, 0.07, 0.005, -0.19, 0, -0.05), color: wood }, { geo: box(0.005, 0.07, 0.005, -0.19, 0, 0.07), color: wood });
    parts.push({ geo: box(0.003, 0.003, 0.12, -0.19, 0.065, 0.01), color: wood });
    parts.push({ geo: box(0.002, 0.036, 0.03, -0.19, 0.03, -0.01), color: ld }, { geo: box(0.002, 0.03, 0.026, -0.19, 0.036, 0.035), color: lr });
    return kit(parts);
  }
  if (era === 1) {
    // Salão comprido sobre soco de pedra, com duas flâmulas nas pontas.
    parts.push({ geo: box(0.36, 0.016, 0.18), color: stone });
    parts.push({ geo: box(0.34, 0.11, 0.15, 0, 0.016), color: hw, grad: [0.86, 1.04, 0.016, 0.126] });
    parts.push({ geo: gable(0.37, 0.11, 0.19, 0.126), color: hr, grad: [0.9, 1.06, 0.126, 0.236] });
    parts.push({ geo: box(0.034, 0.06, 0.004, 0, 0.016, 0.077), color: DOOR });
    for (const x of [-0.12, -0.06, 0.06, 0.12]) for (const z of [0.0765, -0.0765]) parts.push({ geo: box(0.018, 0.022, 0.004, x, 0.06, z), color: win, glow: 1 });
    parts.push(...flagpole(-0.2, 0, 0.1, 0.22), ...flagpole(0.2, 0, -0.1, 0.22));
    return kit(parts);
  }
  if (era === 2) {
    // Paço: salão, torre quadrada de telhado de quatro águas e muro baixo em U.
    parts.push({ geo: box(0.25, 0.1, 0.13, -0.04, 0, -0.06), color: hw, grad: [0.86, 1.04, 0, 0.1] });
    parts.push({ geo: gable(0.27, 0.09, 0.16, 0.1).translate(-0.04, 0, -0.06), color: hr });
    parts.push({ geo: box(0.032, 0.056, 0.004, -0.06, 0, 0.006), color: DOOR });
    for (const x of [-0.13, 0.0]) parts.push({ geo: box(0.018, 0.022, 0.004, x, 0.05, 0.006), color: win, glow: 1 });
    parts.push({ geo: box(0.1, 0.36, 0.1, 0.11, 0, 0.04), color: lw, grad: [0.84, 1.05, 0, 0.36] });
    parts.push({ geo: box(0.112, 0.014, 0.112, 0.11, 0.3, 0.04), color: ld });
    parts.push({ geo: pyr(0.13, 0.1, 0.13, 0.36).translate(0.11, 0, 0.04), color: lr });
    for (const y of [0.12, 0.22, 0.31]) parts.push({ geo: box(0.02, 0.03, 0.004, 0.11, y, 0.091), color: win, glow: 1 });
    parts.push({ geo: box(0.004, 0.03, 0.02, 0.161, 0.22, 0.04), color: win, glow: 1 });
    parts.push(...flagpole(0.11, 0.46, 0.04, 0.12));
    const wall = (w: number, d: number, x: number, z: number): Part => ({ geo: box(w, 0.036, d, x, 0, z), color: stone, grad: [0.82, 1.04, 0, 0.036] });
    parts.push(wall(0.44, 0.016, 0, -0.17), wall(0.016, 0.3, -0.215, -0.02), wall(0.016, 0.3, 0.215, -0.02));
    for (const x of [-0.215, 0.215]) parts.push({ geo: box(0.028, 0.06, 0.028, x, 0, 0.13), color: stone });
    return kit(parts);
  }
  // Palácio: corpo central, quatro torreões, e o remate do tema no alto.
  const top = 0.175;
  parts.push({ geo: box(0.44, 0.025, 0.36), color: stone });
  parts.push({ geo: box(0.3, 0.15, 0.22, 0, 0.025), color: lw, grad: [0.85, 1.04, 0.025, top] });
  parts.push({ geo: box(0.312, 0.012, 0.232, 0, top - 0.012), color: ld });
  parts.push({ geo: box(0.05, 0.08, 0.004, 0, 0.025, 0.111), color: DOOR });
  parts.push({ geo: box(0.07, 0.014, 0.02, 0, 0.105, 0.115), color: ld });
  for (const x of [-0.1, -0.05, 0.05, 0.1]) {
    parts.push({ geo: box(0.02, 0.03, 0.004, x, 0.06, 0.111), color: win, glow: 1 });
    parts.push({ geo: box(0.02, 0.03, 0.004, x, 0.06, -0.111), color: win, glow: 1 });
  }
  for (const x of [-0.07, 0, 0.07]) {
    parts.push({ geo: box(0.02, 0.026, 0.004, x, 0.12, 0.111), color: win, glow: 1 });
    parts.push({ geo: box(0.02, 0.026, 0.004, x, 0.12, -0.111), color: win, glow: 1 });
  }
  const crown: CenterCrown = theme.center ?? 'spire';
  // Torreões: coruchéu cônico na Europa, beiral de quatro águas na Ásia, terraço com ameias no Egito e nos Andes.
  const cap = crown === 'pagoda' ? 'eave' : crown === 'pyramid' || crown === 'stepped' ? 'flat' : 'cone';
  for (const [x, z] of [[-0.165, -0.125], [0.165, -0.125], [-0.165, 0.125], [0.165, 0.125]]) {
    if (cap === 'flat') {
      parts.push({ geo: box(0.07, 0.24, 0.07, x, 0.025, z), color: lw, grad: [0.84, 1.05, 0.025, 0.265] });
      parts.push({ geo: box(0.078, 0.012, 0.078, x, 0.255, z), color: ld });
      for (const [mx, mz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push({ geo: box(0.018, 0.022, 0.018, x + mx * 0.028, 0.267, z + mz * 0.028), color: lw });
    } else {
      parts.push({ geo: cyl(0.034, 0.038, 0.24, 9, x, 0.025, z), color: lw, grad: [0.84, 1.05, 0.025, 0.265] });
      parts.push({ geo: cyl(0.04, 0.04, 0.012, 9, x, 0.255, z), color: ld });
      if (cap === 'eave') parts.push({ geo: pyr(0.11, 0.06, 0.11, 0.262).translate(x, 0, z), color: lr });
      else parts.push({ geo: cone(0.042, 0.09, 9, x, 0.267, z), color: lr, grad: [0.9, 1.08, 0.267, 0.357] });
      parts.push({ geo: oct(0.008).translate(x, cap === 'eave' ? 0.33 : 0.365, z), color: GOLD, glow: 0.3 });
    }
    const a = Math.atan2(x, z);
    parts.push({ geo: box(0.012, 0.022, 0.004, 0, 0.17, 0).rotateY(a).translate(x + Math.sin(a) * 0.037, 0, z + Math.cos(a) * 0.037), color: win, glow: 1 });
  }
  let peak = top;
  if (crown === 'spire') {
    parts.push({ geo: box(0.1, 0.17, 0.1, 0, top), color: lw, grad: [0.92, 1.05, top, top + 0.17] });
    parts.push({ geo: box(0.02, 0.04, 0.004, 0, top + 0.09, 0.051), color: win, glow: 1 });
    parts.push({ geo: pyr(0.12, 0.22, 0.12, top + 0.17), color: lr });
    peak = top + 0.39;
  } else if (crown === 'dome') {
    parts.push({ geo: cyl(0.078, 0.082, 0.07, 14, 0, top), color: lw });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      parts.push({ geo: box(0.012, 0.03, 0.004, 0, top + 0.024, 0).rotateY(a).translate(Math.sin(a) * 0.08, 0, Math.cos(a) * 0.08), color: win, glow: 1 });
    }
    parts.push({ geo: new THREE.SphereGeometry(0.084, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1).translate(0, top + 0.07, 0), color: lr, grad: [0.88, 1.1, top + 0.07, top + 0.17] });
    parts.push({ geo: cyl(0.014, 0.016, 0.04, 8, 0, top + 0.162), color: lw });
    peak = top + 0.2;
  } else if (crown === 'pagoda') {
    let y = top;
    for (let i = 0; i < 3; i++) {
      const s = 1 - i * 0.24;
      parts.push({ geo: box(0.13 * s, 0.06, 0.13 * s, 0, y), color: lw });
      parts.push({ geo: box(0.004, 0.028, 0.04 * s, 0.066 * s, y + 0.018), color: win, glow: 1 });
      parts.push({ geo: pyr(0.26 * s, 0.06, 0.26 * s, y + 0.05), color: lr });
      y += 0.085;
    }
    parts.push({ geo: cyl(0.005, 0.007, 0.07, 5, 0, y + 0.02), color: GOLD, glow: 0.3 });
    peak = y + 0.09;
  } else if (crown === 'pyramid') {
    parts.push({ geo: pyr(0.22, 0.17, 0.22, top), color: lw, grad: [0.86, 1.06, top, top + 0.17] });
    parts.push({ geo: pyr(0.05, 0.04, 0.05, top + 0.13), color: GOLD, glow: 0.3 });
    peak = top + 0.17;
  } else if (crown === 'stepped') {
    let y = top;
    for (const w of [0.2, 0.15, 0.1]) {
      parts.push({ geo: box(w, 0.04, w * 0.85, 0, y), color: lw, grad: [0.86, 1.04, y, y + 0.04] });
      y += 0.04;
    }
    parts.push({ geo: cyl(0.04, 0.04, 0.008, 16).rotateX(Math.PI / 2).translate(0, y + 0.045, 0), color: GOLD, glow: 0.3 });
    parts.push({ geo: box(0.008, 0.008, 0.006, 0, y, 0), color: GOLD });
    peak = y + 0.085;
  } else {
    parts.push({ geo: box(0.22, 0.06, 0.12, 0, top), color: lw });
    parts.push({ geo: gable(0.24, 0.15, 0.16, top + 0.06), color: lr, grad: [0.9, 1.06, top + 0.06, top + 0.21] });
    for (const s of [1, -1]) {
      parts.push({ geo: new THREE.BoxGeometry(0.008, 0.07, 0.012).rotateX(0.7).translate(s * 0.122, top + 0.23, 0.012), color: lr });
      parts.push({ geo: new THREE.BoxGeometry(0.008, 0.07, 0.012).rotateX(-0.7).translate(s * 0.122, top + 0.23, -0.012), color: lr });
    }
    peak = top + 0.25;
  }
  // Remate dourado: com o brilho noturno, o bloom o pega de longe.
  parts.push({ geo: cyl(0.003, 0.003, 0.03, 4, 0, peak), color: GOLD }, { geo: oct(0.013).translate(0, peak + 0.04, 0), color: GOLD, glow: 0.3 });
  return kit(parts);
}

// ---------------------------------------------------------------- estruturas das interações

/**
 * Paisagem trabalhada (proposta 9 do docs/IDEIAS_AOE.md): toco com a tora caída ao lado (clareira
 * da serraria), jazida (pedras com pepitas que a instância tinge na cor do minério), mina (galpão,
 * carrinho nos trilhos e monte de minério) e arbusto de frutas (a instância tinge as frutas).
 */
const shadeHex = (c: Col, f: number) => `#${new THREE.Color(c).multiplyScalar(f).getHexString()}`;

function workedGeometries(theme: Theme) {
  const wood = theme.trunk, rock = theme.rock;
  const stump = kit([
    { geo: cyl(0.02, 0.024, 0.016, 7), color: wood, grad: [0.75, 1, 0, 0.016] },
    { geo: cyl(0.0185, 0.0185, 0.002, 7, 0, 0.016), color: '#d8c094' },
    { geo: cyl(0.011, 0.013, 0.1, 6).rotateZ(Math.PI / 2).translate(0.065, 0.012, 0.03), color: wood, grad: [0.8, 1.05, 0, 0.024] },
    { geo: cyl(0.0105, 0.0105, 0.002, 6).rotateZ(Math.PI / 2).translate(0.116, 0.012, 0.03), color: '#d8c094' },
  ]);
  const stones = (x: number, z: number, r: number, k: number) => ({ geo: jitter(new THREE.DodecahedronGeometry(r, 0), r * 0.15, k).scale(1, 0.62, 1).translate(x, r * 0.4, z), color: rock });
  const nuggets = [
    [0.012, 0.022, 0.006],
    [-0.016, 0.018, 0.012],
    [0.004, 0.026, -0.014],
    [-0.006, 0.012, -0.024],
  ].map(([x, y, z]) => ({ geo: oct(0.008).translate(x, y, z), color: '#ffffff', tint: 1, glow: 0.2 }));
  const ore = kit([stones(0, 0, 0.03, 1), stones(-0.03, 0.02, 0.022, 2), stones(0.026, -0.022, 0.018, 3), ...nuggets]);
  // Mina: galpão de tábuas na boca, dois trilhos curtos com o carrinho e o monte de minério.
  const mine = kit([
    stones(-0.02, -0.03, 0.045, 4),
    { geo: box(0.06, 0.05, 0.04, -0.02, 0, 0.0), color: wood },
    { geo: box(0.074, 0.006, 0.056).rotateX(0.32).translate(-0.02, 0.062, 0.0), color: shadeHex(wood, 0.72) },
    { geo: box(0.026, 0.034, 0.002, -0.02, 0, 0.0205), color: '#2a2220' },
    { geo: box(0.004, 0.003, 0.11, 0.035, 0, 0.03), color: '#5a5450' },
    { geo: box(0.004, 0.003, 0.11, 0.055, 0, 0.03), color: '#5a5450' },
    { geo: box(0.03, 0.018, 0.034, 0.045, 0.006, 0.05), color: shadeHex(wood, 0.85) },
    { geo: oct(0.012).scale(1.2, 0.6, 1.2).translate(0.045, 0.026, 0.05), color: '#ffffff', tint: 1, glow: 0.2 },
    { geo: cone(0.026, 0.024, 6, 0.04, 0, -0.035), color: '#ffffff', tint: 1, grad: [0.55, 0.9, 0, 0.024] },
  ]);
  return { stump, ore, mine };
}

/**
 * Frutas do arbusto de frutas, para ficar por cima da moita do tema (`bush`, a mesma posição e escala): cachos pequenos pousados na
 * casca de folhas, longe uns dos outros e só da metade para cima. Os lugares saem da própria moita, então servem a qualquer forma dela.
 */
function berryClusters(bush: THREE.BufferGeometry, far = false): THREE.BufferGeometry {
  const pos = bush.getAttribute('position'), pts: THREE.Vector3[] = [];
  bush.computeBoundingBox();
  const { min, max } = bush.boundingBox!, mid = new THREE.Vector3((min.x + max.x) / 2, max.y * 0.35, (min.z + max.z) / 2);
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > max.y * 0.42) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i));
  // Do mais alto em diante, sempre o ponto mais longe dos já escolhidos.
  const spots = [pts.reduce((a, b) => (b.y > a.y ? b : a))];
  while (spots.length < (far ? 4 : 7)) spots.push(pts.reduce((a, b) => (Math.min(...spots.map((s) => s.distanceTo(b))) > Math.min(...spots.map((s) => s.distanceTo(a))) ? b : a)));
  return kit(spots.flatMap((s, k) => {
    const out = s.clone().sub(mid).normalize(), c = s.clone().addScaledVector(out, -0.004);
    if (far) return [{ geo: oct(0.0095).scale(1, 0.8, 1).translate(c.x, c.y, c.z), color: '#ffffff', tint: 1 }];
    return [0, 1, 2].map((j) => {
      const a = k * 1.7 + j * 2.1, r = 0.0052 - j * 0.0005;
      return { geo: ico(r, 0).translate(c.x + Math.cos(a) * 0.0052, c.y - j * 0.0022, c.z + Math.sin(a) * 0.0052), color: '#ffffff', tint: 1, round: true, grad: [0.72, 1.15, c.y - r * 1.6, c.y + r] as [number, number, number, number] };
    });
  }));
}

/** Pesca (proposta 10 do docs/IDEIAS_AOE.md): o peixe do cardume, e o cais com o varal de peixes. */
function fishingGeometries(theme: Theme) {
  const wood = theme.trunk;
  // Peixe visto de cima, à flor da água (ela é opaca): corpo em fuso, com a cabeça mais cheia que o rabo, cauda aberta em V e as duas
  // nadadeiras. A faixa clara do dorso leva metade da cor da instância: é a mancha da carpa.
  const spindle = (at: [number, number][], y: number, flat: number) =>
    loft(at.map(([x, r]) => Array.from({ length: 6 }, (_, k) => [x, y + Math.sin((k * Math.PI) / 3) * r * flat, Math.cos((k * Math.PI) / 3) * r] as [number, number, number])));
  const fin = (a: number[], b: number[], c: number[]) =>
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...b], 3));
  const tinted = (geo: THREE.BufferGeometry, tint = 1) => ({ geo, color: '#ffffff', tint });
  const fish = kit([
    tinted(spindle([[-0.024, 0.0015], [-0.012, 0.0055], [0.002, 0.0088], [0.014, 0.0078], [0.0225, 0.004], [0.025, 0.0008]], 0, 0.45)),
    tinted(spindle([[-0.009, 0.0008], [0.001, 0.0042], [0.012, 0.0008]], 0.0026, 0.4), 0.5),
    ...[1, -1].flatMap((s) => [
      tinted(fin([-0.022, 0.0004, 0], [-0.042, 0.0004, s * 0.0105], [-0.034, 0.0004, s * 0.001])),
      tinted(fin([0.011, -0.0004, s * 0.006], [0.0015, -0.0004, s * 0.0155], [0.002, -0.0004, s * 0.007])),
    ]),
  ]);
  // Cais: tábuas da margem para a água (+x) sobre estacas, e o varal em A com 4 peixinhos na terra.
  const pier: Part[] = [];
  for (let i = 0; i < 6; i++) pier.push({ geo: box(0.022, 0.004, 0.05, -0.01 + i * 0.024, 0.026, 0), color: i % 2 ? shadeHex(wood, 1.12) : wood });
  for (const x of [0.04, 0.115]) for (const z of [-0.022, 0.022]) pier.push({ geo: cyl(0.0035, 0.004, 0.07, 5, x, -0.04, z), color: shadeHex(wood, 0.7) });
  for (const z of [-0.03, 0.03]) {
    pier.push({ geo: strut([-0.06, 0, z - 0.012], [-0.06, 0.05, z], 0.0025), color: wood });
    pier.push({ geo: strut([-0.06, 0, z + 0.012], [-0.06, 0.05, z], 0.0025), color: wood });
  }
  pier.push({ geo: box(0.003, 0.003, 0.07, -0.06, 0.048, 0), color: wood });
  for (let i = 0; i < 4; i++) pier.push({ geo: oct(0.006).scale(0.5, 1.6, 0.9).translate(-0.06, 0.036, -0.022 + i * 0.015), color: '#9aa4a8' });
  return { fish, pier: kit(pier) };
}

/** Comprimento do trecho de mureta (`mureta`): o `tileBuilder` estica o trecho pela escala em x. */
export const MURETA_LEN = 0.14;

const oficioColors = (theme: Theme, wall: string, roof: string): ofi.OficioColors => ({ wall, roof, wood: theme.trunk, stone: theme.rock, win: theme.window, door: DOOR });

function specialsFor(theme: Theme, walls: string, roofs: string) {
  const wood = theme.trunk;
  const c = oficioColors(theme, walls, roofs);
  const station: Part[] = [
    { geo: box(0.2, 0.012, 0.06), color: '#9a9082' },
    ...[-0.06, 0.06].flatMap((x) => [0.018, -0.018].map((z) => ({ geo: box(0.004, 0.05, 0.004, x, 0.012, z), color: wood }))),
    { geo: box(0.15, 0.006, 0.06, 0, 0.062), color: roofs },
    { geo: box(0.05, 0.04, 0.03, 0.06, 0.012, -0.012), color: walls },
    { geo: box(0.02, 0.012, 0.004, 0.06, 0.03, 0.004), color: theme.window, glow: 1 },
  ];


  return {
    'special:station': ofi.stationGeometry(PRIMS, c),
    'special:watermill': ofi.watermillGeometry(PRIMS, c),
    'special:lighthouse': ofi.lighthouseGeometry(PRIMS, c),
    well: ofi.wellGeometry(PRIMS, c),
    logs: ofi.lumberGeometry(PRIMS, c),
    woodpile: woodpileGeometry(wood),
    fence: ofi.pastureGeometry(PRIMS, c, theme.flag ? null : flagGeo(0.07, 0.038, 0.14)),
    mureta: ofi.muretaGeometry(PRIMS, MURETA_LEN),
    apiary: theme.hives ? hivesGeometry(PRIMS, theme.hives, c) : ofi.apiaryGeometry(PRIMS, c),
    granary: theme.store === 'barro' ? clayGranary(PRIMS, c) : ofi.granaryGeometry(PRIMS, c),
    station: theme.platform && epochPieces ? platformGeometry(PRIMS, c, theme.platform) : kit(station),
    silo: theme.store ? storeGeometry(PRIMS, theme.store, c) : ofi.siloGeometry(PRIMS, c),
    wheel: wheelGeometry(wood),
  };
}

/** Pilha de toras do quintal, onde o galpão não cabe (com `?jardins=vivos`, sempre). */
function woodpileGeometry(wood: Col) {
  return kit(Array.from({ length: 5 }, (_, i) => {
    const row = i < 3 ? 0 : 1, z = row === 0 ? (i - 1) * 0.019 : (i - 3.5) * 0.019;
    return { geo: cyl(0.009, 0.009, 0.08, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 0.009 + row * 0.016, z), color: wood, grad: [0.8, 1.1, 0, 0.03] as [number, number, number, number] };
  }));
}

// ---------------------------------------------------------------- instâncias

/** Os atributos float do kit já intercalados (a cópia em CPU), guardados por geometria-base. Só o array é compartilhado, nunca o buffer da GPU. */
const packedOf = new WeakMap<THREE.BufferGeometry, { stride: number; data: Float32Array; plain: [string, number, number][] } | null>();

/**
 * Os atributos do kit (`position`, `normal`, `color`, `tint`, `glow`, `vol`...) num buffer intercalado só: o WebGPU aceita 8 buffers de
 * vértice por malha e cada atributo solto conta um (mais `iColor` e a matriz da instância, que passa a 2 quando há mais de 1000
 * instâncias e o TRAA pede a matriz anterior). Intercalado, os nomes e a leitura nos materiais não mudam, e o kit usa 1 buffer.
 * O array em CPU vale por geometria-base (cache), mas cada geometria ganha o SEU `InterleavedBuffer`: o three destrói o buffer da GPU
 * quando a geometria é descartada (`Geometries.onDispose` -> `Attributes.delete`), e um buffer dividido entre lotes quebrava os outros
 * (`Buffer used in submit while destroyed`, issue #115). Os `BufferAttribute` soltos do `base` seguem compartilhados: o three só apaga a
 * entrada deles e recria no próximo quadro.
 */
/** Vértices por fatia da cópia intercalada (`packKit`). */
const PACK = 9000;
function* weave(base: THREE.BufferGeometry): Generator<void, Record<string, THREE.BufferAttribute | THREE.InterleavedBufferAttribute>> {
  let packed = packedOf.get(base);
  if (packed === undefined) {
    const plain = Object.entries(base.attributes).filter(([, a]) => (a as THREE.BufferAttribute).isBufferAttribute && a.array instanceof Float32Array && !(a as THREE.BufferAttribute).normalized);
    packed = null;
    if (plain.length >= 3) {
      const count = plain[0][1].count;
      const stride = plain.reduce((n, [, a]) => n + a.itemSize, 0);
      const data = new Float32Array(count * stride);
      const layout: [string, number, number][] = [];
      let off = 0;
      for (const [k, a] of plain) {
        const from = a.array, size = a.itemSize;
        for (let i = 0, at = off, o = 0; i < count; i++, at += stride) {
          for (let c = 0; c < size; c++) data[at + c] = from[o++];
          if (i % PACK === PACK - 1) yield;
        }
        yield;
        layout.push([k, a.itemSize, off]);
        off += a.itemSize;
      }
      packed = { stride, data, plain: layout };
    }
    packedOf.set(base, packed);
  }
  const out = { ...base.attributes } as Record<string, THREE.BufferAttribute | THREE.InterleavedBufferAttribute>;
  if (packed) {
    const buf = new THREE.InterleavedBuffer(packed.data, packed.stride);
    for (const [k, size, off] of packed.plain) out[k] = new THREE.InterleavedBufferAttribute(buf, size, off);
  }
  return out;
}

const interleaved = (base: THREE.BufferGeometry) => finish(weave(base));

/** Deixa no kit só o array intercalado: os soltos dobrariam a memória das formas grandes que ninguém mais lê (as da rua). Em fatias, como a obra delas. */
export function* packKit(g: THREE.BufferGeometry): Generator<void, THREE.BufferGeometry> {
  for (const [k, a] of Object.entries(yield* weave(g))) g.setAttribute(k, a);
  return g;
}
/** A obra de uma forma da rua e, no fim, a cópia intercalada dela; `true` é a obra que não devolve forma. */
export function* packed<T extends THREE.BufferGeometry | true>(job: Generator<void, T>): Generator<void, T> {
  const made = yield* job;
  if (made !== true) yield* packKit(made);
  return made;
}

/**
 * `packKit` com os vértices repetidos juntados por um índice: a folhagem é feita de tiras, e metade dos vértices dela é cópia exata de
 * outro. Compara a linha inteira (posição, normal, cor...), então a imagem não muda.
 */
function weldKit(g: THREE.BufferGeometry) {
  interleaved(g);
  const packed = packedOf.get(g);
  if (!packed || g.index) return finish(packKit(g));
  const { stride, data } = packed, n = data.length / stride, bits = new Int32Array(data.buffer, data.byteOffset, data.length);
  // A comparação é pelos bits, e o −0 das normais tem de casar com o 0.
  for (let i = 0; i < data.length; i++) data[i] += 0;
  let size = 1024;
  while (size < n * 2) size *= 2;
  const table = new Int32Array(size).fill(-1), first = new Uint32Array(n), index = new Uint32Array(n);
  let unique = 0;
  for (let i = 0; i < n; i++) {
    const row = i * stride;
    let h = 0;
    for (let c = 0; c < stride; c++) h = Math.imul(h ^ bits[row + c], 0x9e3779b1), h ^= h >>> 15;
    for (let at = h & (size - 1); ; at = (at + 1) & (size - 1)) {
      const u = table[at];
      if (u < 0) {
        table[at] = index[i] = unique;
        first[unique++] = i;
        break;
      }
      const other = first[u] * stride;
      let c = 0;
      while (c < stride && bits[row + c] === bits[other + c]) c++;
      if (c < stride) continue;
      index[i] = u;
      break;
    }
  }
  const slim = new Float32Array(unique * stride);
  for (let u = 0; u < unique; u++) slim.set(data.subarray(first[u] * stride, (first[u] + 1) * stride), u * stride);
  packed.data = slim;
  g.setIndex(new THREE.BufferAttribute(unique > 65535 ? index : Uint16Array.from(index), 1));
  return finish(packKit(g));
}

/**
 * Geometria para um InstancedMesh: compartilha o array do kit (o buffer da GPU é de cada geometria) e acrescenta
 * `iColor`, a cor de cada instância (a mesma geometria base serve a vários meshes).
 */
export function instGeometry(base: THREE.BufferGeometry, cap: number, colors?: Float32Array) {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(interleaved(base))) g.setAttribute(k, a);
  if (base.index) g.setIndex(base.index);
  if (base.userData.herd) {
    g.userData.herd = base.userData.herd;
    g.setDrawRange(base.drawRange.start, base.drawRange.count);
    g.setAttribute('iGraze', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4));
  }
  if (base.userData.near !== undefined) g.userData.near = base.userData.near;
  // Figuras: o trecho do nível de detalhe é de cada lote, e a pose (pernas, pescoço, rodas) é de cada instância.
  if (base.userData.lods) {
    g.userData.lods = base.userData.lods;
    g.setDrawRange(base.drawRange.start, base.drawRange.count);
    g.setAttribute('iPose', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4));
  }
  const arr = new Float32Array(cap * 3).fill(1);
  if (colors) arr.set(colors.subarray(0, Math.min(colors.length, arr.length)));
  g.setAttribute('iColor', new THREE.InstancedBufferAttribute(arr, 3));
  g.boundingSphere = base.boundingSphere;
  return g;
}

/** Cor da instância i (a geometria precisa ter vindo de `instGeometry`). */
export function setInstColor(mesh: THREE.InstancedMesh, i: number, c: THREE.Color) {
  const a = mesh.geometry.getAttribute('iColor') as THREE.InstancedBufferAttribute;
  a.setXYZ(i, c.r, c.g, c.b);
}

/** Fogueira: as línguas de `flameGeometry` mais largas e mais altas; o material `fire` a recolhe ao chão de dia. */
function fireGeometry(): THREE.BufferGeometry {
  // A mesma chama das torres (`flameGeometry`), no tamanho da fogueira: `materials.ts` lê a altura dela em `FIRE_H`.
  return flameGeometry(PRIMS).scale(1.75, FIRE_H / 0.1, 1.75);
}

/** Lanterna de beira de estrada: poste, caixa acesa e chapéu. A caixa acende com a noite. */
function lanternGeometry(): THREE.BufferGeometry {
  return kit([
    { geo: cyl(0.012, 0.015, 0.16, 5), color: '#3a342c' },
    { geo: box(0.046, 0.05, 0.046, 0, 0.16, 0), color: '#ffd98a', glow: 1 },
    { geo: cone(0.04, 0.028, 4, 0, 0.21, 0), color: '#2a2622' },
  ]);
}

/** Chave do kit da luz de rua do tema (`Theme.streetLight`): enfeite parado, na malha da região. */
export const STREET_LIGHT = 'prop:luz';
/**
 * Kits que são uma luz no chão por si (estudo da luz, onda 2): [força, raio] da poça de luz, que nasce no pé deles, sem o avanço
 * para a frente nem a sombra de contato das casas. A lanterna de pedra (`prop:toro`) e a fogueira (`fire`) não tinham poça.
 */
const LAMPS: Record<string, readonly [number, number]> = {
  [STREET_LIGHT]: [0.62, 0.1],
  lantern: [0.55, 0.105],
  'prop:toro': [0.4, 0.075],
  fire: [0.55, 0.12],
  'special:lighthouse': [0.5, 0.2],
};
/** A torre de época (`Theme.epoch.lighthouse`), com fogo ou lanterna: a poça do farol, mais fraca e menor, e sem o facho. */
const TOWER_LAMP = [0.45, 0.17] as const;

/** Faixa de altura em que um kit barra as pernas de quem passa (`Lib.foot`). */
const FOOT_LOW = 0.012, FOOT_HIGH = 0.06, HEAD = 0.075;

export class Lib {
  private readonly groundFlat = makeGroundMaterial();
  /** Lote da torre de época: o do farol, quando ela o substitui, ou o dela, quando os dois convivem. */
  private towerKey = '';
  /** O `special:lighthouse` deste tema é farol de verdade, com o facho que gira? */
  get beacon() {
    return this.towerKey !== EPOCH_KEY.lighthouse;
  }
  private groundField: ReturnType<typeof makeGroundMaterial> | null = null;
  /** Terra contínua: o chão lê o campo de terreno do mundo (material à parte, compilado só quando o fluido liga; os outros modos ficam com o chão de sempre). */
  land = false;
  get ground() {
    return this.land ? (this.groundField ??= makeGroundMaterial(true)) : this.groundFlat;
  }
  readonly water = makeWaterMaterial();
  /** Cachoeira (R3): lâmina d'água (opaca) e espuma da bacia (transparente). */
  readonly fall = makeFallMaterial();
  readonly foam = makeFoamMaterial();
  readonly mats: Record<MatKey, THREE.Material> = makeDecoMaterials();
  readonly geos = new Map<string, THREE.BufferGeometry>();
  houseMeta: HouseMeta[] = [];
  landmarkMeta: { sails: [number, number, number] | null } = { sails: null };
  /** Marco do miolo da vila (`render/villageMark.ts`): o kit e a escala; null nos temas sem marco. */
  coreMark: CoreMark | null = null;
  /** Altura e largura do corpo da maravilha do tema (para o andaime). */
  wonderSize = { h: 0.4, w: 0.4 };
  /** Era das casas nos pools e, por tipo de casa, a altura da chaminé dela sobre a do tema (fumaça). */
  era = 0;
  private chimScale: number[] = [];
  /** O tema das casas de `eraGeos`. */
  private eraTheme: Theme | null = null;
  /** Por era e tipo de casa: a parede e o telhado de sempre (com o acabamento de perto) e a casa leve de longe (A8). */
  private eraGeos: { wall: THREE.BufferGeometry; roof: THREE.BufferGeometry; farWall: THREE.BufferGeometry; farRoof: THREE.BufferGeometry; chimY: number }[][] = [];
  /** A casa leve da era atual, por chave (`wall:i`, `roof:i`): `lodGeo(k, 2)` a entrega junto com as árvores leves (`CloseTrees.setFarTrees`). */
  private houseFar = new Map<string, THREE.BufferGeometry>();

  /** A boca da chaminé `i` da lista (`TileBuild.chimneys`) na era atual: só a altura da casa muda, nunca a do morro ou do piso dela. */
  chimTop(list: readonly number[], i: number) {
    return list[i + 1] + list[i + 4] * ((this.chimScale[list[i + 3]] ?? 1) - 1);
  }

  private readonly centerRooms: (readonly number[])[] = [];
  /** O que o Centro da era `era` ocupa no chão da praça, em volta: a distância do meio até onde ele chega em cada uma das `ROOMS` direções. */
  centerRoom(era: number): readonly number[] {
    const geo = this.geo(`center:${era}`);
    return (this.centerRooms[era] ??= geo ? centerRoom(geo, this.eraTheme?.centerScale ?? 1) : new Array<number>(ROOMS).fill(0));
  }

  /** De que era é a forma de cada tipo de casa agora (`kindEras`: no meio passo entre duas eras, metade já trocou). */
  private kindEra: number[] = [];
  /** A era da forma que o kit `key` tem agora: a do tipo de casa, ou a do Centro. */
  eraOf(key: string) {
    return /^(wall|roof):/.test(key) ? this.kindEra[+key.slice(5)] ?? this.era : Math.floor(this.era);
  }

  /** Casas na era `era` (de 0 a 3, com meio passo): troca as geometrias `wall:i` e `roof:i` e devolve as chaves trocadas. */
  setEra(era: number) {
    this.era = era = Math.max(0, Math.min(3, era));
    const keys: string[] = [];
    this.kindEra = this.eraTheme ? kindEras(this.eraTheme, era) : [];
    this.kindEra.forEach((e, i) => {
      const g = this.eraGeos[e]?.[i];
      if (!g) return;
      for (const [k, geo, far] of [[`wall:${i}`, g.wall, g.farWall], [`roof:${i}`, g.roof, g.farRoof]] as const) {
        if (this.geos.get(k) === geo) continue;
        this.geos.set(k, geo);
        this.houseFar.set(k, far);
        keys.push(k);
      }
      const base = this.houseMeta[i]?.chimney?.[1];
      this.chimScale[i] = base && g.chimY ? g.chimY / base : 1;
    });
    return keys;
  }

  applyTheme(theme: Theme) {
    for (const [k, g] of this.geos) if (!/^(wall|roof):/.test(k)) g.dispose();
    this.geos.clear();
    this.litKeys.clear();
    const set = (k: string, g: THREE.BufferGeometry | null) => g && this.geos.set(k, g);
    U.water.value.set(theme.water);
    FALL.tint.value.set(theme.relief?.fall?.tint ?? new THREE.Color(theme.water).lerp(new THREE.Color('#ffffff'), 0.28));
    FALL.foam.value.set(theme.relief?.fall?.foam ?? '#f4f9ff');
    U.sparkle.value.set(theme.sparkle);
    U.glow.value.set(theme.window);
    U.leafClump.value = theme.leafClumps ?? 0;

    for (const g of this.farGeos.values()) g.dispose();
    this.farGeos.clear();
    for (const g of this.closeGeos.values()) g.dispose();
    this.closeGeos.clear();
    // As árvores da mata, mais as que só aparecem em fileira, na praça ou no pomar (`hedgerows`, `squareTree`, `orchard`).
    for (const f of [...theme.forest, ...(theme.hedgerows ?? []), ...(theme.squareTree ? [theme.squareTree] : []), ...(theme.orchard ? [theme.orchard] : [])]) {
      if (this.geos.has(`tree:${f.geo}`)) continue;
      // Nível 0 = de perto (só a miniatura tem), 1 = vista de jogo, 2 = de longe.
      const build = (lod: Lod) => {
        const mini = treeBase ? null : miniTree(f.geo, theme.trunk, lod);
        if (mini) {
          const g = kit(mini);
          return crownVol(FACETED.has(f.geo) ? g : softCanopy(g, Math.min(SOFT[f.geo] ?? 0.75, MINI_SOFT)));
        }
        if (lod === 0) return null;
        farTree = lod === 2;
        treeBuild = true;
        try {
          const g = treeGeometry(f.geo, theme.trunk);
          return crownVol(FACETED.has(f.geo) ? g : softCanopy(g, SOFT[f.geo]));
        } finally {
          farTree = false;
          treeBuild = false;
        }
      };
      set(`tree:${f.geo}`, build(1));
      this.farGeos.set(`tree:${f.geo}`, build(2)!);
      const close = build(0);
      if (close) this.closeGeos.set(`tree:${f.geo}`, close);
    }
    this.domeKeys.clear();
    theme.houses.forEach((k, i) => k.roof === 'dome' && this.domeKeys.add(`roof:${i}`));
    // A decoração sai sempre das casas do tema como ele é (a segunda era): a era só troca a
    // geometria dos pools `wall:i` e `roof:i` (setEra), e a fumaça acompanha a altura da chaminé.
    this.houseMeta = theme.houses.map((k) => {
      const r = roofGeometry(k.roof, k.body, !!k.chimney, undefined, k.architecture);
      r.geo.dispose();
      return { h: BODY[k.body].h, top: r.top, chimney: r.chim };
    });
    for (const g of this.eraGeos.flat()) g.wall.dispose(), g.roof.dispose(), g.farWall.dispose(), g.farRoof.dispose();
    this.houseFar.clear();
    this.centerRooms.length = 0;
    this.eraTheme = theme;
    this.eraGeos = [0, 1, 2, 3].map((e) =>
      housesAtEra(theme, e).map((k) => {
        const r = houseRoof(k);
        const wall = wallGeometry(k, theme.window), farWall = wallGeometry(k, theme.window, true);
        wall.userData.near = farWall.userData.near = wallCode(k);
        return { wall, roof: r.geo, farWall, farRoof: houseRoof(k, true).geo, chimY: r.chim?.[1] ?? 0 };
      }),
    );
    // O lote precisa servir mesmo depois da virada de era e da troca de distância.
    this.houseMeta.forEach((meta, i) => {
      let w = 0, d = 0;
      for (const era of this.eraGeos) {
        const g = era[i];
        for (const geo of [g.wall, g.roof, g.farWall, g.farRoof]) {
          if (!geo.boundingBox) geo.computeBoundingBox();
          const { min, max } = geo.boundingBox!;
          w = Math.max(w, -min.x, max.x);
          d = Math.max(d, -min.z, max.z);
        }
      }
      meta.eaves = [w, d];
    });
    this.setEra(this.era);
    // Marcos: o do tema (`landmark`) e os outros (`landmarks`, lote `landmark:<i>`). Os do ateliê (A7) levam o material dos esculpidos
    // (`softKeys`) e a versão leve do zoom aberto, trocada junto com as árvores (`CloseTrees.setFarTrees`).
    this.softKeys.clear();
    for (const k of ['special:station', 'special:watermill', 'special:lighthouse', 'logs', 'apiary', 'silo', 'granary', ...(theme.farmstead && theme.store ? ['farm:silo'] : []), ...(theme.mill === 'granary' ? ['mill'] : [])]) this.softKeys.add(k);
    this.crag = false;
    const marks: [string, Landmark, [string, string, string]][] = [['landmark', theme.landmark, theme.landmarkColors], ...(theme.landmarks ?? []).map((m, i) => [`landmark:${i}`, m.kind, m.colors] as [string, Landmark, [string, string, string]])];
    for (const [key, kind, colors] of marks) {
      set(key, landmarkGeometry(kind, colors, theme.window, false, theme.markTints));
      if (!isMarco(kind)) continue;
      this.softKeys.add(key);
      this.farGeos.set(key, landmarkGeometry(kind, colors, theme.window, true, theme.markTints)!);
    }
    // As casas escavadas da Capadócia levam as normais suaves da rocha.
    theme.houses.forEach((k, i) => {
      if (CARVED_ROOFS.has(k.roof)) this.softKeys.add(`wall:${i}`).add(`roof:${i}`);
    });
    if (theme.center === 'waag' || theme.center === 'alpe' || theme.center === 'templo' || theme.center === 'praca' || theme.center === 'green' || theme.center === 'tufo' || theme.center === 'patio' || theme.center === 'camara' || theme.center === 'joka' || theme.center === 'tun') for (let e = 0; e < 4; e++) this.softKeys.add(`center:${e}`);
    if (theme.wonder?.core === 'stadhuis' || theme.wonder?.core === 'landwasser' || theme.wonder?.core === 'porcelana' || theme.wonder?.core === 'heddal') this.softKeys.add('wonder:body');
    const [lw, lr, ld] = theme.landmarkColors;
    if (marks.some(([, kind]) => SAIL_MARKS.has(kind)) || theme.mill === 'windmill' || theme.mill === 'tower') set('sails', sailsGeometry(ld, '#f3ead8'));
    set('mill', theme.mill === 'windmill' ? windmillBody(lw, lr, ld, theme.window) : theme.mill === 'tower' ? kit(prov.towerMillParts(lw, lr, ld, theme.window, DOOR)) : theme.mill === 'windpump' ? windpumpBody(theme.trunk) : theme.mill === 'stilt' ? stiltGeometry(theme.houses[0].walls[0], theme.houses[0].roofs[0], theme.trunk) : theme.mill === 'raccard' ? raccardGeometry(PRIMS, theme.houses[0].walls[0], theme.houses[0].roofs[2] ?? theme.houses[0].roofs[0], theme.rock) : theme.mill === 'engenho' ? engenhoGeometry(TOOLS, lw, lr, theme.window) : null);
    if (theme.mill === 'windpump') set('rotor', rotorGeometry());
    // Moinho d'água (`Theme.millByWater`): casa e roda grande; o engenho do Brasil leva só a roda, que gira.
    if (theme.millByWater) {
      set('mill:water', waterMillGeometry(TOOLS, lw, lr, theme.window, theme.trunk, theme.rock));
      set('wheel:mill', millWheelGeometry(TOOLS, 0.065, 0.04, theme.trunk, '#4a3a30'));
    }
    if (theme.mill === 'engenho') set('wheel:engenho', millWheelGeometry(TOOLS, 0.036, 0.016, '#7a5238', '#6a4a32', 6));
    gatesOf(theme).forEach((g, i) => set(`gate:${i}`, gateGeometry(g.style, g.colors, theme.window)));
    if (theme.terminus) {
      const h0 = theme.houses[0], h1 = theme.houses[1] ?? h0;
      set('terminus', terminusGeometry(PRIMS, theme.terminus, { wall: h0.walls[0], roof: h0.roofs[0], wall2: h1.walls[0], roof2: h1.roofs[0], trim: h0.trim ?? '#f1e6d2', wood: theme.trunk, rock: theme.rock, window: theme.window, door: DOOR }));
    }
    if (theme.bridge) set('bridge', bridgeGeometry(theme.bridge.style, theme.bridge.colors));
    // Campo em faixas: a tulipa (Holanda) usa o kit de sempre; a lavanda (Provença) vira a touceira comprida da fileira.
    const band = bandCrop(theme);
    // Com estação de repouso no tema (`SeasonLook.fieldRest`), as flores das faixas usam o material que afunda nessa estação.
    this.restCrop = band && Object.values(theme.seasonLook ?? {}).some((l) => l?.fieldRest) ? `crop:${band.style}` : null;
    if (band?.style === 'tulip') set('crop:tulip-shoot', kit(tulipParts(true)));
    if (band?.style === 'lavender') {
      set('crop:lavender', prov.lavenderRowGeometry(PRIMS));
      set('crop:lavender-shoot', prov.lavenderRowGeometry(PRIMS, true));
    }
    for (const c of theme.crops) if (!this.geos.has(`crop:${c.style}`)) set(`crop:${c.style}`, cropGeometry(c.style));
    // Versão leve de longe das plantações (O6): só quando corta ao menos um quarto dos triângulos (o trigo de 63 fica com 12; a tulipa
    // de 114, com 18). A lavanda das faixas tem a sua versão leve no próprio kit. O gelo (`icefield`) fica de fora: é
    // chato, de discos, e a haste em cartão das primitivas de longe os poria de pé.
    for (const c of theme.crops) {
      const key = `crop:${c.style}`, full = this.geos.get(key);
      if (!full || this.farGeos.has(key) || c.style === 'icefield') continue;
      const far = cropFarGeometry(c.style, band?.style === 'lavender' && c.style === 'lavender' ? () => prov.lavenderRowGeometry(PRIMS, false, true) : undefined);
      if (far && far.attributes.position.count <= full.attributes.position.count * 0.75) this.farGeos.set(key, far);
      else far?.dispose();
    }
    // Cultura em sebe contínua (`CropLayout.row`, o chá): o trecho esculpido que o `tileBuilder` estica até o passo da fileira.
    // Normais suaves e sem vento (`row:` vai para o `reliefSoft`), e a versão leve de longe troca no lote inteiro, como as moitas.
    for (const c of theme.crops) {
      if (!CROP_LAYOUT[c.style].row || this.geos.has(`row:${c.style}`)) continue;
      set(`row:${c.style}`, rice.teaRowGeometry(PRIMS));
      this.farGeos.set(`row:${c.style}`, rice.teaRowGeometry(PRIMS, true));
      this.softKeys.add(`row:${c.style}`);
    }
    // Lago congelado: o pesqueiro que cada parcela de gelo pode ganhar (a tenda de varas ou a cabana sobre patins) e os buracos.
    if (theme.crops.some((c) => c.style === 'icefield')) {
      set('icecamp', pesca.iceCampGeometry(PRIMS));
      set('icehut', pesca.iceHutGeometry(PRIMS));
      this.softKeys.add('icecamp').add('icehut');
      if (theme.iceFields) set('icehole', pesca.iceHoleGeometry(PRIMS));
    }
    const sp = specialsFor(theme, theme.houses[0].walls[0], theme.houses[0].roofs[0]);
    this.farGeos.set('mureta', ofi.muretaGeometry(PRIMS, MURETA_LEN, true));
    this.farGeos.set('well', ofi.wellGeometry(PRIMS, oficioColors(theme, theme.houses[0].walls[0], theme.houses[0].roofs[0]), true));
    for (const [k, g] of Object.entries(sp)) set(k, g);
    if (theme.mill === 'granary') set('mill', sp.granary);
    // Sub-bosque com forma por tema (`Theme.undergrowth`, kits/flora.ts); sem o campo, as formas de sempre. As chaves não mudam.
    const ug = theme.undergrowth;
    set('grass', kit(grassParts(ug?.grass)));
    this.farGeos.set('grass', kit(grassParts(ug?.grass, true)));
    set('reed', kit(reedParts(ug?.reed, ug?.reedHead) ?? tuft(5, 0.07, 0.004, 0.012, 0.8, 0.01, 29).map((geo) => ({ geo, color: '#4f7a3a', grad: [0.6, 1.1, 0, 0.07] as [number, number, number, number] }))));
    // As moitas em tufos (`bushParts`) ficam com o alisamento das árvores de miniatura, para os lóbulos aparecerem.
    set('bush', crownVol(softCanopy(kit(bushParts(ug?.bush, false, ug?.bushAccent)), MINI_SOFT)));
    this.farGeos.set('bush', crownVol(softCanopy(kit(bushParts(ug?.bush, true, ug?.bushAccent)), MINI_SOFT)));
    if (theme.berry) {
      // Moita aberta (varas secas, roseta) não segura cacho: as frutas nascem numa moita redonda de folhas.
      if (fruitBush(theme) !== 'bush') {
        set('bush:fruta', crownVol(softCanopy(kit(bushParts(undefined, false)), MINI_SOFT)));
        this.farGeos.set('bush:fruta', crownVol(softCanopy(kit(bushParts(undefined, true)), MINI_SOFT)));
      }
      const host = this.geos.get(fruitBush(theme))!;
      set('berry', berryClusters(host));
      this.farGeos.set('berry', berryClusters(host, true));
    }
    set('rock', kit([{ geo: new THREE.DodecahedronGeometry(0.04, 0).scale(1, 0.6, 1).translate(0, 0.012, 0), color: '#fff', tint: 1 }]));
    this.farGeos.set('rock', kit([{ geo: new THREE.OctahedronGeometry(0.042, 0).scale(1, 0.55, 1).translate(0, 0.012, 0), color: '#fff', tint: 1 }]));
    // Relevo decorativo (Theme.relief): serra e morro, com a versão leve no mesmo molde das árvores.
    if (theme.relief && theme.relief.amp > 0) {
      const foot = theme.ground[0];
      const snow = !!theme.relief.snow;
      if (theme.relief.style === 'serra' && theme.relief.granite) {
        set('peak', graniteGeometry(TOOLS, theme.relief.granite, foot, false));
        this.farGeos.set('peak', graniteGeometry(TOOLS, theme.relief.granite, foot, true));
      } else if (theme.relief.style === 'serra') {
        const mist = theme.relief.mist;
        const { crown, form, canopy } = theme.relief, rock = theme.relief.rock ?? theme.rock;
        U.cragCover.value.set(snow ? '#f4f7fb' : canopy?.[0] ?? '#ffffff');
        U.cragCover2.value.set(snow ? '#dbe8f6' : canopy?.[1] ?? '#ffffff');
        U.cragWood.value = snow ? 0 : 1;
        set('peak', peakGeometry({ snow, foot, mist, crown, rock, form, canopy: !!canopy }));
        this.crag = true;
        this.farGeos.set('peak', peakGeometry({ snow, foot, mist, crown, rock, form, canopy: !!canopy, far: true }));
      } else if (theme.relief.style === 'chamine') {
        // Chaminés de fada: o grupo de cones de tufo com chapéu, no mesmo `peak` (mesma pegada da serra).
        set('peak', cap.fairyChimneyGeometry(PRIMS));
        this.farGeos.set('peak', cap.fairyChimneyGeometry(PRIMS, { far: true }));
        if (theme.relief.monastery) {
          set('mosteiro', cap.rockMonasteryGeometry(PRIMS));
          this.farGeos.set('mosteiro', cap.rockMonasteryGeometry(PRIMS, { far: true }));
        }
      } else if (theme.relief.style === 'falesia') {
        // Falésia: mesas de arenito de topo chato, no mesmo `peak` (mesma pegada da serra).
        set('peak', mesaGeometry({ foot }));
        this.farGeos.set('peak', mesaGeometry({ foot, far: true }));
      }
      if (reliefBase()) {
        set('hill', hillGeometry());
        this.farGeos.set('hill', hillGeometry({ far: true }));
      }
    }
    if (theme.irrigation) set('shaduf', shadufGeometry());
    // A geometria segue o tema. A chave continua única em qualquer estágio.
    set('barn', barnGeometry(theme.barn));
    if (theme.barn.style === 'stolp' || theme.barn.style === 'silos' || theme.barn.style === 'paiol') this.farGeos.set('barn', barnGeometry(theme.barn, true));
    set('shed', shedGeometry(PRIMS, theme.barn));
    this.farGeos.set('shed', shedGeometry(PRIMS, theme.barn, true));
    // Sítios de lavoura (`Theme.farmstead`): o celeiro e o curral são os kits de sempre; estes são os que só a fazenda usa.
    if (theme.farmstead) {
      const h0 = theme.houses[0], fc = { walls: h0.walls[0], roofs: h0.roofs[0], wood: theme.trunk, window: theme.window };
      // O silo do sítio é o paiol da época (tema com `farmstead` tem `store`: `tests/escala-casas.ts` cobra), centrado e em escala menor que a do kit de fazenda (a peça o põe a 1,8).
      if (theme.store) set('farm:silo', storeGeometry(PRIMS, theme.store, oficioColors(theme, fc.walls, fc.roofs)).translate(-0.02, 0, 0).scale(0.66, 0.66, 0.66));
      set('farm:tank', tankGeometry(PRIMS, fc));
      set('farm:cart', cartGeometry(PRIMS, fc));
      set('farm:house', farmhouseGeometry(PRIMS, fc));
    }
    set('flower', kit(flowerParts(ug?.flower)));
    this.farGeos.set('flower', kit(flowerParts(ug?.flower, true)));
    set('lily', kit(lilyParts(ug?.lily, ug?.lilyFlower) ?? [{ geo: cyl(0.035, 0.035, 0.006, 7, 0, 0.011), color: '#fff', tint: 1 }, { geo: oct(0.008).translate(0.01, 0.02, 0.006), color: '#f7c6d8' }]));
    const pied = theme.animals.coat === 'friesian';
    set('animal', !figures && dairyHerd && pied ? dairyCow() : beastGeometry(theme.animals.kind, pied));
    // Fauna extra do tema: um kit por espécie (`fauna:<kind>`), o mesmo desenho do bicho de pasto.
    for (const f of theme.fauna ?? []) if (!this.geos.has(`fauna:${f.kind}`)) set(`fauna:${f.kind}`, beastGeometry(f.kind));
    // O tjalk anda em dois lotes, casco e velame (`boat:rig`), para o `Life` baixar o mastro sob a ponte levadiça.
    const lowerRig = theme.boat === 'tjalk' && theme.bridge?.style === 'draw';
    const folk = theme.folk ?? { skin: '#c99a72', hat: 'none', hatColor: '#000' };
    const boatFig = (part: 'all' | 'hull' | 'rig', crew = true) => (figures && hasBoat(theme.boat) ? withLods((d) => boatFigure(theme.boat, theme.boatColors, crew ? folk : null, part, d, theme.flag), FIGURE.boat) : null);
    set('boat', boatFig(lowerRig ? 'hull' : 'all') ?? boatGeometry(theme.boat, theme.boatColors, lowerRig ? 'hull' : 'all'));
    if (lowerRig) set('boat:rig', boatFig('rig') ?? boatBody(theme.boat, theme.boatColors, 'rig'));
    // A barca puxada a cavalo (`Theme.towboat`): o casco, o cavalo com o condutor e a corda.
    if (theme.towboat) {
      const colors = theme.towboat;
      set('tow:barge', withLods((d) => towboatFigure(colors, folk, d, theme.flag), FIGURE.towboat));
      set('tow:horse', withLods((d) => towHorseFigure(colors[1], folk, d), vehicleScale('cart')));
      set('rope', ropeGeometry());
    }
    const look: VehicleLook = { colors: theme.vehicleColors, folk, animal: theme.animals.kind, lantern: LANTERNS };
    const vehicle = (kind: VehicleKind, part: VehiclePart, l = look) => (figures && vehicleFigure(kind, part, l, 0) ? withLods((d) => vehicleFigure(kind, part, l, d)!, vehicleScale(kind)) : null);
    const vHead = vehicle(theme.vehicle, 'head');
    const v = vHead ? null : vehicleGeometry(theme.vehicle, theme.vehicleColors, theme.animals.kind);
    set('vehicle:head', vHead ?? v!.head);
    set('vehicle:car', vehicle(theme.vehicle, 'car') ?? v!.car);
    // Carga por cima do vagão (caixotes); no trem esculpido o último vagão já é o de carga.
    set('cargo', vehicle(theme.vehicle, 'load') ?? cargoGeometry());
    // A ferrovia que chega (`Theme.railway`): o trem dela, no lugar da carroça, e a estação do fim da linha.
    if (theme.railway && ironRoads) {
      const { train, colors, depot: [wall, wood, roof] } = theme.railway;
      for (const part of ['head', 'car', 'load'] as const) set(`train:${part}`, withLods((d) => trainPart(train, part, { colors, folk }, d), TRAIN_SCALE));
      set('depot', depotGeometry(PRIMS, train, { wall, wood, roof, rock: theme.rock, window: theme.window }));
    }
    // Peças de chão do prado (Theme.groundKits): `ground:<kit>`.
    for (const g of theme.groundKits ?? []) {
      if (this.geos.has(`ground:${g.kit}`)) continue;
      set(`ground:${g.kit}`, g.kit === 'borie' ? prov.borieGeometry(PRIMS).scale(1.5, 1.5, 1.5) : g.kit === 'chamine' ? cap.pinnacleGeometry(PRIMS).scale(1.9, 1.9, 1.9) : termiteMoundGeometry(TOOLS));
    }
    // Easter eggs com figurantes: a maria-fumaça (locomotiva e dois vagões num kit só) e o balão de São João.
    for (const e of theme.eggs ?? []) for (const x of e.effect) {
      if (x.kind !== 'evento') continue;
      if (x.event === 'maria-fumaca' && !this.geos.has('egg:trem')) {
        const t = vehicleGeometry('steam', ['#2c2a28', '#b5502f'], theme.animals.kind);
        set('egg:trem', figures ? withLods((d) => trainFigure(['#a8432c', '#2c2a28'], folk, d), vehicleScale('steam')) : mergeGeometries([t.head, t.car.clone().translate(-0.078, 0, 0), t.car.clone().translate(-0.156, 0, 0)])!);
      }
      if (x.event === 'festa-junina' && !this.geos.has('egg:balao')) set('egg:balao', balloonGeometry());
    }
    for (const e of theme.eggs ?? []) for (const x of e.effect) if ((x.kind === 'kit' || x.kind === 'rastro') && !this.geos.has(`egg:${x.kit}`)) set(`egg:${x.kit}`, eggGeometry(x.kit));
    // Bichos que um ovo põe a viver na peça (efeito 'bichos'): o mesmo lote da fauna do tema, `fauna:<kind>`.
    for (const e of theme.eggs ?? []) for (const x of e.effect) if (x.kind === 'bichos' && !this.geos.has(`fauna:${x.animal}`)) set(`fauna:${x.animal}`, beastGeometry(x.animal));
    // Trenó do Natal (ovo 'treno'): só existe nos temas que o pedem.
    if (theme.eggs?.some((e) => e.effect.some((x) => x.kind === 'evento' && x.event === 'treno'))) set('egg:sled', inv.skySledGeometry(PRIMS, theme.vehicleColors));
    set('coin', coinGeometry());
    const sky = theme.skyBirds;
    set('bird', !sky ? birdGeometry() : sky.kit === 'arara' ? macawGeometry(TOOLS, sky.colors) : aves.skyBirdGeometry(PRIMS, sky.kit, sky.colors));
    set('bird:gold', birdGeometry('#f4c63a', 0.5));
    if (theme.balloons) set('balloon', cap.hotAirBalloonGeometry(PRIMS));
    if (theme.migration) set('migrant', aves.migrantGeometry(PRIMS, theme.migration.kit, theme.migration.colors));
    for (let e = 0; e < 4; e++) set(`center:${e}`, centerGeometry(e, theme));
    set('monument:log', monumentGeometry('log', theme.trunk));
    set('monument:statue', monumentGeometry('statue', theme.trunk));
    set('monument:reliquary', monumentGeometry('reliquary', theme.trunk));
    set('pennant', pennantGeometry(theme));
    set('fire', fireGeometry());
    if (epochFlame(theme)) set('flame', flameGeometry(PRIMS));
    set('lantern', lanternGeometry());
    set('scaffold', scaffoldGeometry(theme.trunk));
    if (sites) set('andaime', worksScaffold());
    if (sitesLong) set('feixe', sheaves());
    const wonder = wonderGeometry(theme);
    set('wonder:base', wonder.base);
    set('wonder:body', wonder.body);
    set('wonder:crown', wonder.crown);
    this.wonderSize = { h: wonder.h, w: wonder.w };
    // Maravilha de paisagem (`wonder.span`): o viaduto e a muralha são montados pelo `World` no vão escolhido (`viaduct`, `wall`); aqui
    // só o trem do viaduto e o guarda da ronda da muralha.
    const span = theme.wonder?.span;
    this.span = span ? { colors: theme.wonder!.colors, rock: theme.rock, win: theme.window, wall: theme.wonder!.spanColors ?? ['#8e8a82', '#4b5056', '#9b3326'], peak: null, flag: theme.flag } : null;
    if (span === 'viaduto') {
      const t = viaductTrain(PRIMS, theme.wonder!.colors[2], theme.window);
      // O trem esculpido, parado (sem biela que gira) e na bitola do viaduto.
      const mini = (part: VehiclePart) => still(vehicleFigure('steam', part, { ...look, colors: [String(theme.wonder!.colors[2]), '#30343a'] }, 1)!, VIA.gauge / 0.0165);
      set('wonder:loco', figures ? mini('head') : t.loco);
      set('wonder:car', figures ? mini('car') : t.car);
      // A montanha do túnel é a serra do próprio tema (a mesma das peças), com a cor da rocha já na malha: a instância da maravilha tem
      // outra cor.
      const pk = this.geos.get('peak');
      if (pk) {
        // A neve por pixel é do material das serras; nesta malha, que vai em outro, ela fica na cor, com a borda cortada na malha.
        this.span!.peak = paintCover(pk, new THREE.Color(theme.relief?.rock ?? theme.rock), U.cragCover.value);
      }
    }
    if (span === 'muralha') set('muralha:guard', guardGeometry(PRIMS, this.span!.wall[2]));
    const folkGeometry = (t: Tool, f: typeof folk, wood: string) => (figures ? withLods((d) => folkFigure(t, f, wood, d), FIGURE.folk) : folkKit(t, f, wood));
    for (const t of ['axe', 'hoe', 'sack', 'walk', 'basket', 'watch'] as const) set(`folk:${t}`, folkGeometry(t, folk, theme.trunk));
    if (figures) set('folk:moca', folkGeometry('moca', folk, theme.trunk));
    // Ofícios em cadeia (`Theme.trades`): um volume de cada carga e o carrinho de mão.
    if (theme.trades) {
      for (const g of theme.trades) set(`good:${g}`, withLods((d) => goodFigure(g, d), FIGURE.folk));
      set('folk:barrow', withLods((d) => barrowFigure(folk, d), FIGURE.folk));
    }
    // Cortejo (`Theme.parade`): a barca sagrada e quem vai com ela.
    if (theme.parade) {
      set('parade:barca', withLods(barqueFigure, FIGURE.folk));
      for (const k of ['estandarte', 'sacerdote', 'carregador', 'oferenda'] as const) set(`folk:${k}`, withLods((d) => marcherFigure(k, folk, d), FIGURE.folk));
    }
    // Tropa de mulas ou caravana de camelos (`Theme.drove`), na escala dos veículos.
    if (theme.drove) for (const k of DROVE_PARTS) set(`drove:${k}`, withLods((d) => droveFigure(theme.drove!.kind, k, folk, d), vehicleScale('cart')));
    // Rebanho em festa (`Theme.fete`): bichos e gente, cada um na escala do seu.
    if (theme.fete) for (const k of FETES[theme.fete.kind].parts) set(`fete:${k}`, withLods((d) => FETE_FIGURE[theme.fete!.kind](k, folk, d), k === 'pastor' || k === 'fecho' ? FIGURE.folk : FIGURE.beast));
    // Detalhes vivos (Theme.details): enfeites de vila (`prop:<kit>`), espantalho, pastor de cajado e lavadeira; só os que o tema pede.
    const det = theme.details;
    const props = new Set<PropKit>([...(det?.scatter ?? []).map((p) => p.kit), ...(det?.stalls?.length ? (['banca'] as const) : []), ...(det?.bunting?.length ? (['bandeirolas'] as const) : []), ...(det?.fence?.length ? [det.fenceKit ?? 'divisa'] : [])]);
    for (const k of props) set(`prop:${k}`, propGeometry(k, theme.trunk));
    // Luz de rua do tema (estudo da luz, onda 2): um enfeite parado como os outros, com a poça de luz ao pé (`LAMPS`).
    if (theme.streetLight) set(STREET_LIGHT, streetLightGeometry(theme.streetLight.kit));
    if (det?.scarecrow) set('scarecrow', scarecrowGeometry(theme.trunk));
    if (det?.herd?.shepherd) set('folk:staff', folkGeometry('staff', folk, theme.trunk));
    if (det?.washer) set('folk:wash', folkGeometry('wash', folk, theme.trunk));
    if (det?.stalls?.length) set('folk:plain', folkGeometry('plain', folk, theme.trunk));
    if (det?.fisher || theme.iceFields) set('folk:rod', folkGeometry('rod', folk, theme.trunk));
    if (det?.hens) set('yard:hen', figures ? beastFig('hen') : henGeometry());
    if (det?.dog) set('yard:dog', figures ? beastFig('dog') : dogGeometry());
    // Vida no arrozal (Theme.terraces.paddy ou Theme.paddyFields.life): quem planta na lâmina, a garça parada nela e o varal de secagem do talhão colhido.
    const paddy = theme.terraces?.paddy ?? theme.paddyFields?.life;
    if (paddy?.planter) set('folk:plant', folkGeometry('plant', folk, theme.trunk));
    if (paddy?.heron) set('wade:heron', figures ? beastFig('heron') : heronGeometry());
    if (paddy?.racks) {
      set('hazakake', rice.hazakakeGeometry(PRIMS, paddy.racks[0], paddy.racks[1]));
      this.softKeys.add('hazakake');
    }
    set('egg:folk', figures ? folkGeometry('watch', folk, theme.trunk) : lanternFolkGeometry(folk, theme.trunk));
    // Cordada (Theme.ascent): o marco de pedras no ombro da serra, os montanhistas e a corda entre eles.
    if (theme.ascent) {
      set('cairn', cairnGeometry());
      set('climber', climberGeometry(folk.skin, theme.trunk));
      set('rope', ropeGeometry());
    }
    // Batedor do começo da partida: um aldeão montado no animal do tema (a instância tinge os dois).
    set('scout', vehicle('caravan', 'head') ?? mergeGeometries([animalGeometry(theme.animals.kind), folkKit('sack', folk, theme.trunk).translate(0, 0.022, 0)])!);
    const epoch = epochPieces ? theme.epoch : undefined, epochColors = oficioColors(theme, theme.houses[0].walls[0], theme.houses[0].roofs[0]);
    for (const [k, g] of Object.entries(siteGeometries(theme, epoch?.treasure && epochGeometry(PRIMS, epoch.treasure.kit, epochColors)))) set(k, g);
    // Peças de época (`Theme.epoch`): a que toma o lugar da de hoje fica com o lote dela; a que convive e a parada de estrada têm lote próprio.
    this.towerKey = epoch?.lighthouse ? EPOCH_KEY.lighthouse + (epoch.lighthouse.both ? EPOCH_ALT : '') : '';
    for (const [piece, choice] of Object.entries(epoch ?? {}) as [EpochPiece, EpochChoice][]) {
      if (piece === 'treasure') continue;
      const key = choice.both || piece === 'station' ? EPOCH_KEY[piece] + EPOCH_ALT : EPOCH_KEY[piece];
      set(key, epochGeometry(PRIMS, choice.kit, epochColors));
      this.farGeos.delete(key);
      if (piece !== 'coin') this.softKeys.add(key);
      if (choice.base) set(EPOCH_KEY[piece], epochGeometry(PRIMS, choice.base, epochColors));
    }
    // Casa especial com jardim (`Theme.jardim`), com a versão leve do zoom aberto.
    this.farGeos.delete(JARDIM_KEY);
    if (theme.jardim) {
      set(JARDIM_KEY, weldKit(jardimGeometry(PRIMS, theme.jardim)));
      this.farGeos.set(JARDIM_KEY, weldKit(jardimGeometry(PRIMS, theme.jardim, true)));
      this.softKeys.add(JARDIM_KEY);
      set(VERDE_KEY, weldKit(jardimVerde(PRIMS, theme.jardim, 1)));
      this.farGeos.set(VERDE_KEY, weldKit(jardimVerde(PRIMS, theme.jardim, 2)));
      this.closeGeos.set(VERDE_KEY, weldKit(jardimVerde(PRIMS, theme.jardim, 0)));
    }
    for (const [k, g] of Object.entries(workedGeometries(theme))) set(k, g);
    for (const [k, g] of Object.entries(fishingGeometries(theme))) set(k, g);
    // Barco de pesca ancorado no cais: o casco do tema, sem a bandeira dos que viajam.
    // Leva a lanterna de popa acesa à noite (estudo da luz): o cais vira um ponto de luz na água.
    set('moored', boatFig('all', false) ?? (LANTERNS ? mergeGeometries([boatBody(theme.boat, theme.boatColors), kit(hangLantern(-0.04, 0.012, 0, 0.024))])! : boatBody(theme.boat, theme.boatColors)));
    // Marco do miolo da vila (A6): o mais alto do tema, acima de 1,6 vez a casa mais alta de todas as eras. Medido por último.
    const top = (g: THREE.BufferGeometry) => (g.computeBoundingBox(), g.boundingBox!.max.y);
    // O tamanho das plantas na rua (`streetDetail.ts`); a matéria das paredes vai com a casa, acima.
    for (const geos of [this.geos, this.farGeos]) for (const [k, g] of geos) if (plantNear(k) !== undefined) g.userData.near = plantNear(k);
    this.coreMark = measureCoreMark(theme, this.geos, this.eraGeos.map((era) => era.map((g) => Math.max(top(g.wall), top(g.roof)))));
  }

  geo(key: string) {
    return this.geos.get(key) ?? null;
  }

  private feet = new Map<string, WeakMap<THREE.BufferGeometry, Foot>>();
  /** Pegada do kit na altura das pernas de quem passa (`walkGrid.ts`): copa alta e telhado não barram ninguém. `side` mede só um lado do meio (os pilares de um portal);
   * `sy` é a escala em pé da peça: a copa da macieira anã do pomar fica na altura da cabeça e barra. */
  foot(key: string, side: -1 | 0 | 1 = 0, sy = 1): Foot {
    const geo = this.geo(key);
    if (!geo) return null;
    const high = Math.max(FOOT_HIGH, Math.round((HEAD * 100) / sy) / 100), id = `${high}|${side}`;
    const feet = this.feet.get(id) ?? this.feet.set(id, new WeakMap()).get(id)!;
    let f = feet.get(geo);
    if (f === undefined) {
      // Pelos triângulos cortados na faixa, não pelos vértices: um tronco liso só tem vértices no pé e na copa.
      const p = geo.getAttribute('position'), idx = geo.index, b = [Infinity, -Infinity, Infinity, -Infinity];
      const grow = (x: number, z: number) => {
        if (x * side < 0) return;
        b[0] = Math.min(b[0], x);
        b[1] = Math.max(b[1], x);
        b[2] = Math.min(b[2], z);
        b[3] = Math.max(b[3], z);
      };
      for (let i = 0, n = idx ? idx.count : p.count; i < n; i++) {
        const j = i % 3 === 2 ? i - 2 : i + 1, u = idx ? idx.getX(i) : i, v = idx ? idx.getX(j) : j, yu = p.getY(u), yv = p.getY(v);
        if (yu >= FOOT_LOW && yu <= high) grow(p.getX(u), p.getZ(u));
        for (const y of [FOOT_LOW, high]) if ((yu < y) !== (yv < y)) {
          const f = (y - yu) / (yv - yu);
          grow(p.getX(u) + (p.getX(v) - p.getX(u)) * f, p.getZ(u) + (p.getZ(v) - p.getZ(u)) * f);
        }
      }
      feet.set(geo, (f = b[1] >= b[0] ? [b[0], b[1], b[2], b[3]] : null));
    }
    return f;
  }

  /** Cores da maravilha de paisagem do tema (`wonder.span`), ou null sem ela. */
  private span: { colors: [string, string, string]; rock: string; win: string; wall: [string, string, string]; peak: THREE.BufferGeometry | null; flag?: FlagStyle } | null = null;
  /** O viaduto de paisagem montado no vão (`core/wonderSpan.ts`), na altura do chão que o `World` lê: ver `kits/viaduto.ts`. */
  viaduct(plan: ViaductPlan, deck: ViaductDeck, ground: (x: number, z: number) => number, ox: number, oz: number, side: 1 | -1): ViaductGeo | null {
    return this.span ? viaductGeometry(PRIMS, plan, deck, ground, ox, oz, side, this.span.colors, this.span.rock, this.span.win, this.span.peak, this.span.flag) : null;
  }
  /** A muralha de paisagem (`wonder.span: 'muralha'`) no traçado escolhido, na altura do chão que o `World` lê: ver `kits/muralha.ts`. */
  wall(plan: WallPlan, ground: (x: number, z: number) => number, ox: number, oz: number): WallGeo | null {
    return this.span ? muralhaGeometry(PRIMS, plan, ground, ox, oz, this.span.wall, this.span.rock, this.span.win, this.span.flag) : null;
  }

  /** Versão leve (árvore, arbusto, pedra, a casa da era) para o zoom aberto: mesma silhueta e cores, bem menos faces. */
  farGeo(key: string) {
    return this.houseFar.get(key) ?? this.farGeos.get(key) ?? null;
  }
  private farGeos = new Map<string, THREE.BufferGeometry>();
  /** O `peak` do tema é o maciço esculpido (material `crag`). */
  private crag = false;
  /** A moita do tema com a folha no tamanho certo para quem anda na rua, em fatias (`CloseTrees.bushes`). */
  *bushJob(theme: Theme): Generator<void, true> {
    if (this.closeGeos.has('bush')) return true;
    const ug = theme.undergrowth, parts = bushParts(ug?.bush, false, ug?.bushAccent, true);
    yield;
    const g = kit(parts);
    yield;
    this.closeGeos.set('bush', crownVol(softCanopy(g, MINI_SOFT)));
    return true;
  }
  dropBush() {
    this.closeGeos.get('bush')?.dispose();
    this.closeGeos.delete('bush');
  }
  /** A árvore do tema com o tronco e a casca de quem anda na rua (`streetTree`), em fatias; falso = a espécie não tem uma. */
  *treeJob(theme: Theme, key: string): Generator<void, true> {
    if (this.streetGeos.has(key)) return true;
    const f = key.slice(5) as TreeGeo, parts = yield* streetTree(f, theme.trunk);
    yield;
    const g = parts && kit(parts);
    yield;
    const soft = g && (FACETED.has(f) ? g : softCanopy(g, Math.min(SOFT[f] ?? 0.75, MINI_SOFT)));
    yield;
    if (soft) this.streetGeos.set(key, crownVol(soft));
    return true;
  }
  /** As árvores de `treeJob` já montadas. */
  readonly streetGeos = new Map<string, THREE.BufferGeometry>();
  dropTrees() {
    for (const g of this.streetGeos.values()) g.dispose();
    this.streetGeos.clear();
  }
  /** Versão de perto das árvores de miniatura (nível 0): só existe para a espécie que tem uma. */
  closeGeo(key: string) {
    return this.closeGeos.get(key) ?? null;
  }
  private closeGeos = new Map<string, THREE.BufferGeometry>();
  /** A geometria do lote no nível pedido (0 = de perto, 1 = vista de jogo, 2 = de longe), caindo na de sempre quando o nível não existe. */
  lodGeo(key: string, lod: Lod) {
    return (lod === 2 ? this.farGeo(key) : lod === 0 ? this.closeGeos.get(key) : undefined) ?? this.geos.get(key) ?? null;
  }

  material(key: string): THREE.Material {
    if (this.geos.get(key)?.userData.lods) return this.mats.figure;
    if (key === 'animal' && this.geos.get(key)?.userData.herd) return this.mats.dairy;
    if (key === 'fire' || key === 'flame') return this.mats[key];
    if (key === 'tree:crystal') return this.mats.crystal;
    if (key.startsWith('tree:')) return EVERGREEN.has(key.slice(5)) ? this.mats.evergreen : this.mats.foliage;
    // A copa das árvores anciãs é a da mata: folhagem pintada, vento nas pontas e a estação (o freixo nu fica com os esculpidos).
    const leaf = key.endsWith('-ancia') ? anc.ANCIA_LEAF[key.slice(4) as keyof typeof anc.ANCIA_LEAF] : undefined;
    if (leaf) return this.mats[leaf];
    if (key === 'bush' || key === 'bush:fruta') return this.mats.foliage;
    if (key === VERDE_KEY) return this.mats.evergreen;
    if (key === 'crop:icefield' || key === 'icehole') return this.mats.ice;
    if (this.restCrop && key.startsWith(this.restCrop)) return this.mats.cropRest;
    if (key.startsWith('crop:') || key === 'grass' || key === 'reed' || key === 'flower') return this.mats.crop;
    if (this.domeKeys.has(key)) return this.mats.glass;
    // O mosteiro escavado da Capadócia (`relief.monastery`) toma o lugar das chaminés: a mesma rocha.
    if (key === 'peak' && this.crag) return this.mats.crag;
    if (key === 'peak' || key === 'mosteiro') return this.mats.relief;
    if (key === 'hill' || seg.SCULPTED.has(key) || prov.PROV_SCULPTED.has(key) || ni.NI_SCULPTED.has(key) || cap.CAP_SCULPTED.has(key) || this.softKeys.has(key)) return this.mats.reliefSoft;
    return this.mats.deco;
  }

  /** Material da metade fina das plantas (chaves com "~"): o mesmo, afundando com `U.fine`. */
  fineMaterial(key: string): THREE.Material {
    const m = this.material(key);
    return m === this.mats.crop ? this.mats.cropFine : m === this.mats.cropRest ? this.mats.cropRestFine : m;
  }

  /** Prefixo das chaves das flores do campo em faixas que repousam numa estação (`crop:tulip`, também o broto), ou null. */
  private restCrop: string | null = null;

  /** O kit é uma luz no chão por si (`LAMPS`)? Devolve [força, raio] da poça dele, ou undefined. */
  lamp(key: string): readonly [number, number] | undefined {
    if (key === this.towerKey) return TOWER_LAMP;
    return Object.hasOwn(LAMPS, key) ? LAMPS[key] : undefined;
  }

  private domeKeys = new Set<string>();
  /** Kits esculpidos do tema (marcos, Centro e maravilha da cidade de canal): normais suaves, material `reliefSoft`. */
  private softKeys = new Set<string>();
  private litKeys = new Map<string, boolean>();

  /** O kit tem janela que acende à noite (brilho cheio)? Esses ganham lampião (groundMap.ts). */
  lit(key: string) {
    let v = this.litKeys.get(key);
    if (v === undefined) {
      const g = this.geos.get(key)?.getAttribute('glow');
      // Por `getX`: no kit intercalado (`weldKit`) o `array` é o da forma inteira.
      v = false;
      for (let i = 0; g && !v && i < g.count; i++) v = g.getX(i) > 0.9;
      this.litKeys.set(key, v);
    }
    return v;
  }

  /** Plantas e capim não projetam sombra (economia grande, quase invisível); as sebes de chá (`row:`) também não: o degradê do kit já as assenta. */
  castsShadow(key: string) {
    return !(key.startsWith('crop:') || key.startsWith('row:') || key === 'grass' || key === 'reed' || key === 'flower' || key === 'lily' || key === 'fire' || key === 'flame' || key === 'lantern');
  }
}

// Primitivas para os arquivos de kits por tema (src/render/kits/*.ts). Eles importam daqui e este arquivo os importa de volta:
// o ciclo é inofensivo porque os kits só chamam estas funções depois que os dois módulos carregaram.
export { box, cone, cyl, kit, strut, taper, jitter };
