// Passagem entre dia e noite no `SkyDriver` de verdade, sem navegador: a luz não salta, termina no céu escolhido, a hora vivida segue a
// ordem, e a gravação que começa no meio dela (`resumePassage`) reencontra a mesma luz. A conta dos trechos fica em `tests/ritmo.ts`.
import * as THREE from 'three/webgpu';
import { PASSAGE, PASSAGE_LINGER, PASSAGE_STOPS } from '../src/core/worldRhythm';
import { U } from '../src/render/materials';
import { SkyDriver } from '../src/render/skyDriver';
import { THEMES } from '../src/themes/themes';
import type { Theme } from '../src/themes/types';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    if (fails < 40) console.error('FALHOU:', msg);
  }
};

/** O mundo que o `SkyDriver` pede, só com o que `applySky` escreve. */
function driver(theme: Theme, phone = false) {
  const mat = () => ({ color: new THREE.Color(), opacity: 1 });
  const colors = ['bg', 'sky', 'fill', 'landDim', 'line', 'deep', 'shallow'];
  const voidU = new Proxy({} as Record<string, unknown>, { get: (t, k: string) => (t[k] ??= { value: colors.includes(k) ? new THREE.Color() : 0 }) });
  const host = {
    theme, scene: { background: null }, board: null, quality: 'high', phone, life: { phase: 'dia' }, sprites: {}, rig: { target: { x: 0, z: 0 }, dist: 10 },
    eggLayer: { sky: { k: 0, aurora: 0 }, skyOver: (s: unknown) => s }, voidU, slotMat: mat(), stampMat: mat(), inflMat: mat(),
    sun: { color: new THREE.Color(), intensity: 0 }, env: { update() {} }, fluid: false, miniHaze: 1, hoverLight: 0,
    hasTile: () => true, heightAt: () => 0, riseAt: () => 0, rangeFoot() {}, updateWells() {}, redrawShadow() {},
  };
  const d = new SkyDriver(host as unknown as ConstructorParameters<typeof SkyDriver>[0]);
  d.fade = true;
  d.setThemeSky(theme);
  return d;
}
type Lit = { sky: { bg: THREE.Color; sun: THREE.Color; hemiSky: THREE.Color; sunDir: THREE.Vector3; sunI: number; key?: number; hemiI: number; night: number; haze: number } };
const light = (d: SkyDriver) => {
  const s = (d as unknown as Lit).sky, n = s.sunDir.clone().normalize();
  return [...s.bg.toArray(), ...s.sun.toArray(), ...s.hemiSky.toArray(), ...n.toArray(), (s.sunI * (s.key ?? 1)) / 5, s.hemiI / 3, s.night, s.haze * 10, U.lamps.value / 10, U.halo.value, ...U.bounce.value.toArray().map((x) => x / 4)];
};
const ground = (d: SkyDriver) => {
  const s = (d as unknown as Lit).sky;
  return ((s.sunI * (s.key ?? 1) * s.sunDir.y) / s.sunDir.length()) * lum(s.sun) + s.hemiI * lum(s.hemiSky);
};
const lum = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const gap = (a: number[], b: number[]) => Math.max(...a.map((x, i) => Math.abs(x - b[i])));
const still = (theme: Theme, tod: 'day' | 'night', phone = false) => {
  const d = driver(theme, phone);
  d.setTimeOfDay(tod, true);
  return light(d);
};

const DT = 1 / 30;
// No celular (`phone`) a noite usa as luzes do Ultra: a troca de conjunto também não pode dar degrau.
for (const theme of THEMES) for (const phone of [false, true]) {
  const d = driver(theme, phone);
  d.setTimeOfDay('day', true);
  for (const to of ['night', 'day'] as const) {
    d.setTimeOfDay(to);
    ok(d.timeOfDay === to, `${theme.id}: a escolha vale na hora`);
    const hours: string[] = [];
    // A luz que o chão recebe (a direta e a do céu) fica entre a das duas horas vizinhas: o sol que cruza o alto do céu não pode clarear a cena no caminho.
    const marks = [0, ...PASSAGE_STOPS[to].map((p) => p.at), 1], lit: number[] = [];
    let last = light(d), jump = 0, bump = 1, bumpAt = '';
    for (let t = 0; t < PASSAGE + PASSAGE_LINGER[to] + 1; t += DT) {
      d.stepSky(DT);
      const now = light(d);
      jump = Math.max(jump, gap(last, now));
      last = now;
      if (t < PASSAGE) lit.push(ground(d));
      if (hours[hours.length - 1] !== d.hour) hours.push(d.hour);
    }
    for (let i = 1; i < marks.length; i++) {
      const at = (u: number) => lit[Math.min(lit.length - 1, Math.round(u * (lit.length - 1)))], top = Math.max(at(marks[i - 1]), at(marks[i]));
      for (let u = marks[i - 1]; u < marks[i]; u += 0.01) if (at(u) / top > bump) [bump, bumpAt] = [at(u) / top, u.toFixed(2)];
    }
    ok(bump < 1.02, `${theme.id}: a caminho de ${to} o chão clareia ${((bump - 1) * 100).toFixed(0)}% além das duas horas em volta (${bumpAt})`);
    ok(jump < 0.04, `${theme.id}: a luz salta ${jump.toFixed(3)} num quadro a caminho de ${to}`);
    ok(gap(last, still(theme, to, phone)) < 1e-3, `${theme.id}: a passagem não termina na luz de ${to}`);
    ok(hours.join() === (to === 'night' ? 'day,golden,dusk,night' : 'night,dawn,day'), `${theme.id}: horas ${hours.join()}`);
  }
}

const theme = THEMES[0];
for (const to of ['night', 'day'] as const) {
  for (const age of [5, 13, PASSAGE + 10]) {
    // Quem grava no meio da passagem e o vídeo refeito a partir da idade dela veem a mesma luz e a mesma hora, e seguem juntos.
    const live = driver(theme), film = driver(theme);
    live.setTimeOfDay(to === 'day' ? 'night' : 'day', true);
    live.setTimeOfDay(to);
    for (let t = 0; t < age; t += DT) live.stepSky(DT);
    film.resumePassage(to, live.passageAge);
    ok(live.passageAge > 0 && gap(light(live), light(film)) < 1e-3 && live.hour === film.hour, `gravação aos ${age} s a caminho de ${to}: luz ou hora diferente`);
    for (let i = 0; i < 90; i++) for (const d of [live, film]) d.stepSky(DT);
    ok(gap(light(live), light(film)) < 1e-3 && live.hour === film.hour, `gravação aos ${age} s a caminho de ${to}: separa depois`);
  }
}

// Apertar no meio vai direto (uma troca só, sem hora do caminho); passo zero (foto pausada) não anda.
const d = driver(theme);
d.setTimeOfDay('day', true);
d.setTimeOfDay('night');
for (let t = 0; t < 10; t += DT) d.stepSky(DT);
const paused = light(d);
for (let i = 0; i < 30; i++) d.stepSky(0);
ok(gap(paused, light(d)) === 0, 'a luz anda com passo zero');
d.setTimeOfDay('day');
ok(d.hour === 'day' && d.passageAge === 0, 'apertar no meio devia ir direto');
for (let t = 0; t < 9; t += DT) d.stepSky(DT);
ok(gap(light(d), still(theme, 'day')) < 1e-3, 'a volta direta não termina no dia');

// A passagem lenta do ciclo do dia: a mesma luz do botão, no triplo do tempo; a hora da vila e a gravação que começa nela também.
{
  const quick = driver(theme), slow = driver(theme);
  for (const x of [quick, slow]) x.setTimeOfDay('day', true);
  quick.setTimeOfDay('night');
  slow.setTimeOfDay('night', false, 3);
  for (let t = 0; t < 10; t += DT) quick.stepSky(DT);
  for (let t = 0; t < 10; t += DT) for (let i = 0; i < 3; i++) slow.stepSky(DT);
  ok(gap(light(quick), light(slow)) < 1e-3 && quick.hour === slow.hour && slow.passageSlow === 3, 'a passagem lenta não segue a mesma luz');
  const film = driver(theme);
  film.resumePassage('night', slow.passageAge, slow.passageSlow);
  for (const x of [slow, film]) for (let t = 0; t < 6; t += DT) x.stepSky(DT);
  ok(gap(light(slow), light(film)) < 1e-3, 'a gravação no meio da passagem lenta perde o passo');
  // Tema novo no meio dela: segue do mesmo ponto, na luz do tema novo.
  const other = THEMES[1], moved = driver(theme), born = driver(other);
  for (const x of [moved, born]) {
    x.setTimeOfDay('day', true);
    x.setTimeOfDay('night', false, 3);
    for (let t = 0; t < 30; t += DT) x.stepSky(DT);
  }
  (moved as unknown as { h: { theme: Theme } }).h.theme = other;
  moved.setThemeSky(other);
  ok(gap(light(moved), light(born)) < 1e-3 && moved.hour === born.hour && moved.passageSlow === 3, 'trocar de tema no meio da passagem corta a luz');
  // Na foto a passagem lenta espera, e a pedida no botão anda.
  born.holdSlow = true;
  const kept = light(born);
  for (let t = 0; t < 5; t += DT) born.stepSky(DT);
  ok(gap(kept, light(born)) === 0, 'a passagem lenta andou na foto');
  born.setTimeOfDay('day');
  for (let t = 0; t < 9; t += DT) born.stepSky(DT);
  ok(gap(light(born), still(other, 'day')) < 1e-3, 'o botão não anda na foto');
  for (let t = 0; t < 60; t += DT) slow.stepSky(DT);
  ok(slow.passageSlow === 1 && slow.hour === 'dusk', 'com a luz chegada, a vila devia seguir na última hora no passo normal');
}

// O celular tem de mostrar à noite as luzes do Ultra, mais fortes que as da Alta.
const lights = (phone: boolean) => {
  still(theme, 'night', phone);
  return [U.lamps.value, U.halo.value, ...U.bounce.value.toArray()];
};
const desk = lights(false), hand = lights(true);
ok(hand.every((x, i) => x > desk[i]), `as luzes da noite no celular (${hand.join()}) deviam passar das da Alta (${desk.join()})`);

if (fails) {
  console.error(`passagem: ${fails} falha(s)`);
  process.exit(1);
}
console.log('passagem entre dia e noite ok');
