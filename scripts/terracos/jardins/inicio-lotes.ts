// Matrizes nomeadas para que o grafo TSL do kit possa ser reaproveitado.
// Cada geometria possui seus próprios dados, inclusive para o movimento do TRAA.
import { InstancedInterleavedBuffer, InterleavedBufferAttribute, type InstancedMesh } from 'three/webgpu';
import { attribute, mat4, normalLocal, positionLocal, positionPrevious, transformNormal, OnAfterObjectUpdate } from 'three/tsl';

function columns(name: string) {
  const column = (i: number) => attribute(name+i, 'vec4');
  return mat4(column(0), column(1), column(2), column(3));
}
function setup(builder: {needsPreviousData(): boolean; hasGeometryAttribute(name: string): boolean}) {
  const m=columns('loteM');
  positionLocal.assign(m.mul(positionLocal).xyz);
  if(builder.needsPreviousData()){
    OnAfterObjectUpdate(({object}) => {
      const mesh = object as InstancedMesh;
      const prev = (mesh.geometry.getAttribute('loteP0') as InterleavedBufferAttribute).data;
      if (prev.version !== mesh.instanceMatrix.version) {
        prev.array.set(mesh.instanceMatrix.array);
        prev.version = mesh.instanceMatrix.version;
      }
    });
    positionPrevious.assign(columns('loteP').mul(positionPrevious).xyz);
  }
  if(builder.hasGeometryAttribute('normal')) normalLocal.assign(transformNormal(normalLocal,m));
}
export function namedMatrices(mesh: InstancedMesh & {setupNamedMatrices?: typeof setup}) {
  const src=mesh.instanceMatrix;
  const now=new InstancedInterleavedBuffer(src.array,16,1);
  const prev=new InstancedInterleavedBuffer(src.array.slice(),16,1);
  for(let i=0;i<4;i++){
    mesh.geometry.setAttribute('loteM'+i,new InterleavedBufferAttribute(now,4,i*4));
    mesh.geometry.setAttribute('loteP'+i,new InterleavedBufferAttribute(prev,4,i*4));
  }
  let first=true;
  mesh.onBeforeRender=mesh.onBeforeShadow=()=>{
    // A primeira subida já leva a pose atual nas duas matrizes. Se o lote
    // ficar oculto depois dela, o primeiro zoom não reenvia a matriz inteira.
    if (first) {
      prev.array.set(src.array);
      prev.version = src.version;
      first = false;
    }
    if(now.version!==src.version){
      now.clearUpdateRanges();
      now.updateRanges.push(...src.updateRanges);
      src.clearUpdateRanges();
      now.version=src.version;
    }
  };
  mesh.setupNamedMatrices=setup;
}
