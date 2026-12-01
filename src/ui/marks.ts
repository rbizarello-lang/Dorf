// Marcas pessoais (J4.2): o placar final compara a partida com o histórico de quem joga, por modo
// (uma partida sem fim do Zen não disputa com uma de 30 peças). Puro: quem tem o armazenamento lê,
// compara e grava. A chave é `retalhos.marks`, um JSON `{ <modo>: Marks }`.

/** g0 a g5: o maior grupo de cada terreno (na ordem do enum T); depois os totais da partida. */
export const MARK_IDS = ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'perfects', 'synergies', 'quests', 'tiles'] as const;
export type MarkId = (typeof MARK_IDS)[number];
export type Marks = Record<MarkId, number>;

/** Abaixo disto não é marca: passar de 1 para 2 não se comemora. */
export const MARK_MIN = 3;

/** Uma marca batida: o valor desta partida e o que valia antes. */
export interface MarkLine { id: MarkId; value: number; prev: number }

const nat = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 1e7 ? (v as number) : 0);

export function marksOf(groups: readonly number[], perfects: number, synergies: number, quests: number, tiles: number): Marks {
  return { g0: nat(groups[0]), g1: nat(groups[1]), g2: nat(groups[2]), g3: nat(groups[3]), g4: nat(groups[4]), g5: nat(groups[5]), perfects: nat(perfects), synergies: nat(synergies), quests: nat(quests), tiles: nat(tiles) };
}

/** Lê o valor guardado campo a campo: modo desconhecido sai, número inválido vira 0. Nunca lança. */
export function cleanMarks(raw: string | null, modes: readonly string[]): Record<string, Marks> {
  const out: Record<string, Marks> = {};
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    return out;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return out;
  for (const mode of modes) {
    const m = (data as Record<string, unknown>)[mode];
    if (!m || typeof m !== 'object' || Array.isArray(m)) continue;
    out[mode] = Object.fromEntries(MARK_IDS.map((id) => [id, nat((m as Record<string, unknown>)[id])])) as Marks;
  }
  return out;
}

/**
 * As marcas que a partida bateu, da maior folga para a menor. Sem histórico (primeira partida do modo), nenhuma;
 * marca que nunca existiu (zero) ou que ainda não chega a `MARK_MIN` também não conta.
 * `skip`: marcas que o modo não disputa (o número de peças na pilha fixa, que é sempre o mesmo).
 */
export function beaten(prev: Marks | undefined, now: Marks, skip: readonly MarkId[] = []): MarkLine[] {
  if (!prev) return [];
  // Rio e estrada só encostam neles mesmos: o grupo deles cresce por acaso da pilha, então vem depois dos outros.
  const late = (id: MarkId) => (id === 'g4' || id === 'g5' ? 1 : 0);
  return MARK_IDS.filter((id) => !skip.includes(id) && now[id] > prev[id] && prev[id] > 0 && now[id] >= MARK_MIN)
    .map((id) => ({ id, value: now[id], prev: prev[id] }))
    .sort((a, b) => late(a.id) - late(b.id) || b.value / b.prev - a.value / a.prev);
}

export function mergeMarks(prev: Marks | undefined, now: Marks): Marks {
  return Object.fromEntries(MARK_IDS.map((id) => [id, Math.max(prev?.[id] ?? 0, now[id])])) as Marks;
}

/** "mata de 14 peças", "9 encaixes perfeitos": o nome do terreno vem do tema ("maior tulipas" não concorda, "tulipas de 11 peças" sim). */
export function markText(id: MarkId, value: number, terrainNames: readonly string[]): string {
  const n = value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (id[0] === 'g') return `${terrainNames[Number(id[1])].toLowerCase()} de ${n} ${value === 1 ? 'peça' : 'peças'}`;
  const one = value === 1;
  return id === 'perfects' ? `${n} ${one ? 'encaixe perfeito' : 'encaixes perfeitos'}`
    : id === 'synergies' ? `${n} ${one ? 'interação' : 'interações'}`
    : id === 'quests' ? `${n} ${one ? 'missão' : 'missões'}`
    : `${n} ${one ? 'peça' : 'peças'}`;
}

/** As três marcas que resumem o histórico: o maior grupo de terra, os encaixes perfeitos e as peças (ou as interações, se as peças não contam). */
export function headline(m: Marks, skip: readonly MarkId[] = []): MarkId[] {
  const land = (['g0', 'g1', 'g2', 'g3'] as const).reduce((a, b) => (m[b] > m[a] ? b : a));
  return ([land, 'perfects', skip.includes('tiles') ? 'synergies' : 'tiles'] as MarkId[]).filter((id) => m[id] > 0 && !skip.includes(id));
}
