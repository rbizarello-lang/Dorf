// Teste de cena (E8): a cena montada jogada a jogada (peça que cai, vizinhas refeitas no lugar, fila da Paisagem viva) precisa ser igual
// à reconstrução integral, peça por peça: decorações (kit, posição, escala, cor), chão, emissores de fumaça (chaminés), corredeira
// (lâmina, espuma e origens da névoa), malha de água (posição e profundidade) e instâncias órfãs. Depois confere a recarga (replay) e o desfazer.
// Roda no navegador, em WebGL2 por software (o WebGPU por software perde o dispositivo nesta máquina; a CI roda os dois nos outros casos).
// Uso: npm run build && node scripts/scene-sync.mjs [filtro]      (SCENE_TIMEOUT em ms; o filtro roda só os casos com esse trecho no nome;
// SCENE_SHARD=i/n, só uma fatia dos casos; ENSAIO=chave=valor[&...], ensaios de boardClarity.ts em todos os casos;
// JARDINS=1 é o atalho de jardins e mesa clara juntos)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './browser.mjs';

const DIST = path.resolve('dist');
const TIMEOUT = Number(process.env.SCENE_TIMEOUT ?? 240000);
// Consultas seguidas sem a fila de quedas e refeitas diminuir até o caso falhar (~30 s ou mais, conforme a máquina).
const SETTLE_STUCK = 400;
// E quadros: a fila anda por quadro, e num runner lento cabem poucos em 400 consultas. Só com os dois sem progresso o caso falha.
const SETTLE_FRAMES = 240;
// Sem nenhum quadro novo por este tempo (ms), o jogo parou de desenhar.
const FRAME_SILENCE = 120000;
const IGNORE = /fonts\.g|ERR_|net::|GL Driver|vertex count of 0/;
const filter = process.argv[2] ?? '';
// SCENE_SHARD=i/n roda só uma fatia dos casos, repartidos pela duração (`shardOf`); a CI roda as fatias em paralelo.
const SHARD = (process.env.SCENE_SHARD ?? '0/1').split('/').map(Number);
if (!(SHARD[1] >= 1 && SHARD[0] >= 0 && SHARD[0] < SHARD[1])) {
  console.error(`SCENE_SHARD=${process.env.SCENE_SHARD} inválido (use i/n, com 0 <= i < n)`);
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  const file = path.join(DIST, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return void res.writeHead(404).end();
  res.writeHead(200, { 'content-type': file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const ENSAIO = [process.env.JARDINS === '1' ? 'jardins=vivos&mesa=clara' : '', process.env.ENSAIO ?? ''].filter(Boolean).join('&');
if (ENSAIO && !/^[a-z]+=[a-z0-9]+(&[a-z]+=[a-z0-9]+)*$/.test(ENSAIO)) {
  console.error(`ensaio ${ENSAIO} inválido (use chave=valor, unidos por &)`);
  process.exit(1);
}
if (ENSAIO) console.log(`ensaio ligado em todos os casos: ${ENSAIO}`);

// Casos. `moves`: jogadas fixas [q, r, giro]; `fuzz`: n jogadas sorteadas (PRNG com `rng`); `fast`: as jogadas saem uma atrás da outra,
// sem deixar a anterior assentar (todas caem juntas); senão cada uma assenta antes da próxima. `undo`: desfaz a última e a joga de novo.
const all = [
  // Defeito 1 (issue #115): semente 1, primeira jogada em (1,0) com giro 2 (duas chaminés viram uma).
  { name: 'fumaca-s1', q: 'theme=holanda&seed=1&mode=classico&viva=0', moves: [[1, 0, 2]] },
  { name: 'fumaca-s1-viva', q: 'theme=holanda&seed=1&mode=classico&viva=1', moves: [[1, 0, 2]] },
  // Defeito 2: semente 3, Viva ligada, (1,0) e (2,0) com giro 3, a segunda antes de a primeira assentar.
  { name: 'rapida-s3-viva', q: 'theme=holanda&seed=3&mode=classico&viva=1', moves: [[1, 0, 3], [2, 0, 3]], fast: true },
  { name: 'rapida-s3-sem-viva', q: 'theme=holanda&seed=3&mode=classico&viva=0', moves: [[1, 0, 3], [2, 0, 3]], fast: true },
  // Canto alagado: a 5ª peça fecha o encontro de três rios, e as outras duas são refeitas com o canto debaixo d'água; desfeita, voltam à margem.
  { name: 'canto-alagado', q: 'theme=holanda&seed=95&mode=classico&viva=1', moves: [[-1, 0, 0], [0, -1, 2], [-1, -1, 4], [1, -1, 5], [0, -2, 0]], undo: true },
  { name: 'canto-alagado-rapido', q: 'theme=holanda&seed=95&mode=classico&viva=1', moves: [[-1, 0, 0], [0, -1, 2], [-1, -1, 4], [1, -1, 5], [0, -2, 0]], fast: true, undo: true },
  // Sem a Paisagem viva as bocas das peças assentadas não mudam, só o canto (`widthsNow`).
  { name: 'canto-alagado-sem-viva', q: 'theme=holanda&seed=95&mode=classico&viva=0', moves: [[-1, 0, 0], [0, -1, 2], [-1, -1, 4], [1, -1, 5], [0, -2, 0]], undo: true },
  { name: 'canto-alagado-sem-viva-rapido', q: 'theme=holanda&seed=95&mode=classico&viva=0', moves: [[-1, 0, 0], [0, -1, 2], [-1, -1, 4], [1, -1, 5], [0, -2, 0]], fast: true, undo: true },
  // Sequências sorteadas: quantidade que muda, tipos e ordem que mudam, com a Viva ligada e desligada, no Clássico e no Terra.
  { name: 'sorteio-classico-viva', cost: 55, q: 'theme=holanda&seed=11&mode=classico&viva=1', fuzz: 22, rng: 11 },
  { name: 'sorteio-classico-sem-viva', cost: 75, q: 'theme=oriental&seed=12&mode=classico&viva=0', fuzz: 22, rng: 12 },
  // Comportas entre arrozais (Theme.sluice): a peça de cima e a de baixo, em qualquer ordem, refeitas igual à reconstrução.
  { name: 'comporta-oriental', cost: 150, q: 'theme=oriental&seed=7&mode=classico&viva=1', fuzz: 30, rng: 7 },
  { name: 'comporta-oriental-rapido', q: 'theme=oriental&seed=7&mode=classico&viva=0', fuzz: 22, rng: 8, fast: true },
  { name: 'sorteio-egito-sem-viva', cost: 70, q: 'theme=egito&seed=15&mode=classico&viva=0', fuzz: 22, rng: 15, water: true },
  { name: 'rapido-classico-viva', q: 'theme=brasil&seed=13&mode=classico&viva=1', fuzz: 14, rng: 13, fast: true },
  { name: 'rapido-classico-sem-viva', q: 'theme=egito&seed=14&mode=classico&viva=0', fuzz: 14, rng: 14, fast: true },
  { name: 'terra-viva', cost: 80, q: 'theme=holanda&seed=21&mode=terra&viva=1', fuzz: 22, rng: 21 },
  { name: 'terra-sem-viva', cost: 100, q: 'theme=inverno&seed=22&mode=terra&viva=0', fuzz: 22, rng: 22 },
  { name: 'terra-rapido-viva', q: 'theme=holanda&seed=23&mode=terra&viva=1', fuzz: 14, rng: 23, fast: true },
  { name: 'terra-rapido-sem-viva', q: 'theme=oriental&seed=24&mode=terra&viva=0', fuzz: 14, rng: 24, fast: true },
  // Defeito 3: corredeira (Holanda, semente 123) no Relevo e na Terra, em lotes rápidos e lentos, preferindo peças com água.
  { name: 'corredeira-terra', cost: 130, q: 'theme=holanda&seed=123&mode=terra&viva=0', fuzz: 26, rng: 123, water: true },
  { name: 'corredeira-relevo', cost: 95, q: 'theme=holanda&seed=123&mode=relevo&viva=0', fuzz: 26, rng: 124, water: true },
  { name: 'corredeira-relevo-rapido', q: 'theme=holanda&seed=123&mode=relevo&viva=1', fuzz: 14, rng: 125, water: true, fast: true, wetRequired: true },
  // Cordada (Theme.ascent): o marco nasce na peça da serra quando a vila encosta nela, em qualquer ordem, e a subida sai ao vivo.
  { name: 'cordada-chamonix', cost: 230, q: 'theme=chamonix&seed=2&mode=classico&viva=1', fuzz: 40, rng: 2, village: true, ascentRequired: true },
  // Desfazer e recarga a partir de uma sequência rápida.
  // Árvores de perto: com a câmera baixa na Alta, as árvores em volta do alvo estão emprestadas ao lote da forma cheia enquanto as
  // peças pousam e as vizinhas são refeitas (`Pool.guard`). O `quality=high` daqui vence o `quality=medium` do fim da URL.
  { name: 'arvores-de-perto', cost: 55, q: 'theme=holanda&seed=11&mode=classico&viva=1&quality=high&zoom=5&segue=0', fuzz: 22, rng: 11, closeRequired: true },
  // Maravilha de paisagem (Alpes): joga a gulosa até o canteiro e mais 8 jogadas (vizinhas novas em volta do vão); as peças do vão
  // perdem a decoração debaixo da obra, e a reconstrução e a recarga têm de tirar o mesmo.
  { name: 'maravilha-alpes', cost: 840, q: 'theme=chamonix&seed=5&mode=classico&viva=1', best: 160, after: 8, wonderRequired: true },
  // Muralha (Oriente): nasce numa peça mais velha que o canteiro e cresce sobre as peças postas depois nas pontas; a reconstrução e a
  // recarga têm de dar a mesma muralha, do mesmo tamanho, e tirar a mesma decoração debaixo dela.
  { name: 'maravilha-muralha', cost: 1080, q: 'theme=oriental&seed=5&mode=classico&viva=1', best: 160, after: 14, wonderRequired: true },
  { name: 'desfazer-rapido', q: 'theme=holanda&seed=31&mode=classico&viva=1', fuzz: 10, rng: 31, fast: true, undo: true },
  // Tabuleiro que cresce (A11): a onda acaba na mesma cena da reconstrução, com as árvores emprestadas ao anel de perto no meio dela,
  // e o desfazer no meio da onda a leva ao fim sem deixar instância a meio caminho.
  { name: 'cresce-arvores-de-perto', cost: 140, q: 'theme=holanda&seed=11&mode=classico&viva=1&cresce=1&quality=high&zoom=5&segue=0', fuzz: 22, rng: 11, closeRequired: true },
  { name: 'cresce-desfazer-rapido', q: 'theme=holanda&seed=31&mode=classico&viva=1&cresce=1', fuzz: 10, rng: 31, fast: true, undo: true },
  // A onda com Encostas e degraus de relevo (as vizinhas refeitas pela encosta também crescem), com a Viva ligada.
  { name: 'cresce-relevo-rapido', q: 'theme=chamonix&seed=123&mode=relevo&viva=1&cresce=1', fuzz: 12, rng: 126, fast: true },
  // O corte de rocha sai quando chega a vizinha. Cotas e terraços têm que reaparecer no mesmo lugar após o replay.
  { name: 'regional-alpes', cost: 110, q: 'theme=chamonix&seed=11&mode=terra&viva=1&magra=regional', fuzz: 24, rng: 11, village: true },
  { name: 'regional-provenca', q: 'theme=provenca&seed=17&mode=terra&viva=1&magra=regional', fuzz: 26, rng: 17, fast: true, undo: true, rebuildOnUndo: true },
  { name: 'regional-falesia', cost: 65, q: 'theme=egito&seed=3&mode=relevo&viva=1&magra=regional', fuzz: 16, rng: 3 },
  { name: 'desfazer-zen-era-alta', cost: 460, q: 'theme=holanda&seed=11&mode=zen&viva=1', best: 55, undo: true, eraRequired: 2 },
  // A ferrovia que chega (Theme.railway): a linha assentada peça a peça, por fila, igual à da reconstrução; o desfazer devolve a estrada.
  { name: 'ferrovia', cost: 75, q: 'theme=novainglaterra&seed=3&mode=zen&viva=1&trilho=cedo', trainAt: 4, moves: [[-1, 1, 2], [-1, 2, 3], [1, -1, 2], [0, 1, 0], [-2, 1, 0], [-1, 0, 0], [-2, 0, 1], [-1, 3, 5], [0, 2, 0], [-2, 4, 4], [-3, 1, 3], [2, -1, 1], [2, -2, 5]], undo: true, railRequired: true },
  { name: 'desfazer-exploradores-sitios', cost: 60, q: 'theme=brasil&seed=3&mode=exploradores&viva=0', best: 20, undo: true, siteRequired: true },
  { name: 'desfazer-entrepostos', q: 'theme=inverno&seed=4&mode=entrepostos&layout=forquilha&freight=madeira', best: 12, undo: true, portsRequired: true },
  // A água sem índice e o recorte antigo dos blocos são o que o toque usa: sem este caso só o fluxo Ensaios passaria por eles.
  { name: 'agua-e-blocos-base', q: 'theme=holanda&seed=31&mode=classico&viva=1&agua=base&blocos=base', fuzz: 14, rng: 31, water: true, fast: true, undo: true },
].filter((c) => c.name.includes(filter));
// Cada caso, do mais demorado ao mais curto, vai para a fatia menos cheia. `cost` é a duração em segundos na CI (25/12/2026); sem ele o
// caso leva até um minuto. Pela ordem da lista, a muralha (17 min) caía numa fatia com outros dez casos e batia nos 30 min do job. Os runners variam: em
// 25/12/2026 um deles levou 2,2 vezes o tempo em todos os casos, e a fatia mais cheia passou dos 45 min.
const load = Array(SHARD[1]).fill(0), shardOf = new Map();
for (const c of [...all].sort((a, b) => (b.cost ?? 35) - (a.cost ?? 35))) {
  const k = load.indexOf(Math.min(...load));
  load[k] += c.cost ?? 35;
  shardOf.set(c, k);
}
const cases = all.filter((c) => shardOf.get(c) === SHARD[0]);
if (!cases.length) {
  console.error(`nenhum caso com o filtro "${filter}"${SHARD[1] > 1 ? ` na fatia ${SHARD.join('/')}` : ''}`);
  process.exit(1);
}

const browser = await launch(['--ignore-gpu-blocklist']);
let failed = 0;

const diffPieces = (a, b, checkWater) => {
  const out = [];
  const keys = new Set([...Object.keys(a.pieces), ...Object.keys(b.pieces)]);
  for (const k of [...keys].sort()) {
    const x = a.pieces[k], y = b.pieces[k];
    if (!x || !y) {
      out.push(`${k}: peça só ${x ? 'na cena incremental' : 'na reconstrução'}`);
      continue;
    }
    if (x.decos.length !== y.decos.length) out.push(`${k}: ${x.decos.length} decorações contra ${y.decos.length}`);
    else if (JSON.stringify(x.decos) !== JSON.stringify(y.decos)) {
      const d = x.decos.filter((v, i) => v !== y.decos[i]);
      out.push(`${k}: decorações com posição, tipo ou cor diferente (${d.length}), ex.: ${d[0]} contra ${y.decos[x.decos.indexOf(d[0])]}`);
    }
    if (x.ground !== y.ground) out.push(`${k}: chão ${x.ground} contra ${y.ground}`);
    if (checkWater && x.water !== y.water) out.push(`${k}: água ${x.water} contra ${y.water} (largura|correnteza ${x.wf} contra ${y.wf})`);
    if (JSON.stringify(x.smoke) !== JSON.stringify(y.smoke)) out.push(`${k}: ${x.smoke.length} emissores de fumaça contra ${y.smoke.length}`);
    if (JSON.stringify(x.falls) !== JSON.stringify(y.falls)) out.push(`${k}: corredeira ${JSON.stringify(x.falls)} contra ${JSON.stringify(y.falls)}`);
  }
  return out;
};
const diffTotals = (a, b) => {
  const out = [];
  for (const f of ['orphans', 'smokeTotal', 'mistTotal', 'era', 'sitesFound', 'ports', 'rails']) if (a[f] !== b[f]) out.push(`${f}: ${a[f]} contra ${b[f]}`);
  if (JSON.stringify(a.life) !== JSON.stringify(b.life)) out.push(`vida: ${JSON.stringify(a.life)} contra ${JSON.stringify(b.life)}`);
  return out;
};

for (const c of cases) {
  const page = await browser.newPage({ viewport: { width: 480, height: 300 } });
  // Conta os quadros da página, para `settle`.
  await page.addInitScript(() => {
    window.__frames = 0;
    const tick = () => { window.__frames++; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && !IGNORE.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  const t0 = Date.now();
  // A malha da água é comparada com a Paisagem viva ligada e desligada (D52).
  const checkWater = true;
  const problems = [];
  let note = '';
  try {
    const garden = ENSAIO ? '&' + ENSAIO : '';
    // O tabuleiro que cresce é o padrão desde 21/12/2026, e a fila só esvazia quando a onda acaba: por software cada jogada passou a
    // esperar a onda inteira e as fatias da CI estouraram os 30 min. Os casos que não dizem `cresce=` conferem o resto da cena sem
    // a onda; os casos `cresce-*` (com `cresce=1`) conferem a onda, em três montagens diferentes.
    const grow = /(^|&)cresce=/.test(c.q) ? '' : '&cresce=0';
    await page.goto(`${base}?${c.q}&quality=medium&webgl&ciclo=0${garden}${grow}`);
    await page.waitForFunction(() => typeof window.__sceneSig === 'function' && window.__stats, null, { timeout: TIMEOUT });
    const settle = async () => {
      // Faz as quedas assentarem e espera esvaziar as filas de Encostas e Paisagem viva. Só desiste quando a fila PARA de
      // andar por `SETTLE_STUCK` consultas e `SETTLE_FRAMES` quadros: um teto fixo, ou só de consultas, dependia da velocidade
      // da máquina (a CI num runner mais lento acusou a muralha de 86 peças, que esvazia devagar mas esvazia).
      let least = Infinity, polls = 0, from = 0, seen = -1, seenAt = 0, last = '';
      for (;;) {
        await page.evaluate(() => window.__land());
        const p = await page.evaluate(() => ({ ...window.__pending(), frame: window.__frames }));
        if (!p.drops && !p.queue) return;
        const now = Date.now();
        if (p.frame !== seen) [seen, seenAt] = [p.frame, now];
        if (p.drops + p.queue < least) [least, polls, from] = [p.drops + p.queue, 0, p.frame];
        last = `${p.drops} quedas e ${p.queue} na fila, menor total ${least}, ${p.frame - from} quadros sem diminuir`;
        if (now - seenAt > FRAME_SILENCE) return void problems.push(`o jogo parou de desenhar (${last})`);
        if (++polls > SETTLE_STUCK && p.frame - from > SETTLE_FRAMES) break;
        await page.waitForTimeout(60);
      }
      problems.push(`as peças não terminaram de assentar (a fila parou de andar: ${last})`);
    };
    // Sorteio determinístico (mulberry32).
    let st = (c.rng ?? 1) >>> 0;
    const rnd = () => {
      st = (st + 0x6d2b79f5) >>> 0;
      let t = st;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const play = (m) => page.evaluate(([q, r, rot, undo]) => {
      const ok = window.__playMove(q, r, rot);
      // A carta fica registrada na jogada. O diálogo só aparece depois da animação, por isso usamos o gancho
      // que aceita a primeira carta pendente, sem jogar a peça que ele sugere. A recarga fica livre para desfazer.
      if (ok && undo) window.__bestMove();
      return ok;
    }, [...m, !!c.undo && new URLSearchParams(c.q).get('magra') === 'regional']);
    const played = [];
    let wetTouches = 0;
    if (c.best) {
      let extra = -1;
      for (let i = 0; i < c.best && (!c.wonderRequired || extra < c.after); i++) {
        const m = await page.evaluate(() => window.__bestMove());
        if (!m || !(await play(m))) break;
        played.push(m);
        await settle();
        if (extra >= 0) extra++;
        else if (c.wonderRequired && await page.evaluate(() => !!window.__span())) extra = 0;
      }
    } else if (c.moves) {
      for (const m of c.moves) {
        if (!(await play(m))) problems.push(`a jogada ${m} não foi aceita`);
        else played.push(m);
        if (!c.fast) await settle();
        // Na jogada em que a linha nasce, o trem entra e o aviso sai já ali, sem esperar o próximo pouso.
        if (c.trainAt === played.length) {
          const [train, told] = await page.evaluate(() => [!!window.__trem(0, 0, 0), window.__toasts().log.some((t) => t.includes('ferrovia chegou'))]);
          if (!train) problems.push('a linha ficou pronta e o trem não entrou');
          if (!told) problems.push('a linha nasceu sem o aviso');
        }
      }
    } else {
      for (let i = 0; i < c.fuzz; i++) {
        // Com `water`, prefere uma jogada que encoste água em água (onde a corredeira pode nascer).
        const all = await page.evaluate(({ village, undo }) => {
          if (undo) window.__bestMove(); // Fecha as escolhas de era antes de sortear a jogada.
          return window.__legalMoves().map((x) => [...x, village ? window.__villageTouch(...x) : window.__waterTouch(...x)]);
        }, { village: !!c.village, undo: !!c.undo });
        // Com `village`, prefere uma jogada que encoste vila no pé de outra peça (onde a cordada pode nascer).
        const wet = c.water || c.village ? all.filter((x) => x[3] > 0) : [];
        const list = wet.length && rnd() < 0.85 ? wet : all;
        if (!list.length) break;
        const m = list[Math.floor(rnd() * list.length)];
        if (!(await play(m.slice(0, 3)))) break;
        played.push(m.slice(0, 3));
        if (m[3] > 0 && !c.village) wetTouches++;
        if (!c.fast) await settle();
      }
    }
    if (c.undo) await page.evaluate(() => { window.__bestMove(); }); // Fecha a última carta antes do replay.
    await settle();
    if (c.undo && c.fuzz && played.length !== c.fuzz) problems.push(`roteiro incompleto: ${played.length} de ${c.fuzz} jogadas`);
    if (c.ascentRequired) {
      const a = await page.evaluate(() => window.__ascents());
      if (!a.paths || !a.played) problems.push(`o caso dirigido não exercitou a cordada (${a.paths} trilhas, ${a.played} subidas ao vivo)`);
      else note += `${a.paths} trilhas de cordada, ${a.played} subidas ao vivo; `;
    }
    if (c.closeRequired) {
      // Dois quadros para o empréstimo pegar as árvores das últimas peças.
      await page.waitForFunction(() => window.__arvores().lent > 0, null, { timeout: TIMEOUT }).catch(() => {});
      const t = await page.evaluate(() => window.__arvores());
      if (!t.on || !t.lent) problems.push('o caso não exercitou as árvores de perto (nenhuma emprestada)');
      else note += `${t.lent} árvores de perto em ${t.pools} lotes; `;
    }
    if (c.wonderRequired) {
      const sp = await page.evaluate(() => window.__span());
      if (!sp || !sp.bays) problems.push('o caso dirigido não chegou à maravilha de paisagem');
      else note += `${sp.kind ?? 'viaduto'} de ${sp.cells.length} casas, ${sp.bays} arcos, ${Math.round(sp.tris)} triângulos; `;
    }
    const inc = await page.evaluate(() => window.__sceneSig());
    const incSpan = c.wonderRequired ? await page.evaluate(() => JSON.stringify(window.__span()?.cells)) : '';
    await page.evaluate(() => window.__rebuildScene());
    await settle();
    const full = await page.evaluate(() => window.__sceneSig());
    for (const [phase, scene] of [['incremental', inc], ['reconstrução', full]]) {
      if (Object.keys(scene.pieces).length !== scene.settled) problems.push(`${phase}: a assinatura não tem uma chave por peça assentada`);
    }
    for (const d of [...diffPieces(inc, full, checkWater), ...diffTotals(inc, full)]) problems.push(`incremental x integral: ${d}`);
    if (c.wonderRequired && incSpan !== (await page.evaluate(() => JSON.stringify(window.__span()?.cells)))) problems.push('a reconstrução escolheu outro vão para a maravilha');
    if (inc.orphans || full.orphans) problems.push(`instâncias órfãs: ${inc.orphans} / ${full.orphans}`);
    const wetPieces = Object.values(full.pieces).filter((p) => p.water && !p.water.startsWith('0:')).length;
    if (c.railRequired) {
      if (full.rails < 2) problems.push(`o caso não assentou ferrovia (${full.rails} peças)`);
      else note += `${full.rails} peças de trilho, `;
    }
    if (c.wetRequired && (!wetTouches || wetPieces < 2)) problems.push('o caso dirigido deixou de exercitar um encaixe de água');
    const foam = Object.values(full.pieces).filter((p) => p.falls && p.falls.foam > 0).length;
    note += `${played.length} jogadas, ${Object.keys(full.pieces).length} peças, ${full.smokeTotal} chaminés, ${full.mistTotal} névoas, ${foam} com corredeira, ${wetPieces} com água, ${wetTouches} jogadas com encaixe de água`;
    // Recarga: o replay do save reconstrói a mesma cena.
    await page.evaluate(() => window.__replayScene());
    await settle();
    const rep = await page.evaluate(() => window.__sceneSig());
    if (Object.keys(rep.pieces).length !== rep.settled) problems.push('recarga: a assinatura não tem uma chave por peça assentada');
    for (const d of [...diffPieces(rep, full, checkWater), ...diffTotals(rep, full)]) problems.push(`recarga x integral: ${d}`);
    if (c.undo) {
      if (!played.length) throw new Error('o cenário não fez nenhuma jogada para desfazer');
      if (c.eraRequired) {
        const living = await page.evaluate(() => window.__living());
        if (rep.era < c.eraRequired || !living.on || !living.stages[3]) {
          problems.push(`o Zen não chegou à era ${c.eraRequired} com Paisagem viva madura (era ${rep.era}, estágios ${living.stages})`);
        } else note += `; Zen na era ${rep.era} com ${living.stages[3]} peças no estágio 3`;
      }
      if (c.siteRequired) {
        if (!rep.sitesFound) problems.push('o caso não descobriu nenhum sítio');
        else note += `; ${rep.sitesFound} sítio(s) descoberto(s)`;
      }
      if (c.portsRequired && rep.ports !== 3) problems.push(`Entrepostos sem os três cais: ${rep.ports}`);
      const result = await page.evaluate(() => window.__undoMove());
      if (!result.undone || result.incremental !== !c.rebuildOnUndo) throw new Error(`caminho inesperado no desfazer: ${JSON.stringify(result)}`);
      note += c.rebuildOnUndo ? '; desfazer com reconstrução' : '; desfazer incremental';
      await settle();
      const undone = await page.evaluate(() => window.__sceneSig());
      if (undone.settled !== full.settled - 1) problems.push('o desfazer não retirou exatamente uma peça');
      await page.evaluate(() => window.__rebuildScene());
      await settle();
      if (await page.evaluate(() => window.__tiles().length) !== rep.settled - 1) problems.push('desfazer não retirou exatamente uma peça');
      const prefix = await page.evaluate(() => window.__sceneSig());
      for (const d of [...diffPieces(undone, prefix, checkWater), ...diffTotals(undone, prefix)]) problems.push(`desfazer x reconstrução do prefixo: ${d}`);
      // A peça da vez volta a ser a mesma. A última jogada, refeita, deve reproduzir a cena inicial.
      if (!(await play(played[played.length - 1]))) problems.push('a última jogada não pôde ser refeita depois do desfazer');
      await page.evaluate(() => { window.__bestMove(); });
      await settle();
      const redo = await page.evaluate(() => window.__sceneSig());
      if (Object.keys(redo.pieces).length !== redo.settled) problems.push('desfazer e refazer: a assinatura não tem uma chave por peça assentada');
      for (const d of [...diffPieces(redo, full, checkWater), ...diffTotals(redo, full)]) problems.push(`desfazer e refazer x integral: ${d}`);
    }
  } catch (e) {
    problems.push(`erro no teste: ${String(e).slice(0, 300)}`);
  }
  problems.push(...errors);
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  if (problems.length) {
    failed++;
    console.error(`FALHOU ${c.name} (${secs}s) ${note}`);
    for (const p of problems.slice(0, 14)) console.error('  ' + p);
    if (problems.length > 14) console.error(`  ... e mais ${problems.length - 14}`);
  } else console.log(`ok ${c.name} (${secs}s): ${note}`);
  await page.close();
}
await browser.close();
server.close();
if (failed) {
  console.error(`${failed} caso(s) da cena com diferença`);
  process.exit(1);
}
console.log('cena incremental = reconstrução integral em todos os casos');
