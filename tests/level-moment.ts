// A virada de nível da vila (`ui/levelMoment.ts`): a câmera do passeio parte de onde está, chega ao Centro, sobe até a vista da ilha inteira
// e não dá tranco; o giro acaba na faixa em que o sol fica de lado. E o passeio num jogo de mentira: quando espera, quando não sai, o que o
// pula, o que desfaz, e que o Centro nunca fica à espera da câmera depois dele.
import assert from 'node:assert/strict';
import { CameraRig, START_YAW } from '../src/render/cameraRig';
import { BEATS, LevelMoment, sweepTo, tourPose, type LevelMomentHost } from '../src/ui/levelMoment';

const from = { x: 4, z: -3, dist: 9, yaw: 0.8, tilt: 0.2 }, top = { x: 1, z: 2, dist: 24, yaw: sweepTo(0.8), tilt: 0 };
const at = (t: number) => tourPose(t, from, top);
const near = (a: number, b: number, msg: string) => assert(Math.abs(a - b) < 1e-6, `${msg}: ${a} e ${b}`);
for (const k of ['x', 'z', 'dist', 'yaw', 'tilt'] as const) {
  near(at(0)[k], from[k], `antes de sair, ${k}`);
  near(at(BEATS.photo)[k], top[k], `na foto, ${k}`);
}
near(at(BEATS.centre).x, 0, 'no Centro');
near(at(BEATS.centre).z, 0, 'no Centro');
assert(at(BEATS.centre).dist < 8 && at(BEATS.rise).dist < 8, 'a vila muda com a câmera perto');
// Calmo: a 60 quadros por segundo, nenhum passo passa de 0,2 casa nem de meio grau, e a velocidade não salta de um quadro para o outro.
let step = 0, turn = 0, jerk = 0, last = 0;
for (let t = 0; t < BEATS.photo + 0.5; t += 1 / 60) {
  const a = at(t), b = at(t + 1 / 60), d = Math.hypot(b.x - a.x, b.z - a.z, b.dist - a.dist);
  step = Math.max(step, d);
  turn = Math.max(turn, Math.abs(b.yaw - a.yaw));
  jerk = Math.max(jerk, Math.abs(d - last));
  last = d;
}
assert(step < 0.2 && turn < Math.PI / 360 && jerk < 0.02, `passeio brusco: ${step.toFixed(3)} por quadro, giro ${turn.toFixed(4)}, salto ${jerk.toFixed(4)}`);

for (let yaw = -7; yaw < 7; yaw += 0.13) {
  const end = sweepTo(yaw), off = (y: number) => Math.abs(Math.atan2(Math.sin(y - START_YAW), Math.cos(y - START_YAW)));
  const swept = Math.abs(end - yaw);
  assert(swept > 0.8 && swept < 1, `giro de ${swept} a partir de ${yaw}`);
  assert(off(end) <= Math.max(Math.PI / 3, off(yaw)) + 1e-6, `a partir de ${yaw}, o giro acaba mais longe do sol`);
}
// Um DOM de mentira: só o véu, a classe da página e as teclas.
const node = () => {
  const on: Record<string, (e: unknown) => void> = {}, classes = new Set<string>();
  return {
    hidden: true, className: '', innerHTML: '', textContent: '', on, classes, append() {}, appendChild() {}, getContext: () => null,
    classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c), toggle: (c: string, v: boolean) => (v ? classes.add(c) : classes.delete(c)) },
    addEventListener: (k: string, f: (e: unknown) => void) => void (on[k] = f), querySelector: () => node(),
  };
};
const body = node(), win = node(), made: ReturnType<typeof node>[] = [];
Object.assign(globalThis, { window: win, document: { body, createElement: () => (made.push(node()), made[made.length - 1]) } });

function play(reducedMotion = false) {
  const rig = new CameraRig(), log: string[] = [];
  const at = { modal: false, blocked: false, held: false, slots: true, drawn: 0 };
  const world = {
    rig, reducedMotion, follow() {}, burst() {}, flushBirds() {}, clearGhost() {},
    set holdEra(v: boolean) { at.held = v; }, releaseEra: () => { at.held = false; log.push('centro'); }, set showSlots(v: boolean) { at.slots = v; },
  };
  const host = {
    canvas: { width: 160, height: 90 }, world, hud: { get modalOpen() { return at.modal; }, closeThemeMenu() {}, say: () => log.push('fala'), confirm: {} },
    frame: () => { rig.goal.set(1, 0, 2); rig.goalDist = 24; }, clearHover() {}, updateGhost() {}, blocked: () => at.blocked, spec: () => ({}), done: () => log.push('fim'),
  };
  const m = new LevelMoment(host as unknown as LevelMomentHost), veil = made[made.length - 1];
  const run = (sec: number) => { for (let t = 0; t < sec; t += 1 / 30) { m.step(1 / 30); m.shoot(); } };
  const event = { key: 'a', preventDefault() {}, stopPropagation() {} };
  rig.goal.set(4, 0, -3);
  rig.target.copy(rig.goal);
  rig.goalDist = rig.dist = 9;
  m.begin({ title: 'Nível 2', sub: '', village: [{ q: 1, r: 0 }] });
  return { m, rig, log, at, run, fire: (el: typeof veil, k: string, e: object = {}) => el.on[k]({ ...event, ...e }), veil };
}
const ends = (p: ReturnType<typeof play>) => p.log.filter((x) => x === 'fim').length;
const home = (p: ReturnType<typeof play>) => Math.hypot(p.rig.goal.x - 4, p.rig.goal.z + 3, p.rig.goalDist - 9) < 1e-6;
const free = (p: ReturnType<typeof play>, msg: string) => assert(!p.at.held && p.at.slots && p.veil.hidden && !body.classes.has('capture'), `${msg}: a interface ou o Centro ficou preso`);
{
  const p = play();
  p.run(BEATS.start + 0.3);
  assert(p.m.state.phase === 'tour' && p.at.held && !p.at.slots && body.classes.has('capture') && !p.veil.hidden, 'o passeio não saiu');
  p.run(BEATS.photo);
  assert.equal(ends(p), 1, 'o passeio acaba uma vez');
  p.run(3);
  assert(p.m.state.phase === 'off' && home(p), 'a câmera não voltou aonde estava');
  free(p, 'até o fim');
}
{
  // Encostar o dedo não pula (o clique que vem depois cairia na carta); o clique pula, menos logo no começo; F5 e Tab são do navegador.
  const p = play();
  p.run(BEATS.start + 0.2);
  p.fire(p.veil, 'click');
  p.run(1);
  p.fire(p.veil, 'pointerdown');
  p.fire(win, 'keydown', { key: 'F5' });
  p.fire(win, 'keydown', { key: 'Tab' });
  assert.equal(p.m.state.phase, 'tour');
  let eaten = 0;
  const enter = { key: 'Enter', preventDefault: () => eaten++ };
  p.fire(win, 'keydown', enter);
  p.fire(win, 'keydown', { ...enter, repeat: true });
  assert.equal(eaten, 2, 'a repetição da tecla que pulou escolheria a carta');
  p.fire(win, 'keyup', enter);
  p.fire(win, 'keydown', enter);
  assert.equal(eaten, 2);
  assert(ends(p) === 1 && p.m.state.phase === 'top');
  free(p, 'pulado');
  // As cartas abertas seguram a câmera no alto; fechadas, ela volta.
  p.at.modal = true;
  p.run(1);
  assert.equal(p.m.state.phase, 'top');
  p.at.modal = false;
  p.run(2);
  assert(p.m.state.phase === 'off' && home(p));
}
{
  const p = play();
  p.at.modal = true;
  p.run(12);
  assert(p.m.state.phase === 'wait' && p.at.held && ends(p) === 0, 'o passeio passou por cima de um diálogo');
  p.at.modal = false;
  p.run(0.1);
  // O tempo do diálogo não conta: o passeio começa do começo, e o Centro só muda quando a câmera chega.
  assert(p.m.state.phase === 'tour' && p.m.state.t < BEATS.start + 0.3 && p.at.held, 'o passeio começou no meio');
  p.run(BEATS.centre - BEATS.start);
  assert(!p.at.held && p.m.state.phase === 'tour');
  // O desfazer no meio: a câmera volta, nada se abre.
  p.m.settle(true);
  assert(p.m.state.phase === 'off' && home(p) && ends(p) === 0, 'o desfazer abriu as cartas de uma virada que não existe mais');
  free(p, 'desfeito');
}
{
  const p = play();
  p.at.blocked = true;
  p.run(2);
  assert(p.m.state.phase === 'off' && ends(p) === 1 && !p.log.includes('fala') && home(p), 'o passeio saiu no modo foto');
  free(p, 'modo foto');
}
{
  const p = play();
  p.run(BEATS.start + 0.5);
  p.m.cancel();
  assert(ends(p) === 0 && p.m.state.phase === 'off');
  free(p, 'partida nova');
}
{
  const p = play(true);
  assert(!p.at.held, 'com menos movimento o Centro não espera');
  p.run(3);
  assert(ends(p) === 1 && p.log.includes('fala') && home(p) && p.m.state.phase === 'off');
  free(p, 'menos movimento');
}
console.log(`virada de nível: ${BEATS.photo} s, até ${step.toFixed(3)} por quadro e ${((turn * 180) / Math.PI).toFixed(2)}° de giro`);
