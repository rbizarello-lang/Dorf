// O julgamento do `?bench` (src/benchVerdict.ts): quando o tempo de GPU vale, a coluna Folga e a linha de resumo.
import assert from 'node:assert/strict';
import { benchSummary, gpuClockOk, slackOf } from '../src/benchVerdict';

// O iPhone de 24/12/2026: 130,8 ms de "GPU" a 50 qps. Os passes se sobrepõem, e quem julga é o FPS.
const iphone = { fps: 50, cpuMs: 4.1, gpuMs: 130.8, gpuP95Ms: 141.5 };
assert.equal(gpuClockOk(iphone), false);
assert.match(slackOf(iphone), /^quase /);
assert.match(slackOf({ ...iphone, fps: 60 }), /^cabe /);
assert.match(slackOf({ ...iphone, fps: 41.7 }), /^pesado /);

// A RTX 3060 (23/12/2026, 4K): o relógio vale e decide, como sempre.
const rtx = { fps: 60, cpuMs: 3, gpuMs: 13, gpuP95Ms: 14 };
assert.equal(gpuClockOk(rtx), true);
assert.equal(slackOf(rtx), 'no limite');
assert.equal(slackOf({ ...rtx, gpuMs: 7, gpuP95Ms: 8 }), 'folga');
// Placa lenta de verdade: 36 ms a 27 qps cabem no intervalo entre os quadros, então o número é honesto e pesa.
assert.equal(slackOf({ fps: 27, cpuMs: 3, gpuMs: 36, gpuP95Ms: 38 }), 'pesado');
// O ruído do medidor (até 50% acima do intervalo) não derruba o relógio.
assert.equal(gpuClockOk({ fps: 60, cpuMs: 3, gpuMs: 20, gpuP95Ms: 21 }), true);
// Sem medidor de GPU.
assert.match(slackOf({ fps: 60, cpuMs: 3, gpuMs: null, gpuP95Ms: null }), /^cabe \(sem medidor/);
assert.match(slackOf({ fps: 30, cpuMs: 3, gpuMs: null, gpuP95Ms: null }), /^pesado /);

assert.match(benchSummary([{ name: 'Clássico Alta', fps: 59.9, slack: 'folga' }]), /~60 Hz.*Clássico Alta\./);
const slow = benchSummary([{ name: 'Clássico Alta', fps: 50, slack: slackOf(iphone) }]);
assert.ok(slow.includes('Melhor FPS: 50') && !slow.includes('Hz') && slow.includes('nenhum nível'), slow);
console.log('bench-veredito: ok');
