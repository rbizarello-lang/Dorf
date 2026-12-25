// O que ocupa o pacote: monta o jogo (sem gravar nada) e lista os maiores módulos e pastas do JavaScript. O tamanho é o de antes de
// minificar, então serve para comparar um com o outro; o do arquivo que vai ao ar é o do smoke (`BUDGET.pacote`).
// Uso: node scripts/tamanho.mjs [quantos]      (padrão 40)
import path from 'node:path';
import { build } from 'vite';
import { threeEnxuto } from './three-plugin.mjs';

const quantos = Number(process.argv[2] ?? 40);
if (!(quantos > 0)) {
  console.error('uso: node scripts/tamanho.mjs [quantos módulos]');
  process.exit(1);
}
const modulos = new Map();
// Sem o `vite.config.ts`: o plugin do PWA grava os arquivos dele no `dist/` mesmo com `write` desligado.
await build({
  configFile: false,
  logLevel: 'error',
  build: { write: false, target: 'es2022' },
  plugins: [threeEnxuto(), {
    name: 'retalhos-tamanho',
    generateBundle(_, bundle) {
      for (const c of Object.values(bundle)) for (const [id, m] of Object.entries(c.modules ?? {})) {
        const nome = path.relative('.', id.split('?')[0]).replace(/^node_modules\//, '');
        modulos.set(nome, (modulos.get(nome) ?? 0) + m.renderedLength);
      }
    },
  }],
});
const total = [...modulos.values()].reduce((a, b) => a + b, 0);
const pastas = new Map();
for (const [nome, n] of modulos) {
  const pasta = path.dirname(nome);
  pastas.set(pasta, (pastas.get(pasta) ?? 0) + n);
}
const lista = (titulo, m) => {
  console.log(`\n${titulo}`);
  for (const [nome, n] of [...m].sort((a, b) => b[1] - a[1]).slice(0, quantos)) console.log(`${(n / 1000).toFixed(1).padStart(8)} KB ${((100 * n) / total).toFixed(1).padStart(5)}%  ${nome}`);
};
console.log(`${modulos.size} módulos, ${(total / 1000).toFixed(0)} KB antes de minificar`);
lista('Pastas', pastas);
lista('Módulos', modulos);
