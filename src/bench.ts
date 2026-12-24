// Medições de desempenho (`?bench`, `?perf` e `window.__perf`), tiradas do main.ts (ponto 7 da auditoria). O que elas usam da
// partida chega por `BenchHost`; o laço do main.ts soma o tempo de JS em `benchCpu` e lê `perf` (medição em curso e a linha do painel).
import type { Game } from './core/game';
import { unkey } from './core/hex';
import { modeById } from './core/modes';
import type { GpuInfo } from './render/gpuTier';
import type { Quality, World } from './render/world';
import { BENCH_KEYS, benchStep, benchStepUrl } from './benchKeys';
import { dbg } from './debugHooks';
import type { Hud } from './ui/hud';

/** `?bench`: tabuleiro fixo (semente e peças) e tempo por nível, para as medições serem comparáveis. */
export const BENCH_SEED = 7;
export const BENCH_TILES = 60;
/** `?bench=grande`: o mapa grande (1.000 peças) na Alta e no Ultra, o caso que a matriz de 61 peças não mede. */
const BENCH_BIG_TILES = 1000;
const BENCH_SECONDS = 15;
/** Na série das chaves a janela é menor: são mais de vinte páginas, e o que se compara é a GPU mediana contra a do padrão. */
const SERIES_SECONDS = 8;
/**
 * O que o `?bench` mede, passo a passo: `?bench` (ou `tudo`) = o Clássico na Alta de referência e depois o Relevo em Baixa, Média, Alta e
 * Ultra; `?bench=classico` e `?bench=relevo` = os quatro níveis de um modo só. A prévia publicada usa `#bench`.
 */
const BENCH_LEVELS: Quality[] = ['low', 'medium', 'high', 'ultra'];
const benchPlan = (what: string | null): { mode: string; level: Quality; tiles: number }[] =>
  what === 'chaves'
    ? BENCH_LEVELS.map((level) => ({ mode: 'classico', level, tiles: 300 }))
    : what === 'grande'
    ? (['high', 'ultra'] as const).map((level) => ({ mode: 'classico', level, tiles: BENCH_BIG_TILES }))
    : (what === 'classico' || what === 'relevo' ? BENCH_LEVELS.map((level) => ({ mode: what, level })) : [{ mode: 'classico', level: 'high' as Quality }, ...BENCH_LEVELS.map((level) => ({ mode: 'relevo', level }))]).map((p) => ({ ...p, tiles: BENCH_TILES }));

/** Peças aceitas em `benchtiles` (vale para qualquer `?bench`). */
const BENCH_TILE_CHOICES = [45, 60, 300, 1000];
const SERIES_STORE = 'retalhos.bench-chaves';

/** As linhas já medidas da série, guardadas na aba (texto pronto para a tabela). Dado estragado ou de outra série conta como nenhuma. */
function readSeries(step: number): string[][] {
  if (!step) return [];
  try {
    const rows: unknown = JSON.parse(sessionStorage.getItem(SERIES_STORE) ?? '[]');
    return Array.isArray(rows) && rows.length === step && rows.every((r) => Array.isArray(r) && r.every((c) => typeof c === 'string')) ? rows : [];
  } catch {
    return [];
  }
}

/** Soma do JS por passo desde o início (o `?bench` tira a média por nível). */
export const benchCpu = { ms: 0, n: 0 };
/** Medições de `window.__perf` em curso (o laço não economiza quadros enquanto houver uma) e a linha da última, para o painel. */
export const perf = { measuring: 0, note: '' };

/** O que a bancada usa do main.ts. `game` muda a cada passo (a bancada abre uma partida nova por nível): é lido na hora. */
export interface BenchHost {
  readonly world: World;
  readonly hud: Hud;
  readonly gpu: GpuInfo;
  readonly gpuLabel: string;
  readonly autoStart: Quality;
  readonly params: URLSearchParams;
  readonly game: Game;
  qualityLabel(q: Quality): string;
  applyQuality(q: Quality): void;
  /** Abre a partida do passo: o modo pedido, no tema à vista, com a semente fixa da bancada e `tiles` peças postas. */
  benchGame(modeId: string, tiles: number): void;
  setHover(h: { q: number; r: number }): void;
  rotate(dir: 1 | -1): void;
  updateGhost(): void;
  place(q: number, r: number): void;
}

interface BenchRow {
  mode: string;
  quality: string;
  /** Resolução interna desenhada (pixels) e a densidade usada. */
  res: string;
  ratio: number;
  fps: number;
  /** FPS pela média dos intervalos e pelo 1% de quadros mais lentos (não o percentil isolado). */
  meanFps: number;
  low1Fps: number;
  frameSamples: number[];
  p95Ms: number;
  /** Tempo de JS por quadro (lógica do jogo e envio dos comandos à GPU), em ms. */
  cpuMs: number;
  /** Tempo de GPU por quadro (timestamp query): mediana e p95, ou null quando o navegador não oferece. */
  gpuMs: number | null;
  gpuP95Ms: number | null;
  gpuMeanMs: number | null;
  gpuSamples: number[];
  gpuPasses: { label: string; ms: number[] }[];
  calls: number;
  triangles: number;
  /** Quanto sobra do orçamento de 16,7 ms (60 qps). */
  slack: string;
  /** Pior quadro da janela de medição (soluço), em ms. */
  worstMs: number;
  /** Tempo de JS para trocar o fantasma de casa (média de 3 casas novas), para pôr a peça (`place`) e o pior quadro nos 3 s seguintes (a queda e a montagem), em ms. */
  ghostMs: number;
  placeMs: number;
  landMs: number;
  /** Pior quadro ao aproximar e afastar a câmera (programas de shader compilados no meio da partida apareciam aqui), em ms. */
  zoomWorstMs: number;
  /** Com a câmera de perto (distância 7) parada no miolo: FPS mediano e GPU por quadro (mediana e p95). */
  nearFps: number;
  nearGpuMs: number | null;
  nearGpuP95Ms: number | null;
}

const pct = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
const round1 = (v: number) => Math.round(v * 10) / 10;
/** Taxas de atualização comuns de monitor: a do `?bench` é a mais próxima do melhor FPS visto. */
const REFRESH_RATES = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240];

/**
 * `?bench`: passa por Baixa, Média, Alta e Ultra no mesmo tabuleiro (semente 7, 60 peças), com a
 * câmera girando devagar, e mostra a tabela num painel com botão de copiar. O resultado também
 * fica em `window.__bench` (`rows` e `done`). O nível é fixo (sem o Auto), para medir o nível puro.
 *
 * O FPS num monitor com v-sync para no refresh (60, 144…) e não diz quanto sobra; por isso a tabela
 * traz também o tempo de CPU e, onde o navegador oferece (timestamp query), o de GPU por quadro.
 * Folga: GPU e CPU dentro de 10 ms; no limite até 16,7 ms; pesado acima disso.
 */
export async function runBench(h: BenchHost) {
  const { world, hud, gpu, gpuLabel } = h;
  const rows: BenchRow[] = [];
  const series = h.params.get('bench') === 'chaves';
  const step = benchStep(h.params);
  const seconds = series ? SERIES_SECONDS : BENCH_SECONDS;
  // Entrada com uma das chaves já no endereço: a série começa no endereço certo do passo (o de um passo já certo é igual).
  const own = benchStepUrl(location.href, step);
  if (series && own !== location.href) {
    location.replace(own);
    return;
  }
  const before = series ? readSeries(step) : [];
  const out: { done: boolean; seconds: number; rows: BenchRow[]; info: string[]; summary: string } = { done: false, seconds, rows, info: [], summary: '' };
  dbg.__bench = out;
  const panel = document.createElement('div');
  panel.className = 'bench';
  document.body.appendChild(panel);
  const info = () => {
    const d = world.drawInfo();
    return [
      `Placa: ${gpuLabel || '?'} (${world.backend === 'webgpu' ? 'WebGPU' : 'WebGL2'}${gpu.vendor ? `, ${gpu.vendor}${gpu.architecture ? ' ' + gpu.architecture : ''}` : ''})`,
      `Navegador: ${navigator.userAgent.replace(/^Mozilla\/5\.0 /, '')}`,
      `Tela: ${screen.width}x${screen.height} (CSS), janela ${d.cssW}x${d.cssH}, densidade do navegador ${d.dpr} (escala do Windows ~${Math.round(d.dpr * 100)}%; tela física ~${Math.round(screen.width * d.dpr)}x${Math.round(screen.height * d.dpr)})`,
      `Medidor de GPU: ${world.gpuOn ? 'sim (timestamp query)' : 'não (o navegador não oferece; só FPS e CPU)'}`,
      `Auto começaria em: ${h.qualityLabel(h.autoStart)}`,
      // Sem `theme` no endereço vale o último tema jogado neste navegador: sem esta linha a tabela sai com o nome do tema errado.
      `Tema: ${world.theme.name}`,
      `Versão da página: ${document.lastModified}`,
      `Endereço: ${location.search}${location.hash}`,
    ];
  };
  const head = ['Modo', 'Nível', 'Resolução interna', 'FPS (mediana)', 'FPS (média)', '1% low', 'p95 (ms)', 'Pior quadro (ms)', 'CPU (ms)', 'GPU (ms)', 'GPU média (ms)', 'GPU p95 (ms)', 'Draw calls', 'Triângulos (mil)', 'Fantasma (ms)', 'Jogada (ms)', 'Pico da queda (ms)', 'Pior no zoom (ms)', 'FPS de perto', 'GPU de perto (ms)', 'GPU de perto p95 (ms)', 'Folga'];
  if (series) head.unshift('Chave');
  const ms = (v: number | null) => (v === null ? 'n/d' : String(v));
  const cells = (r: BenchRow) => [...(series ? [BENCH_KEYS[step] || (step ? 'padrão (de novo)' : 'padrão')] : []), r.mode, r.quality, `${r.res} (x${round1(r.ratio)})`, String(r.fps), String(r.meanFps), String(r.low1Fps), String(r.p95Ms), String(r.worstMs), String(r.cpuMs), ms(r.gpuMs), ms(r.gpuMeanMs), ms(r.gpuP95Ms), String(r.calls), String(Math.round(r.triangles / 1000)), String(r.ghostMs), String(r.placeMs), String(r.landMs), String(r.zoomWorstMs), String(r.nearFps), ms(r.nearGpuMs), ms(r.nearGpuP95Ms), r.slack];
  const render = (status: string) => {
    out.info = info();
    const body = [...before, ...rows.map(cells)];
    panel.innerHTML = `<h3>Medição (bench)</h3><p></p><ul></ul><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table><p class="sum"></p><button type="button" disabled>Copiar</button>`;
    panel.querySelector('p')!.textContent = status;
    panel.querySelector('p.sum')!.textContent = out.summary;
    const ul = panel.querySelector('ul')!;
    for (const l of out.info) ul.appendChild(Object.assign(document.createElement('li'), { textContent: l }));
    panel.querySelectorAll('tbody tr').forEach((tr, i) => tr.querySelectorAll('td').forEach((td, j) => (td.textContent = body[i][j])));
    const btn = panel.querySelector('button')!;
    btn.disabled = !body.length;
    btn.onclick = () => {
      const md = [...out.info.map((l) => `- ${l}`), '', `| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...body.map((r) => `| ${r.join(' | ')} |`), '', out.summary].join('\n');
      void navigator.clipboard?.writeText(md).then(() => hud.toast('Tabela copiada.', 'good'), () => hud.toast('Não foi possível copiar.', 'bad'));
    };
  };
  render('Preparando…');
  const rig = world.rig;
  const yaw0 = rig.goalYaw;
  let bestFps = 0;
  // Uma etapa por página facilita medir em lote sem misturar custo de troca de nível com o de desenho.
  const onlyLevel = h.params.get('benchlevel');
  const onlyTiles = BENCH_TILE_CHOICES.find((n) => String(n) === h.params.get('benchtiles'));
  const wanted = BENCH_LEVELS.includes(onlyLevel as Quality) ? onlyLevel : series ? 'high' : null;
  const plan = benchPlan(h.params.get('bench')).filter(({ level }) => !wanted || level === wanted).map((p) => ({ ...p, tiles: onlyTiles ?? p.tiles }));
  for (const { mode: modeId, level, tiles } of plan) {
    h.applyQuality(level);
    const label = `${modeById(modeId).name} · ${h.qualityLabel(level)}`;
    render(`Medindo ${label}… (${seconds} s)${series ? ` · passo ${step + 1} de ${BENCH_KEYS.length}: ${BENCH_KEYS[step] || 'padrão'}. A página recarrega sozinha entre um passo e outro.` : ''}`);
    // Mesmo tabuleiro (semente e peças) em todos os passos: o modo troca a partida, e os testes de jogada do passo anterior não sobram.
    h.benchGame(modeId, tiles);
    // A virada de era abre a escolha de carta (modal) e trava a jogada: o bench escolhe a primeira e segue.
    const game = h.game;
    while (game.offers.length) game.choose(0);
    hud.hideModal();
    // Um instante para os pipelines do nível compilarem fora da medição.
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    await new Promise((r) => setTimeout(r, 1500));
    // E os kits que o mapa ainda não mostra (`World.warmKits`), com um teto para nunca prender a medida.
    for (const t = performance.now(); world.warming && performance.now() - t < 15000; ) await new Promise((r) => setTimeout(r, 100));
    const samples: number[] = [];
    world.gpuTake();
    const cpu0 = { ms: benchCpu.ms, n: benchCpu.n };
    const t0 = performance.now();
    let prev = t0;
    await new Promise<void>((resolve) => {
      const step = (now: number) => {
        samples.push(now - prev);
        prev = now;
        rig.goalYaw = yaw0 + ((now - t0) / 1000) * 0.2;
        if (now - t0 < seconds * 1000) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    samples.shift();
    samples.sort((a, b) => a - b);
    const mid = samples[Math.floor(samples.length / 2)] ?? 0;
    const p95 = pct(samples, 0.95);
    const gpuSample = world.gpuTake();
    const gpuT = gpuSample.frames.sort((a, b) => a - b);
    const average = (a: number[]) => a.length ? a.reduce((s, n) => s + n, 0) / a.length : 0;
    const meanMs = average(samples);
    const low1Ms = average(samples.slice(-Math.max(1, Math.ceil(samples.length * 0.01))));
    const meanFps = meanMs > 0 ? round1(1000 / meanMs) : 0;
    const low1Fps = low1Ms > 0 ? round1(1000 / low1Ms) : 0;
    const gpuMeanMs = gpuT.length >= 5 ? round1(average(gpuT)) : null;
    const cpuMs = benchCpu.n > cpu0.n ? (benchCpu.ms - cpu0.ms) / (benchCpu.n - cpu0.n) : 0;
    const d = world.drawInfo();
    const s = world.stats();
    const gpuMs = gpuT.length >= 5 ? round1(pct(gpuT, 0.5)) : null;
    const gpuP95Ms = gpuT.length >= 5 ? round1(pct(gpuT, 0.95)) : null;
    const fps = mid > 0 ? round1(1000 / mid) : 0;
    const worstMs = round1(samples[samples.length - 1] ?? 0);
    bestFps = Math.max(bestFps, fps);
    // Aproxima e afasta a câmera: o que só aparece de perto (metade fina das plantas, enfeites, casas de perto) e a troca das formas
    // de longe não podem compilar nada no meio da partida (no Ultra as cascatas de sombra compilavam 40 programas no primeiro zoom).
    const dist0 = rig.goalDist;
    let zoomWorst = 0;
    await new Promise<void>((resolve) => {
      const t1 = performance.now();
      let p = t1;
      const f = (now: number) => {
        zoomWorst = Math.max(zoomWorst, now - p);
        p = now;
        rig.goalDist = now - t1 < 2000 ? 5 : now - t1 < 4000 ? 30 : dist0;
        // Espera a câmera voltar à distância de antes: o fantasma, a jogada e a queda são medidos com ela parada.
        if (now - t1 < 5500 || (Math.abs(rig.dist - dist0) > 0.05 && now - t1 < 9000)) requestAnimationFrame(f);
        else resolve();
      };
      requestAnimationFrame(f);
    });
    // De perto e parada: é onde o detalhe por pixel e a forma cheia das plantas pesam na GPU.
    const nearSamples: number[] = [];
    rig.goalDist = 7;
    await new Promise((r) => setTimeout(r, 2000));
    world.gpuTake();
    await new Promise<void>((resolve) => {
      const t1 = performance.now();
      let p = t1;
      const f = (now: number) => {
        nearSamples.push(now - p);
        p = now;
        if (now - t1 < 5000) requestAnimationFrame(f);
        else resolve();
      };
      requestAnimationFrame(f);
    });
    nearSamples.shift();
    nearSamples.sort((a, b) => a - b);
    const nearGpu = world.gpuTake().frames.sort((a, b) => a - b);
    rig.goalDist = dist0;
    await new Promise((r) => setTimeout(r, 1500));
    // Soluços de jogada: trocar o fantasma de casa (no Relevo cada casa é uma peça nova), pôr a peça e o pior quadro da queda e da montagem.
    const front = [...game.board.frontier];
    const picks = [front[0], front[Math.floor(front.length / 2)], front[front.length - 1]].filter((k) => k !== undefined);
    let ghostTotal = 0;
    for (const k of picks) {
      const [q, r] = unkey(k);
      h.setHover({ q, r });
      const t = performance.now();
      h.updateGhost();
      ghostTotal += performance.now() - t;
      await new Promise<void>((r2) => requestAnimationFrame(() => r2()));
    }
    let placeMs = 0;
    let landMs = 0;
    const best = game.bestMove();
    if (best) {
      h.setHover({ q: best.q, r: best.r });
      while (game.rot !== best.rot) h.rotate(1);
      h.updateGhost();
      await new Promise<void>((r2) => requestAnimationFrame(() => r2()));
      const t = performance.now();
      h.place(best.q, best.r);
      placeMs = performance.now() - t;
      await new Promise<void>((resolve) => {
        const t1 = performance.now();
        let p = t1;
        const f = (now: number) => {
          landMs = Math.max(landMs, now - p);
          p = now;
          if (now - t1 < 3000) requestAnimationFrame(f);
          else resolve();
        };
        requestAnimationFrame(f);
      });
    }
    // Folga: sem o medidor de GPU, só dá para dizer que o quadro cabe quando o FPS encosta no refresh.
    const busy = Math.max(cpuMs, gpuP95Ms ?? 0);
    const slack = gpuP95Ms === null ? (fps < 55 ? 'pesado' : 'cabe (sem medidor de GPU)') : busy <= 10 ? 'folga' : busy <= 1000 / 60 ? 'no limite' : 'pesado';
    rows.push({ mode: modeById(modeId).name, quality: h.qualityLabel(level), res: `${d.w}x${d.h}`, ratio: d.ratio, fps, meanFps, low1Fps, frameSamples: samples, p95Ms: round1(p95), cpuMs: round1(cpuMs), gpuMs, gpuMeanMs, gpuP95Ms, gpuSamples: gpuT, gpuPasses: gpuSample.passes, calls: s.calls, triangles: s.triangles, slack, worstMs, ghostMs: round1(picks.length ? ghostTotal / picks.length : 0), placeMs: round1(placeMs), landMs: round1(landMs), zoomWorstMs: round1(zoomWorst), nearFps: round1(1000 / (pct(nearSamples, 0.5) || Infinity)), nearGpuMs: nearGpu.length >= 5 ? round1(pct(nearGpu, 0.5)) : null, nearGpuP95Ms: nearGpu.length >= 5 ? round1(pct(nearGpu, 0.95)) : null });
  }
  rig.goalYaw = yaw0;
  if (series) {
    if (step + 1 < BENCH_KEYS.length) {
      try {
        sessionStorage.setItem(SERIES_STORE, JSON.stringify([...before, ...rows.map(cells)]));
      } catch {
        render('O navegador não deixou guardar a série nesta aba: copie esta linha e abra o passo seguinte à mão (`passo` no endereço).');
        return;
      }
      location.replace(benchStepUrl(location.href, step + 1));
      return;
    }
    out.done = true;
    render(before.length ? 'Pronto. Compare cada linha com a primeira; a última repete o padrão e deve dar o mesmo.' : 'Pronto, mas as linhas dos passos anteriores não estão nesta aba.');
    return;
  }
  // Sem pelo menos ~24 qps em algum nível não há como adivinhar a taxa do monitor (placa lenta demais, ou software).
  const hz = bestFps >= 24 ? REFRESH_RATES.reduce((a, b) => (Math.abs(b - bestFps) < Math.abs(a - bestFps) ? b : a)) : 0;
  const fits = rows.filter((r) => r.slack === 'folga' || r.slack === 'no limite' || r.slack.startsWith('cabe')).map((r) => `${r.mode} ${r.quality}`);
  out.summary = `${hz ? `Monitor: o melhor FPS parou em ~${hz} Hz.` : 'Monitor: poucos quadros para estimar a taxa.'} Cabem em 16,7 ms (60 qps): ${fits.length ? fits.join(', ') : 'nenhum nível'}. Folga = GPU e CPU até 10 ms.`;
  out.done = true;
  render('Pronto. A câmera girou devagar sobre o mesmo tabuleiro em cada passo.');
}

/** Medição para o PC de quem joga (`window.__perf(5)` ou `?perf`). A mediana ignora um quadro lento. */
export function measurePerf(hud: Hud, seconds = 5): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    const n = Math.min(30, Math.max(1, Number(seconds) || 5));
    perf.measuring++;
    const cpu0 = { ...benchCpu };
    const samples: number[] = [];
    let prev = performance.now();
    const stop = prev + n * 1000;
    const sample = (now: number) => {
      samples.push(now - prev);
      prev = now;
      if (now < stop) requestAnimationFrame(sample);
      else {
        const stable = samples.slice(1).sort((a, b) => a - b);
        const mean = (a: number[]) => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
        const meanMs = mean(stable);
        const low1Ms = mean(stable.slice(-Math.max(1, Math.ceil(stable.length * 0.01))));
        samples.sort((a, b) => a - b);
        const mid = samples[Math.floor(samples.length / 2)] ?? 0;
        const p95 = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.95))] ?? 0;
        const result = {
          fps: mid > 0 ? Math.round(1000 / mid) : 0,
          frameMs: Math.round(mid * 10) / 10,
          p95Ms: Math.round(p95 * 10) / 10,
          frames: samples.length,
          ...dbg.__stats,
          meanFps: meanMs > 0 ? round1(1000 / meanMs) : 0,
          low1Fps: low1Ms > 0 ? round1(1000 / low1Ms) : 0,
          cpuMeanMs: benchCpu.n > cpu0.n ? (benchCpu.ms - cpu0.ms) / (benchCpu.n - cpu0.n) : 0,
          frameSamples: stable,
        };
        perf.measuring--;
        perf.note = `medição ${result.fps} FPS (mediana) · p95 ${result.p95Ms} ms`;
        dbg.__perfResult = result;
        hud.stats.hidden = false;
        resolve(result);
      }
    };
    requestAnimationFrame(sample);
  });
}
