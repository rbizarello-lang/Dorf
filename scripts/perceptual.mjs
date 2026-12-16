// Comparação por percepção entre duas capturas (usada por scripts/compare.mjs e por tests/perceptual.ts).
// Módulo puro: sem dependências e sem DOM; recebe imagens { width, height, data } com data RGBA (Uint8Array ou Uint8ClampedArray).
//
// Por que existe: a diferença por pixel reprova o tremor de 1 px do TRAA (mesma imagem deslocada 1 px: 15,9% dos pixels
// acima do limiar 12) e aprova uma mudança global de cor (saturação +6%: 0%). Aqui o que conta é a estrutura numa
// versão reduzida (média de blocos 4×4, que absorve o tremor) e a cor global (croma e claro médios, que o tremor não muda).
//
// Escolhas:
//  - SSIM gaussiano (sigma 1,5, janela 11, K1 = 0,01, K2 = 0,03, L = 255), só na região onde a janela cabe inteira,
//    sobre a luma Rec. 709 dos valores sRGB (0 a 255). A luma basta para estrutura; a cor fica por conta do ΔE e da croma.
//  - ΔE2000 (CIEDE2000, kL = kC = kH = 1) por pixel da versão reduzida, sRGB D65 → XYZ → Lab (branco D65 2°).
//  - Croma média C* = hypot(a*, b*) e claro médio L* de cada imagem, na versão reduzida.
//
// Calibração (capturas 1440×860 de docs/screens/, Chromium sem GPU; transformações: deslocamento horizontal de 1 px com a
// borda repetida; saturação = escalar a distância de cada canal à luma por 1,03 ou 1,06; claro = +2 L* no CIELAB):
//   captura    desloc. 1 px (SSIM/4 · ΔE médio · ΔE p99)   croma +3% / +6% (variação medida)   +2 L* (ΔE médio · claro)
//   holanda    0,986 · 0,63 · 7,2                           +2,3% / +5,1%                       1,45 · +2,05
//   egito      0,986 · 0,57 · 6,3                           +2,7% / +5,8%                       1,45 · +2,04
//   noite      0,986 · 0,59 · 7,9                           +2,8% / +5,3%                       1,68 · +2,05
//   close      0,983 · 0,75 · 8,6                           +2,3% / +5,8%                       1,69 · +1,98
//   vale       0,986 · 0,73 · 8,1                           +3,2% / +6,1%                       1,59 · +2,03
//   viking     0,987 · 0,59 · 7,0                           +1,6% / +3,6%  (pouca cor)          1,53 · +2,08
//   mobile     0,983 · 0,65 · 9,2                           +2,9% / +6,0%                       1,72 · +1,98
// O deslocamento não muda croma nem claro (0,0%); a saturação +6% dá SSIM/4 1,000 e ΔE médio abaixo de 0,8, ou seja,
// só a croma média a vê. Sem a redução, o deslocamento de 1 px dá SSIM 0,93 (por isso se reduz). Limite conhecido: docs/screens/stress.png
// (partículas de 1 a 2 px por toda a imagem) deslocada 1 px dá SSIM/4 0,969 e ΔE médio 1,85, e reprova; cena assim é ruído de verdade.
// As tolerâncias abaixo ficam entre o pior deslocamento de 1 px (SSIM/4 ≥ 0,983, ΔE p99 ≤ 9,2; a sintética de tests/perceptual.ts chega a 11,9) e a mudança mínima que se quer ver
// (croma +1,6% a +3%, claro +2 L*). Custo: uns 0,4 s por par de 1440×860.

/** Tolerâncias padrão do veredito (ver a calibração no cabeçalho). */
export const TOLERANCIAS = {
  ssimMin: 0.97,       // SSIM na versão reduzida: abaixo disso a estrutura mudou
  deltaEMedioMax: 1.5, // ΔE2000 médio por pixel
  deltaEP99Max: 15,    // ΔE2000 do percentil 99: poucos pixels podem mudar muito (luz, partícula), muitos não
  croma: 0.012,        // |Δcroma média| / croma média de A
  claroMax: 0.8,       // |ΔL* médio|
};


/** Média de blocos fator×fator (descarta a sobra da borda). Devolve { width, height, data } RGBA em Float32. */
export function reduz(img, fator = 4) {
  const w = Math.floor(img.width / fator), h = Math.floor(img.height / fator);
  const out = new Float32Array(w * h * 4), n = fator * fator;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < fator; dy++) for (let dx = 0; dx < fator; dx++) {
      const i = ((y * fator + dy) * img.width + x * fator + dx) * 4;
      r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2];
    }
    const o = (y * w + x) * 4;
    out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
  }
  return { width: w, height: h, data: out };
}

function luma(img) {
  const n = img.width * img.height, l = new Float64Array(n);
  for (let i = 0; i < n; i++) l[i] = 0.2126 * img.data[i * 4] + 0.7152 * img.data[i * 4 + 1] + 0.0722 * img.data[i * 4 + 2];
  return l;
}

function gauss(tam = 11, sigma = 1.5) {
  const k = new Float64Array(tam), c = (tam - 1) / 2;
  let s = 0;
  for (let i = 0; i < tam; i++) { k[i] = Math.exp(-((i - c) ** 2) / (2 * sigma * sigma)); s += k[i]; }
  for (let i = 0; i < tam; i++) k[i] /= s;
  return k;
}

// Convolução separável, só onde a janela cabe (região "válida").
function filtra(a, w, h, k) {
  const t = k.length, vw = w - t + 1, vh = h - t + 1;
  const tmp = new Float64Array(vw * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < vw; x++) {
    let s = 0;
    for (let i = 0; i < t; i++) s += a[y * w + x + i] * k[i];
    tmp[y * vw + x] = s;
  }
  const out = new Float64Array(vw * vh);
  for (let y = 0; y < vh; y++) for (let x = 0; x < vw; x++) {
    let s = 0;
    for (let i = 0; i < t; i++) s += tmp[(y + i) * vw + x] * k[i];
    out[y * vw + x] = s;
  }
  return out;
}

/** SSIM médio (gaussiano 11, sigma 1,5, K1 0,01, K2 0,03) sobre a luma. 1 = idêntico. */
export function ssim(A, B) {
  const w = A.width, h = A.height, k = gauss();
  if (w < k.length || h < k.length) throw new Error('imagem pequena demais para o SSIM');
  const a = luma(A), b = luma(B), n = w * h;
  const aa = new Float64Array(n), bb = new Float64Array(n), ab = new Float64Array(n);
  for (let i = 0; i < n; i++) { aa[i] = a[i] * a[i]; bb[i] = b[i] * b[i]; ab[i] = a[i] * b[i]; }
  const ma = filtra(a, w, h, k), mb = filtra(b, w, h, k), saa = filtra(aa, w, h, k), sbb = filtra(bb, w, h, k), sab = filtra(ab, w, h, k);
  const c1 = (0.01 * 255) ** 2, c2 = (0.03 * 255) ** 2;
  let soma = 0;
  for (let i = 0; i < ma.length; i++) {
    const va = saa[i] - ma[i] * ma[i], vb = sbb[i] - mb[i] * mb[i], cov = sab[i] - ma[i] * mb[i];
    soma += ((2 * ma[i] * mb[i] + c1) * (2 * cov + c2)) / ((ma[i] * ma[i] + mb[i] * mb[i] + c1) * (va + vb + c2));
  }
  return soma / ma.length;
}

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);

/** sRGB (0 a 255) → CIELAB D65. */
export function rgbParaLab(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b);
  const x = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047;
  const y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B;
  const z = (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883;
  const fx = f(x), fy = f(y), fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** CIEDE2000 entre dois Lab (Sharma, Wu e Dalal, 2005). */
export function deltaE2000(l1, l2) {
  const [L1, a1, b1] = l1, [L2, a2, b2] = l2, rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const ap1 = (1 + G) * a1, ap2 = (1 + G) * a2;
  const Cp1 = Math.hypot(ap1, b1), Cp2 = Math.hypot(ap2, b2);
  const hp = (b, a) => (b === 0 && a === 0 ? 0 : ((Math.atan2(b, a) / rad) + 360) % 360);
  const hp1 = hp(b1, ap1), hp2 = hp(b2, ap2);
  const dL = L2 - L1, dC = Cp2 - Cp1;
  let dh = 0;
  if (Cp1 * Cp2 !== 0) {
    dh = hp2 - hp1;
    if (dh > 180) dh -= 360; else if (dh < -180) dh += 360;
  }
  const dH = 2 * Math.sqrt(Cp1 * Cp2) * Math.sin((dh / 2) * rad);
  const Lm = (L1 + L2) / 2, Cpm = (Cp1 + Cp2) / 2;
  let hm = hp1 + hp2;
  if (Cp1 * Cp2 !== 0) {
    if (Math.abs(hp1 - hp2) <= 180) hm /= 2; else hm = hm < 360 ? (hm + 360) / 2 : (hm - 360) / 2;
  }
  const T = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hm - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cpm ** 7 / (Cpm ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2);
  const Sc = 1 + 0.045 * Cpm, Sh = 1 + 0.015 * Cpm * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;
  return Math.sqrt((dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + Rt * (dC / Sc) * (dH / Sh));
}

/** Métricas por percepção entre duas imagens do mesmo tamanho. */
export function metricas(A, B, fator = 4) {
  if (A.width !== B.width || A.height !== B.height) throw new Error('tamanhos diferentes');
  const ra = reduz(A, fator), rb = reduz(B, fator), n = ra.width * ra.height;
  const de = new Float64Array(n);
  let somaDe = 0, cA = 0, cB = 0, lA = 0, lB = 0;
  for (let i = 0; i < n; i++) {
    const la = rgbParaLab(ra.data[i * 4], ra.data[i * 4 + 1], ra.data[i * 4 + 2]);
    const lb = rgbParaLab(rb.data[i * 4], rb.data[i * 4 + 1], rb.data[i * 4 + 2]);
    de[i] = deltaE2000(la, lb);
    somaDe += de[i];
    cA += Math.hypot(la[1], la[2]); cB += Math.hypot(lb[1], lb[2]);
    lA += la[0]; lB += lb[0];
  }
  const ord = Float64Array.from(de).sort();
  cA /= n; cB /= n; lA /= n; lB /= n;
  return {
    ssimReduzido: ssim(ra, rb),
    ssimCheio: ssim(A, B),
    deltaEMedio: somaDe / n,
    deltaEP99: ord[Math.min(n - 1, Math.floor(n * 0.99))],
    cromaA: cA, cromaB: cB, variacaoCroma: cA > 0 ? (cB - cA) / cA : 0,
    claroA: lA, claroB: lB, variacaoClaro: lB - lA,
  };
}

/** Veredito em português: { ok, motivos }. */
export function veredito(m, tol = TOLERANCIAS) {
  const motivos = [];
  if (m.ssimReduzido < tol.ssimMin) motivos.push(`estrutura mudou (SSIM ${m.ssimReduzido.toFixed(4)} < ${tol.ssimMin})`);
  if (m.deltaEMedio > tol.deltaEMedioMax) motivos.push(`cor mudou (ΔE médio ${m.deltaEMedio.toFixed(2)} > ${tol.deltaEMedioMax})`);
  if (m.deltaEP99 > tol.deltaEP99Max) motivos.push(`regiões mudaram muito (ΔE p99 ${m.deltaEP99.toFixed(2)} > ${tol.deltaEP99Max})`);
  if (Math.abs(m.variacaoCroma) > tol.croma) motivos.push(`croma global mudou ${(m.variacaoCroma * 100).toFixed(1)}% (limite ${(tol.croma * 100).toFixed(1)}%)`);
  if (Math.abs(m.variacaoClaro) > tol.claroMax) motivos.push(`claro global mudou ${m.variacaoClaro.toFixed(2)} L* (limite ${tol.claroMax})`);
  return { ok: motivos.length === 0, motivos };
}


/** Critérios do `npm run compare` (variável `CRITERIO`); o primeiro é o padrão. */
export const CRITERIOS = ['percepcao', 'pixel', 'ambos'];

/** Se a captura passa: cada medida só reprova quando o critério a inclui (`percepcao` deixa a conta de pixels só como informação). */
export function aprova(criterio, okPixel, okPercepcao) {
  return (criterio === 'percepcao' || okPixel) && (criterio === 'pixel' || okPercepcao);
}
