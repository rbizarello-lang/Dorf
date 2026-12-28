// Os números dos avisos de uma jogada (src/ui/placeNotes.ts). Joga partidas inteiras em todos os modos, com as cartas da era, e confere,
// jogada a jogada, que as peças ESCRITAS nos avisos somam as que entraram na pilha, e que cada interação diz o que rendeu. Antes, a
// interação dizia "+5" mesmo valendo 8, 10 ou 13 (estação e carta), a missão e o sítio esqueciam a peça a mais das cartas, e a
// Partida rápida prometia peças que não entram.
import type { PlaceResult } from '../src/core/board';
import { BLESSING, type BlessingId } from '../src/core/blessings';
import { Game } from '../src/core/game';
import { MODES, modeById, type ModeId } from '../src/core/modes';
import type { SynKind } from '../src/core/synergy';
import { SPECIAL_KINDS } from '../src/core/specials';
import { themeById } from '../src/themes/themes';
import { placeNotes, siteText, stackGrows, tilesSuffix } from '../src/ui/placeNotes';
import { gameRules } from '../src/ui/save';
import { DEFAULT_VOYAGE } from '../src/ui/voyage';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c && ++fails <= 20) console.error('FALHOU:', msg);
};

/** As peças escritas num aviso ("+3 peças", "+1 peça"). */
const written = (text: string) => [...text.matchAll(/\+(\d+) peça/g)].reduce((n, m) => n + Number(m[1]), 0);

/** O valor de uma interação, refeito aqui: a regra do modo, os 5 da carta do tipo e os 3 da estação dela (a cada 20 jogadas). */
const SEASON: SynKind[] = ['apiary', 'mill', 'lumber', 'pasture'];
function worthOf(g: Game, kind: SynKind, index: number, cards: readonly BlessingId[]) {
  const R = g.rules;
  const season = R.seasonLock ?? Math.floor((index - 1) / 20) % 4;
  return R.synergyPoints + (R.synergyBonus[kind] ?? 0) + (cards.includes(kind) ? 5 : 0) + (R.seasonBonus && SEASON[season] === kind ? 3 : 0);
}

const seen = { card: 0, season: 0, pilgrims: 0, cartographers: 0, eras: 0, quests: 0, sites: 0, specials: 0, wonders: 0, produced: 0, deliveries: 0, mute: 0 };

/** Confere os avisos de uma jogada já feita: `stack` e `cards` são os de antes dela. */
function check(g: Game, res: PlaceResult, at: string, stack: number, cards: readonly BlessingId[]) {
  const grows = stackGrows(g.rules);
  const notes = placeNotes(res, {
    rules: g.rules, closedBack: g.board.closedBack, fairWaits: false,
    questLabel: () => 'missão', routeLabel: (rt) => `rota${tilesSuffix(grows ? rt.tiles : 0)}`, eraName: (i) => `era ${i}`, levelName: (i) => `nome ${i}`,
    siteName: (k) => k, specialName: (k) => k, wonderName: 'maravilha',
  });
  const said = notes.reduce((sum, t) => sum + written(t.text), 0) + (grows ? res.closedBack.reduce((a, b) => a + b, 0) : 0);
  ok(said === (grows ? res.tilesGained : 0), `${at}: os avisos somam ${said} peças e entraram ${grows ? res.tilesGained : 0} (${notes.map((t) => t.text).join(' | ')})`);
  if (grows) ok(g.stack === stack + said - 1, `${at}: a pilha andou ${g.stack - stack} e os avisos disseram ${said}`);
  ok(!notes.some((t) => /\+0/.test(t.text)), `${at}: nenhum aviso promete "+0"`);
  ok(!notes.some((t) => /:\s*$/.test(t.text)), `${at}: nenhum aviso acaba no nome, sem dizer o que rendeu (${notes.map((t) => t.text).join(' | ')})`);

  ok(res.synergyGains.length === res.synergies.length, `${at}: um valor por interação`);
  res.synergies.forEach((s, i) => {
    const worth = worthOf(g, s.kind, res.placed.index, cards);
    ok(res.synergyGains[i] === worth, `${at}: ${s.kind} rende ${worth} e o aviso diz ${res.synergyGains[i]}`);
    if (cards.includes(s.kind)) seen.card++;
    if (worth % 5 === 3) seen.season++;
  });

  if (res.questsDone.length) seen.quests++;
  if (res.questsDone.length && cards.includes('pilgrims')) seen.pilgrims++;
  if (res.site) seen.sites++;
  if (res.site && cards.includes('cartographers')) seen.cartographers++;
  if (res.eraUp !== null) seen.eras++;
  if (res.special) seen.specials++;
  if (res.wonder?.done) seen.wonders++;
  if (res.produced) seen.produced++;
  if (res.deliveries.length) seen.deliveries++;
  if (!grows && notes.length) seen.mute++;
}

function play(mode: ModeId, theme: string, seed: number, max: number, prefer: readonly BlessingId[], specials = [...SPECIAL_KINDS]) {
  const g = new Game(seed, gameRules(themeById(theme), seed, modeById(mode), DEFAULT_VOYAGE), specials);
  for (let n = 0; n < max && !g.over; n++) {
    const best = g.rankMoves(1)[0];
    if (!best) break;
    g.rot = best.rot;
    const cards = [...g.board.blessings], stack = g.stack;
    const res = g.place(best.q, best.r) as PlaceResult;
    check(g, res, `${mode}/${theme}/${seed}, jogada ${n + 1}`, stack, cards);
    while (g.discardIfStuck());
    while (g.offers.length) g.choose(prefer.includes(g.offers[0][1]) ? 1 : 0);
  }
}

const REWARD: BlessingId[] = ['pilgrims', 'cartographers'];
const SYN: BlessingId[] = ['lumber', 'mill', 'pasture', 'apiary'];
const THEMES = ['holanda', 'egito', 'brasil', 'inverno', 'provenca', 'novainglaterra', 'capadocia', 'oriental', 'chamonix'];
MODES.forEach((m, i) => play(m.id, THEMES[i % THEMES.length], 100 + i, 90, REWARD));
for (let i = 0; i < 3; i++) play('classico', THEMES[i], 500 + i, 220, REWARD);
for (let i = 0; i < 3; i++) play('classico', THEMES[i + 3], 600 + i, 120, SYN);

// Sementes em que o ranking fecha um frete (as de cima não fecham nenhum).
for (const seed of [7, 11]) play('entrepostos', 'holanda', seed, 20, REWARD, []);

// Sem cobertura, as contas acima passariam à toa.
for (const [k, n] of Object.entries(seen)) ok(n > 0, `as partidas passam por: ${k}`);

// O prêmio das cartas, no papel.
ok(siteText('ruin', 3) === siteText('ruin', 2).replace('+2 peças', '+3 peças') && !siteText('ruin', 0).includes('peça'), 'o sítio escreve as peças que recebe');
ok(siteText('treasure', 0).length > 0, 'o tesouro diz algo onde a pilha não cresce');
ok(tilesSuffix(1) === ' · +1 peça' && tilesSuffix(2) === ' · +2 peças' && tilesSuffix(0) === '', 'singular, plural e nada');
ok(BLESSING.synergy === 5 && BLESSING.quest === 2 && BLESSING.site === 1, 'os números das cartas são os que o oráculo usa');

if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log('avisos da jogada:', JSON.stringify(seen));
