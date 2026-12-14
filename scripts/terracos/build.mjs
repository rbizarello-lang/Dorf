// Monta uma edição avulsa. O jogo padrão e dist/ continuam intactos.
import { build } from 'vite';
import { pathToFileURL } from 'node:url';

function once(text, target, replacement) {
  if (text.split(target).length !== 2) throw Error('Rever o ponto de inserção do ensaio: ' + target);
  return text.replace(target, () => replacement);
}

export const terrainPlugin = meadow => ({
  name: 'retalhos-ensaio-de-taludes',
  enforce: 'pre',
  transform(source, id) {
    if (id.endsWith('/src/main.ts')) {
      // Mantém preferências, progresso e backups do ensaio em um espaço próprio.
      const isolated = source.replaceAll('retalhos.${k}', 'socalcos.${k}').replaceAll("'retalhos.'", "'socalcos.'");
      if (isolated.split('socalcos.').length !== 6) throw Error('Rever as chaves locais do ensaio.');
      // Um HTML solto não distribui service worker nem depende de fontes externas.
      const offline = once(meadow ? isolated.replaceAll('socalcos.', 'fenoval.') : isolated, 'document.head.appendChild(fonts);', '');
      return once(offline, "if ('serviceWorker' in navigator", "if (false && 'serviceWorker' in navigator");
    }
    if (!id.endsWith('/src/render/world.ts')) return;
    const header = `
      import { neighbors, prepare, shape } from '../../scripts/terracos/taludes';
      const option = new URLSearchParams(location.search).get('talude');
      const finish = !matchMedia('(pointer:coarse)').matches && (option === 'capim' || option === 'pedra') ? option : 'base';
    `;
    let code = once(source, 'return this.warp && !isWarped(b) ? warpBuild(b, tileMatrix(q, r, rot, 0).elements, this.warp) : b;', `
      if (!this.warp || isWarped(b)) return b;
      const matrix = tileMatrix(q, r, rot, 0).elements;
      return shape(b, warpBuild(b, matrix, this.warp), matrix, finish);
    `);
    code = once(code, '    return tb;', `
      if (finish !== 'base' && at && this.warp) prepare(tb, def, neighbors(def, at, this.board, this.theme), this.theme);
      return tb;`);
    code = once(code, '${this.spanSig(at)}', '${this.spanSig(at)}|talude:${finish === "base" ? 0 : neighbors(def, at, board, this.theme)}');
    if (meadow) {
      const extra = `
        import { comb } from '../../scripts/terracos/feno/prado';
        const mode = new URLSearchParams(location.search).get('feno');
        const meadow = mode === 'prado' || mode === 'leiras' ? mode : 'original';
      `;
      code = once(code, 'return shape(b, warpBuild(b, matrix, this.warp), matrix, finish);', `
        const hay = finish !== 'base' && meadow !== 'original' && this.board?.rules.terra &&
          this.theme.crops.length === 1 && this.theme.crops[0].style === 'barley';
        const raised = shape(b, warpBuild(b, matrix, this.warp), matrix, finish, !!hay);
        return hay ? comb(b, raised, matrix, this.warp, meadow) : raised;
      `);
      return header + extra + code;
    }
    return header + code;
  },
});
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const meadow = process.env.FENO === '1';
  await build({ plugins: [terrainPlugin(meadow)], build: { outDir: meadow ? '.cache/feno/dist' : '.cache/terracos-regionais/dist', emptyOutDir: false } });
}
