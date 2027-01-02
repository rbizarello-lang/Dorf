// Envio dos lotes da vida à GPU (`AnimPool` em src/render/life.ts), em Node, sem GPU. Desde o ponto 5 da auditoria (dezembro
// de 2026) o lote só manda a faixa das instâncias que mudaram (`addUpdateRange`). O three manda as faixas quando DESENHA a malha
// e só então as limpa; malha escondida não é desenhada. A revisão do PR #228 achou o defeito: cada `commit` trocava a faixa
// pendente pela nova, e o lote que voltava à vista mandava só a última (peixes e galinhas são atualizados escondidos).
// Aqui uma "GPU" de mentira faz o que o three faz (primeiro envio inteiro; depois, com a versão mudada, só as faixas, ou tudo
// se não houver faixa; limpa as faixas) e, depois de cada quadro desenhado, a cópia dela tem de ser igual à da CPU.
// Desde 22/12/2026 as matrizes são atributos da geometria (`im0` a `im3`, src/render/kitMesh.ts). Desde 02/01/2027 a do quadro
// anterior (`ip0` a `ip3`, o vetor de movimento do TRAA) não sobe mais: é copiada dentro da placa, depois do desenho
// (`copyPrevious`). A conta daqui guarda o que foi desenhado no quadro passado e exige que a GPU leia exatamente isso como posição
// anterior, com a cópia do WebGL2 e com a do WebGPU. No fim, uma cena de verdade do `Life` roda 2.000 quadros contra a mesma GPU.
import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { copyPrevious, KitMesh } from '../src/render/kitMesh';
import { Lib } from '../src/render/lib';
import { AnimPool, Life } from '../src/render/life';
import { Pool } from '../src/render/pool';
import { buildTile } from '../src/render/tileBuilder';
import { groundOf } from '../src/render/walkGrid';
import { themeById } from '../src/themes/themes';

let failed = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed++;
    if (failed <= 12) console.error('FALHOU:', msg);
  }
};

type Attr = THREE.BufferAttribute | THREE.InterleavedBuffer;
const gpu = new Map<Attr, { version: number; data: Float32Array }>();
type Batch = AnimPool | Pool;
/** O buffer que o shader lê sob esse nome, com as quatro colunas da matriz no mesmo buffer. */
const matrixOf = (p: Batch, name: 'im' | 'ip') => {
  const cols = [0, 1, 2, 3].map((k) => p.mesh.geometry.getAttribute(`${name}${k}`) as THREE.InterleavedBufferAttribute);
  check(cols.every((c, k) => c.data === cols[0].data && c.offset === k * 4 && c.itemSize === 4), `as colunas de ${name} não são as da mesma matriz`);
  return cols[0].data;
};
const attrsOf = (p: Batch): Attr[] => [matrixOf(p, 'im'), p.mesh.geometry.getAttribute('iColor') as THREE.BufferAttribute];
/** As matrizes de cada malha no último quadro desenhado. */
const lastDrawn = new Map<THREE.Object3D, Float32Array>();
/** Bytes que subiram da CPU e bytes copiados dentro da placa, desde o começo. */
let sent = 0, copied = 0;
/** Os buffers soltos no `dispose` e os envios que a "placa" recusou por usar um deles. */
const destroyed = new Set<Float32Array>();
let lost = 0;

/** O envio do three: o primeiro inteiro; depois, com a versão mudada, só as faixas, ou tudo se não houver faixa; e as limpa. */
function upload(a: Attr) {
  const arr = a.array as Float32Array;
  const g = gpu.get(a);
  if (!g) gpu.set(a, { version: a.version, data: arr.slice() });
  else if (g.version !== a.version) {
    if (!a.updateRanges.length) g.data.set(arr), (sent += arr.byteLength);
    else for (const r of a.updateRanges) g.data.set(arr.subarray(r.start, r.start + r.count), r.start), (sent += r.count * 4);
    g.version = a.version;
  }
  a.clearUpdateRanges();
}

const move = (from: Float32Array, at: number, to: Float32Array, dst: number, n: number) => {
  check(n > 0 && at % 4 === 0 && dst % 4 === 0 && n % 4 === 0, `cópia desalinhada: ${at}, ${dst}, ${n} bytes`);
  to.set(from.subarray(at / 4, (at + n) / 4), dst / 4);
  copied += n;
};
const held = (of: Attr) => gpu.get(of)?.data;
/** Os dois renderizadores de mentira que `copyPrevious` conhece. */
const bound: Float32Array[] = [];
const webgl = {
  backend: {
    get: (of: Attr) => ({ bufferGPU: held(of) }),
    gl: {
      COPY_READ_BUFFER: 0,
      COPY_WRITE_BUFFER: 1,
      bindBuffer: (to: number, b: Float32Array) => (bound[to] = b),
      copyBufferSubData: (from: number, to: number, at: number, dst: number, n: number) => move(bound[from], at, bound[to], dst, n),
    },
  },
};
const webgpu = {
  backend: {
    get: (of: Attr) => ({ buffer: held(of) }),
    device: {
      createCommandEncoder: () => {
        const ops: Parameters<typeof move>[] = [];
        return { copyBufferToBuffer: (...op: Parameters<typeof move>) => ops.push(op), finish: () => ops };
      },
      queue: {
        submit: (all: Parameters<typeof move>[][]) => {
          const ops = all.flat();
          // Como no WebGPU: o envio com um buffer destruído é recusado inteiro.
          if (ops.some(([from, , to]) => destroyed.has(from) || destroyed.has(to))) lost++;
          else ops.forEach((op) => move(...op));
        },
      },
    },
  },
};
let renderer: object = webgl;

const optional = (p: { mesh: KitMesh }, name: string) => p.mesh.geometry.getAttribute(name) as THREE.BufferAttribute | undefined;

/** O que o renderizador faz com os buffers de uma malha à vista: envia, lê a posição anterior no desenho e avisa o lote. */
function render(p: Batch, what = '') {
  if (!p.mesh.visible) return;
  const prev = matrixOf(p, 'ip');
  for (const a of [...attrsOf(p), prev, optional(p, 'iPose'), optional(p, 'iGraze')]) if (a) upload(a);
  const was = lastDrawn.get(p.mesh), read = gpu.get(prev)!.data;
  if (was) for (let k = 0; k < p.count * 16; k++) if (read[k] !== was[k]) {
    check(false, `${what}: a posição anterior da instância ${k >> 4} não é a do quadro passado`);
    break;
  }
  lastDrawn.set(p.mesh, gpu.get(matrixOf(p, 'im'))!.data.slice());
  // O que o nó do material faz depois de desenhar a malha (`OnAfterObjectUpdate`).
  p.mesh.instanceMatrix.settle();
}

/** Um quadro desenhado de um lote só: o desenho e, depois dele, as cópias (`World.tick`). */
function draw(p: Batch) {
  render(p);
  copyPrevious(renderer);
}

/** A GPU tem o que a CPU tem, nas instâncias desenhadas. */
function same(p: Batch, what: string) {
  const [m, c] = attrsOf(p);
  for (const [a, size] of [[m, 16], [c, 3]] as const) {
    const g = gpu.get(a);
    if (!g) {
      check(false, `${what}: o buffer nunca foi enviado`);
      continue;
    }
    const cpu = a.array as Float32Array;
    let bad = -1;
    for (let k = 0; k < p.count * size && bad < 0; k++) if (g.data[k] !== cpu[k]) bad = Math.floor(k / size);
    check(bad < 0, `${what}: instância ${bad} da ${size === 16 ? 'matriz' : 'cor'} ficou velha na GPU`);
  }
}

let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pose = () => new THREE.Matrix4().compose(new THREE.Vector3(rnd() * 9, rnd(), rnd() * 9), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6), new THREE.Vector3(1, 1, 1));
const tint = () => new THREE.Color(rnd(), rnd(), rnd());

const parent = new THREE.Object3D();
const pool = new AnimPool(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicNodeMaterial(), parent, 32);
const poses: THREE.Matrix4[] = [];
const colors: THREE.Color[] = [];

// 1. Lote à vista: tudo enviado.
for (let i = 0; i < 12; i++) {
  poses[i] = pose();
  colors[i] = tint();
  pool.set(i, poses[i], colors[i]);
}
pool.commit();
draw(pool);
same(pool, 'lote novo');

// 2. Nada mudou: nem a versão dos buffers muda (nada vai à GPU).
const before = attrsOf(pool).map((a) => a.version);
for (let i = 0; i < 12; i++) pool.set(i, poses[i], colors[i]);
pool.commit();
check(attrsOf(pool).every((a, k) => a.version === before[k]), 'instâncias iguais às do quadro anterior marcaram o buffer para envio');
draw(pool);
same(pool, 'quadro parado');

// 3. Só uma instância anda: a faixa é só ela.
poses[5] = pose();
pool.set(5, poses[5], colors[5]);
pool.commit();
const r = pool.mesh.instanceMatrix.updateRanges;
check(r.length === 1 && r[0].start === 5 * 16 && r[0].count === 16, `uma instância mudou e a faixa da matriz é ${JSON.stringify(r)}`);
check(!(pool.mesh.geometry.getAttribute('iColor') as THREE.BufferAttribute).updateRanges.length, 'a cor não mudou e foi marcada para envio');
draw(pool);
same(pool, 'uma instância andou');

// 4. Lote escondido por vários quadros, mudando instâncias diferentes em cada um (o defeito da revisão), e de volta à vista.
pool.mesh.visible = false;
const frames: [number, boolean][] = [[2, false], [9, true], [0, false], [11, true]];
for (const [i, recolor] of frames) {
  poses[i] = pose();
  if (recolor) colors[i] = tint();
  pool.set(i, poses[i], colors[i]);
  pool.commit();
  draw(pool);
  for (const a of attrsOf(pool)) check(a.updateRanges.length <= 1, `lote escondido juntou ${a.updateRanges.length} faixas (deveria ser uma só)`);
}
pool.commit();
draw(pool);
pool.mesh.visible = true;
draw(pool);
same(pool, 'lote que voltou à vista');

// 5. A contagem cai e volta a subir: a instância que ficou de fora e não mudou continua certa na GPU.
pool.commit(4);
draw(pool);
pool.set(7, poses[7], colors[7]);
poses[8] = pose();
pool.set(8, poses[8], colors[8]);
pool.commit(12);
draw(pool);
same(pool, 'contagem que caiu e voltou');

// 6. O lote cresce além da capacidade (`ensure` troca a malha): o buffer novo vai inteiro, escondido ou não.
const old = pool.mesh;
pool.mesh.visible = false;
for (let i = 12; i < 40; i++) {
  poses[i] = pose();
  colors[i] = tint();
  pool.set(i, poses[i], colors[i]);
}
pool.commit();
check(pool.mesh !== old && pool.count === 40, 'o lote não cresceu');
pool.mesh.visible = true;
draw(pool);
same(pool, 'lote que cresceu');
for (let i = 0; i < 40; i++) {
  const e = pool.mesh.instanceMatrix.array as Float32Array;
  const want = poses[i].elements;
  let ok = true;
  for (let k = 0; k < 16; k++) ok &&= e[i * 16 + k] === Math.fround(want[k]);
  check(ok, `a CPU perdeu a matriz da instância ${i} no crescimento`);
}

// 7. Teto de bytes num cenário fixo: de 64 instâncias, as 40 primeiras andam todo quadro. Sobe a faixa delas e mais nada: a
// anterior é copiada na placa. Reenviá-la dobraria a conta.
for (const r of [webgl, webgpu]) {
  renderer = r;
  const crowd = new AnimPool(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial(), parent, 64);
  const at = Array.from({ length: 64 }, pose);
  const frame = () => {
    for (let i = 0; i < 64; i++) crowd.set(i, at[i]);
    crowd.commit();
    draw(crowd);
  };
  frame();
  const s0 = sent, c0 = copied;
  for (let f = 0; f < 30; f++) {
    for (let i = 0; i < 40; i++) at[i] = pose();
    frame();
    same(crowd, 'multidão');
  }
  check(sent - s0 === 30 * 40 * 64, `a multidão mandou ${(sent - s0) / 30} bytes por quadro, e não ${40 * 64}`);
  check(copied - c0 === 30 * 40 * 64, `a placa copiou ${(copied - c0) / 30} bytes por quadro para a anterior, e não ${40 * 64}`);
  // Quem para não sobe nem é copiado, a não ser uma vez: o quadro em que a anterior alcança a atual já saiu.
  const s1 = sent, c1 = copied;
  frame();
  frame();
  check(sent === s1 && copied === c1, 'multidão parada voltou a subir ou a copiar');
}
renderer = webgl;

// Lote descartado entre o desenho e a cópia (o preparo dos materiais). O three destrói os buffers e, no WebGPU, deixa as entradas
// deles: um comando com um buffer destruído reprova o envio inteiro. A cópia do lote sai da fila e a dos outros acontece.
for (const r of [webgl, webgpu]) {
  renderer = r;
  const lots = [0, 1].map(() => new AnimPool(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial(), parent, 4));
  const [gone, kept] = lots;
  for (const p of lots) {
    p.set(0, pose());
    p.commit();
    draw(p);
  }
  // Os dois desenhados no mesmo quadro, com as cópias à espera.
  for (const p of lots) {
    p.set(0, pose());
    p.commit();
    render(p);
  }
  for (const name of ['im', 'ip'] as const) destroyed.add(held(matrixOf(gone, name))!);
  gone.mesh.geometry.dispose();
  const c = copied, l = lost;
  copyPrevious(renderer);
  check(lost === l, 'a cópia usou um buffer destruído');
  check(copied - c === 64 && held(matrixOf(kept, 'ip'))!.every((v, k) => k >= 16 || v === held(matrixOf(kept, 'im'))![k]), 'o descarte de um lote perdeu a cópia de outro');
}
renderer = webgl;

// A cópia vem depois do desenho e no mesmo quadro (`World.tick`): antes dele a placa leria como anterior a matriz de agora, e no
// quadro seguinte o buffer da atual já teria a matriz nova. Sem GPU nem `World` em Node, a ordem se confere no fonte.
{
  const src = readFileSync(new URL('../src/render/world.ts', import.meta.url), 'utf8');
  const at = (what: string) => {
    check(src.split(what).length === 2, `World.tick: esperado um só \`${what}\``);
    return src.indexOf(what);
  };
  const order = [at('this.post.pipeline.render()'), at('this.renderer.render(this.scene, this.camera)'), at('copyPrevious(this.renderer)'), at('sweepRetired()'), at('.__quadro?.(this)')];
  check(order.every((v, k) => !k || v > order[k - 1]), 'World.tick: a cópia da matriz anterior saiu do lugar (depois do desenho, antes do fim do quadro)');
}

// Vagas que trocam de dono sem ninguém andar (`viewLots.ts`): com `settle(1)`, a anterior é a atual já neste desenho.
{
  const p = new AnimPool(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial(), parent, 8);
  const at = Array.from({ length: 8 }, pose);
  at.forEach((m, i) => p.set(i, m));
  p.commit();
  draw(p);
  at.forEach((_, i) => p.set(i, at[7 - i]));
  p.commit();
  p.mesh.instanceMatrix.settle(1);
  lastDrawn.set(p.mesh, (p.mesh.instanceMatrix.array as Float32Array).slice());
  draw(p);
  same(p, 'vagas trocadas');
}

// A queda põe a lavoura no fim do lote. A encosta refaz as vizinhas antes
// de o renderizador desenhar a primeira faixa de matrizes e cores.
const field = new Pool(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial(), parent, true, 16);
for (let i = 0; i < 8; i++) field.add(pose(), tint());
field.flush();
draw(field);
field.add(pose(), tint());
field.flush();
field.set(2, pose(), tint());
field.flush();
draw(field);
same(field, 'lavoura e vizinha no mesmo quadro');
field.mesh.visible = false;
for (const i of [4, 7, 1]) {
  field.set(i, pose(), tint());
  field.flush();
  draw(field);
}
for (const a of attrsOf(field)) check(a.updateRanges.length === 1, 'lavoura escondida acumulou várias faixas');
field.mesh.visible = true;
draw(field);
same(field, 'lavoura que voltou à vista');
field.set(3, pose(), tint());
field.flush();
check(field.mesh.instanceMatrix.updateRanges[0].count === 16, 'lavoura reenviou a faixa anterior já desenhada');
draw(field);
same(field, 'lavoura com uma planta alterada');
// O zoom troca a forma do lote e, antes de qualquer desenho, a queda mexe em outra planta: o reenvio inteiro da malha que volta não
// pode virar só a faixa dessa planta.
const near = new THREE.BoxGeometry(), far = new THREE.BoxGeometry();
field.retarget(far, true);
draw(field);
field.set(6, pose(), tint());
field.flush();
draw(field);
field.retarget(near, true);
draw(field);
for (const i of [0, 5]) field.set(i, pose(), tint());
field.flush();
draw(field);
field.retarget(far, true);
field.retarget(near, true);
field.set(1, pose(), tint());
field.flush();
field.retarget(far, true);
field.set(7, pose(), tint());
field.flush();
draw(field);
same(field, 'lote que trocou de forma e mudou no mesmo quadro');
field.dispose();

// Quem marca duas faixas separadas no mesmo quadro (sem o `widen`) também tem as duas na posição anterior do quadro seguinte.
{
  const lot = new KitMesh(new THREE.BufferGeometry(), new THREE.MeshBasicNodeMaterial(), 8), im = lot.instanceMatrix;
  const prev = (lot.geometry.getAttribute('ip0') as THREE.InterleavedBufferAttribute).data, now = (lot.geometry.getAttribute('im0') as THREE.InterleavedBufferAttribute).data;
  upload(now);
  upload(prev);
  for (const i of [1, 5]) {
    lot.setMatrixAt(i, pose());
    im.addUpdateRange(i * 16, 16);
  }
  im.needsUpdate = true;
  upload(now);
  im.settle();
  copyPrevious(renderer);
  check((im.array as Float32Array).every((v, k) => held(prev)![k] === v), 'a posição anterior perdeu uma das duas faixas do quadro');
  check(!prev.updateRanges.length && prev.version === 0, 'a posição anterior foi marcada para subir da CPU');
  const c = copied;
  im.settle();
  copyPrevious(renderer);
  check(copied === c, 'a posição anterior foi copiada de novo sem nada ter mudado');
}

// 8. Uma cena de verdade: a vida da Holanda com 61 peças, 2.000 quadros, com o zoom indo e voltando (lotes que somem e voltam,
// contagens que caem). A cada quadro, o que a GPU tem é o que a CPU tem, e a anterior é a do quadro passado.
{
  Math.random = mulberry32(1);
  const theme = themeById('holanda'), lib = new Lib();
  lib.applyTheme(theme);
  const game = new Game(7, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('zen'), 7) }, []), rnd = mulberry32(5);
  while (game.current && game.board.list.length < 61) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    if (!game.place(m.q, m.r)) break;
  }
  const { board } = game;
  lib.setEra(board.era);
  const life = new Life(lib, new THREE.Group());
  life.reset(theme);
  for (const t of board.list) {
    const b = buildTile(t.def.edges, t.def.seed, theme, { detail: 1, houses: lib.houseMeta, continuous: true, center: t.index === 0, eraMark: t.eraMark });
    life.setGround(t.key, groundOf(b, t.def, t.rot, (k, side, sy) => lib.foot(k, side, sy), theme.vehicle === 'steam', () => null));
    const a = (t.rot * Math.PI) / 3, o = { x: 1.5 * t.q, z: Math.sqrt(3) * (t.r + t.q / 2) };
    const world = (x: number, z: number) => [o.x + x * Math.cos(a) - z * Math.sin(a), o.z + x * Math.sin(a) + z * Math.cos(a)];
    for (const d of b.decos) {
      const [x, z] = world(d.x, d.z);
      if (d.anim === 'spin') life.addSpinner('sails', new THREE.Matrix4().makeTranslation(x, d.y, z), new THREE.Vector3(0, 0, 1), 1);
      else if (d.anim === 'wander') life.addAnimal(x, d.y, z, -d.ry - a, d.sx, new THREE.Color(1, 1, 1), d.key);
    }
  }
  life.sync(board);
  const pools = (life as unknown as { pools: Map<string, AnimPool> }).pools;
  life.focus.dist = 20;
  let bad = failed, hidden = 0, shrunk = 0, most = 0, frames = 0;
  const count = new Map<AnimPool, number>();
  const s0 = sent, c0 = copied;
  for (let f = 0; f < 2000; f++, frames++) {
    const far = f % 500 >= 350;
    life.folkNear = life.fineNear = !far;
    renderer = f % 2000 < 1000 ? webgl : webgpu;
    life.update(1 / 60, far ? 60 : 20);
    for (const [key, p] of pools) {
      if (!p.mesh.visible) hidden++;
      if (p.count < (count.get(p) ?? 0)) shrunk++;
      count.set(p, p.count);
      render(p, key);
    }
    copyPrevious(renderer);
    for (const [key, p] of pools) {
      if (!p.mesh.visible) continue;
      same(p, `quadro ${f}, ${key}`);
      for (const name of ['iPose', 'iGraze']) {
        const a = optional(p, name), g = a && held(a);
        if (a && g) check((a.array as Float32Array).subarray(0, p.count * 4).every((v, k) => g[k] === v), `quadro ${f}, ${key}: ${name} velho na GPU`);
      }
    }
    most = Math.max(most, [...pools.values()].reduce((n, p) => n + p.count, 0));
    if (failed > bad + 3) break;
  }
  check(most > 150 && hidden > 0 && shrunk > 0, `a cena de verdade não exercitou o envio (${most} instâncias, ${hidden} lotes escondidos, ${shrunk} contagens que caíram)`);
  console.log(`life-upload: cena da Holanda, ${frames} quadros, até ${most} instâncias em ${pools.size} lotes; por quadro, ${((sent - s0) / frames / 1024).toFixed(1)} KB enviados e ${((copied - c0) / frames / 1024).toFixed(1)} KB copiados na placa`);
}

// Lotes diferentes dividem a montagem do material: nada na chave do three nem nos nomes dos atributos pode depender da malha.
const one = new KitMesh(new THREE.BufferGeometry(), new THREE.MeshBasicNodeMaterial(), 4), two = new KitMesh(new THREE.BufferGeometry(), one.material as THREE.Material, 900);
check(one.uuid === two.uuid && one.id !== two.id, 'o uuid do lote voltou a separar as montagens');
check(Object.keys(one.geometry.attributes).join() === Object.keys(two.geometry.attributes).join(), 'os atributos mudam com o lote');
check(!(one.instanceMatrix as { isInstancedBufferAttribute: boolean }).isInstancedBufferAttribute, 'o nó de instância do three voltou a valer para o lote');
// A matriz anterior só existe depois de lida, e o descarte da geometria mostra ao three tudo o que ele precisa soltar.
const names = (m: KitMesh) => Object.keys(m.geometry.attributes).filter((k) => k.startsWith('ip')).length;
check(names(one) === 0, 'a matriz anterior apareceu na enumeração antes do descarte');
one.geometry.getAttribute('ip0');
one.geometry.dispose();
two.geometry.dispose();
check(names(one) === 1 && names(two) === 0, 'o descarte não mostrou a matriz anterior lida (ou criou uma que ninguém leu)');

if (failed) {
  console.error(`life-upload: ${failed} falhas`);
  process.exit(1);
}
console.log('life-upload: ok (lote novo, parado, uma instância, escondido por 4 quadros, contagem que cai e volta, crescimento, posição anterior copiada na placa, teto de bytes, troca de forma, cena de verdade)');
