// Volumes de música, efeitos e ambiente (ponto 9 da auditoria): três controles de 0 a 100 em Aa,
// guardados numa chave só (`retalhos.volume` = "música,efeitos,ambiente"). Puro, testado em tests/hud-text.ts.

export interface Volumes {
  music: number;
  sfx: number;
  amb: number;
}

/** Os três no máximo: o som de antes dos controles. */
export const VOLUME_FULL: Readonly<Volumes> = { music: 100, sfx: 100, amb: 100 };
/** Passo dos controles: 21 posições, o bastante para o ouvido e pouco para o teclado andar. */
export const VOLUME_STEP = 5;

/** Valor de um controle: inteiro de 0 a 100 no passo; o que não for número cai em `fallback`. */
export function volumeValue(raw: unknown, fallback = 100): number {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, Math.round(n / VOLUME_STEP) * VOLUME_STEP));
}

/** Lê o guardado ("80,100,60"); formato estranho (outro tamanho, texto, null) volta aos três no máximo. */
export function parseVolumes(raw: string | null): Volumes {
  const parts = raw?.split(',') ?? [];
  if (parts.length !== 3 || parts.some((p) => !/^\s*\d{1,3}\s*$/.test(p))) return { ...VOLUME_FULL };
  const [music, sfx, amb] = parts.map((p) => volumeValue(p));
  return { music, sfx, amb };
}

/** O texto que vai para o armazenamento. */
export function volumeText(v: Volumes): string {
  return `${volumeValue(v.music)},${volumeValue(v.sfx)},${volumeValue(v.amb)}`;
}

/**
 * Ganho do grupo para o controle (0 a 100): o controle ao quadrado, então a metade do curso é um
 * quarto do ganho (-12 dB) e a mudança se espalha pelo curso todo (com o ganho linear, quase tudo
 * acontecia no quinto de baixo). 0 é silêncio.
 */
export function volumeGain(slider: number): number {
  const s = volumeValue(slider, 0) / 100;
  return s * s;
}
