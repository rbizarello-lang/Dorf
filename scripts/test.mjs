// `npm test`: empacota e roda todos os testes de `tests/` que entram no check, vários ao mesmo tempo.
// Cada teste é um processo do Node à parte (como antes); a saída de cada um sai inteira, na ordem da lista, e o
// comando falha se qualquer um falhar. Em série a suíte levava 3 min 37 s. O `logic` sozinho levava 2 min: ele reparte as
// próprias partidas em processos filhos (`LOGIC_JOBS`, ver o fim de tests/logic.ts) e os outros testes rodam ao lado.
// `foundations`, `village-terraces`, `inner-bays` e `village-access` existiam em tests/ sem entrar no check; ao lado do `logic` não custam tempo.
// `soft-hills` (o oráculo do relevo suave, o padrão de todos os modos) também ficou de fora até a auditoria de 07/12/2026 (ponto 6),
// e com isso um aviso dele deixou de valer sem ninguém ver. Para não acontecer de novo, a suíte falha quando um arquivo de tests/ não
// está em `ALL` nem em `OUTSIDE`.
// Uso: npm test                  (todos)
//      npm test -- hills living  (só esses)
//      TEST_JOBS=1 npm test      (um de cada vez, na ordem)
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pkg from 'rolldown/package.json' with { type: 'json' };
import { readdirSync } from 'node:fs';
import os from 'node:os';

// [arquivo em tests/, argumentos]. O mais demorado vem primeiro para começar já.
const ALL = [
  ['logic', '600'],
  ['hills', '12'],
  ['place-notes'],
  ['soft-hills', '10'],
  ['foundations'],
  ['jardins'],
  ['clouds'],
  ['balloon'],
  ['terrain'],
  ['living', '12'],
  ['obras'],
  ['obras-via'],
  ['obras-longas'],
  ['railway'],
  ['bandeiras'],
  ['arrozal-steps'],
  ['village-core', '12'],
  ['village-mark', '40'],
  ['niveis'],
  ['village-quality'],
  ['moinho-dagua'],
  ['pastos'],
  ['house-lod'],
  ['parada-portal'],
  ['synthetic'],
  ['terra-bancada', '16'],
  ['terra-view', '8'],
  ['entrepostos'],
  ['relief'],
  ['ramp-seam'],
  ['serra'],
  ['ranges'],
  ['range-layer'],
  ['prop-layer'],
  ['village-terraces'],
  ['inner-bays'],
  ['arte'],
  ['clima-ar'],
  ['solo'],
  ['rastros'],
  ['island-focus'],
  ['village-access'],
  ['tuff-arch'],
  ['tuff-courts'],
  ['matematica'],
  ['hillside-street'],
  ['lavender-seams'],
  ['churchyard'],
  ['alpine-village'],
  ['village-entrances'],
  ['fluidroute'],
  ['vbuf'],
  ['keep-programs'],
  ['orphan-builds'], ['warm-kits'],
  ['flora'],
  ['figuras'],
  ['town'],
  // O rebanho em festa num mapa pequeno, em sorteios que já deram defeito: bicho parado dentro da pedra, pastor que se arrasta à espera de quem já está no lugar e bicho que anda sem se aproximar.
  ['town', 'novainglaterra', '3'],
  ['town', 'novainglaterra', '11'],
  ['town', 'provenca', '1'],
  ['town', 'provenca', '5'],
  ['town-day'],
  ['town-trade'],
  ['town-parade'],
  // Um tema por parte: a désalpe dos Alpes, a transumância da Provença e os perus da Nova Inglaterra.
  ['town-fete', 'chamonix'],
  ['town-fete', 'provenca'],
  ['town-fete', 'novainglaterra'],
  ['town-gait'],
  ['ronda'],
  ['street'],
  ['street-houses'],
  ['sombra-contorno'],
  ['street-figures'],
  ['andar'],
  ['cachorro'],
  ['street-things'],
  ['street-trees'],
  ['slices'],
  ['turning'],
  // Um tema por parte: a tropa do Brasil e a caravana da Capadócia.
  ['town-drove', 'brasil'],
  ['town-drove', 'capadocia'],
  ['town-drove', 'oriental'],
  ['town-drove', 'inverno'],
  ['kit-keys'],
  ['crop-far'],
  ['seara'],
  ['chao-lavoura'],
  ['pe-de-arvore'],
  ['camera-rest'],
  ['landing'],
  ['upscale'],
  ['life-upload'],
  ['life-ground'],
  ['bench-chaves'],
  ['zoom-standby'],
  ['pile-fit'],
  ['view-lots'],
  ['marcos'],
  ['ground-mesh'],
  ['undo-ground'],
  ['falls'],
  ['roads'],
  ['water-seams'],
  ['agua-continua'],
  ['celeiro-fruta'],
  ['celeiro-lugar'],
  ['escala-casas'],
  ['cordada'],
  // Em partes que não dependem uma da outra: inteiro ele levava 3 min.
  ['tile-relief', 'temas0'],
  ['tile-relief', 'temas1'],
  ['tile-relief', 'temas2'],
  ['tile-relief', 'classico'],
  ['tile-relief', 'degraus'],
  ['centro-praca', '4'],
  ['wonder-span', '40'],
  ['details'],
  ['luzes'],
  ['terminus'],
  ['paiois'],
  ['epoca'],
  ['sitios'],
  ['aves'],
  ['ritmo'],
  ['passagem'],
  ['eggs'],
  ['video'],
  ['legibility'],
  ['storage'],
  ['mesa'],
  ['perceptual'],
  ['save'],
  ['themes'],
  ['record'],
  ['hud-text'],
  ['scenes'],
  ['clareza'],
  ['crop-kin'],
  ['level-moment'],
  ['quadro-fim'],
  ['phone'],
  ['bench-veredito'],
  ['gesture'],
  ['side-wheel'],
  ['mouse'],
  ['audio-graph'],
  ['fontes'],
  ['inks'],
  ['agents'],
];

// Os arquivos de tests/ que ficam fora do check, cada um com o porquê. Arquivo novo em tests/ entra em `ALL` ou aqui.
const OUTSIDE = {
  balance: 'painel de equilíbrio (npm run balance): leva minutos',
  'regras-lab': 'laboratório de regras (npm run regras): mede, não confere',
  cpu: 'mede o tempo de CPU de buildTile (npm run cpu)',
  'hills-cost': 'mede o custo das Encostas (npm run hills:custo)',
  'terra-perf': 'mede a Terra contínua com 300 peças (npm run terra:perf)',
  'terra-risco': 'riscos da Terra na bancada (npm run terra:risco)',
  'river-seams': 'roda no navegador (node scripts/river-seams.mjs)',
  'tulip-seams': 'roda no navegador (node scripts/river-seams.mjs --tulipas)',
  atributo: 'módulo de vários testes: lê um atributo de forma intercalada',
  'freight-geometry': 'módulo do `entrepostos`, que o importa e o roda',
};
const files = readdirSync(new URL('../tests/', import.meta.url)).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3));
const orphans = files.filter((f) => !ALL.some(([n]) => n === f) && !Object.hasOwn(OUTSIDE, f));
const stale = [...ALL.map(([n]) => n), ...Object.keys(OUTSIDE)].filter((n) => !files.includes(n));
if (orphans.length || stale.length) {
  if (orphans.length) console.error(`Arquivo de tests/ fora da lista: ${orphans.join(', ')}. Ponha em ALL (scripts/test.mjs) ou em OUTSIDE, com o porquê.`);
  if (stale.length) console.error(`Na lista de scripts/test.mjs sem arquivo em tests/: ${stale.join(', ')}.`);
  process.exit(2);
}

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
  const file = `.cache/${[name, ...args].join('-')}.mjs`;
  // No Windows o npx é um arquivo .cmd. Chamar o executável local pelo Node dispensa o shell nos dois sistemas.
  const cli = fileURLToPath(new URL(pkg.bin.rolldown, import.meta.resolve('rolldown/package.json')));
  const bundle = await run(process.execPath, [cli, `tests/${name}.ts`, '--file', file, '--format', 'esm', '--platform', 'node', '--logLevel', 'silent']);
  const res = bundle.code ? bundle : await run(process.execPath, [file, ...args]);
  return { name: ALL.filter(([n]) => n === name).length > 1 ? `${name} ${args.join(' ')}` : name, code: res.code, out: res.out, s: (Date.now() - t0) / 1000 };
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
