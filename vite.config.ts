import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { pwa } from './scripts/pwa-plugin.mjs';
import { licencas } from './scripts/licencas-plugin.mjs';
import { fontes } from './scripts/fontes-plugin.mjs';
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

export default defineConfig({
  base: './',
  plugins: [threeEnxuto(), htmlEnxuto, viteSingleFile(), pwa(), fontes(), licencas()],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
