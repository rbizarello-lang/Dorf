import type * as THREE from 'three/webgpu';

/**
 * Descarte adiado de malhas. No three r186 a malha tirada da cena só é solta de verdade com o `dispose()` dela: o objeto de
 * desenho fica preso por um ouvinte no material, e os materiais do jogo duram a sessão (era o vazamento de uns 5 MB a cada
 * mapa refeito). Só que o `dispose()` na hora tem um custo: se a malha era a última com aquele material, o programa de shader
 * vai junto, e a malha que a substitui (o bloco do mapa refeito, o lote que cresceu) compila tudo de novo no quadro seguinte.
 * Aposentada aqui, a malha velha espera a nova ser desenhada e segurar o programa, e só então é descartada.
 */
const HOLD_FRAMES = 4;
/** Em tempo real, e não do mundo: a sombra guardada só é redesenhada a cada 0,25 s, e é ela que cria o programa do passe de sombra. */
const HOLD_MS = 600;
const waiting: { mesh: THREE.Object3D; frames: number; at: number }[] = [];

/** A malha já está fora da cena e a geometria dela já foi descartada por quem chama; aqui fica só o `dispose()` da malha. */
export function retire(mesh: THREE.Object3D) {
  waiting.push({ mesh, frames: 0, at: performance.now() });
}

/** Uma vez por quadro desenhado (`World.tick`). */
export function sweepRetired() {
  if (!waiting.length) return;
  const now = performance.now();
  let keep = 0;
  for (const w of waiting) {
    if (++w.frames > HOLD_FRAMES && now - w.at >= HOLD_MS) w.mesh.dispose();
    else waiting[keep++] = w;
  }
  waiting.length = keep;
}
