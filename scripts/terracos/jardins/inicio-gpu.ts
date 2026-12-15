
import type { WebGPURenderer, Scene } from 'three/webgpu';

type Draw = { object: { isInstancedMesh?: boolean; isQuadMesh?: boolean }; scene: Scene };
type Backend = {
  device?: { createRenderPipelineAsync?: unknown };
  createRenderPipeline: (item: Draw, waits: Promise<unknown>[] | null) => void;
};

// No r186, o backend aceita a mesma lista de promessas usada por compileAsync.
// O passe real fornece os formatos de saída e as sombras corretos. isReady
// evita os desenhos pendentes. Só adiar o que será refeito no próximo quadro.
export function beginPipelines(renderer: WebGPURenderer, scene: Scene) {
  const backend = renderer.backend as unknown as Backend;
  const create = backend.createRenderPipeline;
  if (typeof create !== 'function' || typeof backend.device?.createRenderPipelineAsync !== 'function') return;
  const waits: Promise<unknown>[] = [];
  backend.createRenderPipeline = function (item, promises) {
    const repeat = item.object.isInstancedMesh || item.object.isQuadMesh || item.scene === scene;
    create.call(this, item, repeat && promises === null ? waits : promises);
  };
  // Restauração síncrona no finally do World. Nem a pilha nem os demais
  // quadros mudam de caminho durante a espera.
  return () => {
    backend.createRenderPipeline = create;
    return Promise.all(waits);
  };
}
