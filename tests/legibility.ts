// Legibilidade das vilas: de longe, quase de cima, a vila se lê pelo telhado e pela parede contra
// o chão. Mede a diferença de cor (ΔE76 em CIELAB, sem luz) entre cada telhado e parede e o chão
// da vila, ponderada pelo peso das casas, e falha quando uma parte grande das casas some.
import { T } from '../src/core/tiles';
import { THEMES } from '../src/themes/themes';
import { NIGHT_DEEP, NIGHT_LIGHT } from '../src/render/nightLight';
import { colorGap, folkDyes, walkGround } from '../src/render/dyes';
import { frameColors } from '../src/ui/frames';
import { SAFE_TERRAIN, withSafeColors } from '../src/ui/a11y';

const ROOF_MIN = 15;
const WALL_MIN = 12;
/** Fração máxima (pelo peso das casas) abaixo do limite. */
const MAX_SHARE = 0.25;

function lab(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const r = lin(n >> 16), g = lin((n >> 8) & 255), b = lin(n & 255);
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const dE = (a: string, b: string) => {
  const [l1, a1, b1] = lab(a), [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
};

let failed = 0;
for (const th of THEMES) {
  // Entre as ruas o chão pode ter cor própria (`villageGround.base`): a casa encosta nos dois, e vale o mais parecido com ela.
  const grounds = [th.ground[T.Village], ...(th.villageGround?.base ? [th.villageGround.base] : [])];
  const total = th.houses.reduce((s, h) => s + h.weight, 0);
  const share = (part: 'roofs' | 'walls', min: number) => {
    let low = 0, worst = Infinity;
    for (const h of th.houses) {
      for (const c of h[part]) {
        const d = Math.min(...grounds.map((g) => dE(c, g)));
        worst = Math.min(worst, d);
        if (d < min) low += h.weight / total / h[part].length;
      }
    }
    return { low, worst };
  };
  const roof = share('roofs', ROOF_MIN), wall = share('walls', WALL_MIN);
  const bad = roof.low > MAX_SHARE || wall.low > MAX_SHARE;
  if (bad) failed++;
  const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(4);
  console.log(`  ${th.id.padEnd(9)} telhado ΔE mín ${roof.worst.toFixed(0).padStart(3)} (${pct(roof.low)} abaixo de ${ROOF_MIN})  parede ΔE mín ${wall.worst.toFixed(0).padStart(3)} (${pct(wall.low)} abaixo de ${WALL_MIN})${bad ? '  ← ilegível' : ''}`);
}
console.log(`Legibilidade: ${THEMES.length} temas, ${failed} com casas que somem no chão da vila`);

// A roupa da gente na vista de jogo (quarta auditoria, ponto 10): com a câmera longe, só o linho pode ter cor parecida com a do chão por onde
// se anda (rua, vila e prado), e nenhuma roupa perde contraste ao ficar longe.
const DYE_FAR = 30;
for (const th of THEMES) {
  const grounds = walkGround(th), apart = (c: Parameters<typeof colorGap>[0]) => Math.min(...grounds.map((g) => colorGap(c, g)));
  const [near, far] = folkDyes(th), pale = far.filter((c) => apart(c) < DYE_FAR).length;
  if (near.length !== far.length || pale > 1 || far.some((c, i) => apart(c) < Math.min(DYE_FAR, apart(near[i])))) {
    failed++;
    console.error(`  ${th.id}: ${pale} de ${far.length} roupas somem no chão com a câmera longe (${far.map((c) => apart(c).toFixed(0)).join(' ')})`);
  }
}

// Vila como foco de valor (item 2.1 de docs/propostas/visual-2/PLANO.md): o Brasil lê bem de longe
// porque o chão da vila é a mancha mais clara da ilha e os telhados têm uma cor dominante. A regra:
// chão da vila com L* de pelo menos VILLA_L e VILLA_OVER acima do prado; "unidade do matiz" dos
// telhados de pelo menos ROOF_UNITY. A unidade é o comprimento do vetor médio dos matizes (ângulo
// em a*b*), pesado pelo peso das casas: 1 = uma cor só, 0 = cores que se anulam. Telhado quase
// neutro (cinza, neve) não tem matiz que o olho leia: pesa C*/NEUTRAL_C até o croma chegar lá. A
// tabela do plano contou cada cor uma vez e com peso cheio; aqui pesa o que aparece na tela.
const VILLA_L = 72;
const VILLA_OVER = 8;
const ROOF_UNITY = 0.75;
const NEUTRAL_C = 10;
/** Fora da regra, com o motivo. Quem resolver o caso tira o tema daqui. */
const VILLA_PENDING: Record<string, { chao?: string; telhado?: string; casa?: boolean }> = {
  capadocia: { chao: 'quem dá o claro é a casa de tufo creme: o chão de barro fica abaixo dela', casa: true },
  inverno: { chao: 'a neve cobre 55 a 85% do chão (snowOn): quem dá o valor é a neve, não a cor da vila' },
};
/** Com `casa`, a mancha clara é a parede: o L* médio dela (pelo peso) tem de passar o do chão por esta folga. */
const HOUSE_OVER = 18;
let villaFailed = 0;
for (const th of THEMES) {
  const pend = VILLA_PENDING[th.id] ?? {};
  // O chão que domina a vila é o de entre as ruas, quando o tema o troca.
  const villa = lab(th.villageGround?.base ?? th.ground[T.Village])[0], grass = lab(th.ground[T.Grass])[0];
  const total = th.houses.reduce((s, h) => s + h.weight, 0);
  let sx = 0, sy = 0, sw = 0;
  for (const h of th.houses) {
    for (const c of h.roofs) {
      const [, a, b] = lab(c);
      const ang = Math.atan2(b, a), w = (h.weight / total / h.roofs.length) * Math.min(1, Math.hypot(a, b) / NEUTRAL_C);
      sx += w * Math.cos(ang);
      sy += w * Math.sin(ang);
      sw += w;
    }
  }
  const unity = sw ? Math.hypot(sx, sy) / sw : 1;
  const groundOk = villa >= VILLA_L && villa >= grass + VILLA_OVER, roofOk = unity >= ROOF_UNITY;
  const notes: string[] = [];
  if (!groundOk) notes.push(pend.chao ? `chão pendente: ${pend.chao}` : '← chão da vila não se destaca');
  if (!roofOk) notes.push(pend.telhado ? `telhado pendente: ${pend.telhado}` : '← telhados sem cor dominante');
  if ((!groundOk && !pend.chao) || (!roofOk && !pend.telhado)) villaFailed++;
  if (pend.casa) {
    const wall = th.houses.reduce((s, h) => s + (h.weight / total) * (h.walls.reduce((t, c) => t + lab(c)[0], 0) / h.walls.length), 0);
    notes.push(`parede L* ${wall.toFixed(0)}`);
    if (wall < villa + HOUSE_OVER) {
      villaFailed++;
      notes.push('← a casa não é o elemento claro');
    }
  }
  // Pendência resolvida tem de sair da lista, senão ela esconde uma regressão futura.
  if ((groundOk && pend.chao) || (roofOk && pend.telhado)) {
    villaFailed++;
    notes.push('← já passa: tire o tema de VILLA_PENDING');
  }
  console.log(`  ${th.id.padEnd(9)} vila L* ${villa.toFixed(0).padStart(3)} (prado ${grass.toFixed(0).padStart(3)})  unidade dos telhados ${unity.toFixed(2)}${notes.length ? '  ' + notes.join('; ') : ''}`);
}
console.log(`Vila: ${THEMES.length} temas, ${villaFailed} fora da regra do Brasil`);

// Noite: prado, mata e plantação precisam continuar distintos, com a luz da noite padrão (`NIGHT_DEEP`, o
// preset `estudo`; a curva de contraste do pós fica de fora, porque a Baixa não a tem). Modelo simples de luz (difusa do
// sol ou do luar mais o céu, em RGB linear) sobre a cor do chão de cada terreno; a menor diferença
// entre os três à noite tem de ficar em pelo menos metade da do dia E acima de um piso absoluto.
// A proporção sozinha deixa passar um tema que já é quase igual de dia (o Inverno tem ΔE ~4 de dia,
// então 2,0 à noite bastaria). O piso é ΔE 2,3 em CIELAB, o limiar da diferença "mal perceptível"
// (JND): abaixo dele o olho não separa os terrenos. É um piso de segurança, não a meta: um contraste
// confortável entre manchas vizinhas fica por volta de 5 (NIGHT_COMFORT, só um aviso). 2,3 é o maior
// valor redondo que os 5 temas passam hoje (Inverno: 2,4 à noite); subir o piso pede mexer nas cores
// do chão do Inverno, o que é decisão de arte (ver o relatório da D41).
const NIGHT_SHARE = 0.5;
const NIGHT_FLOOR = 2.3;
const NIGHT_COMFORT = 5;
const linRgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return [lin(n >> 16), lin((n >> 8) & 255), lin(n & 255)];
};
const labOf = ([r, g, b]: number[]) => {
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
};
let darkFailed = 0;
for (const th of THEMES) {
  const minPair = (sun: string, sunI: number, sky: string, skyI: number) => {
    const s = linRgb(sun), k = linRgb(sky);
    const lit = [T.Grass, T.Forest, T.Field].map((t) => labOf(linRgb(th.ground[t]).map((v, i) => (v * (s[i] * sunI * 0.8 + k[i] * skyI * 0.5) * 1.6) / Math.PI)));
    const d = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    return Math.min(d(lit[0], lit[1]), d(lit[0], lit[2]), d(lit[1], lit[2]));
  };
  const day = minPair(th.sun, th.sunIntensity, th.hemiSky, th.hemiIntensity);
  const night = minPair(NIGHT_LIGHT.sun, NIGHT_LIGHT.sunI * NIGHT_DEEP.moon, NIGHT_LIGHT.hemiSky, NIGHT_LIGHT.hemiI * NIGHT_DEEP.hemi);
  const bad = night < day * NIGHT_SHARE || night < NIGHT_FLOOR;
  if (bad) darkFailed++;
  console.log(`  ${th.id.padEnd(9)} noite: prado, mata e plantação ΔE mín ${night.toFixed(1).padStart(5)} (dia ${day.toFixed(1).padStart(5)}, ${Math.round((night / day) * 100)}%)${bad ? '  ← somem no escuro' : night < NIGHT_COMFORT ? '  (aviso: abaixo de 5, o conforto)' : ''}`);
}
console.log(`Noite: ${THEMES.length} temas, ${darkFailed} com terrenos que se confundem no escuro`);

// Painéis do tema: a tinta sobre a moldura em 7:1 ou mais (WCAG AAA para texto).
const rel = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const r = lin(n >> 16), g = lin((n >> 8) & 255), b = lin(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const x = rel(a), y = rel(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
let frameFailed = 0;
for (const th of THEMES) {
  const { panel, ink } = frameColors(th.ui);
  const c = ratio(panel, ink);
  const bad = c < 7;
  if (bad) frameFailed++;
  console.log(`  ${th.id.padEnd(9)} ${th.ui.frame.padEnd(11)} tinta × painel ${c.toFixed(1)}:1${bad ? '  ← abaixo de 7:1' : ''}`);
}
console.log(`Molduras: ${THEMES.length} temas, ${frameFailed} com contraste abaixo de 7:1`);
let safeFailed = 0;
for (let i = 0; i < SAFE_TERRAIN.length; i++) {
  for (let j = i + 1; j < SAFE_TERRAIN.length; j++) {
    const d = dE(SAFE_TERRAIN[i], SAFE_TERRAIN[j]);
    if (d < 25) safeFailed++;
  }
}
console.log(`Cores seguras: ${SAFE_TERRAIN.length} terrenos, ${safeFailed} pares com ΔE abaixo de 25`);
// Com as cores seguras, nenhuma cor própria do chão da vila pode cobrir a cor da legenda.
for (const th of THEMES) {
  const safe = withSafeColors(th), v = safe.villageGround;
  if (Object.values(safe.seasonLook ?? {}).some((l) => l?.ground)) {
    safeFailed++;
    console.log(`  ${th.id}: a estação (seasonLook) tinge o chão por cima da cor segura`);
  }
  if (safe.floodplain) {
    safeFailed++;
    console.log(`  ${th.id}: a várzea (floodplain) cobre a cor segura do prado`);
  }
  if (Object.keys(safe.seasonLook ?? {}).join() !== Object.keys(th.seasonLook ?? {}).join()) {
    safeFailed++;
    console.log(`  ${th.id}: as cores seguras perderam uma estação própria (seasonLook)`);
  }
  if (v?.yard !== SAFE_TERRAIN[T.Village] || v?.base || v?.path || v?.pave || v?.litter || v?.leaves) {
    safeFailed++;
    console.log(`  ${th.id}: o chão da vila (villageGround) cobre a cor segura`);
  }
}
if (failed || villaFailed || darkFailed || frameFailed || safeFailed) process.exit(1);
