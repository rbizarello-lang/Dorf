// O caminho do som (src/audio.ts) num AudioContext de mentira: o `Sfx` monta os nós como no navegador, e o teste lê o
// grafo. Confere o que o ouvido não pega numa captura: tudo sai pelos três grupos de Aa (música, efeitos, ambiente),
// pelo `master` e pelo limitador, e nada vai direto à saída; o eco de cada som é o do grupo dele; os controles levam o
// ganho de cada grupo ao valor da curva; e com o grupo em 0 nada novo é tocado nele. Pega o efeito novo ligado ao
// `master` ou à saída em vez do `sfxBus` (ver o mapa do `audio.ts` em `docs/MAPA.md`).
import { Sfx } from '../src/audio';
import { VOLUME_FULL, volumeGain } from '../src/ui/volume';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

// --- o AudioContext de mentira: cada nó guarda para onde vai; um parâmetro guarda o último valor pedido.
class Param {
  constructor(public value = 0) {}
  setValueAtTime(v: number) { this.value = v; return this; }
  linearRampToValueAtTime(v: number) { this.value = v; return this; }
  exponentialRampToValueAtTime(v: number) { this.value = v; return this; }
  setTargetAtTime(v: number) { this.value = v; return this; }
  cancelScheduledValues() { return this; }
  cancelAndHoldAtTime() { return this; }
}
let made = 0;
const nodes: Node[] = [];
class Node {
  out: Node[] = [];
  mods: Param[] = [];
  constructor(public kind: string) {
    made++;
    nodes.push(this);
  }
  connect(to: Node | Param) {
    if (to instanceof Param) this.mods.push(to);
    else this.out.push(to);
    return to;
  }
  disconnect() { this.out = []; this.mods = []; }
}
class Source extends Node {
  buffer: unknown = null;
  loop = false;
  type = 'sine';
  onended: (() => void) | null = null;
  frequency = new Param(440);
  detune = new Param();
  playbackRate = new Param(1);
  start() {}
  stop() {}
}
class Ctx {
  currentTime = 0;
  sampleRate = 44100;
  state = 'running';
  destination = new Node('destination');
  createGain() { return Object.assign(new Node('gain'), { gain: new Param(1) }); }
  createDelay() { return Object.assign(new Node('delay'), { delayTime: new Param() }); }
  createStereoPanner() { return Object.assign(new Node('pan'), { pan: new Param() }); }
  createBiquadFilter() { return Object.assign(new Node('filter'), { type: 'lowpass', frequency: new Param(350), Q: new Param(1), gain: new Param() }); }
  createDynamicsCompressor() {
    return Object.assign(new Node('compressor'), { threshold: new Param(-24), knee: new Param(30), ratio: new Param(12), attack: new Param(0.003), release: new Param(0.25) });
  }
  createOscillator() { return new Source('osc'); }
  createBufferSource() { return new Source('buffer'); }
  createBuffer(channels: number, length: number, sampleRate: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { length, sampleRate, numberOfChannels: channels, duration: length / sampleRate, getChannelData: (i: number) => data[i] };
  }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
}
let ctx: Ctx | null = null;
const ticks: (() => void)[] = [];
(globalThis as Record<string, unknown>).window = {
  AudioContext: class extends Ctx { constructor() { super(); ctx = this; } },
  setInterval: (f: () => void) => { ticks.push(f); return ticks.length; },
  setTimeout: (f: () => void) => { f(); return 0; },
  clearTimeout: () => {},
};
// Sorteios reprodutíveis: os sons de ambiente e a música escolhem por `Math.random`.
let seed = 7;
Math.random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

const sfx = new Sfx();
sfx.unlock();
const c = ctx as Ctx | null;
if (!c) throw new Error('o Sfx não criou o AudioContext');
const priv = sfx as unknown as Record<string, unknown>;
type Gain = Node & { gain: Param };
const master = priv.master as Gain;
const music = priv.musicBus as Gain;
const fxBus = priv.sfxBus as Gain;
const amb = (priv.amb as { bus: Gain }).bus;
const echoes = priv.echoes as Map<Node, Node>;
const buses = [music, fxBus, amb];
const name = (b: Node) => (b === music ? 'música' : b === fxBus ? 'efeitos' : b === amb ? 'ambiente' : b.kind);

// Toca tudo o que o jogo toca: cada efeito, cada clima, cada som de ovo e de peça especial, e muitos passos da música e
// do ambiente com todas as camadas da paisagem no máximo e todos os sons de tema.
const run = (steps: number) => {
  for (let i = 0; i < steps; i++) {
    c.currentTime += 0.2;
    for (const f of ticks) f();
  }
};
// A chuva e a neve são ambiente em laço: nascem mesmo com o grupo em 0 (mudas), para soarem se o volume subir no meio.
const playAll = (weather = true) => {
  sfx.place(0); sfx.place(4);
  sfx.land({ water: true, forest: true, rail: true });
  sfx.discover(); sfx.tileGain(1); sfx.tileGain(4);
  for (const k of ['station', 'watermill', 'lighthouse'] as const) sfx.special(k);
  for (const k of ['sinos', 'brilho', 'coro'] as const) sfx.egg(k);
  for (const k of ['chocalhos', 'tambor', 'corneta'] as const) sfx.scene(k);
  for (const k of weather ? (['rain', 'storm', 'snow', 'sun', null] as const) : (['sun'] as const)) sfx.weather(k);
  if (weather) sfx.thunder(1.5, 1);
  sfx.undo(); sfx.hammer(); sfx.note(3, 0); sfx.rotate(1); sfx.rotate(-1); sfx.record();
  sfx.gameOver(true); sfx.gameOver(false); sfx.perfect(6); sfx.quest(); sfx.fail(); sfx.invalid();
  for (let e = 0; e <= 3; e++) sfx.eraFanfare(e);
};
sfx.setThemeAmbience(['aves', 'sapos', 'grilos', 'cigarras', 'vento', 'gelo', 'sinos', 'agua'].map((kind) => ({ kind: kind as 'aves', weight: 1 })));
sfx.setFlockKit('ganso');
sfx.setAmbience({ open: 1, forest: 1, water: 1, village: 1, rail: 1, near: 1, fall: 1, flock: 1 });
for (const mood of ['dawn', 'day', 'golden', 'dusk', 'night'] as const) {
  sfx.setMood(mood);
  for (const timbre of ['flute', 'reed', 'pluck', 'bell', 'glass'] as const) {
    sfx.setStyle({ scale: [0, 2, 4, 7, 9], timbre }, 3);
    run(60);
  }
}
playAll();
sfx.pause(true);
sfx.pause(false);

// --- 1. a saída: só o limitador chega à saída, e ao limitador só chega o `master`
const into = (n: Node) => nodes.filter((m) => m.out.includes(n));
const outs = into(c.destination);
ok(nodes.some((n) => n.kind === 'pan' && (n as Node & { channelCountMode?: string; channelCount?: number }).channelCountMode === 'explicit' && (n as Node & { channelCount?: number }).channelCount === 2), 'a água do ambiente entra em estéreo no lado: em mono o meio sairia 3 dB mais baixo');
ok(outs.length === 1 && outs[0].kind === 'gain', `à saída chega só o ajuste do limitador (${outs.map((n) => n.kind).join(', ')})`);
const comp = outs[0] ? into(outs[0]) : [];
ok(comp.length === 1 && comp[0].kind === 'compressor', 'ao ajuste chega só o compressor');
const toComp = comp[0] ? into(comp[0]) : [];
ok(toComp.length === 1 && toComp[0] === master, 'ao compressor chega só o master');
ok(Math.abs(master.gain.value * 1.066 * outs[0]?.gain.value - 0.55) < 0.01, 'master × compensação do compressor × ajuste ≈ 0,55, o volume de antes');

// --- 2. ao master só chegam os três grupos: nenhum som passa por fora dos controles de Aa
const toMaster = into(master);
ok(toMaster.length === 3 && buses.every((b) => toMaster.includes(b)), `ao master chegam só música, efeitos e ambiente (${toMaster.map(name).join(', ')})`);

// --- 3. o eco de cada som é o do grupo dele: quem entra no eco de um grupo chega a esse grupo e a nenhum outro
const echoSet = new Set(echoes.values());
ok(echoes.size === 3 && buses.every((b) => echoes.has(b)), 'um eco por grupo');
const reach = (from: Node) => {
  const seen = new Set<Node>([from]);
  const found = new Set<Node>();
  const stack = [from];
  while (stack.length) {
    const n = stack.pop()!;
    for (const m of n.out) {
      if (buses.includes(m as Gain)) found.add(m);
      else if (!echoSet.has(m) && !seen.has(m)) {
        seen.add(m);
        stack.push(m);
      }
    }
  }
  return found;
};
let feeds = 0;
for (const [bus, echo] of echoes) {
  // O próprio eco (atraso, volta e mistura) fica de fora: ele leva ao grupo por definição.
  const inner = new Set<Node>([echo]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const n of [...inner]) for (const m of n.out) if (!inner.has(m) && !buses.includes(m as Gain)) { inner.add(m); grew = true; }
  }
  for (const n of into(echo)) {
    if (inner.has(n)) continue;
    feeds++;
    const got = [...reach(n)];
    ok(got.length === 1 && got[0] === bus, `som no eco de ${name(bus)} chega a ${got.map(name).join(', ') || 'nenhum grupo'}`);
  }
}
ok(feeds > 10, `os sinos, a flauta e as cordas usam o eco (${feeds} entradas)`);

// --- 4. todo som toca em algum grupo (nada fica solto, nada vai à saída por outro caminho); o oscilador que só mexe num
// parâmetro (o vibrato, o tremor do vento) não é som e fica de fora
const modulates = (from: Node) => {
  const seen = new Set<Node>([from]);
  const stack = [from];
  while (stack.length) {
    const n = stack.pop()!;
    if (n.mods.length) return true;
    for (const m of n.out) if (!seen.has(m)) { seen.add(m); stack.push(m); }
  }
  return false;
};
const sources = nodes.filter((n) => (n.kind === 'osc' || n.kind === 'buffer') && n.out.length);
const lost = sources.filter((n) => reach(n).size === 0 && !n.out.some((m) => echoSet.has(m)) && !modulates(n));
ok(sources.length > 100 && lost.length === 0, `${lost.length} de ${sources.length} fontes não chegam a grupo nenhum`);

// --- 5. os controles: a curva de cada grupo, o botão de som e o grupo em 0 que não toca nada
const gains = () => buses.map((b) => +b.gain.value.toFixed(4)).join(' ');
sfx.setVolumes(VOLUME_FULL);
ok(gains() === '1 1 1', `volume cheio: ${gains()}`);
sfx.setVolumes({ music: 50, sfx: 0, amb: 80 });
ok(gains() === [volumeGain(50), 0, volumeGain(80)].map((v) => +v.toFixed(4)).join(' '), `música 50, efeitos 0, ambiente 80: ${gains()}`);
let before = made;
playAll(false);
ok(made === before, `efeitos em 0 não criam nós (${made - before})`);
sfx.setVolumes({ music: 0, sfx: 100, amb: 0 });
before = made;
run(200);
sfx.thunder(1.5, 1);
ok(made === before, `música e ambiente em 0 não agendam notas (${made - before} nós)`);
sfx.setVolumes(VOLUME_FULL);
sfx.setOutput(true, false);
ok(gains() === '0 1 1', `música desligada no botão: ${gains()}`);
sfx.setOutput(false, false);
ok(gains() === '0 0 0', `som desligado: ${gains()}`);
before = made;
playAll(false);
ok(made === before, `com o som desligado nenhum efeito toca (${made - before} nós)`);
sfx.setOutput(true, true);
ok(gains() === '1 1 1', `som religado: ${gains()}`);

if (fails) {
  console.error(`audio-graph: ${fails} falha(s)`);
  process.exit(1);
}
console.log(`audio-graph: ${nodes.length} nós, ${sources.length} fontes, ${feeds} entradas de eco: ok`);
