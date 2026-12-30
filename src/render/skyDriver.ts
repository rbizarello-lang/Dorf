import * as THREE from 'three/webgpu';
import type { Board } from '../core/board';
import { phaseOfTod } from '../core/eggs';
import { hkey, worldToHex } from '../core/hex';
import { seasonAt, seasonDrift } from '../core/seasons';
import { HOUR_FADE, PASSAGE, PASSAGE_LINGER, PASSAGE_STOPS, fadeEase, passageAt, passageHour, newSeasonFade, stepSeason, type SeasonFade } from '../core/worldRhythm';
import type { Theme } from '../themes/types';
import { ARTE, ARTE_ON, ART_DEFAULT, arteBuild, setArteOn, type ArteOpt, type ThemeArtResolved } from './arte';
import { A } from './atmosphere';
import { boardClarity, tempests } from './boardClarity';
import type { CameraRig } from './cameraRig';
import { CL } from './clouds';
import type { EggLayer } from './eggLayer';
import type { AirLayer } from './airLayer';
import { AR, FRONT, laidAtCpu, rainAtCpu, soakedAtCpu } from './front';
import { FX, Weather, type Sprites } from './fx';
import { gustAt } from './gust';
import type { Life } from './life';
import { lutTable } from './lut';
import { U, slotAlpha, slotSea, type makeVoidMaterial } from './materials';
import { BLOOM, BLOOM_THRESHOLD, P, fillLut, type Quality } from './post';
import type { SkyEnv } from './sky';
import { LUZ, PAINTER_ELEV, SEASON_SUN, WEATHER_FADE, WEATHER_SECONDS, WX, ZENITH_TINT, luzSky, mixSeasonLight, skyFor, type Luz, type PassingWeather, type SeasonLight, type Sky, type TimeOfDay } from './skyPalette';

// A hora do dia, a estação, o tempo passageiro, a luz do céu e o pacote de arte, tirados do world.ts (ponto 7 da auditoria): o `World`
// cria a classe e a chama; o que ela lê dele chega pelo `SkyHost`. Os dados do céu (puros) continuam em `skyPalette.ts`.
// O foco que acompanha a ilha, o entorno, a cordilheira, a qualidade e o relógio do mundo (`skip`) continuam no `World`.

const lerpN = (a: number, b: number, k: number) => a + (b - a) * k;
/** Altura da luz: a parte da força dela que cai num chão plano. */
const rise = (s: Pick<Sky, 'sunDir'>) => Math.max(0, s.sunDir.y / s.sunDir.length());
/** Vento no ponto para a fumaça com a brisa (um objeto só, reaproveitado: a fumaça pede a cada bola, a cada quadro). */
const AIR = { x: 1, z: 0, gust: 0 };
const airAt = (x: number, z: number) => {
  AIR.x = U.wind.value.x;
  AIR.z = U.wind.value.y;
  AIR.gust = gustAt(x, z);
  return AIR;
};
const lookA = new THREE.Color(), lookB = new THREE.Color();
/**
 * Traço de estação (cor e quantidade) entre duas estações, em `out` (rgb e quantidade em w): a quantidade se mistura e a cor é a
 * média pesada por ela. Com `k` 0 dá exatamente o traço de `a` (a estação parada de sempre).
 */
function mixLook(out: THREE.Vector4, a: { color: string; amount?: number } | undefined, b: { color: string; amount?: number } | undefined, k: number) {
  const wa = a ? (a.amount ?? 0) * (1 - k) : 0, wb = b && k > 0 ? (b.amount ?? 0) * k : 0;
  if (a) lookA.set(a.color);
  if (b) lookB.set(b.color);
  if (wa + wb <= 0) {
    const c = a ? lookA : b ? lookB : null;
    out.set(c?.r ?? 0, c?.g ?? 0, c?.b ?? 0, 0);
    return;
  }
  const ka = wa / (wa + wb);
  out.set(lookA.r * ka + lookB.r * (1 - ka), lookA.g * ka + lookB.g * (1 - ka), lookA.b * ka + lookB.b * (1 - ka), wa + wb);
}
const TIMES_OF_DAY: readonly string[] = ['dawn', 'aurora', 'day', 'golden', 'dusk', 'night'];
/** Tom da laje das casas vazias à noite (luar frio). */
const SLOT_MOON = new THREE.Color('#b9c8ee');
/** Estudo da luz: quanto a laje das casas vazias escurece à noite sobre o entorno seco escuro (`NIGHT_DEEP.land`). */
const SLOT_DEEP = 0.7;
/** Grade de `Theme.surroundGrid`: quanto o traço escurece com o sol baixo, e a cor dele ao luar. */
const GRID_LOW = 0.35;
const GRID_MOON = new THREE.Color('#7381ad');
/** Escurecimento da laje de dia sobre fundo claro (D57): multiplica o `fill` do entorno, mais nos canais azul e verde (quente). */
const SLOT_DAY = new THREE.Color(0.74, 0.68, 0.6);
/** O mesmo sobre areia e chapada: o fundo ali tem textura e é escuro em partes, então a laje precisa de mais corpo. */
const SLOT_DAY_SAND = new THREE.Color(0.62, 0.54, 0.44);
/** Quanto da luz que chega ao chão ele devolve para paredes e copas (a cor vem do mapa do chão). */
const BOUNCE = 0.7;
/** O Ultra não tem o SSGI (ver post.ts): o mapa do chão devolve um pouco mais de luz para compensar. */
const BOUNCE_ULTRA = 1.3;
/** À noite o Ultra sobe a luz rebatida até aqui (de dia fica em BOUNCE_ULTRA, para o dia não mudar). */
const BOUNCE_ULTRA_NIGHT = 2.2;
/** E as poças dos lampiões: o SSGI espalhava também a luz das janelas acesas. */
const LAMPS_ULTRA = 9;
/** Halo largo e morno das casas acesas, só no Ultra e só à noite. */
const HALO_ULTRA = 2;
/** Ambiente morno que o Ultra soma à noite (na luz rebatida do chão) no lugar do que o SSGI espalhava. */
const WARM_ULTRA = new THREE.Color(0.45, 0.3, 0.15);
/** Estudo da luz: o tom frio que a areia, a chapada e o pergaminho do entorno pegam com a noite funda (vezes `NIGHT_DEEP.land`). */
const LAND_MOON = [0.84, 0.98, 1.3] as const;
/** Força das poças dos lampiões com a noite fechada. */
const LAMPS = 5;
const WHITE = new THREE.Color(1, 1, 1);
/** Densidade do clima por qualidade. */
export const WEATHER: Record<Quality, number> = { cinema: 1, ultra: 1, high: 1, medium: 0.5, low: 0 };
const tmpColor = new THREE.Color();
const tmpColor2 = new THREE.Color();
/**
 * Os canais do que o clima faz à cena: força e cor do véu (já multiplicada pela força), quanto o sol e o céu mudam, a bruma que ele traz
 * e a que tira, a copa que dobra, a areia solta e as nuvens. Tudo em zero = sem clima.
 */
const enum C { veil, r, g, b, sun, hemi, mist, dry, storm, loose, clouds }
const CAST = 11;

/** O que o céu lê e pede ao `World`. */
export interface SkyHost {
  readonly theme: Theme;
  readonly scene: THREE.Scene;
  readonly board: Board | null;
  readonly quality: Quality;
  /** Perfil de celular: a noite usa as luzes do Ultra. */
  readonly phone: boolean;
  readonly life: Life;
  readonly sprites: Sprites;
  readonly rig: CameraRig;
  /** O tom de céu e a aurora dos segredos, por cima da hora. */
  readonly eggLayer: EggLayer;
  readonly voidU: ReturnType<typeof makeVoidMaterial>['u'];
  readonly slotMat: THREE.MeshBasicNodeMaterial;
  readonly stampMat: THREE.MeshBasicNodeMaterial;
  readonly inflMat: THREE.MeshBasicNodeMaterial;
  readonly sun: THREE.DirectionalLight;
  readonly env: SkyEnv;
  readonly fluid: boolean;
  readonly reducedMotion: boolean;
  /** Quanto da bruma do tema vale (a miniatura, "tinta", quase a tira). */
  readonly miniHaze: number;
  /** 0 a 1: o quanto o entorno é claro (leveza do anel de foco); o céu escreve, o fantasma lê. */
  hoverLight: number;
  /** A casa já tem peça assentada. */
  hasTile(key: number): boolean;
  heightAt(x: number, z: number): number;
  riseAt(x: number, z: number): number;
  rangeFoot(): void;
  updateWells(board: Board): void;
  /** O próximo quadro redesenha a sombra. */
  redrawShadow(): void;
}

export class SkyDriver {
  /** A hora escolhida (dia ou noite no botão; as seis em `?time=`, para capturas). A luz pode ainda estar a caminho dela. */
  timeOfDay: TimeOfDay = 'day';
  /**
   * Passagem entre dia e noite em curso (`PASSAGE_STOPS`), os céus por onde ela passa e quanto já durou. Continua depois que a luz chega
   * (`PASSAGE_LINGER`), só para a hora da vila e dos bichos.
   */
  private passage: { to: 'day' | 'night'; skies: Sky[]; age: number; slow: number } | null = null;
  /** A hora em que a vila, os bichos e a música vivem: a escolhida ou, na passagem, a do caminho. */
  get hour(): TimeOfDay {
    return this.passage ? passageHour(this.passage.to, this.passage.age) : this.timeOfDay;
  }
  sky!: Sky;
  skyTarget!: Sky;
  /** Chuva, neve ou pólen do clima tocável: uma segunda camada, escondida quando não há clima. */
  readonly precip = new Weather(AR.has('frente'));
  /** A frente de clima e o que ela põe no ar (airLayer.ts; o World põe). */
  air: AirLayer | null = null;
  private wx: { kind: PassingWeather; age: number } | null = null;
  /** Tipo cuja luz e partículas estão no ar (fica até a saída terminar) e a força atual, de 0 a 1. */
  private wxKind: PassingWeather | null = null;
  private wxAmt = 0;
  private cloudsBase = 0.16;
  private wxSkyBuf: Sky | null = null;
  /** O que o clima faz à cena AGORA (ver `CAST`): persegue `castGoal` com velocidade limitada. */
  private readonly cast = new Float64Array(CAST);
  private readonly goal = new Float64Array(CAST);

  constructor(private readonly h: SkyHost) {}

  /** As nuvens do tema (o clima tocável parte daqui e volta para cá). */
  setClouds(theme: Theme) {
    this.cloudsBase = theme.period === 'futuro' ? 0.08 : 0.16;
    U.clouds.value = this.cloudsBase + this.cast[C.clouds];
  }

  /** Na foto a passagem lenta do ciclo espera: a hora dourada fica enquanto se enquadra. A do botão, pedida ali, anda. */
  holdSlow = false;

  /** O céu do tema novo, na hora e sem fusão. Uma passagem em curso continua do mesmo ponto: o ciclo do dia está nela boa parte do tempo. */
  setThemeSky(theme: Theme) {
    const going = this.passage;
    this.skyTarget = this.skyOf(theme, this.timeOfDay);
    this.sky = this.skyOf(theme, this.timeOfDay);
    this.skyAge = HOUR_FADE;
    this.passage = null;
    this.applySky();
    if (going) this.resumePassage(going.to, going.age, going.slow);
  }

  /** A densidade da chuva e da neve no nível de qualidade. */
  precipDetail(q: Quality) {
    this.precip.setDetail(q === 'low' ? 0.8 : WEATHER[q]);
    if (this.air) this.air.lite = q === 'low';
    FRONT.fine.value = q === 'low' || q === 'medium' ? 0 : 1;
  }

  /**
   * Troca a hora do dia: a luz passa devagar para a nova, ou na hora com `instant` (abertura, vídeo). Do dia parado para a noite, e de
   * volta, ela passa pelas horas do meio; no meio de uma passagem, ou saindo de outra hora, vai direto. `slow` estica a passagem (o ciclo
   * do dia, `DAY_SLOW`).
   */
  setTimeOfDay(tod: TimeOfDay, instant = false, slow = 1) {
    const was = this.timeOfDay, resting = this.skyAge >= HOUR_FADE && (!this.passage || this.passage.age >= PASSAGE);
    this.timeOfDay = tod;
    this.passage = null;
    if (instant) this.h.life.phase = phaseOfTod(tod);
    if (!this.h.theme) return;
    this.skyTarget = this.skyOf(this.h.theme, tod);
    if (instant) {
      this.sky = this.skyOf(this.h.theme, tod);
      this.skyAge = HOUR_FADE;
      this.applySky();
    } else {
      this.startSkyFade();
      if (this.fade && resting && (tod === 'day' || tod === 'night') && was === (tod === 'day' ? 'night' : 'day')) {
        const theme = this.h.theme;
        this.passage = { to: tod, skies: PASSAGE_STOPS[tod].map((p) => this.skyOf(theme, p.hour)), age: 0, slow };
        this.skyAge = HOUR_FADE;
      }
    }
    this.h.redrawShadow();
  }

  /** `?estacao=`: a estação desenhada, por cima do tema e das jogadas (capturas). */
  seasonForce: 0 | 1 | 2 | 3 | null = null;

  /**
   * Estação e hora em fusão (A4 da direção de arte; o `main.ts` liga por padrão, `?fusao=0` desliga): a estação caminha ao
   * longo de dez jogadas (`seasonDrift`), cada passo em `SEASON_FADE` s do mundo, e a hora em `HOUR_FADE` s reais, com entrada e saída suaves (`core/worldRhythm.ts`). Desligada, as duas
   * trocam como antes.
   */
  fade = false;
  /**
   * Brisa (A12 da direção de arte; o `main.ts` liga por padrão, `?brisa=0` desliga): as pás dos moinhos giram com a rajada que passa
   * por elas, a fumaça das chaminés segue o vento e deita na rajada, o pano das bandeiras tremula (`U.brisa`, `flagFlap` em
   * materials.ts) e nos temas de mar aberto veleiros cruzam ao largo. Só vida de ambiente, fora do save.
   */
  get brisa() {
    return this.h.life.gust !== null;
  }
  set brisa(on: boolean) {
    this.h.life.gust = on ? gustAt : null;
    this.h.sprites.air = on ? airAt : null;
    U.brisa.value = on ? 1 : 0;
  }

  /** Estação desenhada (contínua) e a regra de quando a troca anima. */
  readonly seasonFade: SeasonFade = newSeasonFade();
  /** Gancho `__estacaoMeio`: congela a estação desenhada num valor contínuo de [0, 4) (capturas de uma troca); null solta. */
  seasonPin: number | null = null;

  /**
   * Estação visual: o tema pode travar (Inverno, Sakura); senão segue as jogadas, com o mesmo trinco da pontuação. Com `instant`
   * (reconstrução, outra partida) ela vai para o lugar sem animar; no `tick`, anima a cada peça perto da virada.
   */
  applySeason(instant = false, dt = 0) {
    const n = this.h.board?.list.length ?? 0;
    // A peça do centro não conta: a estação visível é a da última jogada.
    const forced = this.seasonForce ?? this.h.theme?.season;
    const at = Math.max(0, n - 2), lock = this.h.board?.rules.seasonLock;
    // Com a fusão, dez jogadas levam de uma estação à outra; sem ela, a estação da regra troca de uma vez.
    const s = forced ?? (this.fade ? seasonDrift(at, lock) : seasonAt(at, lock));
    const shown = this.seasonPin ?? stepSeason(this.seasonFade, s, n, dt, this.fade && !instant && forced === undefined);
    // Reconstruir (outro tema, outra partida) relê o tema mesmo com a estação igual.
    if (shown === this.seasonDrawn && !instant) return;
    this.seasonDrawn = shown;
    U.season.value = shown;
    // Entre duas estações, a quantidade de cada traço se mistura (a neve pousa aos poucos, a palha cobre o canteiro aos poucos);
    // a cor de cada um é a média pesada pela quantidade, então o tom não salta quando uma das duas não tem o traço.
    const a = Math.floor(shown) % 4, k = shown - Math.floor(shown);
    const la = this.h.theme?.seasonLook?.[a as 0 | 1 | 2 | 3], lb = this.h.theme?.seasonLook?.[((a + 1) % 4) as 0 | 1 | 2 | 3];
    // Estação com cara própria no tema (`Theme.seasonLook`): sem neve no cerrado, capim de palha na seca.
    U.snow.value = lerpN(la?.snow ?? (a === 3 ? 1 : 0), lb?.snow ?? (a === 2 ? 1 : 0), k);
    U.seasonStd.value = lerpN(la && !la.std ? 0 : 1, lb && !lb.std ? 0 : 1, k);
    mixLook(U.seasonLeaf.value, la?.leaf, lb?.leaf, k);
    // Parte das árvores que perde a folha: a de cada estação, pesada pela quantidade de folha que ela tinge.
    const wa = (la?.leaf?.amount ?? 0) * (1 - k), wb = (lb?.leaf?.amount ?? 0) * k;
    U.seasonLeafShare.value = wa + wb > 0 ? ((la?.leaf?.share ?? 1) * wa + (lb?.leaf?.share ?? 1) * wb) / (wa + wb) : 1;
    mixLook(U.seasonGround.value, la?.ground, lb?.ground, k);
    // Folhas caídas: as duas cores com a mesma quantidade.
    const fa = la?.fallen, fb = lb?.fallen;
    mixLook(U.fallenA.value, fa && { color: fa.colors[0], amount: fa.amount }, fb && { color: fb.colors[0], amount: fb.amount }, k);
    mixLook(U.fallenB.value, fa && { color: fa.colors[1], amount: fa.amount }, fb && { color: fb.colors[1], amount: fb.amount }, k);
    // Campo em faixas em repouso (a palha do inverno da Holanda): o chão cobre os canteiros e as flores afundam.
    const tulips = !!this.h.theme?.tulipFields;
    mixLook(U.bandRest.value, tulips && la?.fieldRest ? { color: la.fieldRest, amount: 1 } : undefined, tulips && lb?.fieldRest ? { color: lb.fieldRest, amount: 1 } : undefined, k);
    U.bandDrift.value = tulips ? (la?.fieldRest ? la.fieldDrift ?? 0 : 0) * (1 - k) + (lb?.fieldRest ? lb.fieldDrift ?? 0 : 0) * k : 0;
    const L = this.seasonLight, had = L.on;
    mixSeasonLight(L, la?.light, lb?.light, k);
    SEASON_SUN.k = L.sunK;
    SEASON_SUN.sun.copy(L.sun);
    if ((L.on || had) && this.sky && this.h.theme) this.applySky();
  }
  /** Último valor posto em `U.season` por `applySeason` (NaN = nada ainda): quadro sem troca não mexe nos uniformes. */
  private seasonDrawn = NaN;

  /** Tipo do clima tocável em curso (ou null). */
  get passingWeather(): PassingWeather | null {
    return this.wx?.kind ?? null;
  }

  /** Clima e segundos andados. A frente conta também depois de sair da ilha, enquanto o chão seca ou derrete. */
  get weatherNow(): { wx: PassingWeather; age: number } | null {
    return (this.precip.front.value ? this.air?.now : null) ?? (this.wx ? { wx: this.wx.kind, age: this.wx.age } : null);
  }

  /** Tira o clima e o que ele deixou no chão na hora, sem saída (começo e fim de um vídeo). */
  clearWeather() {
    this.wx = null;
    this.wxKind = null;
    this.wxAmt = 0;
    this.precip.mesh.visible = false;
    this.cast.fill(0);
    U.clouds.value = this.cloudsBase;
    this.air?.clear();
  }

  /** Volume do som do clima que passa em frente, de 0 a 1 (`null` = o clima não é uma frente: envelope fixo). */
  get weatherLevel(): number | null {
    return this.precip.front.value && this.air ? this.air.heardAt(this.h.rig.target.x, this.h.rig.target.z) : null;
  }

  /** Quanto chove, neva ou venta areia num ponto do mundo, de 0 a 1 (a vila se recolhe). Na neblina a gente segue na rua. */
  wetAt(x: number, z: number): number {
    const k = this.wxKind;
    if (!k || k === 'sun' || k === 'fog') return 0;
    return this.precip.front.value ? rainAtCpu(x, z) : this.wxAmt;
  }

  /** Quanto o CHÃO está molhado, de 0 a 1: ao contrário de `wetAt`, continua depois que a chuva passa, até secar. */
  mudAt(x: number, z: number): number {
    return this.precip.front.value ? laidAtCpu(x, z, 'wet') : this.wxKind === 'rain' ? this.wxAmt : 0;
  }

  /** Quanta neve a frente deixou no chão, de 0 a 1, enquanto cai e até derreter. A areia que assenta não conta. */
  whiteAt(x: number, z: number): number {
    const k = this.weatherNow?.wx;
    if (k !== 'snow' && k !== 'blizzard') return 0;
    return this.precip.front.value ? laidAtCpu(x, z, 'coat') : this.wxAmt;
  }

  /** Quanto o chão está molhado ou coberto (neve ou areia): a poeira só sobe onde isto é quase zero. */
  soakedAt(x: number, z: number): number {
    return this.precip.front.value ? soakedAtCpu(x, z) : this.wetAt(x, z);
  }

  /**
   * Para onde a luz, a copa, a areia solta e as nuvens vão. A escolha (`wxKind`) muda na hora, mas a frente antiga ainda leva um ou dois
   * segundos para sair: enquanto está sobre a ilha é ela que manda, e só depois entra o clima novo.
   */
  private castGoal() {
    const g = this.goal.fill(0), amt = this.wxAmt, e = amt * amt * (3 - 2 * amt);
    if (!this.wxKind) return g;
    g[C.clouds] = (WX[this.wxKind].clouds - this.cloudsBase) * e;
    const force = this.air?.strength ?? 0, over = force > 0 ? this.air?.over : null;
    const kind = over ?? this.wxKind, w = over ? force : this.precip.front.value ? 0 : 1, k = WX[kind];
    const l = e * w * (over ? (kind === 'storm' ? 0.85 : 0.55) : 1), t = tmpColor2.set(k.tint), f = l * k.tintK;
    g[C.veil] = f;
    g[C.r] = t.r * f;
    g[C.g] = t.g * f;
    g[C.b] = t.b * f;
    g[C.sun] = (k.sunI - 1) * l;
    g[C.hemi] = (k.hemiI - 1) * l;
    if (k.mist < 0) g[C.dry] = l;
    else g[C.mist] = k.mist * l;
    if (kind === 'storm') g[C.storm] = amt * w;
    if (tempests && kind !== 'sun' && kind !== 'fog') g[C.loose] = (kind === 'sand' ? 0.25 : -1) * amt * w;
    return g;
  }

  /**
   * Leva a cena ao clima de agora sem saltar: cada canal anda no máximo 1 por segundo (as nuvens, um `WEATHER_FADE`), mais depressa do que
   * qualquer clima entra ou sai sozinho. Só segura as trocas: da tempestade direto para o sol, dois cliques seguidos.
   */
  private stepCast(dt: number) {
    const g = this.castGoal(), c = this.cast;
    for (let i = 0; i < CAST; i++) {
      const most = i === C.clouds ? dt / WEATHER_FADE : dt, d = g[i] - c[i];
      c[i] = Math.abs(d) <= most ? g[i] : c[i] + Math.sign(d) * most;
    }
    U.clouds.value = this.cloudsBase + c[C.clouds];
  }

  /** Força da tempestade sobre a ilha, de 0 a 1: a vegetação dobra mais (`U.gust`). */
  get storm() {
    return this.cast[C.storm];
  }

  /** Quanto a areia solta corre rente ao chão: mais na tempestade dela, nada com chuva ou neve. */
  get loose() {
    return 1 + this.cast[C.loose];
  }

  /** Quantas vezes mais depressa o tempo de agora apaga os rastros: a neve os enche, a areia que corre os cobre. */
  get scour() {
    const k = this.wxKind;
    return 1 + (k === 'blizzard' || k === 'sand' ? 5 : k === 'snow' ? 2 : 0) * this.wxAmt;
  }

  /** Começa o clima tocável: o sol dura 30 s, os outros o tempo de atravessar a ilha; `null` encerra o que estiver passando. */
  setWeather(kind: PassingWeather | null, age = 0) {
    if (!kind) {
      if (this.precip.front.value) this.air?.stop();
      if (this.wx) this.wx.age = Math.max(this.wx.age, WEATHER_SECONDS - WEATHER_FADE);
      return;
    }
    const front = kind !== 'sun' && AR.has('frente') ? this.air : null;
    // Areia, nevasca e neblina só existem como frente (`?ar=base` as tira do botão).
    if (!front && kind !== 'rain' && kind !== 'snow' && kind !== 'sun') return;
    const w = WX[kind];
    this.wx = { kind, age };
    this.wxKind = kind;
    // Com `age` (capturas por software, onde o quadro é lento), o clima já entra com essa idade.
    if (age > 0) this.wxAmt = Math.min(1, age / WEATHER_FADE);
    this.precip.front.value = front ? 1 : 0;
    if (front && kind !== 'sun') {
      const own = this.h.theme?.ownWeather;
      front.startFront(kind, age, own?.kind === kind ? own : undefined);
      // Já fora da ilha (o vídeo que começa com o chão secando), só o chão conta: sem as nuvens nem a luz da chuva.
      if (age > 0) this.wxAmt = front.active ? 1 : 0;
    } else this.air?.stop();
    if (age > 0) {
      this.cast.set(this.castGoal());
      U.clouds.value = this.cloudsBase + this.cast[C.clouds];
    }
    this.precip.setKind(w.kind, w.colors, front && w.drift === undefined && w.density ? 2.2 : w.density, front && kind === 'snow' ? 0.75 : w.size, w.drift);
    this.precip.setDetail(this.h.quality === 'low' ? 0.8 : WEATHER[this.h.quality]);
  }

  /** Passo do clima tocável pelo tempo do mundo (`dt` já multiplicado por `timeScale`). */
  stepWeather(dt: number) {
    const w = this.wx;
    if (!w && this.wxAmt === 0 && !this.cast.some((v) => v !== 0)) return;
    // A cada passo: "Menos movimento" ligado no meio da tempestade apaga o relâmpago na hora.
    if (this.air) this.air.calm = this.h.reducedMotion;
    if (w) w.age += dt;
    const front = this.precip.front.value > 0 && this.air;
    const target = w && (front ? front.active : w.age < WEATHER_SECONDS - WEATHER_FADE) ? 1 : 0;
    const d = dt / WEATHER_FADE;
    this.wxAmt = Math.max(0, Math.min(1, this.wxAmt + Math.max(-d, Math.min(d, target - this.wxAmt))));
    const e = this.wxAmt * this.wxAmt * (3 - 2 * this.wxAmt);
    const k = this.wxKind ? WX[this.wxKind] : null;
    this.precip.setAmount(e * (k?.opacity ?? 0));
    this.precip.mesh.visible = e > 1e-3;
    if ((this.wxKind === 'rain' || this.wxKind === 'storm') && e > 0.05 && this.h.quality !== 'low') this.rainSplashes(dt, e);
    if (this.wxAmt === 0 && target === 0) {
      this.wx = null;
      this.wxKind = null;
    }
    this.stepCast(dt);
  }

  /**
   * Respingos da chuva no chão das peças à vista, em volta do foco: a chuva toca a paisagem em vez de só passar na frente dela.
   * Só aparência (sprites da CPU, `Math.random` como as outras partículas). A taxa cresce com a área do disco e tem teto.
   */
  private rainSplashes(dt: number, e: number) {
    const r = Math.min(FX.box.value.x, this.h.rig.dist * 0.8, 9);
    let n = Math.min(360, 14 * r * r) * e * dt * (this.h.quality === 'medium' ? 0.5 : 1);
    const k = FX.scale.value;
    const cx = this.h.rig.target.x, cz = this.h.rig.target.z;
    while (n > 0) {
      if (n < 1 && Math.random() >= n) break;
      n -= 1;
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const [q, rr] = worldToHex(x, z);
      if (!this.h.hasTile(hkey(q, rr))) continue;
      if (this.precip.front.value && Math.random() > rainAtCpu(x, z)) continue;
      this.h.sprites.rainSplash(x, this.h.heightAt(x, z) + this.h.riseAt(x, z), z, k);
    }
  }

  /** O céu do tema com a luz do clima tocável por cima (mais fria e fraca na chuva, quente e limpa no sol). */
  private weatherSky(): Sky {
    const s = this.sky, c = this.cast, f = c[C.veil];
    // O véu some antes dos outros canais ao sair do sol: sair só por ele devolvia a bruma da noite de uma vez.
    if (Math.max(f, Math.abs(c[C.sun]), Math.abs(c[C.hemi]), c[C.dry], c[C.mist]) < 1e-3) return this.h.eggLayer.sky.k < 1e-3 ? s : this.h.eggLayer.skyOver(s);
    const o = (this.wxSkyBuf ??= { ...s, bg: s.bg.clone(), fill: s.fill.clone(), line: s.line.clone(), sun: s.sun.clone(), sunDir: s.sunDir.clone(), hemiSky: s.hemiSky.clone(), hemiGround: s.hemiGround.clone() });
    const t = tmpColor2.setRGB(c[C.r], c[C.g], c[C.b]).multiplyScalar(1 / Math.max(f, 1e-6));
    o.bg.copy(s.bg).lerp(t, f * 0.7);
    o.fill.copy(s.fill).lerp(t, f * 0.5);
    o.line.copy(s.line).lerp(t, f * 0.4);
    o.sun.copy(s.sun).lerp(t, f);
    o.hemiSky.copy(s.hemiSky).lerp(t, f);
    o.hemiGround.copy(s.hemiGround).lerp(t, f * 0.4);
    o.sunDir.copy(s.sunDir);
    o.sunI = s.sunI * (1 + c[C.sun]);
    o.key = s.key;
    o.hemiI = s.hemiI * (1 + c[C.hemi]);
    o.night = s.night;
    o.haze = s.haze;
    o.mist = Math.max(s.mist * (1 - c[C.dry]), c[C.mist]);
    return o;
  }

  /** Preset de luz (`?luz=`, ver `LUZ`): o padrão é o do estudo da luz; `?luz=diorama` e `?luz=base` voltam às de antes, para comparar. */
  luzPreset: Luz = 'estudo';
  private skyOf(theme: Theme, tod: TimeOfDay): Sky {
    return luzSky(skyFor(theme, tod), tod, this.luzPreset, theme);
  }

  /**
   * Experimento de luz (gancho `__luz`): giro e elevação do sol, multiplicadores da luz direta e do céu e, para a luz de pintor da A2
   * (`?arte=pintor`), a cor para onde o sol e o céu puxam (`sun`, `sky`, 0 a 1 em `sunK`, `skyK`).
   */
  luz: { turn: number; elev: number; key: number; fill: number; sun?: string; sunK?: number; sky?: string; skyK?: number } = { turn: 0, elev: 0, key: 1, fill: 1 };
  private luzBuf: Sky | null = null;
  private lit(s: Sky): Sky {
    const L = this.luz, W = this.seasonLight, wk = W.on ? 1 - s.night : 0;
    if (!wk && !L.turn && !L.elev && L.key === 1 && L.fill === 1 && !L.sunK && !L.skyK) return s;
    const o = (this.luzBuf ??= { ...s, sunDir: s.sunDir.clone(), sun: s.sun.clone(), hemiSky: s.hemiSky.clone() });
    Object.assign(o, s, { sunDir: o.sunDir.copy(s.sunDir), sun: o.sun.copy(s.sun), hemiSky: o.hemiSky.copy(s.hemiSky) });
    if (L.sunK && L.sun) o.sun.lerp(tmpColor.set(L.sun), L.sunK);
    if (L.skyK && L.sky) o.hemiSky.lerp(tmpColor.set(L.sky), L.skyK);
    if (wk) o.sun.lerp(W.sun, W.sunK * wk);
    const h = Math.hypot(s.sunDir.x, s.sunDir.z), a = Math.atan2(s.sunDir.z, s.sunDir.x) + THREE.MathUtils.degToRad(L.turn);
    const e = Math.atan2(s.sunDir.y, h) + THREE.MathUtils.degToRad(L.elev);
    o.sunDir.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    o.key = (s.key ?? 1) * L.key * (1 + (W.key - 1) * wk);
    o.hemiI = s.hemiI * L.fill;
    return o;
  }

  /** A luz própria da estação desenhada (`SeasonLook.light`), já misturada com a da vizinha durante a troca (`mixSeasonLight`). */
  private seasonLight: SeasonLight = { on: false, sun: new THREE.Color(), sunK: 0, key: 1, lut: 1 };

  /** Pacote de arte (`Theme.art` sobre `ART_DEFAULT`) do tema atual; só vale com `?arte`. */
  private art: ThemeArtResolved = ART_DEFAULT;

  /**
   * Pacote de arte da vista de jogo (`?arte=`, A1 e A2 da direção de arte; `window.__arte` liga e desliga com a página aberta): liga
   * exatamente as partes dadas. Os shaders só mudam uniformes; aqui fica o que é da CPU: traço, luz de pintor, poços e a luz da hora.
   * Sem `?arte` na URL nada liga (os nós não estão nos shaders).
   */
  setArte(on: Iterable<ArteOpt>) {
    setArteOn(on);
    P.inkW.value = ARTE_ON.has('traco') ? 0.5 : 1;
    P.inkTint.value = ARTE_ON.has('traco') ? 0.6 : 0;
    // Luz de pintor (A2, rodada 1 do protótipo de luz e cor): sol 14° mais baixo (sombra mais longa), luz direta mais forte e céu mais
    // fraco, sol mais quente e céu mais frio. Palpite por software: o Roger decide vendo na placa dele.
    Object.assign(this.luz, ARTE_ON.has('pintor') ? { elev: PAINTER_ELEV, key: 1.15, fill: 0.8, sun: '#ffc98a', sunK: 0.35, sky: '#8fb0e6', skyK: 0.35 } : { elev: 0, key: 1, fill: 1, sunK: 0, skyK: 0 });
    if (this.h.board) this.h.updateWells(this.h.board);
    this.refreshSky();
  }

  /** O que muda com o tema no pacote de arte: os números dele, a tabela de cor e o fundo da lagoa. */
  applyArt(theme: Theme) {
    const a = theme.art ?? {};
    this.art = { ...ART_DEFAULT, ...a, lut: { ...ART_DEFAULT.lut, ...a.lut } };
    if (!arteBuild.compiled) return;
    fillLut(lutTable(this.art.lut));
    // Sem cor própria, o fundo da lagoa é a água rasa do tema, clareada (o júri leu a água funda como buraco escuro).
    if (this.art.lagoon) ARTE.lagoon.value.set(this.art.lagoon);
    else ARTE.lagoon.value.copy(this.h.voidU.shallow.value).lerp(WHITE, 0.3);
  }

  /** Gancho `__arteAjuste`: muda os números do pacote só nesta aba (afinação), refaz a tabela e a luz. */
  arteAjuste(o: Partial<ThemeArtResolved>) {
    Object.assign(this.art, o);
    if (arteBuild.compiled) {
      fillLut(lutTable(this.art.lut));
      if (o.lagoon) ARTE.lagoon.value.set(o.lagoon);
    }
    this.refreshSky();
    return { ...this.art };
  }

  /** A parte do pacote de arte que segue a hora (chamada pela luz da hora só com alguma parte ligada). */
  private applyArtSky(s: Sky, nightK: number) {
    const day = 1 - nightK;
    // Sol baixo (hora dourada): a ilha escurece pela sombra comprida e o mar não.
    const low = THREE.MathUtils.clamp((0.62 - s.sunDir.y) / 0.2, 0, 1);
    // `?arte=entorno`: o entorno mais escuro também de dia (a noite funda já tem o seu), para a ilha ser a massa clara da tela. Nos temas
    // secos é a receita da proposta 6 (`Theme.art.land` perto de 0,75, sem tabela de cor).
    if (ARTE_ON.has('entorno')) {
      const a = this.art;
      // Com o sol baixo o mar desce mais um pouco. À noite a rampa longa do fundo (`?arte=fundo`) deixava a água perto da ilha um tico
      // mais clara que a de hoje: 6% a menos compensa.
      this.h.voidU.seaDim.value *= (1 + (a.sea - 1) * day) * (1 - 0.28 * low * day) * (1 - 0.06 * nightK);
      this.h.voidU.landDim.value.multiply(tmpColor.setRGB(1 + (a.land * a.landTint[0] - 1) * day, 1 + (a.land * a.landTint[1] - 1) * day, 1 + (a.land * a.landTint[2] - 1) * day));
    }
    // O reflexo das nuvens no mar: com o sol baixo o céu é cor de pêssego e a mancha dele sobre o mar escuro lia como lama.
    ARTE.cloudGlint.value = this.art.cloudGlint * (1 - 0.7 * low);
    // `?arte=fundo`, só no mar: a névoa de alcance e a bruma vão para o azul do largo em vez do fundo claro, para o mar fundo chegar ao
    // horizonte (o céu, `scene.background`, fica como está).
    if (ARTE_ON.has('fundo') && this.h.voidU.sea.value) {
      const k = this.art.horizon * day;
      tmpColor.copy(this.h.voidU.deep.value).multiplyScalar(0.85).lerp(s.bg, 0.3);
      A.bg.value.lerp(tmpColor, k);
      this.h.voidU.bg.value.lerp(tmpColor, k);
      A.haze.value.lerp(tmpColor, k * 0.6);
    }
    // `?arte=lut` e `?arte=sombra`: a tabela de cor e a sombra fria do tema, plenas de dia e pela metade (a sombra, a 40%) na noite funda.
    P.lutMix.value = ARTE_ON.has('lut') ? this.art.lutK * (1 - 0.5 * nightK) * (1 + (this.seasonLight.lut - 1) * day) : 0;
    const tint = ARTE_ON.has('sombra') ? 1 - 0.6 * nightK : 0;
    ARTE.shadowTint.value.setRGB(this.art.shadow[0] * tint, this.art.shadow[1] * tint, this.art.shadow[2] * tint);
  }

  /** Refaz a luz da hora na hora (ganchos de experimento). */
  refreshSky() {
    if (this.h.theme) this.setTimeOfDay(this.timeOfDay, true);
  }

  applySky() {
    const s = this.lit(this.weatherSky());
    if (!(this.h.scene.background instanceof THREE.Color)) this.h.scene.background = s.bg.clone();
    else this.h.scene.background.copy(s.bg);
    A.bg.value.copy(s.bg);
    // A bruma tem a cor do horizonte (um pouco do céu sobre o fundo) e brilha contra o sol.
    A.haze.value.copy(s.bg).lerp(s.hemiSky, 0.3);
    // A névoa rasteira é mais clara que o fundo e pega um pouco da cor do sol.
    A.mistColor.value.copy(s.bg).lerp(WHITE, 0.3 * (1 - s.night * 0.7)).add(tmpColor.copy(s.sun).multiplyScalar(0.05 * s.sunI * (1 - s.night)));
    A.glow.value.copy(s.sun).multiplyScalar(0.12 * s.sunI);
    const atmos = this.h.theme?.atmos;
    // Miniatura, "tinta": numa maquete não há quilômetros de ar entre o olho e o fundo, então a bruma quase some.
    A.hazeDensity.value = s.haze * (atmos?.haze ?? 1) * this.h.miniHaze;
    if (atmos) A.haze.value.lerp(tmpColor.set(atmos.hazeColor), 0.5);
    A.mist.value = s.mist;
    // Luz que o chão recebe (o sol pela altura dele e o céu), devolvida na cor do mapa do chão.
    const up = rise(s);
    const nightK = THREE.MathUtils.smoothstep(s.night, 0.25, 0.9);
    // São só números do material, sem custo por pixel: o perfil de celular mostra a noite do Ultra, o dia fica o da Alta.
    const ultra = this.h.quality === 'ultra', rich = ultra || (this.h.phone && nightK > 0);
    const bounceDay = ultra ? BOUNCE_ULTRA : BOUNCE;
    const bounceK = rich ? bounceDay + (BOUNCE_ULTRA_NIGHT - bounceDay) * nightK : bounceDay;
    U.bounce.value.copy(s.sun).multiplyScalar(s.sunI * (s.key ?? 1) * up).add(tmpColor.copy(s.hemiSky).multiplyScalar(s.hemiI)).multiplyScalar(bounceK);
    const N = LUZ[this.luzPreset]?.night;
    U.lamps.value = nightK * (rich ? LAMPS_ULTRA : LAMPS) * (N?.lamps ? N.lamps * (this.h.theme?.diorama?.lamps ?? 1) : 1);
    // Noite funda: o brilho em volta das luzes sobe e o limiar desce com a noite; a curva de contraste entra junto.
    P.bloomStrength.value = BLOOM + ((N?.bloom ?? BLOOM) - BLOOM) * nightK;
    P.bloomThreshold.value = BLOOM_THRESHOLD - (N?.bloom ? 0.3 : 0) * nightK;
    P.nightCurve.value = (N?.curve ?? 0) * nightK;
    U.lampGlint.value = (N?.glint ?? 0) * nightK;
    // Ovo 'ceu' com `aurora`: a cortina aparece pálida mesmo de dia (solstício do Inverno Nórdico).
    U.aurora.value = Math.max(this.h.theme?.skyFx === 'aurora' ? nightK : 0, this.h.eggLayer.sky.k * this.h.eggLayer.sky.aurora);
    U.halo.value = nightK * (rich ? HALO_ULTRA : N?.halo ?? 0);
    U.moonRim.value = nightK * (N?.moonRim ?? 0);
    if (this.h.theme) U.glow.value.set(this.h.theme.window).multiplyScalar(1 + ((N?.glow ?? 1) - 1) * nightK);
    if (rich) U.bounce.value.add(tmpColor.copy(WARM_ULTRA).multiplyScalar(nightK));
    // Nuvens: o topo ao sol um pouco mais claro que o fundo do tema, a base na cor do chão.
    CL.sun.value.copy(s.sun).multiplyScalar(s.sunI * 0.42);
    CL.sky.value.copy(s.hemiSky).multiplyScalar(s.hemiI * 0.35);
    CL.ground.value.copy(s.hemiGround).multiplyScalar(s.hemiI * 0.18);
    this.h.voidU.bg.value.copy(s.bg);
    this.h.voidU.sky.value.copy(s.hemiSky).multiplyScalar(Math.min(1, s.hemiI * 0.75));
    this.h.voidU.fill.value.copy(s.fill);
    // Entorno ao luar: o mar mais fundo, e a areia, a chapada e o pergaminho mais escuros que o chão do tabuleiro e frios, para o
    // entorno não ser a maior mancha clara da noite.
    this.h.voidU.seaDim.value = 1 + ((N?.sea ?? 1) - 1) * nightK;
    const land = (N?.land ?? 1) * (U.campo.value ? this.h.theme?.surroundLook?.night ?? 1 : 1);
    this.h.voidU.landDim.value.setRGB(1 + (land * LAND_MOON[0] - 1) * nightK, 1 + (land * LAND_MOON[1] - 1) * nightK, 1 + (land * LAND_MOON[2] - 1) * nightK);
    // Com a chave compilada roda sempre: desligar tudo ao vivo (`__arte('')`) zera a tabela e a sombra fria.
    if (arteBuild.compiled) this.applyArtSky(s, nightK);
    this.h.voidU.line.value.copy(s.line);
    // À noite a laje clareia para um tom de luar e perde menos opacidade: escura sobre o mar escuro ela sumia. Sobre a areia o luar é
    // mais fraco (D51): a laje azulada contra a duna morna desenhava uma grade forte no Egito.
    const sand = this.h.voidU.sand.value > 0;
    // De dia, sobre fundo CLARO (areia, chapada, papel) a laje clara sumia (D57): ela vira o próprio chão do entorno escurecido e esquentado
    // (`fill` × SLOT_DAY), a grade de casas vazias aparece como sombra no papel. Sobre o mar o fundo é escuro e a `line` clara de sempre lê bem.
    const sea = this.h.voidU.sea.value > 0;
    slotSea.value = sea ? 1 : 0;
    if (sea) this.h.slotMat.color.copy(s.line);
    else this.h.slotMat.color.copy(s.fill).multiply(sand ? SLOT_DAY_SAND : SLOT_DAY);
    // Sobre as dunas menos saturadas, a cor antiga da mira se confundia com a areia.
    if (boardClarity && sand && !this.h.voidU.cap.value) this.h.slotMat.color.multiplyScalar(0.63 + 0.37 * s.night);
    const grid = sea ? undefined : this.h.theme?.surroundGrid;
    // O anel de foco branco pesava sobre fundo claro (D57): mais leve onde o entorno é claro (mede o `fill` da hora, então à noite volta ao normal).
    this.h.hoverLight = sea ? 0 : THREE.MathUtils.smoothstep(0.2126 * s.fill.r + 0.7152 * s.fill.g + 0.0722 * s.fill.b, 0.45, 0.75);
    this.h.slotMat.color.lerp(SLOT_MOON, s.night * (sand ? 0.3 : sea ? 0.5 : 0.55));
    // Com o entorno seco escuro da noite funda, a laje clara de antes vira a coisa mais clara em volta: desce junto, sem sumir.
    if (!sea && N?.land) this.h.slotMat.color.multiplyScalar(1 - (1 - SLOT_DEEP) * nightK);
    // Entorno claro (`Theme.surroundGrid`): o traço acompanha o chão, que escurece com o sol baixo, e vira luar só com a noite fechada.
    // Saindo do `fill`, ele cruzava o tom do chão no amanhecer, no pôr do sol e à noite, e a grade sumia.
    if (grid) this.h.slotMat.color.set(grid).multiplyScalar(1 - GRID_LOW * Math.min(1, s.night / 0.35)).lerp(GRID_MOON, THREE.MathUtils.smoothstep(s.night, 0.5, 0.95));
    // Nanquim dos carimbos: a tinta do tema diluída no papel.
    if (this.h.theme) this.h.stampMat.color.set(this.h.theme.ui.ink).lerp(s.fill, 0.5);
    // Sobre o mar e a areia as casas livres são só uma sombra leve: o fundo já é cenário, não papel. À noite o mar sobe a 0,7 (escuro,
    // a laje sumia) e a areia desce a 0,35 (D51: a grade marcava demais no Egito; abaixo de ~0,25 a casa vazia some de novo). De dia a laje sobre areia ganhou corpo (D57).
    const over = this.h.voidU.sea.value ? 0.4 : 1;
    this.h.slotMat.opacity = (0.55 - s.night * 0.2) * (over + ((sand ? 0.35 : Math.max(over, 0.7)) - over) * s.night);
    // `?arte=entorno`: o contorno claro das casas vazias sobre o mar escuro marcava demais; de dia, um quarto mais leve.
    if (sea && ARTE_ON.has('entorno')) this.h.slotMat.opacity *= 1 - 0.25 * (1 - nightK);
    // Em mancha (Terra contínua) o centro do disco ficava quase opaco (0,55 × 1,8) e lia como algodão: agora mais fraco e tingido pelo entorno.
    // No hexágono `slotAlpha` é a própria opacidade do material (`slotHex` desenha o contorno e o preenchimento a partir dela).
    if (grid) this.h.slotMat.opacity = 0.55 - 0.2 * s.night;
    slotAlpha.value = this.h.slotMat.opacity * (this.h.fluid ? 1.15 : 1);
    this.h.inflMat.color.set('#e0981c');
    this.h.sun.color.copy(s.sun);
    this.h.sun.intensity = s.sunI * (s.key ?? 1);
    U.sun.value.copy(s.sun);
    U.fillSky.value.copy(s.hemiSky);
    U.sunDir.value.copy(s.sunDir).normalize();
    this.envColors.zenith.copy(s.hemiSky).multiply(ZENITH_TINT);
    this.envColors.horizon.copy(s.hemiSky).lerp(s.bg, 0.45);
    this.envColors.ground.copy(s.hemiGround);
    this.envColors.sun.copy(s.sun).multiplyScalar(s.sunI * 0.12);
    this.envColors.sunDir.copy(s.sunDir);
    // O que um chão plano devolve: a soma das duas luzes sobre π, como no material dele. Só parte do sol: o pó não recebe sombra, e com ele inteiro
    // ele acendia laranja na rua sombreada.
    FX.ground.value.copy(s.sun).multiplyScalar(this.h.sun.intensity * Math.max(0, U.sunDir.value.y) * 0.6).add(tmpColor2.copy(s.hemiSky).multiplyScalar(s.hemiI)).multiplyScalar(1 / Math.PI);
    this.envColors.intensity = s.hemiI;
    this.h.env.update(this.envColors);
    U.night.value = s.night;
    this.h.rangeFoot();
  }

  private envColors = { zenith: new THREE.Color(), horizon: new THREE.Color(), ground: new THREE.Color(), sun: new THREE.Color(), sunDir: new THREE.Vector3(), intensity: 1 };

  /** Céu no começo da troca de hora em fusão (`fade`) e quanto dela já passou (s reais; `HOUR_FADE` ou mais = parada). */
  private skyFrom: Sky | null = null;
  private skyAge = HOUR_FADE;

  /** Começa a troca de hora em fusão a partir do céu de agora (no meio de outra troca, parte de onde ela estava). */
  private startSkyFade() {
    if (!this.fade || !this.sky) return;
    const a = this.sky, f = (this.skyFrom ??= { ...a, bg: a.bg.clone(), fill: a.fill.clone(), line: a.line.clone(), sun: a.sun.clone(), sunDir: a.sunDir.clone(), hemiSky: a.hemiSky.clone(), hemiGround: a.hemiGround.clone() });
    for (const c of ['bg', 'fill', 'line', 'sun', 'hemiSky', 'hemiGround'] as const) f[c].copy(a[c]);
    f.sunDir.copy(a.sunDir);
    f.sunI = a.sunI;
    f.key = a.key ?? 1;
    f.hemiI = a.hemiI;
    f.night = a.night;
    f.haze = a.haze;
    f.mist = a.mist;
    this.skyAge = 0;
  }

  /** Gancho `__horaMeio`: fração da troca de hora em que o céu fica parado (capturas); null solta. */
  private skyHold: number | null = null;

  /** Depuração: começa a troca para `tod` em fusão e a congela na fração `k` (de 0 a 1); `tod` nulo solta. */
  holdSky(tod: TimeOfDay | null, k: number) {
    if (tod === null) {
      this.skyHold = null;
      return;
    }
    if (!TIMES_OF_DAY.includes(tod)) return;
    // Segurando a mesma troca, só muda a fração: recomeçar partiria do céu do meio do caminho.
    if (this.skyHold === null || tod !== this.timeOfDay) {
      const was = this.fade;
      this.fade = true;
      this.setTimeOfDay(tod);
      this.fade = was;
    }
    this.skyHold = THREE.MathUtils.clamp(Number(k) || 0, 0, 1);
    if (this.passage) this.passage.age = this.skyHold * PASSAGE;
    this.stepSky(0);
  }

  /** Há quantos segundos corre a passagem entre dia e noite (0 = nenhuma): a gravação guarda para o vídeo começar com a mesma luz. */
  get passageAge() {
    return this.passage?.age ?? 0;
  }
  /** Quantas vezes mais lenta que a do botão é a passagem em curso (1 = a do botão, ou nenhuma com a luz andando). */
  get passageSlow() {
    return this.passage && this.passage.age < PASSAGE ? this.passage.slow : 1;
  }
  /** Põe na hora a luz de `tod` como estava a `age` segundos do começo da passagem (vídeo que começa no meio dela). */
  resumePassage(tod: TimeOfDay, age: number, slow = 1) {
    const was = this.fade;
    this.setTimeOfDay(tod === 'day' ? 'night' : 'day', true);
    this.fade = true;
    this.setTimeOfDay(tod, false, slow);
    this.fade = was;
    if (!this.passage) return;
    // Luz já chegada (a vila ainda na última hora): desenha o fim da passagem antes, porque depois dele o céu só se aproxima do alvo.
    this.passage.age = Math.min(age, PASSAGE - 1e-6);
    this.stepSky(0);
    this.passage.age = age;
  }

  stepSky(dt: number) {
    const a = this.sky;
    let b = this.skyTarget;
    if (!a || !b) return;
    const P = this.passage;
    if (P && this.skyHold === null && !(this.holdSlow && this.passageSlow !== 1)) P.age += P.age < PASSAGE ? dt / P.slow : dt;
    const passing = !!P && (this.skyHold !== null || P.age < PASSAGE);
    if (this.skyFrom && (passing || this.skyHold !== null || (this.fade && this.skyAge < HOUR_FADE))) {
      // Hora em fusão: do céu de partida ao novo numa curva que entra e sai devagar; no fim, exatamente o novo.
      let e: number, f = this.skyFrom;
      if (passing) {
        // Entre dia e noite, trecho por trecho: cada um parte do céu onde o anterior terminou.
        const { leg, k } = passageAt(P.to, this.skyHold ?? P.age / PASSAGE);
        if (leg) f = P.skies[leg - 1];
        b = P.skies[leg] ?? b;
        e = k;
      } else {
        if (this.skyHold === null) this.skyAge += dt;
        e = fadeEase(this.skyHold ?? this.skyAge / HOUR_FADE);
      }
      for (const c of ['bg', 'fill', 'line', 'sun', 'hemiSky', 'hemiGround'] as const) a[c].lerpColors(f[c], b[c], e);
      a.sunDir.lerpVectors(f.sunDir, b.sunDir, e);
      a.sunI = lerpN(f.sunI, b.sunI, e);
      a.key = lerpN(f.key ?? 1, b.key ?? 1, e);
      // A direção vai de um lado ao outro do céu passando pelo alto, onde a mesma força clareia muito mais o chão: do entardecer para a
      // noite a cena acendia de novo no meio do caminho. A força desce ali para o chão receber sempre entre o que recebe nas duas pontas.
      // Desce só a `key` (luz direta e rebatida): nuvens, bruma e céu, que leem `sunI`, seguem num sentido só.
      const full = Math.max(1e-3, rise(a) * a.key * a.sunI);
      a.key *= Math.min(1, lerpN(f.sunI * (f.key ?? 1) * rise(f), b.sunI * (b.key ?? 1) * rise(b), e) / full);
      a.hemiI = lerpN(f.hemiI, b.hemiI, e);
      a.night = lerpN(f.night, b.night, e);
      a.haze = lerpN(f.haze, b.haze, e);
      a.mist = lerpN(f.mist, b.mist, e);
      this.applySky();
      return;
    }
    if (P && P.age >= PASSAGE + PASSAGE_LINGER[P.to]) this.passage = null;
    const k = 1 - Math.exp(-dt * 1.6);
    a.bg.lerp(b.bg, k);
    a.fill.lerp(b.fill, k);
    a.line.lerp(b.line, k);
    a.sun.lerp(b.sun, k);
    a.hemiSky.lerp(b.hemiSky, k);
    a.hemiGround.lerp(b.hemiGround, k);
    a.sunDir.lerp(b.sunDir, k);
    a.sunI += (b.sunI - a.sunI) * k;
    a.key = (a.key ?? 1) + ((b.key ?? 1) - (a.key ?? 1)) * k;
    a.hemiI += (b.hemiI - a.hemiI) * k;
    a.night += (b.night - a.night) * k;
    a.haze += (b.haze - a.haze) * k;
    a.mist += (b.mist - a.mist) * k;
    this.applySky();
  }
}
