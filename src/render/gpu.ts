import * as THREE from 'three/webgpu';
import type { GpuInfo } from './gpuTier';
import { keepPrograms } from './keepPrograms';
import { dropOrphanBuilds } from './orphanBuilds';

// Criação do renderizador: WebGPU quando o navegador oferece, WebGL2 nos demais
// (o three.js troca de backend sozinho; os materiais TSL compilam para os dois).

export type Backend = 'webgpu' | 'webgl2';

/**
 * Chromium anterior ao formato final da especificação espera `swizzle` como dicionário
 * e rejeita a string 'rgba' que o three.js envia. 'rgba' é a identidade, então
 * retirar o campo não muda nada nos navegadores atuais e evita o erro nos antigos.
 */
function patchSwizzle() {
  type View = Record<string, unknown> | undefined;
  const G = (globalThis as { GPUTexture?: { prototype: { createView: (d?: View) => unknown; __retalhos?: boolean } } }).GPUTexture;
  if (!G || G.prototype.__retalhos) return;
  const orig = G.prototype.createView;
  G.prototype.createView = function (this: unknown, d?: View) {
    if (d && d.swizzle === 'rgba') {
      const rest = { ...d };
      delete rest.swizzle;
      return orig.call(this, rest);
    }
    return orig.call(this, d);
  };
  G.prototype.__retalhos = true;
}

/**
 * Matrizes de instância sempre por atributo (O3). O three guarda as matrizes de um `InstancedMesh` num bloco de uniformes quando
 * elas cabem no limite do aparelho (até ~1000 instâncias) e, nesse caso, o nome e o tamanho do bloco entram no texto do shader
 * de vértice (`NodeBuffer_<id>`, `mat4 buffer<id>[capacidade]`): cada lote, cada peça viva (fantasma, queda, pilha) e cada
 * crescimento de lote virava um programa novo, compilado na thread principal. Com o limite em 0 todo lote usa o caminho dos lotes
 * grandes (a matriz num buffer de atributos por instância), o texto do shader deixa de depender do lote e os lotes do mesmo
 * material dividem o programa. O jogo não usa esqueleto nem `range()`, os outros dois lugares que leem esse limite.
 * Custo: 4 atributos de vértice pela matriz e, com o TRAA, 4 pela matriz anterior (`tests/vbuf.ts` conta os dois limites do WebGPU).
 */
function instancesAsAttributes(renderer: THREE.WebGPURenderer) {
  const caps = (renderer.backend as unknown as { capabilities?: { getUniformBufferLimit?: () => number } }).capabilities;
  if (caps?.getUniformBufferLimit) caps.getUniformBufferLimit = () => 0;
}

/**
 * Perda da placa de vídeo (driver reiniciado, aba que ficou muito tempo em segundo plano, o sistema que tomou a GPU de volta).
 * O three só escreve no console e para de desenhar para sempre: a tela congelava sem aviso nenhum. Quem se inscreve aqui é
 * avisado uma vez por sessão, com a API que caiu ('WebGPU' ou 'WebGL'), venha a perda do mapa ou da peça da pilha.
 */
type LostFn = (api: string) => void;
const lostFns: LostFn[] = [];
let lostApi: string | null = null;

export function onGraphicsLost(fn: LostFn) {
  lostFns.push(fn);
  if (lostApi !== null) fn(lostApi);
}

function watchLoss(renderer: THREE.WebGPURenderer) {
  const base = renderer.onDeviceLost.bind(renderer);
  renderer.onDeviceLost = (info) => {
    base(info);
    if (lostApi !== null) return;
    lostApi = info.api;
    for (const fn of lostFns) fn(lostApi);
  };
}

/**
 * `trackTimestamp` liga as consultas de tempo da GPU (timestamp query no WebGPU, EXT_disjoint_timer_query
 * no WebGL2): só para `?bench` e `?gpu`, porque cada passe ganha duas escritas e a leitura volta por mapAsync.
 */
export async function createRenderer(canvas: HTMLCanvasElement, forceWebGL: boolean, trackTimestamp = false) {
  patchSwizzle();
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL, powerPreference: 'high-performance', trackTimestamp });
  watchLoss(renderer);
  await renderer.init();
  instancesAsAttributes(renderer);
  keepPrograms(renderer);
  dropOrphanBuilds(renderer);
  const backend: Backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
  return { renderer, backend };
}

/**
 * Nome e arquitetura da placa de vídeo, para o nível inicial do modo Auto (gpuTier.ts). O nome
 * completo vem do WebGL; com o backend WebGPU, um contexto WebGL de vida curta só para lê-lo.
 */
export function readGpuInfo(renderer: THREE.WebGPURenderer): GpuInfo {
  const backend = renderer.backend as { device?: { adapterInfo?: { vendor?: string; architecture?: string; description?: string } }; gl?: WebGL2RenderingContext };
  const ai = backend.device?.adapterInfo;
  const info: GpuInfo = { vendor: ai?.vendor || undefined, architecture: ai?.architecture || undefined, renderer: ai?.description || undefined };
  try {
    const gl = backend.gl ?? document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    if (gl && ext) info.renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') || info.renderer;
    if (gl && gl !== backend.gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    /* sem WebGL: fica o que o WebGPU informou */
  }
  return info;
}
