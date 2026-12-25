// Cor da casa e brasão de quem joga (proposta 15 do docs/IDEIAS_AOE.md). A cor da casa
// troca o destaque do tema (`ui.accent`): o mesmo tom aparece no HUD, nas flâmulas dos
// marcos, nas camisas dos aldeões e nas bandeiras dos barcos. Tudo validado contra listas
// fixas antes de usar (o que vem do localStorage pode ser qualquer coisa).

import type { EmblemId, FlagStyle, Theme } from '../themes/types';
import { EMBLEM_SVG } from './frames';

/** Paleta própria, sem as 8 cores puras de outros jogos. */
export const HOUSE_COLORS = {
  anil: { name: 'Anil', hex: '#34508f' },
  carmim: { name: 'Carmim', hex: '#a8323a' },
  musgo: { name: 'Musgo', hex: '#4d7a3e' },
  acafrao: { name: 'Açafrão', hex: '#d99a1e' },
  turquesa: { name: 'Turquesa', hex: '#2a8c8c' },
  ameixa: { name: 'Ameixa', hex: '#6e3b6e' },
  ardosia: { name: 'Ardósia', hex: '#4f5a66' },
  cobre: { name: 'Cobre', hex: '#b8612e' },
} as const;
type HouseColor = keyof typeof HOUSE_COLORS;

export const METALS = { ouro: '#d9b44a', prata: '#e8e4da' } as const;
export const ORDINARIES = { faixa: 'Faixa', pala: 'Pala', banda: 'Banda', asna: 'Asna', cruz: 'Cruz', sautor: 'Sautor' } as const;
export const CHARGES = { estrela: 'Estrela', roda: 'Roda', trigo: 'Feixe de trigo', arvore: 'Árvore', peixe: 'Peixe', torre: 'Torre' } as const;

/** O móvel é um dos seis da casa ou o emblema de uma paisagem, que o caderno de campo libera (`emblema:<id>`). */
type Charge = keyof typeof CHARGES | `emblema:${EmblemId}`;

export interface Banner {
  metal: keyof typeof METALS;
  ordinary: keyof typeof ORDINARIES;
  charge: Charge;
}

/** Um enfeite que o caderno de campo liberou: cor da casa (`tema:<id>`, com `hex`) ou móvel do brasão (`emblema:<id>`). */
export interface Unlocked {
  id: string;
  name: string;
  hex?: string;
}

/** O emblema de um móvel liberado, ou null se o móvel é um dos seis da casa (ou não existe). */
export function chargeEmblem(charge: string): EmblemId | null {
  const id = charge.startsWith('emblema:') ? charge.slice(8) : '';
  return id && Object.hasOwn(EMBLEM_SVG, id) ? (id as EmblemId) : null;
}

const DEFAULT_BANNER: Banner = { metal: 'ouro', ordinary: 'asna', charge: 'estrela' };

/** A cor da casa guardada: uma das oito, ou uma das liberadas pelo caderno (`extra`); o resto vira "cor do tema". */
export function validHouse(v: unknown, extra: readonly Unlocked[] = []): string | null {
  return typeof v === 'string' && (Object.hasOwn(HOUSE_COLORS, v) || extra.some((c) => c.id === v && c.hex)) ? v : null;
}

/** O brasão guardado, campo a campo; o móvel de paisagem só vale se estiver entre os liberados (`extra`). */
export function validBanner(raw: unknown, extra: readonly Unlocked[] = []): Banner {
  const b = raw as Partial<Banner> | null;
  const ok = <T extends object>(list: T, v: unknown): v is keyof T => typeof v === 'string' && Object.hasOwn(list, v);
  const charge = b?.charge;
  return {
    metal: ok(METALS, b?.metal) ? b!.metal! : DEFAULT_BANNER.metal,
    ordinary: ok(ORDINARIES, b?.ordinary) ? b!.ordinary! : DEFAULT_BANNER.ordinary,
    charge: ok(CHARGES, charge) || (typeof charge === 'string' && chargeEmblem(charge) !== null && extra.some((c) => c.id === charge)) ? (charge as Charge) : DEFAULT_BANNER.charge,
  };
}

/** A cor (hex) de uma cor da casa, ou null para "cor do tema". */
export function houseHex(house: string | null, extra: readonly Unlocked[] = []): string | null {
  if (!house) return null;
  return Object.hasOwn(HOUSE_COLORS, house) ? HOUSE_COLORS[house as HouseColor].hex : (extra.find((c) => c.id === house)?.hex ?? null);
}

/** Distância entre duas cores como o olho a vê (a média ponderada em vermelho): 0 = iguais, ~765 = preto e branco. */
export function colorGap(a: string, b: string) {
  const [r, g, l] = [16, 8, 0].map((s) => (parseInt(a.slice(1), 16) >> s) & 255), [r2, g2, l2] = [16, 8, 0].map((s) => (parseInt(b.slice(1), 16) >> s) & 255);
  const m = (r + r2) / 512;
  return Math.sqrt((2 + m) * (r - r2) ** 2 + 4 * (g - g2) ** 2 + (3 - m) * (l - l2) ** 2);
}

/** Abaixo disto o desenho da bandeira some no campo. */
export const FLAG_GAP = 150;

/**
 * A bandeira com o campo na cor da casa: a cor do desenho que sumiria nele vira a que mais se separa do campo e das outras cores do desenho,
 * entre a do campo de antes, linho, ouro e azul escuro.
 */
function redye(flag: FlagStyle, field: string): FlagStyle {
  const colors = [...flag.colors];
  colors.forEach((c, i) => {
    if (colorGap(c, field) >= FLAG_GAP) return;
    const apart = (k: string) => Math.min(colorGap(k, field), ...colors.filter((_, j) => j !== i).map((o) => colorGap(k, o)));
    const all = [flag.field, '#f4efe2', '#e0b04a', '#2c3347'];
    colors[i] = all.find((k) => apart(k) >= FLAG_GAP) ?? all.reduce((x, y) => (apart(y) > apart(x) ? y : x));
  });
  return { ...flag, field, colors };
}

/** O tema com a cor da casa no lugar do destaque (sem cor escolhida, o tema fica como é). */
export function dress(t: Theme, house: string | null, extra: readonly Unlocked[] = []): Theme {
  const hex = houseHex(house, extra);
  return hex ? { ...t, ui: { ...t.ui, accent: hex }, flag: t.flag && redye(t.flag, hex) } : t;
}

const SHIELD = 'M2 2 H38 V24 C38 36 28 43 20 46 C12 43 2 36 2 24 Z';

/** Brasão em SVG (40 × 48): campo na cor da casa, peça e móvel no metal. */
export function bannerSvg(field: string, b: Banner, size = 40) {
  const m = METALS[b.metal];
  const ord: Record<Banner['ordinary'], string> = {
    faixa: '<rect x="0" y="17" width="40" height="11"/>',
    pala: '<rect x="15" y="0" width="10" height="48"/>',
    banda: '<path d="M-2 6 L6 -2 L46 38 L38 46 Z"/>',
    asna: '<path d="M0 34 L20 14 L40 34 L40 44 L20 24 L0 44 Z"/>',
    cruz: '<rect x="16" y="0" width="8" height="48"/><rect x="0" y="16" width="40" height="8"/>',
    sautor: '<path d="M-2 4 L4 -2 L42 40 L36 46 Z"/><path d="M42 4 L36 -2 L-2 40 L4 46 Z"/>',
  };
  // O móvel fica num disco do campo, para não se perder em cima da peça.
  const ch: Record<keyof typeof CHARGES, string> = {
    estrela: '<path d="M20 6 L22.4 12.6 L29.5 12.9 L24 17.3 L25.9 24 L20 20.1 L14.1 24 L16 17.3 L10.5 12.9 L17.6 12.6 Z"/>',
    roda: '<circle cx="20" cy="15" r="7" fill="none" stroke-width="2"/><path d="M20 8 V22 M13 15 H27 M15 10 L25 20 M25 10 L15 20" stroke-width="1.5"/>',
    trigo: '<path d="M20 23 V7" stroke-width="1.6"/><path d="M20 9 L16 6 M20 9 L24 6 M20 13 L15.5 10 M20 13 L24.5 10 M20 17 L15.5 14 M20 17 L24.5 14" stroke-width="1.6"/>',
    arvore: '<path d="M20 5 L27 15 L23.5 15 L28 21 L12 21 L16.5 15 L13 15 Z"/><rect x="19" y="21" width="2" height="3"/>',
    peixe: '<path d="M10 15 C14 9 22 9 26 15 C22 21 14 21 10 15 Z M26 15 L31 11 L31 19 Z"/>',
    torre: '<path d="M14 23 V10 H16 V7 H18 V10 H22 V7 H24 V10 H26 V23 Z"/>',
  };
  // O emblema da paisagem (24 × 24, traço na `currentColor`) entra no mesmo disco, no metal.
  const em = chargeEmblem(b.charge);
  const emblem = em ? EMBLEM_SVG[em].replace(/^<svg[^>]*>|<\/svg>$/g, '') : '';
  return `<svg viewBox="0 0 40 48" width="${size}" height="${(size * 48) / 40}" aria-hidden="true">
    <defs><clipPath id="shield-${size}"><path d="${SHIELD}"/></clipPath></defs>
    <g clip-path="url(#shield-${size})"><rect width="40" height="48" fill="${field}"/><g fill="${m}">${ord[b.ordinary]}</g></g>
    <circle cx="20" cy="15" r="9.5" fill="${field}"/>
    ${emblem ? `<g color="${m}" transform="translate(11.6 6.6) scale(0.7)">${emblem}</g>` : `<g fill="${m}" stroke="${m}" stroke-linecap="round">${ch[b.charge as keyof typeof CHARGES] ?? ch.estrela}</g>`}
    <path d="${SHIELD}" fill="none" stroke="${m}" stroke-width="2"/>
  </svg>`;
}
