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
    herdBase: !!pickQ('rebanho', ['base']),
    efficientWater: !!pickQ('agua', ['indexada']),
    warmZoom: !!pickQ('preparo', ['zoom']),
    greenLots: lots === 'verdes',
    fieldLots: !!lots,
  };
}

const desktop = typeof window !== 'undefined' && typeof matchMedia === 'function' && !matchMedia('(pointer:coarse)').matches;
const params = desktop ? new URLSearchParams(window.location.search) : null;
const profile = readBoardClarity(params);
export const { boardClarity, tileBounds, tightBounds, gardenStudy, efficientWater, warmZoom, greenLots, fieldLots } = profile;
// A versão anterior continua disponível para comparação. No toque nada muda.
export const dairyHerd = desktop && !profile.herdBase;
