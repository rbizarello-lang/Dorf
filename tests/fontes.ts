// As fontes embutidas (scripts/fontes-plugin.mjs): o HTML leva `@font-face` com woff2 em data URL para Caprasimo e Nunito,
// o subconjunto tem os glifos do português e da tipografia do jogo, e nada no código volta a pedir fonte ao Google.
// Os plugins são chamados direto, sem build: o de fontes e o de licenças, que põe o aviso da OFL no fim da página.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// O teste roda empacotado em .cache/ ou direto de tests/: nos dois casos a raiz é a pasta de cima.
const ROOT = new URL('../', import.meta.url);
const root = fileURLToPath(ROOT);

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

// Import por caminho montado: o empacotador deixa o plugin (e o harfbuzz em wasm) de fora do pacote do teste.
const plugin = await import(new URL('scripts/fontes-plugin.mjs', ROOT).href);
const subsetFont = (await import(new URL('node_modules/subset-font/index.js', ROOT).href)).default;

/** Os pontos de código do `cmap` de um sfnt (formatos 4 e 12, os que as fontes do jogo usam). */
function cmap(sfnt: Uint8Array): Set<number> {
  const v = new DataView(sfnt.buffer, sfnt.byteOffset, sfnt.byteLength);
  let off = -1;
  for (let i = 0, n = v.getUint16(4); i < n; i++) if (String.fromCharCode(...sfnt.slice(12 + i * 16, 16 + i * 16)) === 'cmap') off = v.getUint32(12 + i * 16 + 8);
  ok(off >= 0, 'a fonte tem tabela cmap');
  const set = new Set<number>();
  for (let i = 0, n = v.getUint16(off + 2); i < n; i++) {
    const sub = off + v.getUint32(off + 4 + i * 8 + 4);
    const fmt = v.getUint16(sub);
    if (fmt === 4) {
      const segs = v.getUint16(sub + 6) / 2;
      const end = sub + 14, start = end + segs * 2 + 2;
      for (let s = 0; s < segs; s++) {
        const a = v.getUint16(start + s * 2), b = v.getUint16(end + s * 2);
        if (a !== 0xffff) for (let c = a; c <= b; c++) set.add(c);
      }
    } else if (fmt === 12) {
      for (let g = 0, n = v.getUint32(sub + 12); g < n; g++) {
        const a = v.getUint32(sub + 16 + g * 12), b = v.getUint32(sub + 20 + g * 12);
        for (let c = a; c <= b; c++) set.add(c);
      }
    }
  }
  return set;
}

const css: string = await plugin.fontFaceCss(root);
for (const family of ['Caprasimo', 'Nunito']) {
  const m = css.match(new RegExp(`@font-face\\{font-family:'${family}';[^}]*\\}`));
  ok(!!m, `@font-face de ${family}`);
  if (!m) continue;
  ok(/src:url\(data:font\/woff2;base64,[A-Za-z0-9+/=]{1000,}\)/.test(m[0]), `${family}: woff2 em data URL`);
  ok(m[0].includes('font-display:swap'), `${family}: font-display swap`);
  ok(!/url\((?!data:)/.test(m[0]), `${family}: nenhuma URL externa`);
}
ok(/font-family:'Nunito';[^}]*font-weight:500 800/.test(css), 'Nunito variável com a faixa 500 800');

// Glifos. O subconjunto leva o que o código usa (`caracteres`): o português do jogo tem de estar nele e na fonte reduzida,
// e todo caractere usado que a fonte inteira tem não pode se perder na redução.
const usados: string = plugin.caracteres(root);
const core = 'ãçéõÁáàâêíóôúÀÉÇ“”‘’—–…×ºª';
const noCodigo = [...core].filter((c) => !usados.includes(c));
ok(noCodigo.length === 0, `o varredor de caracteres não achou ${JSON.stringify(noCodigo.join(''))} no código`);
const fontes = await plugin.fontesReduzidas(root);
ok(fontes.length === 2, 'duas fontes reduzidas');
for (const f of fontes) {
  const sfnt = new Uint8Array(await subsetFont(Buffer.from(f.woff2), '', { targetFormat: 'sfnt', keepAllGlyphs: true }));
  const have = cmap(sfnt);
  const falta = [...core + 'abcxyzABCXYZ0123456789 ' + (f.family === 'Nunito' ? '·' : '')].filter((c) => !have.has(c.codePointAt(0)!));
  ok(falta.length === 0, `${f.family}: faltam glifos ${JSON.stringify(falta.join(''))}`);
  const spec = plugin.FONTES.find((x: { family: string }) => x.family === f.family);
  const full = new Uint8Array(await subsetFont(readFileSync(path.join(root, 'node_modules', spec.pkg, spec.file)), '', { targetFormat: 'sfnt', keepAllGlyphs: true }));
  const inteira = cmap(full);
  const perdidos = [...usados].filter((c) => inteira.has(c.codePointAt(0)!) && !have.has(c.codePointAt(0)!));
  ok(perdidos.length === 0, `${f.family}: a redução perdeu ${JSON.stringify(perdidos.join(''))}`);
  ok(f.woff2.length < 60_000, `${f.family}: subconjunto de ${f.woff2.length} bytes deveria ser pequeno`);
  console.log(`${f.family}: ${f.woff2.length} bytes, ${have.size} caracteres`);
}

// Nenhuma referência ao Google Fonts em src/, no index.html nem nos plugins.
const files: string[] = [path.join(root, 'index.html')];
const walk = (dir: string) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else files.push(p);
  }
};
walk(path.join(root, 'src'));
for (const f of files) ok(!/fonts\.googleapis|fonts\.gstatic/.test(readFileSync(f, 'utf8')), `${path.relative(root, f)} fala com o Google Fonts`);

// O pacote do Nunito e o do Caprasimo trazem o texto da OFL (o licencas-plugin o põe no dist).
for (const pkg of ['@fontsource/caprasimo', '@fontsource-variable/nunito']) {
  const lic = path.join(root, 'node_modules', pkg, 'LICENSE');
  ok(existsSync(lic) && /SIL OPEN FONT LICENSE/.test(readFileSync(lic, 'utf8')), `${pkg}: LICENSE com a OFL`);
  const dep = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).dependencies ?? {};
  ok(Object.hasOwn(dep, pkg), `${pkg} está em dependencies (o aviso entra no dist)`);
}

// O aviso que o licencas-plugin põe no fim da página leva o copyright das duas fontes e o texto da OFL.
{
  const { licencas } = await import(new URL('scripts/licencas-plugin.mjs', ROOT).href);
  const lp = licencas();
  lp.configResolved({ root });
  const html: string = lp.transformIndexHtml('<html><body></body></html>');
  ok(/Copyright 2023 The Caprasimo Project Authors/.test(html), 'aviso de licença com o copyright da Caprasimo');
  ok(/Copyright 2014 The Nunito Project Authors/.test(html), 'aviso de licença com o copyright da Nunito');
  ok(/SIL OPEN FONT LICENSE/.test(html), 'aviso de licença com o texto da OFL');
}

if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log('ok: fontes embutidas');
