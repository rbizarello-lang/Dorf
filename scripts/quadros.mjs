// Amostra do smoke quadro a quadro (docs/propostas/otimizacao/MEDICAO-2027.md). Até 01/01/2027 o smoke lia `window.__stats`, que o
// jogo publica a cada meio segundo: os quadros entre dois retratos não eram vistos, e o que refaz a sombra guardada podia ficar de fora.
// Agora o `World.tick` entrega cada quadro desenhado a `window.__quadro`, se alguém o assina, e aqui se conta à parte, sem depender
// de código do jogo, quantas vezes o canvas do mapa recebeu um desenho: no WebGPU, cada textura nova do `getCurrentTexture`; no
// WebGL2, cada chamada da página que desenha no framebuffer padrão. As duas contagens têm de bater em todo quadro.
//
// `SIMULA` estraga a contagem de propósito, para provar que o smoke acusa: `quadro` não conta o 3º quadro, `sombra` não conta o
// primeiro quadro que refaz a sombra, `cega` não enxerga a sombra refeita em quadro nenhum.

export const SIMULA = process.env.SIMULA ?? '';
const SHADOW_TIMEOUT = Number(process.env.SOMBRA_TIMEOUT ?? 240000);
const MIN_MS = 2000;

// Vai por `addInitScript`, antes do jogo: tudo aqui roda na página.
export const watchFrames = (sim) => {
  let world = null, rec = null, shown = 0, uploads = [], copied = 0;
  const isMap = (canvas) => canvas?.id === 'scene';

  // WebGPU: uma textura nova por quadro apresentado.
  if (window.GPUCanvasContext) {
    const P = GPUCanvasContext.prototype, get = P.getCurrentTexture;
    let last = null;
    P.getCurrentTexture = function () {
      const t = get.call(this);
      if (isMap(this.canvas) && t !== last) {
        last = t;
        shown++;
      }
      return t;
    };
    const Q = GPUQueue.prototype, write = Q.writeBuffer;
    Q.writeBuffer = function (buffer, at, data, offset = 0, size) {
      // Em vetor tipado, deslocamento e tamanho vêm em elementos.
      if (rec && ArrayBuffer.isView(data)) uploads.push([data, (size ?? data.length - offset) * data.BYTES_PER_ELEMENT]);
      return write.apply(this, arguments);
    };
    const E = GPUCommandEncoder.prototype, copy = E.copyBufferToBuffer;
    E.copyBufferToBuffer = function (from, at, to, dst, size) {
      if (rec && from.usage & GPUBufferUsage.VERTEX && to.usage & GPUBufferUsage.VERTEX) copied += size;
      return copy.apply(this, arguments);
    };
  }

  // WebGL2: desenho com o framebuffer padrão ligado. A microtarefa fecha o quadro no fim da chamada da página (um `requestAnimationFrame`).
  const G = WebGL2RenderingContext.prototype, bound = new WeakMap();
  let open = false;
  const bind = G.bindFramebuffer;
  G.bindFramebuffer = function (target, fb) {
    if (target !== this.READ_FRAMEBUFFER) bound.set(this, fb);
    return bind.call(this, target, fb);
  };
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'blitFramebuffer']) {
    const draw = G[name];
    G[name] = function () {
      if (!open && !bound.get(this) && isMap(this.canvas)) {
        open = true;
        shown++;
        queueMicrotask(() => (open = false));
      }
      return draw.apply(this, arguments);
    };
  }
  const sub = G.bufferSubData;
  G.bufferSubData = function (target, at, data, offset = 0, length) {
    if (rec && ArrayBuffer.isView(data)) uploads.push([data, (length || data.length - offset) * data.BYTES_PER_ELEMENT]);
    return sub.apply(this, arguments);
  };

  const subCopy = G.copyBufferSubData;
  G.copyBufferSubData = function (from, to, at, dst, size) {
    if (rec) copied += size;
    return subCopy.apply(this, arguments);
  };

  // Bytes que subiram da CPU à placa para os lotes da vida neste quadro (matrizes, cores, pose, pastejo e a matriz do quadro anterior,
  // se voltar a subir).
  const lifeBytes = (w) => {
    const own = new Set();
    for (const p of w.life.pools.values()) {
      const m = p.mesh;
      own.add(m.instanceMatrix.array);
      for (const name of ['iColor', 'iPose', 'iGraze']) {
        const a = m.geometry.getAttribute(name);
        if (a) own.add(a.array);
      }
      if (m.instanceMatrix.before) own.add(m.instanceMatrix.before.array);
    }
    return uploads.reduce((sum, [data, bytes]) => sum + (own.has(data) ? bytes : 0), 0);
  };

  let dropped = false, seen = 0;
  window.__quadro = (w) => {
    world = w;
    if (!rec) return;
    const s = w.stats();
    const f = { tick: w.ticks, calls: s.calls, triangles: s.triangles, instances: s.instances, shadow: s.shadowDraws, passes: s.shadowPasses - rec.passes, life: lifeBytes(w), copied, shown };
    uploads = [];
    copied = 0;
    rec.passes = s.shadowPasses;
    seen++;
    if (!dropped && ((sim === 'quadro' && seen === 3) || (sim === 'sombra' && f.shadow > 0))) {
      dropped = true;
      return;
    }
    if (sim === 'cega') f.shadow = f.passes = 0;
    shown = 0;
    rec.frames.push(f);
  };

  window.__quadros = {
    // Começar e parar rodam entre dois quadros: as duas contagens cobrem o mesmo intervalo.
    start() {
      if (!world) return false;
      const s = world.stats();
      rec = { frames: [], passes: s.shadowPasses, quality: world.quality };
      uploads = [];
      copied = 0;
      shown = 0;
      return true;
    },
    status: () => ({ n: rec.frames.length, shadow: rec.frames.some((f) => f.shadow > 0), quality: rec.quality }),
    stop() {
      const out = { frames: rec.frames, tail: shown, quality: rec.quality };
      rec = null;
      return out;
    },
  };
};

const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null;
};
const peakOf = (a) => (a.length ? Math.max(...a) : null);
const kb = (frames, k) => Math.round(frames.reduce((a, f) => a + f[k], 0) / frames.length / 102.4) / 10;

// Colhe todos os quadros desenhados de um intervalo: pelo menos `min` quadros e 2 s e, fora da Baixa, um quadro que refez a sombra. Devolve
// o resumo, com os defeitos em `problems`: contagens que não batem, quadro perdido ou sombra que não apareceu.
export async function sample(page, { min = 12, label = 'quadros' } = {}) {
  const problems = [];
  if (!(await page.evaluate(() => window.__quadros.start()))) return { problems: [`${label}: nenhum quadro chegou a window.__quadro`] };
  const t0 = Date.now();
  let st;
  for (;;) {
    await page.waitForTimeout(200);
    st = await page.evaluate(() => window.__quadros.status());
    const ms = Date.now() - t0;
    if (st.n >= min && ms >= MIN_MS && (st.quality === 'low' || st.shadow)) break;
    if (ms > SHADOW_TIMEOUT) break;
  }
  const { frames, tail, quality } = await page.evaluate(() => window.__quadros.stop());
  const counted = frames.length, drawn = frames.reduce((a, f) => a + f.shown, tail);
  const off = frames.filter((f) => f.shown !== 1).length;
  const gaps = frames.reduce((a, f, i) => a + (i ? f.tick - frames[i - 1].tick - 1 : 0), 0);
  if (counted < min) problems.push(`${label}: só ${counted} de ${min} quadros em ${Math.round(SHADOW_TIMEOUT / 1000)} s`);
  if (drawn !== counted || off || tail || gaps) problems.push(`${label}: quadros contados ${counted}, desenhados ${drawn}: ${off} quadro(s) sem exatamente um desenho, ${gaps} fora da sequência`);
  const withShadow = frames.filter((f) => f.shadow > 0), noShadow = frames.filter((f) => !(f.shadow > 0));
  if (quality !== 'low' && !withShadow.length) problems.push(`${label}: nenhum quadro refez a sombra em ${Math.round((Date.now() - t0) / 1000)} s; o pico não foi visto`);
  if (frames.some((f) => f.shadow > 0 !== f.passes > 0)) problems.push(`${label}: passes de sombra e chamadas de sombra do quadro não concordam`);
  if (!counted) return { problems };
  const of = (list, k) => ({ peak: peakOf(list.map((f) => f[k])), median: median(list.map((f) => f[k])) });
  const r = {
    problems, counted, drawn, divergence: drawn - counted, shadowFrames: withShadow.length,
    calls: peakOf(frames.map((f) => f.calls)), triangles: peakOf(frames.map((f) => f.triangles)), instances: peakOf(frames.map((f) => f.instances)),
    life: kb(frames, 'life'), copied: kb(frames, 'copied'),
  };
  // Na Alta há TRAA: sem a cópia da matriz na placa, o vetor de movimento leria uma posição parada no tempo.
  if (quality === 'high' && !r.copied) problems.push(`${label}: a matriz do quadro anterior dos lotes não foi copiada na placa`);
  const pair = (list) => (list.length ? `chamadas ${of(list, 'calls').peak}/${of(list, 'calls').median}, triângulos ${of(list, 'triangles').peak}/${of(list, 'triangles').median}` : 'nenhum');
  console.log(`  ${label}: contados ${counted}, desenhados ${drawn}, divergência ${r.divergence}; ${r.shadowFrames} com sombra; pico/mediana com sombra: ${pair(withShadow)}; sem sombra: ${pair(noShadow)}; vida ${r.life} KB/quadro enviados, ${r.copied} copiados na placa`);
  return r;
}
