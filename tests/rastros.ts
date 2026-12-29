// Rastros (`trackLayer.ts`): em que chão cada tema guarda marca, o que cada clima faz dele, a fila em anel, o tempo que ela dura e o
// que a apaga antes. No fim, o leitor de shaders do smoke (`scripts/shaderVars.mjs`), que acusa conta feita só dentro de um ramo.
import * as THREE from 'three/webgpu';
import { AirLayer } from '../src/render/airLayer';
import type { FrontKind } from '../src/render/front';
import { SkyDriver } from '../src/render/skyDriver';
import { SOILS, soilAt, TRACK_CAP, TrackLayer } from '../src/render/trackLayer';
import { looseRoad } from '../src/render/looseRoad';
import { THEMES, themeById } from '../src/themes/themes';
// @ts-expect-error módulo em JS, sem tipos
import { branchOnly } from '../scripts/shaderVars.mjs';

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

// O clima no `SkyDriver` de verdade: só a chuva faz barro; a neve que ficou no chão guarda pegada de neve até derreter; a areia que
// assenta não vira barro nem neve. Cada frente anda do começo ao fim, e o que se lê é a via de terra da Nova Inglaterra.
const cam = new THREE.PerspectiveCamera();
const SOIL: Record<FrontKind, string[]> = { rain: ['mud'], storm: ['mud'], snow: ['snow'], blizzard: ['snow'], sand: [], fog: [] };
for (const kind of Object.keys(SOIL) as FrontKind[]) {
  const d = new SkyDriver({ theme: themeById('novainglaterra'), rig: { target: new THREE.Vector3(), dist: 10 }, quality: 'low', sprites: {} } as unknown as ConstructorParameters<typeof SkyDriver>[0]);
  const air = new AirLayer(), seen = new Set<string>();
  d.air = air;
  air.setIsle(0, 0, 6);
  d.setWeather(kind);
  let after = false;
  for (let t = 0; t < 200; t += 0.25) {
    air.tick(0.25, cam, '#ffffff', 0);
    const soil = soilAt({ snow: d.whiteAt(1, -1), loose: true, sandy: false, wet: d.mudAt(1, -1) });
    if (soil) seen.add(soil);
    after ||= soil === 'snow' && !air.active;
  }
  ok([...seen].join() === SOIL[kind].join(), `${kind}: a via de terra guarda marcas de ${[...seen].join(' e ') || 'nada'}`);
  if (kind === 'snow') ok(after, 'a neve que ficou depois da frente ainda guarda pegada de neve');
}

// A conta feita só dentro de um ramo e lida fora dele vale zero sem erro nenhum (a luz da rajada, invariante 9).
const glsl = (body: string) => `float nodeVar0;\nvoid main() {\n${body}\n}`;
const reads = (body: string) => (branchOnly(glsl(body)) as string[]).join();
ok(reads('if ( a > 0.0 ) {\nnodeVar0 = 1.0;\nx = nodeVar0;\n}\ny = nodeVar0;') === 'nodeVar0', 'conta de ramo lida fora é acusada');
ok(reads('nodeVar0 = 1.0;\nif ( a > 0.0 ) {\nx = nodeVar0;\n}\ny = nodeVar0;') === '', 'conta feita antes do ramo vale nos dois');
ok(reads('if ( a > 0.0 ) {\nnodeVar0 = 1.0;\n} else {\nnodeVar0 = 2.0;\n}\ny = nodeVar0;') === '', 'conta feita nos dois ramos vale depois deles');
ok(reads('if ( a > 0.0 ) {\nnodeVar0 = 1.0;\n} else {\nif ( b ) {\nnodeVar0 = 2.0;\n}\n}\ny = nodeVar0;') === 'nodeVar0', 'um caminho sem a conta basta');
ok(reads('if ( a ) {\nnodeVar0 = 1.0;\n} else if ( b ) {\nnodeVar0 = 2.0;\n}\ny = nodeVar0;') === 'nodeVar0', 'fila de else if sem o else final é acusada');
ok(reads('if ( a ) {\nnodeVar0 = 1.0;\n} else if ( b ) {\nnodeVar0 = 2.0;\n} else {\nnodeVar0 = 3.0;\n}\ny = nodeVar0;') === '', 'com o else final ela vale');
ok(reads('if ( a ) {\nNORMAL_nodeVar0 = 1.0;\n}\ny = NORMAL_nodeVar0;') === 'NORMAL_nodeVar0', 'as cópias da normal também contam');

if (fails) process.exit(1);
console.log('ok: rastros');
