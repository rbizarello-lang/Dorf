// Ritmo do mundo (A4 da direção de arte, `src/core/worldRhythm.ts`): quando a estação anima, que caminho ela faz e quanto dura;
// a curva das trocas; as velocidades das camadas do vento. Só aparência: nada disso vai ao save nem ao replay.
import * as THREE from 'three/webgpu';
import { gustAt } from '../src/render/gust';
import { FLAP_H0, flapTint } from '../src/render/flap';
import { Lib } from '../src/render/lib';
import { themeById } from '../src/themes/themes';
import { DAY_SLOW, DAY_SPAN, DayCycle, PASSAGE, PASSAGE_LINGER, PASSAGE_STOPS, nextHour, passageAt, passageHour, restHour } from '../src/core/worldRhythm';
import { hourOf } from '../src/render/townDay';
import { SEASON_DRIFT, seasonAt, seasonDrift } from '../src/core/seasons';
import { GROW, HOUR_FADE, SEASON_FADE, growDelay, growEase, growMix, onlyMoved, seedShape, WIND_FREQ, WIND_SPEED, fadeEase, newSeasonFade, seasonAnimates, seasonFading, seasonIndex, stepSeason, windAngle, windSlide } from '../src/core/worldRhythm';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    if (fails < 40) console.error('FALHOU:', msg);
  }
};
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;

// Curva: começa e termina parada, sobe sem voltar.
ok(fadeEase(0) === 0 && fadeEase(1) === 1 && fadeEase(-2) === 0 && fadeEase(3) === 1, 'fadeEase fora de [0, 1] ou nas pontas');
let prev = 0;
for (let i = 1; i <= 1000; i++) {
  const v = fadeEase(i / 1000);
  ok(v >= prev, `fadeEase desce em ${i / 1000}`);
  prev = v;
}
ok(fadeEase(0.001) < 1e-7 && 1 - fadeEase(0.999) < 1e-7, 'fadeEase não para nas pontas (quina na entrada ou na saída)');
ok(near(fadeEase(0.5), 0.5), 'fadeEase não é simétrica');

// Dia e noite: a passagem corre pelas horas do meio, na ordem, sem salto, e a vila vive cada uma delas.
ok(['dawn', 'aurora', 'day', 'golden'].every((h) => restHour(h) === 'day') && ['dusk', 'night'].every((h) => restHour(h) === 'night') && restHour('lixo') === 'day', 'restHour');

// --- O dia que passa sozinho ---------------------------------------------------
{
  // Cada metade comporta a passagem lenta, a vila na última hora dela e ainda sobra luz parada: senão o dia seria só entardecer.
  for (const to of ['day', 'night'] as const) ok(DAY_SPAN[to] > PASSAGE * DAY_SLOW + PASSAGE_LINGER[to] + 60, `a metade ${to} não comporta a passagem`);
  // Duas voltas inteiras, com passos de tamanhos diferentes: as trocas caem no mesmo instante e alternam.
  for (const dt of [1 / 60, 0.25]) {
    const c = new DayCycle(true), at: number[] = [];
    let hour: 'day' | 'night' = 'day', t = 0;
    for (; t < 1200 + dt; t += dt) {
      const n = c.step(dt, hour);
      if (n) {
        ok(n !== hour, 'o ciclo pediu a hora em que já estava');
        hour = n;
        at.push(t);
      }
    }
    ok(at.length === 4 && [360, 600, 960, 1200].every((x, i) => Math.abs(at[i] - x) < 1), `trocas em ${at.map((x) => x.toFixed(1))}`);
  }
  // Fixo, não anda; posto na hora, a metade recomeça inteira.
  const still = new DayCycle(false);
  let moved = false;
  for (let i = 0; i < 4000; i++) moved ||= still.step(0.25, 'day') !== null;
  ok(!moved, 'a hora fixa andou');
  const c = new DayCycle(true, { day: 10, night: 10 });
  for (let i = 0; i < 36; i++) c.step(0.25, 'day');
  c.restart();
  ok(c.step(5, 'day') === null && c.step(5, 'day') === 'night', 'a espera não recomeçou');
  ok(new DayCycle(true).slow('night') === DAY_SLOW && c.slow('day') * PASSAGE < 10, 'a passagem não cabe na metade');
  // O botão dá a volta em três toques, partindo do dia ou da noite, e nenhum estado se repete no caminho.
  for (const from of ['day', 'night'] as const) {
    let s = { auto: true, flipped: false, hour: from as 'day' | 'night' };
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) {
      s = nextHour(s.auto, s.flipped, s.hour);
      seen.push(s.auto ? 'auto' : s.hour);
    }
    ok(seen.join() === `${from === 'day' ? 'night,day' : 'day,night'},auto`, `botão a partir de ${from}: ${seen}`);
  }
}
for (const to of ['night', 'day'] as const) {
  let at = 0;
  for (let i = 0; i <= 2400; i++) {
    const { leg, k } = passageAt(to, i / 2400);
    ok(k >= 0 && k <= 1 && leg + k >= at - 1e-9 && leg + k - at < 0.01, `passagem para ${to}: salto ou volta em ${i / 2400}`);
    at = leg + k;
  }
  ok(near(at, PASSAGE_STOPS[to].length + 1), `passagem para ${to} não chega ao fim`);
  const seen: string[] = [], secs: Record<string, number> = {};
  for (let t = 0; t < PASSAGE + PASSAGE_LINGER[to] + 5; t += 0.1) {
    const h = passageHour(to, t);
    if (seen[seen.length - 1] !== h) seen.push(h);
    secs[hourOf(h)] = (secs[hourOf(h)] ?? 0) + 0.1;
  }
  ok(seen.join() === (to === 'night' ? 'day,golden,dusk,night' : 'night,dawn,day'), `passagem para ${to}: horas ${seen.join()}`);
  // `townDay.ts` chama a vila de volta em até 60 s ao entardecer: a hora tem de durar perto disso.
  ok(to === 'night' ? secs.entardecer > 50 : secs.manha > 90, `passagem para ${to}: a vila não tem tempo de viver a hora (${JSON.stringify(secs)})`);
}

/** Roda a troca: estação `a` com `n` peças, depois uma peça a mais e a estação `b`; devolve os valores desenhados a cada `dt`. */
function run(a: 0 | 1 | 2 | 3, b: 0 | 1 | 2 | 3, n: number, dt: number, seconds: number, animate = true) {
  const f = newSeasonFade();
  stepSeason(f, a, n, 0, animate);
  const out: number[] = [];
  for (let t = 0; t < seconds - 1e-9; t += dt) out.push(stepSeason(f, b, n + 1, dt, animate));
  return { f, out };
}

// A jogada que vira a estação anima, para a frente, e chega exatamente na nova em SEASON_FADE s.
for (const a of [0, 1, 2, 3] as const) {
  const b = ((a + 1) % 4) as 0 | 1 | 2 | 3;
  const { f, out } = run(a, b, 40, 0.05, SEASON_FADE + 1);
  ok(out[0] !== b && out[0] !== a, `${a}→${b}: não animou`);
  ok(out[out.length - 1] === b && !seasonFading(f), `${a}→${b}: não terminou exatamente na nova estação`);
  const end = Math.round(SEASON_FADE / 0.05) - 1;
  ok(out[end] === b, `${a}→${b}: não terminou em ${SEASON_FADE} s`);
  ok(seasonFading((() => {
    const g = newSeasonFade();
    stepSeason(g, a, 40, 0, true);
    stepSeason(g, b, 41, SEASON_FADE / 2, true);
    return g;
  })()), `${a}→${b}: seasonFading falso no meio da troca`);
  // Caminho: só entre a e a + 1 (dando a volta no inverno), sem passar por outra estação e sem salto maior que a curva permite.
  let last = a as number;
  for (const v of out) {
    ok(v >= 0 && v < 4, `${a}→${b}: ${v} fora de [0, 4)`);
    const step = (v - last + 4) % 4;
    ok(step >= -1e-12 && step < 0.05, `${a}→${b}: passo de ${step} num quadro de 0,05 s (salto ou volta)`);
    const along = (v - a + 4) % 4;
    ok(along <= 1 + 1e-12, `${a}→${b}: passou por outra estação (${v})`);
    last = v;
  }
}

// Inverno → primavera nunca passa pelo outono (o material lê a primavera dando a volta: 3,5 é meio inverno, meio primavera).
{
  const { out } = run(3, 0, 60, 0.1, SEASON_FADE);
  ok(out.every((v) => v >= 3 || v === 0), 'inverno → primavera passou por valores abaixo de 3');
}

// O resultado não depende do tamanho do passo (quadros de 60 ou de 20 por segundo chegam ao mesmo ponto no mesmo instante).
{
  const a = run(1, 2, 30, 0.05, 2).out, b = run(1, 2, 30, 0.1, 2).out;
  ok(near(a[a.length - 1], b[b.length - 1]), `a troca depende do passo: ${a[a.length - 1]} × ${b[b.length - 1]}`);
}

// Quando NÃO anima: sem a chave, carregar ou `?auto` (várias peças de um passo), voltar muitas peças, pular estação.
{
  const off = run(1, 2, 40, 0.05, 1, false).out;
  ok(off.every((v) => v === 2), 'sem a fusão a estação não trocou de uma vez');
  const f = newSeasonFade();
  stepSeason(f, 0, 2, 0, true);
  ok(stepSeason(f, 2, 50, 0.05, true) === 2 && !seasonFading(f), 'carregar partida (muitas peças de uma vez) animou');
  ok(stepSeason(f, 1, 40, 0.05, true) === 1 && !seasonFading(f), 'voltar várias peças animou');
  ok(stepSeason(f, 3, 41, 0.05, true) === 3 && !seasonFading(f), 'pular duas estações numa peça animou');
  // Uma peça a mais sem trocar de estação não mexe em nada.
  ok(stepSeason(f, 3, 42, 0.05, true) === 3 && !seasonFading(f), 'peça sem troca de estação animou');
  ok(seasonAnimates(41, 1, 42, 2) && !seasonAnimates(41, 1, 43, 2) && !seasonAnimates(41, 1, 42, 3) && seasonAnimates(79, 3, 80, 0), 'seasonAnimates');
  // A primeira chamada (mapa novo) põe no lugar.
  const g = newSeasonFade();
  ok(stepSeason(g, 2, 1, 0.05, true) === 2 && !seasonFading(g), 'primeira estação animou');
}

// Troca nova no meio de uma troca (estação de uma peça só, `seasonLock` de teste): parte de onde estava, sem salto.
{
  const f = newSeasonFade();
  stepSeason(f, 0, 10, 0, true);
  stepSeason(f, 1, 11, 0.05, true);
  const mid = stepSeason(f, 1, 11, SEASON_FADE / 2, true);
  const next = stepSeason(f, 2, 12, 0.05, true);
  ok(next >= mid && next - mid < 0.05, `troca encadeada saltou de ${mid} para ${next}`);
}

ok(seasonIndex(0) === 0 && seasonIndex(3.6) === 0 && seasonIndex(2.4) === 2 && seasonIndex(2.6) === 3, 'seasonIndex');
// A troca é gradual (pedido do Roger, 28/12/2026): dez jogadas de uma estação cheia à seguinte, com a virada da regra (a do bônus) no meio.
{
  const span = 2 * SEASON_DRIFT;
  for (let i = 0; i < 400; i++) {
    const v = seasonDrift(i), next = seasonDrift(i + 1), rule = Math.floor(i / 20) % 4;
    ok(v >= 0 && v < 4 && seasonAt(i) === rule, `jogada ${i}: estação ${v}`);
    const step = (next - v + 4) % 4;
    ok(step < 1 / span + 1e-9, `jogada ${i}: a paisagem anda ${step.toFixed(3)} de estação numa peça só`);
    // A paisagem nunca discorda da regra por mais de meia estação, e na virada está a meio caminho.
    ok(Math.abs(((v - rule + 6) % 4) - 2) <= 0.5 + 1e-9, `jogada ${i}: desenho em ${v}, regra em ${rule}`);
    ok(seasonIndex(v) === rule, `jogada ${i}: quem decide por estação leria ${seasonIndex(v)}`);
  }
  const still = Array.from({ length: 400 }, (_, i) => seasonDrift(i)).filter((v) => Number.isInteger(v)).length;
  ok(still >= 200, `estação cheia em só ${still} de 400 jogadas`);
  ok([0, 1, 2, 3, 4].every((i) => seasonDrift(i) === 0), 'a partida começa na primavera cheia, sem resto de inverno');
  ok(near(seasonDrift(20), 0.5) && near(seasonDrift(80), 3.5), 'a virada não caiu no meio da passagem');
  for (const lock of [0, 1, 2, 3]) ok([0, 19, 20, 57].every((i) => seasonDrift(i, lock) === lock), `estação travada em ${lock} andou`);
  // Jogada a jogada, com a pressa de 2 s por peça: o desenho nunca salta, e o desfazer volta pelo mesmo caminho.
  const f = newSeasonFade();
  let last = stepSeason(f, seasonDrift(10), 12, 0, true);
  const walk = (i: number) => {
    for (let t = 0; t < 2; t += 0.1) {
      const v = stepSeason(f, seasonDrift(i), i + 2, 0.1, true);
      ok(Math.abs(((v - last + 6) % 4) - 2) < 0.02, `jogada ${i}: salto de ${last} para ${v}`);
      last = v;
    }
  };
  for (let i = 11; i <= 90; i++) walk(i);
  for (let i = 89; i >= 60; i--) walk(i);
}

ok(SEASON_FADE >= 3 && SEASON_FADE <= 8 && HOUR_FADE >= 5 && HOUR_FADE <= 12, 'durações fora do que o plano pede (~5 s e ~8 s)');

// Vento: toda camada anda no rumo do vento (velocidade positiva) e nenhuma mais depressa que a rajada larga do chão, que o
// Roger aprovou em 05/12 depois de reclamar das sombras rápidas. A coordenada que o chão desliza é a de sempre.
for (const [k, v] of Object.entries(WIND_SPEED)) ok(v > 0 && v <= WIND_SPEED.gust, `vento: ${k} a ${v} u/s`);
ok(near(windSlide('gust'), 0.0275, 1e-12) && near(windSlide('gustFine'), 0.057, 1e-12), 'rajada do chão mudou de velocidade');
ok(near(windSlide('mist'), 0.012, 1e-12), 'névoa mudou de velocidade');
ok(near(WIND_FREQ.cloud * 42, 1), 'frequência das nuvens');
// O filme de uma partida longa põe várias peças por segundo: a estação desenhada fica para trás, mas só anda para a frente, chega, e nunca
// corre mais que uma volta por passagem, nem no fecho, com o mapa parado.
for (const [pieces, gap] of [[700, 6], [1000, 4], [1500, 2]] as const) {
  const f = newSeasonFade(), FPS = 30;
  let last = stepSeason(f, seasonDrift(0), 2, 0, true);
  const go = (n: number) => {
    const s = stepSeason(f, seasonDrift(n), n + 2, 1 / FPS, true), d = ((s - last + 6) % 4) - 2;
    ok(d > -1e-9, `filme de ${pieces}: a estação voltou ${(-d).toFixed(3)} na peça ${n}`);
    ok(d * FPS < (4 * 1.6) / SEASON_FADE, `filme de ${pieces}: a estação correu ${(d * FPS).toFixed(2)} por segundo na peça ${n}`);
    last = s;
  };
  for (let n = 1; n <= pieces; n++) for (let k = 0; k < gap; k++) go(n);
  for (let k = 0; k < 200; k++) go(pieces);
  ok(last === seasonDrift(pieces), `filme de ${pieces}: não chegou à estação do fim`);
}

// A direção gira devagar e fica dentro da faixa de sempre, também depois de horas de mundo (não acelera com a sessão).
for (const t of [0, 60, 300, 600, 1200, 36000]) {
  const a = windAngle(t), b = windAngle(t + 1);
  ok(a >= 0.15 - 1e-9 && a <= 1.15 + 1e-9, `vento: ângulo ${a} em ${t} s`);
  ok(Math.abs(b - a) <= 0.025 + 1e-9, `vento gira ${b - a} rad/s em ${t} s`);
}

// Rajada no CPU (`render/gust.ts`, brisa da A12): de 0 a 1, com calmaria e rajada cheia pelo mapa, e a mancha anda com o vento à
// velocidade da rajada do chão (0,5 u/s): o caminho do vento andar Δ leva a rajada do ponto p ao ponto p + 0,5 Δ.
{
  let lo = 1, hi = 0, worst = 0;
  const d0 = new THREE.Vector2(0, 0), d1 = new THREE.Vector2();
  for (let i = 0; i < 400; i++) {
    const x = ((i * 37) % 61) - 30, z = ((i * 53) % 59) - 29;
    const g = gustAt(x, z, d0);
    ok(g >= 0 && g <= 1, `rajada ${g} fora de [0, 1]`);
    lo = Math.min(lo, g);
    hi = Math.max(hi, g);
    const dx = (i % 7) * 13.1, dz = (i % 5) * 9.7;
    d1.set(dx, dz);
    worst = Math.max(worst, Math.abs(gustAt(x + dx * WIND_SPEED.gust, z + dz * WIND_SPEED.gust, d1) - g));
  }
  ok(lo < 0.05 && hi > 0.95, `rajada sem calmaria nem rajada cheia no mapa (${lo} a ${hi})`);
  ok(worst < 1e-6, `a rajada não anda com o vento a ${WIND_SPEED.gust} u/s (erro ${worst})`);
}

// Tabuleiro que cresce (A11): a curva sai de 0 e chega a 1 sem salto, passa pouco do ponto e não fica abaixo de 0; a onda começa na
// borda da peça e anda a `GROW.speed`; o que nasce parte de 2% (construção só na altura); só posição não entra na onda.
{
  ok(growEase(0) === 0 && growEase(1) === 1 && growEase(-1) === 0 && growEase(2) === 1, 'onda: pontas da curva');
  let peak = 0, prev = 0, jump = 0;
  for (let i = 1; i <= 1000; i++) {
    const k = growEase(i / 1000);
    ok(k >= 0, `onda: curva abaixo de zero em ${i / 1000}`);
    peak = Math.max(peak, k);
    jump = Math.max(jump, Math.abs(k - prev));
    prev = k;
  }
  ok(peak > 1.02 && peak < 1.08, `onda: passada de ${peak}`);
  ok(jump < 0.005, `onda: salto de ${jump} num milésimo`);
  ok(growDelay(0, 1) === 0 && growDelay(0.85, 1) === 0, 'onda: dentro da peça começa no contato');
  ok(Math.abs(growDelay(0.85 + GROW.speed, 1) - 1) < 1e-9, 'onda: um segundo por GROW.speed unidades');
  ok(growDelay(1000, 1) === GROW.last, 'onda: o atraso tem teto');
  const end = [2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 4, 0, 5, 6, 7, 1];
  const all = seedShape(end, false), up = seedShape(end, true);
  ok(Math.abs(all[0] - 2 * GROW.seed) < 1e-6 && Math.abs(all[5] - 3 * GROW.seed) < 1e-6 && Math.abs(all[10] - 4 * GROW.seed) < 1e-6, 'onda: o que brota encolhe por igual');
  ok(up[0] === 2 && Math.abs(up[5] - 3 * GROW.seed) < 1e-6 && up[10] === 4, 'onda: construção encolhe só na altura');
  ok(all[12] === 5 && all[13] === 6 && all[14] === 7, 'onda: o que brota fica no lugar');
  const moved = end.slice();
  moved[13] += 0.2;
  ok(onlyMoved(end, moved) && !onlyMoved(end, all), 'onda: só posição fica fora da onda');
  const mid = growMix(all, end, 0.5, new Float32Array(16));
  ok(Math.abs(mid[0] - (all[0] + 2) / 2) < 1e-6 && mid[12] === 5, 'onda: mistura');
}

// Pano das bandeiras (A12, `render/flap.ts`): o peso de tremular mora no `tint` (1 + peso), sem atributo novo. 1 no mastro (peso 0, cor de
// sempre), cresce até a ponta, nunca chega a 2 e, no kit pronto, só o pano tem tint acima de 1 (ou negativo, no desenho de cor própria: -peso)
// e leva a normal contínua do pano, quase +/-z (a do deslocamento).
{
  ok(flapTint(0, 0.05) === 1 && flapTint(-1, 0.05) === 1, 'bandeira: o mastro tem peso 0');
  let prev = 1;
  for (let u = 0; u <= 1.0001; u += 0.1) {
    const t = flapTint(u, 0.055);
    ok(t >= prev - 1e-12 && t < 2, `bandeira: peso ${t - 1} em ${u} não cresce ou passa de 1`);
    prev = t;
  }
  ok(near(flapTint(1, 0.03) - 1, 0.5, 1e-9) && near(flapTint(1, FLAP_H0 * 2) - 1, 0.999, 1e-9), 'bandeira: o peso da ponta é a altura do pano em FLAP_H0');
  const lib = new Lib();
  lib.applyTheme(themeById('holanda'));
  for (const key of ['pennant', 'wonder:crown', 'center:1', 'center:2']) {
    const g = lib.geos.get(key);
    ok(!!g, `bandeira: sem o kit ${key}`);
    if (!g) continue;
    const t = g.attributes.tint, n = g.attributes.normal;
    let cloth = 0, tip = 1, bad = 0;
    for (let i = 0; i < t.count; i++) {
      const v = t.getX(i);
      ok(v > -1 && v < 2, `bandeira: ${key} com tint ${v}`);
      if (v > 1 || v < 0) {
        cloth++;
        tip = Math.max(tip, v);
        if (Math.abs(n.getZ(i)) < 0.6) bad++;
      }
    }
    ok(bad === 0, `bandeira: ${key} tem ${bad} vértices de pano sem a normal +/-z`);
    ok(cloth > 0 && tip > 1.3, `bandeira: ${key} sem pano com peso (${cloth} vértices, ponta ${tip})`);
  }
}

if (fails) {
  console.error(`ritmo: ${fails} falha(s)`);
  process.exit(1);
}
console.log('ritmo: estação, hora e vento ok');
