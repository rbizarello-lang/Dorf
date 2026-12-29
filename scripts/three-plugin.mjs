// O three do pacote, só com o que o jogo usa. O pacote pronto dele (`build/three.webgpu.js` e `three.tsl.js`) lê cada função da TSL de um
// objeto só, e isso segura todas elas, com o que elas puxam; as fontes (`src/`) são módulos e o empacotador larga o que ninguém chama.
// A biblioteca padrão do renderizador ainda registra todo material, toda luz e todo tom de tela do three: aqui ficam os que o jogo cria.
// Saem também os métodos que gravam e leem cena em JSON e o gerente de realidade virtual, que o jogo nunca usa.
// Medido em 23/12/2026: 2.794 → 2.646 KB e 904 → 865 KB comprimidos no JavaScript; em 25/12, com o JSON e a realidade virtual, 2.838 →
// 2.778 KB no arquivo inteiro. Só vale no build do jogo: o servidor de
// desenvolvimento, os testes e a mesa de ajuste seguem com o pacote pronto, que é o mesmo código.
import path from 'node:path';
import { createRequire } from 'node:module';

// Com barras `/` também no Windows: é assim que o Vite escreve o endereço dos módulos (`id`).
const SRC = path.resolve(path.dirname(createRequire(import.meta.url).resolve('three/webgpu')), '../src').replaceAll('\\', '/');
const ENTRADAS = {
  three: 'Three.WebGPU.js',
  'three/webgpu': 'Three.WebGPU.js',
  'three/tsl': 'nodes/TSL.js',
};

/** O que fica na biblioteca padrão. Material ou luz nova no jogo entra aqui (o build para e avisa). */
const FICAM = ['MeshBasicMaterial', 'MeshStandardMaterial', 'DirectionalLight', 'HemisphereLight'];
const REGISTRO = /^\s*this\.add(?:Material|Light|ToneMapping)\(\s*\w+,\s*'?(\w+)'?\s*\);$/gm;
/** `THREE.X` do jogo que precisa estar registrado: os materiais comuns (os `NodeMaterial` se bastam) e as luzes. */
const USO = /\bTHREE\.(\w+(?:Light|Material|ToneMapping))\b/g;
/** A mesma coisa importada pelo nome: `import { SpotLight } from 'three/webgpu'`. */
const NOMEADO = /import\s*\{([^}]*)\}\s*from\s*['"]three(?:\/webgpu)?['"]/g;
/** Gravar e ler cena em JSON é do editor do three; o jogo nunca chama. Os tipos de `math/` ficam: são pequenos e `JSON.stringify` os usa. */
const JSON_DO_EDITOR = ['toJSON', 'fromJSON', 'serialize', 'deserialize'];
/** O jogo não entra em realidade virtual, mas o renderizador cria o gerente dela e o consulta a cada quadro. */
const SEM_XR = `export default class XRManager {
  enabled = false;
  isPresenting = false;
  cameraAutoUpdate = false;
  getEnvironmentBlendMode() {}
}`;
/** O que o three consulta no gerente: os de `SEM_XR` e os que ele só chama com `enabled` ou `isPresenting` ligado. Nome novo para o build. */
const XR_LIDO = ['enabled', 'isPresenting', 'cameraAutoUpdate', 'getEnvironmentBlendMode', 'renderLayers', 'updateCamera', 'getCamera'];
const CHAMA_JSON = new RegExp(`\\.(${JSON_DO_EDITOR.join('|')})\\(`);
const LIVRES = ['Material', 'NodeMaterial', 'NoToneMapping'];

/** O módulo sem os métodos de `JSON_DO_EDITOR` das classes dele. */
function semMetodos(ast, code) {
  const cortes = [];
  for (const no of ast.body) {
    const classe = no.type === 'ClassDeclaration' ? no : no.declaration;
    if (classe?.type !== 'ClassDeclaration') continue;
    for (const m of classe.body.body) if (m.type === 'MethodDefinition' && JSON_DO_EDITOR.includes(m.key.name)) cortes.push(m);
  }
  let out = '', fim = 0;
  for (const m of cortes) {
    out += code.slice(fim, m.start);
    fim = m.end;
  }
  return { code: out + code.slice(fim), map: null };
}

/** @returns {import('vite').Plugin} */
export function threeEnxuto() {
  return {
    name: 'retalhos-three-enxuto',
    enforce: 'pre',
    apply: 'build',
    resolveId: (id) => (Object.hasOwn(ENTRADAS, id) ? `${SRC}/${ENTRADAS[id]}` : null),
    transform(code, id) {
      if (id.endsWith('/StandardNodeLibrary.js')) {
        const achados = [...code.matchAll(REGISTRO)].map((m) => m[1]);
        const falta = FICAM.filter((n) => !achados.includes(n));
        if (falta.length) this.error(`a biblioteca do three mudou: ${falta.join(', ')} não está mais em StandardNodeLibrary.js (scripts/three-plugin.mjs)`);
        return { code: code.replace(REGISTRO, (linha, nome) => (FICAM.includes(nome) ? linha : '')), map: null };
      }
      if (id.endsWith('/renderers/common/XRManager.js')) return { code: SEM_XR, map: null };
      if (/\/three\/(?:src|examples)\//.test(id)) for (const [, n] of code.matchAll(/\bxr\.(\w+)/g)) {
        if (!XR_LIDO.includes(n)) this.error(`o three passou a usar xr.${n} (${path.basename(id)}): confira SEM_XR em scripts/three-plugin.mjs`);
      }
      if (id.startsWith(SRC) && !id.startsWith(`${SRC}/math/`) && JSON_DO_EDITOR.some((n) => code.includes(`${n}(`))) return semMetodos(this.parse(code), code);
      if (!id.startsWith(SRC) && CHAMA_JSON.test(code)) this.error(`${path.basename(id)} chama ${CHAMA_JSON.exec(code)[1]}, que sai do three no pacote: ver JSON_DO_EDITOR (scripts/three-plugin.mjs)`);
      if (!id.includes('node_modules')) {
        const nomes = [...code.matchAll(USO)].map((m) => m[1]);
        for (const [, lista] of code.matchAll(NOMEADO)) {
          for (const n of lista.replace(/\/\*[^]*?\*\/|\/\/.*$/gm, '').split(',').map((p) => p.trim().split(/\s+/)[0])) if (/(?:Light|Material|ToneMapping)$/.test(n)) nomes.push(n);
        }
        for (const nome of nomes) {
          if (!FICAM.includes(nome) && !LIVRES.includes(nome) && !nome.endsWith('NodeMaterial')) this.error(`THREE.${nome} não vai no pacote: ponha o nome em FICAM (scripts/three-plugin.mjs)`);
        }
      }
      return null;
    },
  };
}
