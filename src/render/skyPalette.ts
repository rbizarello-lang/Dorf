import * as THREE from 'three/webgpu';
import type { OwnWeather, SeasonLook, Theme } from '../themes/types';
import { tempests } from './boardClarity';
import { START_YAW } from './cameraRig';
import { NIGHT_DEEP, NIGHT_FOCUS, NIGHT_LIGHT } from './nightLight';

// Céu, luz e clima como dados e funções livres, tirados do world.ts (ponto 7 da auditoria): nada aqui depende do `World`.

export type TimeOfDay = 'dawn' | 'aurora' | 'day' | 'golden' | 'dusk' | 'night';

/** O alto do céu um pouco mais azul que a cor "do céu" do tema (que é quase branca). */
export const ZENITH_TINT = new THREE.Color(0.86, 0.93, 1.08);

/** Estado da iluminação: interpolado suavemente entre as horas do dia. */
export interface Sky {
  bg: THREE.Color;
  fill: THREE.Color;
  line: THREE.Color;
  sun: THREE.Color;
  sunI: number;
  sunDir: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiI: number;
  night: number;
  /** Densidade da bruma no chão e da névoa rasteira (atmosphere.ts). */
  haze: number;
  mist: number;
  /** Multiplica só a luz direta do sol (e o que ela rebate no chão), não a bruma, as nuvens nem o céu (`?luz=`). */
  key?: number;
}

/** Sol próprio da estação desenhada (`SeasonLook.light`, posto pelo `SkyDriver`), para a pilha ter a mesma neve do tabuleiro. `k`, 0 a 1. */
export const SEASON_SUN = { k: 0, sun: new THREE.Color() };

/** Luz da estação desenhada, já misturada entre as duas vizinhas: `sun` e `sunK` puxam o sol, `key` e `lut` multiplicam. */
export interface SeasonLight {
  on: boolean;
  sun: THREE.Color;
  sunK: number;
  key: number;
  lut: number;
}

const lightA = new THREE.Color(), lightB = new THREE.Color();

/**
 * Mistura a luz de duas estações vizinhas (`k` de 0 a 1). A cor é a média pesada pelo puxão de cada uma, então o tom não salta nem
 * entre uma estação que tem luz própria e outra que não tem, nem entre duas que têm (o outono e o inverno da Holanda).
 */
export function mixSeasonLight(out: SeasonLight, a: NonNullable<SeasonLook['light']> | undefined, b: NonNullable<SeasonLook['light']> | undefined, k: number) {
  const wa = (a?.sunK ?? 0) * (1 - k), wb = (b?.sunK ?? 0) * k;
  out.on = !!a || !!b;
  out.sunK = wa + wb;
  if (out.sunK > 0) out.sun.copy(lightA.set(a?.sun ?? '#fff')).lerp(lightB.set(b?.sun ?? '#fff'), wb / out.sunK);
  out.key = (a?.key ?? 1) * (1 - k) + (b?.key ?? 1) * k;
  out.lut = (a?.lut ?? 1) * (1 - k) + (b?.lut ?? 1) * k;
}

/** Clima passageiro (o jogador toca no céu ou no botão): chuva, neve, sol limpo ou o clima do lugar (`Theme.ownWeather`). */
export type PassingWeather = 'rain' | 'storm' | 'snow' | 'sun' | OwnWeather['kind'];
/** Quanto dura o clima tocável (segundos do mundo) e quanto leva para entrar e sair. */
export const WEATHER_SECONDS = 30;
export const WEATHER_FADE = 2.5;
export const WX: Record<PassingWeather, { kind: 'rain' | 'snow' | 'pollen' | 'dust' | 'grit'; colors: [string, string]; density: number; size: number; opacity: number; clouds: number; tint: string; tintK: number; sunI: number; hemiI: number; mist: number; drift?: number }> = {
  rain: { kind: 'rain', colors: ['#d8e4f2', '#b4c8de'], density: 1, size: 1, opacity: 0.8, clouds: 0.36, tint: '#9fb0c6', tintK: 0.55, sunI: 0.4, hemiI: 0.9, mist: 0.35 },
  storm: { kind: 'rain', colors: ['#c4d2e4', '#93a8c2'], density: 2.2, size: 1.2, opacity: 0.95, clouds: 0.46, tint: '#76869e', tintK: 0.75, sunI: 0.16, hemiI: 0.72, mist: 0.4, drift: 1.7 },
  snow: { kind: 'snow', colors: ['#ffffff', '#e6eefa'], density: 1.6, size: 1.5, opacity: 1, clouds: 0.3, tint: '#c4d2e4', tintK: 0.4, sunI: 0.6, hemiI: 0.95, mist: 0.3 },
  sun: { kind: 'pollen', colors: ['#fff3b8', '#ffd47a'], density: 1.5, size: 2.4, opacity: 1, clouds: 0, tint: '#ffe0a0', tintK: 0.28, sunI: 1.2, hemiI: 1.04, mist: -1 },
  blizzard: { kind: 'snow', colors: ['#ffffff', '#e6eefa'], density: 2.2, size: 0.8, opacity: 1, clouds: 0.34, tint: '#cbd7e6', tintK: 0.45, sunI: 0.55, hemiI: 0.95, mist: 0.3, drift: 5 },
  // Fiapos no rumo do vento; antes eram grãos redondos, que de perto liam como bolinhas amarelas.
  sand: tempests ? { kind: 'grit', colors: ['#f3d6a4', '#d3a568'], density: 1, size: 1, opacity: 0.8, clouds: 0.24, tint: '#d6a262', tintK: 0.7, sunI: 0.5, hemiI: 0.92, mist: 0.3 } : { kind: 'dust', colors: ['#f0cf98', '#cf9c5f'], density: 2.8, size: 1.3, opacity: 0.9, clouds: 0.2, tint: '#dba968', tintK: 0.6, sunI: 0.65, hemiI: 0.95, mist: 0.2, drift: 1.6 },
  fog: { kind: 'dust', colors: ['#ffffff', '#ffffff'], density: 0, size: 1, opacity: 0, clouds: 0.2, tint: '#dfe3e6', tintK: 0.4, sunI: 0.7, hemiI: 1, mist: 0.4 },
};

/** Matiz de uma cor (com a luminância normalizada em 1) aplicada com força `k`; `k` negativo dá o tom oposto. */
export function tintOf(c: THREE.Color, k: number, out: THREE.Color) {
  const l = Math.max(1e-4, c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722);
  return out.setRGB(1 + (c.r / l - 1) * k, 1 + (c.g / l - 1) * k, 1 + (c.b / l - 1) * k);
}

/**
 * Luz de diorama (padrão desde a D58; `?luz=base` volta à de antes): o sol vai para trás e para o lado de quem olha na câmera inicial (contraluz
 * lateral, do mesmo lado em que o tema já o punha), um pouco mais baixo, e a luz direta pesa mais que a do céu. As encostas
 * ganham volume, as sombras caem para a câmera e as copas e telhados acendem na borda. Vale para o dia e a hora dourada; o
 * amanhecer, a aurora e o pôr do sol têm os números deles (`LowSun`) e a noite, a luz própria (e o teste de legibilidade). `az` é o ângulo entre o sol e a câmera, no chão.
 */
export interface LuzSpec {
  az: number;
  drop: number;
  minElev: number;
  key: number;
  fill: number;
  /** Hora dourada: elevação do sol (graus), cor que o sol puxa e quanto, cor fria que o céu puxa e quanto, a bruma (fração) e a luz direta (no lugar de `key`). */
  gold?: { elev: number; sun: string; sunK: number; sky: string; skyK: number; haze: number; key: number };
  /** Amanhecer, aurora e pôr do sol: ver `LowSun`. */
  low?: Partial<Record<TimeOfDay, LowSun>>;
  /** Noite com foco (V10): ver `NIGHT_FOCUS` em nightLight.ts. O Ultra mantém o halo próprio (`HALO_ULTRA`). os campos opcionais são do estudo da luz (`NIGHT_DEEP`). */
  night?: { glow: number; halo: number; hemi: number; moonRim: number; moon?: number; lamps?: number; bloom?: number; curve?: number; glint?: number; land?: number; sea?: number };
  /**
   * Sombra do sol (estudo da luz): `fit` ajusta o mapa de sombra ao tabuleiro quando ele é menor que a vista (o mapa cobria o mar em
   * volta, onde nada faz sombra, e a sombra das casas saía borrada); `blur` é a largura do borrão da sombra em unidades do mundo
   * (antes era fixa em texels: com o zoom aberto a sombra de uma casa virava mancha).
   */
  shadow?: { fit: boolean; blur: number };
}
/** Quanto a luz de pintor (`setArte` em skyDriver.ts, ligada por padrão) soma à elevação do sol, em graus, em toda hora. */
export const PAINTER_ELEV = -14;
/**
 * Luz de contraluz também no amanhecer, na aurora e no pôr do sol, como o dia e a hora dourada já tinham: elas saíam com metade da luz
 * direta, a bruma inteira e o céu da cor do sol, e a ilha ficava cinza e lavada. O sol fica a uns 25° na luz e na sombra; no que lê
 * `U.sunDir` (água, bruma, brilho das bordas) são 14° a menos, pela luz de pintor (`PAINTER_ELEV`), que antes o punha rente ao chão ou
 * abaixo dele. `side` diz de que lado o sol nasce ou se põe em relação ao do dia; o azimute é o mesmo em todo tema, de propósito, para a
 * passagem entre dia e noite ser uma só. O resto é como em `gold`.
 */
interface LowSun {
  elev: number;
  side: 1 | -1;
  sun: string;
  sunK: number;
  sky: string;
  skyK: number;
  haze: number;
  mist: number;
  key: number;
  fill: number;
}
/** `?poente=base` (ou `#poente=base`) devolve a luz de antes dessas três horas. */
export const LOW_SUN = { on: true };
export const LUZ: Record<'base' | 'diorama' | 'estudo', LuzSpec | null> = {
  base: null,
  diorama: { az: 105, drop: 6, minElev: 32, key: 1.7, fill: 0.8, gold: { elev: 32, sun: '#ffb05a', sunK: 0.5, sky: '#8ea9d8', skyK: 0.5, haze: 0.35, key: 2 }, night: { ...NIGHT_FOCUS } },
  estudo: {
    az: 105, drop: 6, minElev: 32, key: 1.7, fill: 0.8,
    gold: { elev: 27, sun: '#ffb05a', sunK: 0.5, sky: '#8ea9d8', skyK: 0.55, haze: 0.35, key: 2.3 },
    low: {
      dawn: { elev: 26, side: -1, sun: '#ffb27e', sunK: 0.4, sky: '#8ea4e0', skyK: 0.4, haze: 0.45, mist: 0.55, key: 2.1, fill: 0.9 },
      aurora: { elev: 24, side: -1, sun: '#ff9f7a', sunK: 0.4, sky: '#9aa0d8', skyK: 0.45, haze: 0.45, mist: 0.6, key: 2.1, fill: 0.9 },
      dusk: { elev: 25, side: 1, sun: '#ff9248', sunK: 0.5, sky: '#7d8cc8', skyK: 0.5, haze: 0.4, mist: 0.4, key: 2.4, fill: 0.85 },
    },
    night: { ...NIGHT_DEEP },
    shadow: { fit: true, blur: 0.016 },
  },
};
export type Luz = keyof typeof LUZ;

export function luzSky(s: Sky, tod: TimeOfDay, luz: Luz, theme: Theme): Sky {
  const L = LUZ[luz];
  if (L?.night && tod === 'night') {
    s.hemiI *= L.night.hemi;
    s.sunI *= L.night.moon ?? 1;
  }
  const W = LOW_SUN.on ? L?.low?.[tod] : undefined;
  if (!L || (tod !== 'day' && tod !== 'golden' && !W)) return s;
  const d = s.sunDir, h = Math.hypot(d.x, d.z);
  const cam = Math.atan2(Math.cos(START_YAW), Math.sin(START_YAW));
  const rel = Math.atan2(Math.sin(Math.atan2(d.z, d.x) - cam), Math.cos(Math.atan2(d.z, d.x) - cam));
  // O tema que já põe o sol mais para trás (Inverno, Chamonix: contraluz no mar) fica com o dele.
  const az = Math.max(Math.abs(rel), THREE.MathUtils.degToRad(L.az));
  const a = cam + Math.sign(rel || 1) * az;
  if (W) {
    // `skyFor` já girou o sol da manhã: o lado sai do sol do tema, não do dele.
    const day = Math.atan2(theme.sunDir[2], theme.sunDir[0]) - cam;
    const side = (Math.sin(day) < 0 ? -1 : 1) * W.side, b = cam + side * THREE.MathUtils.degToRad(L.az), e = THREE.MathUtils.degToRad(W.elev);
    s.sun.lerp(new THREE.Color(W.sun), W.sunK);
    s.hemiSky.lerp(new THREE.Color(W.sky), W.skyK);
    s.haze *= W.haze;
    s.mist *= W.mist;
    s.sunDir.set(Math.cos(b) * Math.cos(e), Math.sin(e), Math.sin(b) * Math.cos(e));
    s.key = ((theme.diorama?.key ?? L.key) / L.key) * W.key;
    s.hemiI *= W.fill;
    return s;
  }
  // Na hora dourada o sol desce mais (sombra comprida, borda acesa), esquenta, e o céu esfria: luz quente, sombra fria.
  const G = tod === 'golden' ? L.gold : undefined;
  const e = G ? THREE.MathUtils.degToRad(G.elev) : Math.max(THREE.MathUtils.degToRad(L.minElev), Math.atan2(d.y, h) - THREE.MathUtils.degToRad(L.drop));
  if (G) {
    s.sun.lerp(new THREE.Color(G.sun), G.sunK);
    s.hemiSky.lerp(new THREE.Color(G.sky), G.skyK);
    s.haze *= G.haze;
  }
  s.sunDir.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
  // A força própria do tema (Inverno) vale na mesma proporção na hora dourada.
  s.key = ((theme.diorama?.key ?? L.key) / L.key) * (G ? G.key : L.key);
  s.hemiI *= theme.diorama?.fill ?? L.fill;
  return s;
}

export function skyFor(theme: Theme, tod: TimeOfDay): Sky {
  const C = (h: string) => new THREE.Color(h);
  const mix = (a: string, b: string, t: number) => C(a).lerp(C(b), t);
  const [dx, dy, dz] = theme.sunDir;
  /** Sol com elevação `elev` e o azimute do tema girado de `turn` (graus). */
  const sunAt = (elev: number, turn: number) => {
    const a = Math.atan2(dz, dx) + THREE.MathUtils.degToRad(turn), e = THREE.MathUtils.degToRad(elev);
    return new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
  };
  if (tod === 'dawn')
    // Sol rasante do outro lado do céu, luz rosada, céu lilás e névoa no chão; algumas janelas ainda acesas.
    return {
      bg: mix(theme.bg, '#e3c6d6', 0.45),
      fill: mix(theme.voidFill, '#ead2de', 0.4),
      line: mix(theme.voidLine, '#f6e2ea', 0.35),
      sun: C('#ffc6a4'),
      sunI: theme.sunIntensity * 0.72,
      sunDir: sunAt(13, -95),
      hemiSky: mix(theme.hemiSky, '#aeb8ec', 0.5),
      hemiGround: mix(theme.hemiGround, '#56506a', 0.35),
      hemiI: theme.hemiIntensity * 0.85,
      night: 0.15,
      haze: 0.03,
      mist: 0.8,
    };
  if (tod === 'aurora')
    // Sol ainda mais baixo que o amanhecer, rosado, com sombra comprida.
    return {
      bg: mix(theme.bg, '#f3c2b4', 0.38),
      fill: mix(theme.voidFill, '#f6d2c6', 0.34),
      line: mix(theme.voidLine, '#fbe4da', 0.28),
      sun: C('#ffc9a8'),
      sunI: theme.sunIntensity * 0.78,
      sunDir: sunAt(8, -55),
      hemiSky: mix(theme.hemiSky, '#f0b8b0', 0.4),
      hemiGround: mix(theme.hemiGround, '#6a5048', 0.3),
      hemiI: theme.hemiIntensity * 0.82,
      night: 0.08,
      haze: 0.028,
      mist: 0.35,
    };
  if (tod === 'golden')
    // Fim de tarde: sol baixo e dourado, sombras compridas, ar morno.
    return {
      bg: mix(theme.bg, '#f2cf96', 0.3),
      fill: mix(theme.voidFill, '#f5d9a8', 0.26),
      line: mix(theme.voidLine, '#fbe8c4', 0.22),
      sun: C('#ffcf88'),
      sunI: theme.sunIntensity * 1.02,
      sunDir: sunAt(26, 18),
      hemiSky: mix(theme.hemiSky, '#ffdcb0', 0.35),
      hemiGround: mix(theme.hemiGround, '#6a5040', 0.25),
      hemiI: theme.hemiIntensity * 0.9,
      night: 0,
      haze: 0.022,
      mist: 0,
    };
  if (tod === 'dusk')
    return {
      bg: mix(theme.bg, '#f09a74', 0.42),
      fill: mix(theme.voidFill, '#f4ae88', 0.4),
      line: mix(theme.voidLine, '#fbd0b4', 0.35),
      sun: C('#ffb074'),
      sunI: theme.sunIntensity * 0.95,
      sunDir: new THREE.Vector3(dx * 1.8, 0.42, dz * 1.8),
      hemiSky: mix(theme.hemiSky, '#ffc2a0', 0.55),
      hemiGround: mix(theme.hemiGround, '#5a3a4a', 0.4),
      hemiI: theme.hemiIntensity * 0.8,
      night: 0.35,
      haze: 0.03,
      mist: 0.5,
    };
  if (tod === 'night')
    return {
      bg: mix(theme.bg, '#18203e', 0.9),
      fill: mix(theme.voidFill, '#1f2848', 0.88),
      line: mix(theme.voidLine, '#34426e', 0.82),
      sun: C(NIGHT_LIGHT.sun),
      sunI: NIGHT_LIGHT.sunI,
      sunDir: new THREE.Vector3(-dx, 0.9, -dz),
      hemiSky: C(NIGHT_LIGHT.hemiSky),
      hemiGround: C(NIGHT_LIGHT.hemiGround),
      hemiI: NIGHT_LIGHT.hemiI,
      night: 1,
      haze: 0.02,
      mist: 0.3,
    };
  return {
    bg: C(theme.bg),
    fill: C(theme.voidFill),
    line: C(theme.voidLine),
    sun: C(theme.sun),
    sunI: theme.sunIntensity,
    sunDir: new THREE.Vector3(dx, dy, dz),
    hemiSky: C(theme.hemiSky),
    hemiGround: C(theme.hemiGround),
    hemiI: theme.hemiIntensity,
    night: 0,
    haze: 0.008,
    mist: 0,
  };
}
