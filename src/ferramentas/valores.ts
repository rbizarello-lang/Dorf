// Mesa de ajuste (build de ferramentas, `npm run build:ferramentas`): a lista fixa do que ela pode mexer, com a faixa de cada
// controle, e a ida e volta dos valores pela URL. Módulo puro (sem three.js nem DOM), testado em tests/mesa.ts.
//
// O que chega pela URL é texto de qualquer um: só entram nomes desta lista (`Object.hasOwn`), só números finitos, presos à
// faixa do controle (invariante 12). Nome desconhecido some em silêncio; JSON ilegível devolve `null`.

/** Faixa de um controle numérico: [mínimo, máximo, passo]. */
export type Faixa = readonly [number, number, number];

/** Pós (`P`, src/render/post.ts). */
export const POS: Record<string, Faixa> = {
  saturation: [0.5, 1.6, 0.01], vignette: [0, 0.8, 0.01], aoStrength: [0, 2, 0.01], giStrength: [0, 2, 0.01],
  reflection: [0, 1.5, 0.01], bloomStrength: [0, 1.5, 0.01], bloomThreshold: [0.3, 1.5, 0.01], nightCurve: [0, 1, 0.01],
  rays: [0, 1, 0.01], sharpness: [0, 2, 0.01], crisp: [0, 1, 0.01], tilt: [0, 1, 0.01], blurPx: [0, 6, 0.1],
  aberration: [0, 0.004, 0.0001], grain: [0, 0.1, 0.001], ink: [0, 2, 0.01], inkNear: [0, 60, 0.5], inkFar: [0, 90, 0.5],
  valor: [0, 1, 1],
};
/** Materiais (`U`, src/render/materials.ts). */
export const MAT: Record<string, Faixa> = {
  handmade: [0, 3, 0.01], clouds: [0, 1, 0.01], gust: [0, 3, 0.01], lamps: [0, 3, 0.01], halo: [0, 3, 0.01],
  lampGlint: [0, 2, 0.01], moonRim: [0, 2, 0.01], seam: [0, 1, 0.01],
};
/** Atmosfera (`A`, src/render/atmosphere.ts). */
export const ATM: Record<string, Faixa> = {
  hazeDensity: [0, 0.08, 0.0005], mist: [0, 1, 0.01], mistHeight: [0, 1, 0.01], near: [0, 80, 0.5], far: [0, 160, 0.5], mistBanks: [0, 1, 0.01],
};
/** Ajuste da luz por cima da hora (`World.luz`, o mesmo do gancho `__luz`). */
export const SOL: Record<string, Faixa> = { turn: [-180, 180, 1], elev: [-40, 40, 1], key: [0, 3, 0.01], fill: [0, 3, 0.01] };
/** Preset de luz `estudo` (`LUZ.estudo` em src/render/world.ts). */
export const ESTUDO: Record<string, Faixa> = { az: [0, 180, 1], drop: [-30, 30, 1], minElev: [5, 80, 1], key: [0, 4, 0.01], fill: [0, 3, 0.01] };
/** Hora dourada do preset `estudo` (`LUZ.estudo.gold`). */
export const DOURADA: Record<string, Faixa> = { elev: [3, 60, 1], key: [0, 5, 0.01], haze: [0, 1, 0.01], sunK: [0, 1, 0.01], skyK: [0, 1, 0.01] };
/**
 * Trios de `P` em espaço linear: o filtro do tema (vetor) e as cores da gradação e do traço. São multiplicadores que passam
 * de 1, por isso vão em três réguas e não num seletor de cor (o seletor mostrava `shade` vermelho e `light` preto).
 */
export const TRIOS: Record<string, Faixa> = { filter: [0.5, 1.5, 0.01], shade: [0, 2, 0.005], light: [0, 2, 0.005], inkColor: [0, 0.3, 0.005], rayColor: [0, 2, 0.005] };
export const HORAS = ['dawn', 'day', 'golden', 'dusk', 'night', 'aurora'] as const;
export type Hora = (typeof HORAS)[number];

export interface Valores {
  P?: Record<string, number>;
  U?: Record<string, number>;
  A?: Record<string, number>;
  trios?: Record<string, [number, number, number]>;
  sol?: Record<string, number>;
  estudo?: Record<string, number>;
  dourada?: Record<string, number>;
  hora?: Hora;
}
type Grupo = Exclude<keyof Valores, 'trios' | 'hora'>;
export const GRUPOS: Record<Grupo, Record<string, Faixa>> = { P: POS, U: MAT, A: ATM, sol: SOL, estudo: ESTUDO, dourada: DOURADA };

/** Arredonda ao passo do controle (sem lixo de ponto flutuante no texto copiado) e prende à faixa. */
export function prende(v: number, [lo, hi, passo]: Faixa): number {
  const x = Math.min(hi, Math.max(lo, v));
  const casas = Math.max(0, Math.ceil(-Math.log10(passo)));
  return Number(x.toFixed(Math.min(casas + 1, 8)));
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Limpa um objeto qualquer (vindo da URL) para `Valores`: só nomes conhecidos e números dentro da faixa. */
export function limpa(bruto: unknown): Valores {
  const out: Valores = {};
  if (!bruto || typeof bruto !== 'object') return out;
  const o = bruto as Record<string, unknown>;
  for (const g of Object.keys(GRUPOS) as Grupo[]) {
    const src = Object.hasOwn(o, g) ? o[g] : undefined;
    if (!src || typeof src !== 'object') continue;
    const faixas = GRUPOS[g];
    const dst: Record<string, number> = {};
    for (const [k, v] of Object.entries(src as Record<string, unknown>)) if (Object.hasOwn(faixas, k) && num(v)) dst[k] = prende(v, faixas[k]!);
    if (Object.keys(dst).length) out[g] = dst;
  }
  const trios = Object.hasOwn(o, 'trios') ? o.trios : undefined;
  if (trios && typeof trios === 'object') {
    const dst: Record<string, [number, number, number]> = {};
    for (const [k, v] of Object.entries(trios as Record<string, unknown>)) {
      if (!Object.hasOwn(TRIOS, k) || !Array.isArray(v) || v.length !== 3 || !v.every(num)) continue;
      const f = TRIOS[k]!;
      dst[k] = [prende(v[0], f), prende(v[1], f), prende(v[2], f)];
    }
    if (Object.keys(dst).length) out.trios = dst;
  }
  if (typeof o.hora === 'string' && (HORAS as readonly string[]).includes(o.hora)) out.hora = o.hora as Hora;
  return out;
}

// base64 de URL (sem `+`, `/` nem `=`), sobre o UTF-8 do JSON.
const toB64 = (s: string) => {
  let bin = '';
  for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

/** Texto do parâmetro `ajuste=` da URL (não `mesa=`, que é o ensaio `?mesa=clara` de boardClarity.ts). */
export function codifica(v: Valores): string {
  return toB64(JSON.stringify(v));
}

/** Lê o parâmetro `ajuste=`; texto ilegível (ou longo demais para ser da mesa) devolve `null`. */
export function decodifica(s: string): Valores | null {
  if (!s || s.length > 8000 || !/^[A-Za-z0-9_-]+$/.test(s)) return null;
  try {
    return limpa(JSON.parse(fromB64(s)));
  } catch {
    return null;
  }
}

/** Quantos valores a mesa guarda (o que o botão "copiar" vai escrever). */
export function conta(v: Valores): number {
  let n = v.hora ? 1 : 0;
  for (const g of Object.keys(GRUPOS) as Grupo[]) n += Object.keys(v[g] ?? {}).length;
  return n + Object.keys(v.trios ?? {}).length;
}

/**
 * O trecho de código que o agente cola no arquivo de cada grupo. As linhas dizem onde o número mora; quem cola decide se o
 * valor vira o padrão do jogo ou de um tema (tema é só dado, invariante 8).
 */
export function trecho(v: Valores, estudoAntes: Record<string, unknown>): string[] {
  const linhas: string[] = [];
  const arq: Record<'P' | 'U' | 'A', string> = { P: 'post.ts', U: 'materials.ts', A: 'atmosphere.ts' };
  for (const g of ['P', 'U', 'A'] as const) for (const [k, x] of Object.entries(v[g] ?? {})) linhas.push(`${g}.${k}.value = ${x}; // ${arq[g]}`);
  for (const [k, t] of Object.entries(v.trios ?? {})) linhas.push(`P.${k}.value.fromArray([${t.join(', ')}]); // post.ts, espaço linear`);
  if (v.estudo || v.dourada) {
    linhas.push(`// world.ts, LUZ.estudo (antes: ${JSON.stringify(estudoAntes)})`);
    if (v.estudo) linhas.push(`Object.assign(LUZ.estudo, ${JSON.stringify(v.estudo)});`);
    if (v.dourada) linhas.push(`Object.assign(LUZ.estudo.gold, ${JSON.stringify(v.dourada)});`);
  }
  if (v.sol) linhas.push(`window.__luz(${JSON.stringify(v.sol)}); // ajuste por cima da hora, World.luz`);
  if (v.hora) linhas.push(`// hora: ${v.hora}`);
  return linhas;
}
