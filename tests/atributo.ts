// Os números de um atributo, sem os vizinhos: as formas do `Lib` são intercaladas (`packKit`), e nelas `.array` traz todos os atributos juntos.
import type * as THREE from 'three/webgpu';

export function valores(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Float32Array {
  const n = a.itemSize, out = new Float32Array(a.count * n);
  for (let i = 0; i < out.length; i++) out[i] = a.getComponent((i / n) | 0, i % n);
  return out;
}
