// Seara fechada e canteiro da abadia (pedidos do Roger de 31/12/2026): o trigal não abre clareira, as construções não ficam
// afogadas nele e a lavanda da abadia é a da lavoura. E as ruas do cafezal.
import { T } from '../src/core/tiles';
import { CROP_LAYOUT } from '../src/render/lib';
import { buildTile } from '../src/render/tileBuilder';
import { THEMES, themeById } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (c) return;
  fails++;
  console.error('FALHOU:', msg);
};
const F = T.Field, G = T.Grass, W = T.Forest, V = T.Village, INR = Math.sqrt(3) / 2;
const dense = (key: string) => key.startsWith('crop:') && !!CROP_LAYOUT[key.replace(/^crop:|~$/g, '') as keyof typeof CROP_LAYOUT]?.dense;
/** Distância à borda da peça (0 na borda), sem usar a conta do `tileBuilder`. */
const rim = (x: number, z: number) => Math.min(...[0, 1, 2, 3, 4, 5].map((i) => INR - (x * Math.cos((i * Math.PI) / 3 + Math.PI / 6) + z * Math.sin((i * Math.PI) / 3 + Math.PI / 6))));

let fields = 0, worst = 0, crowded = 0, built = 0;
for (const theme of THEMES) for (let s = 0; s < 40; s++) {
  // Peça toda de lavoura: do miolo à borda, nenhum ponto longe de um pé (0,08 é pouco mais que uma fileira).
  const b = buildTile([F, F, F, F, F, F], 500 + s * 37, theme, { detail: 1, houses: [] });
  const plants = b.decos.filter((d) => dense(d.key));
  if (plants.length > 60) {
    fields++;
    const other = b.decos.filter((d) => !d.key.startsWith('crop:') && !/^(grass|flower|folk:|animal|fauna:|scarecrow|prop:)/.test(d.key));
    for (let x = -0.95; x <= 0.95; x += 0.05) for (let z = -0.95; z <= 0.95; z += 0.05) {
      if (rim(x, z) < 0.04 || other.some((d) => Math.hypot(d.x - x, d.z - z) < 0.3)) continue;
      worst = Math.max(worst, Math.min(...plants.map((d) => Math.hypot(d.x - x, d.z - z))));
    }
  }
  // Peça mista: a parede, o poço e o galpão ficam de fora do trigo.
  for (const edges of [[F, F, F, V, V, V], [F, F, G, G, V, V], [F, F, F, W, W, V]]) {
    const m = buildTile(edges, 900 + s * 53, theme, { detail: 1, houses: [] }), ears = m.decos.filter((d) => dense(d.key));
    if (!ears.length) continue;
    for (const d of m.decos) if (/^(wall:|well|shed)/.test(d.key)) {
      built++;
      if (ears.some((e) => Math.hypot(e.x - d.x, e.z - d.z) < 0.069)) crowded++;
    }
  }
}
ok(fields >= 40, `só ${fields} peças de seara`);
ok(worst <= 0.08, `clareira de ${worst.toFixed(3)} de raio no trigal (até 0,08)`);
ok(built > 200 && crowded === 0, `${crowded} de ${built} construções com trigo dentro`);

// Cafezal (pedido do Roger de 31/12/2026): os pés em fileiras paralelas a 0,15, quase encostados, com a rua livre entre elas. O rumo é
// achado pelas próprias plantas, sem ler o do `tileBuilder`.
let groves = 0, crooked = 0, gaps = 0, links = 0;
const brasil = themeById('brasil');
for (let s = 0; s < 260 && groves < 12; s++) {
  const b = buildTile([F, F, F, F, F, F], 700 + s * 41, brasil, { detail: 1, houses: [] });
  const pts = b.decos.filter((d) => /^crop:coffee/.test(d.key));
  if (pts.length < 60) continue;
  groves++;
  let best = Infinity, sin = 0, cos = 1;
  for (let k = 0; k < 720; k++) {
    const a = (k * Math.PI) / 720, sn = Math.sin(a), cs = Math.cos(a);
    // Desvio de cada pé até a fileira mais perto (a meio passo do centro da peça).
    const off = pts.reduce((m, d) => { const o = (d.z * cs - d.x * sn) / 0.15 - 0.5; return m + (o - Math.round(o)) ** 2; }, 0);
    if (off < best) [best, sin, cos] = [off, sn, cs];
  }
  const rows = new Map<number, number[]>();
  for (const d of pts) {
    const o = (d.z * cos - d.x * sin) / 0.15 - 0.5, n = Math.round(o);
    if (Math.abs(o - n) > 0.12) crooked++;
    rows.set(n, [...(rows.get(n) ?? []), d.x * cos + d.z * sin]);
  }
  for (const r of rows.values()) r.sort((x, y) => x - y).forEach((t, k) => { if (k) (links++, t - r[k - 1] > 0.1 && gaps++); });
}
ok(groves >= 8, `só ${groves} cafezais na amostra`);
ok(crooked === 0, `${crooked} pés de café fora da fileira`);
ok(gaps <= links * 0.08, `${gaps} de ${links} falhas nas fileiras do cafezal`);

// O canteiro da abadia: a lavanda da lavoura, em fileiras junto do prédio.
const provenca = themeById('provenca'), egg = provenca.eggs!.find((e) => e.id === 'abadia-da-lavanda')!, fx = egg.effect.find((x) => x.kind === 'kit')!;
ok(!!fx.bed, 'a abadia perdeu o canteiro');
let beds = 0;
for (let s = 0; s < 12; s++) {
  const b = buildTile([F, F, F, F, G, G], 40 + s * 11, provenca, { detail: 1, houses: [], eggs: [{ id: egg.id, kit: fx.kit, scale: fx.scale, size: fx.size, where: fx.where, bed: fx.bed }] });
  const kit = b.decos.find((d) => d.key === 'egg:abadia');
  if (!kit) continue;
  const i = b.decos.indexOf(kit), rows = b.decos.slice(i + 1).filter((d) => d.key.startsWith('crop:lavender') && Math.hypot(d.x - kit.x, d.z - kit.z) < 0.36);
  if (rows.length >= 8) beds++;
}
ok(beds >= 6, `só ${beds} de 12 abadias com o canteiro de lavanda`);

if (fails) {
  console.error(`seara: ${fails} falha(s)`);
  process.exit(1);
}
console.log(`seara: ${fields} campos sem clareira (pior vão ${worst.toFixed(3)}), ${built} construções livres do trigo, ${beds} canteiros da abadia`);
