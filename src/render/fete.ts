// Rebanho em festa (tabuleiro vivo, leva 3; `Theme.fete`): um dos rebanhos em marcha vai enfeitado, em ordem certa atrás do pastor. Nos Alpes
// é a désalpe, a descida do alpe no fim do verão: a vaca-guia de coroa alta e sino grande, as outras de grinalda, a mula com o tacho de cobre e
// os queijos, e a moça que toca as últimas. Só aparência, como o resto do rebanho (`town.ts`). Sem three: o `Life` desenha (`kits/desalpe.ts`).

export type Feter = 'guia' | 'vaca' | 'mula' | 'moca';
/**
 * Quem vai na fila: a distância atrás do pastor e o lado. As vacas andam aos pares e deixam o meio livre: a guia, que às vezes sai do pasto
 * depois delas, passa entre as duas até o lugar dela.
 */
export const FETE: readonly { role: Feter; back: number; side: number }[] = [
  { role: 'guia', back: 0.12, side: 0 },
  ...[0, 1, 2, 3, 4].map((k) => ({ role: 'vaca' as const, back: 0.23 + k * 0.085, side: (k % 2 ? 1 : -1) * 0.038 })),
  { role: 'mula', back: 0.69, side: 0 },
  { role: 'moca', back: 0.8, side: 0.012 },
];
/** Lotes da fila: quem vai nela e o pastor da frente. */
export const FETE_PARTS = ['pastor', 'guia', 'vaca', 'mula', 'moca'] as const;
export type FetePart = (typeof FETE_PARTS)[number];
