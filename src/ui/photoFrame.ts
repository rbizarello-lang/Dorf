// Moldura da foto (J4.1): um passe-partout na cor do painel do tema, com um fio na cor de destaque e uma legenda
// embaixo (o emblema, o nome da paisagem e a partida). É um dos enfeites que o caderno de campo libera. A foto mantém
// o tamanho: a moldura cobre a beirada da imagem. A conta do desenho (`frameLayout`) é pura e testada em tests/hud-text.ts.

export interface PhotoFrameSpec {
  panel: string;
  ink: string;
  accent: string;
  /** Nome da paisagem, à esquerda. */
  title: string;
  /** Linha menor, à direita ("Clássico · 1.893 pontos"). */
  sub: string;
  /** O emblema do tema (um `<svg>` com traço na `currentColor`). */
  emblem: string;
  /** Família de letras do HUD. */
  font: string;
}

export interface FrameLayout {
  /** A janela por onde a foto aparece. */
  window: { x: number; y: number; w: number; h: number };
  /** Espessura do fio em volta da janela. */
  line: number;
  /** Linha de base da legenda e o tamanho das letras. */
  baseline: number;
  titleSize: number;
  subSize: number;
  /** Margem lateral da legenda (o título começa nela; a linha menor acaba nela, do outro lado). */
  pad: number;
  /** O emblema: um quadrado no meio da faixa de baixo. */
  emblem: { x: number; y: number; size: number };
}

/** As medidas da moldura para uma foto de `w` × `h` pixels: tudo proporcional ao lado menor, em pixels inteiros. */
export function frameLayout(w: number, h: number): FrameLayout {
  const u = Math.max(8, Math.round(Math.min(w, h) * 0.03));
  const bottom = Math.round(u * 3);
  const win = { x: u, y: u, w: w - 2 * u, h: h - u - bottom };
  const size = Math.round(bottom * 0.52);
  const mid = win.y + win.h + bottom / 2;
  return {
    window: win,
    line: Math.max(1, Math.round(u * 0.07)),
    baseline: Math.round(mid + bottom * 0.13),
    titleSize: Math.max(9, Math.round(bottom * 0.36)),
    subSize: Math.max(8, Math.round(bottom * 0.26)),
    pad: u + Math.round(u * 0.5),
    emblem: { x: Math.round(w / 2 - size / 2), y: Math.round(mid - size / 2), size },
  };
}

/** O emblema como imagem: o SVG ganha tamanho e a cor do traço, e vai num data URI (sem arquivo, sem rede). */
function emblemImage(svg: string, color: string, size: number): Promise<HTMLImageElement | null> {
  const src = svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" `).replaceAll('currentColor', color);
  return new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
  });
}

/** Desenha a moldura por cima da foto já copiada em `ctx`. Sem o emblema (imagem que não carregou), a legenda fica só com o texto. */
export async function drawPhotoFrame(ctx: CanvasRenderingContext2D, w: number, h: number, spec: PhotoFrameSpec) {
  const L = frameLayout(w, h), win = L.window;
  ctx.save();
  ctx.fillStyle = spec.panel;
  ctx.fillRect(0, 0, w, win.y);
  ctx.fillRect(0, win.y + win.h, w, h - win.y - win.h);
  ctx.fillRect(0, win.y, win.x, win.h);
  ctx.fillRect(win.x + win.w, win.y, w - win.x - win.w, win.h);
  ctx.strokeStyle = spec.accent;
  ctx.lineWidth = L.line;
  ctx.strokeRect(win.x - L.line / 2, win.y - L.line / 2, win.w + L.line, win.h + L.line);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = spec.ink;
  ctx.font = `800 ${L.titleSize}px ${spec.font}`;
  ctx.textAlign = 'left';
  // A legenda nunca passa por baixo do emblema: cada lado tem até a metade da faixa, menos a folga dele.
  const room = w / 2 - L.pad - L.emblem.size;
  ctx.fillText(spec.title, L.pad, L.baseline, room);
  ctx.font = `600 ${L.subSize}px ${spec.font}`;
  ctx.textAlign = 'right';
  ctx.globalAlpha = 0.78;
  ctx.fillText(spec.sub, w - L.pad, L.baseline, room);
  ctx.globalAlpha = 1;
  const img = await emblemImage(spec.emblem, spec.accent, L.emblem.size);
  if (img) ctx.drawImage(img, L.emblem.x, L.emblem.y, L.emblem.size, L.emblem.size);
  ctx.restore();
}
