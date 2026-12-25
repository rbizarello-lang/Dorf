// Arquitetura que muda com a era (proposta 2 do docs/IDEIAS_AOE.md): transforma dado em dado.
// A vila começa de taipa e palha, chega ao tema como ele é na segunda era, ganha acabamento e
// sobrados na terceira e flâmulas e janelas mais acesas na última. Só a forma e o tom mudam:
// o número de tipos de casa e os pesos ficam, então cada peça continua com as casas nos mesmos
// lugares e com as mesmas cores sorteadas (invariante 3), e a troca não reconstrói o mapa.

import type { BodyStyle, HouseKind, RoofStyle, Theme, TrimStyle } from './types';

/** Telhados trabalhados que, na primeira era, ainda são de palha (ou o `early.roof` do tema). Os outros já são do lugar. */
const EARLY_THATCH = new Set<RoofStyle>(['gable', 'hip', 'stepgable', 'bell', 'neck', 'spout', 'colonial', 'kirizuma', 'irimoya', 'canal4', 'cape', 'grega', 'saltbox', 'federal']);
/** Telhados que cabem num sobrado (palha, grama, cone e cúpula não). */
const TALL_ROOFS = new Set<RoofStyle>(['gable', 'hip', 'flat', 'stepgable', 'bell', 'neck', 'spout', 'pagoda', 'steep', 'cross', 'colonial', 'chalet', 'lajes', 'canal', 'canal4', 'terraco', 'kirizuma', 'irimoya', 'cape', 'grega', 'saltbox', 'federal']);
/** Parede de taipa: o tom multiplica a cor sorteada da parede. */
const ADOBE = '#e6d6b6';

/**
 * O sobrado que sobe na terceira era, pelo acabamento do tema: a torre estreita de três andares é a casa de
 * enxaimel (e a machiya); o casario caiado, o adobe pintado e a casa de tábuas sobem para o sobrado largo de dois.
 * Antes, todo tema sem `caiado` virava a mesma torre de enxaimel. A casa baixa de tijolo sobe para a casa larga de dois
 * andares com o beiral para a rua: a estreita e alta já é a casa de canal do tema, e na fileira a larga não abre fresta.
 */
const RISE: Record<TrimStyle, BodyStyle> = { laft: 'sobrado', enxaimel: 'tall', koshi: 'tall', tijolo: 'sobrado', caiado: 'sobrado', faixa: 'sobrado', tabuado: 'sobrado', chale: 'sobrado', esgrafito: 'sobrado', pedra: 'sobrado', batente: 'sobrado', rotula: 'sobrado', machiya: 'sobrado', persiana: 'sobrado', ianque: 'sobrado', troncos: 'sobrado' };

/** O acabamento do tema: o da primeira casa que tem `trim` (o tema sem nenhum fica no enxaimel). */
const themeTrim = (theme: Theme): TrimStyle => theme.houses.find((k) => k.trim)?.trimStyle ?? 'enxaimel';

/** O tipo de casa que vira sobrado na terceira era: o mais raro dos que cabem num sobrado. */
function risingKind(houses: HouseKind[]) {
  let best = -1;
  houses.forEach((k, i) => {
    if (k.minor || k.weight > 0.35 || k.body === 'tall' || k.body === 'sobrado' || k.body === 'round' || !TALL_ROOFS.has(k.roof)) return;
    if (best < 0 || k.weight < houses[best].weight) best = i;
  });
  return best;
}

/** As casas do tema numa era (0 a 3). */
export function housesAtEra(theme: Theme, era: number): HouseKind[] {
  // Sem eras de casa, a vila só cresce em número; com `early`, a primeira era ainda é a do tema (a cabana do começo).
  if (theme.eraHouses === false && (era > 0 || !theme.early)) return theme.houses;
  // O telhado do tipo na era: o dele, ou o de antes de ele existir (`roofAt`, a empena pela época).
  const roofOf = (k: HouseKind) => k.roofAt?.[Math.min(3, era) as 1 | 2 | 3] ?? k.roof;
  // O acabamento pela época (`trimAt`): a casa de troncos antes da tábua pintada, por exemplo.
  const trimOf = (k: HouseKind) => k.trimAt?.[Math.min(3, era) as 1 | 2 | 3] ?? k.trimStyle;
  if (era === 1) return theme.houses.some((k) => k.roofAt?.[1] || k.trimAt?.[1]) ? theme.houses.map((k) => ({ ...k, roof: roofOf(k), trimStyle: trimOf(k) })) : theme.houses;
  if (era <= 0) {
    // A primeira era é a taipa e palha de todos ou a do tema (`Theme.early`: a casa de tábua e junco, por exemplo).
    const e = theme.early;
    return theme.houses.map((k) => ({
      ...k,
      body: k.body === 'tall' || k.body === 'sobrado' ? 'cottage' : k.body,
      // Com a primeira era do tema, a empena íngreme (a casa alta que ainda não existe) também vira o telhado dela.
      roof: EARLY_THATCH.has(k.roof) || (e?.roof && k.roof === 'steep') ? e?.roof ?? 'thatch' : k.roof,
      trim: e?.trim,
      trimStyle: e?.trimStyle ?? k.trimStyle,
      tone: e?.tone ?? ADOBE,
      // A base de alvenaria vem depois: a primeira casa é de um material só.
      base: undefined,
      scale: e?.scale ?? 0.85,
    }));
  }
  const rise = risingKind(theme.houses);
  const style = themeTrim(theme);
  return theme.houses.map((k, i) => {
    // A casa que ganha acabamento na segunda era o ganha no estilo do tema (o adobe do Egito não vira enxaimel azul).
    const trimStyle = trimOf(k) ?? style;
    const body = i === rise ? RISE[trimStyle] : k.body;
    const out: HouseKind = { ...k, body, roof: roofOf(k), trim: k.trim ?? theme.landmarkColors[2], trimStyle };
    if (era >= 3) {
      out.bright = 1.5;
      const tall = body === 'tall' || body === 'sobrado', { flag } = theme;
      if (tall && flag?.roof === 'pano') (out.pennant = flag.field), (out.flag = flag);
      else if (tall && flag) out.vane = flag.roof === 'grimpa';
      else if (tall && theme.pennants !== false) out.pennant = theme.ui.accent;
    }
    return out;
  });
}
