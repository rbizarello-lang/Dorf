// Depois do `npm run build`: o `dist/` (o que o Pages publica) não pode levar a versão privada.
// O selo e o id `selo-privado` só existem no código; o pacote, só no build de `scripts/privado.mjs`.
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
// O build público tem `__PRIVADO__` = null: o texto do selo de um pacote nunca aparece nele.
if (/Versão privada|derivad[ao]s? do Google/i.test(html)) {
  console.error('dist/index.html contém a versão privada: não publique este build.');
  process.exit(1);
}
console.log('dist/ sem a versão privada.');
