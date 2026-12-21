// Conferência dos marcos da A7: o porte em TypeScript (`src/render/kits/marcos*.ts`) contra o que o Blender 5.2.2 gera a partir dos
// scripts do ateliê (`scripts/blender/marcos.py` e `paisagens.py`), e a gravação do que o porte não refaz sozinho (`marcos.data.ts`).
//
// Uso: node scripts/marcos.mjs despeja         roda scripts/blender/despejo.py no Blender (BLENDER=<executável>, padrão `blender`) ou
//                                              num Python com o módulo bpy 5.2.2 (BPY=<python>); grava .cache/marcos-a7/despejo/
//      node scripts/marcos.mjs confere [ids]   compara polígono a polígono (vértices, faces, cores) e triângulo a triângulo
//      node scripts/marcos.mjs grava           confere tudo e regrava src/render/kits/marcos.data.ts (polígonos virados)
// Os arquivos do Blender (.blend, .glb, despejo) ficam fora do repositório; o gerado guarda os sha256 dos scripts de origem.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pkg from 'rolldown/package.json' with { type: 'json' };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DUMP = path.join(ROOT, '.cache/marcos-a7/despejo');
const OUT = path.join(ROOT, 'src/render/kits/marcos.data.ts');
const [cmd = 'confere', ...ids] = process.argv.slice(2);

if (cmd === 'despeja') {
  const script = path.join(ROOT, 'scripts/blender/despejo.py');
  const r = process.env.BPY
    ? spawnSync(process.env.BPY, [script], { stdio: 'inherit' })
    : spawnSync(process.env.BLENDER ?? 'blender', ['-b', '--factory-startup', '--python-exit-code', '1', '-P', script], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}

// O porte roda empacotado (como os testes), e devolve as maquetes e os triângulos dele em JSON.
const entry = path.join(ROOT, '.cache/marcos-entrada.ts'), bundle = path.join(ROOT, '.cache/marcos-entrada.mjs');
fs.mkdirSync(path.dirname(entry), { recursive: true });
fs.writeFileSync(
  entry,
  `import { MARCO_IDS, maquete, marcoTriangles } from '../src/render/kits/marcos';
const want = ${JSON.stringify(ids)};
const out: Record<string, unknown> = {};
for (const id of MARCO_IDS) for (const near of [true, false]) {
  if (want.length && !want.includes(id)) continue;
  try {
    const m = maquete(id, near);
    out[id + (near ? '' : '-far')] = { ...m, ...marcoTriangles(id, near, m) };
  } catch (e) { out[id + (near ? '' : '-far')] = { error: String((e as Error).stack) }; }
}
process.stdout.write(JSON.stringify(out));
`,
);
// Como em test.mjs, use o executável local também no Windows, sem depender do npx.cmd.
const cli = fileURLToPath(new URL(pkg.bin.rolldown, import.meta.resolve('rolldown/package.json')));
const rd = spawnSync(process.execPath, [cli, entry, '--file', bundle, '--format', 'esm', '--platform', 'node', '--logLevel', 'silent'], { cwd: ROOT, stdio: 'inherit' });
if (rd.error) throw rd.error;
if (rd.status !== 0) process.exit(rd.status ?? 1);
const run = spawnSync(process.execPath, [bundle], { cwd: ROOT, maxBuffer: 1 << 30 });
if (run.status) {
  process.stderr.write(run.stderr);
  process.exit(run.status);
}
const ours = JSON.parse(run.stdout.toString());

const TOL = 2e-6;
/** Desvio do plano (na escala do maior lado) a partir do qual a diagonal do quadrilátero passa a ser a do Blender. */
const BENT = 1e-4;
let bad = 0;
const flips = {};
for (const [name, mine] of Object.entries(ours)) {
  const file = path.join(DUMP, name + '.json');
  if (!fs.existsSync(file)) {
    console.log(`${name}: falta o despejo (node scripts/marcos.mjs despeja)`);
    bad++;
    continue;
  }
  if (mine.error) {
    console.log(`${name}: o porte falhou\n${mine.error}`);
    bad++;
    continue;
  }
  const ref = JSON.parse(fs.readFileSync(file, 'utf8'));
  // 1. Polígonos: mesma lista de vértices, faces e cores, na mesma ordem.
  const problems = [];
  if (mine.verts.length !== ref.verts.length) problems.push(`${mine.verts.length} vértices, o Blender tem ${ref.verts.length}`);
  const nv = Math.min(mine.verts.length, ref.verts.length);
  for (let i = 0; i < nv && problems.length < 4; i++) {
    const a = mine.verts[i], b = ref.verts[i];
    if (a.some((v, k) => Math.abs(v - b[k]) > TOL)) problems.push(`vértice ${i}: ${JSON.stringify(a)} × ${JSON.stringify(b)} (Blender)`);
  }
  if (mine.faces.length !== ref.faces.length) problems.push(`${mine.faces.length} faces, o Blender tem ${ref.faces.length}`);
  const nf = Math.min(mine.faces.length, ref.faces.length);
  for (let i = 0; i < nf && problems.length < 6; i++) {
    if (mine.faces[i].join() !== ref.faces[i].join()) problems.push(`face ${i}: [${mine.faces[i]}] × [${ref.faces[i]}] (Blender)`);
    else if (mine.colors[i] !== ref.colors[i]) problems.push(`face ${i}: cor ${mine.colors[i]} × ${ref.colors[i]} (Blender)`);
  }
  if (problems.length) {
    console.log(`${name}: DIFERENTE\n  ${problems.join('\n  ')}`);
    bad++;
    continue;
  }
  // 2. O que o Blender virou: um polígono está virado quando os triângulos dele correm ao contrário da ordem dos vértices. O polígono
  // fora do plano (o beiral arrebitado do pagode, a boca da chaminé de fada) e o punhado que o Blender deixou com um triângulo para
  // cada lado (faces dentro de caixas sobrepostas) vão com os triângulos do Blender, explícitos: lá a diagonal e o sentido aparecem.
  const turned = new Map(), byPoly = new Map();
  for (const [src, a, b, c] of ref.tris) {
    const f = ref.faces[src], p = [a, b, c].map((v) => f.indexOf(v));
    const same = (p[0] < p[1] && p[1] < p[2]) || (p[1] < p[2] && p[2] < p[0]) || (p[2] < p[0] && p[0] < p[1]);
    turned.set(src, (turned.get(src) ?? 0) | (same ? 1 : 2));
    if (!byPoly.has(src)) byPoly.set(src, []);
    byPoly.get(src).push(...p);
  }
  // Também vão explícitos os polígonos repetidos (a mesma face em duas peças) e os que a validação do Blender aparou: a nossa
  // diagonal é outra, e o triângulo repetido deixaria de casar com o dele.
  const twins = new Map();
  for (const f of ref.faces) {
    const k = [...f].sort((a, b) => a - b).join();
    twins.set(k, (twins.get(k) ?? 0) + 1);
  }
  const explicit = ref.faces
    .map((f, k) => k)
    .filter((k) => {
      const f = ref.faces[k], n = byPoly.get(k)?.length ?? 0;
      return turned.get(k) === 3 || n !== (f.length - 2) * 3 || twins.get([...f].sort((a, b) => a - b).join()) > 1 || (f.length > 3 && nonPlanar(f.map((i) => ref.verts[i])) > BENT);
    });
  const exSet = new Set(explicit);
  flips[name] = { turned: [...turned].filter(([k, v]) => v === 2 && !exSet.has(k)).map(([k]) => k).sort((a, b) => a - b), explicit: explicit.map((k) => [k, byPoly.get(k) ?? []]) };
  // 3. Triângulos: os nossos (com o gerado) contra os do Blender; fora dos explícitos, a diagonal só muda alguma coisa fora do plano.
  const key = (t) => [...t].sort((a, b) => a - b).join(',');
  const theirs = new Map(ref.tris.map((t) => [key(t.slice(1)), t.slice(1)]));
  const cyc = (t) => { const i = t.indexOf(Math.min(...t)); return [t[i], t[(i + 1) % 3], t[(i + 2) % 3]].join(); };
  let off = 0, worst = 0, wrong = 0;
  for (let t = 0; t < mine.tris.length; t += 3) {
    const tri = mine.tris.slice(t, t + 3), fi = mine.from[t / 3];
    const ref3 = theirs.get(key(tri));
    if (ref3) {
      if (cyc(ref3) !== cyc(tri)) wrong++;
      continue;
    }
    off++;
    worst = Math.max(worst, nonPlanar(mine.faces[fi].map((i) => mine.verts[i])));
  }
  const note = `${ref.tris.length} triângulos no Blender, ${mine.tris.length / 3} no porte; ${off} com outra diagonal (desvio do plano até ${worst.toExponential(1)}); ${flips[name].turned.length} virados, ${explicit.length} explícitos`;
  // Ao gravar, o gerado de antes pode estar velho: só a contagem pesa. Na conferência, também a diagonal e o sentido de cada triângulo.
  const strict = cmd !== 'grava';
  if ((strict && mine.tris.length / 3 !== ref.tris.length) || (strict && (worst > BENT || wrong))) {
    console.log(`${name}: TRIÂNGULOS DIFERENTES — ${note}${wrong ? `; ${wrong} no sentido errado` : ''}`);
    bad++;
  } else console.log(`${name}: igual (${mine.faces.length} polígonos; ${note}${wrong ? `; ${wrong} no sentido errado (velho até gravar)` : ''})`);
}

/** Quanto o polígono foge do plano dos três primeiros vértices, na escala do maior lado. */
function nonPlanar(pts) {
  const [a, b, c] = pts, u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
  let size = 0, dev = 0;
  for (const p of pts) {
    size = Math.max(size, Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]));
    dev = Math.max(dev, Math.abs((p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] + (p[2] - a[2]) * n[2]) / l);
  }
  return dev / (size || 1);
}

if (cmd === 'grava') {
  if (bad || ids.length) {
    console.log('nada gravado: a conferência precisa passar inteira, sem filtro');
    process.exit(1);
  }
  const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const num = (d) => {
    let s = '';
    while (d >= 32) {
      s += ALFABETO[32 + (d & 31)];
      d = Math.floor(d / 32);
    }
    return s + ALFABETO[d];
  };
  const pack = (list) => list.map((v, i) => num(v - (i ? list[i - 1] : -1) - 1)).join('');
  // Nos beirais e nas chaminés mais de mil quadriláteros repetem as mesmas cinco
  // triangulações. Cada uma cabe em um símbolo, preservando a ordem dos seis índices.
  const quads = [[1,3,0,1,2,3], [0,2,3,0,1,2], [1,0,3,1,3,2], [1,3,0,1,3,2], [1,0,3,1,2,3]];
  const packEx = (list) => list.map(([k, loc], i) => {
    const code = quads.findIndex((q) => loc.length === 6 && q.every((v, j) => loc[j] === v));
    const data = code >= 0 ? num(code) : num(quads.length + loc.length / 3) + loc.map(num).join('');
    return num(k - (i ? list[i - 1][0] : -1) - 1) + data;
  }).join('');
  const pair = (f) => (f ? `['${pack(f.turned)}', '${packEx(f.explicit)}']` : "['', '']");
  const sha = (f) => createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex');
  const names = [...new Set(Object.keys(flips).map((n) => n.replace(/-far$/, '')))];
  const lines = [
    '// GERADO por scripts/marcos.mjs (`node scripts/marcos.mjs grava`): não edite à mão.',
    '// O que o porte não refaz sozinho, por marco e distância [de perto, de longe], cada um como [virados, explícitos] em listas compactas',
    '// (`unpackIds`, `unpackExplicit`): os polígonos que o `recalc_face_normals` do Blender virou para fora, e os triângulos do Blender, com',
    '// o sentido dele, dos polígonos fora do plano e dos poucos que ele deixou com um triângulo para cada lado.',
    `// Conferido contra o Blender 5.2.2 com scripts/blender/marcos.py (sha256 ${sha('scripts/blender/marcos.py')})`,
    `// e scripts/blender/paisagens.py (sha256 ${sha('scripts/blender/paisagens.py')}).`,
    `export const DIAGONAIS = ${JSON.stringify(quads)};`,
    'export const AJUSTES: Record<string, [[string, string], [string, string]]> = {',
    ...names.map((n) => `  ${n}: [${pair(flips[n])}, ${pair(flips[n + '-far'])}],`),
    '};',
    '',
  ];
  fs.writeFileSync(OUT, lines.join('\n'));
  console.log(`gravado: ${path.relative(ROOT, OUT)}`);
}
process.exit(bad ? 1 : 0);
