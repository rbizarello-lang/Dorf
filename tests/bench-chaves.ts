// A série `?bench=chaves` (src/benchKeys.ts): cada passo mede uma chave só, e nenhuma chave de um passo sobra no seguinte.
import assert from 'node:assert/strict';
import { BENCH_KEYS, benchStep, benchStepUrl } from '../src/benchKeys';

const HOME = 'https://exemplo.test/Dorf/';
const all = new Set(BENCH_KEYS.flatMap((p) => [...new URLSearchParams(p).keys()]));
assert.ok(BENCH_KEYS[0] === '' && BENCH_KEYS.at(-1) === '', 'a série começa e termina no padrão (a repetição mostra se a placa mudou no meio)');
const middle = BENCH_KEYS.slice(1, -1);
assert.ok(middle.every((p) => p !== '') && new Set(middle).size === middle.length, 'passo repetido ou vazio no meio da série');

// Anda a série inteira pelo endereço, como o jogo faz, partindo de uma query limpa e de outra que já traz chaves, na query e no hash.
for (const start of [`${HOME}?bench=chaves&benchlevel=ultra&theme=novainglaterra`, `${HOME}?bench=chaves&benchlevel=ultra&theme=novainglaterra&longe=base#taau=0`]) {
  let href = start;
  for (let i = 0; i < BENCH_KEYS.length; i++) {
    href = benchStepUrl(href, i);
    const url = new URL(href), q = url.searchParams;
    assert.equal(url.hash, '', 'o hash ficou no endereço');
    assert.equal(benchStep(q), i, 'o endereço não diz o passo');
    assert.deepEqual([q.get('bench'), q.get('benchlevel'), q.get('theme')], ['chaves', 'ultra', 'novainglaterra'], 'a série perdeu um parâmetro da entrada');
    const on = [...q].filter(([k]) => all.has(k)).map(([k, v]) => `${k}=${v}`).sort().join('&');
    assert.equal(on, BENCH_KEYS[i].split('&').sort().join('&'), `passo ${i}: chaves erradas no endereço`);
    // O jogo recarrega enquanto o endereço não é o do passo: aplicar de novo não pode mudar nada, senão ele recarrega para sempre.
    assert.equal(benchStepUrl(href, i), href, `passo ${i}: o endereço não é estável`);
  }
}
for (const bad of ['', '-1', '1.5', 'x', '99', '1e9']) assert.equal(benchStep(new URLSearchParams({ passo: bad })), 0, `passo inválido aceito: ${bad}`);
console.log(`bench-chaves: ok (${BENCH_KEYS.length} passos)`);
