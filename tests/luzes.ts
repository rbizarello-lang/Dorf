// Luz de rua (`Theme.streetLight`, estudo da luz, onda 2): o lampião, o braseiro ou a tocha de cada tema. O kit monta, acende e
// cabe no orçamento; a luz fica dentro da peça, fora das casas e longe das outras luzes; não depende da camada dos detalhes
// vivos (a poça dela é pintada no mapa do chão uma vez só: a luz não pode mudar de lugar quando o mapa cresce); não mexe no chão
// nem no resto da decoração, fora o bicho solto que ficaria encostado nela e dá um passo para o lado (`spaceHerd`); e a chave de antes (`setStreetBase`) devolve a peça de antes, com a lanterna comum na estrada.
// A chave de antes também tira a fogueira da praça (camada 3 dos detalhes). E a poça de uma luz sai do mapa do chão como entrou
// (`GroundMap.unlantern`): a peça refeita que muda uma luz de lugar não deixa mancha de luz sem fonte.
import { INR, edgeMid } from '../src/core/hex';
import { T } from '../src/core/tiles';
import { GroundMap, GROUND_EXTENT, GROUND_SIZE } from '../src/render/groundMap';
import { BODY, STREET_LIGHT } from '../src/render/lib';
import { streetLightGeometry } from '../src/render/kits/luzes';
import { buildTile, FOOT_HALF, setStreetBase, type Deco } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';
import type { StreetLight, Theme } from '../src/themes/types';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    if (fails < 40) console.error('FALHOU:', msg);
  }
};
const same = (a: ArrayLike<number>, b: ArrayLike<number>) => a.length === b.length && Array.prototype.every.call(a, (v: number, i: number) => v === b[i]);
const one = (d: Deco) => `${d.key}:${d.x.toFixed(6)},${d.y.toFixed(6)},${d.z.toFixed(6)},${d.ry.toFixed(5)},${d.sx.toFixed(5)},${d.anim ?? ''}`;
const sig = (list: Deco[]) => list.map(one).join('|');

// --- Os kits: cada um monta, tem o que acende (brilho cheio: é o que dá a poça), pé no chão, altura de lampião e poucos triângulos.
const weights: string[] = [];
const KITS: StreetLight[] = ['lampiao', 'braseiro', 'andon', 'braco', 'tocha', 'alpina', 'ferragem', 'poste', 'nicho'];
const MAX_TRIS = 180;
for (const k of KITS) {
  const g = streetLightGeometry(k);
  const pos = g.getAttribute('position'), glow = g.getAttribute('glow'), tint = g.getAttribute('tint');
  const tris = (g.index ? g.index.count : pos.count) / 3;
  let y0 = Infinity, y1 = -Infinity, reach = 0, lit = 0, tinted = 0;
  for (let i = 0; i < pos.count; i++) {
    y0 = Math.min(y0, pos.getY(i));
    y1 = Math.max(y1, pos.getY(i));
    reach = Math.max(reach, Math.hypot(pos.getX(i), pos.getZ(i)));
    if (glow.getX(i) > 0.9) lit++;
    if (tint.getX(i) > 0.5) tinted++;
  }
  weights.push(`${k} ${tris}`);
  ok(tris > 20 && tris <= MAX_TRIS, `${k}: ${tris} triângulos (teto ${MAX_TRIS})`);
  ok(Math.abs(y0) < 1.5e-3, `${k}: pé no chão (${y0})`);
  ok(y1 >= 0.11 && y1 <= 0.18, `${k}: altura de lampião (${y1.toFixed(3)})`);
  ok(reach <= 0.075, `${k}: cabe no lugar dele (${reach.toFixed(3)})`);
  ok(lit >= 6, `${k}: tem o que acende (${lit} vértices)`);
  ok(tinted >= 12, `${k}: o corpo leva a cor do tema (${tinted} vértices)`);
}
ok(new Set(THEMES.map((t) => t.streetLight?.kit)).size === THEMES.length, 'cada tema tem a sua luz de rua, e nenhum par divide o kit');

// --- O lugar das luzes.
const base = { detail: 0.4, houses: [] };
const G = T.Grass, F = T.Forest, C = T.Field, V = T.Village, W = T.Water, R = T.Rail;
const layouts: T[][] = [
  [V, V, V, G, G, F],
  [V, V, V, V, G, G],
  [V, V, V, V, V, V],
  [C, C, V, V, G, F],
  [V, G, G, G, G, F],
  [V, W, V, G, W, G],
  [V, W, V, V, W, C],
  [V, R, G, C, R, G],
  [V, R, V, V, R, G],
  [C, C, C, G, G, G],
  [F, F, F, G, W, W],
  [F, R, F, G, R, C],
];
const SEEDS = 40;
const inHex = (x: number, z: number, m: number) => [0, 1, 2, 3, 4, 5].every((e) => {
  const [mx, mz] = edgeMid(e);
  return (x * mx + z * mz) / INR < INR - m;
});
const isLamp = (d: Deco) => d.key === STREET_LIGHT;

const totals: string[] = [];
let stepped = 0, pieces = 0;
for (const theme of THEMES) {
  if (!theme.streetLight) continue;
  const bare: Theme = { ...theme, details: undefined };
  const none: Theme = { ...bare, streetLight: undefined };
  let lamps = 0, villages = 0, withLamp = 0, most = 0;
  for (const edges of layouts) {
    const village = edges.includes(V), roaded = edges.includes(R);
    for (let seed = 1; seed <= SEEDS; seed++) {
      const where = `${theme.id} ${edges.join('')}/${seed}`;
      setStreetBase(false);
      const tiers = [0, 3].map((tier) => buildTile(edges, seed, theme, { ...base, tier }));
      const plain = buildTile(edges, seed, bare, base), off = buildTile(edges, seed, none, base);
      setStreetBase(true);
      const before = buildTile(edges, seed, bare, base);
      setStreetBase(false);
      const mine = plain.decos.filter(isLamp);
      pieces++;
      // A chave de antes devolve a peça de antes: é a do tema sem a luz de rua.
      ok(sig(before.decos) === sig(off.decos) && same(before.pos, off.pos), `a chave de antes devolve a peça de antes (${where})`);
      ok(!before.decos.some(isLamp), `com a chave de antes não há luz de rua (${where})`);
      // O chão, a água e o resto da decoração não mudam; na estrada dos temas com `roadLamps` a luz toma o lugar da lanterna comum.
      ok(same(plain.pos, off.pos) && same(plain.col, off.col) && same(plain.water, off.water), `o chão e a água não mudam (${where})`);
      const withLight = plain.decos.filter((d) => !isLamp(d)), without = off.decos.filter((d) => d.key !== 'lantern');
      if (sig(withLight) !== sig(without)) {
        // Só o rebanho solto pode mudar, e só se um bicho ficaria encostado na luz: ele (e quem ele empurra) sai de perto dela.
        const moved = without.flatMap((d, i) => withLight[i] && one(d) !== one(withLight[i]) ? [[d, withLight[i]]] : []);
        const byLamp = (d: Deco) => mine.some((l) => Math.hypot(l.x - d.x, l.z - d.z) < 0.065);
        ok(withLight.length === without.length && moved.every(([a, b]) => a.key === 'animal' && b.key === 'animal' && !byLamp(b)) && moved.some(([a]) => byLamp(a)),
          `o resto da decoração não muda (${where})`);
        stepped++;
      }
      ok(!plain.decos.some((d) => d.key === 'lantern'), `a lanterna comum sai da estrada (${where})`);
      // A luz não depende da camada dos detalhes: em toda camada, as mesmas, no mesmo lugar.
      for (const b of tiers) ok(sig(b.decos.filter(isLamp)) === sig(mine), `a luz não muda com a camada (${where})`);
      // Sem vila e sem estrada de `roadLamps`, nada.
      if (!village && !(roaded && theme.roadLamps)) ok(!mine.length, `sem vila não há luz de rua (${where})`);
      const walls = plain.decos.filter((d) => d.key.startsWith('wall:')).map((o) => {
        const body = BODY[theme.houses[Number(o.key.slice(5))].body];
        return { x: o.x, z: o.z, cs: Math.cos(o.ry), sn: Math.sin(o.ry), hw: body.w * o.sx * FOOT_HALF, hd: body.d * o.sz * FOOT_HALF };
      });
      mine.forEach((d, i) => {
        ok(inHex(d.x, d.z, 0.04), `a luz fica dentro da peça (${where})`);
        ok(walls.every((h) => Math.abs((d.x - h.x) * h.cs - (d.z - h.z) * h.sn) > h.hw + 0.02 || Math.abs((d.x - h.x) * h.sn + (d.z - h.z) * h.cs) > h.hd + 0.02), `a luz fica fora das casas (${where})`);
        ok(mine.every((o, j) => j <= i || Math.hypot(o.x - d.x, o.z - d.z) > 0.18), `duas luzes não se encostam (${where})`);
        ok(d.sx === 1 && d.sy === 1 && d.sz === 1, `a luz sai no tamanho do kit (${where})`);
      });
      if (village) {
        villages++;
        lamps += mine.length;
        if (mine.length) withLamp++;
        most = Math.max(most, mine.length);
      }
    }
  }
  const mean = lamps / villages;
  // Nem vila às escuras, nem um clarão por igual: perto de uma luz por peça de vila, e poucas por peça.
  ok(withLamp / villages > 0.45, `${theme.id}: a maioria das peças de vila tem luz (${((100 * withLamp) / villages).toFixed(0)}%)`);
  ok(mean >= 0.6 && mean <= (theme.roadLamps ? 2.2 : 1.6), `${theme.id}: luzes por peça de vila (${mean.toFixed(2)})`);
  ok(most <= (theme.roadLamps ? 6 : 3), `${theme.id}: teto de luzes numa peça (${most})`);
  totals.push(`${theme.id} ${mean.toFixed(2)} (${((100 * withLamp) / villages).toFixed(0)}%, máx. ${most})`);
}
// --- A fogueira da praça é da onda 2: a chave de antes a tira, e o resto da peça (com os detalhes ligados) fica como era.
let bonfires = 0;
const fires = (b: { decos: Deco[] }) => b.decos.filter((d) => d.key === 'fire').length;
for (const theme of THEMES) {
  if (!theme.details?.bonfire) continue;
  const noFire: Theme = { ...theme, streetLight: undefined, details: { ...theme.details, bonfire: undefined } };
  for (const edges of layouts.slice(0, 3)) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const opts = { ...base, tier: 3 };
      setStreetBase(false);
      const on = buildTile(edges, seed, theme, opts), ref = buildTile(edges, seed, noFire, opts);
      setStreetBase(true);
      const before = buildTile(edges, seed, theme, opts);
      setStreetBase(false);
      bonfires += fires(on) - fires(ref);
      ok(sig(before.decos) === sig(ref.decos), `a chave de antes tira a fogueira da praça (${theme.id} ${edges.join('')}/${seed})`);
    }
  }
}
ok(bonfires > 0, `a fogueira da praça aparece na amostra (${bonfires})`);

// --- A poça sai como entrou: duas poças que se cruzam, tira-se uma, e o mapa fica como o de só a outra (a menos do arredondamento).
{
  const both = new GroundMap(), only = new GroundMap();
  const A = [0.31, -0.42, 0.7, 0.1] as const, B = [0.42, -0.36, 0.62, 0.12] as const;
  both.lantern(...A);
  both.lantern(...B);
  both.unlantern(...A);
  only.lantern(...B);
  let worst = 0, lit = 0;
  for (let i = 3; i < GROUND_SIZE * GROUND_SIZE * 4; i += 4) {
    worst = Math.max(worst, Math.abs(both.data[i] - only.data[i]));
    if (only.data[i] > 8) lit++;
  }
  ok(lit > 20, `a poça de teste pinta o mapa (${lit} texels; alcance ${GROUND_EXTENT})`);
  ok(worst <= 3, `tirar uma poça deixa a vizinha como estava (pior diferença ${worst} de 255)`);
  both.unlantern(...B);
  let left = 0;
  for (let i = 3; i < GROUND_SIZE * GROUND_SIZE * 4; i += 4) left = Math.max(left, both.data[i]);
  ok(left <= 3, `sem luz nenhuma o mapa volta ao escuro (resto ${left} de 255)`);
}

ok(stepped <= pieces * 0.002, `bicho que se afasta da luz é exceção (${stepped} de ${pieces} peças)`);
console.log(`bicho que se afastou da luz: ${stepped} de ${pieces} peças`);
console.log(`triângulos por kit: ${weights.join(' · ')}`);
console.log(`luzes de rua por peça de vila: ${totals.join(' · ')}`);
console.log(fails ? `FALHAS: ${fails}` : 'luzes: tudo certo');
process.exit(fails ? 1 : 0);
