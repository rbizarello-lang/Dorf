// Toda chave de kit que o sorteio de uma peça pede (sem ovos, sítios nem obras de interação) tem geometria: o `World` pula calado a que falta, e as pedras soltas já sumiram assim dos nove
// temas (dezembro de 2026) sem um teste vermelho. Monta peças de todos os temas, eras, camadas e peças especiais e procura cada chave.
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { SPECIAL_KINDS } from '../src/core/specials';
import { Lib } from '../src/render/lib';
import { buildTile } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

const missing = new Map<string, string>(), all = new Set<string>();
const lib = new Lib();
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const seen = new Set<string>(), rng = mulberry32(theme.id.length * 977 + 5);
  const build = (edges: T[], seed: number, extra: object) => {
    for (const d of buildTile(edges, seed, theme, { detail: 1, houses: lib.houseMeta, ...extra }).decos) seen.add(d.key.replace(/~$/, ''));
  };
  for (let era = 0; era < 4; era++) {
    lib.setEra(era);
    for (let i = 0; i < 60; i++) {
      const pure = i < 24 ? ((i % 6) as T) : undefined;
      build(Array.from({ length: 6 }, () => pure ?? (Math.floor(rng() * 6) as T)), 1000 + i * 7919, { tier: i % 4 });
    }
    for (const special of SPECIAL_KINDS) build([T.Meadow, T.Forest, T.Field, T.Village, T.Meadow, T.Forest], 77 + era, { special });
    for (const key of seen) {
      all.add(key);
      if (!lib.geo(key)) missing.set(key, theme.id);
    }
  }
  if (!seen.has('rock')) missing.set('rock (nenhuma peça pediu pedra)', theme.id);
}
for (const [key, theme] of missing) console.error(`FALHOU: ${theme}: "${key}" sem geometria`);
console.log(`chaves de kit: ${all.size} chaves pedidas pelas peças de ${THEMES.length} temas, ${missing.size} sem geometria`);
if (missing.size) process.exit(1);
