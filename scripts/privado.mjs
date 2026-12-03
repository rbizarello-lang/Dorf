// Versão privada do Retalhos (piloto de Chamonix, docs/propostas/pacote-chamonix/RELATORIO.md).
//
//   node scripts/privado.mjs <pacote.json>
//
// Lê um pacote de cores tirado de material que não pode ser publicado (as pinturas do Minimus, derivadas do Google),
// confere que ele mora FORA deste repositório e só traz cores, e monta o jogo em `dist-privado/` (ignorada pelo git),
// com um selo na tela. Nunca publique essa pasta: o Pages publica só o `dist/` do build de sempre.
import { readFileSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const raiz = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
const arg = process.argv[2];
if (!arg) {
  console.error('uso: node scripts/privado.mjs <pacote.json>');
  process.exit(2);
}
const caminho = realpathSync(resolve(arg));
const rel = relative(raiz, caminho);
if (!rel.startsWith('..') && !isAbsolute(rel)) {
  console.error(`recusado: o pacote privado tem de ficar fora do repositório (está em ${rel}).`);
  process.exit(1);
}
const p = JSON.parse(readFileSync(caminho, 'utf8'));
const HEX = /^#[0-9a-f]{6}$/i;
const erro = (m) => {
  console.error(`pacote inválido: ${m}`);
  process.exit(1);
};
if (typeof p.selo !== 'string' || !p.selo.includes('Google')) erro('falta o selo com a atribuição ao Google');
if (!p.temas || typeof p.temas !== 'object') erro('falta `temas`');
for (const [id, t] of Object.entries(p.temas)) {
  if (!/^[a-z]+$/.test(id) || !Array.isArray(t.houses)) erro(`tema ${id}`);
  for (const h of t.houses) for (const k of ['walls', 'roofs']) if (h[k] !== undefined && !(Array.isArray(h[k]) && h[k].every((c) => HEX.test(c)))) erro(`cor fora do formato em ${id}.${k}`);
}
// Só os campos conhecidos seguem para o jogo (nada de imagem nem de texto solto).
const limpo = { selo: p.selo, temas: Object.fromEntries(Object.entries(p.temas).map(([id, t]) => [id, { houses: t.houses.map((h) => ({ walls: h.walls, roofs: h.roofs })) }])) };
const r = spawnSync('npx', ['vite', 'build'], { cwd: raiz, stdio: 'inherit', env: { ...process.env, RETALHOS_PRIVADO_JSON: JSON.stringify(limpo) } });
if (r.status !== 0) process.exit(r.status ?? 1);
console.log('\nPronto: dist-privado/index.html. Para abrir: (cd dist-privado && python3 -m http.server 4174) e http://127.0.0.1:4174/?theme=chamonix');
