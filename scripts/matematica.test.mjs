import assert from 'node:assert/strict';
import { parseSync } from 'rolldown/utils';
import { atalhos } from './matematica-plugin.mjs';

const shrink = code => atalhos(code, parseSync('jogo.js', code).program);
const source = 'const texto="ação 🌱 Math.max()";export const f=x=>Math.max(Math.sin(x),Math.abs(x))+Math.random()+x.Math.sin(x)+Math.PI*x.Math.PI+Math.PI.toFixed(2)';
const packed = shrink(source);
assert.notEqual(packed, source);
const sep = packed.indexOf(';');
const entries = packed.slice('const '.length, sep).split(',').map(pair => [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)]);
assert.deepEqual(entries.map(e => e[1]).sort(), ['()=>Math.random()', 'Math.PI', 'Math.abs', 'Math.max', 'Math.sin']);
let unpacked = packed.slice(sep + 1);
for (const [alias, name] of entries) unpacked = name.startsWith('()=>') ? unpacked.replaceAll(alias + '()', 'Math.random()') : unpacked.replaceAll(alias, name);
assert.equal(unpacked, source);

// Função que vira texto de um worker tem de rodar sozinha, sem os apelidos do módulo; o resto do módulo continua encurtado.
// O apelido do sorteio chama `Math.random` na hora: quem o troca depois de o módulo carregar continua valendo.
const roll = new Function(shrink('const f=()=>Math.random()') + ';return f')();
const random = Math.random;
Math.random = () => 0.25;
assert.equal(roll(), 0.25);
Math.random = random;

for (const decl of ['function onda(a){return Math.sin(a)+Math.PI}', 'const onda=a=>{return Math.sin(a)+Math.PI}', 'const onda=function(a){return Math.sin(a)+Math.PI}']) {
  const out = shrink(decl + ';const resto=b=>Math.cos(b);export const texto=`const f=${onda.toString()}`');
  assert.ok(out.includes(decl), decl);
  assert.ok(!out.includes('resto=b=>Math.cos'), decl);
}

for (const expr of [
  'const Math = globalThis.Math',
  'const f = Math => Math.sin(1)',
  'const f = ({a: Math}) => Math.sin(1)',
  'function f(...Math) {}',
  'try {} catch (Math) {}',
  'import Math from "local"',
  'const M$a = 42',
  'Math.sin = () => 42',
  'Math.PI = 3',
  'Math.PI++',
  'Object.assign(Math, x)',
  'for (Math of xs) {}',
]) {
  const code = expr + ';Math.sin(1)';
  assert.equal(shrink(code), code, expr);
}
console.log('Atalhos matemáticos, reexpansão e conflitos de nomes OK');
