// Experimento de bancada. A entrada normal do jogo não importa este módulo.
import { DIRS, edgeMid, INR, opposite } from '../../src/core/hex';
import { T, type TileDef } from '../../src/core/tiles';
import type { Board } from '../../src/core/board';
import type { Theme } from '../../src/themes/types';
import type { TileBuild } from '../../src/render/tileBuilder';
import { pieceBand, TULIP_AXIS_X as ax, TULIP_AXIS_Z as az, TULIP_PITCH } from '../../src/render/tulipFields';

type Place = { q: number; r: number; rot: number };
export type Finish = 'base' | 'capim' | 'pedra';
type Field = { mask: number; sides: readonly T[] };
const fieldOf = new WeakMap<TileBuild, Field>();
const dirs = DIRS.map((_, i) => edgeMid(i).map(a => a / INR));
const step = 3 * TULIP_PITCH;
const half = 0.052;
const smooth = (x: number) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);

function eligible(def: TileDef, theme: Theme) {
  return !def.special && def.edges.every(t => t === T.Field || t === T.Forest || t === T.Grass)
    && def.edges.filter(t => t === T.Field).length >= 4 && pieceBand(theme, def.seed)?.style === 'lavender';
}

// Os bits são locais à peça. A borda só recebe a cota nova com o acordo das duas lavouras.
// A restrição a terra seca evita intervir em canais, trilhos, vilas e encontros de culturas.
export function neighbors(def: TileDef, at: Place, board: Board | null, theme: Theme) {
  if (!board?.rules.terra || !eligible(def, theme)) return 0;
  const here = board.get(at.q, at.r);
  if (here && (!here.index || here.wonder || here.eraMark || here.site || here.spring)) return 0;
  let mask = 0;
  for (let i = 0; i < 6; i++) {
    if (def.edges[i] !== T.Field) continue;
    const side = (i + at.rot) % 6, [dq, dr] = DIRS[side];
    const p = board.get(at.q + dq, at.r + dr);
    if (p?.index && p.edges[opposite(side)] === T.Field && !p.wonder && !p.eraMark && !p.site && !p.spring && eligible(p.def, theme)) mask |= 1 << i;
  }
  return mask;
}

export function prepare(build: TileBuild, def: TileDef, mask: number) {
  if (mask && build.hill && !build.water.length && !build.terracePatches?.length) fieldOf.set(build, { mask, sides: def.edges });
}

// A altura no limite compartilhado só depende da distância aos dois cantos.
// O lado livre, mesmo junto de outro lado elevado, fica exatamente na cota original.
export function support(mask: number, x: number, z: number) {
  let inside = 1, shared = 0;
  for (let i = 0; i < 6; i++) {
    const w = smooth((INR - x * dirs[i][0] - z * dirs[i][1] - 0.012) / 0.27);
    shared = shared * w + ((mask & (1 << i)) ? (1 - w) * inside : 0);
    inside *= w;
  }
  return inside + shared;
}

// Faixas largas alternam a subida e a descida. Os degraus ficam no intervalo entre dois canteiros.
// O traçado em x/z continua sob controle exclusivo da lavoura do jogo.
function level(i: number) {
  return [0.178, 0.178, 0.088, 0, 0, 0.088][(i % 6 + 6) % 6];
}
export function terrace(u: number) {
  const k = Math.round(u / step);
  return level(k - 1) + (level(k) - level(k - 1)) * Math.min(1, Math.max(0, (u - k * step + half) / (2 * half)));
}

type Point = number[];
// u, v, x, y, z, x e z antes do deslocamento, cor e pesos de terreno.
function split(poly: Point[], cut: number, axis = 0) {
  const low: Point[] = [], high: Point[] = [];
  let a = poly[poly.length - 1];
  for (const b of poly) {
    if ((a[axis] - cut) * (b[axis] - cut) < 0) {
      const t = (cut - a[axis]) / (b[axis] - a[axis]);
      const p = a.map((x, i) => x + (b[i] - x) * t);
      p[axis] = cut;
      low.push(p); high.push(p);
    }
    if (b[axis] <= cut) low.push(b);
    if (b[axis] >= cut) high.push(b);
    a = b;
  }
  return [low, high];
}

export function shape(original: TileBuild, b: TileBuild, m: ArrayLike<number>, finish: Finish) {
  const field = fieldOf.get(original);
  if (finish === 'base' || !field || !b.hill || original === b) return b;
  const { mask, sides } = field;
  const u0 = m[12] * ax + m[14] * az, v0 = -m[12] * az + m[14] * ax;
  const xx = m[0] * ax + m[2] * az, zz = m[8] * ax + m[10] * az;
  const cuts: number[] = [];
  for (let i = Math.floor((u0 - 1.6) / step); i * step < u0 + 1.6; i++) {
    if (level(i) === level(i - 1)) continue;
    for (const t of [-1, -.67, -.12, .05, .76, 1]) cuts.push(i * step + half * t);
  }
  const pos: number[] = [], col: number[] = [], splat: number[] = [];
  // Guardamos os deslocamentos nos triângulos gerados. A lavanda, a mata e os pés de quem
  // caminha leem a mesma interpolação do chão visível, inclusive na rampa mais íngreme.
  const faces: number[] = [];
  const lift = (p: Point) => {
    let w = support(mask, p[5], p[6]);
    // Dissolve a elevação no interior dos setores de mata ou prado. A junção entre
    // os setores permanece contínua, inclusive onde encontra os dois cantos.
    for (let i = 0; i < 6 && w > 0; i++) if (sides[i] !== T.Field) {
      const [a, c] = dirs[i];
      const toward = p[5] * a + p[6] * c;
      const off = Math.abs(p[5] * c - p[6] * a);
      w *= 1 - smooth((toward / Math.sqrt(3) - off) / .19);
    }
    return w * terrace(p[0]);
  };
  function draw(poly: Point[], isGround: boolean, block?: number, forced = false) {
    if (poly.length < 3) return;
    const u = poly.reduce((s, p) => s + p[0], 0) / poly.length;
    const v = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    const k = Math.round(u / step), f = (u - k * step) / half;
    const slope = isGround && Math.abs(f) < 1 && level(k) !== level(k - 1);
    // A pedra só muda a tinta do flanco. Mesmos cortes, mesma altura e mesmos lotes nas duas vistas.
    const x = level(k) > level(k - 1) ? -f : f;
    const joint = Math.abs(f) < .14;
    const face = slope && x > -.77 && x < .77 && poly.some(p => p[12] > .27);
    const masonry = face && Math.sin(2.4*v + k*2.1) + .28*Math.cos(5*v) > .34;
    if (block === undefined && (masonry || forced) && !joint) {
      // Uma junta pode terminar no meio da aresta vizinha. Interpolar a cota da face
      // original evita que esse novo vértice crie uma fenda no encontro das fiadas.
      if (!forced) {
        const original = poly.map(p => [...p, lift(p)]);
        for (let j = 1; j < original.length - 1; j++) draw([original[0], original[j], original[j+1]], isGround, undefined, true);
        return;
      }
      // Fiadas desencontradas, com pequenas juntas. As duas versões usam a mesma malha.
      const gap = x < 0 ? .109 : .126, offset = x < 0 ? 0 : .055;
      const first = Math.min(...poly.map(p => p[1])), last = Math.max(...poly.map(p => p[1]));
      for (let j = Math.floor((first - offset) / gap); poly.length >= 3; j++) {
        const end = offset + (j+1)*gap;
        const [brick, tail] = split(poly, end-.006, 1);
        draw(brick, isGround, .86 + .22 * Math.sin(27*j + k + offset*60));
        if (end-.006 >= last || !tail.length) break;
        const [seam, rest] = split(tail, end, 1);
        draw(seam, isGround, .42);
        poly = rest;
        if (end >= last) break;
      }
      return;
    }
    const stone = finish === 'pedra' && (block !== undefined || (masonry && joint));
    const paint = stone ? (joint ? [.285,.22,.143] : [.62,.516,.373])
      : x < -.68 ? [.421,.445,.153] : x < .77 ? [.243,.287,.09] : [.169,.141,.064];
    const shade = stone ? block ?? 1 : .97 + .10 * Math.sin(12*v + k) + .055 * Math.cos(43*v);
    for (let j = 1; j < poly.length - 1; j++) {
      const tri = [poly[0], poly[j], poly[j + 1]];
      const elevated = tri.map(p => p[14] ?? lift(p));
      if (isGround && elevated.some(h => h > 1e-8) && tri.some(p => p[12] > 0 || p[11] > 0 || p[10] > 0)) {
        for (let i = 0; i < 3; i++) faces.push(tri[i][5], tri[i][6], elevated[i]);
      }
      for (let i = 0; i < 3; i++) {
        const p = tri[i];
        pos.push(p[2], p[3] + elevated[i], p[4]);
        const ink = slope ? smooth((p[12] - .21) / .55) * support(mask, p[5], p[6]) : 0;
        for (let c = 0; c < 3; c++) col.push(p[c+7] * (1 - ink) + ink * paint[c] * shade);
        for (let c = 0; c < 4; c++) splat.push(p[c+10] * (1 - ink));
      }
    }
  }
  let groundEnd = 0;
  for (let i = 0; i < b.pos.length; i += 9) {
    let poly: Point[] = [];
    for (let j = i; j < i+9; j += 3) {
      const x = b.pos[j], z = b.pos[j+2], s = j / 3 * 4;
      poly.push([u0 + xx*x + zz*z, v0 - zz*x + xx*z, x, b.pos[j+1], z, original.pos[j], original.pos[j+2],
        b.col[j], b.col[j+1], b.col[j+2], b.splat[s], b.splat[s+1], b.splat[s+2], b.splat[s+3]]);
    }
    const lo = Math.min(...poly.map(p=>p[0])), hi = Math.max(...poly.map(p=>p[0]));
    for (const cut of cuts) if (cut > lo && cut < hi) {
      const [first, rest] = split(poly, cut);
      draw(first, i < b.groundEnd);
      poly = rest;
    }
    draw(poly, i < b.groundEnd);
    if (i+9 === b.groundEnd) groundEnd = pos.length;
  }
  const data = new Float32Array(faces);
  // Índice local curto. Apenas as faces que cobrem a célula participam da consulta.
  const bin = (n: number) => Math.min(11, Math.max(0, Math.floor((n + 1) * 6)));
  const cells = Array.from({length:144}, () => [] as number[]);
  for (let i = 0; i < data.length; i += 9) {
    const a = bin(Math.min(data[i],data[i+3],data[i+6])), b = bin(Math.max(data[i],data[i+3],data[i+6]));
    const c = bin(Math.min(data[i+1],data[i+4],data[i+7])), d = bin(Math.max(data[i+1],data[i+4],data[i+7]));
    for (let x=a;x<=b;x++) for (let z=c;z<=d;z++) cells[x + 12*z].push(i);
  }
  function delta(x: number, z: number) {
    for (const i of cells[bin(x) + 12*bin(z)]) {
      const dx=x-data[i], dz=z-data[i+1];
      const bx=data[i+3]-data[i], bz=data[i+4]-data[i+1], cx=data[i+6]-data[i], cz=data[i+7]-data[i+1];
      const det=bx*cz-bz*cx;
      if (Math.abs(det)<1e-10) continue;
      const u=(dx*cz-dz*cx)/det, v=(dz*bx-dx*bz)/det;
      // A precisão do Float32 é espacial. Uma tolerância baricêntrica fixa pode
      // rejeitar uma borda inteira quando o corte forma um triângulo estreito.
      const eps = 1.5e-7 / Math.abs(det);
      if ((u>=0 || u>=-eps*Math.hypot(cx,cz)) && (v>=0 || v>=-eps*Math.hypot(bx,bz))
          && (u+v<=1 || u+v<=1+eps*Math.hypot(cx-bx,cz-bz))) {
        const a=Math.max(0,1-u-v), b=Math.max(0,u), c=Math.max(0,v);
        return (a*data[i+2]+b*data[i+5]+c*data[i+8])/(a+b+c);
      }
    }
    return 0;
  }
  b.pos=new Float32Array(pos); b.col=new Float32Array(col); b.splat=new Float32Array(splat);
  b.groundEnd=groundEnd;
  if (b.terraceStart !== undefined) b.terraceStart=groundEnd;
  const orig=b.hill;
  const raised=Object.create(orig);
  raised.at=(x:number,z:number)=>orig.at(x,z)+delta(x,z);
  b.hill=raised;
  b.decos.forEach((d,i)=>{
    const a=original.decos[i];
    d.y+=delta(a.support?.[0] ?? a.x,a.support?.[1] ?? a.z);
  });
  for(let i=0;i<b.chimneys.length;i+=4)b.chimneys[i+1]+=delta(original.chimneys[i],original.chimneys[i+2]);
  return b;
}
