// Rebanho em festa (tabuleiro vivo, leva 3; `Theme.fete`): um dos rebanhos em marcha vai enfeitado, em ordem certa atrás do pastor. Nos Alpes
// é a désalpe, a descida do alpe no fim do verão: a vaca-guia de coroa alta e sino grande, as outras de grinalda, a mula com o tacho de cobre e
// os queijos, e a moça que toca as últimas. Na Provença é a transumância, a subida das ovelhas para a montanha em junho: os bodes castrados e
// os carneiros de pompom na frente, o rebanho em três fileiras, o burro com os cordeiros nos cestos e o ajudante com um deles nos ombros. Na
// Nova Inglaterra são os perus tocados a pé para o mercado de Boston no outono, com o cavalo do milho. Só
// aparência, como o resto do rebanho (`town.ts`). Sem three: o `Life` desenha (`kits/desalpe.ts`, `kits/transumancia.ts`,
// `kits/perus.ts`).

export type FeteKind = 'desalpe' | 'transumancia' | 'perus';
/** Quem vai na fila: quem guia, o enfeitado que vem logo atrás dele, o rebanho, o bicho de carga e quem fecha a fila a pé. */
export type Feter = 'guia' | 'enfeitado' | 'bicho' | 'carga' | 'fecho';
export type FetePart = 'pastor' | Feter;

export interface Fete {
  /** O nome na câmera que segue. */
  name: string;
  /** Um por um, na ordem da fila: a distância atrás do pastor e o lado. */
  order: readonly { role: Feter; back: number; side: number }[];
  /** Distância do cão, que vem por último. */
  dog: number;
  /** Descansa na fila, em vez de se espalhar pelo pasto: rebanho grande demais para se formar de novo a cada parada. */
  stays?: boolean;
  /** Do meio de um ao do outro na mesma fileira, quando o bicho é menor que o do tema, e a largura da fileira. */
  long?: number;
  lane?: number;
  /** Lotes da fila: o pastor da frente e quem vai nela. */
  parts: readonly FetePart[];
}

const fete = (name: string, order: Fete['order'], dog: number, more: Partial<Fete> = {}): Fete => ({ name, order, dog, ...more, parts: ['pastor', ...new Set(order.map((e) => e.role))] });
const pair = (role: Feter, back: number, side: number) => [1, -1].map((s) => ({ role, back: back + (s < 0 ? 0.012 : 0), side: s * side }));

export const FETES: Record<FeteKind, Fete> = {
  // As vacas andam aos pares e deixam o meio livre: a guia, que às vezes sai do pasto depois delas, passa entre as duas até o lugar dela.
  desalpe: fete('a descida das vacas enfeitadas', [
    { role: 'guia', back: 0.12, side: 0 },
    ...[0, 1, 2, 3, 4].map((k) => ({ role: 'bicho' as const, back: 0.23 + k * 0.085, side: (k % 2 ? 1 : -1) * 0.038 })),
    { role: 'carga', back: 0.69, side: 0 },
    { role: 'fecho', back: 0.8, side: 0.012 },
  ], 0.9),
  // As ovelhas em três fileiras desencontradas e um pouco tortas, para o rebanho ler como um corpo só, e não como uma tabela.
  transumancia: fete('a transumância das ovelhas', [
    ...pair('guia', 0.11, 0.028),
    ...pair('enfeitado', 0.205, 0.03),
    ...Array.from({ length: 14 }, (_, k) => ({ role: 'bicho' as const, back: 0.3 + Math.floor(k / 3) * 0.09 + [0, 0.045, 0.012][k % 3] + (((k * 7) % 5) - 2) * 0.005, side: [-0.046, 0, 0.046][k % 3] + (((k * 5) % 7) - 3) * 0.0022 })),
    { role: 'carga', back: 0.79, side: 0 },
    { role: 'fecho', back: 0.89, side: 0.012 },
  ], 1, { stays: true }),
  // Bando miúdo e apertado, em três fileiras, atrás do peru velho.
  perus: fete('os perus a caminho do mercado', [
    { role: 'guia', back: 0.12, side: 0 },
    ...Array.from({ length: 21 }, (_, k) => ({ role: 'bicho' as const, back: 0.2 + Math.floor(k / 3) * 0.072 + [0, 0.036, 0.012][k % 3] + (((k * 7) % 5) - 2) * 0.004, side: [-0.038, 0, 0.038][k % 3] + (((k * 5) % 7) - 3) * 0.0015 })),
    { role: 'carga', back: 0.79, side: 0 },
    { role: 'fecho', back: 0.9, side: 0.012 },
  ], 1, { stays: true, long: 0.066, lane: 0.03 }),
};
