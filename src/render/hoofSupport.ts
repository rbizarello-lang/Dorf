import * as THREE from 'three/webgpu';
import { positionGeometry, smoothstep, vec2 } from 'three/tsl';

/** Recorta uma só vez os triângulos sob a área de passeio. Usa o topo já deformado,
 * inclusive nas emendas, e não guarda referência ao restante da peça. */
export function pastureAt(pos: Float32Array, end: number, matrix: THREE.Matrix4, x: number, z: number) {
  const e = matrix.elements, dx = x - e[12], dz = z - e[14];
  const cx = dx * e[0] + dz * e[2], cz = dx * e[8] + dz * e[10];
  const planes: number[] = [];
  for (let i = 0; i < pos.length; i += 9) {
    const ax = pos[i], az = pos[i + 2], bx = pos[i + 3], bz = pos[i + 5], tx = pos[i + 6], tz = pos[i + 8];
    if (Math.min(ax, bx, tx) > cx + 0.055 || Math.max(ax, bx, tx) < cx - 0.055 ||
        Math.min(az, bz, tz) > cz + 0.055 || Math.max(az, bz, tz) < cz - 0.055) continue;
    const ux = bx - ax, uz = bz - az, vx = tx - ax, vz = tz - az, det = ux * vz - uz * vx;
    if (Math.abs(det) < 1e-10) continue;
    const y = pos[i + 1];
    planes.push(cx - ax, cz - az, vz / det, -vx / det, -uz / det, ux / det, y + e[13], pos[i + 4] - y, pos[i + 7] - y, i < end ? 1 : 0);
  }
  const m0 = e[0], m2 = e[2], m8 = e[8], m10 = e[10];
  return (px: number, pz: number, fallback: number) => {
    const u = (px - x) * m0 + (pz - z) * m2, v = (px - x) * m8 + (pz - z) * m10;
    let h = -Infinity, floor = -Infinity;
    for (let i = 0; i < planes.length; i += 10) {
      const a = planes[i] + u, b = planes[i + 1] + v;
      const s = planes[i + 2] * a + planes[i + 3] * b;
      if (s < -1e-6) continue;
      const t = planes[i + 4] * a + planes[i + 5] * b;
      if (t < -1e-6 || s + t > 1.000001) continue;
      const y = planes[i + 6] + s * planes[i + 7] + t * planes[i + 8];
      if (planes[i + 9]) floor = Math.max(floor, y);
      // Caminhos e parcelas ficam ligeiramente acima do chão. Nunca suba num muro.
      if (planes[i + 9] || y <= floor + 0.006) h = Math.max(h, y);
    }
    return h === -Infinity ? fallback : h;
  };
}

/** Ajuste afim pelos quatro cascos. O pequeno desencontro entre as diagonais fica
 * repartido entre as patas. O eixo vertical permanece de pé durante o pastejo. */
export function groundHooves(matrix: THREE.Matrix4, at: ReturnType<typeof pastureAt>, kind: string, feet: THREE.Vector4) {
  const e = matrix.elements, scale = kind === 'goat' ? 0.86 : kind === 'sheep' ? 0.94 : 1;
  const rear = (kind === 'cow' ? -0.022 : -0.019) * scale, front = (kind === 'cow' ? 0.022 : 0.021) * scale;
  const x = e[12], z = e[14], y = e[13];
  const sx = (e[8] * 0.008 + e[0] * 0.002) * scale, sz = (e[10] * 0.008 + e[2] * 0.002) * scale;
  const rx = x + e[0] * rear, rz = z + e[2] * rear, fx = x + e[0] * front, fz = z + e[2] * front;
  const a = at(rx - sx, rz - sz, y), b = at(rx + sx, rz + sz, y);
  const c = at(fx - sx, fz - sz, y), d = at(fx + sx, fz + sz, y);
  // Uma pata junto à face vertical de um degrau não deve esticar o animal inteiro.
  const limit = Math.hypot(e[0], e[2]) * 0.65;
  const along = THREE.MathUtils.clamp((c + d - a - b) / (2 * (front - rear)), -limit, limit);
  e[1] = along;
  e[9] = THREE.MathUtils.clamp((b - a + d - c) / (0.032 * scale) - along * 0.25, -limit, limit);
  const base = (a + b + c + d) * 0.25 - along * (front + rear) * 0.5;
  e[13] = base - 0.00065;
  // Uma dobra do chão não cabe num plano. Só os cascos absorvem a diferença.
  const cross = (0.008 * e[9] + 0.002 * along) * scale;
  const back = base + along * rear, chest = base + along * front;
  feet.set(a - back + cross, b - back - cross, c - chest + cross, d - chest - cross).clampScalar(-0.007, 0.007);
}

/** Penumbra curta e difusa, sem contorno, só sob o corpo. A sombra do sol continua independente. */
export function hoofShade() {
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: 0x251e19 });
  const p = positionGeometry.xz.div(vec2(0.055, 0.0325));
  mat.opacityNode = smoothstep(0, 1, p.dot(p)).oneMinus().mul(0.34);
  return mat;
}
