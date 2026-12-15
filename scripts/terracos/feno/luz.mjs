// Segundo ensaio, isolado do jogo e do estudo do feno. A versão base usa
// os mesmos parâmetros de câmera, luz e clima e zera os ajustes do ensaio.
import { build } from 'vite';
import { terrainPlugin } from '../build.mjs';
import { landscapes } from '../paisagens.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const late = process.env.DORF_FUNDO === '1';
const fastBoot = late && process.env.DORF_INICIO === '1';
if (fastBoot) {
  // O ensaio depende do contrato de isReady, do cache e das matrizes do r186.
  const {version} = JSON.parse(await readFile('node_modules/three/package.json','utf8'));
  if (version !== '0.186.1') throw Error('Revalidar a abertura com o three '+version);
}
const outDir=fastBoot ? (process.env.DORF_FLUXO==='1'?'.cache/fluxo/build':'.cache/inicio/build') : late ? (process.env.DORF_ZOOM === '1' ? '.cache/zoom/build' : '.cache/fps3060/build') : '.cache/feno/luz';
const desk=late ? outDir : '.cache/feno/Retalhos-Feno';
function once(code,key,replacement) {
  if(code.split(key).length!==2) throw Error('Rever o ensaio de luz em '+key);
  return code.replace(key,()=>replacement);
}
const plugin = {
  name:'retalhos-luz', enforce:'pre',
  transform(source,id) {
    // Apenas no pacote experimental. O grafo com matrizes por atributo depende
    // do formato da geometria, sem capturar um buffer de uma instância específica.
    if (fastBoot && id.endsWith('/three/build/three.webgpu.js')) {
      source=once(source,'instancedMesh( object );','if ( object.setupNamedMatrices ) object.setupNamedMatrices( builder ); else instancedMesh( object );');
      return once(source,'if ( object.isInstancedMesh || object.count > 1 ) {','if ( !object.setupNamedMatrices && ( object.isInstancedMesh || object.count > 1 ) ) {');
    }
    if (fastBoot && /\/src\/render\/(life|pool)\.ts$/.test(id)) {
      return "import { namedMatrices } from '../../scripts/terracos/jardins/inicio-lotes'; import { warmZoom } from './boardClarity';\n"+
        once(source,'this.mat, cap);','this.mat, cap); if (warmZoom) namedMatrices(m);');
    }
    // O fundo opaco continua antes das transparências. O teste de profundidade pode
    // poupar a iluminação da água ou da areia onde as peças já cobrem o quadro.
    if (late && id.endsWith('/src/render/world.ts')) {
      source = once(source,'voidMesh.renderOrder = -1;', 'voidMesh.renderOrder = 1;');
    }
    if (fastBoot && id.endsWith('/src/render/world.ts')) {
      // Praça e maravilha se renovam no desfazer. Se usarem a matriz do three em separado,
      // os dois programas de kit (cor e sombra) perdem o último usuário a cada reconstrução.
      source = "import { namedMatrices } from '../../scripts/terracos/jardins/inicio-lotes';\n"+source;
      for (const [line,mesh] of [
        ["this.lib.material('center'), 1);",'m'],
        ['this.lib.material(`monument:${k}`), 1);','mesh'],
        ['this.lib.material(key), n);','m'],
      ]) source = once(source,line,line+' if (warmZoom) namedMatrices('+mesh+');');
      source = "import { beginPipelines } from '../../scripts/terracos/jardins/inicio-gpu';\n"+once(source,'export class World {',`export class World {
  private prepared = false;
  opening: Promise<unknown> | null = null;
  preflight = false;`);
      source = once(source,'const restore = warmZoom && this.prepareZoom(shadowDue);',`
    const restore = warmZoom && this.prepareZoom(shadowDue);
    const endPrep = !this.prepared && warmZoom && this.backend === 'webgpu' && beginPipelines(this.renderer, this.scene);
    this.prepared = true;`);
      source = once(source,'      if (restore) restore();',`
      if (restore) restore();
      if (endPrep) {
        this.opening = endPrep();
        this.preflight = true;
        this.shadowClock = .25;
      }`);
    }
    if (fastBoot && id.endsWith('/src/main.ts')) {
      // Dois quadros completos antes de descobrir o mapa, inclusive com um passe de preparo.
      source = once(source,'if (stepCount === 2) bootDone();','if (stepCount === (world.preflight ? 3 : 2)) bootDone();');
      source = once(source,'if (!halted) requestAnimationFrame(frame);',`
      if (world.opening) {
        const loading = world.opening;
        world.opening = null;
        loading.finally(() => { if (!halted) requestAnimationFrame(frame) });
      } else if (!halted) requestAnimationFrame(frame);`);
    }
    if (id.endsWith('/src/main.ts')) return source.replaceAll('fenoval.','luzvale.');
    if (id.endsWith('/src/render/materials.ts')) {
      // Atenua apenas os termos extras da vegetação. A luz direta, a água,
      // o acendimento das janelas e os sinais de progresso continuam intactos.
      let code = once(source,'export const U = {',`
        export const U = {
          clearAir: uniform(0),
          matteCrop: uniform(0),
          clearLens: false,
      `);
      code=once(code,'mul(o.silk)', 'mul(o.silk).mul(float(1).sub(U.matteCrop.mul(.79)))');
      code=once(code,'mul(o.translucent)', 'mul(o.translucent).mul(float(1).sub(U.matteCrop.mul(.47)))');
      return code+`
        function readLight(value) {
          const style = matchMedia('(pointer:coarse)').matches ? 'base' : value;
          U.clearAir.value = Number(style==='ar' || style==='claro');
          U.clearLens = style==='lente' || style==='claro';
          U.matteCrop.value = Number(style==='plantas' || style==='claro');
        }
        readLight(new URLSearchParams(location.search).get('leitura'));
        window.__leitura=readLight;
      `;
    }
    if (id.endsWith('/src/render/atmosphere.ts')) {
      // A bruma distante e os bancos continuam no horizonte. O ajuste recua
      // progressivamente depois da faixa de profundidade em que se joga.
      const code=once(source,'const mist = A.mist.mul(banks).mul(land);',`
        const far = smoothstep(A.near.mul(.78),A.near.mul(1.36),positionView.z.negate());
        const relief = U.clearAir.mul(float(1).sub(far));
        const mist = A.mist.mul(banks).mul(land).mul(float(1).sub(relief.mul(.75)));
        const density = A.hazeDensity.mul(float(1).sub(relief.mul(.72)));
      `);
      return once(code,'layer(A.hazeDensity,','layer(density,');
    }
    if (id.endsWith('/src/render/world.ts')) {
      return once(source,'P.inkNear.value = eye * 2;',`
        if (U.clearLens) P.tilt.value *= .19;
        P.aberration.value = U.clearLens ? .00006 : .0007;
        P.grain.value = U.clearLens ? .012 : .032;
        P.inkNear.value = eye * 2;
      `);
    }
  }
};
await build({plugins:[terrainPlugin(true),plugin],build:{outDir,emptyOutDir:false}});
const html=(await readFile(outDir+'/index.html','utf8')).replace(/<link rel="(?:preconnect|manifest|apple-touch-icon)"[^>]*>/g,'');
const hook=`<script>
const paramsLuz=new URLSearchParams(location.search);
if (paramsLuz.get('theme')==='chamonix' && paramsLuz.get('seed')==='26' && paramsLuz.get('auto')==='39') {
  const {q,r,cams}=${JSON.stringify(landscapes.chamonix)};
  const view=paramsLuz.get('vista');
  let frames=0;
  function fitField() {
    if (window.__goto && !document.getElementById('boot') && window.__stats?.tiles===40)
      window.__goto(q,r,...cams[Object.hasOwn(cams,view)?view:'jogo']);
    else if (++frames<1800) requestAnimationFrame(fitField);
  }
  requestAnimationFrame(fitField);
}
if (new URLSearchParams(location.search).get('chuva')==='1') {
  let frames=0;
  function rain() {
    if (window.__weather && !document.getElementById('boot') && window.__stats) {
      window.__weather('rain',4);
      document.body.dataset.chuva='sim';
    } else if (++frames<1800) requestAnimationFrame(rain);
  }
  requestAnimationFrame(rain);
}
</script>`;
const end=html.lastIndexOf('</body>');
if(end<0)throw Error('HTML inválido');
await mkdir(desk+'/fotos',{recursive:true});
await writeFile(desk+'/luz.html',await readFile(new URL('luz.html',import.meta.url)));
await writeFile(desk+'/luz-jogo.html',html.slice(0,end)+hook+html.slice(end));
