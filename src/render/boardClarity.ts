// O perfil é comum à cena, à pilha e às geometrias em cache. Só é escolhido na abertura.
// `params` nulo é o toque (ou o Node): nada daqui liga. No computador, a água indexada e o recorte justo dos blocos são o padrão desde
// 21/12/2026 (escolha do Roger, docs/propostas/ensaios-tabuleiro/RELATORIO.md) e voltam ao de antes com `agua=base` e `blocos=base`.
export function readBoardClarity(params: URLSearchParams | null) {
  function pickQ<T extends string>(key: string, allowed: readonly T[]): T | undefined {
    const value = params?.get(key);
    return allowed.find(item => item === value);
  }
  const blocks = pickQ('blocos', ['base', 'faixas']);
  const lots = pickQ('lotes', ['verdes', 'talhoes']);
  return {
    boardClarity: !!pickQ('mesa', ['clara']),
    tileBounds: blocks === 'faixas',
    tightBounds: !!params && blocks !== 'base',
    gardenStudy: !!pickQ('jardins', ['vivos']),
    herdBase: !!pickQ('rebanho', ['base']),
    newFigures: !!pickQ('figuras', ['novo']),
    atmosphereStudy: !!pickQ('ambiente', ['novo']),
    foliageStudy: !!pickQ('folhagem', ['nova']),
    efficientWater: !!params && !pickQ('agua', ['base']),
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
const dairyHerd = desktop && !profile.herdBase;
export const { atmosphereStudy, foliageStudy, newFigures } = profile;
export function herdModel(animals: { kind: string; coat?: string }) {
  if (dairyHerd && animals.coat === 'friesian') return 'cow';
  if (newFigures && (animals.kind === 'sheep' || animals.kind === 'goat')) return animals.kind;
  return undefined;
}
