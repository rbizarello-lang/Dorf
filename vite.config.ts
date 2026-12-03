import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { pwa } from './scripts/pwa-plugin.mjs';

// Versão privada (scripts/privado.mjs): o pacote chega já conferido por esta variável e o build vai para
// `dist-privado/`, nunca para o `dist/` que o Pages publica. Sem ela, `__PRIVADO__` é null.
const privado = process.env.RETALHOS_PRIVADO_JSON;

// `npm run build` gera dist/index.html com todo o JS/CSS embutido,
// o que facilita publicar o protótipo como uma única página. Ao lado dele saem o manifesto,
// os ícones e o service worker (scripts/pwa-plugin.mjs), para instalar e jogar sem internet.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile(), pwa()],
  define: { __PRIVADO__: privado ?? 'null' },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000, ...(privado ? { outDir: 'dist-privado' } : {}) },
});
