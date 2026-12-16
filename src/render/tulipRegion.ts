// O lote central maior evita fragmentar as primeiras jogadas. Fora dele, uma faixa de dez
// casas por eixo aproxima o recorte da área ocupada pelas tulipas sem separar as fileiras.
export function tulipRegion(v: number) {
  if (v >= -7 && v < 7) return 0;
  return v < 0 ? Math.floor((v + 7) / 10) : 1 + Math.floor((v - 7) / 10);
}

// A cobertura esparsa acompanha o eixo q em faixas. Cortar também em r
// multiplicaria chamadas para desenhar poucas plantas por lote.
export function meadowRegion(v: number) {
  if (v >= -9 && v < 9) return 0;
  return v < 0 ? Math.floor((v + 9) / 22) : 1 + Math.floor((v - 9) / 22);
}

export function plantLot(key: string, varieties: number) {
  // O índice controla a transição da metade fina e a pintura dos arbustos.
  // Para esses kits só estreitamos os limites do lote existente.
  const fine = key.endsWith('~');
  const base = fine ? key.slice(0, -1) : key;
  if (base === 'bush') return 'bounds';
  if (base === 'grass' || base === 'flower' || base === 'reed') return fine ? 'bounds' : 'strip';
  if (base.startsWith('crop:') && base !== 'crop:icefield') {
    if (fine) return 'bounds';
    // Cada espécie abre uma chamada por talhão. Reservamos a grade dupla
    // para monoculturas e para as tulipas adultas já recortadas em Campos.
    return base === 'crop:tulip' || (varieties === 1 && !base.endsWith('-shoot')) ? 'field' : 'strip';
  }
  return null;
}
