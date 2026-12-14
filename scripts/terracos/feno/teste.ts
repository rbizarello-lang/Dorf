import { Matrix4 } from 'three/webgpu';
import { corner, DIRS, hexToWorld, INR } from '../../../src/core/hex';
import { T } from '../../../src/core/tiles';
import { buildTile } from '../../../src/render/tileBuilder';
import { Warp, warpBuild } from '../../../src/render/fluid';
import { THEMES } from '../../../src/themes/themes';
import { setMagra } from '../../../src/render/magra';
import { prepare, shape } from '../taludes';
import { comb, swath } from './prado';

setMagra(true, 'regional');
const warp = new Warp(26);
const theme = THEMES.find(t=>t.id==='chamonix')!;
function check(value: boolean, reason: string) { if (!value) throw Error(reason); }
function matrix(q: number, r: number, rot: number) {
  const o = hexToWorld(q, r);
  return new Matrix4().makeRotationY(-rot*Math.PI/3).setPosition(o.x,0,o.z).elements;
}
let seams = 0, crops = 0, moved = 0, max = 0;
for (const mode of ['prado','leiras'] as const) {
  // A mesma amostra entra nas duas peças pelas coordenadas e giros locais.
  for (let side=0; side<6; side++) for (let l=0; l<6; l++) for (let r=0; r<6; r++) {
    const [dq,dr] = DIRS[side];
    function read(q: number, r: number, rot: number, edge: number, t: number) {
      const i = (edge+6-rot)%6, [x,z] = corner(i), [u,v] = corner(i+1);
      const m = matrix(q,r,rot), p = x+t*(u-x), s = z+t*(v-z);
      const a = m[0]*p+m[8]*s+m[12], b = m[2]*p+m[10]*s+m[14];
      const [dx,dz] = warp.at(a,b);
      return Object.values(swath(a+dx,b+dz,mode==='leiras'));
    }
    for (let k=0; k<=32; k++) {
      const a = read(-1,-2,l,side,k/32), b = read(-1+dq,-2+dr,r,(side+3)%6,1-k/32);
      a.forEach((v,i)=>{ max=Math.max(max,Math.abs(v-b[i])); });
      seams++;
    }
  }
  const high = Array(6).fill(.24);
  const hill = {stage:2, landform:'Colina' as const, shoulders:high, rims:high, corners:high, center:.24, bump:0};
  for (let turn=0; turn<6; turn++) {
    const m = matrix(-1,-2,turn);
    const def = { edges:Array<T>(6).fill(T.Field),seed:26+turn,quest:null };
    const b = buildTile(def.edges,def.seed,theme,{detail:1,hill,houses:[],skirt:def.edges.map(()=>false),continuous:true});
    prepare(b,def,63,theme);
    for (const finish of ['pedra','capim'] as const) {
      const make = () => shape(b,warpBuild(b,m,warp),m,finish,true);
      const before = make(), after = comb(b,make(),m,warp,mode);
      check(before.decos.length===after.decos.length,'contagem');
      check(before.pos.every((x,i)=>x===after.pos[i]),'mudou a malha');
      for (let i=0; i<before.decos.length; i++) {
        const p=before.decos[i], d=after.decos[i];
        if (!p.key.startsWith('crop:barley')) {
          check(JSON.stringify(p)===JSON.stringify(d),'objeto alterado fora do cultivo');
          continue;
        }
        const x = d.x*m[0]+d.z*m[8]+m[12], z = d.x*m[2]+d.z*m[10]+m[14];
        const [wx,wz] = warp.inverse(x,z,24);
        const a=(wx-m[12])*m[0]+(wz-m[14])*m[2], c=(wx-m[12])*m[8]+(wz-m[14])*m[10];
        check(Math.max(Math.abs(c),INR*Math.abs(a)+.5*Math.abs(c))<=INR+.0001,'raiz fora da peça');
        const p0=b.decos[i];
        const lift=after.hill!.at(a,c)-before.hill!.at(p0.x,p0.z);
        check(Math.abs(d.y-p.y-lift)<.001,'altura da raiz '+JSON.stringify({turn,i,lift,dy:d.y-p.y,x:a,z:c,original:[p0.x,p0.z],support:p0.support,anchor:p0.anchor}));
        check([d.ry,d.sy,d.sx,d.sz].every(Number.isFinite),'porte ou giro inválido');
        const dist=Math.hypot(d.x-p.x,d.z-p.z);
        check(dist<.027,'deslocamento excessivo');
        if (dist>.0001) moved++;
        crops++;
      }
    }
  }
}
console.log({seams,max,crops,moved});
check(max<1e-10 && moved>crops*.85 && crops>100,'falha na continuidade ou adensamento');
