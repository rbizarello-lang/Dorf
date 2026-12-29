// Clima em frente (src/render/front.ts): cada tempo atravessa a ilha e vai embora, a troca não deixa resto, o clima do lugar entra na
// ordem do botão, `?ar=base` volta ao de antes, e a fumaça sai da boca da chaminé em toda era.
import { AirLayer } from '../src/render/airLayer';
import { U } from '../src/render/materials';
import { SkyDriver } from '../src/render/skyDriver';
import type { PassingWeather } from '../src/render/skyPalette';
import { AR, FRONT, FRONTS, flashAt, laidAtCpu, parseAr, rainAtCpu, type FrontKind } from '../src/render/front';
import { Lib } from '../src/render/lib';
import { CHIM } from '../src/render/chimneys';
import { developBuild } from '../src/render/livingBuild';
import { buildTile } from '../src/render/tileBuilder';
import type { HillProfile } from '../src/core/hills';
import { T } from '../src/core/tiles';
import { THEMES } from '../src/themes/themes';
import { setJardins } from '../src/render/kits/jardins';
import { WEATHER_LABEL, weatherOrder } from '../src/ui/weather';
import * as THREE from 'three/webgpu';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

ok(AR.size === 2, 'sem ?ar= as duas partes estão ligadas');
ok(parseAr('base').size === 0, '?ar=base desliga tudo');
ok([...parseAr('fumaca,xis')].join() === 'fumaca', 'lista: só as partes que existem');
ok(rainAtCpu(0, 0) === 0, 'sem frente não chove');

// Cada frente numa ilha de raio R: seco antes, forte no meio da travessia em toda a largura, seco depois, e fora de cena no fim.
const cam = new THREE.PerspectiveCamera();
const run = (air: AirLayer, secs: number) => {
  for (let t = 0; t < secs - 1e-6; t += 0.05) air.tick(0.05, cam, '#ffffff', 0);
};
for (const R of [4, 12, 30])
  for (const kind of Object.keys(FRONTS) as FrontKind[]) {
    const air = new AirLayer(), id = `${kind}, raio ${R}`;
    air.setIsle(3, -2, R);
    air.startFront(kind);
    run(air, 0.05);
    ok(rainAtCpu(3, -2) === 0 && air.active, `${id}: começa fora do centro da ilha`);
    let peak = 0, secs = 0, heard = 0;
    while (air.active && secs < 200) {
      run(air, 0.5);
      secs += 0.5;
      peak = Math.max(peak, rainAtCpu(3, -2));
      heard = Math.max(heard, air.heardAt(3, -2));
    }
    ok(peak > 0.95, `${id}: passa por cima do centro (${peak.toFixed(2)})`);
    ok(heard > 0.9 && heard <= 1, `${id}: o som chega ao máximo com ela em cima (${heard.toFixed(2)})`);
    ok(secs > 25 && secs < 75, `${id}: a travessia fica calma e não se arrasta (${secs} s)`);
    ok(rainAtCpu(3, -2) === 0, `${id}: já passou do centro quando o botão se apaga`);
    run(air, 46);
    ok(FRONT.on.value === 0, `${id}: a frente sai de cena`);
  }

// Trocar no meio: a anterior some antes, a nova espera; desligar no meio apaga em poucos segundos.
{
  const air = new AirLayer();
  air.setIsle(0, 0, 6);
  air.startFront('snow');
  run(air, 20);
  air.startFront('rain');
  ok(air.active && FRONT.coat.value.w === FRONTS.snow.coat, 'troca: a neve ainda está no chão');
  run(air, 1.5);
  ok(air.active && FRONT.coat.value.w === 0 && FRONT.wet.value === 1 && rainAtCpu(0, 0) === 0, 'troca: a chuva começa de fora da ilha');
  run(air, 18);
  air.stop();
  ok(!air.active, 'desligar: o botão se apaga na hora');
  run(air, 3);
  ok(FRONT.on.value === 0, 'desligar: a frente some');
  // O vídeo retoma a frente no ponto em que a gravação começou.
  air.startFront('rain', 20);
  run(air, 0.05);
  const at = FRONT.lead.value;
  const now = air.now!;
  ok(now.wx === 'rain' && Math.abs(now.age - 20.05) < 0.01, 'a gravação sabe que tempo passa e há quanto');
  // A frente já saiu e o chão ainda seca: a gravação que começa agora também a leva.
  air.clear();
  air.startFront('snow', 45);
  run(air, 5);
  ok(!air.active && air.now?.wx === 'snow' && FRONT.on.value > 0.5, 'depois da travessia a neve no chão ainda conta');
  air.clear();
  ok(air.now === null, 'limpar: nada para a gravação');
  ok(!air.active && FRONT.on.value === 0, 'limpar: some na hora');
  air.startFront('rain');
  run(air, 20.05);
  ok(Math.abs(FRONT.lead.value - at) < 0.05, 'retomar com idade dá o mesmo lugar que andar até lá');
}

// A ordem do botão: o clima do lugar primeiro, sem repetir, todos com rótulo; sem a chave, a de sempre.
for (const t of THEMES) {
  const o = weatherOrder(t.ownWeather, true);
  ok(new Set(o).size === o.length && o.every((k) => WEATHER_LABEL[k]) && o.includes('rain') && o.includes('sun'), `${t.id}: ordem do clima`);
  ok(!t.ownWeather || o[0] === t.ownWeather.kind, `${t.id}: o clima do lugar vem primeiro`);
  ok(o.includes('storm') === (t.ownWeather?.kind !== 'blizzard') && (!o.includes('storm') || o[o.indexOf('storm') - 1] === 'rain'), `${t.id}: a tempestade vem logo depois da chuva, e na terra da nevasca não há`);
  ok(!weatherOrder(t.ownWeather, true, false).includes('storm'), `${t.id}: ?tempestade=base a tira`);
  ok(weatherOrder(t.ownWeather, false).join() === 'rain,snow,sun', `${t.id}: ?ar=base volta à ordem de antes`);
}

// Relâmpago: lento e raro, nunca um pisca-pisca (menos de um clarão a cada 5 s, e de apagado a cheio em perto de meio segundo).
{
  let last = 0, lit = -1e3, count = 0, gap = 1e3, jump = 0, peak = 0;
  for (let t = 0; t < 600; t += 1 / 60) {
    const f = flashAt(t);
    jump = Math.max(jump, Math.abs(f.k - last));
    peak = Math.max(peak, f.k);
    if (f.k > 0.05 && last <= 0.05) {
      if (count++) gap = Math.min(gap, t - lit);
      lit = t;
    }
    last = f.k;
    if (Math.abs(f.side) > 1 || f.k < 0 || f.k > 1 || f.delay < 1) ok(false, `relâmpago fora da faixa aos ${t.toFixed(1)} s`);
  }
  ok(count === 50 && gap > 5, `um relâmpago a cada 12 s, nunca dois seguidos (${count} em 600 s, menor intervalo ${gap.toFixed(1)} s)`);
  ok(peak > 0.6 && jump < 0.06, `acende e apaga devagar (salto de ${jump.toFixed(3)} num quadro)`);
  const air = new AirLayer(), heard: number[] = [];
  air.setIsle(0, 0, 8);
  air.onThunder = (delay) => heard.push(delay);
  air.startFront('storm');
  let bright = 0;
  while (air.active) {
    run(air, 0.05);
    bright = Math.max(bright, FRONT.flash.value.y);
  }
  ok(bright > 0.4 && heard.length >= 2 && heard.length <= 5, `a tempestade tem relâmpago e trovão (${bright.toFixed(2)}, ${heard.length})`);
  air.clear();
  air.calm = true;
  heard.length = bright = 0;
  air.startFront('storm');
  while (air.active) {
    run(air, 0.05);
    bright = Math.max(bright, FRONT.flash.value.y);
  }
  ok(bright === 0 && heard.length >= 2, 'com movimento reduzido só o trovão');
  air.clear();
}

// Trocar de clima com o anterior em cima da ilha: a luz, o vento na copa, a areia solta e as nuvens não saltam. Com a força de um e o tipo
// do outro, a cena escurecia ou acendia num quadro só (a tempestade pesa bem mais do que a neve), e o sol, que não é frente, entrava
// inteiro de uma vez. Vale para cada clima por cada outro e para dois cliques seguidos, que é como o botão tira a tempestade.
{
  const kinds = [...(Object.keys(FRONTS) as FrontKind[]), 'sun' as const], DT = 1 / 30;
  const pass = (from: PassingWeather, wait: number, to: (PassingWeather | null)[], gap = 0.2, tod: 'day' | 'night' = 'day') => {
    const theme = THEMES[0], host = { theme, rig: { target: { x: 0, z: 0 }, dist: 10 }, quality: 'low', sprites: {}, reducedMotion: false, eggLayer: { sky: { k: 0 }, skyOver: (s: unknown) => s } };
    const d = new SkyDriver(host as unknown as ConstructorParameters<typeof SkyDriver>[0]), air = new AirLayer(), id = `${from} (${wait} s, ${tod}) → ${to.join(' → ')}`;
    d.air = air;
    air.setIsle(0, 0, 6);
    d.sky = d['skyOf'](theme, tod);
    d.setClouds(theme);
    const see = () => {
      const s = d['weatherSky']();
      return [s.sunI / d.sky.sunI, s.hemiI / d.sky.hemiI, s.mist, ...s.sun.toArray(), ...s.bg.toArray(), d.storm, d.loose, U.clouds.value];
    };
    const calm = see();
    let last = calm, jump = 0, moved = 0, early = 0, was = air.over;
    const go = (secs: number) => {
      for (let t = 0; t < secs; t += DT) {
        d.stepWeather(DT);
        air.tick(DT, cam, '#ffffff', 0);
        // No quadro em que a frente nova começa ela ainda está fora da ilha: nada molhado nem coberto.
        if (air.over && air.over !== was) early = Math.max(early, laidAtCpu(0, 0, 'coat'), laidAtCpu(0, 0, 'wet'));
        was = air.over;
        const now = see();
        jump = Math.max(jump, ...now.map((v, i) => Math.abs(v - last[i])));
        moved = Math.max(moved, Math.abs(now[0] - 1));
        last = now;
      }
    };
    d.setWeather(from);
    go(wait);
    ok(moved > 0.1, `${id}: o primeiro clima chega a pesar na luz (${moved.toFixed(2)})`);
    for (const k of to) {
      d.setWeather(k);
      go(gap);
    }
    go(130);
    // A mudança mais rápida leva um segundo inteiro: num quadro de 1/30 s nada anda 5%.
    ok(jump < 0.05, `${id}: nada salta entre dois quadros (${jump.toFixed(3)})`);
    ok(early < 0.01, `${id}: a frente nova começa fora da ilha (${early.toFixed(2)})`);
    ok(last.every((v, i) => Math.abs(v - calm[i]) < 1e-6), `${id}: no fim a cena volta ao que era`);
    air.clear();
  };
  for (const from of kinds) for (const to of [...kinds, null]) if (from !== to) pass(from, 20, [to]);
  // À noite a bruma do céu é a mais alta: é onde o sol, que a tira, mais pesa ao sair.
  for (const to of kinds) if (to !== 'sun') pass('sun', 20, [to], 0.2, 'night');
  pass('storm', 20, ['snow', 'sun']);
  pass('storm', 20, ['snow', 'sun'], 1.1);
  pass('sun', 20, ['rain', 'storm', 'snow', 'sun']);
  pass('sand', 14, ['sun', 'rain', null]);
  // "Menos movimento" ligado no meio da tempestade.
  const host = { theme: THEMES[0], rig: { target: { x: 0, z: 0 }, dist: 10 }, quality: 'low', sprites: {}, reducedMotion: false };
  const d = new SkyDriver(host as unknown as ConstructorParameters<typeof SkyDriver>[0]), air = new AirLayer();
  d.air = air;
  air.setIsle(0, 0, 8);
  d.setWeather('storm');
  let before = 0, after = 0;
  for (let t = 0; air.active; t += DT) {
    host.reducedMotion = t > 28;
    d.stepWeather(DT);
    air.tick(DT, cam, '#ffffff', 0);
    if (t > 28.1) after = Math.max(after, FRONT.flash.value.y);
    else before = Math.max(before, FRONT.flash.value.y);
  }
  ok(before > 0.3 && after === 0, `ligar menos movimento no meio apaga o relâmpago (${before.toFixed(2)} antes, ${after.toFixed(2)} depois)`);
  air.clear();
}

// Fumaça: a boca fica logo acima do tijolo em toda era, também na casa que está num morro. Até 23/12/2026 a troca de era multiplicava a
// altura inteira, e a coluna nascia no ar. O oráculo mede a geometria do telhado; a terceira era tem mastro, que não é chaminé.
// A lei aqui é a da vila comum: as peças com casa de jardim têm outra planta, conferida em `tests/jardins.ts`.
setJardins(false);
const lib = new Lib();
let mouths = 0, uphill = 0;
const village = [T.Village, T.Village, T.Village, T.Village, T.Grass, T.Village];
const hill: HillProfile = { stage: 2, landform: 'Encosta', shoulders: [0.49, 0.46, 0.3, 0.17, 0.22, 0.24], rims: [0.31, 0, 0, 0, 0, 0] };
for (const t of THEMES) {
  lib.applyTheme(t);
  for (let era = 0; era < 3; era++) {
    lib.setEra(era);
    lib.houseMeta.forEach((m, i) => {
      if (!m.chimney) return;
      const [cx, cy, cz] = m.chimney, p = lib.geos.get(`roof:${i}`)!.getAttribute('position');
      let brick = -1;
      for (let k = 0; k < p.count; k++) if (Math.hypot(p.getX(k) - cx, p.getZ(k) - cz) < 0.035) brick = Math.max(brick, p.getY(k));
      for (const floor of [0, 0.5]) {
        const gap = lib.chimTop([0, floor + cy, 0, i, cy], 0) - floor - brick;
        ok(Math.abs(gap) < 0.025, `${t.id}, era ${era}, casa ${i}, piso ${floor}: a boca está a ${gap.toFixed(3)} do tijolo`);
        mouths++;
      }
    });
  }
  // A altura da casa que a peça devolve é mesmo a parte acima do piso dela.
  for (let seed = 1; seed <= 12; seed++) {
    const b = buildTile(village, seed, t, { detail: 1, houses: lib.houseMeta, continuous: true, hill });
    const walls = b.decos.filter((d) => d.key.startsWith('wall:'));
    ok(b.chimneys.length % CHIM === 0, `${t.id}: lista de chaminés inteira`);
    for (let i = 0; i < b.chimneys.length; i += CHIM) {
      const floor = b.chimneys[i + 1] - b.chimneys[i + 4];
      const near = walls.filter((w) => w.key === `wall:${b.chimneys[i + 3]}`).sort((p, q) => Math.hypot(p.x - b.chimneys[i], p.z - b.chimneys[i + 2]) - Math.hypot(q.x - b.chimneys[i], q.z - b.chimneys[i + 2]))[0];
      ok(!!near && Math.abs(near.y - floor) < 0.03, `${t.id}, semente ${seed}: piso ${floor.toFixed(3)} contra ${near?.y.toFixed(3)} da parede`);
      if (floor > 0.01) uphill++;
    }
    // Na vila desenvolvida a casa cresce, e a boca vai junto: na altura do telhado dela, já esticado.
    developBuild(b, village, [3, 3, 3, 3, 3, 3]);
    for (let i = 0; i < b.chimneys.length; i += CHIM) {
      const cy = lib.houseMeta[b.chimneys[i + 3]].chimney![1], roofs = b.decos.filter((d) => d.key === `roof:${b.chimneys[i + 3]}`);
      const off = Math.min(...roofs.map((d) => Math.abs(d.y + cy * d.sy - b.chimneys[i + 1]) + Math.abs(cy * d.sy - b.chimneys[i + 4])));
      ok(off < 0.005, `${t.id}, semente ${seed}: na vila desenvolvida a boca está a ${off.toFixed(3)} da altura da casa`);
    }
  }
}
ok(mouths > 100 && uphill > 20, `há o que conferir (${mouths} bocas, ${uphill} casas em morro)`);

if (fails) process.exit(1);
console.log('clima-ar: ok');
