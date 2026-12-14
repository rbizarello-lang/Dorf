// Testa a malha recortada nas duas peças de cada divisa, depois do giro e da deformação.
import { Matrix4 } from 'three/webgpu';
import { corner, DIRS, hexToWorld, opposite } from '../../src/core/hex';
import { T, rotateEdges } from '../../src/core/tiles';
import type { Board } from '../../src/core/board';
import { buildTile } from '../../src/render/tileBuilder';
import { setMagra } from '../../src/render/magra';
import { Warp, warpBuild } from '../../src/render/fluid';
import { THEMES } from '../../src/themes/themes';
import type { Theme } from '../../src/themes/types';
import { neighbors, prepare, shape } from './taludes';

const themeIds = ['provenca', 'holanda', 'chamonix'] as const;
const meshTolerance = 1e-5;
const heightTolerance = 1e-4;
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
function border(side: number, raw: Float32Array, warped: Float32Array, mesh: Float32Array, m: ArrayLike<number>) {
  const [a,b] = corner(side), [c,d] = corner(side+1);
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
      if (t < -1e-6 || t > 1.000001) continue;
      // O canto pode ter um vértice de saia sob o mesmo XZ. A divisa é a linha do topo.
      const key = Math.round((j + Math.min(1, Math.max(0, t))) * 1e6);
      const y = mesh[i+1];
      if (y > (result.get(key)?.y ?? -Infinity)) result.set(key, { x: x*m[0]+z*m[8]+m[12], y, z: x*m[2]+z*m[10]+m[14] });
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
const pairDistance = (a: Point[], b: Point[]) => Math.max(distance(a, b), distance(b, a));

function sample(theme: Theme, p: Plot, other: Plot, w: Warp, supported: boolean) {
  const context = `${theme.id}, peça (${p.q}, ${p.r}), giro ${p.rot}, borda ${p.local}`;
  const assert = (ok: boolean, reason: string) => check(ok, `${context}: ${reason}`);
  const mask = neighbors(p.def, p, board(p, other), theme);
  assert(mask === (supported ? 1 << p.local : 0), 'acordo de bordas');
  assert(mask === neighbors(p.def, p, board(other, p), theme), 'acordo depende da ordem');
  assert(!neighbors(p.def, p, board(p), theme), 'peça isolada com apoio');
  assert(!neighbors(p.def, p, board(p, { ...other, index: 0 }), theme), 'apoio com o centro');
  if (theme.id === 'provenca') {
    assert(!neighbors(p.def, p, board(p, { ...other, def: { ...other.def, seed: 5 } }), theme), 'apoio com outra cultura');
  }
  const o = hexToWorld(p.q, p.r);
  const m = new Matrix4().makeRotationY(-p.rot * Math.PI / 3).setPosition(o.x, 0, o.z).elements;
  const b = buildTile(p.def.edges, p.def.seed, theme, {
    detail: 1, hill, houses: [], skirt: p.def.edges.map(() => false), continuous: true,
    fieldPose: { ...o, turn: p.rot, stage: 3, inverse: (x, z) => w.inverse(x, z, 8) },
  });
  prepare(b, p.def, mask, theme);
  const base = warpBuild(b, m, w);
  const grass = shape(b, warpBuild(b, m, w), m, 'capim');
  const rock = shape(b, warpBuild(b, m, w), m, 'pedra');
  for (const variant of [grass, rock]) {
    assert(variant.pos.every(Number.isFinite), 'geometria não finita');
    assert(variant.decos.length === base.decos.length, 'decorações removidas ou adicionadas');
    if (!supported) {
      assert(variant.pos.length === base.pos.length && variant.pos.every((v, i) => v === base.pos[i]), 'malha alterada sem apoio');
    }
  }
  let crops = 0, liftedCrops = 0;
  for (const [i, original] of b.decos.entries()) {
    const normal = base.decos[i], capim = grass.decos[i], pedra = rock.decos[i];
    for (const deco of [capim, pedra]) {
      assert(deco.key === normal.key && deco.x === normal.x && deco.z === normal.z && deco.ry === normal.ry, 'decoração deslocada em planta');
    }
    const [x, z] = original.support ?? [original.x, original.z];
    const grassLift = grass.hill!.at(x, z) - base.hill!.at(x, z);
    const rockLift = rock.hill!.at(x, z) - base.hill!.at(x, z);
    assert(Math.abs(capim.y - normal.y - grassLift) < heightTolerance, 'decoração fora do apoio no capim');
    assert(Math.abs(pedra.y - normal.y - rockLift) < heightTolerance, 'decoração fora do apoio na pedra');
    assert(Math.abs(capim.y - pedra.y) < heightTolerance && Math.abs(grassLift - rockLift) < heightTolerance, 'alturas diferentes no apoio');
    if (original.key.startsWith('crop:')) {
      crops++;
      if (grassLift > .01 && rockLift > .01) liftedCrops++;
    }
  }
  assert(crops > 0, 'peça sem plantas de lavoura');

  const raw = b.pos.subarray(0, b.groundEnd);
  const edgeOf = (side: number, variant: typeof base) => border(side, raw, base.pos, variant.pos.subarray(0, variant.groundEnd), m);
  function deltaAt(x: number, z: number) {
    const grassLift = grass.hill!.at(x, z) - base.hill!.at(x, z);
    const rockLift = rock.hill!.at(x, z) - base.hill!.at(x, z);
    assert(Math.abs(grassLift - rockLift) < heightTolerance, 'alturas diferentes no terreno');
    if (!supported) assert(Math.abs(grassLift) < meshTolerance, 'apoio alterado sem encaixe');
    return grassLift;
  }
  function at(side: number, t: number) {
    const [a, b] = corner(side), [c, d] = corner(side + 1);
    return deltaAt(a + t * (c - a), b + t * (d - b));
  }
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) deltaAt(i / 10, j / 10);
  for (let side = 0; side < 6; side++) {
    if (side === p.local && supported) continue;
    for (let j = 0; j <= 30; j++) assert(Math.abs(at(side, j / 30)) < meshTolerance, 'degrau na borda livre');
    if (supported) {
      const free = edgeOf(side, base);
      assert(pairDistance(free, edgeOf(side, grass)) < meshTolerance, 'malha elevada na borda livre do capim');
      assert(pairDistance(free, edgeOf(side, rock)) < meshTolerance, 'malha elevada na borda livre da pedra');
    }
  }
  return { delta: (t: number) => at(p.local, t), grass: edgeOf(p.local, grass), rock: edgeOf(p.local, rock), liftedCrops };
}

for (const id of themeIds) {
  const theme = THEMES.find(t => t.id === id)!;
  let max = 0, raised = 0, total = 0, gap = 0, liftedCrops = 0;
  for (const mixed of [false, true]) for (let side = 0; side < 6; side++) {
    const [dq, dr] = DIRS[side], w = new Warp(26 + side);
    // A Provença conserva o cruzamento completo; os demais temas passam pelos seis giros em cada lado.
    const pairs = id === 'provenca' ? 36 : 6;
    for (let pair = 0; pair < pairs; pair++) {
      const turn = pair % 6;
      const otherTurn = id === 'provenca' ? Math.floor(pair / 6) : (5 * turn + side) % 6;
      const a = tile(-1, -2, turn, 7, side, mixed);
      const b = tile(-1 + dq, -2 + dr, otherTurn, 14, opposite(side), mixed);
      const left = sample(theme, a, b, w, true), right = sample(theme, b, a, w, true);
      gap = Math.max(gap, pairDistance(left.grass, right.grass), pairDistance(left.rock, right.rock));
      liftedCrops += left.liftedCrops + right.liftedCrops;
      for (let t = 0; t <= 120; t++) {
        const u = left.delta(t / 120), v = right.delta(1 - t / 120);
        max = Math.max(max, Math.abs(u - v));
        if (u > .01) raised++;
        total++;
      }
    }
    if (side === 0) {
      // Duas lavouras vizinhas no tabuleiro, mas a casa central impede o acordo.
      const center = { ...tile(-1, -2, 3, 7, side, mixed), index: 0 };
      const neighbor = tile(-1 + dq, -2 + dr, 5, 14, opposite(side), mixed);
      const left = sample(theme, center, neighbor, w, false), right = sample(theme, neighbor, center, w, false);
      check(pairDistance(left.grass, right.grass) < meshTolerance && pairDistance(left.rock, right.rock) < meshTolerance,
        `${id}: fenda entre peças sem apoio`);
    }
  }
  console.log({ id, total, raised, liftedCrops, max, gap });
  check(gap < meshTolerance, `${id}: fenda na malha visível`);
  check(raised > 0 && max < heightTolerance, `${id}: descontinuidade entre taludes`);
  check(liftedCrops > 0, `${id}: nenhuma planta subiu com o patamar`);
}
