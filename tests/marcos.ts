// Marcos da A7 (`src/render/kits/marcos*.ts`): o porte dos scripts do ateliê do Astra. A conferência vértice a vértice contra o Blender
// é `node scripts/marcos.mjs confere` (pede o Blender 5.2.2 ou o módulo bpy); aqui, sem Blender, o que não pode mudar sem ninguém ver:
//   1. os triângulos de perto e de longe são os que o ateliê exportou (a tabela de `docs/propostas/direcao-de-arte/tarefas/A7-marcos-blender`);
//   2. o marco fica no tamanho que o ateliê mediu: pé no chão, raio até 0,42 no mundo, altura de `ratio` vezes a casa do tema;
//   3. a versão de longe não sai do lugar da de perto (mesma pegada) e as duas acendem a janela à noite;
//   4. `MARK_SPAN` cobre a pegada medida, o moinho tem as pás do ateliê e a escala de referência é a do tema que usa o marco;
//   5. as listas compactas do gerado se desfazem como o script as fez.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { ALFABETO, COLECAO, MARCO_IDS, earcut, marcoGeometry, marcoScale, marcoTriangles, maquete, unpackExplicit, unpackIds, type MarcoId } from '../src/render/kits/marcos';
import { MARK_SPAN, SAIL_HUB } from '../src/render/villageMark';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const ok = (cond: boolean, msg: string) => {
  if (!cond) {
    fails++;
    console.log('  ✗ ' + msg);
  }
};

/** Triângulos [perto, longe] que o ateliê exportou (medidas.json dos dois scripts, Blender 5.2.2). */
const TRIS: Record<MarcoId, [number, number]> = {
  // Fundos e lados refeitos em 30/12/2026 (leva 36, conferidos contra o Blender): stave, romanica, kilise, pilone, capela, matriz e ermida.
  stave: [3272, 298],
  // Janelas na parede de trás em 30/12/2026 (leva 35, conferido contra o Blender); os do ateliê original eram [3442, 454] e, em `meetinghouse`, [2774, 432].
  kerk: [3570, 454],
  stellingmolen: [1976, 424],
  romanica: [3090, 470],
  meetinghouse: [3030, 432],
  kilise: [2676, 386],
  bizantina: [3074, 472],
  pilone: [3076, 460],
  capela: [1670, 278],
  matriz: [5970, 494],
  ermida: [2906, 306],
  bulbo: [3966, 298],
  campanile: [3796, 328],
  gojunoto: [5344, 400],
  jinja: [2202, 414],
  // Refeito em 25/12/2026 (auditoria visual: lia como caixa lisa); o do ateliê original era [2050, 188].
  pigeonnier: [2514, 260],
  schoolhouse: [1694, 432],
};

const box = (id: MarcoId, far: boolean) => {
  const p = marcoGeometry(id, far).attributes.position;
  let r = 0, lo = Infinity, hi = -Infinity;
  for (let i = 0; i < p.count; i++) {
    r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i)));
    lo = Math.min(lo, p.getY(i));
    hi = Math.max(hi, p.getY(i));
  }
  return { r, lo, hi };
};

let compact = 0, original = 0;
for (const id of MARCO_IDS) {
  const spec = COLECAO[id];
  // Comece pela de longe para cobrir também o cálculo da largura sem a de perto em memória.
  for (const far of [true, false]) {
    const tag = `${id}${far ? ' (longe)' : ''}`;
    const g = marcoGeometry(id, far);
    assert.ok(g.index && g.index.array instanceof Uint16Array);
    const n = g.index.count / 3;
    ok(n === TRIS[id][far ? 1 : 0], `${tag}: ${n} triângulos, o ateliê exportou ${TRIS[id][far ? 1 : 0]}`);
    // Reconstrua o desenho sem índice como antes da compactação. Não pode haver
    // nenhuma suavização de quina, inversão de triângulo ou troca de cor na junção.
    const flat = g.toNonIndexed(), model = maquete(id, !far);
    const { tris, from } = marcoTriangles(id, !far, model);
    const { unit, lift } = marcoScale(id, !far);
    const pos = new Float32Array(tris.length * 3), rgb = new Float32Array(pos.length);
    const light = new Float32Array(tris.length), c = new THREE.Color();
    tris.forEach((v, i) => {
      const [x, y, z] = model.verts[v];
      pos.set([x * unit / spec.s, z * lift / spec.s, -y * unit / spec.s], i * 3);
      const color = model.colors[from[Math.floor(i / 3)]];
      c.set(`#${color}`).toArray(rgb, i * 3);
      light[i] = color === 'ffcc70' ? 0.55 : 0;
    });
    const ref = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3));
    ref.computeVertexNormals();
    assert.deepEqual(flat.attributes.position.array, pos, tag);
    assert.deepEqual(flat.attributes.normal.array, ref.attributes.normal.array, tag);
    assert.deepEqual(flat.attributes.color.array, rgb, tag);
    assert.deepEqual(flat.attributes.glow.array, light, tag);
    compact += g.index.array.byteLength;
    for (const key of Object.keys(g.attributes)) {
      compact += g.attributes[key].array.byteLength;
      original += flat.attributes[key].array.byteLength;
    }
    const glow = g.attributes.glow.array as Float32Array;
    ok(glow.some((v) => v > 0) && glow.every((v) => v < 0.9), `${tag}: vidro apagado ou com intensidade de foco pontual`);
    const tint = g.attributes.tint.array as Float32Array;
    ok(tint.every((v) => v === 0), `${tag}: cor de instância num marco de cor fixa`);
    const { r, lo, hi } = box(id, far);
    ok(Math.abs(lo) < 1e-6, `${tag}: o pé fica em ${lo}, não no chão`);
    ok(r * spec.s <= 0.42, `${tag}: ${(r * spec.s).toFixed(4)} de raio no mundo, acima do teto de 0,42 que o ateliê cobra`);
    if (!spec.rotor) ok(Math.abs((hi * spec.s) / spec.house - spec.ratio) < 1e-4, `${tag}: ${((hi * spec.s) / spec.house).toFixed(3)} vezes a casa, o ateliê mediu ${spec.ratio}`);
  }
  // A de longe usa a largura da de perto: a troca de distância não desloca o marco.
  ok(marcoScale(id, true).unit === marcoScale(id, false).unit, `${id}: a de longe tem outra escala no chão`);
  const span = MARK_SPAN[id];
  const r = box(id, false).r;
  ok(span !== undefined && span >= r - 1e-4 && span <= r + 0.012 + (spec.rotor ? 0.06 : 0), `${id}: MARK_SPAN ${span} para uma pegada de ${r.toFixed(3)}`);
  // A escala de referência é a do tema do ateliê, que usa o marco como `landmark` ou em `landmarks`.
  const theme = THEMES.find((t) => t.id === spec.theme);
  ok(!!theme && (theme.landmark === id || !!theme.landmarks?.some((m) => m.kind === id)), `${id}: o tema ${spec.theme} não usa o marco`);
  if (theme) ok(Math.abs(1.25 * (theme.landmarkScale ?? 1) - spec.s) < 1e-9, `${id}: escala de referência ${spec.s}, o tema ${theme.id} põe ${1.25 * (theme.landmarkScale ?? 1)}`);
  // Os triângulos usam só vértices da maquete e cada um vem de um polígono dela.
  const m = maquete(id, true), { tris, from } = marcoTriangles(id, true, m);
  ok(tris.every((v) => v >= 0 && v < m.verts.length) && from.every((f) => f >= 0 && f < m.faces.length), `${id}: triângulo fora da maquete`);
}

assert.ok(compact < original * 0.9, `marcos: ${compact} bytes com índices para ${original} sem índices`);

// O moinho de galeria: o eixo e a escala das pás que o ateliê deu (a pá em pé leva o moinho a 1,72 vez a casa da Holanda).
{
  const hub = SAIL_HUB.stellingmolen!, spec = COLECAO.stellingmolen;
  ok(Math.abs(hub[0] * spec.s - 1.0257551147789672) < 1e-9 && Math.abs(hub[1] * spec.s - 0.2381217230736888) < 1e-9 && Math.abs(hub[2] * spec.s - 2.616722231578998) < 1e-9, `moinho: eixo e pás ${hub} fora do que o ateliê mediu`);
}

// O centro escolhido pelo tema (`coreMark`) tem de ser um marco dele, senão o miolo cai no mais alto sem aviso.
for (const t of THEMES) {
  if (t.coreMark) ok(t.landmark === t.coreMark || !!t.landmarks?.some((m) => m.kind === t.coreMark), `${t.id}: coreMark ${t.coreMark} não é marco do tema`);
}

// As listas compactas: o mesmo formato que `scripts/marcos.mjs` grava.
{
  const pack = (list: number[]) => {
    let s = '';
    list.forEach((v, i) => {
      let d = v - (i ? list[i - 1] : -1) - 1;
      while (d >= 32) {
        s += ALFABETO[32 + (d & 31)];
        d = Math.floor(d / 32);
      }
      s += ALFABETO[d];
    });
    return s;
  };
  const list = [0, 1, 5, 40, 41, 1200, 40000];
  assert.deepEqual(unpackIds(pack(list)), list);
  const ex = unpackExplicit('A' + 'G' + 'ABC' + 'D' + 'H' + 'ABCACD' + 'AA' + 'AB' + 'AF');
  assert.deepEqual([...ex], [[0, [0, 1, 2]], [4, [0, 1, 2, 0, 2, 3]], [5, [1, 3, 0, 1, 2, 3]], [6, [0, 2, 3, 0, 1, 2]], [7, []]]);
  // As orelhas: um quadrado vira dois triângulos que cobrem a área; um "L" (côncavo) não sai pelo vão.
  const sq = earcut([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]);
  assert.equal(sq.length, 6);
  const L: [number, number, number][] = [[0, 0, 0], [2, 0, 0], [2, 1, 0], [1, 1, 0], [1, 2, 0], [0, 2, 0]];
  const t = earcut(L);
  let area = 0;
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [L[t[i]], L[t[i + 1]], L[t[i + 2]]];
    area += ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
  }
  assert.equal(t.length, 12);
  assert.ok(Math.abs(area - 3) < 1e-9, `L com área ${area}`);
}

console.log(fails ? `marcos: ${fails} falha(s)` : `ok: marcos (${MARCO_IDS.length} marcos, de perto e de longe, no tamanho e na forma do ateliê)`);
process.exit(fails ? 1 : 0);
