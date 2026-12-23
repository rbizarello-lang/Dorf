import { holanda } from './holanda';
import { egito } from './egito';
import { oriental } from './oriental';
import { brasil } from './brasil';
import { inverno } from './inverno';
import { chamonix } from './chamonix';
import { provenca } from './provenca';
import { novainglaterra } from './novainglaterra';
import { capadocia } from './capadocia';
import type { Theme } from './types';

export type * from './types';

// Os temas do jogo, um arquivo por tema (src/themes/<id>.ts). Tudo é dado: nenhum tema tem código
// próprio. O primeiro é o padrão (Holanda Dourada). A consolidação de 14 para 5 está em docs/TEMAS.md.
// A Guanabara saiu em 03/12/2026 (parecida demais com o Brasil Dourado, docs/TEMAS.md): o arquivo fica, fora do
// catálogo, porque o teste do mangue (tests/eggs.ts) o lê.
export const THEMES: Theme[] = [holanda, egito, oriental, brasil, inverno, chamonix, provenca, novainglaterra, capadocia];

/** `?paleta=base`: devolve a cada tema as cores de antes (`Theme.paletteBefore`), no próprio objeto. */
export const restorePalette = (themes: readonly Theme[]) => {
  for (const th of themes) if (th.paletteBefore) Object.assign(th, th.paletteBefore);
};

/** `?tom=base`: devolve a cor e a luz de antes (`Theme.tomBefore`). Vem antes de `restoreSnow` e de `restorePalette`. */
export function restoreTones(themes: Theme[]): void {
  for (const th of themes) if (th.tomBefore) Object.assign(th, th.tomBefore);
}

/** `?neve=base`: devolve a luz, os telhados e o chão de vila de antes (`Theme.neveBefore`). Vem antes de `restorePalette`, que também troca as casas. */
export const restoreSnow = (themes: readonly Theme[]) => {
  for (const th of themes) if (th.neveBefore) Object.assign(th, th.neveBefore);
};

/** `?bichos=base`: devolve as cores de antes dos bichos, marcos e soltos (`Theme.coresBefore`), em cópias, no próprio tema. */
export const restoreColors = (themes: readonly Theme[]) => {
  for (const th of themes) {
    const b = th.coresBefore;
    if (!b) continue;
    if (b.animals) th.animals = { ...th.animals, colors: b.animals };
    th.fauna = th.fauna?.map((f) => ({ ...f, colors: b.fauna?.[f.kind] ?? f.colors }));
    th.groundKits = th.groundKits?.map((g) => ({ ...g, colors: b.ground?.[g.kit] ?? g.colors }));
    const life = th.paddyFields?.life;
    if (b.racks && life?.racks) th.paddyFields = { ...th.paddyFields!, life: { ...life, racks: b.racks } };
    if (b.markTints === null) th.markTints = undefined;
  }
};

export const PERIOD_LABEL: Record<Theme['period'], string> = {
  antiguidade: 'Antiguidade',
  medieval: 'Séculos V a XV',
  moderna: 'Séculos XVI a XVIII',
  contemporanea: 'Séculos XIX a XXI',
  futuro: 'Futuro',
  fantasia: 'Fantasia',
};

export const PERIOD_ORDER: Theme['period'][] = ['antiguidade', 'medieval', 'moderna', 'contemporanea', 'futuro', 'fantasia'];

/**
 * Temas antigos que viraram outro: a fusão (o tema de origem some e o novo herda o recorde) e o id novo.
 * A migração de `?theme=`, do tema escolhido e dos recordes (src/themes/legacy.ts) lê daqui.
 */
export const MERGED_THEMES: Readonly<Record<string, string>> = {
  sakura: 'oriental',
  song: 'oriental',
  edo: 'oriental',
  cerrado: 'brasil',
  colonial: 'brasil',
  viking: 'inverno',
  guanabara: 'brasil',
};

/** O tema de um id vindo da URL ou do armazenamento: id atual, id fundido (vai para o novo) ou o padrão (vale, marte, toscana, oeste e andes saíram sem herdeiro). */
export const themeById = (id: string | null | undefined): Theme => {
  const key = typeof id === 'string' && Object.hasOwn(MERGED_THEMES, id) ? MERGED_THEMES[id] : id;
  return THEMES.find((t) => t.id === key) ?? THEMES[0];
};
