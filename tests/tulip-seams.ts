import { Board, DEFAULT_RULES } from '../src/core/board';
import { T, type TileDef } from '../src/core/tiles';
import { edgeMid, hexToWorld, hkey } from '../src/core/hex';
import type { LiveTile } from '../src/render/liveTile';
import { TULIP_AXIS_X, TULIP_AXIS_Z, TULIP_PITCH, TULIP_ROW_PITCH, TULIP_ROWS } from '../src/render/tulipFields';
import { tulipAlpha } from '../src/render/groundMesh';
import { groundMap } from '../src/render/groundMap';
import { seaMap } from '../src/render/seaMap';
import { World } from '../src/render/world';
import { THEMES } from '../src/themes/themes';

type Point = readonly [number, number];

function flowers(tile: LiveTile, q: number, r: number, rot: number): Point[] {
  const center = hexToWorld(q, r);
  const angle = rot * Math.PI / 3, c = Math.cos(angle), s = Math.sin(angle);
  return tile.build.decos.filter((d) => (base(d.key) === 'crop:tulip' || base(d.key) === 'crop:tulip-shoot')).map((d) => [
    center.x + d.x * c - d.z * s, center.z + d.x * s + d.z * c,
  ]);
}

const phase = ([x, z]: Point) => (x * TULIP_AXIS_X + z * TULIP_AXIS_Z) / TULIP_PITCH;
// A metade fina das plantas (`~`, nível de detalhe) é a mesma tulipa.
const base = (key: string) => key.replace(/~$/, '');
const format = (positions: Point[]) => positions.map(([x, z]) => `${(Math.round(x * 1000) / 1000 || 0).toFixed(3)},${(Math.round(z * 1000) / 1000 || 0).toFixed(3)}`).sort().join('|');

/** A pilha só monta a peça nova uns quadros depois da jogada (`SWAP_DELAY`, `preview.ts`): aqui os quadros são dados à mão. */
function swapPile(world: World) {
  for (let i = 0; i < 3; i++) world.preview.render(0);
}

function runCase(world: World, fluid: boolean, living: boolean) {
  const label = (fluid ? 'Fluido' : 'Clássico') + (living ? ' com Paisagem viva' : ' sem Paisagem viva');
  const observations: string[] = [];
  const errors: string[] = [];
  const check = (condition: boolean, message: string) => { if (!condition) errors.push(`${label}: ${message}`); };
  // As fileiras do canteiro, espelhadas em torno do centro dele.
  const rows = Array.from({ length: TULIP_ROWS }, (_, i) => 0.5 + (i - (TULIP_ROWS - 1) / 2) * TULIP_ROW_PITCH);
  const onRows = (positions: Point[], label: string, warped = false) => {
    // Variação transversal de 0,007, mais 0,001 para arredondamento e 0,003 para a inversão aproximada do Fluido.
    const tolerance = warped ? 0.011 : 0.008;
    check(positions.length >= 8, `${label}: só ${positions.length} tulipas`);
    const fractions = positions.map((p) => { const u = phase(p); return u - Math.floor(u); });
    const error = Math.max(...fractions.map((f) => Math.min(...rows.map((row) => Math.abs(f - row))))) * TULIP_PITCH;
    check(error <= tolerance, `${label}: tulipa a ${error.toFixed(4)} da fileira mundial`);
    check(rows.every((row) => fractions.some((f) => Math.abs(f - row) * TULIP_PITCH <= tolerance)), `${label}: faltou uma das fileiras`);
  };

  const internal = world as unknown as {
    ghostLayer: { ghost: LiveTile };
    drops: { live: LiveTile }[];
    preview: { tile: LiveTile };
    baked: Map<number, { vStart: number; vCount: number; chunk: { ground: { geometry: { getAttribute(name: string): { array: Uint16Array } } } } }>;
  };
  const theme = THEMES.find((t) => t.id === 'holanda')!;
  const def = (seed: number): TileDef => ({ seed, edges: Array<T>(6).fill(T.Field), quest: null });
  const a = def(11), b = def(123);
  const setup = () => {
    const board = new Board({ ...DEFAULT_RULES });
    board.placeRaw(0, 0, a, 1);
    return board;
  };
  const board = setup();
  const bakedStage = (q: number, r: number, stage: number, state: string) => {
    const rec = internal.baked.get(hkey(q, r))!;
    // A floração vai no alfa da cor do chão compacto (RGBA em 16 bits).
    const a = rec.chunk.ground.geometry.getAttribute('color').array;
    let ok = true;
    for (let k = rec.vStart; k < rec.vStart + rec.vCount; k++) ok &&= a[k * 4 + 3] === tulipAlpha(stage);
    check(ok, state);
  };
  world.setViva(living);
  world.setFluid(fluid);
  world.setTheme(theme, board);
  world.setPreview(b, 0, 8);
  swapPile(world);
  onRows(flowers(internal.preview.tile, 0, 0, 0), 'pilha');
  bakedStage(0, 0, living ? 0 : 3, 'estágio inicial do chão assentado');
  check(internal.preview.tile.build.tulipStage === (living ? 0 : 3), 'estágio inicial da pilha');
  // Sem encaixe, a maior parte são brotos (uma em cada três já abriu, menor).
  const count = (key: string) => internal.preview.tile.build.decos.filter((d) => base(d.key) === key).length;
  if (living) check(count('crop:tulip-shoot') > count('crop:tulip') && count('crop:tulip') > 0, 'a pilha inicial com Paisagem viva deve mostrar brotos e algumas flores');

  const ghostAt = (q: number, r: number, rot: number) => {
    const result = board.checkDef(q, r, b, rot);
    check(result.valid, `jogada inválida em (${q},${r}), giro ${rot}`);
    world.setGhost(b, rot, rot * Math.PI / 3, q, r, result);
    const points = flowers(internal.ghostLayer.ghost, q, r, rot);
    check(internal.ghostLayer.ghost.build.tulipStage === (living ? 1 : 3), 'estágio do fantasma no primeiro encaixe');
    check(internal.preview.tile.build.tulipStage === internal.ghostLayer.ghost.build.tulipStage, 'pilha e fantasma divergem no estágio do encaixe');
    onRows(points, `fantasma em (${q},${r}), giro ${rot}`, fluid);
    onRows(flowers(internal.preview.tile, q, r, rot), `pilha em (${q},${r}), giro ${rot}`);
    return points;
  };
  ghostAt(1, 0, 0);
  ghostAt(1, 0, 1);
  ghostAt(0, 1, 1);
  const unchanged = internal.preview.tile;
  ghostAt(0, 1, 1);
  check(internal.preview.tile === unchanged, 'repetir o mesmo alvo refez a pilha');
  const invalid = board.checkDef(0, 0, b, 1);
  check(!invalid.valid, 'casa ocupada deveria invalidar o alvo');
  world.setGhost(b, 1, Math.PI / 3, 0, 0, invalid);
  onRows(flowers(internal.preview.tile, 0, 0, 0), 'pilha após alvo inválido');
  ghostAt(0, 1, 1);
  world.clearGhost();
  onRows(flowers(internal.preview.tile, 0, 0, 0), 'pilha ao sair do alvo');
  const ghost = ghostAt(1, 0, 4);
  world.preview.render(1 / 60);

  const { placed } = board.place(1, 0, b, 4);
  world.placeAnimated(placed);
  check(internal.drops[0].live.build.tulipStage === (living ? 1 : 3), 'a peça que cai diverge do estágio previsto');
  check(format(flowers(internal.drops[0].live, 1, 0, 4)) === format(ghost), 'o pouso mudou as posições previstas no fantasma');
  world.seekDrops(5);
  for (let i = 0; i < 12 && (world.pending().drops || world.pending().queue); i++) world.tick(0);
  check(!world.pending().drops && !world.pending().queue, 'a cena não terminou de assentar');
  bakedStage(0, 0, living ? 1 : 3, 'o chão da vizinha não recebeu o novo estágio');
  bakedStage(1, 0, living ? 1 : 3, 'o chão assentado da peça nova diverge do fantasma');

  const scene = () => world.sceneSig().pieces;
  const baked = scene();
  // As coordenadas vêm das matrizes das instâncias efetivamente gravadas nos pools.
  const planted = (cell: string): Point[] => baked[cell].decos.filter((s) => /^crop:tulip~?@/.test(s)).map((s) => {
    const transform = s.split('@')[1].split('#')[0].split(',').map(Number);
    return [transform[4], transform[6]];
  });
  const left = planted('0,0'), right = planted('1,0');
  onRows(left, 'campo assentado à esquerda', fluid);
  onRows(right, 'campo assentado à direita', fluid);
  check(format(right) === format(ghost), 'as instâncias assentadas mudaram de posição');

  const [mx, mz] = edgeMid(0);
  const nearBorder = (points: Point[]) => new Set(points.filter(([x, z]) => Math.abs((x - mx) * mx + (z - mz) * mz) < 0.23).map((p) => Math.floor(phase(p))));
  const first = nearBorder(left), second = nearBorder(right);
  const shared = [...first].filter((band) => second.has(band));
  check(shared.length > 0, 'nenhuma faixa foi amostrada nos dois lados da emenda');
  observations.push(`${label}: ${shared.length} faixa(s) em comum e ${left.length}/${right.length} tulipas nos hexágonos`);

  const signature = () => JSON.stringify(['0,0', '1,0'].map((cell) => scene()[cell]));
  const original = JSON.stringify(['0,0', '1,0'].map((cell) => baked[cell]));
  world.rebuild(board);
  check(signature() === original, 'a reconstrução alterou a cena assentada');
  const replay = setup();
  replay.place(1, 0, b, 4);
  world.rebuild(replay);
  check(signature() === original, 'o replay alterou a cena assentada');
  bakedStage(0, 0, living ? 1 : 3, 'o replay alterou o estágio do chão');
  if (living) {
    const history = [setup(), replay.clone()];
    for (const [i, q, r] of [[2, 0, 1], [3, -1, 1]]) {
      world.placeAnimated(replay.place(q, r, def(123 + i), 0).placed);
      world.seekDrops(5);
      for (let k = 0; k < 12 && (world.pending().drops || world.pending().queue); k++) world.tick(0);
      bakedStage(0, 0, i, 'o canteiro original não amadureceu com o encaixe');
      history.push(replay.clone());
    }
    for (let i = 2; i >= 0; i--) {
      world.undoTo(history[i]);
      const p = world.pending();
      check(!p.drops && !p.queue && Object.keys(scene()).length === i + 1, `desfazer até estágio ${i} deixou peças ou atualizações a mais`);
      bakedStage(0, 0, i, 'desfazer deve repor a floração anterior no chão');
    }
    bakedStage(0, 0, 0, 'reconstruir após desfazer deve recuperar o chão do estágio de broto');
    check(scene()['0,0'].decos.some((s) => /^crop:tulip-shoot~?@/.test(s)), 'reconstruir após desfazer deve recuperar os brotos');
    world.placeAnimated(history[0].place(1, 0, b, 4).placed);
    check(world.pending().drops === 1, 'a peça precisa estar em queda imediatamente antes de desfazer');
    const start = setup();
    world.undoTo(start);
    const undone = JSON.stringify(world.sceneSig());
    const maps = [groundMap.data, groundMap.cover, groundMap.height, groundMap.relief, groundMap.land, groundMap.shade, seaMap.data];
    const paint = maps.map((a) => a.slice());
    world.rebuild(start);
    check(undone === JSON.stringify(world.sceneSig()), 'desfazer a queda divergiu da reconstrução');
    check(paint.every((a, i) => a.every((v, j) => v === maps[i][j])), 'desfazer deixou marcas nos mapas do chão ou do mar');
    observations.push(label + ': estágios 0–3, replay, três desfazeres seguidos e desfazer antes do pouso');
  }
  return { observations, errors };
}

function runTerraCase(world: World) {
  const errors: string[] = [];
  const check = (condition: boolean, message: string) => { if (!condition) errors.push(`Terra: ${message}`); };
  const theme = THEMES.find((t) => t.id === 'holanda')!;
  const def = (seed: number): TileDef => ({ seed, edges: Array<T>(6).fill(T.Field), quest: null });
  const board = new Board({ ...DEFAULT_RULES, terra: true });
  for (let q = 0; q < 3; q++) board.placeRaw(q, 0, def(q + 11), 0);
  const tile = def(123), rot = 2;
  const internal = world as unknown as { ghostLayer: { ghost: LiveTile; ghostSince: number }; preview: { tile: LiveTile }; drops: { live: LiveTile }[] };
  world.setViva(true);
  world.setFluid(true);
  world.setTheme(theme, board);
  world.setPreview(tile, 0, 8);
  swapPile(world);
  const ghostAt = (q: number, r: number) => world.setGhost(tile, rot, rot * Math.PI / 3, q, r, board.checkDef(q, r, tile, rot));
  const settle = () => {
    internal.ghostLayer.ghostSince -= 200;
    world.tick(0);
  };

  ghostAt(3, 0);
  settle();
  check(internal.ghostLayer.ghost.build.tulipStage === 2, 'a mancha grande deve fazer a candidata passar de 1 (encaixe) para 2');
  check(internal.preview.tile.build.tulipStage === 2, 'a pilha deve mostrar o mesmo estágio da candidata');
  check(world.nbInfo.rise === 1 && world.nbInfo.grow === 3 && world.nbInfo.both === 1, 'três peças crescem, das quais uma também sobe');
  const settled = internal.ghostLayer.ghost;
  world.tick(0);
  check(internal.ghostLayer.ghost === settled, 'mais um quadro não deve refazer o fantasma');
  ghostAt(0, 1);
  check(world.nbInfo.rise === 0 && world.nbInfo.grow === 0 && world.nbInfo.both === 0, 'trocar de alvo deve apagar os efeitos antigos');
  ghostAt(3, 0);
  settle();
  ghostAt(0, 0);
  check(world.nbInfo.grow === 0 && world.nbInfo.rise === 0, 'um alvo inválido deve apagar os efeitos antigos');
  ghostAt(3, 0);
  settle();
  const flowersBefore = format(flowers(internal.ghostLayer.ghost, 3, 0, rot));
  world.placeAnimated(board.place(3, 0, tile, rot).placed);
  const falling = internal.drops[0].live;
  check(falling.build.tulipStage === 2, 'a animação de queda deve preservar o estágio');
  check(format(flowers(falling, 3, 0, rot)) === flowersBefore, 'a animação de queda deve preservar as tulipas previstas');
  return { observations: ['Terra: mancha de quatro peças, estágio 2 na pilha, no fantasma e na queda'], errors };
}

function lavenderCase(world: World, fluid: boolean) {
  const theme = THEMES.find(t => t.id === 'provenca')!;
  const field = (seed: number): TileDef => ({ seed, edges: Array<T>(6).fill(T.Field), quest: null });
  const errors: string[] = [];
  const label = 'Lavanda ' + (fluid ? 'fluida' : 'clássica');
  const internal = world as unknown as {
    baked: Map<number, { sig: string; gStart: number; gCount: number; chunk: { ground: { geometry: {
      index: { array: Uint32Array }; getAttribute(name: string): { array: Uint16Array };
    } } } }>;
  };
  // A assinatura geral da cena não inclui os pesos da pintura. Leia os triângulos que vão para a placa.
  const paint = (q: number) => {
    const rec = internal.baked.get(hkey(q, 0))!;
    const g = rec.chunk.ground.geometry, weights = g.getAttribute('splat').array;
    const indices = g.index.array, visible: number[] = [];
    for (let j = rec.gStart; j < rec.gStart + rec.gCount; j += 3) {
      // O bloco conserva espaço ao retirar um talude. A sobra não desenha nenhum triângulo.
      if (indices[j] === indices[j + 1] && indices[j] === indices[j + 2]) continue;
      for (let i = j; i < j + 3; i++) visible.push(weights[indices[i] * 4 + 2]);
    }
    return visible.join(',');
  };
  world.setFluid(fluid);
  world.setViva(false);
  // A peça nova toma a cultura do campo a que se une (`core/cropKin.ts`; no empate, a da vizinha mais antiga), então duas culturas só se
  // encostam quando ela junta dois campos: a lavanda em (0, 0), o outro em (2, 0) e a peça do meio, cuja semente pede sempre a cultura
  // contrária à que ela deve tomar. As sementes 7 e 8 dão lavanda, a 5 dá trigo.
  for (const other of [5, 8]) for (const reverse of [false, true]) {
    const board = new Board({ ...DEFAULT_RULES });
    const put = [() => board.placeRaw(0, 0, field(7), 1), () => board.placeRaw(2, 0, field(other), 0)];
    for (const place of reverse ? put.reverse() : put) place();
    const wheat = other === 5 && reverse;
    const start = board.clone();
    world.setTheme(theme, board);
    const before = [paint(0), paint(2)].join('|');
    world.placeAnimated(board.place(1, 0, field(wheat ? 8 : 5), 4).placed);
    world.seekDrops(5);
    for (let i = 0; i < 12 && (world.pending().drops || world.pending().queue); i++) world.tick(0);
    const all = () => [paint(0), paint(1), paint(2)].join('|');
    const actual = all();
    // Só a lavanda se desfaz na divisa, em bits das bordas da base: com giro 1 a borda 5 (32) olha para o leste, com giro 4 é a 2 (4).
    const margins = [0, 1, 2].map((q) => Number(/\|f:(\d+)/.exec(internal.baked.get(hkey(q, 0))!.sig)?.[1] ?? 0));
    const expected = other === 8 ? [0, 0, 0] : wheat ? [32, 0, 0] : [0, 4, 0];
    if (margins.join() !== expected.join()) errors.push(label + ' escolheu a borda errada ' + [other, reverse, ...margins]);
    world.rebuild(board);
    if (!paint(1) || all() !== actual) errors.push(label + ' mudou ao reconstruir ' + [other, reverse, actual.length, all().length]);
    world.undoTo(start);
    if ([paint(0), paint(2)].join('|') !== before) errors.push(label + ' não recuperou o chão ao desfazer ' + [other, reverse, before.length]);
  }
  return { errors, observations: [label + ' com trigo e com lavanda, nas duas ordens, reconstrução e desfazer'] };
}

export async function run() {
  const world = await World.create(document.createElement('canvas'), true);
  world.timeScale = 0;
  // O tempo parado deixaria a obra (`works.ts`) aberta para sempre; a emenda se mede na peça pronta.
  world.instantWorks = true;
  const hand = document.createElement('div');
  hand.style.cssText = 'width: 180px; height: 130px';
  hand.append(world.preview.canvas);
  document.body.append(hand);
  const results = [runCase(world, false, false), runCase(world, true, false), runCase(world, false, true), runCase(world, true, true), runTerraCase(world), lavenderCase(world, false), lavenderCase(world, true)];
  hand.remove();
  return {
    observations: results.flatMap((result) => result.observations),
    errors: results.flatMap((result) => result.errors),
  };
}
