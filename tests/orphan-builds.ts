// `dropOrphanBuilds` (src/render/orphanBuilds.ts): a montagem de material que termina depois de o material ser descartado não pode ficar no
// cache do three. Confere com um renderizador de mentira e, no three de verdade, se os campos internos que ela usa ainda existem.
import fs from 'node:fs';
import { dropOrphanBuilds, OrphanBuild } from '../src/render/orphanBuilds';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

const alive = new Set<object>(), cache = new Map<string, object>(), deleted: object[] = [];
let finish = () => {};
const nodes = {
  nodeBuilderCache: cache,
  async getForRenderAsync(o: object) {
    await new Promise<void>((done) => (finish = done));
    const state = { o };
    cache.set(`chave ${cache.size}`, state);
    return state as unknown;
  },
  delete(o: object) { deleted.push(o); },
};
ok(dropOrphanBuilds({ _objects: { _renderObjects: alive }, _nodes: nodes } as never), 'o renderizador com os campos deveria ser aceito');

const kept = {}, lost = {};
alive.add(kept).add(lost);
const first = nodes.getForRenderAsync(kept);
finish();
ok((await first as { o: object }).o === kept && cache.size === 1, 'a montagem de quem continua em cena fica no cache');

const second = nodes.getForRenderAsync(lost).then(() => null, (e: unknown) => e);
alive.delete(lost); // a troca de nível descarta o material no meio da montagem
finish();
ok(await second instanceof OrphanBuild, 'o preparo do material descartado deveria parar');
ok(cache.size === 1 && [...cache.values()].every((s) => (s as { o: object }).o === kept), 'só a montagem órfã sai do cache');
ok(deleted.length === 1 && deleted[0] === lost, 'os dados do objeto descartado são soltos');
ok(!dropOrphanBuilds({} as never), 'sem os campos internos nada quebra');

const src = (f: string) => fs.readFileSync(new URL(`../node_modules/three/src/renderers/common/${f}`, import.meta.url), 'utf8');
ok(/this\._renderObjects = new Set\(\)/.test(src('RenderObjects.js')) && /this\._renderObjects\.delete\( renderObject \)/.test(src('RenderObjects.js')), 'o three não guarda mais os objetos de desenho num Set: rever orphanBuilds.ts');
ok(/this\.nodeBuilderCache = new Map\(\)/.test(src('nodes/NodeManager.js')), 'o cache de montagens do three mudou: rever orphanBuilds.ts');
ok(/await this\._nodes\.getForRenderAsync\( renderObject \)/.test(src('Renderer.js')) && /this\._objects = new RenderObjects/.test(src('Renderer.js')), 'o compileAsync do three mudou: rever orphanBuilds.ts');

if (fails) process.exit(1);
console.log('ok: a montagem de material sem dono sai do cache, e os internos do three existem');
