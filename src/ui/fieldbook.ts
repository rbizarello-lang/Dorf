// Caderno de campo (J4.1): poucos marcos por paisagem, alcançados numa partida só (nenhum por repetição), e os
// enfeites que eles liberam. Puro: quem tem o armazenamento lê e grava. A chave é `retalhos.caderno`, um JSON
// `{ <tema>: [marco, ...] }`. Os marcos são os mesmos em todo tema e o texto usa os nomes do tema (terrenos,
// última era, maravilha), então tema novo tem caderno sem escrever nada.

/** Na ordem em que o caderno os mostra: do que quase toda partida longa alcança ao que pede intenção. */
export const MARCO_IDS = ['era', 'maravilha', 'vila', 'mata', 'rio', 'interacoes', 'sitios', 'segredo'] as const;
export type MarcoId = (typeof MARCO_IDS)[number];

/**
 * Tamanho do grupo de cada marco de terreno (índice do enum T). Medido com 20 partidas do guloso por tema no
 * Clássico: vila de 16 em 7, mata de 20 em 4, rio de 8 em 1 a 4. Quem monta de propósito chega antes.
 */
export const MARCO_GROUP: Partial<Record<MarcoId, { terrain: number; size: number }>> = {
  vila: { terrain: 3, size: 16 },
  mata: { terrain: 1, size: 20 },
  rio: { terrain: 4, size: 8 },
};

/** O que uma partida mostra ao caderno (tudo sai do tabuleiro, menos o segredo, que é da paisagem). */
export interface FieldFacts {
  /** O maior grupo de cada terreno, na ordem do enum T. */
  groups: readonly number[];
  /** A vila chegou à última era (falso nos modos sem eras). */
  lastEra: boolean;
  wonder: boolean;
  /** Tipos de interação que já aconteceram na partida, e quantos tipos existem. */
  synergies: number;
  synergyKinds: number;
  sitesFound: number;
  sitesTotal: number;
  /** Algum segredo desta paisagem já foi achado (em qualquer partida). */
  secret: boolean;
}

/** Os marcos de uma paisagem: o do segredo só existe onde há segredos. */
export const marcosOf = (hasSecrets: boolean): MarcoId[] => MARCO_IDS.filter((id) => id !== 'segredo' || hasSecrets);

function met(id: MarcoId, f: FieldFacts): boolean {
  const g = MARCO_GROUP[id];
  if (g) return (f.groups[g.terrain] ?? 0) >= g.size;
  return id === 'era' ? f.lastEra
    : id === 'maravilha' ? f.wonder
    : id === 'interacoes' ? f.synergyKinds > 0 && f.synergies >= f.synergyKinds
    : id === 'sitios' ? f.sitesTotal > 0 && f.sitesFound >= f.sitesTotal
    : f.secret;
}

/** Os marcos que a partida já alcançou, entre os da paisagem. */
export const marcosMet = (f: FieldFacts, hasSecrets: boolean): MarcoId[] => marcosOf(hasSecrets).filter((id) => met(id, f));

/** Os nomes do tema que o texto dos marcos usa. */
export interface FieldNames {
  terrainNames: readonly string[];
  /** Nome da última era ("Cidade", "Novo Império"). */
  lastEra: string;
  /** Nome da maravilha do tema, se houver. */
  wonder?: string;
}

/** "Palmeiral de 20 peças num grupo só": uma linha, com o nome como o tema o escreve. */
export function marcoText(id: MarcoId, n: FieldNames): string {
  const g = MARCO_GROUP[id];
  if (g) return `${n.terrainNames[g.terrain] ?? 'Terreno'} de ${g.size} peças ${id === 'rio' ? 'num curso só' : 'num grupo só'}`;
  return id === 'era' ? `Chegar à última era: ${n.lastEra}`
    : id === 'maravilha' ? (n.wonder ? `Erguer a maravilha: ${n.wonder}` : 'Erguer a maravilha')
    : id === 'interacoes' ? 'Todas as interações na mesma partida'
    : id === 'sitios' ? 'Achar todos os sítios de uma partida'
    : 'Achar um segredo desta paisagem';
}

/** Os enfeites de cada paisagem, na ordem em que se liberam. */
export const REWARD_IDS = ['movel', 'moldura', 'cor'] as const;
export type RewardId = (typeof REWARD_IDS)[number];

/** Quantos marcos da paisagem cada enfeite pede: o último pede o caderno inteiro. */
export function rewardNeed(id: RewardId, total: number): number {
  return id === 'movel' ? Math.min(2, total) : id === 'moldura' ? Math.min(4, total) : total;
}

/** Os enfeites que `got` marcos de `total` já liberaram. */
export const rewardsFor = (got: number, total: number): RewardId[] => REWARD_IDS.filter((id) => total > 0 && got >= rewardNeed(id, total));

export const REWARD_NAME: Record<RewardId, string> = { movel: 'móvel do brasão', moldura: 'moldura da foto', cor: 'cor da casa' };

export type Fieldbook = Record<string, MarcoId[]>;

/** Lê o valor guardado contra listas fixas: tema desconhecido e marco desconhecido saem. Nunca lança. */
export function cleanFieldbook(raw: string | null, themeIds: readonly string[]): Fieldbook {
  const out: Fieldbook = {};
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    return out;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return out;
  for (const id of themeIds) {
    const list = (data as Record<string, unknown>)[id];
    if (!Array.isArray(list)) continue;
    const got = MARCO_IDS.filter((m) => list.includes(m));
    if (got.length) out[id] = got;
  }
  return out;
}

/** Os marcos da paisagem já no caderno, só os que ela tem (um segredo anotado não conta onde não há segredos). */
export function marcosGot(book: Fieldbook, themeId: string, hasSecrets: boolean): MarcoId[] {
  const have = book[themeId] ?? [];
  return marcosOf(hasSecrets).filter((id) => have.includes(id));
}

/**
 * Anota no caderno o que a partida alcançou. Devolve o caderno novo (o antigo não muda), os marcos que entraram
 * agora e os enfeites que eles liberaram. Sem novidade, `fresh` vem vazio e o caderno é o mesmo objeto.
 */
export function noteMarcos(book: Fieldbook, themeId: string, f: FieldFacts, hasSecrets: boolean): { book: Fieldbook; fresh: MarcoId[]; rewards: RewardId[] } {
  const before = marcosGot(book, themeId, hasSecrets);
  const fresh = marcosMet(f, hasSecrets).filter((id) => !before.includes(id));
  if (!fresh.length) return { book, fresh, rewards: [] };
  const total = marcosOf(hasSecrets).length;
  const now = MARCO_IDS.filter((id) => before.includes(id) || fresh.includes(id));
  const had = rewardsFor(before.length, total);
  return { book: { ...book, [themeId]: now }, fresh, rewards: rewardsFor(now.length, total).filter((r) => !had.includes(r)) };
}
