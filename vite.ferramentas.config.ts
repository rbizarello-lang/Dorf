import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { licencas } from './scripts/licencas-plugin.mjs';

// Build de ferramentas (`npm run build:ferramentas`): o mesmo jogo, com a mesa de ajuste e o inspetor do three
// (src/ferramentas/), num arquivo único à parte em dist/ferramentas/index.html. Publicado junto do jogo, em
// https://rbizarello-lang.github.io/Dorf/ferramentas/. Quem joga não baixa nada disso: o build do jogo não leva a mesa.
//
// Rode depois do `npm run build` (o do jogo esvazia a dist inteira). Sem manifesto, ícones nem service worker: a mesa não se
// instala e não funciona sem internet. O modo `ferramentas` liga o ramo da mesa em main.ts; a entrada troca o
// `src/main.ts` do index.html por src/ferramentas/entrada.ts, que isola o localStorage antes de carregar o jogo.
const LIL_GUI = {
  name: 'lil-gui 0.17.0 (three/examples/jsm/libs/lil-gui.module.min.js)',
  text: `MIT License\n\nCopyright (c) George Michael Brower\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`,
};

export default defineConfig({
  base: './',
  mode: 'ferramentas',
  plugins: [
    {
      name: 'retalhos-ferramentas-entrada',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          const de = '<script type="module" src="/src/main.ts"></script>';
          if (!html.includes(de)) throw new Error('ferramentas: o index.html não carrega /src/main.ts como antes');
          return html.replace(de, '<script type="module" src="/src/ferramentas/entrada.ts"></script>').replace('<title>Retalhos', '<title>Mesa de ajuste · Retalhos');
        },
      },
    },
    viteSingleFile(),
    licencas({ extras: [LIL_GUI] }),
  ],
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, outDir: 'dist/ferramentas' },
});
