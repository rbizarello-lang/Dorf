import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { minify } from 'terser';
import { pwa } from './scripts/pwa-plugin.mjs';
import { licencas } from './scripts/licencas-plugin.mjs';
import { fontes } from './scripts/fontes-plugin.mjs';
import { atalhos } from './scripts/matematica-plugin.mjs';
import { threeEnxuto } from './scripts/three-plugin.mjs';

// `npm run build` gera dist/index.html com todo o JS/CSS embutido,
// o que facilita publicar o protótipo como uma única página. Ao lado dele saem o manifesto,
// os ícones e o service worker (scripts/pwa-plugin.mjs), para instalar e jogar sem internet.
// As fontes Caprasimo e Nunito vão embutidas, reduzidas aos caracteres do jogo (scripts/fontes-plugin.mjs).
// O three vai das fontes dele, só com o que o jogo usa (scripts/three-plugin.mjs).
// O index.html perde os comentários e o recuo de cada linha, que não servem a quem joga (~0,7 KB).
// O aviso de licença do three.js e o da OFL das fontes, que vão embutidos, entram no fim do arquivo (scripts/licencas-plugin.mjs).
const htmlEnxuto: Plugin = {
  name: 'retalhos-html-enxuto',
  apply: 'build',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace(/\s*<!--[^]*?-->/g, '').replace(/\n\s+/g, '\n') },
};

// Um só caractere fora do Latin-1 (⋯, ☀, 🌾) faz o navegador guardar o código inteiro com 2 bytes por letra, 3,3 MB a mais de memória. Escritos
// como escape, os poucos que há custam 0,5 KB no pacote. Roda antes de o código ir para dentro do HTML e depois de minificado.
// O recuo das linhas dos textos em crase (HTML da interface, shaders do three) sai junto, como o do index.html: depois de minificado, só eles
// ainda têm quebra de linha.
let minificado = true;
const latin1: Plugin = {
  name: 'retalhos-latin1',
  apply: 'build',
  enforce: 'post',
  configResolved: (config) => void (minificado = !!config.build.minify),
  async generateBundle(_, bundle) {
    for (const f of Object.values(bundle)) if (f.type === 'chunk') {
      // Segunda compressão, sobre o código já minificado: ~7,7 KB a menos no gzip, ~18 s a mais de build. Sem trocar nomes (os curtos do
      // minificador do Vite comprimem melhor que os do terser) e sem dar por inócua a leitura de propriedade (`void el.offsetWidth` reinicia animação).
      // O build sem minificar (`npm run compare`) fica como está: o sorteio fixo dele se guia pelo nome das funções.
      if (minificado) f.code = (await minify(f.code, { module: true, ecma: 2020, mangle: false, compress: { passes: 3, reduce_funcs: false, inline: 1, pure_getters: false } })).code!;
      // Só na entrega do jogo. Antes do Latin-1 para que os índices da árvore coincidam com o texto.
      f.code = atalhos(f.code, this.parse(f.code)).replace(/\n\s+/g, '\n').replace(/[^\0-\xff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
    }
  },
};

export default defineConfig({
  base: './',
  plugins: [threeEnxuto(), htmlEnxuto, latin1, viteSingleFile(), pwa(), fontes(), licencas()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    // Arquivo único: não há `<link rel="modulepreload">` para o remendo do Vite atender.
    modulePreload: { polyfill: false },
    // As constantes de um módulo usadas em outro entram pelo valor (o padrão só faz isso em alguns casos): ~1 KB a menos comprimido.
    rolldownOptions: { optimization: { inlineConst: { mode: 'all', pass: 3 } } },
  },
});
