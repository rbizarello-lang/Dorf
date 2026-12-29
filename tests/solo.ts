// O chão que reage (`livingSoil`): folhas caídas por tema, chão que continua molhado depois da chuva e poeira só na via solta e seca.
import { AirLayer } from '../src/render/airLayer';
import { rainAtCpu, soakedAtCpu, type FrontKind } from '../src/render/front';
import { dustColor, looseRoad } from '../src/render/looseRoad';
import { THEMES } from '../src/themes/themes';
import { withSafeColors } from '../src/ui/a11y';
import * as THREE from 'three/webgpu';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

// Folhas: só no outono e na estação seca, com duas cores válidas, e fora das cores seguras (cobririam a cor da legenda).
const strewn = new Set<string>();
for (const t of THEMES) {
  for (const [s, look] of Object.entries(t.seasonLook ?? {})) {
    if (!look?.fallen) continue;
    strewn.add(t.id);
    ok(s === '2' || s === '3', `${t.id}: folhas caídas na estação ${s}`);
    ok(look.fallen.amount > 0 && look.fallen.amount <= 1, `${t.id}: quantidade de folhas de 0 a 1`);
    ok(look.fallen.colors.every((c) => /^#[0-9a-f]{6}$/i.test(c)), `${t.id}: cores das folhas`);
  }
  ok(Object.values(withSafeColors(t).seasonLook ?? {}).every((l) => !l?.fallen), `${t.id}: as cores seguras tiram as folhas do chão`);
}
ok(['holanda', 'brasil', 'novainglaterra'].every((id) => strewn.has(id)) && strewn.size === 3, `temas com folhas: ${[...strewn].join()}`);
// A Nova Inglaterra só ganhou o chão: sem `std` as copas de outono perderiam a tinta de sempre.
ok(THEMES.find((t) => t.id === 'novainglaterra')!.seasonLook![2]!.std === true, 'Nova Inglaterra: copas com a tinta padrão');

// O chão molhado dura mais que a chuva: seco antes dela, encharcado durante e ainda depois, seco no fim.
const cam = new THREE.PerspectiveCamera();
for (const kind of ['rain', 'snow', 'sand'] as FrontKind[]) {
  const air = new AirLayer();
  air.setIsle(3, -2, 8);
  air.startFront(kind);
  air.tick(0.05, cam, '#ffffff', 0);
  ok(soakedAtCpu(3, -2) < 0.01, `${kind}: seco antes da frente`);
  let stormed = false, after = 0;
  for (let t = 0; t < 400 && air.active; t += 0.05) {
    air.tick(0.05, cam, '#ffffff', 0);
    const now = rainAtCpu(3, -2), soaked = soakedAtCpu(3, -2);
    if (now > 0.9) stormed = true;
    if (stormed && now === 0 && !after) after = soaked;
  }
  ok(stormed && after > 0.25, `${kind}: o chão continua molhado ou coberto quando a frente acaba de passar (${after.toFixed(2)})`);
  // `active` termina com a travessia; o chão ainda leva 45 s para secar.
  for (let t = 0; t < 50; t += 0.05) air.tick(0.05, cam, '#ffffff', 0);
  ok(!air.active && soakedAtCpu(3, -2) === 0, `${kind}: seco no fim`);
}

// Poeira e barro: só nas vias de terra e de areia; na trilha coberta de neve sobe neve solta, não terra.
const LOOSE: Record<string, boolean> = { holanda: false, egito: true, oriental: false, brasil: false, inverno: true, chamonix: false, provenca: true, novainglaterra: true, capadocia: true };
for (const t of THEMES) {
  ok(looseRoad(t) === LOOSE[t.id], `${t.id}: via ${t.road} ${LOOSE[t.id] ? 'devia' : 'não devia'} soltar pó`);
  ok(dustColor(t, 0).getHex() === new THREE.Color(t.roadLook?.bed ?? t.roadBed).getHex(), `${t.id}: a seco o pó tem a cor da via`);
  ok(dustColor(t, 1).getHex() === new THREE.Color(t.smoke).getHex(), `${t.id}: com neve no chão sobe neve`);
}

if (fails) process.exit(1);
console.log('ok: o chão que reage');
