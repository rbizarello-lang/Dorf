import type { Node, NodeBuilder } from 'three/webgpu';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';

/**
 * Cascatas de sombra do sol (Ultra e Cinema) com a mesma montagem para todos os materiais.
 *
 * O `CSMShadowNode` do three r186 monta o nó de novo a cada material que o usa (`setup` chama `_setupFade`), e cada montagem cria
 * uniformes novos (`reference('_cascades')`, `shadowFar`). O id do bloco de uniformes das cascatas entra no texto do shader
 * (`NodeBuffer_<id>`), então cada lote novo, cada troca de forma de longe para perto e cada peça viva compilava um programa novo,
 * mesmo igual a um que já estava pronto: no Ultra, 40 programas ao aproximar a câmera e 18 a cada ida e volta do zoom, cada um
 * uma pausa de dezenas de milissegundos numa placa de verdade (o "giro" de até 1,9 s do `BENCH.md`). Aqui a montagem sai uma vez
 * e é reusada; o `Fn` de dentro roda de novo para cada material, como qualquer nó compartilhado do TSL, e o texto do shader de
 * materiais iguais fica igual, então o cache de programas do three o reaproveita.
 *
 * Troca de número de cascatas ou de `fade` pede um nó novo (`World.setCascades` já faz assim).
 */
export class StableCSMShadowNode extends CSMShadowNode {
  private shared: Node | null = null;

  setup(builder: NodeBuilder) {
    return (this.shared ??= super.setup(builder) as Node);
  }

  dispose() {
    this.shared = null;
    super.dispose();
  }
}
