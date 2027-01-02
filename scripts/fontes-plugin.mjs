// Plugin do Vite: embute no HTML as duas fontes do jogo, Caprasimo (títulos) e Nunito (texto), sem rede externa.
// Antes elas vinham do Google Fonts por um <link> inserido pelo main.ts: o jogo dependia de um serviço de fora, mandava
// o IP de quem joga para ele e, offline (PWA), caía na fonte de reserva. Agora o woff2 de cada fonte sai dos pacotes
// `@fontsource/caprasimo` e `@fontsource-variable/nunito`, é reduzido SÓ aos caracteres que o código usa (ASCII
// imprimível, a pontuação tipográfica de EXTRAS + todo caractere não ASCII que aparece em src/*.ts, src/*.css e index.html; o que a fonte não tem fica de
// fora e cai na fonte de reserva do CSS) e vai em `@font-face` com data URL base64 e `font-display: swap`. Nada de
// arquivo de fonte no repositório: o binário vem do node_modules na hora do build.
// Nunito é a variável (um arquivo cobre todos os pesos); o eixo `wght` é cortado em 500..800, a faixa que o Google
// entregava antes (o CSS pede 400, 600, 700 e 800; o 400 cai no 500, como já caía).
// Redução e licença: as duas fontes são SIL OFL 1.1 e NENHUMA declara "Reserved Font Name" (o copyright diz só
// "The ... Project Authors"), então a versão reduzida pode manter o nome. Se uma fonte futura declarar um RFN, a OFL
// (cláusula 3) proíbe usar o nome reservado numa versão modificada, e a redução é modificação: aí é preciso renomear a
// família ou usar o arquivo sem reduzir. O aviso (copyright + texto da OFL) vai no fim do dist/index.html pelo
// scripts/licencas-plugin.mjs, porque os dois pacotes estão em `dependencies`.
// Funciona no `vite build` e no `vite serve` (o `transformIndexHtml` vale nos dois).
// Os dois pacotes estão em `ignoreDependencies` do knip.json: são lidos daqui por caminho, não por import, e o knip os
// daria como sem uso.
import fs from 'node:fs';
import path from 'node:path';
import subsetFont from 'subset-font';
import { parseSync } from 'vite';

/** As fontes: família, pacote, arquivo woff2 (a faixa latina cobre o português) e o que pedir ao subsetter. */
export const FONTES = [
  { family: 'Caprasimo', pkg: '@fontsource/caprasimo', file: 'files/caprasimo-latin-400-normal.woff2', weight: '400' },
  {
    family: 'Nunito',
    pkg: '@fontsource-variable/nunito',
    file: 'files/nunito-latin-wght-normal.woff2',
    weight: '500 800',
    axes: { wght: { min: 500, max: 800 } },
  },
];

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|css)$/.test(e.name)) out.push(p);
  }
  return out;
}

// Pontuação tipográfica que entra sempre, mesmo que nenhum arquivo a use hoje (texto novo do jogo costuma pedir).
const EXTRAS = '“”‘’«»–—…•·×ºª';

/** O arquivo sem os comentários, que não vão para a tela: só eles traziam três dezenas de símbolos e letras gregas (~1,6 KB de fonte). */
function semComentarios(file) {
  const code = fs.readFileSync(file, 'utf8');
  if (file.endsWith('.html')) return code.replace(/<!--[^]*?-->/g, '');
  if (file.endsWith('.css')) return code.replace(/\/\*[^]*?\*\//g, '');
  let out = '', fim = 0;
  for (const c of parseSync(file, code).comments) {
    out += code.slice(fim, c.start);
    fim = c.end;
  }
  return out + code.slice(fim);
}

/** O texto do subconjunto: ASCII imprimível mais os caracteres não ASCII de src/ e do index.html, fora dos comentários, com as maiúsculas deles (o CSS usa `text-transform`). */
export function caracteres(root) {
  const set = new Set(EXTRAS);
  for (let c = 0x20; c < 0x7f; c++) set.add(String.fromCharCode(c));
  const files = [...walk(path.join(root, 'src'), []), path.join(root, 'index.html')];
  for (const f of files) {
    for (const ch of semComentarios(f)) if (ch.codePointAt(0) > 0x7f) {
      set.add(ch);
      const maiuscula = ch.toUpperCase();
      if (maiuscula.length === 1) set.add(maiuscula);
    }
  }
  return [...set].join('');
}

/** Um subconjunto de cada fonte: [{ family, weight, woff2: Buffer }]. */
export async function fontesReduzidas(root) {
  const text = caracteres(root);
  return Promise.all(
    FONTES.map(async (f) => {
      const src = fs.readFileSync(path.join(root, 'node_modules', f.pkg, f.file));
      const woff2 = await subsetFont(src, text, { targetFormat: 'woff2', ...(f.axes ? { variationAxes: f.axes } : {}) });
      return { family: f.family, weight: f.weight, woff2 };
    }),
  );
}

/** As regras `@font-face`, com a fonte em data URL. */
export async function fontFaceCss(root) {
  const fontes = await fontesReduzidas(root);
  return fontes
    .map(
      (f) =>
        `@font-face{font-family:'${f.family}';font-style:normal;font-weight:${f.weight};font-display:swap;src:url(data:font/woff2;base64,${Buffer.from(f.woff2).toString('base64')}) format('woff2')}`,
    )
    .join('\n');
}

export function fontes() {
  let root = process.cwd();
  let css;
  return {
    name: 'retalhos-fontes',
    configResolved(config) {
      root = config.root;
    },
    async transformIndexHtml() {
      css ??= await fontFaceCss(root);
      return [{ tag: 'style', attrs: { id: 'fontes' }, children: css, injectTo: 'head-prepend' }];
    },
  };
}
