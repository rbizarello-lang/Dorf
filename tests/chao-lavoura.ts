// Chão contínuo da lavoura (`CHAO_CAMPO`, leva 23 do estudo visual), com `buildTile` em Node, a peça com e sem a chave. Onde a célula
// é simples: nenhum triângulo do miolo dela sobra na malha, as plantas são as mesmas (lugar, giro, tamanho e cor) e só descem ao chão do setor.
// Onde ela é desenho (arrozal, lago de gelo) e onde não há lavoura: a peça sai idêntica.
import type { HillProfile } from '../src/core/hills';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { ICE_SPLAT } from '../src/render/groundMesh';
import { buildTile, CHAO_CAMPO, type TileBuild } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

const SEEDS = 25;
const HILL: HillProfile = { stage: 2, landform: 'Encosta', shoulders: [0.49, 0.46, 0.3, 0.17, 0.22, 0.24], rims: [0.31, 0, 0, 0, 0, 0] };
/** Uma peça em cada três sai na encosta, como na partida. */
const optsFor = (seed: number) => ({ detail: 1, houses: [], hill: seed % 3 ? undefined : HILL });
const layouts: T[][] = [
  [T.Field, T.Field, T.Field, T.Field, T.Field, T.Field],
  [T.Field, T.Field, T.Field, T.Grass, T.Grass, T.Forest],
  [T.Field, T.Field, T.Water, T.Grass, T.Water, T.Field],
  [T.Village, T.Field, T.Field, T.Field, T.Village, T.Village],
];
/** As decorações sem a cota: com o chão contínuo as plantas descem o degrau da célula. */
const flat = (b: TileBuild) => JSON.stringify(b.decos.map((d) => ({ ...d, y: 0 })));
const same = (a: ArrayLike<number>, b: ArrayLike<number>) => a.length === b.length && Array.prototype.every.call(a, (v: number, i: number) => v === b[i]);
/** Triângulos de célula na malha, pelo peso de lavoura que só o miolo dela leva: `plain` (0,6) na célula simples e a faixa do gelo no lago. */
const cells = (b: TileBuild) => {
  let plain = 0, ice = 0;
  for (let i = b.groundEnd / 3; i < b.pos.length / 3; i += 3) {
    const w = [0, 1, 2].map((k) => (b.splat[(i + k) * 4] || b.splat[(i + k) * 4 + 1] || b.splat[(i + k) * 4 + 3] ? 0 : b.splat[(i + k) * 4 + 2]));
    if (w.some((v) => Math.abs(v - 0.6) < 1e-6)) plain++;
    if (w.some((v) => v >= ICE_SPLAT.shore && v <= ICE_SPLAT.deep && Math.abs(v - 0.6) > 1e-6)) ice++;
  }
  return { plain, ice };
};
/** Cota mais alta do chão (peça inteira, decalques também) em (x, z); -Infinity fora dele. */
const topAt = (p: Float32Array, x: number, z: number) => {
  let y = -Infinity;
  for (let i = 0; i < p.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.subarray(i, i + 9);
    const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(den) < 1e-10) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) y = Math.max(y, u * ay + v * by + (1 - u - v) * cy);
  }
  return y;
};

let lost = 0, plants = 0, lakes = 0, drop = 0;
for (const theme of THEMES) {
  // Uma amostra por tema: com um sorteio só, uma planta a menos num tema troca as plantas conferidas em todos os seguintes.
  const pick = mulberry32(23);
  let before = 0, after = 0;
  for (const edges of layouts)
    for (let seed = 1; seed <= SEEDS; seed++) {
      CHAO_CAMPO.continuo = false;
      const a = buildTile(edges, seed, theme, optsFor(seed));
      CHAO_CAMPO.continuo = true;
      const b = buildTile(edges, seed, theme, optsFor(seed));
      const at = `${theme.id} (${edges}, ${seed})`, was = cells(a), now = cells(b);
      before += a.pos.length / 9;
      after += b.pos.length / 9;
      if (theme.paddyFields || was.ice || !was.plain) {
        if (was.ice) lakes++;
        ok(same(a.pos, b.pos) && same(a.col, b.col) && same(a.splat, b.splat) && JSON.stringify(a.decos) === JSON.stringify(b.decos), `${at}: a peça com desenho mudou`);
        continue;
      }
      ok(now.plain === 0, `${at}: sobraram ${now.plain} triângulos de célula`);
      ok(same(a.pos.subarray(0, a.groundEnd), b.pos.subarray(0, b.groundEnd)), `${at}: o chão do setor mudou`);
      ok(flat(a) === flat(b), `${at}: as plantas mudaram`);
      for (let i = 0; i < Math.min(a.decos.length, b.decos.length); i++) {
        const d = b.decos[i], fall = a.decos[i].y - d.y;
        drop = Math.max(drop, fall);
        ok(fall > -1e-6 && fall < 0.05, `${at}: ${d.key} andou ${fall.toFixed(4)} na altura`);
        if (!d.key.startsWith('crop') || pick() > 0.15) continue;
        plants++;
        const gap = d.y - topAt(b.pos, d.x, d.z);
        // Na encosta a planta segue a curva e o chão, os triângulos: a barriga entre dois vértices cobre até 1,45 centésimo do pé dela (a peça de lavoura e vila é a mais dobrada).
        // Era 1,25, tirado da amostra de 15%; medidas todas as plantas, a tulipa da Holanda já chegava a 1,39 antes da seara (31/12/2026).
        ok(gap > (seed % 3 ? -0.004 : -0.0145) && gap < 0.004, `${at}: ${d.key} a ${gap.toFixed(4)} do chão`);
      }
    }
  if (after < before) lost++;
  if (process.env.VERBOSE) console.log(theme.id.padEnd(16), before, '→', after);
}
ok(lost >= 7, `só ${lost} temas com o chão contínuo (esperados 7)`);
ok(plants > 500, `só ${plants} plantas conferidas`);
ok(lakes >= 10, `só ${lakes} peças com lago de gelo conferidas`);
console.log(fails ? `chão da lavoura: ${fails} falha(s)` : `chão da lavoura: ${plants} plantas no chão, ${lost} temas mais leves, ${lakes} lagos iguais, plantas até ${drop.toFixed(3)} mais baixas, ok`);
process.exit(fails ? 1 : 0);
