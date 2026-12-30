// O chão que reage (`livingSoil`): folhas caídas por tema, chão que continua molhado depois da chuva e poeira só na via solta e seca.
import { AirLayer } from '../src/render/airLayer';
import { rainAtCpu, soakedAtCpu, type FrontKind } from '../src/render/front';
import { T } from '../src/core/tiles';
import { dustAt, dustColor, looseRoad } from '../src/render/looseRoad';
import { THEMES } from '../src/themes/themes';
import { PlaceEffects, type PlaceEffectsHost } from '../src/render/placeEffects';
import { TileContext } from '../src/render/tileContext';
import { hexToWorld } from '../src/core/hex';
import { Sprites } from '../src/render/fx';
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
const dry = [T.Grass, T.Forest, T.Field, T.Village, T.Rail, null];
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

// Quem levanta o pó (pouso, obra, maravilha) usa a cor e a altura do chão de cada ponto, nunca a cor da fumaça. Numa ladeira forte, o pó nasce
// fora da terra e corre rente a ela; perto de uma casa ele sai de fora da parede.
interface Grain { x: number; y: number; z: number; color: THREE.Color }
{
  const slope = (x: number, z: number) => 0.4 * x + 0.1 * z, sprites = new Sprites(), theme = THEMES[0];
  const list = () => (sprites as unknown as { soft: { list: Grain[] } }).soft.list;
  const host = { theme, sprites, heightAt: () => 0.05, riseAt: slope, soil: (x: number) => (x < 0 ? new THREE.Color('#804020') : new THREE.Color('#c0a040')) };
  const fx = new PlaceEffects(host as unknown as PlaceEffectsHost);
  for (const [n, r] of [[22, undefined], [5, 0.2], [1, 0.2]] as [number, number | undefined][]) {
    sprites.clear();
    fx.burst(0, 0, 'dust', n, 0, 0, r);
    ok(list().length >= n, `poeira (${n}, raio ${r}): saíram ${list().length}`);
    for (const p of list()) {
      ok(Math.hypot(p.x, p.z) >= (r ?? 0.86) * 0.9 - 1e-6, `poeira de raio ${r}: nasceu dentro da construção`);
      const [cr, , cb] = rgb(`#${p.color.getHexString()}`), ratio = cr / cb;
      ok(Math.abs(ratio - (p.x < 0 ? 0x80 / 0x20 : 0xc0 / 0x40)) < 0.5, `poeira em x ${p.x.toFixed(2)}: cor que não é a do chão dali (#${p.color.getHexString()})`);
    }
    let under = 0, seen = 0;
    for (let t = 0; t < 1; t += 0.05) {
      sprites.update(0.05);
      for (const p of list()) (seen++, p.y < 0.05 + slope(p.x, p.z) && under++);
    }
    ok(seen > 0 && under === 0, `poeira na ladeira: ${under} de ${seen} vezes debaixo da terra`);
  }
  // A virada de nível mais cheia (seis tipos de casa, oito de cada) e o Centro por último cabem no lote de partículas: o que passa dele some calado.
  sprites.clear();
  for (let i = 0; i < 48; i++) fx.burst(i, 0, 'dust', 5, 0, 0, 0.2);
  fx.burst(0, 0, 'dust', 34);
  ok(list().length === 48 * 5 + 34, `virada de nível: ${list().length} partículas de ${48 * 5 + 34}`);
  // A reforma de uma vila grande solta pó por todo lado: o pouso e o Centro continuam inteiros.
  sprites.clear();
  for (let i = 0; i < 400; i++) fx.workDust(i % 20, 0, 2, 0.2);
  const works = list().length;
  fx.burst(0, 0, 'dust', 34);
  fx.burst(3, 0, 'dust', 30);
  ok(works > 100 && list().length === works + 64, `reforma: ${works} partículas nas obras e ${list().length - works} de 64 no pouso e no Centro`);
}

// A peça que toca o chão ainda não está entre as assentadas: a altura dela vem da encosta que ela traz, e a das outras, das assentadas.
{
  const hill = (h: number) => ({ flat: false, at: () => h }), at = (q: number, r: number) => ({ q, r, rot: 2, key: q * 100 + r });
  const tiles = [at(0, 0), at(1, 0)];
  const ctx = new TileContext({ hillsOn: true, board: { get: (q: number, r: number) => tiles.find((p) => p.q === q && p.r === r) }, surfaces: new Map([[100, hill(0.1)]]) } as never);
  const east = hexToWorld(1, 0), falling = { key: 0, hill: hill(0.3) as never };
  ok(ctx.riseAt(0, 0) === 0 && ctx.riseAt(0, 0, falling) === 0.3, 'a peça que cai: altura da encosta dela');
  ok(ctx.riseAt(east.x, east.z, falling) === 0.1, 'a vizinha assentada: a altura dela, com outra caindo');
}

if (fails) process.exit(1);
console.log('ok: o chão que reage');
