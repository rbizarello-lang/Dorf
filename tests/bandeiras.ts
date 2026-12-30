// As bandeiras de cada tema (`Theme.flag`, `render/kits/bandeiras.ts`), em Node: cada época com o seu pano; as partes que se encostam com a
// mesma normal e o mesmo peso (senão o pano abre quando tremula); o desenho que tremula sem levar a cor da casa; e, na última era, o telhado
// de cada lugar (a grimpa, o pano dos Alpes ou nada).
import assert from 'node:assert/strict';
import { Vector3 } from 'three/webgpu';
import { valores } from './atributo';
import { clothParts, flagField, stillCloth, type ClothPart } from '../src/render/kits/bandeiras';
import { Lib } from '../src/render/lib';
import { THEMES } from '../src/themes/themes';
import { housesAtEra } from '../src/themes/progress';
import { colorGap, dress, FLAG_GAP, HOUSE_COLORS } from '../src/ui/banner';

const LEN = 0.1, H = 0.054;
const cuts = THEMES.map((t) => t.flag?.cut);
assert.ok(cuts.every(Boolean), `tema sem bandeira: ${THEMES.filter((t) => !t.flag).map((t) => t.id)}`);
assert.equal(new Set(cuts).size, THEMES.length, `dois temas com o mesmo pano: ${cuts}`);

/**
 * O desenho posto por cima (a pomba, a cruz, a estrela, o brasão) fica à frente do campo nas duas faces, parado e tremulando: de cada ponto
 * dele, a face do campo por baixo está atrás, na direção da face. `sway` desloca o pano como o material (`flagFlap`): por peso, ao longo de z.
 */
function sunk(parts: readonly ClothPart[], len: number, phase: number) {
  const amp = phase ? len * 0.12 : 0, tris: { side: number; p: number[][] }[][] = parts.map(() => []);
  parts.forEach((part, k) => {
    const pos = part.geo.attributes.position, nor = part.geo.attributes.cloth, flap = part.geo.attributes.flap;
    if (nor) for (let i = 0; i < pos.count; i += 3) tris[k].push({ side: Math.sign(nor.getZ(i)), p: [0, 1, 2].map((j) => {
      const w = flap.getX(i + j);
      return [pos.getX(i + j), pos.getY(i + j), pos.getZ(i + j) + amp * w * Math.sin(phase - w * 9)];
    }) });
  });
  let under = 0, over = 0;
  parts.forEach((_, k) => tris[k].forEach(({ side, p }) => {
    for (const f of [[1 / 3, 1 / 3], [0.7, 0.2], [0.1, 0.8]]) {
      const [x, y, z] = [0, 1, 2].map((c) => p[0][c] * (1 - f[0] - f[1]) + p[1][c] * f[0] + p[2][c] * f[1]);
      for (let o = 0; o < k; o++) for (const t of tris[o]) {
        if (t.side !== side) continue;
        const [a, b, c] = t.p, det = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        const u = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / det, v = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / det;
        if (!(u > 0.02 && v > 0.02 && u + v < 0.98)) continue;
        over++;
        if ((z - a[2] - u * (b[2] - a[2]) - v * (c[2] - a[2])) * side < len * 0.003) under++;
      }
    }
  }));
  return { under, over };
}
const OVERLAID = new Set(['nobori', 'divino', 'cruz', 'listras', 'labaro']);

for (const theme of THEMES) {
  const flag = theme.flag!, parts = clothParts(flag, LEN, H, 0.16);
  const seen = new Map<string, string>();
  let area = 0, field = 0, width = 0, tip = 0;
  for (const p of parts) {
    const pos = p.geo.attributes.position, nor = p.geo.attributes.cloth, flap = p.geo.attributes.flap;
    if (!nor) continue; // a vara do nobori
    assert.ok(pos.count % 6 === 0 && pos.count > 0, `${theme.id}: parte vazia ou sem as duas faces`);
    for (let i = 0; i < pos.count; i++) {
      const n = [nor.getX(i), nor.getY(i), nor.getZ(i)], w = flap.getX(i);
      assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-5 && Math.abs(n[2]) > 0.6, `${theme.id}: normal torta ${n}`);
      assert.ok(w >= 0 && w < 1, `${theme.id}: peso ${w}`);
      // O mesmo ponto do mesmo lado do pano: a mesma normal e o mesmo peso, venha da parte que vier.
      const at = `${[pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => Math.round(v * 2e5)).join()}|${n[2] > 0}`;
      const how = [...n, w].map((v) => (Math.round(v * 200) / 200).toFixed(2)).join();
      const old = seen.get(at);
      if (old) assert.ok(old.split(',').every((v, k) => Math.abs(+v - +how.split(',')[k]) < 0.02), `${theme.id}: o pano abre em ${at} (${old} e ${how})`);
      seen.set(at, how);
      // Perto do mastro o pano está preso.
      if (pos.getX(i) < 1e-6 && flag.cut !== 'nobori') assert.equal(w, 0, `${theme.id}: solto no mastro`);
      width = Math.max(width, pos.getX(i));
      tip = Math.max(tip, w);
    }
    for (let i = 0; i < pos.count; i += 6) {
      const ax = pos.getX(i + 1) - pos.getX(i), ay = pos.getY(i + 1) - pos.getY(i), bx = pos.getX(i + 2) - pos.getX(i), by = pos.getY(i + 2) - pos.getY(i);
      const s = (ax * by - ay * bx) / 2;
      assert.ok(s > 0 && nor.getZ(i) > 0, `${theme.id}: face de frente virada`);
      area += s;
      if (p.tint) field += s;
    }
  }
  assert.ok(tip > 0.15, `${theme.id}: o pano não tremula (${tip})`);
  assert.ok(width > LEN * 0.4 && width < LEN * 1.6 && area > LEN * H * 0.3, `${theme.id}: pano de tamanho errado (${width}, ${area})`);
  assert.ok(field / area > 0.2 && field / area < 0.97, `${theme.id}: o campo ocupa ${(100 * field / area).toFixed(0)}% do pano`);

  // Nas medidas e nas dobras em que o jogo o usa: mastro, telhado de perto e de longe, popa do barco (em milésimos) e maravilha de paisagem.
  for (const [len, h, folds, sway] of [[LEN, H, 7], [0.058, 0.034, 5], [0.058, 0.034, 2], [0.034, 0.022, 5], [60, 40, 6, true], [60, 40, 3, true]] as const) for (const phase of [0, 1, 2.5, 4]) {
    const { under, over } = sunk(clothParts(flag, len, h, 0, folds, sway ? (t) => Math.min(0.999, t ** 1.4) : undefined), len, phase);
    assert.equal(under, 0, `${theme.id}: o desenho afunda no campo em ${under} de ${over} pontos (${len} × ${h}, ${folds} dobras, fase ${phase})`);
    assert.equal(over > 0, OVERLAID.has(flag.cut), `${theme.id}: desenho sobreposto ${over}`);
  }
  // Com qualquer cor da casa (as do menu e a de cada paisagem, que o caderno de campo libera) o desenho se vê no campo, e uma cor dele na
  // outra: a estrela some se o quartel atrás dela vira linho.
  const extra = THEMES.map((t) => ({ id: `tema:${t.id}`, name: t.name, hex: String(t.ui.accent) }));
  for (const house of [...Object.keys(HOUSE_COLORS), ...extra.map((c) => c.id)]) {
    const { field, colors } = dress(theme, house, extra).flag!;
    assert.equal(field, extra.find((c) => c.id === house)?.hex ?? HOUSE_COLORS[house as keyof typeof HOUSE_COLORS].hex);
    colors.forEach((c, i) => {
      assert.ok(colorGap(c, field) >= FLAG_GAP, `${theme.id}: ${c} some no campo ${house}`);
      for (const o of colors.slice(i + 1)) assert.ok(colorGap(c, o) >= FLAG_GAP, `${theme.id}: ${c} some em ${o} com ${house}`);
    });
  }

  // O pano girado das maravilhas de paisagem: a normal gira com ele, para o mesmo lado da face.
  for (const ry of [0.3, 1.9, 3.3, 5]) for (const { geo } of stillCloth(flag, 0.034, 0.022, 0.1, ry)) {
    const pos = geo.attributes.position, nor = geo.attributes.cloth;
    assert.equal(geo.attributes.flap, undefined, `${theme.id}: o pano da maravilha tremularia`);
    if (nor) for (let i = 0; i < pos.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((j) => new Vector3().fromBufferAttribute(pos, i + j)), face = b.sub(a).cross(c.sub(a)).normalize();
      for (let j = 0; j < 3; j++) assert.ok(face.dot(new Vector3().fromBufferAttribute(nor, i + j)) > 0.7, `${theme.id}: normal virada no pano girado de ${ry}`);
    }
  }

  // No kit pronto, o peso do desenho vem com sinal trocado (não tinge) e o do campo, acima de 1.
  const lib = new Lib();
  lib.applyTheme(theme);
  for (const key of ['pennant', 'center:2', 'wonder:crown']) {
    const g = lib.geos.get(key), t = g && valores(g.attributes.tint);
    if (!t) continue;
    if (t.some((v) => v > 1) || key === 'pennant') assert.ok(t.some((v) => v > 1.1) && t.some((v) => v < -0.1), `${theme.id}: ${key} sem campo ou sem desenho`);
    assert.ok(t.every((v) => v > -1 && v < 2), `${theme.id}: ${key} com tint fora de -1 a 2`);
  }

  // Último telhado: o que o tema diz, e nas eras antes nada.
  for (let era = 0; era < 4; era++) for (const k of housesAtEra(theme, era)) {
    const want = era === 3 && (k.body === 'tall' || k.body === 'sobrado') ? flag.roof : undefined;
    assert.deepEqual([!!k.pennant, !!k.flag, !!k.vane], [want === 'pano', want === 'pano', want === 'grimpa'], `${theme.id}: telhado da era ${era}`);
  }
  // A cor escolhida por quem joga toma o campo; sem escolha, fica a da época.
  assert.equal(flagField(dress(theme, null)), flag.field);
  assert.notEqual(flagField({ ...theme, flag: undefined }), undefined);
}
console.log(`bandeiras: ${THEMES.length} panos, um por época, sem abrir ao tremular`);
