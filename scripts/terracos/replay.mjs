// Ensaio dirigido no HTML dos taludes, sem alterar o build padrão.
// Uso: node scripts/terracos/replay.mjs  (GL=0 tenta WebGPU)
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { launch } from '../browser.mjs';

const hay = process.env.FENO === '1';
const file = pathToFileURL(hay ? '.cache/feno/Retalhos-Feno/luz-jogo.html' : '.cache/terracos-regionais/dist/index.html');
const webgl = process.env.GL !== '0';
const timeout = 90_000;
// Com a semente 26 após 17 jogadas gulosas, neighbors dá máscara 3 no giro zero desta peça.
const move = [-1, -3, 0];
const newTile = '-1,-3';
const neighbors = ['0,-3', '-1,-2'];
const fieldSeed = 264538030;
const errors = [];
const fingerprint = async () => createHash('sha256').update(await readFile(file)).digest('hex');

function compareScene(a, b, label) {
  const mismatches = [];
  const keys = new Set([...Object.keys(a.signature.pieces), ...Object.keys(b.signature.pieces)]);
  for (const key of keys) {
    const x = a.signature.pieces[key], y = b.signature.pieces[key];
    if (!x || !y) mismatches.push(`${key}: peça ausente`);
    else for (const field of Object.keys(x)) {
      if (JSON.stringify(x[field]) !== JSON.stringify(y[field])) mismatches.push(`${key}: ${field}`);
    }
  }
  for (const key of Object.keys(a.signature)) {
    if (key !== 'pieces' && JSON.stringify(a.signature[key]) !== JSON.stringify(b.signature[key])) mismatches.push(key);
  }
  assert.deepEqual(mismatches, [], label);
  assert.deepEqual(a.tiles, b.tiles, `${label}: níveis e bordas das peças`);
}

function ground(scene, key) {
  const digest = scene.signature.pieces[key].ground;
  const [triangles, sums] = digest.split(':');
  // A soma de y é da malha assentada. A média por vértice depende também da triangulação.
  return { digest, triangles: Number(triangles), yMean: Number(sums.split(',')[1]) / (Number(triangles) * 3) };
}

const html = await fingerprint();
const browser = await launch(['--ignore-gpu-blocklist']);
async function run(style) {
  const page = await browser.newPage({ viewport: { width: 480, height: 300 } });
  page.on('pageerror', (error) => errors.push(`${style}: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' && !/fonts\.g|net::|GL Driver|vertex count of 0/.test(message.text())) {
      errors.push(`${style}: ${message.text()}`);
    }
  });
  try {
    const url = new URL(file);
    const region = hay ? 'chamonix&feno=prado&leitura=claro' : 'provenca';
    url.search = `mode=terra&viva=1&theme=${region}&magra=regional&seed=26&talude=${style}&auto=17&quality=medium&segue=0${webgl ? '&webgl' : ''}`;
    await page.goto(url.href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !document.getElementById('boot') && window.__stats?.tiles === 18 &&
      typeof window.__sceneSig === 'function', null, { timeout });
    const backend = await page.evaluate(() => window.__stats.backend);
    assert.equal(backend, webgl ? 'webgl2' : 'webgpu');

    const snapshot = async (count) => {
      await page.waitForFunction(() => {
        const p = window.__pending();
        return !p.drops && !p.queue;
      }, null, { timeout });
      const scene = await page.evaluate(() => ({ signature: window.__sceneSig(), tiles: window.__tiles() }));
      assert.deepEqual(scene.signature.pending, { drops: 0, queue: 0 });
      assert.equal(scene.signature.orphans, 0);
      assert.equal(scene.signature.settled, count);
      assert.equal(Object.keys(scene.signature.pieces).length, count);
      return scene;
    };
    const play = async () => {
      const played = await page.evaluate(([q, r, rot]) => {
        const ok = window.__playMove(q, r, rot);
        const drops = window.__pending().drops;
        if (ok) window.__bestMove(); // Aceita eventual carta de era, sem jogar a próxima peça.
        return { ok, drops };
      }, move);
      assert.deepEqual(played, { ok: true, drops: 1 }, 'A jogada precisa passar pela queda real');
    };

    await page.evaluate(() => window.__bestMove());
    const before = await snapshot(18);
    assert.equal(before.signature.pieces[newTile], undefined);
    for (const key of neighbors) assert.ok(before.signature.pieces[key], `Vizinha ausente: ${key}`);
    await play();
    const placed = await snapshot(19);
    const actualSeed = await page.evaluate(([q, r]) => window.__tileGeo(q, r)?.seed, move);
    assert.equal(actualSeed, fieldSeed, 'A jogada precisa usar a peça de lavoura selecionada por neighbors');

    if (style === 'pedra') {
      await page.evaluate(() => window.__rebuildScene());
      const rebuilt = await snapshot(19);
      compareScene(placed, rebuilt, 'Jogada × reconstrução completa');
      assert.equal(await page.evaluate(() => window.__replayScene()), true);
      compareScene(rebuilt, await snapshot(19), 'Reconstrução completa × replay do save');
      await page.evaluate(() => window.__undoMove());
      compareScene(before, await snapshot(18), 'Antes da jogada × desfazer');
      await play();
      compareScene(placed, await snapshot(19), 'Jogada × jogar de novo depois do desfazer');
    }
    return { backend, before, placed };
  } finally {
    await page.close();
  }
}

try {
  const stone = await run('pedra');
  const base = await run('base');
  assert.deepEqual(stone.placed.tiles, base.placed.tiles, 'O talude mudou as regras de altura');
  const result = {};
  for (const key of [newTile, ...neighbors]) {
    const plain = ground(base.placed, key);
    const terraced = ground(stone.placed, key);
    assert.ok(terraced.triangles > plain.triangles, `A geometria do terraço não apareceu em ${key}`);
    if (key !== newTile) {
      assert.notEqual(ground(stone.before, key).digest, terraced.digest, `A vizinha ${key} não foi refeita na jogada`);
    }
    result[key] = { base: plain.triangles, pedra: terraced.triangles, yMedioBase: plain.yMean, yMedioPedra: terraced.yMean };
  }
  assert.deepEqual(errors, [], 'Erros do navegador');
  assert.equal(await fingerprint(), html, 'O HTML mudou durante o ensaio');
  console.log(JSON.stringify({ html, backend: stone.backend, seed: 26, move, settled: [18, 19, 18, 19], pieces: result }, null, 2));
} finally {
  await browser.close();
}
