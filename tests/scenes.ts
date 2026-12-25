// O convite das cenas (`src/ui/scenes.ts`): toda paisagem tem a sua, o convite espera, sai uma vez só, e só conta como vista quem chegou perto.
import assert from 'node:assert/strict';
import { FETES } from '../src/render/fete';
import { DROVES } from '../src/render/kits/tropa';
import { THEMES } from '../src/themes/themes';
import { SCENE, SceneWatch, cleanScenes, inviteText, sceneName, type SceneView } from '../src/ui/scenes';

const ids = THEMES.map((t) => t.id), names = THEMES.map((t) => sceneName(t, (k) => DROVES[k].name, (k) => FETES[k].name));
names.forEach((n, i) => assert(n && /^[ao]s? /.test(n), `${ids[i]}: cena sem nome com artigo (${n})`));
assert.equal(new Set(names).size, ids.length, 'duas paisagens com a mesma cena');
assert.equal(inviteText('o cortejo do daimiô'), 'O cortejo do daimiô está no mapa. Quer acompanhar?');
assert.equal(inviteText('a tropa de mulas'), 'A tropa de mulas está no mapa. Quer acompanhar?');

assert.equal(inviteText('os perus a caminho do mercado'), 'Os perus a caminho do mercado estão no mapa. Quer acompanhar?');

/** Passa `secs` segundos com a mesma vista, de meio em meio, e devolve os avisos com a hora. */
const run = (w: SceneWatch, secs: number, v: SceneView | null) => {
  const out: [string, number][] = [];
  for (let t = 0.5; t <= secs; t += 0.5) {
    const n = w.tick(0.5, v);
    if (n) out.push([n, t]);
  }
  return out;
};
const far: SceneView = { shown: true, dist: 14, followed: false }, near: SceneView = { ...far, dist: 4 }, off: SceneView = { ...far, shown: false };

const w = new SceneWatch();
assert.deepEqual(run(w, 60, null), [], 'convite sem cena');
assert.deepEqual(run(w, SCENE.invite - 0.5, far), [], 'convite cedo demais');
assert.deepEqual(run(w, 5, off), []);
assert.deepEqual(run(w, SCENE.invite - 0.5, far), [], 'a contagem não recomeçou fora do quadro');
assert.deepEqual(run(w, 60, far), [['convite', 0.5]], 'um convite só, e de longe a cena não conta como vista');
assert.deepEqual(run(w, 60, near), [['vista', SCENE.look]], 'de perto a cena conta uma vez');
w.reset();
assert.deepEqual(run(w, 60, { ...far, followed: true }), [['convite', 2.5], ['vista', 3]], 'acompanhar vale como chegar perto');

assert.deepEqual(cleanScenes(null, ids), []);
assert.deepEqual(cleanScenes('{x', ids), []);
assert.deepEqual(cleanScenes('{"egito":1}', ids), []);
assert.deepEqual(cleanScenes(JSON.stringify(['egito', 'marte', 'egito', 3, null, ids[0]]), ids), ids.filter((id) => id === 'egito' || id === ids[0]));
console.log(`cenas: ${names.join('; ')}`);
