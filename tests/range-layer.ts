// Camada da cordilheira (src/render/rangeLayer.ts) em Node, sem GPU: o que ela desenha é sempre o que `rangeSites` manda para a
// semente e o tema DE AGORA. Uma camada que já viveu outra partida ou outro tema tem de desenhar o mesmo que uma recém-criada (o
// defeito que a revisão do PR #179 achou: a casa da grade guardava o maciço antigo e recebia a escala do novo). Confere também as
// matrizes das instâncias, o recuo pelo `dt` do mundo e o limite da câmera pelo tempo real.
import * as THREE from 'three/webgpu';
import { MASSIF_CELLS, MASSIF_CELLS_LIGHT, massifMould } from '../src/core/massif';
import { rangeSites, type RangeSpec } from '../src/core/ranges';
import { RangeLayer } from '../src/render/rangeLayer';

let failed = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed++;
    if (failed <= 12) console.error('FALHOU:', msg);
  }
};

const ALPES: RangeSpec = { height: 6.4, density: 0.72, spread: 1.1, form: 'serra' };
const EGITO: RangeSpec = { height: 3.2, density: 0.55, spread: 1.5, form: 'mesa' };
const ORIENTE: RangeSpec = { height: 3.4, density: 0.6, spread: 1.3, form: 'domo', giant: { form: 'vulcao', scale: 1.9, share: 0.2 } };
/** Tabuleiro em espiral de `n` casas a partir da origem. */
function board(n: number) {
  const out = [{ q: 0, r: 0 }];
  const dirs = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
  for (let ring = 1; out.length < n; ring++) {
    let q = -ring, r = ring;
    for (const [dq, dr] of [dirs[5], dirs[0], dirs[1], dirs[2], dirs[3], dirs[4]]) {
      for (let k = 0; k < ring && out.length < n; k++) {
        out.push({ q, r });
        q += dq;
        r += dr;
      }
    }
  }
  return out;
}

const sig = (layer: RangeLayer) =>
  layer
    .drawn()
    .map((m) => [m.key, m.form, m.kind, ...[m.x, m.z, m.ry, m.r, m.h].map((v) => v.toFixed(5))].join(' '))
    .sort()
    .join('\n');
/** O que as leis mandam desenhar, escrito a partir de `rangeSites` (sem passar pela camada). */
const want = (seed: number, tiles: { q: number; r: number }[], spec: RangeSpec) =>
  rangeSites(seed, tiles, spec)
    .map((m) => [m.site.i + ',' + m.site.j, m.site.form, m.site.kind, ...[m.site.x, m.site.z, m.site.ry, m.site.r * m.scale, m.site.h * m.scale].map((v) => v.toFixed(5))].join(' '))
    .sort()
    .join('\n');
const fresh = (seed: number, tiles: { q: number; r: number }[], spec: RangeSpec) => {
  const layer = new RangeLayer();
  layer.configure(spec, false);
  layer.sync(seed, tiles, 0, true);
  layer.update(0, 0, null);
  return layer;
};

const small = board(19), big = board(37);

// 1. Camada nova = o que as leis mandam.
const a = fresh(7, small, ALPES);
check(a.drawn().length > 20, `poucos maciços desenhados (${a.drawn().length})`);
check(sig(a) === want(7, small, ALPES), 'a camada nova não desenha o que as leis mandam');

// 2. Partida nova com outra semente na mesma camada: nada da semente antiga pode sobrar.
const b = fresh(3, small, ALPES);
b.sync(7, small, 0, true);
b.update(0, 0, null);
check(sig(b) === sig(a), 'depois de trocar de semente a camada guarda maciços da partida anterior');

// 3. Troca de tema na mesma camada (Alpes para Egito e de volta).
const c = fresh(7, small, ALPES);
c.configure(EGITO, false);
c.sync(7, small, 0, true);
c.update(0, 0, null);
check(sig(c) === want(7, small, EGITO), 'depois de trocar de tema a camada guarda o tamanho dos maciços do tema anterior');
c.configure(null, false);
check(c.drawn().length === 0 && !c.on, 'tema sem cordilheira ainda desenha maciços');
c.configure(ALPES, false);
c.sync(7, small, 0, true);
c.update(0, 0, null);
check(sig(c) === sig(a), 'voltar ao tema não devolve a mesma serra');

// 3b. Tema de outra forma (mesas) e tema com gigantes (morros e vulcões): os lotes trocam de molde, e a lista é a do tema de agora.
{
  const tris = (layer: RangeLayer) => layer.group.children.map((m) => (m as THREE.InstancedMesh).geometry.getAttribute('position').count / 3).join(' ');
  const g = fresh(7, small, ALPES);
  const alpine = tris(g);
  g.configure(ORIENTE, false);
  g.sync(7, small, 0, true);
  g.update(0, 0, null);
  check(sig(g) === want(7, small, ORIENTE), 'depois de trocar para um tema de outra forma a camada não desenha a serra dele');
  check(tris(g) !== alpine && tris(g) === tris(fresh(7, small, ORIENTE)), 'os lotes não trocaram de molde com a forma do tema');
  check(g.drawn().some((m) => m.form === 'vulcao' && m.kind === 2) && g.drawn().every((m) => (m.form === 'vulcao') === (m.kind === 2)), 'os gigantes não estão (só) no último molde');
  // Molde cheio para o leve (troca de qualidade) com a camada viva: os mesmos maciços, em lotes mais leves.
  const full = g.stats().tris;
  g.configure(ORIENTE, true);
  g.sync(7, small, 0, true);
  g.update(0, 0, null);
  check(sig(g) === want(7, small, ORIENTE) && g.stats().tris < full * 0.7 && g.stats().draws === 3, `molde leve: a serra mudou ou não ficou mais leve (${g.stats().tris} de ${full})`);
  // Desliga e religa sem sincronizar no meio (o caminho da maquete): nada desenhado enquanto desligada, a mesma serra na volta.
  g.configure(null, true);
  g.configure(ORIENTE, false);
  check(g.drawn().length === 0, 'religar sem sincronizar desenhou maciços guardados');
  g.sync(7, small, 0, true);
  g.update(0, 0, null);
  check(sig(g) === want(7, small, ORIENTE) && g.stats().tris === full, 'religar depois da maquete não devolve a mesma serra');
  // A volta: de um tema com gigantes para um sem (o último lote deixa de ser vulcão e volta a ser serra).
  g.configure(ALPES, false);
  g.sync(7, small, 0, true);
  g.update(0, 0, null);
  check(sig(g) === want(7, small, ALPES) && tris(g) === alpine && g.drawn().every((m) => m.form === 'serra'), 'de volta do tema com gigantes a camada não desenha a serra de antes');
}

// 4. Troca de semente sem ser instantânea (não acontece hoje, mas a camada não pode misturar): cresce do zero até a serra certa.
const d = fresh(3, small, ALPES);
d.sync(7, small, 0, false);
for (let k = 0; k < 600; k++) d.update(1 / 60, 1 / 60, null);
check(sig(d) === sig(a), 'troca de semente animada não chega à serra certa');

// 5. As matrizes das instâncias levam exatamente os maciços de `drawn` (centro, raio do pé e altura).
{
  // As matrizes são float32: compara com tolerância, na ordem do centro (x, depois z).
  const got: number[][] = [];
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  let kinds = 0;
  for (const child of a.group.children) {
    const mesh = child as THREE.InstancedMesh;
    if (mesh.count > 0) kinds++;
    for (let k = 0; k < mesh.count; k++) {
      mesh.getMatrixAt(k, m4);
      m4.decompose(p, q, s);
      check(Math.abs(s.x - s.z) < 1e-4 && Math.abs(p.y) < 1e-9, 'instância com pé oval ou fora do chão');
      got.push([p.x, p.z, s.x, s.y]);
    }
  }
  const exp = a.drawn().map((m) => [m.x, m.z, m.r, m.h]);
  const order = (u: number[], v: number[]) => u[0] - v[0] || u[1] - v[1];
  got.sort(order);
  exp.sort(order);
  check(got.length === exp.length && got.every((g, k) => g.every((v, n) => Math.abs(v - exp[k][n]) < 1e-3)), 'as matrizes das instâncias não batem com os maciços da lista');
  check(kinds === 3 && a.stats().draws === 3 && a.stats().shown === a.drawn().length, `lotes ou contagem errados (${kinds} moldes, ${JSON.stringify(a.stats())})`);
}

// 6. O tabuleiro cresce: com o mundo parado (dt = 0, modo foto) nada anda; com o `dt` do mundo a serra chega ao tamanho novo,
// e a meio caminho nenhum maciço fica maior do que era nem menor do que vai ficar.
{
  const e = fresh(7, small, ALPES);
  const before = new Map(e.drawn().map((m) => [m.key, m.h]));
  e.sync(7, big, 0, false);
  for (let k = 0; k < 120; k++) e.update(0, 1 / 60, null);
  check(sig(e) === sig(a), 'a serra recuou com o mundo parado (tem de andar pelo dt do mundo, não pelo tempo real)');
  for (let k = 0; k < 6; k++) e.update(1 / 60, 1 / 60, null);
  const goal = new Map(rangeSites(7, big, ALPES).map((m) => [m.site.i + ',' + m.site.j, m.site.h * m.scale]));
  let moving = 0;
  for (const m of e.drawn()) {
    const was = before.get(m.key) ?? 0, to = goal.get(m.key) ?? 0;
    check(m.h <= Math.max(was, to) + 1e-6 && m.h >= Math.min(was, to) - 1e-6, `maciço ${m.key} fora do caminho entre ${was.toFixed(2)} e ${to.toFixed(2)}: ${m.h.toFixed(2)}`);
    if (Math.abs(m.h - to) > 1e-3) moving++;
  }
  check(moving > 0, 'a serra pulou para o tamanho novo em vez de andar');
  for (let k = 0; k < 600; k++) e.update(1 / 60, 1 / 60, null);
  check(sig(e) === want(7, big, ALPES), 'a serra não chegou ao tamanho que as leis mandam para o tabuleiro maior');
}

// 7. Câmera rasante de um lado: ela só baixa maciços (nunca aumenta), baixa já no primeiro quadro depois de uma troca instantânea
// (sem piscar no tamanho cheio) e responde com o mundo parado.
{
  const view = { x: 0, y: 2.2, z: 26, tx: 0, tz: 0 };
  const f = new RangeLayer();
  f.configure(ALPES, false);
  f.sync(7, small, 0, true);
  f.update(0, 0, view);
  const full = new Map(a.drawn().map((m) => [m.key, m.h]));
  let lower = 0;
  for (const m of f.drawn()) {
    const top = full.get(m.key) ?? 0;
    check(m.h <= top + 1e-6, `a câmera aumentou o maciço ${m.key}`);
    if (m.h < top - 0.05) lower++;
  }
  check(lower > 0 && f.drawn().length <= a.drawn().length, 'a câmera rasante não baixou nenhum maciço no primeiro quadro');
  // O que a câmera promete, conferido com os vértices do molde: de um maciço que está bem entre a câmera e o alvo, nenhum ponto
  // passa do raio que sai da câmera e chega ao chão na borda protegida do tabuleiro (a `d` - 2,75 do eixo dele, do outro lado).
  const hexAt = (t: { q: number; r: number }) => ({ x: 1.5 * t.q, z: Math.sqrt(3) * (t.r + t.q / 2) });
  let rays = 0;
  for (const m of f.drawn()) {
    const cx = view.x - m.x, cz = view.z - m.z, tx = view.tx - m.x, tz = view.tz - m.z;
    const dc = Math.hypot(cx, cz);
    if ((cx * tx + cz * tz) / (dc * Math.hypot(tx, tz)) > -0.3) continue;
    const d = Math.min(...small.map((t) => Math.hypot(hexAt(t).x - m.x, hexAt(t).z - m.z)));
    const reach = Math.max(0.5, d - 2.75), ray = view.y / Math.max(1, dc + reach);
    if (ray >= 0.58) continue;
    rays++;
    for (const cells of [MASSIF_CELLS, MASSIF_CELLS_LIGHT]) {
      const { pos } = massifMould(m.form, m.kind, cells);
      for (let k = 0; k < pos.length; k += 3) {
        if (pos[k + 1] <= 0) continue;
        const over = pos[k + 1] * m.h + ray * Math.hypot(pos[k], pos[k + 2]) * m.r - ray * reach;
        check(over <= 1e-6, `maciço ${m.key} passa ${over.toFixed(3)} do raio da câmera rasante`);
      }
    }
  }
  check(rays >= 3, `poucos maciços entre a câmera rasante e o alvo para conferir (${rays})`);
  // De volta ao alto, com o mundo parado: a serra volta ao tamanho de regra pelo tempo real.
  for (let k = 0; k < 600; k++) f.update(0, 1 / 60, { x: 0, y: 60, z: 1, tx: 0, tz: 0 });
  check(sig(f) === sig(a), 'com a câmera de volta ao alto a serra não volta ao tamanho de regra');
}

console.log(`camada da cordilheira: ${a.drawn().length} maciços com 19 peças, ${rangeSites(7, big, ALPES).length} com 37; troca de semente, de tema, recuo e câmera conferidos`);
if (failed) {
  console.error(`${failed} falha(s)`);
  process.exit(1);
}
