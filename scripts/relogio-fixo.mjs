// Página repetível para comparar capturas: o tempo anda um passo fixo por quadro e o sorteio tem semente, então o mesmo
// jogo desenha a mesma imagem, pixel por pixel, em qualquer rodada na mesma máquina. Sem isto, pétalas, pás de moinho e
// bichos mudavam de lugar de uma captura para a outra e escondiam a diferença que interessa.

/** Milissegundos que cada quadro anda (os quadros por software demoram segundos: passo curto não assentaria a câmera). */
const PASSO = 100;

/** Instala o relógio e o sorteio. Vai no `addInitScript`, antes de qualquer código do jogo. */
export function instala(page) {
  return page.addInitScript((passo) => {
    // Um gerador por função que sorteia (mulberry32, com a semente tirada do nome dela). Com um só, qualquer objeto a mais do three,
    // que sorteia o próprio `uuid`, mudava o lugar de toda a gente do mapa. Pede o build sem minificar, senão o nome não quer dizer nada.
    const geradores = new Map();
    Error.stackTraceLimit = Math.max(Error.stackTraceLimit, 4);
    Math.random = () => {
      const quem = (new Error().stack.split('\n')[2] ?? '').replace(/\(?(https?|about|blob):.*$/, '').replace(/\$\d+/g, '').trim();
      let a = geradores.get(quem);
      if (a === undefined) { a = 2166136261; for (let i = 0; i < quem.length; i++) a = Math.imul(a ^ quem.charCodeAt(i), 16777619); }
      a = (a + 0x6d2b79f5) | 0;
      geradores.set(quem, a);
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    window.__sorteios = geradores;
    // O preparo dos shaders corre em segundo plano, no tempo de verdade, e o quadro em que ele acaba muda a sombra que fica na foto.
    // Sem a compilação paralela e sem ceder a vez, ele cai sempre nos mesmos quadros.
    const ext = WebGL2RenderingContext.prototype.getExtension;
    WebGL2RenderingContext.prototype.getExtension = function (nome) {
      return nome === 'KHR_parallel_shader_compile' ? null : ext.call(this, nome);
    };
    if (window.scheduler?.yield) window.scheduler.yield = () => Promise.resolve();
    const raf = window.requestAnimationFrame.bind(window);
    const relogio = { quadro: 0, alvo: 0 };
    let agora = 0, ultimo = -1;
    performance.now = () => agora;
    window.__relogio = relogio;
    window.requestAnimationFrame = (cb) => {
      const roda = (t) => {
        // No alvo o jogo para, e a foto sai sempre do mesmo quadro: a espera daqui é em tempo de verdade.
        if (t !== ultimo && relogio.quadro >= relogio.alvo) return void raf(roda);
        if (t !== ultimo) { ultimo = t; relogio.quadro++; agora += passo; }
        cb(agora);
      };
      return raf(roda);
    };
  }, PASSO);
}

/** Anda até o quadro pedido e para nele. */
async function ate(page, quadro, prazo) {
  await page.evaluate((n) => { window.__relogio.alvo = n; }, quadro);
  await page.waitForFunction((n) => window.__relogio.quadro >= n, quadro, { timeout: prazo, polling: 200 });
}

/** Anda de bloco em bloco até a cena assentar; devolve o quadro em que parou. */
export async function assenta(page, { bloco = 20, minimo = 40, maximo = 240, prazo = 300_000 } = {}) {
  for (let q = minimo; ; q += bloco) {
    await ate(page, q, prazo);
    const falta = await page.evaluate(() => {
      const motivos = [];
      if (document.getElementById('boot') || !(window.__stats?.calls > 0)) motivos.push('abertura');
      // 'vazio' é só o raio do entorno andando.
      const s = window.__stats?.settling;
      if (s && s !== 'vazio') motivos.push(s);
      const p = window.__pending?.();
      if (p && (p.queue || p.drops)) motivos.push('peças');
      const w = window.__warming?.();
      if (w && (w.mapa || w.pilha)) motivos.push('preparo');
      return motivos;
    });
    if (!falta.length) return q;
    if (q >= maximo) throw new Error(`não assentou em ${q} quadros: ${falta.join(', ')}`);
  }
}
