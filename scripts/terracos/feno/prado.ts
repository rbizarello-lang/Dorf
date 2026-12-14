import type { TileBuild } from '../../../src/render/tileBuilder';
import type { Warp } from '../../../src/render/fluid';
import { TULIP_AXIS_X as ax, TULIP_AXIS_Z as az } from '../../../src/render/tulipFields';
import { INR } from '../../../src/core/hex';

export type Meadow = 'original' | 'prado' | 'leiras';
const pitch = .88 / 4;
const tau = Math.PI * 2;

// A curva e sua tangente usam o mesmo ponto já deformado do vale. Não há origem
// local por parcela, semente da peça ou arredondamento na passagem de uma borda.
export function swath(x: number, z: number, strong: boolean) {
  const u = x * ax + z * az, v = -x * az + z * ax;
  const wave = .024 * Math.sin(2.2*v) + .009 * Math.sin(4*v);
  const tilt = .0528 * Math.cos(2.2*v) + .036 * Math.cos(4*v);
  const phase = tau * (u - wave) / pitch;
  // A derivada transversal fica positiva. A palha se concentra sem dobrar a
  // fileira sobre ela mesma. A área entre duas leiras conserva a relva baixa.
  const shift = (strong ? .76 : .36) * pitch / tau * Math.sin(phase);
  const fullness = .5 - .5 * Math.cos(phase + tau * shift / pitch);
  return { shift, fullness, tx: -az + ax * tilt, tz: ax + az * tilt };
}

export function comb(original: TileBuild, b: TileBuild, m: ArrayLike<number>, warp: Warp, mode: Meadow) {
  if (mode === 'original' || original === b) return b;
  const strong = mode === 'leiras';
  const xx = m[0]*ax + m[2]*az, zz = m[8]*ax + m[10]*az;
  const delta: [number,number] = [0,0];
  for (let i = 0; i < b.decos.length; i++) {
    const d = b.decos[i];
    if (d.key !== 'crop:barley' && d.key !== 'crop:barley~') continue;
    const a = original.decos[i];
    const x = m[0]*d.x + m[8]*d.z + m[12], z = m[2]*d.x + m[10]*d.z + m[14];
    const { shift, fullness: f, tx, tz } = swath(x, z, strong);
    // Uma raiz nunca troca de peça nem sai do apoio de uma construção. Em
    // margens mistas só variam o porte e a orientação, sem invadir o rio.
    if (b.hill && !b.water.length && !a.support && !a.anchor && !b.terracePatches?.length) {
      const margin = INR - Math.max(Math.abs(a.z), INR*Math.abs(a.x) + .5*Math.abs(a.z));
      const move = shift * Math.min(1, Math.max(0, margin / .05));
      // Partir da raiz já conhecida converge mais cedo. Com poucas iterações
      // fixas um erro pequeno em planta é amplificado na face do patamar.
      let wx = m[0]*a.x + m[8]*a.z + m[12], wz = m[2]*a.x + m[10]*a.z + m[14];
      for (let j = 0; j < 16; j++) {
        warp.at(wx,wz,delta);
        const dx = x + ax*move - wx - delta[0], dz = z + az*move - wz - delta[1];
        wx += dx;
        wz += dz;
        if (Math.abs(dx)+Math.abs(dz)<.00001) break;
      }
      const nx = (wx-m[12])*m[0] + (wz-m[14])*m[2], nz = (wx-m[12])*m[8] + (wz-m[14])*m[10];
      if (Math.max(Math.abs(nz), INR*Math.abs(nx) + .5*Math.abs(nz)) < INR) {
        d.y += b.hill.at(nx,nz) - b.hill.at(a.x,a.z);
        d.x += move*xx;
        d.z += move*zz;
      }
    }
    // O eixo é contínuo, mas as folhas não devem apresentar todas a mesma
    // face ao sol. Reaproveitar o giro original evita outra fonte de sorteio.
    const spin = Math.sin(a.ry);
    d.ry = Math.atan2(-tx*m[8]-tz*m[10], tx*m[0]+tz*m[2])
      + (spin < 0 ? Math.PI : 0) + (strong ? .29 : .49)*Math.cos(a.ry);
    d.sx *= 1.06 + .32*f;
    d.sz *= strong ? .72 + .32*f : 1.04 + .19*f;
    d.sy *= strong ? .40 + .62*f : .72 + .36*f;
    d.color = d.color.clone().multiplyScalar((strong ? .62 : .78) + (strong ? .32 : .17)*f);
  }
  return b;
}
