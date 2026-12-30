// O chão que reage (`livingSoil`): folhas caídas por tema, chão que continua molhado depois da chuva e poeira só na via solta e seca.
import { AirLayer } from '../src/render/airLayer';
import { rainAtCpu, soakedAtCpu, type FrontKind } from '../src/render/front';
import { T } from '../src/core/tiles';
import { dustAt, dustColor, looseRoad } from '../src/render/looseRoad';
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

// O pó tem a cor do solo, nunca o cinza da fumaça (pedido do Roger, 30/12/2026): terra é quente (vermelho > verde > azul) e tem cor de sobra; o
// limite é daqui, lido do hexadecimal, sem passar pela conta do jogo. Na água não sobe pó, e na neve sobe neve.
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const dry = [T.Grass, T.Forest, T.Wheat, T.Village, T.Rail, null];
for (const t of THEMES) {
  const [r, g, b] = rgb(t.dust);
  ok(/^#[0-9a-f]{6}$/i.test(t.dust) && r > g && g > b && (r - b) / r > 0.18, `${t.id}: a terra do pó (${t.dust}) é cinza ou fria`);
  ok(dustAt(t, T.Water, 0) === null, `${t.id}: da água não sobe pó`);
  for (const at of dry) {
    const c = dustAt(t, at, 0)!, [r, g, b] = rgb(`#${c.getHexString()}`), smoke = rgb(t.smoke);
    ok(r >= g && g > b && (r - b) / r > 0.12, `${t.id}, terreno ${at}: pó acinzentado (#${c.getHexString()})`);
    ok(Math.hypot(r - smoke[0], g - smoke[1], b - smoke[2]) > 40, `${t.id}, terreno ${at}: pó na cor da fumaça`);
    ok(dustAt(t, at, 0) !== c, `${t.id}: a partícula guarda a cor, então ela não pode ser reaproveitada`);
    const s = rgb(`#${dustAt(t, at, 1)!.getHexString()}`);
    ok(Math.min(...s) > 225 && s[2] >= s[0], `${t.id}, terreno ${at}: com neve no chão devia subir neve (${s})`);
  }
}

if (fails) process.exit(1);
console.log('ok: o chão que reage');
