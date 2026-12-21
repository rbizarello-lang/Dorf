// O quadro de fim de partida (src/ui/quadroFim.ts e a pintura em src/ui/quadroPintura.ts): a chave da URL, o estilo
// de cada tema, as medidas da folha, os filtros em imagens pequenas feitas aqui (Kuwahara, XDoG, paleta, maioria,
// desfoque, papel) e a pintura inteira, que tem de dar o mesmo resultado a cada vez e ficar dentro da paleta.
import { QUADRO_KEY, thousands, composeQuadro, paintQuadro, quadroFinish, quadroForTheme, quadroLayout, quadroOn, quadroPng, type QuadroInfo } from '../src/ui/quadroFim';
import { flatten, fromOklab, blur, scaleFor, kuwahara, cleanInk, majority, newImg, oklab, palette, paper, xdog } from '../src/ui/quadroPintura';
import { THEMES, themeById } from '../src/themes/themes';

let fails = 0;
const ok = (cond: boolean, msg: string) => {
  if (!cond) {
    fails++;
    console.error('FALHOU:', msg);
  }
};
const near = (a: number, b: number, eps = 1e-3) => Math.abs(a - b) <= eps;

// Chave da URL e temas.
{
  ok(QUADRO_KEY === 'quadro', 'chave: o parâmetro da URL é quadro');
  ok(quadroOn(new URLSearchParams('?quadro')) && quadroOn(new URLSearchParams('?x=1&quadro=1')), 'chave: ?quadro liga o quadro, com ou sem valor');
  ok(!quadroOn(new URLSearchParams('')) && !quadroOn(new URLSearchParams('?quadros')), 'chave: sem ?quadro, nada muda');
  ok(quadroFinish(new URLSearchParams('?quadro')) === 'leve' && quadroFinish(new URLSearchParams('?quadro=1')) === 'leve', 'chave: o acabamento leve é o padrão');
  ok(quadroFinish(new URLSearchParams('?quadro=pintura')) === 'pintura', 'chave: ?quadro=pintura volta à pintura forte');
  const ids = THEMES.map((t) => t.id);
  for (const id of ['oriental', 'chamonix']) ok(ids.includes(id) && quadroForTheme(themeById(id)) !== null, `temas: ${id} existe e tem quadro`);
  ok(quadroForTheme(themeById('oriental'))!.style === 'woodblock' && quadroForTheme(themeById('chamonix'))!.style === 'poster', 'temas: Oriente é xilogravura e Alpes é cartaz');
  ok(quadroForTheme(themeById('holanda')) === null && quadroForTheme({}) === null, 'temas: tema sem quadro não mostra o botão');
  ok(quadroForTheme(themeById('oriental')) === quadroForTheme(themeById('oriental')), 'temas: a paleta do tema sai uma vez só');
  // Todo tema que tiver quadro passa pelas mesmas contas, não só os dois primeiros.
  for (const t of THEMES) {
    const l = quadroForTheme(t);
    if (!l) continue;
    ok(l.palette.rgb.length >= 8 && l.palette.rgb.length <= 32, `temas: a paleta de ${t.id} tem de 8 a 32 cores`);
    ok([...l.colors, l.sheet, l.ink, l.accent, l.second].every((c) => /^#[0-9a-f]{6}$/.test(c)), `temas: as cores do quadro de ${t.id} são #rrggbb`);
    ok(l.title.trim().length > 0 && [...l.title].length <= 20, `temas: o título do quadro de ${t.id} tem de 1 a 20 letras`);
    ok(l.water === undefined || (l.style === 'woodblock' && Number.isInteger(l.water) && l.water >= 0 && l.water < l.colors.length), `temas: as cores de água de ${t.id} são do começo da paleta`);
  }
}

// Imagens nas bordas: 1 px, uma linha, uma coluna e toda branca não quebram a pintura nem dão NaN.
{
  for (const [w, h, v] of [[1, 1, 120], [3, 2, 60], [7, 1, 200], [1, 5, 30], [12, 8, 255]] as const) {
    const rgba = new Uint8ClampedArray(w * h * 4).fill(v);
    for (const id of ['oriental', 'chamonix'])
      for (const finish of ['leve', 'pintura'] as const) {
        const out = paintQuadro(rgba, w, h, quadroForTheme(themeById(id))!, undefined, finish);
        ok(out.length === w * h * 4 && out.every((c, i) => Number.isFinite(c) && (i % 4 !== 3 || c === 255)), `bordas: ${id} ${finish} em ${w}×${h} (valor ${v}) sai inteiro e opaco`);
      }
  }
}

// Milhar e medidas da folha.
{
  ok(thousands(0) === '0' && thousands(999) === '999' && thousands(1886) === '1.886' && thousands(1234567) === '1.234.567' && thousands(1885.6) === '1.886', 'milhar: ponto a cada três casas, arredondado');
  const inside = (b: { x: number; y: number; w: number; h: number }, W: number, H: number) => b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H;
  for (const [w, h] of [[1440, 860], [3840, 2160], [1920, 1080], [1180, 640]] as const) {
    for (const style of ['woodblock', 'poster'] as const) {
      for (const n of [5, 8, 20]) {
        const L = quadroLayout(w, h, style, n);
        const tag = `${style} ${w}×${h} ${n} letras`;
        const all = [L.w, L.h, L.art.x, L.art.y, L.art.w, L.art.h, L.rule];
        ok(all.every((v) => Number.isInteger(v) && v >= 0), `folha: medidas inteiras (${tag})`);
        ok(L.art.w === w && L.art.h === h && inside(L.art, L.w, L.h), `folha: a pintura cabe inteira na folha (${tag})`);
        if (style === 'woodblock') {
          const c = L.cartouche!, s = L.seal!;
          ok(inside(c, L.w, L.h) && inside(s, L.w, L.h), `folha: cartela e selo dentro da folha (${tag})`);
          ok(c.x >= L.art.x + L.art.w / 2 && c.x + c.w <= L.art.x + L.art.w, `folha: a cartela fica na metade direita da gravura (${tag})`);
          ok(c.y + c.h <= L.art.y + 0.8 * L.art.h && c.step * n <= 0.75 * h, `folha: título comprido encolhe e a cartela cabe em 3/4 da altura (${tag})`);
          ok(s.y >= c.y + c.h, `folha: o selo fica sob a cartela (${tag})`);
        } else {
          const t = L.topBand!, b = L.bottomBand!;
          ok(inside(t, L.w, L.h) && inside(b, L.w, L.h) && t.y + t.h <= L.art.y && b.y >= L.art.y + L.art.h, `folha: faixas acima e abaixo da pintura (${tag})`);
        }
      }
    }
  }
  const a = quadroLayout(1440, 860, 'poster', 5), b = quadroLayout(2880, 1720, 'poster', 5);
  ok(near(b.w / a.w, 2, 0.01) && near(b.h / a.h, 2, 0.01), 'folha: as medidas acompanham o tamanho da foto');
}

// Cor: OKLab vai e volta; a paleta acha a cor mais perto.
{
  let worst = 0;
  for (const [r, g, b] of [[0, 0, 0], [1, 1, 1], [0.2, 0.5, 0.9], [0.9, 0.1, 0.3], [0.5, 0.5, 0.5]] as const) {
    const [L, A, B] = oklab(r, g, b);
    const back = fromOklab(L, A, B);
    worst = Math.max(worst, Math.abs(back[0] - r), Math.abs(back[1] - g), Math.abs(back[2] - b));
  }
  ok(worst < 2e-3, `cor: OKLab vai e volta (erro ${worst.toFixed(5)})`);
  ok(near(oklab(1, 1, 1)[0], 1, 2e-3) && near(oklab(0, 0, 0)[0], 0), 'cor: branco tem claridade 1 e preto 0');
  const pal = palette(['#000000', '#ffffff', '#ff0000']);
  const img = newImg(3, 1);
  [[0.1, 0.1, 0.1], [0.95, 0.9, 0.92], [0.8, 0.1, 0.05]].forEach(([r, g, b], i) => {
    img.r[i] = r!;
    img.g[i] = g!;
    img.b[i] = b!;
  });
  const ch = flatten(img, pal, 1.4);
  ok(ch.idx[0] === 0 && ch.idx[1] === 1 && ch.idx[2] === 2, 'cor: cinza escuro vai para o preto, quase branco para o branco, vermelho para o vermelho');
  ok(ch.img.r[2] === 1 && ch.img.g[2] === 0, 'cor: o pixel chapado leva a cor exata da paleta');
}

// Filtros em imagens pequenas.
{
  const w = 40, h = 30;
  // Metade esquerda escura, direita clara, com ruído: o Kuwahara alisa os lados e guarda a borda.
  const img = newImg(w, h);
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32 - 0.5) * 0.16;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = (x < w / 2 ? 0.2 : 0.8) + rnd();
      const i = y * w + x;
      img.r[i] = img.g[i] = img.b[i] = v;
    }
  const k = kuwahara(img, 3);
  const sd = (src: Float32Array, x0: number, x1: number) => {
    let s = 0, s2 = 0, n = 0;
    for (let y = 4; y < h - 4; y++)
      for (let x = x0; x < x1; x++) {
        const v = src[y * w + x]!;
        s += v;
        s2 += v * v;
        n++;
      }
    return Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2));
  };
  ok(sd(k.r, 3, 16) < sd(img.r, 3, 16) / 2, 'kuwahara: o lado liso fica pelo menos duas vezes mais liso');
  ok(k.r[15 * w + 18]! < 0.35 && k.r[15 * w + 21]! > 0.65, 'kuwahara: a borda entre o escuro e o claro continua nítida');
  // XDoG: a borda vira traço (perto de 0) e o miolo fica claro (perto de 1).
  const lum = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) lum[y * w + x] = x < w / 2 ? 0.2 : 0.8;
  const ink = xdog(lum, w, h, 1);
  let edgeMin = 1;
  for (let x = 17; x <= 22; x++) edgeMin = Math.min(edgeMin, ink[15 * w + x]!);
  ok(edgeMin < 0.5 && ink[15 * w + 5]! > 0.9 && ink[15 * w + 35]! > 0.9, 'xdog: traço na borda, papel limpo no miolo');
  ok(ink.every((v) => v >= 0 && v <= 1), 'xdog: valores entre 0 e 1');
  // Limpar o traço: um ponto solto some, uma linha longa fica.
  const tr = new Float32Array(w * h).fill(1);
  tr[5 * w + 5] = 0;
  for (let x = 2; x < 38; x++) tr[20 * w + x] = 0;
  const lim = cleanInk(tr, w, h, 10);
  ok(lim[5 * w + 5]! === 1 && lim[20 * w + 10]! < 0.5, 'traço: tira o ponto solto e guarda a linha');
  // Maioria: um pixel solto vira a cor da volta, a borda reta fica onde está.
  const idx = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) idx[y * w + x] = x < 20 ? 0 : 1;
  idx[10 * w + 5] = 2;
  for (const r of [1, 2, 3]) {
    const m = majority(idx, w, h, 3, r);
    ok(m[10 * w + 5] === 0 && m[10 * w + 19] === 0 && m[10 * w + 20] === 1 && !m.includes(2), `maioria raio ${r}: o pixel solto some e a borda fica`);
  }
  // Desfoque: guarda a média, nos dois caminhos (gaussiana e caixas).
  for (const sigma of [0.8, 1.8, 5]) {
    const src = new Float32Array(w * h);
    for (let i = 0; i < src.length; i++) src[i] = (i * 37) % 11 / 10;
    const d = blur(src, w, h, sigma);
    const m0 = src.reduce((a, b) => a + b, 0) / src.length, m1 = d.reduce((a, b) => a + b, 0) / d.length;
    ok(near(m0, m1, 0.02), `desfoque σ=${sigma}: a média fica (${m0.toFixed(3)} → ${m1.toFixed(3)})`);
    ok(d[15 * w + 20]! >= Math.min(...src) && d[15 * w + 20]! <= Math.max(...src), `desfoque σ=${sigma}: sem valor fora da faixa`);
  }
  // Papel: o mesmo grão para a mesma semente, outro para outra, perto de 1.
  const p1 = paper(64, 48, 40, 0.04, 0.12), p2 = paper(64, 48, 40, 0.04, 0.12), p3 = paper(64, 48, 41, 0.04, 0.12);
  ok(p1.every((v, i) => v === p2[i]) && p1.some((v, i) => v !== p3[i]), 'papel: a mesma semente dá o mesmo papel');
  ok(p1.every((v) => v > 0.8 && v <= 1.05), 'papel: o grão só escurece de leve');
  ok(scaleFor(1440) === 1 && near(scaleFor(3840), 3840 / 1440), 'escala: 1 em 1440 px');
}

// A pintura inteira: mesma entrada, mesma saída; tamanho certo; opaca.
{
  const w = 96, h = 64, rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, island = (x - 48) ** 2 + (y - 36) ** 2 < 500;
      rgba[i] = island ? 110 + (x % 7) * 6 : 60;
      rgba[i + 1] = island ? 150 - (y % 5) * 5 : 110;
      rgba[i + 2] = island ? 70 : 170;
      rgba[i + 3] = 255;
    }
  for (const id of ['oriental', 'chamonix']) {
    const look = quadroForTheme(themeById(id))!;
    const a = paintQuadro(rgba, w, h, look, undefined, 'pintura'), b = paintQuadro(rgba, w, h, look, undefined, 'pintura');
    ok(a.length === w * h * 4, `pintura ${id}: o tamanho não muda`);
    ok(a.every((v, i) => v === b[i]), `pintura ${id}: mesma foto, mesmo quadro`);
    let opaque = true, diff = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] !== 255) opaque = false;
      diff += Math.abs(a[i]! - rgba[i]!);
    }
    ok(opaque, `pintura ${id}: opaca`);
    ok(diff / (w * h) > 3, `pintura ${id}: a pintura muda a foto`);
    const grain = new Float32Array(w * h).fill(1);
    const c = paintQuadro(rgba, w, h, look, grain, 'pintura');
    ok(c.some((v, i) => v !== a[i]), `pintura ${id}: o papel dado por quem chama é o que vai sob a pintura`);
  }
}

// O lugar decide a paleta (na pintura forte, `?quadro=pintura`): telhado de ardósia (azul-acinzentado e escuro) fica telhado na xilogravura, e água
// turquesa fica água. Antes, pela cor mais perto, o telhado caía no azul do mar e a vila virava mar. E no cartaz
// a grade clara do entorno não ganha traço: o fio fino some no céu, a mata escura continua terra.
{
  const W = 48, H = 48;
  const block = (c: readonly [number, number, number]) => {
    const rgba = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) rgba.set([c[0], c[1], c[2], 255], i * 4);
    return rgba;
  };
  const mean = (out: Uint8ClampedArray) => {
    const m = [0, 0, 0];
    // Só o miolo, longe da borda.
    for (let y = 16; y < 32; y++) for (let x = 16; x < 32; x++) for (let k = 0; k < 3; k++) m[k]! += out[(y * W + x) * 4 + k]! / 256;
    return m as [number, number, number];
  };
  const d = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
  const ori = quadroForTheme(themeById('oriental'))!, nW = ori.water ?? 0;
  const nearestIdx = (c: readonly number[]) => ori.colors.map((h) => d(c, [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)])).reduce((bi, v, i, a) => (v < a[bi]! ? i : bi), 0);
  const roof = mean(paintQuadro(block([83, 97, 105]), W, H, ori, undefined, 'pintura'));
  ok(nearestIdx(roof) >= nW, 'lugar: telhado de ardósia não vira água na xilogravura');
  const sea = mean(paintQuadro(block([60, 170, 190]), W, H, ori, undefined, 'pintura'));
  ok(nearestIdx(sea) < nW, 'lugar: água turquesa fica água na xilogravura');
  const alp = quadroForTheme(themeById('chamonix'))!;
  // Entorno claro com um fio cinza no meio (a grade): o fio quase some no cartaz.
  const grid = block([236, 234, 228]);
  for (let y = 0; y < H; y++) for (let x = 23; x < 25; x++) grid.set([170, 170, 168, 255], (y * W + x) * 4);
  const pg = paintQuadro(grid, W, H, alp, undefined, 'pintura');
  const lumAt = (o: Uint8ClampedArray, x: number, y: number) => 0.2126 * o[(y * W + x) * 4]! + 0.7152 * o[(y * W + x) * 4 + 1]! + 0.0722 * o[(y * W + x) * 4 + 2]!;
  let line = 0, side = 0;
  for (let y = 16; y < 32; y++) {
    line += lumAt(pg, 24, y) / 16;
    side += lumAt(pg, 12, y) / 16;
  }
  ok(side - line < 40, `lugar: o fio da grade não vira traço no cartaz (diferença ${Math.round(side - line)})`);
  // A mata escura (verde-negro, pouca cor) segue terra: não clareia para o céu.
  const forest = mean(paintQuadro(block([30, 52, 38]), W, H, alp, undefined, 'pintura'));
  ok(0.2126 * forest[0] + 0.7152 * forest[1] + 0.0722 * forest[2] < 110, 'lugar: a mata escura não vira céu no cartaz');
}

// Acabamento leve (o padrão): a foto fica nítida. O detalhe de 1 px (a janela, a borda do telhado) guarda o contraste,
// a claridade de cada pixel quase não muda e só a cor puxa para a paleta; a mesma foto dá o mesmo quadro.
{
  const W = 40, H = 40, rgba = new Uint8ClampedArray(W * H * 4);
  // Xadrez de 1 px no miolo (telhado de barro e mata escura, com cor: longe do branco do entorno do cartaz).
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) rgba.set((x + y) % 2 ? [190, 140, 90, 255] : [60, 72, 40, 255], (y * W + x) * 4);
  const lum = (o: ArrayLike<number>, i: number) => 0.2126 * o[i * 4]! + 0.7152 * o[i * 4 + 1]! + 0.0722 * o[i * 4 + 2]!;
  for (const id of ['oriental', 'chamonix']) {
    const look = quadroForTheme(themeById(id))!, grain = new Float32Array(W * H).fill(1);
    const leve = paintQuadro(rgba, W, H, look, grain), forte = paintQuadro(rgba, W, H, look, grain, 'pintura');
    const again = paintQuadro(rgba, W, H, look, grain);
    ok(leve.every((v, i) => v === again[i]), `leve ${id}: mesma foto, mesmo quadro`);
    let cin = 0, cl = 0, cf = 0, dl = 0, n = 0;
    for (let y = 12; y < 28; y++)
      for (let x = 12; x < 27; x++) {
        const i = y * W + x;
        cin += Math.abs(lum(rgba, i) - lum(rgba, i + 1));
        cl += Math.abs(lum(leve, i) - lum(leve, i + 1));
        cf += Math.abs(lum(forte, i) - lum(forte, i + 1));
        dl += Math.abs(lum(leve, i) - lum(rgba, i));
        n++;
      }
    ok(cl > 0.75 * cin, `leve ${id}: o detalhe de 1 px guarda o contraste (${Math.round((100 * cl) / cin)}% da foto)`);
    ok(Math.abs(cl - cin) < Math.abs(cf - cin), `leve ${id}: mais perto da foto que a pintura forte (${Math.round(cin)} → ${Math.round(cl)} × ${Math.round(cf)})`);
    ok(dl / n < 18, `leve ${id}: a claridade quase não muda (${(dl / n).toFixed(1)} em 255)`);
    ok(leve.some((v, i) => v !== rgba[i]), `leve ${id}: o tom do lugar muda a cor`);
  }
}

// A folha montada, com um canvas de mentira que guarda o que foi escrito (o Node não tem canvas): o tamanho da
// folha, a pintura posta na janela e a escrita do tema. E o PNG do jogo, com um `document` de mentira.
{
  interface Writing { text: string; font: string }
  const surfaces: Surface[] = [];
  class Surface {
    width: number;
    height: number;
    writing: Writing[] = [];
    drawn: { x: number; y: number; w: number; h: number }[] = [];
    constructor(w: number, h: number) {
      this.width = w;
      this.height = h;
      surfaces.push(this);
    }
    getContext() {
      const t = this;
      const makeData = (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(128) });
      return {
        font: '',
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        textAlign: '',
        textBaseline: '',
        drawImage(img: { width: number; height: number }, x: number, y: number) {
          t.drawn.push({ x, y, w: img.width, h: img.height });
        },
        getImageData: (_x: number, _y: number, w: number, h: number) => makeData(w, h),
        createImageData: (w: number, h: number) => makeData(w, h),
        putImageData() {},
        fillRect() {},
        strokeRect() {},
        fillText(this: { font: string }, text: string) {
          t.writing.push({ text, font: this.font });
        },
      } as unknown as CanvasRenderingContext2D;
    }
    toBlob(cb: (b: Blob | null) => void) {
      cb(new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }));
    }
  }
  const photo = { width: 144, height: 86 } as unknown as CanvasImageSource & { width: number; height: number };
  const info: QuadroInfo = { score: 1886, line: 'Clássico · Era III · 46 peças' };
  for (const id of ['oriental', 'chamonix']) {
    surfaces.length = 0;
    const look = quadroForTheme(themeById(id))!;
    const out = composeQuadro(photo, info, look, (w, h) => new Surface(w, h));
    const L = quadroLayout(144, 86, look.style, [...look.title].length);
    ok(out.width === L.w && out.height === L.h, `folha ${id}: o canvas tem o tamanho da folha`);
    ok(out.drawn.some((p) => p.x === L.art.x && p.y === L.art.y && p.w === 144 && p.h === 86), `folha ${id}: a pintura vai na janela`);
    const allText = out.writing.map((e) => e.text).join('|');
    ok(allText.includes('1.886'), `folha ${id}: a pontuação vai escrita com ponto de milhar`);
    if (look.style === 'woodblock') ok(out.writing.filter((e) => e.text.length === 1).map((e) => e.text).join('') === 'TERRAÇOS', 'folha oriental: o título desce letra por letra na cartela');
    else ok(allText.includes('ALPES') && allText.includes('RETALHOS · VALE, ALPE E VIADUTO') && allText.includes(info.line), 'folha chamonix: título, lema e a linha da partida');
  }
  const g = globalThis as { document?: unknown };
  g.document = { createElement: () => new Surface(0, 0) };
  const png = await quadroPng(photo, info, quadroForTheme(themeById('chamonix'))!);
  delete g.document;
  ok(png.type === 'image/png' && png.size > 0, 'png: o jogo recebe o quadro em PNG');
}

if (fails) {
  console.error(`${fails} falha(s) em quadro-fim`);
  process.exit(1);
}
console.log('quadro-fim ok');
