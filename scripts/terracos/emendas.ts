// Testa a malha recortada nas duas peças de cada divisa, depois do giro e da deformação.
import { Matrix4 } from 'three/webgpu';
import { corner, DIRS, hexToWorld, opposite } from '../../src/core/hex';
import { T, rotateEdges } from '../../src/core/tiles';
import type { Board } from '../../src/core/board';
import { buildTile } from '../../src/render/tileBuilder';
import { setMagra } from '../../src/render/magra';
import { Warp, warpBuild } from '../../src/render/fluid';
import { THEMES } from '../../src/themes/themes';
import { neighbors, prepare, shape } from './taludes';

const theme = THEMES.find(t => t.id === 'provenca')!;
const high = Array(6).fill(.24);
const hill = { stage: 2, landform: 'Colina' as const, shoulders: high, rims: high, corners: high, center: .24, bump: 0 };
setMagra(true, 'regional');
function check(ok: boolean, reason: string) { if (!ok) throw Error(reason); }
function tile(q: number, r: number, rot: number, seed: number, side: number, mixed: boolean) {
  const edges = Array<T>(6).fill(T.Field);
  const local = (side - rot + 6) % 6;
  if (mixed) {
    edges[(local + 1) % 6] = T.Forest;
    edges[(local + 3) % 6] = T.Grass;
  }
  return { q, r, rot, index: 1, edges: rotateEdges(edges, rot), def: { edges, seed, quest: null }, local };
}
type Plot = ReturnType<typeof tile>;
type Point = { x: number; y: number; z: number };
// Localiza a divisa no desenho deformado pelas ondas, sem usar a consulta de altura.
function border(p: Plot, raw: Float32Array, warped: Float32Array, mesh: Float32Array, m: ArrayLike<number>) {
  const [a,b] = corner(p.local), [c,d] = corner(p.local+1);
  const line = new Map<number, number>();
  for (let i=0;i<raw.length;i+=3) {
    const x = raw[i]-a, z = raw[i+2]-b;
    if (Math.abs(x*(d-b)-z*(c-a))<1e-6) line.set(Math.round((x*(c-a)+z*(d-b))*1e6),i);
  }
  const knots = [...line.entries()].sort((a,b)=>a[0]-b[0]).map(pair=>pair[1]);
  const result = new Map<number,Point>();
  for (let j=1;j<knots.length;j++) {
    const u = knots[j-1], v = knots[j], dx = warped[v]-warped[u], dz = warped[v+2]-warped[u+2];
    for (let i=0;i<mesh.length;i+=3) {
      const x = mesh[i], z = mesh[i+2], rx = x-warped[u], rz = z-warped[u+2];
      if (Math.abs(rx*dz-rz*dx)>1e-8) continue;
      const t = (dx*rx+dz*rz)/(dx*dx+dz*dz);
      if (t>=-1e-6 && t<=1.000001) result.set(j+t, { x: x*m[0]+z*m[8]+m[12], y: mesh[i+1], z: x*m[2]+z*m[10]+m[14] });
    }
  }
  check(result.size>=knots.length && knots.length>=3,'divisa sem vértices');
  return [...result.entries()].sort((a,b)=>a[0]-b[0]).map(pair=>pair[1]);
}
function distance(a: Point[], b: Point[]) {
  let max = 0;
  for (const p of a) {
    let min = Infinity;
    for (let j=1;j<b.length;j++) {
      const u=b[j-1], v=b[j], dx=v.x-u.x, dy=v.y-u.y, dz=v.z-u.z;
      const x=p.x-u.x, y=p.y-u.y, z=p.z-u.z;
      const t=Math.max(0,Math.min(1,(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz || 1)));
      min=Math.min(min,Math.hypot(x-dx*t,y-dy*t,z-dz*t));
    }
    max=Math.max(max,min);
  }
  return max;
}
const board = (...plots: Plot[]) => ({ rules: { terra: true }, get: (q: number, r: number) => plots.find(p => p.q === q && p.r === r) }) as unknown as Board;
function sample(p: Plot, other: Plot, w: Warp) {
  const mask = neighbors(p.def, p, board(p, other), theme);
  check(mask === 1 << p.local && mask === neighbors(p.def, p, board(other, p), theme), 'acordo de bordas');
  check(!neighbors(p.def, p, board(p), theme), 'isolada');
  check(!neighbors(p.def, p, board(p, { ...other, index: 0 }), theme), 'centro');
  check(!neighbors(p.def, p, board(p, { ...other, def: { ...other.def, seed: 5 } }), theme), 'outra cultura');
  const o = hexToWorld(p.q, p.r);
  const m = new Matrix4().makeRotationY(-p.rot * Math.PI / 3).setPosition(o.x, 0, o.z).elements;
  const b = buildTile(p.def.edges, p.def.seed, theme, {
    detail: 1, hill, houses: [], skirt: p.def.edges.map(() => false), continuous: true,
    fieldPose: { ...o, turn: p.rot, stage: 3, inverse: (x, z) => w.inverse(x, z, 8) },
  });
  prepare(b, p.def, mask);
  const base = warpBuild(b, m, w);
  const grass = shape(b, warpBuild(b, m, w), m, 'capim');
  const rock = shape(b, warpBuild(b, m, w), m, 'pedra');
  check(grass.pos.length === rock.pos.length && grass.pos.every((n, i) => Number.isFinite(n) && n === rock.pos[i]), 'geometria divergente');
  check(grass.decos.length === base.decos.length && grass.decos.every((d,i) => d.x === base.decos[i].x && d.z === base.decos[i].z && d.ry === base.decos[i].ry && d.y === rock.decos[i].y), 'plantio deslocado');
  function at(side: number, t: number) {
    const [a,b] = corner(side), [c,d] = corner(side+1);
    const x = a+t*(c-a), z = b+t*(d-b);
    return grass.hill!.at(x,z) - base.hill!.at(x,z);
  }
  for (let i=0;i<6;i++) if (i !== p.local) {
    for (let j=0;j<=30;j++) check(Math.abs(at(i,j/30)) < 1e-5, 'degrau na borda livre');
  }
  const edge = border(p,b.pos.subarray(0,b.groundEnd),base.pos,grass.pos.subarray(0,grass.groundEnd),m);
  return { delta: (t: number) => at(p.local,t), edge };
}

let max = 0, raised = 0, total = 0, gap = 0;
for (const mixed of [false,true]) for (let side=0; side<6; side++) {
  const [dq,dr] = DIRS[side], w = new Warp(26+side);
  for (let i=0;i<6;i++) for (let j=0;j<6;j++) {
    const a = tile(-1,-2,i,7,side,mixed), b = tile(-1+dq,-2+dr,j,14,opposite(side),mixed);
    const left = sample(a,b,w), right = sample(b,a,w);
    gap=Math.max(gap,distance(left.edge,right.edge),distance(right.edge,left.edge));
    for (let t=0;t<=120;t++) {
      const u = left.delta(t/120), v = right.delta(1-t/120);
      max = Math.max(max,Math.abs(u-v));
      if (u>0.01) raised++;
      total++;
    }
  }
}
console.log({ total, raised, max, gap });
check(gap<1e-5, 'fenda na malha visível');
check(raised>0 && max<1e-4, 'descontinuidade entre taludes');
