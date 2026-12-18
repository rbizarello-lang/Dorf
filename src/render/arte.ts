import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import type { LutSpec } from './lut';

// Pacote de arte da vista de jogo (direção de arte, tarefas A1 e A2, `docs/propostas/direcao-de-arte/`): mar que escurece longe da
// costa, sombra e reflexo de nuvem no mar, poço que vira lagoa, espuma que se afasta da costa, entorno mais escuro de dia, tabela de
// cor por tema e sombra fria (A1); a luz de pintor e o traço fino (A2, só para o Roger comparar). Tudo atrás de `?arte=` até o Roger
// ver na placa dele: o `main.ts` valida a lista e chama `enableArte` antes de criar o mundo. Sem a chave os materiais e o pós saem
// iguais aos de antes (nem os nós entram no shader); com ela, cada parte liga e desliga por uniforme, sem recompilar.

/** As partes, na ordem da tabela de `docs/GANCHOS.md`. */
const ARTE_OPTS = ['fundo', 'nuvem', 'poco', 'costa', 'entorno', 'lut', 'sombra', 'pintor', 'traco'] as const;
export type ArteOpt = (typeof ARTE_OPTS)[number];
/** O pacote da A1 (`?arte=1`): o mar, o entorno, a tabela e a sombra. A luz de pintor e o traço fino (A2) ficam de fora: estilo, decisão do Roger. */
const ARTE_A1: readonly ArteOpt[] = ['fundo', 'nuvem', 'poco', 'costa', 'entorno', 'lut', 'sombra'];

/** Lê `?arte=` (vírgulas): só nomes da lista; `1` = o pacote da A1, `tudo` = todas as partes. Vazio ou nada válido = desligado. */
export function parseArte(q: string | null): ArteOpt[] {
  if (q === null) return [];
  const out = new Set<ArteOpt>();
  for (const k of q.split(',')) {
    if (k === '1') ARTE_A1.forEach((o) => out.add(o));
    else if (k === 'tudo') ARTE_OPTS.forEach((o) => out.add(o));
    else if ((ARTE_OPTS as readonly string[]).includes(k)) out.add(k as ArteOpt);
  }
  return [...out];
}

/**
 * `compiled`: os nós do pacote entram nos shaders e no pós (só com `?arte` na URL, posto pelo `main.ts` antes de criar o mundo).
 * Fica falso no jogo de sempre: o grafo é o de antes, sem leitura de textura a mais.
 */
export const arteBuild = { compiled: false };
export function enableArte() {
  arteBuild.compiled = true;
}

/** Chaves do shader (0 ou 1): ligar e desligar não recompila. O resto do pacote mora na CPU (`ARTE_ON`, lido pelo World). */
export const ARTE = {
  fundo: uniform(0),
  nuvem: uniform(0),
  poco: uniform(0),
  costa: uniform(0),
  /** Força do reflexo das nuvens no mar (`ThemeArt.cloudGlint`). */
  cloudGlint: uniform(1),
  /** Cor que a sombra devolve (0 = a sombra de sempre); o World põe a do tema quando `sombra` liga, mais fraca à noite. */
  shadowTint: uniform(new THREE.Color(0, 0, 0)),
  /** Fundo da lagoa do poço (a cor da água rasa e clara do tema). */
  lagoon: uniform(new THREE.Color('#7fd6cf')),
};
/** O que está ligado agora (a CPU consulta isto na luz da hora, no foco e na fronteira). */
export const ARTE_ON = new Set<ArteOpt>();

/** Liga exatamente `on` (o resto desliga). Os uniformes do shader mudam aqui; o World refaz luz, traço e poços (`World.setArte`). */
export function setArteOn(on: Iterable<ArteOpt>) {
  ARTE_ON.clear();
  if (arteBuild.compiled) for (const k of on) ARTE_ON.add(k);
  ARTE.fundo.value = ARTE_ON.has('fundo') ? 1 : 0;
  ARTE.nuvem.value = ARTE_ON.has('nuvem') ? 1 : 0;
  ARTE.poco.value = ARTE_ON.has('poco') ? 1 : 0;
  ARTE.costa.value = ARTE_ON.has('costa') ? 1 : 0;
}

/** Os números do pacote para um tema: o padrão sob o `Theme.art` dele (campo ausente = o padrão). */
export interface ThemeArtResolved {
  sea: number;
  land: number;
  landTint: [number, number, number];
  horizon: number;
  lut: LutSpec;
  lutK: number;
  shadow: [number, number, number];
  cloudGlint: number;
  lagoon: string | null;
}

/** Gradação de partida (rodada 3 do protótipo, júri cego de 16/12): contraste em S, verdes contidos, mar e céu fora da gradação. */
export const LUT_BASE: LutSpec = { contrast: 0.22, pivot: 0.42, lift: 0.01, gain: 0, shadow: '#3a5aa0', shadowK: 0.2, light: '#ffc070', lightK: 0.1, sat: 1.02, greenSat: 0.85, greenHue: -6, mid: 0.86, keepBlue: 0.9 };

export const ART_DEFAULT: ThemeArtResolved = { sea: 0.55, land: 0.92, landTint: [1, 1, 1], horizon: 0.5, lut: LUT_BASE, lutK: 1, shadow: [0.1, 0.16, 0.34], cloudGlint: 0.7, lagoon: null };
