import { mulberry32, weighted } from '../core/rng';
import type { CropKind, Theme } from '../themes/types';

// As faixas são paralelas no tabuleiro inteiro. A fase é a coordenada transversal, em unidades de canteiro.
export const TULIP_AXIS_X = Math.cos(1.33);
export const TULIP_AXIS_Z = Math.sin(1.33);
export const TULIP_PITCH = 0.4;
export const TULIP_PALETTE_SIZE = 6;
export const TULIP_ROWS = 5;
export const TULIP_ROW_PITCH = 0.16;
export const TULIP_CLUSTER_PITCH = 0.09;

export function tulipBandColor(band: number): number {
  return ((band % TULIP_PALETTE_SIZE) + TULIP_PALETTE_SIZE) % TULIP_PALETTE_SIZE;
}

/**
 * A cultura do campo em faixas (`Theme.tulipFields`): a primeira de estilo `tulip` (Holanda) ou `lavender` (Provença).
 * As flores de perto usam os kits `crop:<estilo>` e, no canteiro ainda sem encaixe, `crop:<estilo>-shoot`.
 */
export const bandCrop = (theme: Pick<Theme, 'tulipFields' | 'crops'>): CropKind | undefined =>
  theme.tulipFields ? theme.crops.find((c) => c.style === 'tulip' || c.style === 'lavender') : undefined;

/** `TileBuild.tulipStage` da peça de lavoura fora das faixas, na lavoura mista: o chão dela não desenha o canteiro. */
export const NO_BAND = -1;

/**
 * A cultura das faixas NESTA peça. Com a lavoura só da cultura das faixas (a Holanda), toda peça; na lavoura mista (a lavanda da
 * Provença ao lado da vinha e do trigo, decisão D4 do estudo de vegetação) só a peça que a sorteia pelo peso, num gerador à parte
 * (o resto da peça não muda): as outras ganham a lavoura comum, sem a cultura das faixas.
 */
export function pieceBand(theme: Pick<Theme, 'tulipFields' | 'crops'>, seed: number): CropKind | undefined {
  const band = bandCrop(theme);
  if (!band || theme.crops.length < 2) return band;
  return weighted(mulberry32((seed ^ 0xba2d5) >>> 0), theme.crops.map((c) => [c, c.weight] as const)) === band ? band : undefined;
}
