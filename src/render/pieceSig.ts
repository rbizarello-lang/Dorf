import type { SynHit, SynKind } from '../core/synergy';
import type { BuildOpts } from './tileBuilder';

// As partes da assinatura de uma peça que o `World` e o fantasma (`ghostLayer.ts`) montam do mesmo jeito: a peça que o fantasma montou só
// é reaproveitada no pouso quando as duas assinaturas batem.

/** Assinatura dos níveis de uma peça: o que muda a malha dela (alturas, emendas, onde ela está no mundo). */
export function levelSig(lvs: BuildOpts['levels']): string {
  if (!lvs) return '';
  const t = lvs.terrain;
  const w = t?.world;
  return `${lvs.own}${lvs.nb.join('')}${lvs.sec?.join('') ?? ''}${lvs.placed?.map(Number).join('') ?? ''}${t ? `|${t.h.join(',')};${t.c};${t.he.join(',')};${t.co.join(',')}` : ''}${w ? `@${w.x.toFixed(2)},${w.z.toFixed(2)},${w.rot}` : ''}`;
}

/** Interações de uma peça colocada, convertidas para a orientação de origem da peça. */
export function synBase(hits: SynHit[], rot: number): { sector: number; kind: SynKind }[] {
  return hits.map((h) => ({ sector: (h.edge - rot + 6) % 6, kind: h.kind }));
}
/** Valor por borda (mundo) convertido para a orientação de origem da peça; a segunda meia dúzia, quando vem, é por canto e gira igual. */
export const flowBase = (f: readonly number[], rot: number) => f.map((_, s) => f[((s + rot) % 6) + (s < 6 ? 0 : 6)]);
export const synSig = (s: { sector: number; kind: SynKind }[]) =>
  s
    .map((x) => `${x.sector}${x.kind[0]}`)
    .sort()
    .join('');
