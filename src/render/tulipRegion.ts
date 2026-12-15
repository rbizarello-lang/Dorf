// O lote central maior evita fragmentar as primeiras jogadas. Fora dele, uma faixa de dez
// casas por eixo aproxima o recorte da área ocupada pelas tulipas sem separar as fileiras.
export function tulipRegion(v: number) {
  if (v >= -7 && v < 7) return 0;
  return v < 0 ? Math.floor((v + 7) / 10) : 1 + Math.floor((v - 7) / 10);
}
