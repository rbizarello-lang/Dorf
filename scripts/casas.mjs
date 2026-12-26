// Prancha das casas da rua no Blender (`Theme.streetHouses`, `src/render/kits/casas*.ts`): monta as formas de um tema numa era e as
// desenha com o Cycles, para conferir o modelo antes de abrir o jogo.
//
// Uso: node scripts/casas.mjs <tema> <era 0-3> <saida.png> [casas, por índice: 0,2] [costas]
//      BLENDER=<executável> (padrão `blender`) ou BPY=<python com o módulo bpy>
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pkg from 'rolldown/package.json' with { type: 'json' };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), CACHE = path.join(ROOT, '.cache');
const [theme = 'holanda', era = '1', out = '.cache/casas.png', ...rest] = process.argv.slice(2);
const only = rest.find((a) => /^[\d,]+$/.test(a))?.split(',').map(Number) ?? null;
fs.mkdirSync(CACHE, { recursive: true });
const tmp = path.join(CACHE, `casas-${process.pid}`), entry = `${tmp}.ts`, bundle = `${tmp}.mjs`, json = `${tmp}.json`;
process.on('exit', () => [entry, bundle, json].forEach((f) => fs.rmSync(f, { force: true })));
fs.writeFileSync(
  entry,
  `import { finish } from '../src/render/slices';
import { STREET_HOUSES } from '../src/render/kits/casasDaRua';
import { housesAtEra } from '../src/themes/progress';
import { themeById } from '../src/themes/themes';
const theme = themeById(${JSON.stringify(theme)}), only: number[] | null = ${JSON.stringify(only)};
if (theme.id !== ${JSON.stringify(theme)} || !theme.streetHouses) throw new Error('tema sem casas da rua: ${theme.replace(/[^\w-]/g, '')}');
const lot = (g: any, tinta: string) => ({ pos: [...g.attributes.position.array], cor: [...g.attributes.color.array], tint: [...g.attributes.tint.array], tinta });
process.stdout.write(JSON.stringify(housesAtEra(theme, ${Number(era)}).flatMap((k, i) => {
  const job = (!only || only.includes(i)) && STREET_HOUSES[theme.streetHouses!](k, theme.window), g = job && finish(job);
  return g ? [{ id: i + ' ' + k.body + ' ' + k.roof, wall: lot(g.wall, k.walls[0]), roof: lot(g.roof, k.roofs[0]) }] : [];
})));
`,
);
const cli = fileURLToPath(new URL(pkg.bin.rolldown, import.meta.resolve('rolldown/package.json')));
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', ...opts });
  if (r.error) throw r.error;
  if (r.status) process.exit(r.status);
  return r;
};
run(process.execPath, [cli, entry, '--file', bundle, '--format', 'esm', '--platform', 'node', '--logLevel', 'silent']);
fs.writeFileSync(json, run(process.execPath, [bundle], { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 30 }).stdout);
const script = path.join(ROOT, 'scripts/blender/casas.py'), args = [json, path.resolve(out), ...(rest.includes('costas') ? ['costas'] : [])];
if (process.env.BPY) run(process.env.BPY, [script, ...args]);
else run(process.env.BLENDER ?? 'blender', ['-b', '--factory-startup', '--python-exit-code', '1', '-P', script, '--', ...args]);
console.log(`ok: ${out}`);
