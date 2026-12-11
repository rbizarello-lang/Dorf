// `npm test`: empacota e roda todos os testes de `tests/` que entram no check, vários ao mesmo tempo.
// Cada teste é um processo do Node à parte (como antes); a saída de cada um sai inteira, na ordem da lista, e o
// comando falha se qualquer um falhar. Em série a suíte levava 3 min 37 s. O `logic` sozinho levava 2 min: ele reparte as
// próprias partidas em processos filhos (`LOGIC_JOBS`, ver o fim de tests/logic.ts) e os outros testes rodam ao lado.
// `foundations`, `village-terraces`, `inner-bays` e `village-access` existiam em tests/ sem entrar no check; ao lado do `logic` não custam tempo.
// Uso: npm test                  (todos)
//      npm test -- hills living  (só esses)
//      TEST_JOBS=1 npm test      (um de cada vez, na ordem)
import { spawn } from 'node:child_process';
import os from 'node:os';

// [arquivo em tests/, argumentos]. O mais demorado vem primeiro para começar já.
const ALL = [
  ['logic', '600'],
  ['hills', '12'],
  ['foundations'],
  ['terrain'],
  ['living', '12'],
  ['synthetic'],
  ['terra-bancada', '16'],
  ['terra-view', '8'],
  ['entrepostos'],
  ['relief'],
  ['ranges'],
  ['range-layer'],
  ['prop-layer'],
  ['village-terraces'],
  ['inner-bays'],
  ['village-access'],
  ['fluidroute'],
  ['vbuf'],
  ['flora'],
  ['crop-far'],
  ['modelos'],
  ['ground-mesh'],
  ['falls'],
  ['water-seams'],
  ['cordada'],
  ['tile-relief'],
  ['centro-praca', '4'],
  ['wonder-span', '40'],
  ['details'],
  ['luzes'],
  ['aves'],
  ['eggs'],
  ['video'],
  ['legibility'],
  ['storage'],
  ['themes'],
  ['record'],
  ['hud-text'],
];

const only = process.argv.slice(2);
const unknown = only.filter((n) => !ALL.some(([name]) => name === n));
if (unknown.length) {
  console.error(`Teste desconhecido: ${unknown.join(', ')}. Os que existem: ${ALL.map(([n]) => n).join(', ')}`);
  process.exit(2);
}
const list = only.length ? ALL.filter(([n]) => only.includes(n)) : ALL;
const jobs = Math.max(1, Number(process.env.TEST_JOBS) || Math.min(4, os.availableParallelism()));

function run(cmd, args) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const out = [];
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => out.push(d));
    child.on('error', (e) => resolve({ code: 1, out: String(e) }));
    child.on('close', (code) => resolve({ code: code ?? 1, out: Buffer.concat(out).toString() }));
  });
}

async function one([name, ...args]) {
  const t0 = Date.now();
  const file = `.cache/${name}.mjs`;
  const bundle = await run('npx', ['rolldown', `tests/${name}.ts`, '--file', file, '--format', 'esm', '--platform', 'node', '--logLevel', 'silent']);
  const res = bundle.code ? bundle : await run(process.execPath, [file, ...args]);
  return { name, code: res.code, out: res.out, s: (Date.now() - t0) / 1000 };
}

const t0 = Date.now();
const results = new Array(list.length);
let next = 0, shown = 0;
// Mostra o que já terminou sem furar a ordem da lista.
const flush = () => {
  for (; shown < list.length && results[shown]; shown++) {
    const r = results[shown];
    console.log(`\n=== ${r.name} (${r.s.toFixed(1)} s)${r.code ? ' FALHOU' : ''}`);
    process.stdout.write(r.out.endsWith('\n') ? r.out : r.out + '\n');
  }
};
await Promise.all(
  Array.from({ length: Math.min(jobs, list.length) }, async () => {
    while (next < list.length) {
      const i = next++;
      results[i] = await one(list[i]);
      flush();
    }
  }),
);
const failed = results.filter((r) => r.code);
console.log(`\n${list.length} ${list.length === 1 ? 'teste' : 'testes'} em ${((Date.now() - t0) / 1000).toFixed(0)} s (${jobs} ao mesmo tempo): ${failed.length ? `FALHARAM ${failed.map((r) => r.name).join(', ')}` : 'todos passaram'}`);
process.exit(failed.length ? 1 : 0);
