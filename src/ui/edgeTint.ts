// As barras do navegador no celular (`?celular=1`) na cor da borda do mapa. O Safari 26 ignora o `theme-color` e pinta as faixas de
// cima e de baixo com o fundo da página ou do elemento fixo que encosta nelas: ficava o rosa da tela de abertura até de noite. O
// Chrome do Android lê o `theme-color`. Os dois recebem a mesma cor, lida do próprio quadro: vale para todo tema, hora e clima.

/** De quanto em quanto tempo a borda é lida (ms): copiar o quadro faz a placa esperar, então é raro e só alguns pixels. */
const EVERY = 4000;
/** Diferença (0 a 255, no canal que mais mudou) que vale trocar a cor: abaixo dela as barras ficariam mudando com as ondas. */
const STEP = 10;
/** Fração da altura do quadro lida em cada borda. */
const EDGE = 0.02;

/** A cor média de pixels RGBA; null se algum ainda não foi desenhado (alfa 0). */
export function meanColor(px: ArrayLike<number>): [number, number, number] | null {
  const sum = [0, 0, 0];
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 255) return null;
    for (let c = 0; c < 3; c++) sum[c] += px[i + c];
  }
  const n = px.length / 4;
  return n ? [Math.round(sum[0] / n), Math.round(sum[1] / n), Math.round(sum[2] / n)] : null;
}

/** A cor nova está longe da que já foi posta? */
export const farFrom = (a: readonly number[], b: readonly number[] | null) => !b || a.some((v, i) => Math.abs(v - b[i]) >= STEP);

/** Devolve a função que o laço chama logo depois de desenhar (o quadro só pode ser lido na mesma tarefa). */
export function edgeTint(canvas: HTMLCanvasElement) {
  const small = document.createElement('canvas');
  small.width = 8;
  small.height = 2;
  const ctx = small.getContext('2d', { willReadFrequently: true });
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  let at = 0, shown: readonly number[] | null = null;
  return (now: number) => {
    if (!ctx || now - at < EVERY) return;
    at = now;
    const { width: w, height: h } = canvas;
    const strip = Math.max(1, Math.round(h * EDGE));
    ctx.drawImage(canvas, 0, 0, w, strip, 0, 0, 8, 1);
    ctx.drawImage(canvas, 0, h - strip, w, strip, 0, 1, 8, 1);
    const color = meanColor(ctx.getImageData(0, 0, 8, 2).data);
    if (!color || !farFrom(color, shown)) return;
    shown = color;
    const css = `rgb(${color.join(' ')})`;
    if (meta) meta.content = css;
    for (const el of [document.documentElement, document.body, canvas]) el.style.backgroundColor = css;
  };
}
