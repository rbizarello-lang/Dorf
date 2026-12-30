// Peças de época (`Theme.epoch`, `Theme.platform`): cada desenho monta dentro do teto de triângulos, com o pé no chão e na área da peça de
// hoje; a coluna grega não sobra em tema nenhum; a peça usa o lote certo na estrada e no trilho; e o sorteio do resto da peça não muda.
import * as THREE from 'three/webgpu';
import { T } from '../src/core/tiles';
import { EPOCH_ALT, EPOCH_KEY, epochFlame, NO_WHEEL } from '../src/render/kits/epoca';
import { Lib } from '../src/render/lib';
import { buildTile, type BuildOpts } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';
import type { EpochPiece, Theme } from '../src/themes/types';

let fails = 0;
const ok = (c: boolean, msg: string) => { if (!c) { fails++; console.error('FALHOU:', msg); } };

/** [triângulos no máximo, raio no chão, quanto pode descer abaixo do pé]. */
const LIMIT: Record<EpochPiece, [number, number, number]> = {
  well: [900, 0.075, 0.004], station: [900, 0.14, 0.004], terminus: [760, 0.17, 0.004], ruin: [1000, 0.15, 0.012], treasure: [1200, 0.12, 0.004], coin: [500, 0.05, 0.05], watermill: [2600, 0.2, 0.02], lighthouse: [2700, 0.165, 0.02],
};
const lib = new Lib();
const used = new Set<string>(), weights: string[] = [];
const box = new THREE.Box3();
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const epoch = theme.epoch ?? {};
  ok(!!epoch.ruin, `${theme.id}: a ruína é a do lugar, não a de colunas gregas`);
  for (const [piece, choice] of Object.entries(epoch) as [EpochPiece, { kit: string; both?: true; base?: string }][]) {
    ok(!used.has(choice.kit), `${choice.kit}: um desenho por tema`);
    used.add(choice.kit);
    const g = lib.geo(EPOCH_KEY[piece] + (choice.both || piece === 'station' ? EPOCH_ALT : ''));
    ok(!!g, `${theme.id}: monta ${choice.kit}`);
    if (!g) continue;
    const pos = g.getAttribute('position'), tris = (g.index ? g.index.count : pos.count) / 3, [top, reach, low] = LIMIT[piece];
    box.setFromBufferAttribute(pos as THREE.BufferAttribute);
    let far = 0, bad = 0;
    for (let i = 0; i < pos.count; i++) { far = Math.max(far, Math.hypot(pos.getX(i), pos.getZ(i))); if (![pos.getX(i), pos.getY(i), pos.getZ(i)].every(Number.isFinite)) bad++; }
    weights.push(`${choice.kit} ${tris}`);
    ok(!bad, `${theme.id}: ${choice.kit} sem vértice inválido`);
    ok(tris <= top, `${theme.id}: ${choice.kit} com ${tris} triângulos (teto ${top})`);
    ok(far <= reach, `${theme.id}: ${choice.kit} cabe na área (${far.toFixed(3)} de ${reach})`);
    // No dique a parada tem muro de arrimo até o pé do aterro.
    const sunk = piece === 'station' && theme.road === 'dike' ? 0.05 : low;
    ok(box.min.y > -sunk && (piece === 'coin' || box.min.y < 0.006), `${theme.id}: pé de ${choice.kit} em ${box.min.y.toFixed(4)}`);
  }
  // À noite: a torre de fogo abre a sua poça de luz; o facho que gira é só do farol.
  const tower = epoch.lighthouse;
  if (tower) ok(!!lib.lamp(EPOCH_KEY.lighthouse + (tower.both ? EPOCH_ALT : '')), `${theme.id}: a torre ilumina o chão`);
  ok(lib.beacon === (!tower || !!tower.both), `${theme.id}: facho só onde há farol`);
  if (theme.platform) {
    const g = lib.geo('station')!, tris = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    weights.push(`plataforma ${theme.id} ${tris}`);
    ok(tris > 300 && tris <= 900, `${theme.id}: plataforma aprimorada com ${tris} triângulos`);
  }
  ok(!!theme.platform === (theme.vehicle === 'steam' || !!theme.railway), `${theme.id}: plataforma só nos temas de trem`);
}

// A troca não mexe no resto da peça: tirando os lotes da troca (com a chama das torres, e a roda do que não usa roda), a lista é a mesma.
const EPOCH = new Set(Object.values(EPOCH_KEY).flatMap((k) => [k, k + EPOCH_ALT]));
const MIX = [T.Rail, T.Village, T.Grass, T.Village, T.Water, T.Field, T.Forest, T.Village];
let both = 0, swapped = 0, total = 0;
const lit = new Set<string>();
for (const theme of THEMES) {
  const plain: Theme = { ...theme, epoch: undefined, platform: undefined };
  const seen: Record<string, number> = {};
  for (let s = 1; s <= 160; s++) {
    const edges = Array.from({ length: 6 }, (_, i) => MIX[(s * (i + 3) + (s >> i)) % MIX.length]);
    const cases: BuildOpts[] = [{}, { site: 'ruin' }, { site: 'treasure' }, { special: 'watermill' }, { special: 'lighthouse' }, ...(theme.railway ? [{ railway: true } as BuildOpts] : [])];
    const opts: BuildOpts = { ...cases[s % cases.length], houses: lib.houseMeta };
    const list = (t: Theme) => buildTile(edges, s * 7919, t, opts).decos;
    const now = list(theme), was = list(plain);
    const rest = (l: typeof now) => l.filter((d) => !EPOCH.has(d.key) && d.key !== 'wheel' && d.key !== 'flame').map((d) => `${d.key}@${d.x.toFixed(4)},${d.z.toFixed(4)},${d.ry.toFixed(3)}`).join('|');
    ok(rest(now) === rest(was), `${theme.id}, semente ${s}: o resto da peça não muda`);
    // A torre com fogo leva a chama no alto, e só ela.
    const fire = epochFlame(theme), tower = now.find((d) => d.key === EPOCH_KEY.lighthouse + (theme.epoch?.lighthouse?.both ? EPOCH_ALT : '')), flames = now.filter((d) => d.key === 'flame');
    ok(flames.length === +!!(fire && tower) && flames.every((d) => d.y > tower!.y + 0.3), `${theme.id}, semente ${s}: ${flames.length} chamas na peça`);
    if (flames.length) lit.add(theme.id);
    const spots = (l: typeof now) => l.filter((d) => EPOCH.has(d.key)).map((d) => `${d.key.replace(EPOCH_ALT, '')}@${d.x.toFixed(4)},${d.z.toFixed(4)}`).join('|');
    ok(spots(now) === spots(was), `${theme.id}, semente ${s}: as peças de época ficam no lugar das de hoje`);
    for (const d of now) if (EPOCH.has(d.key)) { seen[d.key] = (seen[d.key] ?? 0) + 1; total++; }
    if (opts.special === 'watermill' && theme.epoch?.watermill && NO_WHEEL.has(theme.epoch.watermill.kit) && !theme.epoch.watermill.both) ok(!now.some((d) => d.key === 'wheel' && d.sx === 1.7), `${theme.id}: sem a roda grande`);
    const rail = theme.vehicle === 'steam' || !!opts.railway;
    if (theme.road === 'dike') for (const d of now) if (d.key.startsWith('station')) ok(d.y > 0.04, `${theme.id}: a parada fica em cima do dique, não enterrada nele`);
    if (theme.epoch?.station) for (const d of now) if (d.key.startsWith('station')) ok(d.key === (rail ? 'station' : 'station' + EPOCH_ALT), `${theme.id}: na ${rail ? 'via de trilho, a plataforma' : 'estrada, a parada do lugar'}`);
  }
  for (const [piece, choice] of Object.entries(theme.epoch ?? {}) as [EpochPiece, { both?: true }][]) {
    if (choice.both && piece === 'well') { both++; ok(!!seen.well && !!seen['well' + EPOCH_ALT], `${theme.id}: os dois poços aparecem (${seen.well}, ${seen['well' + EPOCH_ALT]})`); }
    if (!choice.both && piece !== 'coin') swapped++;
  }
}
ok(lit.size === 5, `chama em ${[...lit].join(', ')}: cinco temas têm torre de fogo`);
ok(both === 2 && swapped > 20 && total > 400, `cobertura: ${both} temas com dois poços, ${swapped} trocas, ${total} peças de época`);
console.log(weights.join(', '));
if (fails) { console.error(`${fails} falha(s)`); process.exit(1); }
console.log('epoca ok');
