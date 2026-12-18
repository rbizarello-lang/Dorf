import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

const MIN_FRAMES = 5; // O LOD das árvores pode esperar até CLOSE_EVERY (4) quadros para trocar.
const MIN_STATS_SAMPLES = 2; // Cada atualização de __stats pode cobrir vários quadros.

export function canCapture(ready) {
  return ['estavel', 'cronometrada', 'limitado'].includes(ready.status);
}

function observe(page, nextFrame) {
  return page.evaluate(async (nextFrame) => {
    // O rAF dá a cadência de amostragem. Só o contador do jogo prova que houve desenho.
    if (nextFrame) await new Promise(requestAnimationFrame);
    const boot = Boolean(document.getElementById('boot'));
    const unavailable = Boolean(document.getElementById('no-gl'));
    if (window.__visualState) return { ...window.__visualState(), source: 'renderizador', boot, unavailable };

    // Builds anteriores expõem os passos em intervalos de pelo menos 0,5 s e não expõem a pose.
    const stats = window.__stats;
    return {
      source: stats ? 'stats' : null, boot, unavailable,
      render: stats?.steps ?? 0, draws: stats?.calls ?? 0, backend: stats?.backend,
      quality: stats?.quality, buffer: stats?.res, tiles: stats?.tiles, settling: stats?.settling,
      pending: window.__pending?.(), trees: window.__arvores?.(),
    };
  }, nextFrame);
}

function near(a, b, tolerance) {
  return a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= tolerance);
}

function blockers(sample, mode) {
  if (sample.boot) return ['abertura'];
  if (!(sample.draws > 0)) return ['nenhum desenho registrado'];
  const result = [];
  if (sample.pending?.queue) result.push('fila de peças');
  if (mode === 'estavel' && sample.pending?.drops) result.push('peças caindo');
  if (sample.pose && !near(sample.pose.at, sample.pose.goal, 1e-3)) result.push('câmera fora do destino');
  // Builds antigos podem informar movimento mesmo com a câmera parada sobre terreno elevado.
  if (sample.pose && sample.settling === 'câmera') result.push('câmera em movimento');
  if (sample.settling === 'hora') result.push('transição da luz');
  if (mode === 'estavel' && sample.settling === 'fantasma') result.push('fantasma em movimento');
  return result;
}

function changes(a, b) {
  const result = [];
  if (a.pose && b.pose && (!near(a.pose.camera, b.pose.camera, 1e-3) || !near(a.pose.goal, b.pose.goal, 1e-3))) {
    result.push('pose');
  }
  if (JSON.stringify(a.trees) !== JSON.stringify(b.trees)) result.push('nível de detalhe das árvores');
  if (a.tiles !== b.tiles) result.push('tabuleiro');
  if (a.quality !== b.quality || JSON.stringify(a.buffer) !== JSON.stringify(b.buffer)) result.push('qualidade ou resolução');
  // Com clima de passagem, a iluminação é parte da animação. Comparamos o regime, sem exigir que o efeito pare.
  const la = a.light, lb = b.light;
  if (la && lb && (la.hour !== lb.hour || la.preset !== lb.preset || la.weather !== lb.weather ||
      (!lb.weather && !near(la.values, lb.values, 1e-3)))) result.push('iluminação');
  return result;
}

/**
 * Aguarda quadros novos com a mesma pose, filas drenadas, árvores no mesmo LOD e luz da hora assentada.
 * `animada` permite capturar uma queda ou o fantasma em movimento. `cronometrada` só respeita minWaitMs.
 * O resultado distingue estabilidade confirmada, sinais limitados de builds antigos e tempo esgotado.
 */
export async function waitForVisualReady(page, {
  timeoutMs = 90_000, stableFrames = 8, minWaitMs = 0, mode = 'estavel',
} = {}) {
  if (!Number.isFinite(minWaitMs) || minWaitMs < 0 || !Number.isFinite(timeoutMs) || timeoutMs <= minWaitMs ||
      !Number.isInteger(stableFrames) || stableFrames < 1 || !['estavel', 'animada', 'cronometrada'].includes(mode)) {
    throw new Error('Opções inválidas para aguardar a captura.');
  }
  const start = performance.now();
  let last = null;
  let anchor = null;
  let observed = 0;
  let stable = 0;
  let lastFrameAt = null;
  let lastChange = [];
  let reasons = ['aguardando o primeiro quadro'];
  const requiredFrames = () => last?.source === 'stats' ? MIN_STATS_SAMPLES : Math.max(MIN_FRAMES, stableFrames);
  const report = (status, why = reasons) => ({
    status, mode, elapsedMs: Math.round(performance.now() - start), timeoutMs, minWaitMs,
    requiredFrames: requiredFrames(), observedFrames: observed, stableFrames: stable, reasons: why, lastChange,
    sinceLastFrameMs: lastFrameAt === null ? null : Math.round(performance.now() - lastFrameAt),
    last,
  });
  let timer;
  const deadline = new Promise((done) => {
    timer = setTimeout(() => done(report('timeout', ['tempo esgotado', ...reasons])), timeoutMs);
  });
  let finished = false;
  const wait = async () => {
    if (mode === 'cronometrada') {
      await page.waitForTimeout(minWaitMs);
      last = await observe(page, false);
      return report('cronometrada', ['captura pedida por tempo']);
    }
    last = await observe(page, false);
    while (!finished) {
      if (last.unavailable) return report('indisponivel', ['renderizador indisponível']);
      const next = await observe(page, true);
      if (finished) break;
      const sourceChanged = next.source !== last.source;
      const advanced = next.render > last.render || (sourceChanged && next.render > 0);
      last = next;
      reasons = blockers(last, mode);
      if (reasons.length || sourceChanged) {
        anchor = null;
        stable = 0;
      }
      if (!advanced) {
        if (!reasons.length) reasons = ['aguardando um quadro novo'];
        continue;
      }
      lastFrameAt = performance.now();
      observed++;
      const changed = anchor ? changes(anchor, last) : [];
      if (changed.length) lastChange = changed;
      if (reasons.length) continue;
      if (!anchor || changed.length) {
        anchor = last;
        stable = 1;
      } else stable++;
      if (stable < requiredFrames()) {
        reasons = ['faltam quadros estáveis', ...changed];
        continue;
      }
      if (performance.now() - start < minWaitMs) {
        reasons = ['aguardando o tempo mínimo pedido'];
        continue;
      }
      return last.source === 'renderizador'
        ? report('estavel', [])
        : report('limitado', ['build sem o gancho de pose e iluminação por quadro']);
    }
  };
  try {
    return await Promise.race([wait(), deadline]);
  } finally {
    finished = true;
    clearTimeout(timer);
  }
}

/** Preserva docs/screens só com imagens. Em outros diretórios, grava o JSON junto do PNG. */
export async function writeVisualMetadata(imagePath, metadata) {
  const docs = resolve('docs/screens');
  const underDocs = relative(docs, resolve(imagePath));
  const file = !isAbsolute(underDocs) && underDocs !== '..' && !underDocs.startsWith('..' + sep)
    ? resolve('.cache/screens-metadata', underDocs + '.json')
    : resolve(imagePath + '.json');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(metadata, null, 2) + '\n', 'utf8');
  return file;
}
