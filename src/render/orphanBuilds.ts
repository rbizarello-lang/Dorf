import type * as THREE from 'three/webgpu';

interface Internals {
  _objects?: { _renderObjects?: Set<unknown> };
  _nodes?: { nodeBuilderCache?: Map<unknown, unknown>; getForRenderAsync?(renderObject: object): Promise<unknown>; delete(renderObject: object): unknown };
}

/** O preparo parou porque o material foi descartado no meio da montagem: não é defeito, o primeiro desenho monta de novo. */
export class OrphanBuild extends Error {}

/**
 * Joga fora a montagem de material que ficou sem dono. O `compileAsync` do three r186 monta o material em pedaços, entre um quadro e
 * outro. Se nesse meio-tempo a troca de qualidade descarta o material, o objeto de desenho sai de cena, mas a montagem termina e vai para o
 * cache, sem ninguém que a solte. Ela aponta para o nó de sombra antigo, e na volta àquele nível o three a reaproveitava: a sombra
 * errada do #297. Aqui a montagem órfã sai do cache e o preparo dela para com `OrphanBuild`.
 *
 * Os campos são internos do three: se sumirem numa versão nova, nada muda no jogo e `tests/orphan-builds.ts` acusa.
 */
export function dropOrphanBuilds(renderer: THREE.WebGPURenderer): boolean {
  const { _objects: objects, _nodes: nodes } = renderer as unknown as Internals;
  const alive = objects?._renderObjects, cache = nodes?.nodeBuilderCache, build = nodes?.getForRenderAsync;
  if (!nodes || !(alive instanceof Set) || !(cache instanceof Map) || !build) return false;
  nodes.getForRenderAsync = async (renderObject) => {
    const state = await build.call(nodes, renderObject);
    if (alive.has(renderObject)) return state;
    // Pelo valor, e não pela chave: a chave é refeita a cada consulta e já é a do material novo.
    for (const [key, s] of cache) if (s === state) cache.delete(key);
    nodes.delete(renderObject);
    throw new OrphanBuild('material descartado durante a montagem');
  };
  return true;
}
