// Executado só na cópia da bancada. O gancho conta as instâncias no passe da câmera principal.
// A sombra usa outra câmera. Conta também as vagas livres enviadas ao desenho, com escala zero.
export function observeFields(world) {
  window.watched ??= new WeakSet();
  window.fieldWorld = world;
  window.submitted = [];
  for (const [key,pool] of world.pools) {
    if (!(window.green ? /^(crop:[^@]+|(?:flower|reed|grass)~?|bush)@/ : /^crop:tulip~?@/).test(key)) continue;
    const mesh = pool.mesh;
    if (window.watched.has(mesh)) continue;
    window.watched.add(mesh);
    const original = mesh.onBeforeRender;
    mesh.onBeforeRender = function(renderer, scene, camera, ...rest) {
      if (camera === world.camera) {
        const geo = this.geometry;
        window.submitted.push([key, this.count, this.count*(geo.index??geo.attributes.position).count/3]);
      }
      return original.call(this,renderer,scene,camera,...rest);
    };
  }
}

// Posições, orientações, escalas e cores como bytes exatos. Ignora a ordem dos lotes e as vagas livres.
export async function fieldSample() {
  const live=[];
  let total=0;
  for(const [key,pool] of window.fieldWorld.pools) {
    if(!(window.green ? /^(crop:[^@]+|(?:flower|reed|grass)~?|bush)@/ : /^crop:tulip~?@/).test(key)) continue;
    total+=pool.live;
    const m=pool.mesh;
    const cols=m.geometry.attributes.iColor.array;
    const mat=m.instanceMatrix.array;
    const bits=new Uint32Array(mat.buffer,mat.byteOffset,mat.length);
    const colors=new Uint32Array(cols.buffer,cols.byteOffset,cols.length);
    for(let i=0;i<m.count;i++) {
      if(!mat[i*16+5]) continue;
      const id=key.includes('~')||key.startsWith('bush@')?key+':'+i:key.split('@')[0];
      live.push([id,...bits.subarray(i*16,i*16+16),...colors.subarray(i*3,i*3+3)].join(','));
    }
  }
  if(total!==live.length || !total) throw Error('Contagem de plantas inconsistente');
  const bytes=new TextEncoder().encode(live.sort().join('\n'));
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  const calls=window.submitted;
  return {total,hash,calls:calls.length,triangles:calls.reduce((n,row)=>n+row[2],0)};
}
