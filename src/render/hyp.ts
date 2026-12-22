/**
 * Comprimento de (x, y). O `Math.hypot` do V8 compensa arredondamento e estouro para qualquer número de argumentos e custa várias
 * vezes mais; a montagem de uma peça o chamava dezenas de milhares de vezes. Só no render: o `src/core` fica com o `Math.hypot`,
 * porque o último bit pode diferir e o replay não pode mudar.
 */
export const hyp = (x: number, y: number) => Math.sqrt(x * x + y * y);
