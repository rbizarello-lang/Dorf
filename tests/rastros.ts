// Rastros (`trackLayer.ts`): em que chão cada tema guarda marca, a fila em anel, o tempo que ela dura e o que a apaga antes.
import { SOILS, soilAt, TRACK_CAP, TrackLayer } from '../src/render/trackLayer';
import { looseRoad } from '../src/render/looseRoad';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

// Na via, a seco e depois da chuva: [seco, molhado].
const ROAD: Record<string, [string | null, string | null]> = {
  holanda: [null, null], egito: ['sand', 'mud'], oriental: [null, null], brasil: [null, null], inverno: ['snow', 'snow'],
  chamonix: [null, null], provenca: [null, 'mud'], novainglaterra: [null, 'mud'], capadocia: [null, 'mud'],
};
for (const t of THEMES) {
  const on = (wet: number) => soilAt({ snow: t.id === 'inverno' ? 1 : 0, loose: looseRoad(t), sandy: t.road === 'sand', wet });
  ok(on(0) === ROAD[t.id][0] && on(1) === ROAD[t.id][1], `${t.id}: a via guarda ${on(0)} a seco e ${on(1)} molhada`);
}
ok(soilAt({ snow: 0, loose: false, sandy: false, wet: 1 }) === null, 'relva molhada não guarda pegada');

const at = (x: number) => ({ x, y: 0, z: 0 });
const lay = new TrackLayer();
ok(!lay.mesh.visible && lay.alive === 0, 'sem passos não há malha à vista');
lay.add(at(0), at(0.05), 0.02, 'foot', 'sand');
lay.add(at(0), at(0.05), 0.02, 'ski', 'snow');
ok(lay.mesh.visible && lay.alive === 2, 'duas marcas');
// A duração sorteada vai de 85% a 115%: a areia apaga antes da neve.
for (let t = 0; t < SOILS.sand.life * 1.2; t += 0.5) lay.tick(0.5);
ok(lay.alive === 1, 'a marca na areia some antes da marca na neve');
for (let t = 0; t < SOILS.snow.life; t += 0.5) lay.tick(0.5);
ok(!lay.mesh.visible && lay.alive === 0, 'sem marca viva a malha sai do quadro');
lay.add(at(0), at(0.05), 0.02, 'hoof', 'snow');
for (let t = 0; t < SOILS.snow.life / 4; t += 0.5) lay.tick(0.5, 6);
ok(lay.alive === 0, 'a nevasca enche a marca bem antes');
for (let i = 0; i < TRACK_CAP + 50; i++) lay.add(at(i), at(i + 0.05), 0.02, 'wheel', 'mud');
ok(lay.alive === TRACK_CAP, 'cheia, a marca nova toma a vaga da mais velha');
lay.clear();
ok(lay.alive === 0 && !lay.mesh.visible, 'refazer o mapa limpa os rastros');

if (fails) process.exit(1);
console.log('ok: rastros');
