// Uso: node scripts/terracos/jardins/escala.mjs
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const cache = join(root, '.cache');
await mkdir(cache, { recursive: true });
const dir = await mkdtemp(join(cache, 'escala-jardins-'));
try {
  const file = join(dir, 'escala.mjs');
  // Reutiliza o oráculo de fundações também com as medidas desta edição.
  const input = process.argv.includes('--encostas') ? join(root, 'tests/foundations.ts') : fileURLToPath(new URL('./escala.ts', import.meta.url));
  const bundle = await rolldown({ input, platform: 'node' });
  try {
    await bundle.write({
      file, format: 'esm',
      banner: 'globalThis.window = { location: { search: "?jardins=vivos" } }; globalThis.matchMedia = () => ({ matches: false });',
    });
  } finally {
    await bundle.close();
  }
  const result = spawnSync(process.execPath, [file], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  await rm(dir, { recursive: true });
}
