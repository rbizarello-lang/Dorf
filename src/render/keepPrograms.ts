import type * as THREE from 'three/webgpu';

/** Quantos programas (e quantos pipelines) sem uso ficam guardados. A volta de um nível de qualidade solta uns 60, e só os últimos ficam. */
const KEEP = 32;

interface Counted { usedTimes: number }
interface Pipelines {
  _releasePipeline(p: Counted): void;
  _releaseProgram(p: Counted): void;
}

/**
 * Guarda por um tempo os programas de shader que ninguém usa mais. O three r186 esquece o programa assim que o último objeto com ele
 * sai de cena, e na jogada seguinte compila o mesmo texto de novo. Quem sofre é o que aparece e some: a sombra do chão da peça que
 * cai, o bicho ou a obra que existe um de cada vez. Eram de 2 a 5 programas por jogada, compilados no quadro do pouso, e um programa
 * novo custa de dezenas a centenas de milissegundos numa placa de verdade. Aqui a soltura espera numa fila, e quem volta a ser usado
 * sai dela. O cache do three é pelo texto do shader, então um programa guardado nunca serve a um material que mudou.
 *
 * `_pipelines` e os dois métodos são internos do three: se sumirem numa versão nova, o jogo só perde esta economia (e
 * `tests/keep-programs.ts` acusa).
 */
export function keepPrograms(renderer: THREE.WebGPURenderer, keep = KEEP) {
  const pipelines = (renderer as unknown as { _pipelines?: Pipelines })._pipelines;
  if (!pipelines) return false;
  let ok = true;
  for (const name of ['_releasePipeline', '_releaseProgram'] as const) {
    const release = pipelines[name];
    if (typeof release !== 'function') {
      ok = false;
      continue;
    }
    const idle = new Set<Counted>();
    pipelines[name] = (item) => {
      // Ao fim da fila mesmo se já estava nela: vale a última vez em que ficou sem uso.
      idle.delete(item);
      idle.add(item);
      for (const old of idle) {
        if (old.usedTimes > 0) idle.delete(old);
        else if (idle.size > keep) {
          idle.delete(old);
          release.call(pipelines, old);
        } else break;
      }
    };
  }
  return ok;
}
