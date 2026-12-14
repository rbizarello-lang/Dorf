// Ensaio de mesa. A edição publicada, o toque e os testes em Node mantêm os padrões.
const desktop = typeof window !== 'undefined' && typeof matchMedia === 'function' && !matchMedia('(pointer:coarse)').matches;
const params = desktop ? new URLSearchParams(window.location.search) : null;
export const boardClarity = params?.get('mesa') === 'clara';
export const tightBounds = params?.get('blocos') === 'justos';
