// Experimento de bancada. A entrada normal do jogo não importa este módulo.
import { DIRS, edgeMid, INR, opposite } from '../../src/core/hex';
import { T, type TileDef } from '../../src/core/tiles';
import type { Board } from '../../src/core/board';
import type { Theme } from '../../src/themes/types';
import type { TileBuild } from '../../src/render/tileBuilder';
import { pieceBand, TULIP_AXIS_X as ax, TULIP_AXIS_Z as az, TULIP_PITCH } from '../../src/render/tulipFields';

type Place = { q: number; r: number; rot: number };
export type Finish = 'base' | 'capim' | 'pedra';
type Profile = {
  step: number; half: number; height: number; stone: number;
  grass: readonly number[]; rock: readonly number[];
};
// Um perfil por lavoura. A cevada só representa feno quando é a única cultura.
const lavender: Profile = { step: 3*TULIP_PITCH, half: .052, height: .089, stone: .53, grass: [.243,.287,.09], rock: [.62,.516,.373] };
const tulip: Profile = { step: 4*TULIP_PITCH, half: .046, height: .045, stone: .75, grass: [.245,.339,.098], rock: [.56,.414,.286] };
const hay: Profile = { step: .88, half: .073, height: .10, stone: .58, grass: [.205,.302,.095], rock: [.51,.518,.482] };
function profile(theme: Theme, seed: number) {
  if (theme.crops.length === 1 && theme.crops[0].style === 'barley') return hay;
  switch (pieceBand(theme,seed)?.style) {
    case 'lavender': return lavender;
    case 'tulip': return tulip;
    default: return undefined;
  }
}
type Field = { mask: number; sides: readonly T[]; style: Profile };
const fieldOf = new WeakMap<TileBuild, Field>();
const dirs = DIRS.map((_, i) => edgeMid(i).map(a => a / INR));
const smooth = (x: number) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);

function eligible(def: TileDef, theme: Theme) {
  return !def.special && def.edges.every(t => t === T.Field || t === T.Forest || t === T.Grass)
    && def.edges.filter(t => t === T.Field).length >= 4 && !!profile(theme,def.seed);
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

export function prepare(build: TileBuild, def: TileDef, mask: number, theme: Theme) {
  if (!mask || !build.hill || build.water.length || build.terracePatches?.length) return;
  const style = profile(theme,def.seed);
  if (style) fieldOf.set(build, { mask, sides: def.edges, style });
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
const levels = [2, 2, 1, 0, 0, 1];
function level(i: number) { return levels[(i % 6 + 6) % 6]; }
export function terrace(u: number, {step,half,height}: Profile) {
  const k = Math.round(u / step);
  return height * (level(k - 1) + (level(k) - level(k - 1)) * Math.min(1, Math.max(0, (u - k * step + half) / (2 * half))));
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

export function shape(original: TileBuild, b: TileBuild, m: ArrayLike<number>, finish: Finish, combed = false) {
  const field = fieldOf.get(original);
  if (finish === 'base' || !field || !b.hill || original === b) return b;
  const { mask, sides, style } = field;
  const { step, half } = style;
  const u0 = m[12] * ax + m[14] * az, v0 = -m[12] * az + m[14] * ax;
  const xx = m[0] * ax + m[2] * az, zz = m[8] * ax + m[10] * az;
  const cuts: number[] = [];
  for (let i = Math.floor((u0 - 1.6) / step); i * step < u0 + 1.6; i++) {
    if (level(i) === level(i - 1)) continue;
    // O terreno só precisa do pé e da crista. As juntas pertencem à face da pedra.
    cuts.push(i * step - half, i * step + half);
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
    return w * terrace(p[0],style);
  };
  // Os triângulos de apoio são os mesmos com ou sem pedra. Interpolamos a elevação
  // antes de desenhar as juntas. Assim uma junta pode terminar no meio de uma aresta.
  function emit(poly: Point[], slope: boolean, block?: number) {
    for (let j=1; j<poly.length-1; j++) {
      for (const p of [poly[0],poly[j],poly[j+1]]) {
        pos.push(p[2], p[3]+p[14], p[4]);
        if (!slope) {
          col.push(p[7],p[8],p[9]);
          splat.push(p[10],p[11],p[12],p[13]);
          continue;
        }
        const ink = smooth((p[12]-.21)/.55)*support(mask,p[5],p[6]);
        const paint = block === undefined ? style.grass : style.rock;
        const shade = block ?? (.78 + .4*p[14]/(2*style.height) + .1*Math.sin(12*p[1]));
        for (let c=0; c<3; c++) col.push(p[c+7]*(1-ink)+ink*paint[c]*shade);
        for (let c=0; c<4; c++) splat.push(p[c+10]*(1-ink));
      }
    }
  }
  function course(poly: Point[], upper: boolean, k: number) {
    if (poly.length<3) return;
    const gap=upper ? .148 : .134, offset=upper ? .07 : 0;
    const first=Math.min(...poly.map(p=>p[1])), last=Math.max(...poly.map(p=>p[1]));
    for (let i=Math.floor((first-offset)/gap);poly.length>=3;i++) {
      const end=offset+(i+1)*gap;
      const [brick,tail]=split(poly,end-.006,1);
      emit(brick,true,.86+.19*Math.sin(27*i+k+offset*60));
      if (end-.006>=last || !tail.length) break;
      const [joint,rest]=split(tail,end,1);
      emit(joint,true,.4);
      if (end>=last) break;
      poly=rest;
    }
  }
  function draw(poly: Point[], isGround: boolean) {
    if (poly.length<3) return;
    const u=poly.reduce((s,p)=>s+p[0],0)/poly.length;
    const k=Math.round(u/step);
    const slope=isGround && Math.abs(u-k*step)<half && level(k)!==level(k-1);
    const v=slope ? poly.reduce((s,p)=>s+p[1],0)/poly.length : 0;
    const wall=slope && finish==='pedra' && Math.sin(2.4*v+k*2.1)+.28*Math.cos(5*v)>style.stone
      && poly.some(p=>p[12]>.4 && support(mask,p[5],p[6])>.7);
    // O próximo corte reutiliza dois pontos. Não grave neles a altura desta face.
    poly=poly.map(p=>[...p,lift(p)]);
    for (let j=1;j<poly.length-1;j++) {
      const tri=[poly[0],poly[j],poly[j+1]];
      if (isGround && tri.some(p=>p[14]>1e-8) && tri.some(p=>p[12]>0 || p[11]>0 || p[10]>0)) {
        for (const p of tri) faces.push(p[5],p[6],p[14]);
      }
      if (!wall) emit(tri,slope);
      else if (style.height<.05) course(tri,false,k);
      else {
        const [first,rest]=split(tri,k*step-.004);
        const [seam,last]=split(rest,k*step+.004);
        course(first,false,k);
        emit(seam,true,.44);
        course(last,true,k);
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
    // Nas faixas de feno a luz da palha acompanha o mesmo eixo depois da deformação.
    // Preserva cada haste do jogo e dissipa o contraste onde termina a plantação.
    if (style===hay && d.key.startsWith('crop:barley')) {
      const u=(u0+xx*d.x+zz*d.z)/step;
      const w=support(mask,a.x,a.z);
      // Faixas de roçada atravessam o conjunto. Junto à contenção o feno é
      // aparado, para não atravessar as pedras nem encobrir a face do degrau.
      const k=Math.round(u), dist=Math.abs(u-k)*step;
      const bank=level(k)===level(k-1) ? 0 : 1-smooth((dist-half)/.065);
      if (combed) {
        d.sy*=1-w*.86*bank;
        d.color=d.color.clone().multiplyScalar(1-w*.22*bank);
        return;
      }
      const swath=.5+.5*Math.cos(8*Math.PI*u);
      d.sy*=1-w*(.86*bank+.26*(1-bank)*swath);
      d.color=d.color.clone().multiplyScalar(1+w*(.14-.29*swath-.22*bank));
    }
  });
  for(let i=0;i<b.chimneys.length;i+=4)b.chimneys[i+1]+=delta(original.chimneys[i],original.chimneys[i+2]);
  return b;
}
