import { mulberry32, weighted } from '../core/rng';
import type { Board } from '../core/board';
import { DIRS, opposite } from '../core/hex';
import { T, type TileDef } from '../core/tiles';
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

/** Bordas locais em que a fileira encontra outra cultura. A fase da fileira não depende da vizinhança. */
export function bandMargins(theme: Pick<Theme, 'tulipFields' | 'crops'>, def: TileDef, at: { q: number; r: number; rot: number }, board: Pick<Board, 'get'> | null, cropSeed: (p: { q: number; r: number; rot: number; def: TileDef }) => number): number {
  if (!board || !theme.tulipFields || theme.crops.length < 2 || !def.edges.includes(T.Field) || !pieceBand(theme, cropSeed({ ...at, def }))) return 0;
  let mask = 0;
  for (let i = 0; i < 6; i++) {
    if (def.edges[i] !== T.Field) continue;
    const side = (i + at.rot) % 6;
    const [dq, dr] = DIRS[side];
    const nb = board.get(at.q + dq, at.r + dr);
    if (nb && nb.edges[opposite(side)] === T.Field && !pieceBand(theme, cropSeed(nb))) mask |= 1 << i;
  }
  return mask;
}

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
