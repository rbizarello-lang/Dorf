// Sons sintetizados com WebAudio: nenhum arquivo, alguns KB.
// Só inicia depois do primeiro gesto do jogador (exigência dos navegadores).

import type { EggSound } from './core/eggs';
import type { AmbienceSpec, MigrantKit } from './themes/types';
import { VOLUME_FULL, volumeGain, type Volumes } from './ui/volume';

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];

type Mood = 'dawn' | 'day' | 'golden' | 'dusk' | 'night';
/** Música ambiente por hora do dia: escala (semitons), duração da batida e chance de nota por batida. */
const MOODS: Record<Mood, { scale: number[]; beat: number; density: number; root: number }> = {
  dawn: { scale: [0, 2, 4, 7, 9], beat: 0.82, density: 0.28, root: 2 },
  day: { scale: [0, 2, 4, 7, 9], beat: 0.62, density: 0.42, root: 0 },
  golden: { scale: [0, 2, 4, 7, 11], beat: 0.68, density: 0.38, root: -2 },
  dusk: { scale: [0, 2, 5, 7, 9], beat: 0.74, density: 0.34, root: -3 },
  night: { scale: [0, 3, 5, 7, 10], beat: 0.9, density: 0.26, root: -5 },
};
/** Vento de cada clima: centro do filtro (Hz), quanto ele sobe e desce e o Q. */
const WIND_VOICE = { snow: [420, 160, 0.7], blizzard: [560, 280, 0.9], sand: [780, 260, 0.5], fog: [210, 60, 0.6] } as const;
const PAD_BEATS = 16;

/**
 * Fim da cadeia (ponto 9 da auditoria): o limitador é a rede de segurança dos picos. A soma mais alta do jogo de hoje (era
 * nova, perfeito, missão, sítio, recorde e farol juntos) fica em ~0,29 na saída, mas 24 notas juntas passavam de 1 e
 * cortavam; com ele saem em ~0,86 (-1,4 dBFS). O compressor do WebAudio aplica sozinho um ganho de compensação (medido no
 * Chromium: ~1,066 com estes números, em todo nível), então o `LIMIT_TRIM` depois dele e o `MASTER_GAIN` antes foram
 * acertados para o som baixo sair no mesmo nível de antes (0,55: a nota da missão mede 0,053 antes e depois).
 */
const MASTER_GAIN = 0.6;
const LIMIT_TRIM = 0.86;
/** Rampa dos controles de volume (s): curta, para o arrasto do controle soar na hora, sem estalo. */
const VOLUME_RAMP = 0.08;

/** Estilo musical do tema (Theme.music). Sem ele, a escala da hora do dia e a flauta. */
interface MusicStyle {
  scale: number[];
  timbre: 'flute' | 'reed' | 'pluck' | 'bell' | 'glass';
}

/**
 * Paisagem perto do foco da câmera, de 0 a 1 por camada (fração das bordas por terreno).
 * `near` é 1 com a câmera rente ao chão e 0 no zoom mais aberto: de longe só se ouve o vento.
 */
interface Ambience {
  open: number;
  forest: number;
  water: number;
  village: number;
  rail: number;
  near: number;
  /** Cachoeira (R3): 0 sem nenhuma por perto, 1 ao pé de uma; o jogo tira da distância do foco da câmera à mais próxima. */
  fall: number;
  /** Bando de arribação (`Theme.migration`): 0 sem bando no céu, 1 com ele passando sobre o foco da câmera. */
  flock: number;
  /** De que lado a água corre (−1 esquerda, 1 direita), só no passeio na rua. */
  waterSide?: number;
}

/** O que a peça colocada tem, para o som de assentar (respingo, folhas, trilho). */
interface Landing {
  water: boolean;
  forest: boolean;
  rail: boolean;
}

type SpecialSound = 'station' | 'watermill' | 'lighthouse';
type SceneSound = 'chocalhos' | 'tambor' | 'corneta';

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  /** Os três grupos que os controles de volume de Aa mexem: música, efeitos (`sfxBus`) e o ambiente (`amb.bus`). */
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  /** O eco de cada grupo: o rastro do sino segue o volume do grupo dele (com um eco só, a música em 0 deixava o eco tocando). */
  private echoes = new Map<AudioNode, DelayNode>();
  /** Nó do meio do caminho (filtro, panorama) → o grupo a que ele leva, para o som que passa por ele achar o eco certo. */
  private via = new WeakMap<AudioNode, AudioNode>();
  private vol: Volumes = { ...VOLUME_FULL };
  private nextBeat = 0;
  private beat = 0;
  private lastDeg = 2;
  private mood: Mood = 'day';
  private style: MusicStyle | null = null;
  /** Era da vila (0 a 3): a música ganha bordão, cordas e sinos, como a trilha do AoE IV. */
  private era = 0;
  private plucks = new Map<number, AudioBuffer>();
  /** Som de ambiente: vento e água em laço contínuo, pássaros, grilos e vila sorteados. */
  private amb: { bus: GainNode; wind: GainNode; windF: BiquadFilterNode; water: GainNode; fall: GainNode; side: StereoPannerNode } | null = null;
  private noise: AudioBuffer | null = null;
  private mix: Ambience = { open: 0, forest: 0, water: 0, village: 0, rail: 0, near: 0, fall: 0, flock: 0 };
  private nextGust = 0;
  /** Sons de ambiente que o tema pede (Theme.ambience), somados ao ambiente por proximidade. */
  private themeAmb: readonly AmbienceSpec[] = [];
  private flockKit: MigrantKit | undefined;
  enabled = true;
  /** Música ambiente ligada (só toca com `enabled`). */
  music = true;

  unlock() {
    if (this.ctx) {
      // Qualquer estado parado, não só 'suspended': o Safari do iOS deixa o contexto em 'interrupted' depois de uma ligação
      // ou da Siri, e o som não voltava no toque seguinte.
      if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') void this.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = MASTER_GAIN;
      const limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -1;
      limit.knee.value = 0;
      limit.ratio.value = 20;
      limit.attack.value = 0.002;
      limit.release.value = 0.25;
      const trim = ctx.createGain();
      trim.gain.value = LIMIT_TRIM;
      this.master.connect(limit).connect(trim).connect(ctx.destination);
      this.musicBus = ctx.createGain();
      this.musicBus.connect(this.master);
      this.sfxBus = ctx.createGain();
      this.sfxBus.connect(this.master);
      this.addEcho(this.musicBus);
      this.addEcho(this.sfxBus);
      this.nextBeat = ctx.currentTime + 0.4;
      this.buildAmbience();
      this.applyVolumes(0);
      // Agenda com folga de meio segundo: um quadro lento não atrasa a música.
      window.setInterval(() => {
        this.scheduleMusic();
        this.scheduleAmbience();
      }, 200);
    } catch {
      this.ctx = null;
    }
  }

  /** Liga ou desliga efeitos e música; a música some e volta em rampa, sem estalo. O ambiente segue os efeitos: tem som mesmo com a música desligada. */
  setOutput(enabled: boolean, music: boolean) {
    this.enabled = enabled;
    this.music = music;
    // A música e o ambiente entram e saem em rampa; os efeitos, na rampa curta dos controles: o clique que liga o som já
    // se ouve inteiro, e desligar com um sino tocando não estala.
    this.applyVolumes(0.6, VOLUME_RAMP, 0.6);
  }

  /** Volumes de Aa (0 a 100 cada). Antes do primeiro gesto só guarda: o contexto nasce com eles. */
  setVolumes(v: Volumes) {
    this.vol = { ...v };
    this.applyVolumes(VOLUME_RAMP);
  }

  /** Leva o ganho de cada grupo ao do controle (ao quadrado, `volumeGain`), em rampa (uma por grupo); mudo zera os três. */
  private applyVolumes(musicRamp: number, sfxRamp = musicRamp, ambRamp = musicRamp) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const to = (node: GainNode | null | undefined, v: number, ramp: number) => {
      if (!node) return;
      const g = node.gain;
      g.cancelScheduledValues(t);
      if (ramp <= 0) g.setValueAtTime(v, t);
      else {
        g.setValueAtTime(g.value, t);
        g.linearRampToValueAtTime(v, t + ramp);
      }
    };
    to(this.musicBus, this.enabled && this.music ? volumeGain(this.vol.music) : 0, musicRamp);
    to(this.sfxBus, this.enabled ? volumeGain(this.vol.sfx) : 0, sfxRamp);
    to(this.amb?.bus, this.enabled ? volumeGain(this.vol.amb) : 0, ambRamp);
  }

  /** Eco curto, que dá "ambiente" aos sinos: um por grupo, com a volta no próprio grupo. */
  private addEcho(bus: GainNode) {
    const ctx = this.ctx!;
    const d = ctx.createDelay(1);
    d.delayTime.value = 0.23;
    const fb = ctx.createGain();
    fb.gain.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    d.connect(fb).connect(d);
    d.connect(wet).connect(bus);
    this.echoes.set(bus, d);
  }

  /**
   * O eco do grupo a que `dest` leva (o grupo, ou um nó registrado em `via`). Sem registro, nenhum: melhor o som sair
   * sem eco que tocar o eco num grupo com outro volume. `tests/audio-graph.ts` confere que o eco de cada som é o do grupo dele.
   */
  private echoOf(dest: AudioNode) {
    return this.echoes.get(this.via.get(dest) ?? dest) ?? null;
  }

  /** Paisagem perto do foco da câmera (o jogo chama algumas vezes por segundo). */
  setAmbience(m: Ambience) {
    this.mix = m;
  }

  /** A ave do bando de arribação do tema, para o chamado dela quando o bando passa (sem bando, nada). */
  setFlockKit(kit: MigrantKit | undefined) {
    this.flockKit = kit;
  }

  /** Sons de ambiente do tema (aves, sapos, grilos, cigarras, vento, gelo, sinos, água); sem lista, só o ambiente de sempre. */
  setThemeAmbience(list: readonly AmbienceSpec[] | undefined) {
    this.themeAmb = list ?? [];
  }

  /** Ruído branco de 2 s em laço, a matéria do vento, da água e dos respingos. */
  private noiseBuffer(ctx: AudioContext) {
    if (this.noise) return this.noise;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return (this.noise = buf);
  }

  private buildAmbience() {
    const ctx = this.ctx!;
    const bus = ctx.createGain();
    bus.connect(this.master!);
    // Vento: ruído num passa-banda largo cuja frequência passeia (rajadas).
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer(ctx);
    windSrc.loop = true;
    const windF = ctx.createBiquadFilter();
    windF.type = 'bandpass';
    windF.frequency.value = 420;
    windF.Q.value = 0.8;
    const wind = ctx.createGain();
    wind.gain.value = 0;
    windSrc.connect(windF).connect(wind).connect(bus);
    windSrc.start();
    // Água: ruído entre 400 Hz e 2 kHz com o volume tremendo em duas frequências que não
    // batem entre si, o que soa como correnteza borbulhando em vez de chiado.
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = this.noiseBuffer(ctx);
    waterSrc.loop = true;
    waterSrc.loopStart = 0.7;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 400;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2000;
    const babble = ctx.createGain();
    babble.gain.value = 0.7;
    for (const [hz, depth] of [[5.3, 0.18], [8.9, 0.12]]) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = hz;
      const g = ctx.createGain();
      g.gain.value = depth;
      lfo.connect(g).connect(babble.gain);
      lfo.start();
    }
    const water = ctx.createGain();
    water.gain.value = 0;
    // De que lado a água corre, para quem passeia na rua (no mapa, no meio).
    const side = ctx.createStereoPanner();
    // Entrada em estéreo: com ela o meio passa intacto; em mono ele sairia 3 dB mais baixo que a ligação direta.
    side.channelCount = 2;
    side.channelCountMode = 'explicit';
    this.via.set(side, bus);
    waterSrc.connect(hp).connect(lp).connect(babble).connect(water).connect(side).connect(bus);
    waterSrc.start(0, 0.7);
    // Cachoeira: ruído largo e grave (passa-banda perto de 700 Hz, sem os agudos do rio), com o volume balançando devagar.
    const fallSrc = ctx.createBufferSource();
    fallSrc.buffer = this.noiseBuffer(ctx);
    fallSrc.loop = true;
    fallSrc.loopStart = 0.3;
    const fbp = ctx.createBiquadFilter();
    fbp.type = 'bandpass';
    fbp.frequency.value = 700;
    fbp.Q.value = 0.45;
    const flp = ctx.createBiquadFilter();
    flp.type = 'lowpass';
    flp.frequency.value = 2600;
    const roar = ctx.createGain();
    roar.gain.value = 0.85;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.37;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.12;
    lfo.connect(lfoDepth).connect(roar.gain);
    lfo.start();
    const fall = ctx.createGain();
    fall.gain.value = 0;
    fallSrc.connect(fbp).connect(flp).connect(roar).connect(fall).connect(bus);
    fallSrc.start(0, 0.3);
    this.amb = { bus, wind, windF, water, fall, side };
    this.addEcho(bus);
  }

  /** Ajusta os laços à paisagem e sorteia os sons soltos da próxima fração de segundo. */
  private scheduleAmbience() {
    const ctx = this.ctx, a = this.amb;
    if (!ctx || !a || ctx.state !== 'running' || !this.enabled || this.vol.amb === 0) return;
    const m = this.mix, t = ctx.currentTime;
    const night = this.mood === 'night';
    a.wind.gain.setTargetAtTime(0.05 + 0.07 * m.open + 0.1 * (1 - m.near), t, 1.2);
    a.water.gain.setTargetAtTime(0.14 * m.water * (0.35 + 0.65 * m.near), t, 0.8);
    a.side.pan.setTargetAtTime(m.waterSide ?? 0, t, 0.25);
    // A queda ouve-se de mais longe que o rio, e some ao se afastar a câmera (a distância já entra em `fall`).
    a.fall.gain.setTargetAtTime(0.2 * m.fall * (0.4 + 0.6 * m.near), t, 0.6);
    if (t > this.nextGust) {
      this.nextGust = t + 1.5 + Math.random() * 3;
      a.windF.frequency.setTargetAtTime(260 + Math.random() * 520, t, 1.4);
    }
    const near = 0.25 + 0.75 * m.near;
    if (night) {
      if (Math.random() < 0.22 * (m.open + 0.5 * m.forest) * near) this.crickets();
      if (Math.random() < 0.012 * m.forest * near) this.owl();
    } else {
      if (Math.random() < (0.14 * m.forest + 0.04 * m.open) * near) this.chirp();
      if (Math.random() < 0.02 * m.village * near) this.villageBell();
    }
    if (Math.random() < 0.004 * m.rail * near) this.whistle(0.35, a.bus, 0.012);
    for (const s of this.themeAmb) this.themeSound(s, m, this.mood, near);
    // O bando de arribação se ouve de longe (está alto): o chamado não depende do zoom, só de quão perto passa do foco.
    if (this.flockKit && m.flock > 0 && Math.random() < 0.12 * m.flock) this.flockCall(this.flockKit, m.flock);
  }

  /** Sorteia, nesta fração de segundo, o som solto de um item de `Theme.ambience` (o peso escala a chance e o volume). */
  private themeSound(s: AmbienceSpec, m: Ambience, mood: Mood, near: number) {
    const w = s.weight, night = mood === 'night', dusk = mood === 'dusk' || mood === 'night', rnd = Math.random();
    switch (s.kind) {
      case 'aves':
        if (!night && rnd < 0.1 * w * (0.5 * m.forest + 0.4 * m.open + 0.12) * near) this.chirp();
        break;
      case 'sapos':
        if (dusk && rnd < 0.2 * w * (m.water + 0.08) * near) this.frog();
        break;
      case 'grilos':
        if (night && rnd < 0.2 * w * (m.open + 0.5 * m.forest + 0.15) * near) this.crickets();
        break;
      case 'cigarras':
        if (!night && mood !== 'dawn' && rnd < 0.07 * w * (m.open + 0.7 * m.forest + 0.1) * near) this.cicada();
        break;
      case 'vento':
        if (rnd < 0.025 * w) this.howl(w);
        break;
      case 'gelo':
        if (rnd < 0.03 * w * (m.water + 0.4 * m.open + 0.1) * near) this.iceCrack();
        break;
      case 'sinos':
        if (rnd < 0.035 * w * (m.village + 0.12) * near) this.villageBell();
        break;
      case 'agua':
        if (rnd < 0.25 * w * m.water * near) this.drip();
        break;
    }
  }

  /**
   * Chamado do bando de arribação. Ganso: duas a quatro buzinadas nasais curtas, às vezes de duas aves em alturas diferentes.
   * Flamingo: grunhidos mais graves, em série. Cegonha: quase não tem voz, e o som dela é o matraquear do bico (estalos
   * secos e rápidos de ruído) que se ouve no bando ao passar. Ganso-bravo: buzinadas mais graves e seguidas. Íbis e biguá:
   * grunhidos baixos e poucos. Grous: o clarim rolado; cisne-bravo: a trompa de duas notas.
   */
  private flockCall(kit: MigrantKit, near: number) {
    const ctx = this.ctx!;
    const out = this.ambOut(0.5 + 0.5 * near);
    let t = ctx.currentTime + Math.random() * 0.15;
    if (kit === 'cegonha') {
      const n = 8 + Math.floor(Math.random() * 8), step = 1 / (13 + Math.random() * 5);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800 + Math.random() * 900;
      bp.Q.value = 2.5;
      bp.connect(out);
      for (let i = 0; i < n; i++, t += step) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer(ctx);
        const g = ctx.createGain();
        const v = 0.05 * (1 - (0.6 * i) / n);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(v, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
        src.connect(g).connect(bp);
        src.start(t, Math.random() * 1.8);
        src.stop(t + 0.04);
      }
      return;
    }
    if (kit === 'tancho' || kit === 'grou' || kit === 'cisne') {
      // Grou: o clarim rolado ("krrooo"), de uma ou duas aves em dueto, com o tremor rápido que dá o rolar. Cisne-bravo: o
      // "whup-ah" de trompa, duas ou três notas curtas, a segunda mais alta.
      const swan = kit === 'cisne';
      const voices = Math.random() < 0.5 ? 2 : 1;
      for (let v = 0; v < voices; v++) {
        const f0 = (swan ? 430 : kit === 'tancho' ? 640 : 560) * (1 + v * 0.12) * (0.94 + Math.random() * 0.12);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f0 * 2.2;
        bp.Q.value = 1.4;
        bp.connect(out);
        let tv = t + v * (0.2 + Math.random() * 0.15);
        const n = swan ? 2 + Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 2);
        for (let i = 0; i < n; i++) {
          const dur = swan ? 0.22 : 0.42 + Math.random() * 0.12;
          const f = f0 * (swan && i % 2 ? 1.22 : 1);
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(f * 0.96, tv);
          o.frequency.linearRampToValueAtTime(f * 1.03, tv + dur * 0.3);
          o.frequency.exponentialRampToValueAtTime(f * 0.9, tv + dur);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, tv);
          g.gain.exponentialRampToValueAtTime(0.024, tv + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0001, tv + dur);
          let node: AudioNode = o.connect(g);
          if (!swan) {
            // O rolar do grou: o volume treme a ~24 Hz.
            const trem = ctx.createGain();
            trem.gain.value = 0.6;
            const lfo = ctx.createOscillator();
            lfo.frequency.value = 22 + Math.random() * 6;
            const depth = ctx.createGain();
            depth.gain.value = 0.4;
            lfo.connect(depth).connect(trem.gain);
            lfo.start(tv);
            lfo.stop(tv + dur + 0.02);
            node = node.connect(trem);
          }
          node.connect(bp);
          o.start(tv);
          o.stop(tv + dur + 0.02);
          tv += dur + (swan ? 0.12 : 0.35) + Math.random() * 0.1;
        }
      }
      return;
    }
    // Buzinadas (gansos) e grunhidos (flamingo, íbis, biguá): o tom de partida, o filtro, quantas, o passo e a duração de cada.
    const V: Record<'ganso' | 'ganso-bravo' | 'flamingo' | 'ibis' | 'bigua', { f0: number; bp: number; q: number; n: [number, number]; step: number; dur: number; gain: number; end: number; duo: number }> = {
      ganso: { f0: 330, bp: 1100, q: 2.2, n: [2, 4], step: 0.26, dur: 0.13, gain: 0.03, end: 0.88, duo: 0.5 },
      'ganso-bravo': { f0: 255, bp: 900, q: 2, n: [3, 5], step: 0.2, dur: 0.12, gain: 0.03, end: 0.84, duo: 0.5 },
      flamingo: { f0: 210, bp: 650, q: 1.6, n: [3, 5], step: 0.17, dur: 0.09, gain: 0.022, end: 0.8, duo: 0 },
      ibis: { f0: 170, bp: 520, q: 1.4, n: [1, 3], step: 0.22, dur: 0.1, gain: 0.014, end: 0.78, duo: 0 },
      bigua: { f0: 140, bp: 460, q: 1.5, n: [2, 4], step: 0.15, dur: 0.08, gain: 0.018, end: 0.75, duo: 0 },
    };
    const c = V[kit];
    const voices = Math.random() < c.duo ? 2 : 1;
    for (let v = 0; v < voices; v++) {
      const f0 = c.f0 * (1 + v * 0.18) * (0.92 + Math.random() * 0.16);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = c.bp;
      bp.Q.value = c.q;
      bp.connect(out);
      let tv = t + v * (0.09 + Math.random() * 0.1);
      const n = c.n[0] + Math.floor(Math.random() * (c.n[1] - c.n[0] + 1));
      for (let i = 0; i < n; i++, tv += c.step + Math.random() * 0.08) {
        const dur = c.dur;
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f0 * 1.06, tv);
        o.frequency.exponentialRampToValueAtTime(f0 * c.end, tv + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, tv);
        g.gain.exponentialRampToValueAtTime(c.gain, tv + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, tv + dur);
        o.connect(g).connect(bp);
        o.start(tv);
        o.stop(tv + dur + 0.02);
      }
    }
  }

  /** Sapo: dois a quatro "croacs" graves e roucos (quadrada abafada com o tom caindo). */
  private frog() {
    const ctx = this.ctx!;
    const out = this.ambOut(0.7);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    f.connect(out);
    const f0 = 190 + Math.random() * 110;
    let t = ctx.currentTime + Math.random() * 0.2;
    for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++, t += 0.13 + Math.random() * 0.05) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.62, t + 0.1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.02, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      o.connect(g).connect(f);
      o.start(t);
      o.stop(t + 0.13);
    }
  }

  /** Cigarra: um zumbido agudo e áspero (ruído estreito) que pulsa rápido por ~1,5 s. */
  private cicada() {
    const ctx = this.ctx!;
    const t = ctx.currentTime + Math.random() * 0.2, dur = 1 + Math.random() * 1.1;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx);
    src.loop = true; // o ruído tem 2 s; o zumbido pode passar disso
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 5200 + Math.random() * 1400;
    bp.Q.value = 6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.25);
    g.gain.setValueAtTime(0.5, t + dur - 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    const pulse = ctx.createGain();
    pulse.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 38 + Math.random() * 10;
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth).connect(pulse.gain);
    src.connect(bp).connect(pulse).connect(g).connect(this.ambOut(0.45));
    src.start(t, Math.random() * 1.5);
    lfo.start(t);
    src.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
  }

  /** Vento que uiva: ruído passa-banda que sobe e desce devagar, por 2 a 4 s. */
  private howl(w: number) {
    const ctx = this.ctx!;
    const t = ctx.currentTime, dur = 2 + Math.random() * 2;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx);
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 5;
    const f0 = 320 + Math.random() * 220;
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.linearRampToValueAtTime(f0 * 1.5, t + dur * 0.5);
    bp.frequency.linearRampToValueAtTime(f0 * 0.9, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16 * Math.min(1.5, w), t + dur * 0.45);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(this.ambOut(1));
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }

  /** Gelo estalando: um estalo seco que desce, seguido de um "ping" agudo que vibra no lago. */
  private iceCrack() {
    const ctx = this.ctx!;
    const out = this.ambOut(0.9);
    this.burst(0, 0.18, 'highpass', 4200, 900, 0.5, out);
    const t = ctx.currentTime + 0.03;
    const f = 1500 + Math.random() * 900;
    this.voice(f, t, 0.5, 'sine', 0.03, out, 0.002, false);
    this.voice(f * 1.5, t, 0.28, 'sine', 0.014, out, 0.002, false);
  }

  /** Gota na água: um pingo curto que sobe de tom. */
  private drip() {
    const ctx = this.ctx!;
    const out = this.ambOut(0.6);
    const t = ctx.currentTime + Math.random() * 0.1, f = 700 + Math.random() * 600;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 2.1, t + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.14);
  }

  /** Som de um easter egg (Theme.eggs): sinos, brilho (arpejo agudo) ou coro (acorde de vidro). */
  egg(kind: EggSound) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.05;
    if (kind === 'sinos') {
      [0, 7, 12, 16].forEach((s, i) => this.bell(523.25 * Math.pow(2, s / 12), t + i * 0.32, 3, 0.05, this.sfxBus!));
    } else if (kind === 'brilho') {
      [12, 16, 19, 24, 28, 31].forEach((s, i) => this.voice(523.25 * Math.pow(2, s / 12), t + i * 0.07, 0.9, 'sine', 0.05, this.sfxBus!, 0.006, true));
    } else {
      // Coro: acorde aberto de vidro (senos com parcial aguda), de entrada lenta.
      [0, 7, 12, 16, 19].forEach((s, i) => {
        const f = 261.63 * Math.pow(2, s / 12);
        this.voice(f, t + i * 0.05, 3.6, 'sine', 0.04, this.sfxBus!, 0.6, true);
        this.voice(f * 4.02, t + i * 0.05, 2.2, 'sine', 0.008, this.sfxBus!, 0.5, true);
      });
    }
  }

  /**
   * A cena da paisagem chega à tela (`ui/scenes.ts`), baixinho: `chocalhos` = os sinos do rebanho ou da fila, em passo de bicho; `tambor` = o
   * tambor e a madeira de um cortejo; `corneta` = o toque do barqueiro.
   */
  scene(kind: SceneSound) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.05, out = this.sfxBus!;
    if (kind === 'chocalhos') [0, 0.38, 0.6, 1.02, 1.36, 1.7].forEach((at, i) => this.bell([659, 784, 587, 880, 698, 784][i], t + at, 0.7, i % 2 ? 0.018 : 0.026, out));
    else if (kind === 'tambor') [0, 0.55, 1.1, 1.38, 1.65].forEach((at, i) => (this.voice(i === 3 ? 110 : 82, t + at, 0.5, 'sine', 0.11, out, 0.005, true), this.pluck(1175, t + at + 0.28, 0.012, out)));
    else [0, 0.32, 0.64].forEach((at, i) => this.voice([392, 523.25, 392][i], t + at, i === 2 ? 0.9 : 0.34, 'triangle', 0.05, out, 0.04, true));
  }

  /** Som solto do ambiente: um panorama aleatório e o volume do ambiente. */
  private ambOut(vol: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.value = vol;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    g.connect(pan).connect(this.amb!.bus);
    this.via.set(g, this.amb!.bus);
    return g;
  }

  /** Pássaro: 2 a 4 assobios curtos que descem. */
  private chirp() {
    const ctx = this.ctx!;
    const out = this.ambOut(1);
    const f0 = 2600 + Math.random() * 1800;
    const n = 2 + Math.floor(Math.random() * 3);
    let t = ctx.currentTime + Math.random() * 0.2;
    for (let i = 0; i < n; i++, t += 0.09 + Math.random() * 0.06) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(f0 * (1 + 0.15 * Math.random()), t);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.7, t + 0.07);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.022, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.1);
    }
  }

  /** Grilos: trem de pulsos agudos. */
  private crickets() {
    const ctx = this.ctx!;
    const out = this.ambOut(0.5);
    const f = 4200 + Math.random() * 900;
    let t = ctx.currentTime + Math.random() * 0.2;
    for (let i = 0; i < 3 + Math.floor(Math.random() * 4); i++, t += 0.045) this.voice(f, t, 0.025, 'sine', 0.02, out, 0.004, false);
  }

  /** Coruja: dois pios graves, o segundo mais longo. */
  private owl() {
    const t = this.ctx!.currentTime;
    const out = this.ambOut(1);
    this.voice(392, t, 0.3, 'sine', 0.025, out, 0.06, false);
    this.voice(349, t + 0.45, 0.6, 'sine', 0.025, out, 0.08, false);
  }

  /** Vila ao longe: um sino pequeno, abafado. */
  private villageBell() {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1800;
    f.connect(this.ambOut(1));
    this.via.set(f, this.amb!.bus);
    this.bell(660 * Math.pow(2, PENTA[Math.floor(Math.random() * 5)] / 12), ctx.currentTime, 1.6, 0.012, f);
  }

  /** Apito de trem: duas notas em quinta, com vibrato leve. */
  private whistle(dur: number, dest: AudioNode, vol: number) {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 6;
    const depth = ctx.createGain();
    depth.gain.value = 8;
    lfo.connect(depth);
    for (const fr of [740, 1109]) {
      const o = ctx.createOscillator();
      o.frequency.value = fr;
      depth.connect(o.detune);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.05);
      g.gain.setValueAtTime(vol, t + dur);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
      o.connect(g).connect(dest);
      o.start(t);
      o.stop(t + dur + 0.3);
    }
    lfo.start(t);
    lfo.stop(t + dur + 0.3);
  }

  /** Rajada de ruído filtrado: a base do respingo, das folhas e do estalo do trilho. */
  private burst(at: number, dur: number, type: BiquadFilterType, from: number, to: number, vol: number, dest: AudioNode) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx);
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }

  setMood(m: Mood) {
    this.mood = m;
  }

  /** Escala e timbre do tema, e a era atual (as camadas da música). */
  setStyle(style: MusicStyle | undefined, era: number) {
    this.style = style ?? null;
    this.era = era;
  }

  /** Escala em uso: a do tema ou a da hora do dia. */
  private scale(m: (typeof MOODS)[Mood]) {
    return this.style?.scale ?? m.scale;
  }

  /** Grau da escala (pode passar do tamanho dela: sobe oitavas) em semitons. */
  private degree(sc: number[], deg: number) {
    return sc[((deg % sc.length) + sc.length) % sc.length] + 12 * Math.floor(deg / sc.length);
  }

  /** Aba oculta: suspende o áudio inteiro (a música não fica tocando em segundo plano). */
  pause(hidden: boolean) {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else
      void this.ctx.resume().then(() => {
        if (this.ctx) this.nextBeat = Math.max(this.nextBeat, this.ctx.currentTime + 0.2);
      });
  }

  private scheduleMusic() {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus || ctx.state !== 'running') return;
    if (!this.enabled || !this.music || this.vol.music === 0) {
      this.nextBeat = ctx.currentTime + 0.3;
      return;
    }
    const m = MOODS[this.mood];
    const sc = this.scale(m);
    const top = sc.length * 2 - 1;
    while (this.nextBeat < ctx.currentTime + 0.5) {
      const t = this.nextBeat;
      if (this.beat % PAD_BEATS === 0) {
        this.pad(t, m.beat * PAD_BEATS, m);
        // Camadas da era: bordão na tônica (II), acorde de sinos (IV).
        if (this.era >= 1) this.drone(130.81 * Math.pow(2, (m.root - 12) / 12), t, m.beat * PAD_BEATS);
        if (this.era >= 3) [0, 2, 4].forEach((d, i) => this.bell(523.25 * Math.pow(2, (m.root + this.degree(sc, d)) / 12), t + i * 0.09, 3.5, 0.012, this.musicBus!));
      }
      if (Math.random() < m.density) {
        // Passeio pela escala em passos curtos: soa como melodia, não como notas soltas.
        this.lastDeg = Math.max(0, Math.min(top, this.lastDeg + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
        this.melody(392 * Math.pow(2, (m.root + this.degree(sc, this.lastDeg)) / 12), t, 2.2, 0.032, this.musicBus);
      } else if (this.era >= 2 && Math.random() < 0.3) {
        // Cordas dedilhadas (III): notas do acorde uma oitava abaixo, entre as da melodia.
        this.pluck(196 * Math.pow(2, (m.root + this.degree(sc, [0, 2, 4][Math.floor(Math.random() * 3)])) / 12), t, 0.05, this.musicBus);
      }
      this.beat++;
      this.nextBeat += m.beat;
    }
  }

  /** Acorde longo e grave, abafado, que dá o "chão" da música. */
  private pad(t: number, dur: number, m: (typeof MOODS)[Mood]) {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 700;
    f.connect(this.musicBus!);
    const sc = this.scale(m);
    const deg = [0, 2, 3][Math.floor(Math.random() * 3)];
    for (const step of [0, 2, 4]) {
      const semi = m.root + this.degree(sc, deg + step);
      for (const det of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = 130.81 * Math.pow(2, semi / 12);
        o.detune.value = det;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.012, t + dur * 0.35);
        g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.1);
        o.connect(g).connect(f);
        o.start(t);
        o.stop(t + dur * 1.1 + 0.1);
      }
    }
  }

  /** Nota da melodia no timbre do tema. */
  private melody(freq: number, t: number, dur: number, vol: number, dest: AudioNode) {
    const tb = this.style?.timbre ?? 'flute';
    if (tb === 'pluck') this.pluck(freq, t, vol * 1.6, dest);
    else if (tb === 'bell') this.bell(freq, t, dur * 1.4, vol, dest);
    else if (tb === 'reed') this.reed(freq, t, dur * 0.8, vol, dest);
    else {
      this.voice(freq, t, dur, 'sine', vol, dest, 0.03, true);
      if (tb === 'glass') this.voice(freq * 4.02, t, dur * 0.5, 'sine', vol * 0.18, dest, 0.01, true);
    }
  }

  /** Palheta: dente-de-serra com filtro passa-baixa e ataque macio. */
  private reed(freq: number, t: number, dur: number, vol: number, dest: AudioNode) {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq * 3;
    f.Q.value = 2;
    f.connect(dest);
    const echo = this.echoOf(dest);
    if (echo) f.connect(echo);
    this.voice(freq, t, dur, 'sawtooth', vol * 0.6, f, 0.06, false);
  }

  /** Sino: parciais inarmônicas que somem em tempos diferentes. */
  private bell(freq: number, t: number, dur: number, vol: number, dest: AudioNode) {
    for (const [k, v, d] of [[1, 1, 1], [2.76, 0.4, 0.5], [5.4, 0.2, 0.3]]) this.voice(freq * k, t, dur * d, 'sine', vol * v, dest, 0.004, true);
  }

  /** Bordão: dente-de-serra grave e abafado, que entra e sai devagar com o acorde. */
  private drone(freq: number, t: number, dur: number) {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 320;
    f.connect(this.musicBus!);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.01, t + dur * 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.05);
    o.connect(g).connect(f);
    o.start(t);
    o.stop(t + dur * 1.05 + 0.1);
  }

  /** Corda dedilhada (Karplus-Strong): ruído que passa por uma linha de atraso com média. */
  private pluck(freq: number, t: number, vol: number, dest: AudioNode) {
    const ctx = this.ctx!;
    const key = Math.round(freq);
    let buf = this.plucks.get(key);
    if (!buf) {
      const sr = ctx.sampleRate, len = Math.floor(sr * 1.6), n = Math.max(2, Math.round(sr / freq));
      buf = ctx.createBuffer(1, len, sr);
      const out = buf.getChannelData(0);
      const ring = new Float32Array(n);
      for (let i = 0; i < n; i++) ring[i] = Math.random() * 2 - 1;
      for (let i = 0, j = 0; i < len; i++, j = (j + 1) % n) {
        out[i] = ring[j];
        ring[j] = 0.5 * (ring[j] + ring[(j + 1) % n]) * 0.996;
      }
      this.plucks.set(key, buf);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = vol * 3;
    src.connect(g).connect(dest);
    const echo = this.echoOf(dest);
    if (echo) g.connect(echo);
    src.start(t);
  }

  private voice(freq: number, t: number, dur: number, type: OscillatorType, vol: number, dest: AudioNode, attack: number, echo: boolean) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    const e = echo ? this.echoOf(dest) : null;
    if (e) g.connect(e);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private ready() {
    return this.enabled && this.ctx && this.sfxBus && this.vol.sfx > 0 ? this.ctx : null;
  }

  private tone(freq: number, at: number, dur: number, type: OscillatorType, vol: number, echo = false) {
    const ctx = this.ready();
    if (!ctx) return;
    this.voice(freq, ctx.currentTime + at, dur, type, vol, this.sfxBus!, 0.012, echo);
  }

  /** "Toc" de madeira ao assentar a peça. */
  place(matches: number) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.08);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900 + Math.random() * 300;
    const g = ctx.createGain();
    g.gain.value = 0.7;
    src.connect(f).connect(g).connect(this.sfxBus!);
    src.start(t);
    this.tone(150 + Math.random() * 20, 0, 0.14, 'sine', 0.35);
    for (let i = 0; i < Math.min(matches, 6); i++) this.note(PENTA[i], 0.05 + i * 0.055, 0.35, 0.07);
  }

  /** O terreno da peça no pouso: respingo no rio, folhas na floresta, estalo no trilho. */
  land(l: Landing) {
    if (!this.ready()) return;
    const out = this.sfxBus!;
    if (l.water) {
      this.burst(0, 0.35, 'bandpass', 2400, 500, 0.28, out);
      this.burst(0.07, 0.2, 'bandpass', 3200, 1200, 0.12, out);
    }
    if (l.forest) this.burst(0.02, 0.4, 'highpass', 5000, 2500, 0.1, out);
    if (l.rail) [0.03, 0.15].forEach((at) => this.burst(at, 0.05, 'bandpass', 2600, 2200, 0.3, out));
  }

  /** Sítio descoberto: arpejo de sinos que sobe, mais brilhante que o da missão. */
  discover() {
    const ctx = this.ready();
    if (!ctx) return;
    [0, 4, 7, 11, 14].forEach((s, i) => this.bell(784 * Math.pow(2, s / 12), ctx.currentTime + 0.1 + i * 0.07, 1.4, 0.035, this.sfxBus!));
  }

  /**
   * Peça ganha (produção das construções, cerco que devolve peça): batidas secas de madeira, uma por peça (até 4), como
   * peças empilhando na mão, e um dedilhado que sobe em terça e quinta e fecha na oitava. Entra depois do "toc" do pouso.
   */
  tileGain(n: number, at = 0.35) {
    const ctx = this.ready();
    if (!ctx) return;
    const k = Math.max(1, Math.min(4, Math.round(n)));
    const out = this.sfxBus!;
    for (let i = 0; i < k; i++) this.burst(at + i * 0.09, 0.05, 'bandpass', 1900 + i * 250, 1500 + i * 250, 0.22, out);
    const t = ctx.currentTime + at + k * 0.09;
    [0, 4, 7].forEach((s, i) => this.pluck(392 * Math.pow(2, s / 12), t + i * 0.06, 0.05, out));
    this.pluck(784, t + 0.2, 0.04, out);
  }

  /** Peça especial assentada: o apito da estação (`train`; sem trem no tema, a sineta da pousada), a roda do moinho, a buzina do farol. */
  special(kind: SpecialSound, train = true) {
    const ctx = this.ready();
    if (!ctx) return;
    const out = this.sfxBus!;
    if (kind === 'station' && !train) [0, 0.22, 0.44].forEach((at, i) => this.pluck(i % 2 ? 1319 : 1568, ctx.currentTime + 0.05 + at, 0.045, out));
    else if (kind === 'station') this.whistle(0.6, out, 0.05);
    else if (kind === 'watermill') {
      // Pás batendo na água em ritmo, e o rangido grave do eixo.
      for (let i = 0; i < 4; i++) this.burst(0.1 + i * 0.28, 0.22, 'bandpass', 1800, 600, 0.2, out);
      this.voice(98, ctx.currentTime + 0.1, 1.2, 'sawtooth', 0.02, out, 0.2, false);
    } else {
      // Buzina de nevoeiro: dente-de-serra grave abafado, longo.
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 380;
      f.connect(out);
      const echo = this.echoOf(out);
      if (echo) f.connect(echo);
      this.voice(110, ctx.currentTime + 0.1, 1.8, 'sawtooth', 0.12, f, 0.25, false);
      this.voice(110.8, ctx.currentTime + 0.1, 1.8, 'sawtooth', 0.08, f, 0.25, false);
    }
  }

  private wxVoice: { g: GainNode; src: AudioBufferSourceNode; lfo?: OscillatorNode; vol?: number; at?: number } | null = null;

  /**
   * Som do clima tocável. Chuva: ruído filtrado (chiado fino com pingos). Neve, nevasca, areia e neblina: vento que sobe e
   * desce, mais fundo ou mais agudo. Sol: um acorde curto de sinos. `null` (ou outro clima) leva o anterior a sumir.
   * Vai pelo barramento do ambiente, então segue o volume geral e o mudo. Com `follow` o volume vem de `weatherLevel`, a cada
   * quadro, e a voz toca até o próximo `weather`; sem ele o envelope dura `secs`.
   */
  weather(kind: 'rain' | 'storm' | 'snow' | 'sun' | 'blizzard' | 'sand' | 'fog' | null, secs = 30, follow = false) {
    const ctx = this.ctx;
    const old = this.wxVoice;
    if (old && ctx) {
      this.wxVoice = null;
      const t = ctx.currentTime;
      old.g.gain.cancelScheduledValues(t);
      old.g.gain.setValueAtTime(old.g.gain.value, t);
      old.g.gain.linearRampToValueAtTime(0, t + 1.2);
      old.src.stop(t + 1.3);
      old.lfo?.stop(t + 1.3);
    }
    if (!ctx || !this.amb || !kind) return;
    if (kind === 'sun') {
      // O sol é um acorde de sinos que toca uma vez, quando quem joga o chama: é efeito (e obedece ao volume deles). A
      // chuva e a neve, que ficam tocando em laço, são ambiente.
      if (!this.ready()) return;
      // Maior com sétima maior, em sinos suaves e espaçados.
      [0, 4, 7, 11].forEach((st, i) => this.bell(523.25 * Math.pow(2, st / 12), ctx.currentTime + 0.15 + i * 0.16, 1.8, 0.03, this.sfxBus!));
      return;
    }
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx);
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = 0;
    let lfo: OscillatorNode | undefined;
    if (kind === 'rain' || kind === 'storm') {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = kind === 'storm' ? 500 : 1400;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 7000;
      src.connect(hp).connect(lp).connect(g);
    } else {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const [freq, sway, q] = WIND_VOICE[kind];
      bp.frequency.value = freq;
      bp.Q.value = q;
      lfo = ctx.createOscillator();
      lfo.frequency.value = 0.18;
      const depth = ctx.createGain();
      depth.gain.value = sway;
      lfo.connect(depth).connect(bp.frequency);
      lfo.start(t);
      src.connect(bp).connect(g);
    }
    g.connect(this.amb.bus);
    const vol = { rain: 0.1, storm: 0.16, snow: 0.12, blizzard: 0.17, sand: 0.14, fog: 0.05 }[kind];
    if (follow) {
      src.start(t, Math.random() * 1.5);
      this.wxVoice = { g, src, lfo, vol };
      return;
    }
    const fade = 2.5;
    g.gain.linearRampToValueAtTime(vol, t + fade);
    g.gain.setValueAtTime(vol, t + Math.max(fade, secs - fade));
    g.gain.linearRampToValueAtTime(0, t + secs);
    src.start(t, Math.random() * 1.5);
    src.stop(t + secs + 0.1);
    lfo?.stop(t + secs + 0.1);
    this.wxVoice = { g, src, lfo };
  }

  /** Trovão distante: chega `delay` segundos depois do clarão, cresce devagar e rola até sumir. */
  thunder(delay: number, k: number) {
    const ctx = this.ctx;
    if (!ctx || !this.amb || !this.enabled || this.vol.amb === 0 || ctx.state !== 'running') return;
    const t = ctx.currentTime + delay, src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noiseBuffer(ctx);
    src.loop = true;
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(170, t);
    lp.frequency.linearRampToValueAtTime(60, t + 4);
    g.gain.setValueAtTime(0, t);
    [[0.3, 0.5], [0.8, 0.22], [1.3, 0.4], [2.2, 0.14], [2.8, 0.2], [4.2, 0]].forEach(([at, v]) => g.gain.linearRampToValueAtTime(v * k, t + at));
    src.connect(lp).connect(g).connect(this.amb.bus);
    src.start(t, Math.random() * 1.5);
    src.stop(t + 4.3);
  }

  /** Volume do clima que passa em frente (0 a 1), a cada quadro: o som chega, cresce e vai embora com ela. */
  weatherLevel(k: number) {
    const v = this.wxVoice;
    // Só quando muda de fato: cada chamada deixa um evento na fila do WebAudio.
    if (!v?.vol || !this.ctx || Math.abs(k - (v.at ?? 0)) < 0.01) return;
    v.at = k;
    v.g.gain.setTargetAtTime(v.vol * k, this.ctx.currentTime, 0.5);
  }

  /** Desfazer: um sopro curto que sobe, como a peça voltando para a mão. */
  undo() {
    if (!this.ready()) return;
    this.burst(0, 0.22, 'bandpass', 500, 2400, 0.15, this.sfxBus!);
    this.tone(523.25, 0.08, 0.12, 'sine', 0.05);
  }

  /** Um passo de quem passeia na rua: calçamento bate, terra e mato abafam, neve range. */
  footstep(on: 'pedra' | 'terra' | 'neve', run: boolean) {
    if (!this.ready()) return;
    const v = (run ? 1.3 : 1) * (0.85 + Math.random() * 0.3), f = 0.9 + Math.random() * 0.2;
    if (on === 'neve') {
      this.burst(0, 0.11, 'bandpass', 1500 * f, 700 * f, 0.05 * v, this.sfxBus!);
      this.burst(0.05, 0.08, 'bandpass', 2300 * f, 1300 * f, 0.025 * v, this.sfxBus!);
    } else if (on === 'pedra') {
      this.burst(0, 0.045, 'bandpass', 950 * f, 420 * f, 0.08 * v, this.sfxBus!);
      this.burst(0.012, 0.03, 'highpass', 2600 * f, 2000 * f, 0.012 * v, this.sfxBus!);
    } else this.burst(0, 0.09, 'lowpass', 520 * f, 180 * f, 0.09 * v, this.sfxBus!);
  }

  /** Três batidas de martelo (construção que sobe ao assentar a peça). */
  hammer(at = 0) {
    const ctx = this.ready();
    if (!ctx) return;
    for (let k = 0; k < 3; k++) this.knock(ctx, ctx.currentTime + at + k * 0.11, 0.5 - k * 0.08, 1500 + Math.random() * 300);
  }

  private lastWork = 0;
  /** Uma batida das obras (`works.ts`): martelo na madeira ou enxada na terra, baixinho; com muitos canteiros, no máximo umas sete por segundo. */
  work(kind: 'hammer' | 'hoe', vol: number) {
    const ctx = this.ready();
    if (!ctx || ctx.currentTime - this.lastWork < 0.14) return;
    this.lastWork = ctx.currentTime;
    if (kind === 'hammer') this.knock(ctx, ctx.currentTime, 0.16 * vol, 1150 + Math.random() * 500);
    else this.burst(0, 0.11, 'lowpass', 700 + Math.random() * 200, 240, 0.05 * vol, this.sfxBus!);
  }

  private knock(ctx: AudioContext, t: number, vol: number, freq: number) {
    const len = Math.floor(ctx.sampleRate * 0.035);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 2.5;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.sfxBus!);
    src.start(t);
  }

  note(semi: number, at: number, dur = 0.5, vol = 0.1) {
    this.tone(523.25 * Math.pow(2, semi / 12), at, dur, 'triangle', vol, true);
  }

  /** Tique de giro: mais agudo para a direita, mais grave para a esquerda. */
  rotate(dir: 1 | -1 = 1) {
    this.tone(dir > 0 ? 880 : 740, 0, 0.05, 'sine', 0.04);
  }

  /** Passou do recorde no meio da partida. */
  record() {
    [0, 7, 12, 16, 19].forEach((s, i) => this.note(s, 0.05 + i * 0.07, 0.8, 0.1));
  }

  /** Fim de partida: cadência que desce até a tônica, ou sobe se foi recorde. */
  gameOver(record: boolean) {
    (record ? [0, 4, 7, 12, 16, 24] : [12, 9, 7, 4, 0]).forEach((s, i) => this.note(s - 12, 0.1 + i * 0.16, 1.4, 0.1));
  }

  /**
   * Fanfarra de nova era na escala do tema: três notas curtas que sobem e uma longa na
   * oitava. A instrumentação cresce com a era: voz; + bordão; + cordas; + acorde de sinos.
   */
  eraFanfare(era: number) {
    // A era muda as camadas da música mesmo com os efeitos mudos.
    this.era = era;
    const ctx = this.ready();
    if (!ctx) return;
    const m = MOODS[this.mood];
    const sc = this.scale(m);
    const t0 = ctx.currentTime + 0.12;
    const semi = (d: number) => this.degree(sc, d);
    const steps: [number, number, number][] = [[0, 0, 0.18], [2, 0.16, 0.18], [4, 0.32, 0.18], [sc.length, 0.52, 1.8]];
    for (const [d, at, dur] of steps) this.melody(523.25 * Math.pow(2, semi(d) / 12), t0 + at, dur, 0.09, this.sfxBus!);
    if (era >= 1) this.voice(130.81, t0, 2.4, 'triangle', 0.06, this.sfxBus!, 0.08, false);
    if (era >= 2) [0, 2, 4, sc.length].forEach((d, i) => this.pluck(261.63 * Math.pow(2, semi(d) / 12), t0 + 0.52 + i * 0.05, 0.08, this.sfxBus!));
    if (era >= 3) [0, 2, 4].forEach((d) => this.bell(1046.5 * Math.pow(2, semi(d) / 12), t0 + 0.54, 3, 0.035, this.sfxBus!));
  }

  /** Encaixe perfeito (R11): o arpejo cresce com as vizinhas, de duas notas (2 vizinhas) até subir uma oitava e meia (6). */
  perfect(neighbors = 3) {
    const n = Math.max(2, Math.min(6, neighbors));
    [7, 12, 16, 19, 24, 28].slice(0, n).forEach((s, i) => this.note(s, 0.12 + i * 0.08, n >= 5 ? 1 : 0.7, 0.1));
  }

  quest() {
    [0, 4, 7, 12, 16].forEach((s, i) => this.note(s, 0.1 + i * 0.09, 0.9, 0.11));
  }

  fail() {
    [4, 0].forEach((s, i) => this.tone(261.63 * Math.pow(2, s / 12), 0.1 + i * 0.14, 0.4, 'sine', 0.1));
  }

  invalid() {
    this.tone(180, 0, 0.12, 'square', 0.03);
  }
}
