// O perfil é comum à cena, à pilha e às geometrias em cache. Só é escolhido na abertura.
export function readBoardClarity(params: URLSearchParams | null) {
  function pickQ<T extends string>(key: string, allowed: readonly T[]): T | undefined {
    const value = params?.get(key);
    return allowed.find(item => item === value);
  }
  const blocks = pickQ('blocos', ['faixas', 'justos']);
  const lots = pickQ('lotes', ['verdes', 'talhoes']);
  return {
    boardClarity: !!pickQ('mesa', ['clara']),
    tileBounds: blocks === 'faixas',
    tightBounds: !!blocks,
    gardenStudy: !!pickQ('jardins', ['vivos']),
    herdStudy: !!pickQ('rebanho', ['estudo']),
    efficientWater: !!pickQ('agua', ['indexada']),
    warmZoom: !!pickQ('preparo', ['zoom']),
    greenLots: lots === 'verdes',
    fieldLots: !!lots,
  };
}

const desktop = typeof window !== 'undefined' && typeof matchMedia === 'function' && !matchMedia('(pointer:coarse)').matches;
export const { boardClarity, tileBounds, tightBounds, gardenStudy, herdStudy, efficientWater, warmZoom, greenLots, fieldLots } =
  readBoardClarity(desktop ? new URLSearchParams(window.location.search) : null);
