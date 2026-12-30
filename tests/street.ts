// Passeio na rua (`src/render/street.ts` e `Town.stroll`), em Node, sem GPU: a descida é contínua e não deita o horizonte, os passos não
// entram em parede nem saem da ilha, o clique leva até o ponto ou para na parede, sair devolve a câmera de mapa, e nos nove temas a ilha
// de uma partida tem chão de sobra para andar.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { hexToWorld, worldToHex } from '../src/core/hex';
import { mulberry32 } from '../src/core/rng';
import { Warp, warpBuild } from '../src/render/fluid';
import { Lib, instGeometry } from '../src/render/lib';
import { Life } from '../src/render/life';
import { FOV_STREET, NEAR, STREET, StreetView } from '../src/render/street';
import { buildTile, waterReach } from '../src/render/tileBuilder';
import { EYE_CLEAR, SKIN, WalkGrid, groundOf, type WalkGround } from '../src/render/walkGrid';
import { THEMES, themeById } from '../src/themes/themes';

const DT = 1 / 60, FOV = 32;
/** A câmera de mapa: alta, olhando para baixo, de lado. */
const aloft = (cam: THREE.PerspectiveCamera) => {
  cam.position.set(6, 9, 7);
  cam.up.set(0, 1, 0);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
};
const cam = new THREE.PerspectiveCamera(FOV, 1.6, 0.1, 400), up = new THREE.Vector3(), before = new THREE.Vector3(), dir = new THREE.Vector3();
const step = (s: StreetView, snap = false) => {
  aloft(cam);
  const k = s.step(DT, cam, FOV, snap);
  cam.updateMatrixWorld();
  return k;
};

// --- chão liso com uma parede em x = 1 e o fim da ilha em z = -3.
{
  const s = new StreetView({ ground: () => 0.2, open: (x, z) => x < 1 && z > -3 });
  assert.equal(step(s), 0, 'antes de entrar a câmera é a do mapa');
  // Meia-volta de propósito: era onde a rotação direta entre as duas poses deitava o horizonte.
  s.enter(0, 0, Math.PI * 0.95);
  aloft(cam);
  before.copy(cam.position);
  let worst = 0, tilt = 0, n = 0;
  while (step(s) < 1) {
    worst = Math.max(worst, before.distanceTo(cam.position));
    before.copy(cam.position);
    up.set(1, 0, 0).applyQuaternion(cam.quaternion);
    tilt = Math.max(tilt, Math.abs(up.y));
    assert(++n < 600, 'a descida não acaba');
  }
  assert(n * DT > 2 && n * DT < 3.2, `a descida dura ${(n * DT).toFixed(1)} s`);
  assert(worst < 0.35, `a câmera salta ${worst.toFixed(2)} num quadro da descida`);
  assert(tilt < 1e-6, `o horizonte deita na descida (${tilt})`);
  assert(Math.abs(cam.position.y - 0.305) < 0.02, 'o olho fica na altura de uma pessoa');

  // Andar contra a parede desliza por ela; correr não a atravessa.
  s.yaw = -Math.PI / 3;
  Object.assign(s.input, { ahead: 1, run: true });
  for (let i = 0; i < 600; i++) {
    step(s);
    assert(s.x < 1 && s.z > -3, 'atravessou a parede ou saiu da ilha');
  }
  assert(s.x > 0.95 && s.z < -2.9, `devia deslizar pela parede até o canto (${s.x.toFixed(2)}, ${s.z.toFixed(2)})`);

  // Clique: vai até o ponto e para; com a parede no meio, para nela; no céu, não anda.
  Object.assign(s, { x: 0, z: 0, yaw: 0, pitch: -0.2 });
  Object.assign(s.input, { ahead: 0, run: false });
  let steps = 0;
  s.onStep = () => steps++;
  step(s);
  assert(s.aim(cam.position, cam.getWorldDirection(dir)), 'o clique no chão não achou o chão');
  for (let i = 0; i < 400; i++) step(s);
  assert(s.z < -0.42 && s.z > -0.66 && Math.abs(s.x) < 0.01, `o clique parou fora do ponto (${s.x.toFixed(2)}, ${s.z.toFixed(2)})`);
  assert(steps >= 3 && steps <= 6, `${steps} passos no caminho`);
  const rest = s.z;
  for (let i = 0; i < 60; i++) step(s);
  assert.equal(s.z, rest, 'depois de chegar, fica parado');
  assert(!s.aim(cam.position, dir.set(0, 0.2, -1).normalize()), 'o clique no céu fez andar');

  // Sair: a câmera de mapa volta exata, com a lente dela.
  s.leave();
  for (let i = 0; i < 240; i++) step(s);
  const got = cam.position.clone(), turn = cam.quaternion.clone();
  aloft(cam);
  assert(got.equals(cam.position) && Math.abs(turn.dot(cam.quaternion)) > 1 - 1e-12 && cam.fov === FOV && cam.near === NEAR.map && !s.sky.visible, 'sair não devolveu a câmera de mapa');
  // Menos movimento: a descida vira um corte.
  s.enter(0, 0, 0);
  assert.equal(step(s, true), 1, 'com menos movimento a descida é um corte');
  // O canto do plano próximo, numa tela 21:9, não alcança a parede em que se encosta: senão ela é cortada e mostra o outro lado.
  const tan = Math.tan((FOV_STREET * Math.PI) / 360);
  assert(cam.near === NEAR.street && cam.near * Math.hypot(1, tan, (tan * 21) / 9) < EYE_CLEAR, 'o plano próximo atravessa a parede');
  // A foto para quem ia andando: nem o clique nem a tecla segurada seguem.
  Object.assign(s, { pitch: -0.2 });
  step(s);
  assert(s.aim(cam.position, cam.getWorldDirection(dir)));
  s.input.ahead = 1;
  s.halt();
  const still = [s.x, s.z];
  for (let i = 0; i < 60; i++) step(s);
  assert.deepEqual([s.x, s.z], still, 'parado, seguiu andando');
}

// --- nos nove temas, uma partida de verdade; em dois deles também com o encaixe fluido do Relevo e da Terra, que desloca as casas.
const lib = new Lib();
// A última é uma ilha maior, em que a chegada já caiu num vão com lugar aberto na mesma peça: ali só se chega, não se passeia.
const OUTINGS = [...THEMES.map((t) => [t, null, 42, 30] as const), ...[0, 4].map((i) => [THEMES[i], new Warp(0x2a), 42, 30] as const), [themeById('inverno'), new Warp(3), 3, 60]] as const;
for (const [theme, warp, seed, size] of OUTINGS) {
  lib.applyTheme(theme);
  const game = new Game(seed, { ...DEFAULT_RULES, ...theme.rules }, []), rnd = mulberry32(seed === 42 ? 5 : seed + 5);
  while (game.current && game.board.list.length < size) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    if (!game.place(m.q, m.r)) break;
  }
  const { board } = game;
  const life = new Life(lib, new THREE.Group());
  life.reset(theme);
  life.warp = warp;
  const town = life.town!;
  assert(town, `${theme.id}: sem a grade dos moradores não há passeio`);
  const grounds: [(typeof board.list)[number], WalkGround][] = [];
  for (const p of board.list) {
    let b = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, continuous: true, center: p.index === 0, eraMark: p.eraMark });
    const o = hexToWorld(p.q, p.r), a = (p.rot * Math.PI) / 3, c = Math.cos(a), n = Math.sin(a);
    if (warp) b = warpBuild(b, new THREE.Matrix4().makeRotationY(-a).setPosition(o.x, 0, o.z).elements, warp);
    // O ponto da peça sem o encaixe, como o jogo o devolve à grade (`World.walkGround`).
    const undo = warp ? (x: number, z: number): [number, number] => {
      const [wx, wz] = warp.inverse(o.x + x * c - z * n, o.z + x * n + z * c);
      return [(wx - o.x) * c + (wz - o.z) * n, (wz - o.z) * c - (wx - o.x) * n];
    } : undefined;
    const ground = (fluid = true) => groundOf(b, p.def, p.rot, (k, side, sy) => lib.foot(k, side, sy), theme.vehicle === 'steam' || theme.vehicle === 'maglev', () => waterReach(p.def.edges, p.def.seed, undefined, p.def.special), fluid ? undo : undefined);
    life.setGround(p.key, ground());
    grounds.push([p, ground(false)]);
  }
  life.sync(board);
  // A folga medida por fora do jogo: a pegada mais perto de um ponto, onde a coisa está desenhada, em qualquer peça em volta.
  const grids = new Map(grounds.map(([p, g]) => [p, new WalkGrid(g)]));
  const touches = (x: number, z: number, room = EYE_CLEAR) => {
    for (const [p, g] of grids) {
      const o = hexToWorld(p.q, p.r), a = (p.rot * Math.PI) / 3, dx = x - o.x, dz = z - o.z;
      if (Math.hypot(dx, dz) > 1.6) continue;
      const at: [number, number] = [dx * Math.cos(a) + dz * Math.sin(a), dz * Math.cos(a) - dx * Math.sin(a)];
      const hit = g.hits([at, at], room - 1e-6);
      if (hit) return hit;
    }
    return null;
  };
  // A casa de perto passa da pegada do mapa (`SKIN`, medida em `tests/street-houses.ts`): por fora do jogo, a caixa dela com a porta e a moldura.
  const enters = (x: number, z: number) => {
    for (const [p, g] of grids) {
      const o = hexToWorld(p.q, p.r), a = (p.rot * Math.PI) / 3, dx = x - o.x, dz = z - o.z;
      if (Math.hypot(dx, dz) > 1.6) continue;
      const lx = dx * Math.cos(a) + dz * Math.sin(a), lz = dz * Math.cos(a) - dx * Math.sin(a);
      for (const b of g['boxes'](true)) {
        // Nenhuma casa é menor que 1,4 na escala dela (`tests/escala-casas.ts`).
        const out = b.key.startsWith('wall:') ? SKIN.wall * 1.4 : ['shed', 'barn', 'mill', 'landmark'].includes(b.key) ? SKIN.other : 0;
        if (!out) continue;
        const u = Math.abs((lx - b.bx) * b.c - (lz - b.bz) * b.s), v = Math.abs((lx - b.bx) * b.s + (lz - b.bz) * b.c);
        if (u < b.hx + out + EYE_CLEAR / 2 && v < b.hz + out + EYE_CLEAR / 2) return b.key;
      }
    }
    return null;
  };
  const tileAt = (x: number, z: number) => board.get(...worldToHex(...(warp ? warp.inverse(x, z) : [x, z] as const)));
  const open = (x: number, z: number) => town.stroll(x, z);
  // Chão que se alcança a partir de um ponto, em área do mundo (a peça tem 2,6); para de contar em 1.
  const area = (from: readonly [number, number], C = 0.025) => {
    const seen = new Set<string>(), todo = [[0, 0]];
    for (let cell = todo.pop(); cell && seen.size * C * C < 1; cell = todo.pop()) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const i = cell[0] + a, k = cell[1] + b, id = `${i},${k}`;
      if (seen.has(id) || !open(from[0] + i * C, from[1] + k * C)) continue;
      seen.add(id);
      todo.push([i, k]);
    }
    return seen.size * C * C;
  };
  // A chegada olha para a rua: anda-se em linha reta até a primeira pegada, medida por fora do jogo (o que só passa rente ao lado não conta), e não pode ser logo ali.
  const ahead = (x: number, z: number, yaw: number) => {
    let d = 0;
    while (d < 1 && !touches(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, 0.004)) d += 0.01;
    return d;
  };
  // Se a peça tem lugar aberto, visto por fora do jogo: a conta fina a partir de pontos espalhados nela.
  const roomy = (p: (typeof board.list)[number]) => {
    const c = hexToWorld(p.q, p.r);
    for (let i = -10; i <= 10; i++) for (let k = -10; k <= 10; k++) {
      const x = c.x + i * 0.1, z = c.z + k * 0.1;
      if (tileAt(x, z) === p && open(x, z) && area([x, z], 0.0125) > 0.4) return true;
    }
    return false;
  };
  let arrivals = 0, nose = 0, blind = 0, kept = 0, shut = 0;
  for (const p of board.list) for (let n = 0; n < (size > 30 ? 6 : 4); n++) {
    const c = hexToWorld(p.q, p.r), yaw = rnd() * 6.28, x = c.x + rnd() - 0.5, z = c.z + rnd() - 0.5, got = town.arrive(x, z, yaw);
    if (!got) continue;
    arrivals++;
    assert(open(...got.at), `${theme.id}: a chegada caiu onde não se pisa`);
    // Num vão só se a peça não tem lugar aberto.
    if (area(got.at, 0.0125) < 0.22) shut += +roomy(tileAt(x, z)!);
    const see = ahead(...got.at, got.yaw);
    nose += +(see < 0.15);
    blind += +(see < 0.4);
    kept += +(Math.abs(got.yaw - yaw) < 0.8);
  }
  console.log(`${theme.id}: ${arrivals} chegadas, ${nose} no nariz, ${blind} curtas, ${kept} no rumo`);
  assert(arrivals > board.list.length * 3, `${theme.id}: só ${arrivals} chegadas`);
  // Antes: 18% a 28% com o nariz na parede e 35% a 48% sem ver 0,4 à frente.
  assert(nose <= arrivals * 0.03 && blind <= arrivals * 0.1, `${theme.id}: das ${arrivals} chegadas, ${nose} dão com o nariz numa parede e ${blind} mal veem a rua`);
  assert.equal(shut, 0, `${theme.id}: ${shut} chegadas num vão, com lugar aberto na mesma peça`);
  assert(kept > arrivals * 0.4, `${theme.id}: só ${kept} de ${arrivals} chegadas ficam perto do rumo do mapa`);
  if (size > 30) continue;
  let entries = 0, far = 0;
  for (const p of board.list) {
    const c = hexToWorld(p.q, p.r), at = town.foothold(c.x, c.z);
    if (!at) continue;
    entries++;
    if (!warp) assert.equal(tileAt(...at), p, `${theme.id}: o ponto de entrada caiu em outra peça`);
    // Anda 20 s sem rumo a partir dali: nunca pisa onde não pode.
    const s = new StreetView({ ground: (x, z) => town.footY(x, z) ?? 0, open });
    s.enter(at[0], at[1], rnd() * 6.28);
    step(s, true);
    s.input.ahead = 1;
    for (let i = 0; i < 1200; i++) {
      if (i % 90 === 0) s.yaw += (rnd() - 0.5) * 2.4;
      step(s);
      assert(open(s.x, s.z), `${theme.id}: o passeio entrou onde não se pisa`);
      const hit = touches(s.x, s.z);
      assert(!hit, `${theme.id}: o olho encostou em ${hit}, que a câmera cortaria`);
      const frame = enters(s.x, s.z);
      assert(!frame, `${theme.id}: a câmera entrou na porta ou na moldura de ${frame}`);
    }
    far += +(area(at) > 0.25);
  }
  console.log(`${(theme.id + (warp ? ' fluido' : '')).padEnd(22)} entra em ${entries} de ${board.list.length} peças; ${far} delas com um décimo de peça ou mais para andar`);
  // No encaixe fluido uma partida só oscila: em doze, o Inverno dá 80% (e esta, 77% a 83% conforme o lote das casas).
  assert(entries > board.list.length * (warp ? 0.76 : 0.8), `${theme.id}: poucas peças com chão para entrar`);
  assert(far > entries * 0.9, `${theme.id}: quem entra fica preso`);
}

// --- a divisa entre peças não é parede: num campo vazio, quem anda reto só para na beira da ilha. Também com o encaixe fluido do Relevo e da
// Terra, em que a divisa desenhada não é a do hexágono, e ali o ponto de entrada cai onde a peça está desenhada.
for (const warp of [null, new Warp(0x2a)]) {
  const game = new Game(42, DEFAULT_RULES, []), rnd = mulberry32(5);
  while (game.current && game.board.list.length < 30) {
    const m = game.bestMove(rnd)!;
    game.rot = m.rot;
    game.place(m.q, m.r);
  }
  const { board } = game, life = new Life(lib, new THREE.Group());
  life.reset(THEMES[0]);
  life.warp = warp;
  for (const p of board.list) life.setGround(p.key, groundOf({ decos: [], streets: [] } as never, { edges: [0, 0, 0, 0, 0, 0], seed: 1 }, p.rot, () => null, false, () => null));
  life.sync(board);
  const town = life.town!, inIsle = (x: number, z: number) => !!board.get(...worldToHex(...(warp ? warp.inverse(x, z) : [x, z] as const)));
  // A vista acaba na beira da ilha e no morro: a chegada não escolhe olhar para um barranco.
  for (let n = 0; n < 200; n++) {
    const p = board.list[n % board.list.length], c = hexToWorld(p.q, p.r), yaw = rnd() * 6.28, far = town.sight(c.x, c.z, yaw, 6), end = (d: number) => inIsle(c.x - Math.sin(yaw) * d, c.z - Math.cos(yaw) * d);
    assert(far < 6 ? !end(far) : end(5.9), `a vista vai a ${far.toFixed(2)} e a ilha ${far < 6 ? 'segue' : 'acabou antes'}`);
    for (let d = 0; d < far; d += 0.1) assert(end(d), `a vista passou da beira da ilha a ${d.toFixed(1)}`);
  }
  const { lift } = town['h'], o = hexToWorld(board.list[0].q, board.list[0].r);
  town['h'].lift = (x) => (x > o.x + 0.45 ? 0.3 : 0);
  const hill = town.sight(o.x, o.z, -Math.PI / 2, 1.4);
  assert(hill > 0.4 && hill < 0.6, `a vista atravessa o morro a 0,45: ${hill.toFixed(2)}`);
  town['h'].lift = lift;
  let walks = 0;
  for (let n = 0; n < 200; n++) {
    const p = board.list[n % board.list.length], c = hexToWorld(p.q, p.r), at = town.foothold(c.x, c.z)!;
    assert(Math.hypot(at[0] - c.x, at[1] - c.z) < 0.04, `a entrada caiu a ${Math.hypot(at[0] - c.x, at[1] - c.z).toFixed(2)} do ponto pedido${warp ? ', com o encaixe fluido' : ''}`);
    const s = new StreetView({ ground: () => 0, open: (x, z) => town.stroll(x, z) }), yaw = rnd() * 6.28;
    s.enter(at[0], at[1], yaw);
    step(s, true);
    s.input.ahead = 1;
    for (let i = 0; i < 600; i++) {
      const [x, z] = [s.x, s.z];
      step(s);
      if (Math.hypot(s.x - x, s.z - z) > 1e-4) continue;
      let rim = false;
      for (let a = 0; a < 12; a++) rim ||= !inIsle(x + Math.cos(a * 0.5236) * 0.09, z + Math.sin(a * 0.5236) * 0.09);
      assert(rim, `parou no meio do campo em (${x.toFixed(2)}, ${z.toFixed(2)})${warp ? ', com o encaixe fluido' : ''}`);
      break;
    }
    walks += +(board.get(...worldToHex(s.x, s.z)) !== p);
  }
  assert(walks > 100, `só ${walks} de 200 caminhadas saíram da peça em que começaram`);
}

// --- o que só aparece na rua fica em zero no mapa: a camada realista entra no fim da descida e sai na volta.
{
  const s = new StreetView({ ground: () => 0, open: () => true });
  step(s);
  assert.equal(STREET.real.value, 0, 'no mapa a camada da rua está desligada');
  s.enter(0, 0, 0);
  step(s, true);
  assert.equal(STREET.real.value, 1, 'na rua ela está inteira');
  s.leave();
  while (step(s) > 0);
  assert.equal(STREET.real.value, 0, 'de volta ao mapa, desligada de novo');
  // O alto do céu escurece com a noite.
  const lum = () => STREET.zenith.value.r + STREET.zenith.value.g + STREET.zenith.value.b;
  const hemi = new THREE.Color('#bcd4ff');
  s.light(0, 0.8, hemi);
  const day = lum();
  assert.equal(STREET.low.value, 0, 'sol alto não acende o horizonte');
  s.light(0, 0.4, hemi);
  assert(STREET.low.value > 0.8, 'com o sol baixo o horizonte acende');
  s.light(1, 0.8, hemi);
  assert(lum() < day * 0.15, 'à noite o alto do céu é escuro');
}

// --- cada kit leva a sua marca (`streetDetail.ts`), e o lote que vai para a tela a conserva: a planta encolhe, nunca some nem cresce; toda
// parede de casa diz do que é feita, na forma de perto e na de longe.
for (const theme of THEMES) {
  const lib = new Lib();
  lib.applyTheme(theme);
  for (const key of ['flower', 'grass', 'lily']) {
    const near = instGeometry(lib.geo(key)!, 2).userData.near;
    assert(near > 0.3 && near < 1, `${theme.id}: ${key} sem o tamanho da rua (${near})`);
  }
  for (let era = 0; era < 4; era++) {
    lib.setEra(era);
    theme.houses.forEach((_, i) => {
      for (const g of [lib.geo(`wall:${i}`)!, lib.farGeo(`wall:${i}`)!]) assert(instGeometry(g, 1).userData.near >= 1, `${theme.id}: parede ${i} da era ${era} sem matéria`);
      assert.equal(instGeometry(lib.geo(`roof:${i}`)!, 1).userData.near, undefined, `${theme.id}: telhado ${i} marcado como parede`);
    });
  }
}
console.log('passeio na rua: ok');
