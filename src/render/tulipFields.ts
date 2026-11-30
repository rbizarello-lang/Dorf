// As faixas são paralelas no tabuleiro inteiro. A fase é a coordenada transversal, em unidades de canteiro.
export const TULIP_AXIS_X = Math.cos(1.33);
export const TULIP_AXIS_Z = Math.sin(1.33);
export const TULIP_PITCH = 0.28;
export const TULIP_PALETTE_SIZE = 6;
export const TULIP_ROWS = 4;
export const TULIP_ROW_PITCH = 0.195;
export const TULIP_CLUSTER_PITCH = 0.107;

export function tulipBandColor(band: number): number {
  return ((band % TULIP_PALETTE_SIZE) + TULIP_PALETTE_SIZE) % TULIP_PALETTE_SIZE;
}
