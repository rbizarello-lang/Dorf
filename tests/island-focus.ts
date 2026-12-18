// Foco que acompanha a ilha (A5 da direção de arte): as contas puras do círculo da ilha, da faixa nítida do Cinema e da faixa
// da miniatura da Alta. Oráculos à mão: círculos e telas desenhados aqui.
import assert from 'node:assert/strict';
import { ISLE_DOF, TILT_HALF, isleFocalLength, isleTiltBand, islandCircle } from '../src/render/islandFocus';

// --- círculo: centro da caixa, raio até o centro mais longe com uma peça de folga
assert.equal(islandCircle([]), null);
assert.deepEqual(islandCircle([{ x: 2, z: 3 }]), { x: 2, z: 3, r: 1 });
{
  const c = islandCircle([{ x: -3, z: 0 }, { x: 3, z: 0 }, { x: 0, z: 4 }, { x: 0, z: -4 }])!;
  assert.deepEqual([c.x, c.z, c.r], [0, 0, 5]);
  // A ordem das peças não muda o círculo.
  assert.deepEqual(islandCircle([{ x: 0, z: -4 }, { x: 0, z: 4 }, { x: 3, z: 0 }, { x: -3, z: 0 }]), c);
}

// --- Cinema: a faixa nítida cobre a beira mais longe e a mais perto da ilha, nunca estreita a de sempre
{
  // Alvo no centro da ilha de raio 6, olho a 20, câmera a 45°: a beira de trás está a 6 × cos 45° na profundidade.
  const cos = Math.SQRT1_2;
  const L = isleFocalLength(3.2, 20, 0, 6, cos);
  assert.ok(Math.abs(L - 6 * cos * ISLE_DOF) < 1e-9, `faixa ${L}`);
  // Ilha pequena: fica a de sempre.
  assert.equal(isleFocalLength(8, 20, 0, 1, cos), 8);
  // Alvo na beira da frente (a ilha toda para trás): conta a beira de trás inteira.
  assert.ok(Math.abs(isleFocalLength(1, 20, 6, 6, cos) - 12 * cos * ISLE_DOF) < 1e-9);
  // A frente nunca passa de 65% do olho (a ilha atrás da câmera não alarga a faixa sem fim).
  assert.ok(Math.abs(isleFocalLength(1, 10, -40, 50, 1) - Math.max(10 * 1 , 6.5) * ISLE_DOF) < 1e-9);
  // No DepthOfFieldNode o borrão é smoothstep(0, faixa, distância): na beira, abaixo de 30% do máximo.
  const x = 1 / ISLE_DOF, coc = x * x * (3 - 2 * x);
  assert.ok(coc < 0.3, `borrão na beira ${coc}`);
}

// --- Alta: a faixa da miniatura cobre a ilha na tela, com folga, entre a de sempre e a tela inteira
{
  assert.deepEqual(isleTiltBand(0.45, 0.55), { top: TILT_HALF, foot: TILT_HALF }, 'ilha pequena: a faixa de sempre');
  const b = isleTiltBand(0.2, 0.85);
  assert.ok(Math.abs(b.top - 0.33) < 1e-9 && Math.abs(b.foot - 0.38) < 1e-9, JSON.stringify(b));
  assert.deepEqual(isleTiltBand(-0.3, 1.4), { top: 0.5, foot: 0.5 }, 'ilha maior que a tela: sem borrão');
}
console.log('island-focus: ok');
