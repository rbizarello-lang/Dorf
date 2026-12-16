// Ensaio de mesa. A edição publicada, o toque e os testes em Node mantêm os padrões.
const desktop = typeof window !== 'undefined' && typeof matchMedia === 'function' && !matchMedia('(pointer:coarse)').matches;
const params = desktop ? new URLSearchParams(window.location.search) : null;
export const boardClarity = params?.get('mesa') === 'clara';
export const tileBounds = params?.get('blocos') === 'faixas';
export const tightBounds = tileBounds || params?.get('blocos') === 'justos';
export const gardenStudy = params?.get('jardins') === 'vivos';
export const efficientWater = params?.get('agua') === 'indexada';
export const warmZoom = params?.get('preparo') === 'zoom';
export const greenLots = params?.get('lotes') === 'verdes';
export const fieldLots = greenLots || params?.get('lotes') === 'talhoes';
