// Gradação por tabela de cor 3D gerada em código, sem arquivo de arte (direção de arte, A1; pacote `?arte=lut`).
// Os números de uma gradação (`LutSpec`, o `Theme.art.lut`) viram uma função f(r, g, b) em sRGB, e `lutTable` grava a tabela de 33³
// que o pós lê depois da conversão para sRGB (`post.ts`). Função pura: o mesmo tema dá sempre a mesma tabela.

/** Gradação de colorista em números: o que um editor de foto faz numa captura, na ordem em que ele faz. */
export interface LutSpec {
  /** Contraste em S em volta de `pivot` (0 = nenhum; 0,3 = forte). */
  contrast?: number;
  pivot?: number;
  /** Levanta o preto (0 a 0,1) e baixa o branco (0 a 0,1): o "fade" de filme. */
  lift?: number;
  gain?: number;
  /** Cor puxada nas sombras e nos realces (sRGB hex) e quanto (0 a 1): o "split toning". */
  shadow?: string;
  shadowK?: number;
  light?: string;
  lightK?: number;
  /** Saturação geral e a dos verdes (folhagem), à parte: segura o verde-limão sem tirar a cor do telhado. */
  sat?: number;
  greenSat?: number;
  /** Gira o matiz dos verdes em graus (negativo = para o amarelo e o oliva). */
  greenHue?: number;
  /** Meios-tons: expoente sobre o valor (abaixo de 1 clareia o meio sem mexer no preto nem no branco). */
  mid?: number;
  /** Quanto os azuis e cianos (matiz 170° a 260°: mar, céu, gelo) ficam fora da gradação (0 = entram inteiros, 1 = ficam como estão). */
  keepBlue?: number;
}

/** Lado da tabela: 33 amostras por canal, o padrão dos .cube de editor de foto (RGBA8, 144 KB). */
export const LUT_N = 33;

const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function rgb2hsv(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 1e-6) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, mx > 0 ? d / mx : 0, mx];
}
function hsv2rgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m];
}

/** A função da gradação (entrada e saída em sRGB 0 a 1). */
export function lutFn(s: LutSpec): (r: number, g: number, b: number) => [number, number, number] {
  const sh = hex(s.shadow ?? '#808080'), li = hex(s.light ?? '#808080');
  const pivot = s.pivot ?? 0.45, con = s.contrast ?? 0, lift = s.lift ?? 0, gain = s.gain ?? 0;
  return (r, g, b) => {
    let [h, sa, v] = rgb2hsv(r, g, b);
    const h0 = h, s0 = sa, v0 = v;
    // Verdes (matiz 70° a 160°): saturação e matiz à parte.
    const green = sm(55, 85, h) * (1 - sm(150, 175, h));
    sa *= (s.sat ?? 1) * (1 + ((s.greenSat ?? 1) - 1) * green);
    h = (h + (s.greenHue ?? 0) * green + 360) % 360;
    if (s.mid) v = Math.pow(v, s.mid);
    const [R, G, B] = hsv2rgb(h, Math.min(1, sa), v);
    const l = 0.2126 * R + 0.7152 * G + 0.0722 * B;
    // Split toning: soma a diferença da cor neutra, pesada pela zona (sombra ou realce); o brilho fica.
    const ws = (s.shadowK ?? 0) * (1 - sm(0.05, 0.55, l)), wl = (s.lightK ?? 0) * sm(0.45, 0.95, l);
    const out = [R, G, B].map((c, i) => c + (sh[i] - 0.5) * ws + (li[i] - 0.5) * wl);
    const graded = out.map((c) => {
      // Contraste em S em volta do pivô, depois o fade (preto levantado, branco baixado).
      const d = c - pivot, k = con * (1 - Math.min(1, Math.abs(d) / Math.max(pivot, 1 - pivot)));
      return lift + (c + d * k) * (1 - lift - gain);
    });
    // O mar e o céu ficam de fora na medida de `keepBlue` (só onde há cor: o cinza e o branco entram inteiros).
    const blue = (s.keepBlue ?? 0) * sm(160, 185, h0) * (1 - sm(250, 270, h0)) * sm(0.08, 0.2, s0);
    const orig = hsv2rgb(h0, s0, v0);
    return graded.map((c, i) => Math.min(1, Math.max(0, c + (orig[i] - c) * blue))) as [number, number, number];
  };
}

/** A tabela de `LUT_N`³ em RGBA8 (r anda mais rápido, como no .cube), pronta para a textura 3D do pós. */
export function lutTable(s: LutSpec, out = new Uint8Array(LUT_N * LUT_N * LUT_N * 4)): Uint8Array {
  const f = lutFn(s), n = LUT_N, k = 1 / (n - 1);
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
    const o = f(r * k, g * k, b * k), i = ((b * n + g) * n + r) * 4;
    for (let c = 0; c < 3; c++) out[i + c] = Math.round(o[c] * 255);
    out[i + 3] = 255;
  }
  return out;
}
