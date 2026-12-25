// As bandeiras de cada tema (`Theme.flag`, `render/kits/bandeiras.ts`), em Node: cada época com o seu pano; as partes que se encostam com a
// mesma normal e o mesmo peso (senão o pano abre quando tremula); o desenho que tremula sem levar a cor da casa; e, na última era, o telhado
// de cada lugar (a grimpa, o pano dos Alpes ou nada).
import assert from 'node:assert/strict';
import { clothParts, flagField } from '../src/render/kits/bandeiras';
import { Lib } from '../src/render/lib';
import { THEMES } from '../src/themes/themes';
import { housesAtEra } from '../src/themes/progress';
import { dress } from '../src/ui/banner';

const LEN = 0.1, H = 0.054;
const cuts = THEMES.map((t) => t.flag?.cut);
assert.ok(cuts.every(Boolean), `tema sem bandeira: ${THEMES.filter((t) => !t.flag).map((t) => t.id)}`);
assert.equal(new Set(cuts).size, THEMES.length, `dois temas com o mesmo pano: ${cuts}`);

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

  // No kit pronto, o peso do desenho vem com sinal trocado (não tinge) e o do campo, acima de 1.
  const lib = new Lib();
  lib.applyTheme(theme);
  for (const key of ['pennant', 'center:2', 'wonder:crown']) {
    const g = lib.geos.get(key), t = g?.attributes.tint.array as Float32Array | undefined;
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
