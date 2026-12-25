/** Posição da câmera da pilha e o ponto que ela olha. */
export const CAM_AT = { x: 0, y: 3.2, z: 4.4 };
export const CAM_TO = { x: 0, y: -0.55, z: 0 };
export const CAM_FOV = 28;
/** Quanto da meia largura do quadro a peça pode ocupar. */
const PILE_FIT = 0.96;

/**
 * Largura que o chão da peça ocupa no quadro da pilha, no giro em que mais se abre, em fração da meia altura do quadro. No Relevo e na
 * Terra contínua a encosta sai da casa e a peça passava da borda do canvas, cortada a prumo. Cada vértice, ao girar, faz um círculo:
 * a maior projeção dele é `r / √(D² − (f·r)²)`, com `D` a distância do centro do círculo e `f` a inclinação da câmera.
 */
export function pileSpread(pos: ArrayLike<number>): number {
  const dy = CAM_AT.y - CAM_TO.y, dz = CAM_AT.z - CAM_TO.z, len = Math.hypot(dy, dz), fy = dy / len, fz = dz / len;
  let top = 0;
  for (let i = 0; i < pos.length; i += 3) {
    const r2 = pos[i] * pos[i] + pos[i + 2] * pos[i + 2];
    const depth = fy * (CAM_AT.y - pos[i + 1]) + fz * CAM_AT.z;
    top = Math.max(top, r2 / (depth * depth - fz * fz * r2));
  }
  return Math.sqrt(top) / Math.tan((CAM_FOV * Math.PI) / 360);
}

/** Escala da peça da vez: 1 enquanto ela cabe no quadro de proporção `aspect`. */
export const pileScale = (spread: number, aspect: number) => Math.min(1, (PILE_FIT * aspect) / Math.max(spread, 1e-6));
