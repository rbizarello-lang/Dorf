// Plugin do Vite: põe no dist/index.html o aviso de licença das bibliotecas que vão embutidas nele.
// O jogo é publicado como um arquivo só, com o three.js dentro e minificado, e o minificador tira os
// comentários de licença. A licença MIT pede que o aviso de direitos e o texto da permissão
// acompanhem toda cópia: a página publicada não os levava. O texto sai do pacote instalado
// (node_modules/<pacote>/LICENSE), então acompanha a versão em uso. Vale para toda entrada de
// `dependencies` do package.json (o que vai para o navegador; as ferramentas de `devDependencies`
// não são distribuídas), e o build falha se uma delas não trouxer o arquivo: biblioteca nova não
// entra na página sem o aviso dela.
import fs from 'node:fs';
import path from 'node:path';

const NAMES = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE', 'license', 'license.md'];

/** O aviso de um pacote: nome, versão e o texto da licença, como veio. */
function notice(root, name) {
  const dir = path.join(root, 'node_modules', name);
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const file = NAMES.map((n) => path.join(dir, n)).find((f) => fs.existsSync(f));
  if (!file) throw new Error(`licencas: ${name} não traz arquivo de licença; sem o aviso ele não pode ir embutido na página`);
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').trim();
  // O aviso vai num comentário de HTML: nada nele pode fechar ou reabrir o comentário.
  if (/<!--|-->|--!>/.test(text)) throw new Error(`licencas: a licença de ${name} tem marca de comentário de HTML`);
  return `${name} ${pkg.version}\n\n${text}`;
}

/**
 * `extras`: bibliotecas que vão embutidas sem ser pacote de `dependencies` (o lil-gui, que vem dentro do three, no build de
 * ferramentas), cada uma com `{ name, text }`.
 */
export function licencas({ extras = [] } = {}) {
  let root = process.cwd();
  return {
    name: 'retalhos-licencas',
    apply: 'build',
    configResolved(config) {
      root = config.root;
    },
    transformIndexHtml(html) {
      const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
      const names = Object.keys(pkg.dependencies ?? {}).sort();
      if (!names.length && !extras.length) return html;
      const rule = '-'.repeat(72);
      for (const e of extras) if (/<!--|-->|--!>/.test(e.text)) throw new Error(`licencas: a licença de ${e.name} tem marca de comentário de HTML`);
      const body = [...names.map((n) => notice(root, n)), ...extras.map((e) => `${e.name}\n\n${e.text}`)].join(`\n\n${rule}\n\n`);
      // No fim do <body>, e não no começo do arquivo: o <meta charset> precisa ficar nos
      // primeiros 1024 bytes, e o scripts/artifact.mjs leva o que está dentro do <body>.
      const at = html.lastIndexOf('</body>');
      if (at < 0) throw new Error('licencas: o index.html não tem </body>');
      const block = `<!--\nEsta página leva embutidas as bibliotecas abaixo, cada uma sob a sua licença.\n\n${body}\n-->\n  `;
      return html.slice(0, at) + block + html.slice(at);
    },
  };
}
