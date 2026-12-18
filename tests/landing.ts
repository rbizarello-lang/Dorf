// Pouso da peça (A3, src/render/landing.ts): a pose por instante. As expectativas saem do brief da tarefa (contato aos 0,27 s,
// antecipação de 0,03 em 0,07 s, compressão de ~5%, repique de ~1%, parada em ~0,45 s) e do código de antes para o `base`, não da
// própria curva: o teste recalcula o que importa amostrando o tempo.
import { contactAt, fxAtContact, landingPlant, landingPose, type LandingMode } from '../src/render/landing';

let fails = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    fails++;
    console.error('FALHOU: ' + msg);
  }
};
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;
const H = 1.2;
const samples = (from: number, to: number, step = 0.001) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

// Instante do contato em cada modo, e com "menos movimento" sem a espera.
check(near(contactAt('novo', false), 0.27), 'novo: contato aos 0,27 s');
check(near(contactAt('curto', false), 0.2), 'curto: contato aos 0,2 s');
check(near(contactAt('base', false), 0.16), 'base: contato aos 0,16 s, como antes');
for (const m of ['novo', 'curto', 'base'] as LandingMode[]) check(near(contactAt(m, true), 0.16), `${m}: menos movimento cai em 0,16 s`);
check(fxAtContact('novo') && fxAtContact('curto') && !fxAtContact('base'), 'efeitos no contato, menos no pouso de antes');

for (const mode of ['novo', 'curto', 'base'] as LandingMode[]) {
  for (const reduced of [false, true]) {
    const tag = `${mode}${reduced ? ' (menos movimento)' : ''}`;
    const c = contactAt(mode, reduced);
    // Começa onde o fantasma estava e chega ao chão exatamente no contato, sem atravessá-lo.
    const p0 = landingPose(0, H, mode, reduced);
    check(near(p0.dy, H) && near(p0.sy, 1) && near(p0.sxz, 1), `${tag}: a queda parte do fantasma, sem salto`);
    const before = landingPose(c - 1e-6, H, mode, reduced), at = landingPose(c, H, mode, reduced);
    check(before.dy < 1e-4 && near(at.dy, 0, 1e-12), `${tag}: chega ao chão no contato (${before.dy.toExponential(2)} → ${at.dy})`);
    // Nunca abaixo do chão nem acima da antecipação; nada de salto entre quadros de 1 ms na escala.
    let low = Infinity, high = -Infinity, jump = 0;
    let prev = p0;
    for (const t of samples(0, 2)) {
      const p = landingPose(t, H, mode, reduced);
      low = Math.min(low, p.dy);
      high = Math.max(high, p.dy);
      if (t > 0) jump = Math.max(jump, Math.abs(p.sy - prev.sy), Math.abs(p.sxz - prev.sxz));
      prev = p;
    }
    check(low >= 0, `${tag}: nunca abaixo do chão (${low})`);
    check(high <= H + 0.03 + 1e-9, `${tag}: sobe no máximo 0,03 (${(high - H).toFixed(4)})`);
    check(jump < 0.01, `${tag}: a escala anda sem quina (maior passo em 1 ms: ${jump.toFixed(4)})`);
    // Parado depois de 1 s.
    const rest = landingPose(c + 1, H, mode, reduced);
    check(near(rest.dy, 0) && Math.abs(rest.sy - 1) < 1e-3 && Math.abs(rest.sxz - 1) < 1e-3, `${tag}: em repouso 1 s depois do contato`);
    // Planta: começa e termina no tamanho certo.
    check(near(landingPlant(0, 0, 10, mode, reduced), 1, 1e-9), `${tag}: a planta entra sem salto`);
    check(Math.abs(landingPlant(3, 5, 10, mode, reduced) - 1) < 1e-3, `${tag}: a planta para no tamanho dela`);
  }
}

// Pouso novo: antecipação, compressão, repique e parada.
{
  const top = landingPose(0.07 - 1e-9, H, 'novo', false);
  check(Math.abs(top.dy - (H + 0.03)) < 1e-6, `novo: no alto da antecipação a peça está 0,03 acima do fantasma (${(top.dy - H).toFixed(4)})`);
  const after = samples(0.27, 1.27).map((t) => ({ t: t - 0.27, ...landingPose(t, H, 'novo', false) }));
  const squash = Math.max(...after.map((p) => 1 - p.sy));
  check(squash > 0.045 && squash < 0.055, `novo: comprime ~5% (${(squash * 100).toFixed(2)}%)`);
  const deepest = after.find((p) => near(1 - p.sy, squash))!;
  check(deepest.t > 0.03 && deepest.t < 0.12, `novo: o fundo da compressão vem logo depois do contato (${deepest.t.toFixed(3)} s)`);
  const rebound = Math.max(...after.filter((p) => p.t > deepest.t).map((p) => p.sy - 1));
  check(rebound > 0.003 && rebound < 0.02, `novo: repica ~1% (${(rebound * 100).toFixed(2)}%)`);
  const still = after.filter((p) => p.t >= 0.45).every((p) => Math.abs(p.sy - 1) < 0.004);
  check(still, 'novo: quase parado a partir de 0,45 s');
  // Volume: os lados abrem metade do que a altura fecha.
  check(after.every((p) => near(p.sxz - 1, -(p.sy - 1) / 2, 1e-12)), 'novo: os lados compensam metade da altura');
  // Menos movimento: sem mola nem estica.
  check(samples(0, 1.2).every((t) => { const p = landingPose(t, H, 'novo', true); return p.sy === 1 && p.sxz === 1; }), 'novo, menos movimento: sem achatamento');
  check(samples(0, 2).every((t) => landingPlant(t, 3, 10, 'novo', true) === 1), 'novo, menos movimento: as plantas não balançam');
  // As plantas balançam pouco (abaixo de 6%) e cada uma na sua vez.
  const swing = Math.max(...samples(0, 1).map((t) => Math.abs(landingPlant(t, 0, 10, 'novo', false) - 1)));
  check(swing < 0.06, `novo: a planta balança menos de 6% (${(swing * 100).toFixed(2)}%)`);
  check(landingPlant(0.05, 9, 10, 'novo', false) !== landingPlant(0.05, 0, 10, 'novo', false), 'novo: cada planta na sua vez');
}

// Pouso de antes, pelos números do código de antes (world.ts até f84f8e9): quique de 0,022 e achatamento de 8% no meio dos 0,32 s.
{
  const peakBounce = Math.max(...samples(0.16, 0.5).map((t) => landingPose(t, H, 'base', false).dy));
  check(peakBounce > 0.005 && peakBounce < 0.022, `base: o quique fica abaixo de 0,022 (${peakBounce.toFixed(4)})`);
  const mid = landingPose(0.16 + 0.16, H, 'base', false);
  check(near(mid.sy, 0.92, 1e-9) && near(mid.sxz, 1.03, 1e-9), `base: 8% de achatamento no meio (${mid.sy}, ${mid.sxz})`);
  check(near(landingPose(0.08, H, 'base', false).dy, H * (1 - 0.25), 1e-12), 'base: queda quadrática de 0,16 s');
  check(near(landingPlant(0.15, 0, 10, 'base', false), 1.18, 1e-9), 'base: a planta incha 18% no meio');
}

if (fails) {
  console.error(`${fails} falha(s) no pouso`);
  process.exit(1);
}
console.log('pouso: contato, antecipação, mola, plantas e o pouso de antes conferidos');
