import * as THREE from 'three/webgpu';
import { Fn, cameraPosition, float, fract, hash, instanceIndex, length, max, min, mix, normalize, positionLocal, positionPrevious, sin, smoothstep, texture, transformNormalToView, uv, varying, vec2, vec3 } from 'three/tsl';
import { coatAt } from './front';
import { GROUND_EXTENT, groundMap } from './groundMap';
import { U } from './materials';
import { STREET } from './street';

/**
 * Relva do passeio: um tapete de lâminas que acompanha quem anda (as mesmas lâminas, dobradas num ladrilho em volta da câmera, então
 * nada é refeito na CPU). O lugar, a cota e a cor saem do mapa do chão: só nasce onde o chão é verde e longe das paredes, com a cor
 * exata do chão no pé. Cresce com `STREET.mix`, a fusão da descida.
 */
const SIDE = 3.4;
export function makeStreetGrass(count: number) {
  // Nada por instância: o lugar de cada lâmina sai do índice dela. As matrizes, todas iguais, eram 16 MB enviados no meio da descida.
  const g = new THREE.InstancedBufferGeometry();
  g.instanceCount = count;
  // Lâmina de 3 triângulos: dois na base, um na ponta. uv.y = altura.
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -0.72, 0.55, 0, 0.72, 0.55, 0, 0, 1, 0]), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0.14, 0.55, 0.86, 0.55, 0.5, 1]), 2));
  g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.95, metalness: 0 });
  const id = float(instanceIndex);
  const at = vec2(hash(id), hash(id.add(91357))).mul(SIDE);
  const root = varying(cameraPosition.xz.add(fract(at.sub(cameraPosition.xz).div(SIDE).add(0.5)).sub(0.5).mul(SIDE)));
  const muv = root.div(GROUND_EXTENT * 2).add(0.5);
  mat.positionNode = Fn(() => {
    const c = texture(groundMap.texture, muv).level(float(0)).rgb;
    const green = smoothstep(1.06, 1.3, c.g.div(max(c.r, 0.02))).mul(smoothstep(1.3, 1.8, c.g.div(max(c.b, 0.02))));
    const clear = float(1).sub(smoothstep(0.35, 0.75, texture(groundMap.shadeTexture, muv).level(float(0)).r));
    const cover = smoothstep(0.98, 1, texture(groundMap.coverTexture, muv).level(float(0)).r);
    const far = float(1).sub(smoothstep(SIDE * 0.3, SIDE * 0.49, length(root.sub(cameraPosition.xz))));
    const near = smoothstep(0.03, 0.12, length(root.sub(cameraPosition.xz)));
    // O mapa do chão guarda o verde por baixo da neve: ela cobre a relva, a da estação e a que a nevada deixa.
    const bare = float(1).sub(smoothstep(0.3, 0.8, max(U.snow, coatAt(root))));
    const r1 = hash(id.add(17771)), r2 = hash(id.add(40009));
    // Tufos: a altura varia em manchas largas, além da sorte de cada lâmina.
    const patch = sin(root.x.mul(9.1).add(sin(root.y.mul(7.3)).mul(1.7))).mul(sin(root.y.mul(8.3).add(root.x.mul(3.1)))).mul(0.5).add(0.5);
    const tall = mix(0.012, 0.034, r1.mul(0.6).add(patch.mul(0.4))).mul(green).mul(clear).mul(cover).mul(far).mul(near).mul(bare).mul(STREET.real);
    const a = r2.mul(6.2832), dir = vec2(a.cos(), a.sin());
    const h = positionLocal.y;
    const sway = sin(U.time.mul(1.3).add(root.x.mul(4)).add(root.y.mul(3)).add(r1.mul(2))).mul(0.22).add(0.2);
    const lean = vec2(dir.y.negate(), dir.x).mul(r1.sub(0.3).mul(0.7)).add(U.wind.mul(sway)).mul(h.mul(h)).mul(tall);
    const width = min(tall.mul(0.1), 0.0021);
    const y = texture(groundMap.reliefTexture, muv).level(float(0)).r;
    const pos = vec3(root.x.add(dir.x.mul(positionLocal.x).mul(width)).add(lean.x), y.add(h.mul(tall)).sub(0.002), root.y.add(dir.y.mul(positionLocal.x).mul(width)).add(lean.y));
    positionPrevious.assign(pos);
    return pos;
  })();
  mat.normalNode = transformNormalToView(normalize(vec3(0, 1, 0)));
  mat.colorNode = Fn(() => {
    const c = texture(groundMap.texture, muv).level(float(1)).rgb.div(max(texture(groundMap.coverTexture, muv).level(float(1)).r, 0.05));
    const tone = varying(hash(id.add(5003)));
    return c.mul(mix(float(0.5), float(1.45), uv().y)).mul(mix(vec3(0.78, 0.9, 0.72), vec3(1.22, 1.08, 0.86), tone));
  })();
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.visible = false;
  return mesh;
}
