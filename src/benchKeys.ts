// A série de medidas do `?bench=chaves` (src/bench.ts): a lista das chaves e o endereço de cada passo. Sem DOM, testado em Node.
/**
 * `?bench=chaves`: a mesma cena uma vez por chave de volta, cada uma numa página nova (as chaves são lidas na abertura), e no fim uma
 * tabela só. A primeira linha e a última são o padrão: se as duas não batem, a placa esquentou ou estava dividida, e a rodada não vale.
 * Só pela query (o jogo publicado no GitHub Pages a recebe; a prévia do Claude, que só recebe o hash, não tem a série).
 * Chave nova de mudança visual entra aqui e em `docs/propostas/otimizacao/ROTEIRO-RTX.md`.
 */
<<<<<<< HEAD
export const BENCH_KEYS: readonly string[] = ['', 'taau=0', 'longe=base', 'vilachao=base', 'falesia=base&quina=base', 'serra=base', 'macico=base', 'lago=base', 'nuvens=base', 'ar=base', 'foco=base', 'arte=base', 'vento=0&brisa=0', 'figuras=base', 'vida=base', 'vida=leva1', 'vida=leva2', 'vida=leva3', 'vida=leva4', 'trilho=base', 'bandeiras=base', 'plantas=base', 'vazio=base', 'lotes=talhoes', 'lotes=verdes', 'blocos=faixas', 'preparo=zoom', ''];
=======
export const BENCH_KEYS: readonly string[] = ['', 'taau=0', 'longe=base', 'vilachao=base', 'falesia=base&quina=base', 'serra=base', 'macico=base', 'lago=base', 'nuvens=base', 'ar=base', 'foco=base', 'arte=base', 'vento=0&brisa=0', 'figuras=base', 'vida=base', 'vida=leva1', 'vida=leva2', 'vida=leva3', 'vida=leva4', 'trilho=base', 'arrozal=plano', 'bandeiras=base', 'plantas=base', 'lotes=talhoes', 'lotes=verdes', 'blocos=faixas', 'preparo=zoom', ''];
>>>>>>> origin/main

/** O passo da série que esta página mede, pela URL (`passo`), dentro da lista. */
export function benchStep(params: URLSearchParams): number {
  const n = Number(params.get('passo') ?? 0);
  return Number.isInteger(n) && n > 0 && n < BENCH_KEYS.length ? n : 0;
}

/** O endereço do passo `i`: o mesmo da página, com as chaves dos outros passos fora e as dele dentro. */
export function benchStepUrl(href: string, i: number): string {
  const url = new URL(href);
  for (const part of BENCH_KEYS) for (const k of new URLSearchParams(part).keys()) url.searchParams.delete(k);
  // Uma chave no hash valeria em todos os passos. A série só existe pela query: várias das chaves não são lidas do hash.
  url.hash = '';
  for (const [k, v] of new URLSearchParams(BENCH_KEYS[i])) url.searchParams.set(k, v);
  url.searchParams.set('bench', 'chaves');
  url.searchParams.set('passo', String(i));
  return url.href;
}
