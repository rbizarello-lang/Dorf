// Perfil de celular da Alta (src/render/phone.ts), a sonda do teto de quadros do sistema e a resolução dinâmica do celular.
import { DynRes } from '../src/render/dynres';
import { CapProbe } from '../src/render/framePacing';
import { QualityControl } from '../src/quality';
import { PHONE, canReturn, needsWebGL, phoneLower, phoneProfile } from '../src/render/phone';
import { farFrom, meanColor } from '../src/ui/edgeTint';
import { TAAU_MIN, taauSplit } from '../src/render/upscale';

let fails = 0;
const ok = (v: boolean, msg: string) => {
  if (!v) fails++;
  console.log(`${v ? '  ok' : 'FALHOU'}  ${msg}`);
};

console.log('Orçamento da cena no iPhone 16e');
{
  const full = 390 * 844 * PHONE.dpr ** 2;
  const s = taauSplit(full, PHONE.scene);
  ok(full === 2_962_440 && s.frame === 1, 'na resolução cheia o quadro tem todos os pixels da tela');
  ok(Math.abs(full * s.scale ** 2 - PHONE.scene) < 1 && s.scale > TAAU_MIN, `a cena cabe no orçamento (${s.scale.toFixed(2)} do lado)`);
  const px = PHONE.steps.map((r) => {
    const t = taauSplit(full, PHONE.scene, r);
    return full * (t.scale * t.frame) ** 2;
  });
  const med = 390 * 844 * Math.min(PHONE.mediumDpr ** 2, PHONE.mediumPixels / (390 * 844));
  ok(med * PHONE.steps[PHONE.mediumStep] ** 2 < px[px.length - 1], 'o Auto chega à Média com menos pixels que no último degrau da Alta');
  ok(px.every((p, i) => i === 0 || p < px[i - 1] * 0.75), 'cada degrau tira pelo menos um quarto dos pixels da cena');
}

console.log('Onde o perfil vale');
{
  const iphone = { vendor: 'Apple Computer, Inc.', coarse: true, side: 390 };
  ok(phoneProfile(null, iphone) && phoneProfile('x', iphone), 'padrão no iPhone (valor desconhecido na URL não muda nada)');
  ok(!phoneProfile('0', iphone), '`celular=0` volta à conduta de antes');
  ok(phoneProfile(null, { ...iphone, side: 440 }), 'também no maior iPhone');
  ok(!phoneProfile(null, { ...iphone, side: 744 }), 'fora do iPad');
  ok(!phoneProfile(null, { ...iphone, coarse: false }), 'fora do Mac');
  ok(!phoneProfile(null, { ...iphone, vendor: 'Google Inc.' }) && phoneProfile('1', { vendor: 'Google Inc.', coarse: false, side: 1080 }), 'no Android e no computador, só com `celular=1`');
}

console.log('Níveis, WebKit e volta sozinha');
ok(phoneLower('high') === 'medium' && phoneLower('medium') === 'medium', 'o Auto do celular para na Média');
ok(needsWebGL({ vendor: 'Apple Computer, Inc.', webTransport: false }), 'WebKit antes do 26.4: WebGL2');
ok(!needsWebGL({ vendor: 'Apple Computer, Inc.', webTransport: true }), 'WebKit 26.4 em diante: WebGPU');
ok(!needsWebGL({ vendor: 'Google Inc.', webTransport: false }) && !needsWebGL({ vendor: '', webTransport: false }), 'outros motores não mudam');
ok(canReturn(null, 1e9), 'primeira perda: volta sozinha');
ok(!canReturn(String(1e9 - 60_000), 1e9) && canReturn(String(1e9 - 121_000), 1e9), 'outra perda em menos de dois minutos: mostra o cartão');
ok(!canReturn('lixo', 1e9) && !canReturn(String(1e9 + 5000), 1e9), 'valor guardado inválido ou no futuro: mostra o cartão');

console.log('Sonda do teto do sistema');
{
  const measure = (p: CapProbe, dt: number) => {
    for (let i = 0; i < 20; i++) {
      const r = p.push(dt);
      if (r !== null) return r;
    }
    return null;
  };
  const p = new CapProbe();
  ok(!p.active && p.push(33) === null, 'parada, não mede');
  ok(p.start(1000) && p.active, 'começa');
  ok(measure(p, 33.3) === true && !p.active, '33 ms sem desenhar nada: o sistema limita a 30 qps');
  ok(!p.start(9_000) && !p.active, 'não repete antes de dez segundos');
  ok(p.start(12_000) && measure(p, 16.7) === false, '16,7 ms sem desenhar nada: quem é lenta é a placa');
  // Os primeiros intervalos ainda trazem os quadros que estavam na fila da placa.
  const q = new CapProbe();
  q.start(0);
  for (const dt of [70, 50, 40]) q.push(dt);
  ok(measure(q, 16.7) === false, 'a fila da placa no começo não conta');
  const h = new CapProbe();
  h.start(0);
  let r: boolean | null = null;
  for (const dt of [16, 16, 16, 16.7, 120, 16.7, 16.7, 16.7]) r = h.push(dt) ?? r;
  ok(r === false, 'um soluço no meio não vira teto');
}

console.log('Resolução dinâmica do celular');
{
  let now = 0;
  const run = (d: DynRes, dt: number, frames: number) => {
    const evs: string[] = [];
    for (let i = 0; i < frames; i++) {
      now += dt;
      const e = d.push(dt, now);
      if (e) evs.push(e);
    }
    return evs;
  };
  // Modo Pouca Energia: 33 ms por quadro com a placa folgada. A sonda segura a descida e a meta vira 30 qps.
  let asked = 0;
  const d: DynRes = new DynRes({ steps: PHONE.steps, climbs: PHONE.climbs, hold: () => (asked++, d.target === 60) });
  let evs = run(d, 1 / 30, 40 * 3);
  ok(evs.length === 0 && asked > 0 && d.step === 0, 'enquanto a sonda segura, a resolução fica');
  d.target = 30;
  evs = run(d, 1 / 30, 40 * 30);
  ok(evs.length === 0 && d.step === 0, 'com a meta em 30 qps, 33 ms por quadro não descem nada');
  run(d, 1 / 60, 40);
  ok(d.target === 60, 'o sistema soltou o teto: a meta volta a 60 qps');
  // Teto de 30 e placa que nem isso alcança: desce.
  d.target = 30;
  evs = run(d, 0.045, 40 * 3);
  ok(evs.includes('down'), 'com a meta em 30 qps, 45 ms por quadro descem');

  // Placa lenta de verdade: desce os degraus do celular e pede o nível de baixo.
  const s = new DynRes({ steps: PHONE.steps, climbs: PHONE.climbs });
  evs = run(s, 0.04, 40 * 5);
  ok(evs.slice(0, 3).join() === 'down,down,floor' && s.scale === 0.64, `placa lenta: ${evs.join(' ')}`);
  // Folga: sobe uma vez só por sessão, mesmo depois de um reset.
  evs = run(s, 0.012, 40 * 20);
  ok(evs.join() === 'up' && s.step === 1, `folga: sobe uma vez só (${evs.join(' ')})`);
  s.reset();
  run(s, 0.04, 40 * 2);
  evs = run(s, 0.012, 40 * 20);
  ok(evs.length === 0 && s.step === 1, 'a conta de subidas vale para a sessão');

  // Meta em 30 qps e placa a 40: o sistema já soltou o teto, e a busca pelos 60 recomeça.
  const f = new DynRes({ steps: PHONE.steps, climbs: PHONE.climbs });
  f.target = 30;
  evs = run(f, 0.025, 40 * 4);
  ok(f.target === 60 && evs.includes('down'), '25 ms por quadro com a meta em 30: volta a buscar 60 qps');

  // Sem opções nada muda: os degraus e a meta de sempre.
  const base = new DynRes();
  evs = run(base, 1 / 30, 40 * 6);
  ok(evs.join() === 'down,down,down,down,floor', `computador: ${evs.join(' ')}`);
}

console.log('Auto do celular de ponta a ponta (QualityControl)');
{
  // O navegador e o mundo de mentira: `raf` é o intervalo que o sistema entrega com o desenho parado, `draw` o do quadro desenhado.
  Object.assign(globalThis, { document: { hidden: false, createElement: () => ({ getContext: () => null }) } });
  let clock = 0;
  performance.now = () => clock;
  const play = (phone: boolean, raf: number, cost: number | ((scale: number) => number), seconds: number) => {
    const log: string[] = [];
    let skipped = 0;
    const world = { renderer: { backend: {} }, setNativeRes() {}, setResolutionScale: (s: number) => log.push(String(s)), setQuality: (q: string) => log.push(q) };
    const q = new QualityControl(world as never, { title: '', textContent: '' } as never, { toast() {} } as never, 'auto', true, null, null, phone, () => true);
    q.apply('auto');
    log.length = 0;
    const ms = () => (typeof cost === 'number' ? cost : cost(q.dynres.scale));
    let delta = ms();
    for (const end = clock + seconds * 1000; clock < end; ) {
      clock += delta;
      if (q.probing(delta)) {
        skipped++;
        delta = raf;
        continue;
      }
      const draw = ms();
      q.adapt(draw / 1000, clock);
      delta = draw;
    }
    return { log: log.join(' '), skipped, live: q.live, target: q.dynres.target, scale: q.dynres.scale };
  };
  const eco = play(true, 33.3, 33.3, 60);
  ok(eco.live === 'high' && eco.scale === 1 && eco.target === 30 && eco.log === '', 'Modo Pouca Energia por um minuto: Alta cheia');
  ok(eco.skipped > 0 && eco.skipped <= 9, `e uma sonda só (${eco.skipped} quadros sem desenhar)`);
  const slow = play(true, 16.7, 40, 60);
  ok(slow.live === 'medium' && slow.scale === 0.64 && !slow.log.includes('low'), `placa lenta por um minuto: para na Média (${slow.log})`);
  ok(slow.skipped > 0 && slow.skipped <= 9, `e uma sonda só (${slow.skipped} quadros sem desenhar)`);
  // O iPhone medido em 24/12/2026: 20,5 ms com a cena cheia (48,7 qps). Quanto disso cai com os pixels da cena não foi medido: metade aqui.
  const iphone = play(true, 16.7, (s) => Math.max(16.7, 20.5 * (0.5 + 0.5 * s * s)), 120);
  ok(iphone.live === 'high' && iphone.scale === 0.82, `iPhone medido: fica na Alta, um degrau abaixo (${iphone.log})`);
  ok(iphone.log.split(' ').length <= 3, 'e para de trocar de resolução depois de uma tentativa de subir');
  const pc = play(false, 33.3, 33.3, 60);
  ok(pc.live === 'low' && pc.skipped === 0, 'sem a chave: a conduta de sempre, sem sonda');
}

console.log('Barras do navegador na cor da borda do mapa');
ok(meanColor([10, 20, 30, 255, 30, 40, 50, 255])?.join() === '20,30,40', 'a cor é a média dos pixels lidos');
ok(meanColor([10, 20, 30, 255, 0, 0, 0, 0]) === null && meanColor([]) === null, 'quadro ainda não desenhado não vira cor');
ok(farFrom([20, 30, 40], null) && !farFrom([20, 30, 40], [25, 30, 35]) && farFrom([20, 30, 40], [20, 30, 60]), 'as ondas não mudam as barras; a troca de hora muda');

if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log('ok: perfil de celular');
