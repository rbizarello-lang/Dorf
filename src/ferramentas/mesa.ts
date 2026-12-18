// Mesa de ajuste: um painel lil-gui ligado aos uniformes que o jogo já tem (`U`, `P`, `A`) e à luz (`LUZ.estudo`, `World.luz`).
// Só existe no build de ferramentas (`npm run build:ferramentas`, publicado em /ferramentas/): o jogo de todos não leva um byte
// dela (o `import` em main.ts fica num ramo que o build comum corta). Quem ajusta mexe com a placa de verdade e aperta
// "copiar valores": sai um trecho de código para o agente colar e um endereço que reabre a mesa com os mesmos números.
//
// O valor tocado fica "travado": o mundo recalcula muitos uniformes a cada quadro (hora, noite, zoom), então a mesa os reaplica
// a cada desenho, por cima do que o quadro calculou. Para isso ela embrulha `renderer.render` daqui, sem gancho em world.ts
// (arquivo de render, de outra frente). "Soltar tudo" devolve o controle ao jogo.
import type * as THREE from 'three/webgpu';
import GUI from 'three/addons/libs/lil-gui.module.min.js';
import { A } from '../render/atmosphere';
import { U } from '../render/materials';
import { P } from '../render/post';
import { LUZ, type World } from '../render/world';
import { ATM, DOURADA, ESTUDO, GRUPOS, HORAS, MAT, POS, SOL, TRIOS, codifica, conta, decodifica, prende, trecho, type Faixa, type Hora, type Valores } from './valores';

type Uni = { value: unknown };
type Bolsa = Record<string, Uni | undefined>;
const uni = (src: unknown, k: string) => (src as Bolsa)[k];
const ehNum = (u: Uni | undefined): u is { value: number } => !!u && typeof u.value === 'number';
const ehTrio = (u: Uni | undefined): u is { value: THREE.Color | THREE.Vector3 } =>
  !!u && typeof u.value === 'object' && u.value !== null && typeof (u.value as { fromArray?: unknown }).fromArray === 'function';

/** `ajuste` é o texto do parâmetro `ajuste=` (query ou hash), lido em main.ts como os outros parâmetros (invariante 12). */
export function instalaMesa(world: World, ajuste: string | null) {
  const estudo = LUZ.estudo!;
  const gold = estudo.gold!;
  const estudoAntes = { az: estudo.az, drop: estudo.drop, minElev: estudo.minElev, key: estudo.key, fill: estudo.fill, gold: { ...gold } };
  const vals: Valores = {};
  const grupos = { P, U, A } as const;

  // Reaplica o que está travado. Chamado a cada `renderer.render` (o quadro chama vários: cena, sombra, pós); é idempotente.
  const aplica = () => {
    for (const g of ['P', 'U', 'A'] as const) {
      for (const [k, x] of Object.entries(vals[g] ?? {})) {
        const u = uni(grupos[g], k);
        if (ehNum(u)) u.value = x;
      }
    }
    for (const [k, t] of Object.entries(vals.trios ?? {})) {
      const u = uni(P, k);
      if (ehTrio(u)) u.value.fromArray(t);
    }
  };
  const renderer = world.renderer as unknown as { render: (...a: unknown[]) => unknown };
  const render = renderer.render.bind(renderer);
  renderer.render = (...a: unknown[]) => {
    aplica();
    return render(...a);
  };

  // O que não é uniforme (luz, preset, hora) vale na hora e o mundo refaz o céu.
  const luzAgora = () => {
    Object.assign(estudo, estudoAntes, { gold: estudo.gold }, vals.estudo ?? {});
    Object.assign(gold, estudoAntes.gold, vals.dourada ?? {});
    Object.assign(world.luz, { turn: 0, elev: 0, key: 1, fill: 1 }, vals.sol ?? {});
    world.refreshSky();
  };

  const gui = new GUI({ title: 'Mesa de ajuste', width: 310 });
  // Abaixo da barra do jogo (nunca esconder o desfazer, a pilha e o placar), com rolagem própria; o título recolhe o painel.
  Object.assign(gui.domElement.style, { zIndex: '9999', top: '72px', right: '8px', maxHeight: 'calc(100vh - 84px)', overflowY: 'auto' });
  gui.domElement.dataset.mesa = '1';
  let controles = 0;

  const hora = { hora: world.timeOfDay as Hora };
  controles++;
  gui.add(hora, 'hora', [...HORAS]).name('hora do dia').onChange((t: Hora) => {
    vals.hora = t;
    world.setTimeOfDay(t, true);
  });

  // Régua de um uniforme numérico: mostra o valor que o jogo está usando (listen) e trava o tocado.
  const regua = (pasta: GUI, g: 'P' | 'U' | 'A', faixas: Record<string, Faixa>) => {
    for (const [k, f] of Object.entries(faixas)) {
      const u = uni(grupos[g], k);
      if (!ehNum(u)) continue;
      controles++;
      pasta.add(u, 'value', f[0], f[1], f[2]).name(k).listen().onChange((x: number) => {
        (vals[g] ??= {})[k] = prende(x, f);
      });
    }
  };
  // Régua de um objeto da luz (não é uniforme): muda o objeto e refaz o céu.
  const reguaLuz = (pasta: GUI, alvo: Record<string, number>, g: 'sol' | 'estudo' | 'dourada', faixas: Record<string, Faixa>) => {
    for (const [k, f] of Object.entries(faixas)) {
      if (typeof alvo[k] !== 'number') continue;
      controles++;
      pasta.add(alvo, k, f[0], f[1], f[2]).name(k).listen().onChange((x: number) => {
        (vals[g] ??= {})[k] = prende(x, f);
        world.refreshSky();
      });
    }
  };

  const comoNum = (o: object) => o as unknown as Record<string, number>;
  reguaLuz(gui.addFolder('Luz do sol, por cima da hora (World.luz)'), comoNum(world.luz), 'sol', SOL);
  const fe = gui.addFolder('Preset de luz "estudo" (LUZ, world.ts)');
  reguaLuz(fe, comoNum(estudo), 'estudo', ESTUDO);
  reguaLuz(fe.addFolder('hora dourada (gold)'), comoNum(gold), 'dourada', DOURADA);

  const fp = gui.addFolder('Pós (P, post.ts)');
  regua(fp, 'P', POS);
  for (const [k, f] of Object.entries(TRIOS)) {
    const u = uni(P, k);
    if (!ehTrio(u)) continue;
    const fc = fp.addFolder(`${k} (rgb linear)`);
    const eixos = 'r' in u.value ? (['r', 'g', 'b'] as const) : (['x', 'y', 'z'] as const);
    for (let i = 0; i < 3; i++) {
      controles++;
      fc.add(comoNum(u.value), eixos[i]!, f[0], f[1], f[2]).name(`${k}.${'rgb'[i]}`).listen().onChange(() => {
        const t = u.value.toArray() as number[];
        (vals.trios ??= {})[k] = [prende(t[0]!, f), prende(t[1]!, f), prende(t[2]!, f)];
      });
    }
    fc.close();
  }
  regua(gui.addFolder('Materiais (U, materials.ts)'), 'U', MAT);
  regua(gui.addFolder('Atmosfera (A, atmosphere.ts)'), 'A', ATM);

  const endereco = () => {
    // Tema, semente e hora da query continuam: o mesmo tabuleiro volta com os mesmos números.
    const url = new URL(location.href);
    // Os ensaios da query (`?mesa=clara`, `?jardins=vivos`...) ficam: o ajuste vale sobre eles.
    url.searchParams.delete('ajuste');
    url.hash = `ajuste=${codifica(vals)}`;
    return url.toString();
  };
  const texto = () => `// Mesa de ajuste: ${conta(vals)} valores (${world.timeOfDay}, tema ${world.theme?.id ?? '?'})\n${trecho(vals, estudoAntes).join('\n')}\n// Reabrir a mesa com estes números:\n// ${endereco()}`;
  // A caixa do texto copiado fica no canto até quem ajusta fechar (×): é de onde se copia à mão quando a área de transferência falha.
  const mostra = (t: string) => {
    let caixa = document.getElementById('mesa-saida');
    if (!caixa) {
      caixa = document.createElement('div');
      caixa.id = 'mesa-saida';
      Object.assign(caixa.style, { position: 'fixed', left: '12px', bottom: '12px', width: 'min(620px, 90vw)', zIndex: '9999' });
      const fecha = document.createElement('button');
      fecha.textContent = '×';
      fecha.title = 'fechar';
      Object.assign(fecha.style, { position: 'absolute', top: '4px', right: '6px', width: '32px', height: '32px', font: '20px sans-serif', background: 'none', color: '#e4efe4', border: '0', cursor: 'pointer' });
      fecha.onclick = () => caixa!.remove();
      const ta = document.createElement('textarea');
      ta.readOnly = true;
      Object.assign(ta.style, { boxSizing: 'border-box', width: '100%', height: '200px', font: '12px ui-monospace, monospace', background: '#141a16ee', color: '#e4efe4', border: '1px solid #8a8', borderRadius: '6px', padding: '8px 40px 8px 8px' });
      caixa.append(ta, fecha);
      document.body.appendChild(caixa);
    }
    const ta = caixa.querySelector('textarea')!;
    ta.value = t;
    ta.select();
  };
  const acoes = {
    copiar: () => {
      const t = texto();
      const cb = navigator.clipboard;
      if (cb) cb.writeText(t).then(() => mostra(t), () => mostra(t));
      else mostra(t);
    },
    soltar: () => {
      for (const k of Object.keys(vals)) delete (vals as Record<string, unknown>)[k];
      luzAgora();
      // Os uniformes voltam sozinhos ao que o quadro calcula; os que o jogo não recalcula voltam com a hora refeita.
      world.setTimeOfDay(world.timeOfDay, true);
    },
    inspetor: () => void abreInspetor(world, false),
    gradacao: () => void abreInspetor(world, true),
  };
  controles += 4;
  gui.add(acoes, 'copiar').name('copiar valores (código e endereço)');
  gui.add(acoes, 'soltar').name('soltar tudo (volta ao jogo)');
  gui.add(acoes, 'inspetor').name('abrir o inspetor do three');
  gui.add(acoes, 'gradacao').name('inspetor com gradação de cor (LUT)');
  for (const f of gui.foldersRecursive()) f.close();
  fp.open();

  // Reabre com os números de um endereço gerado pelo botão (já limpos pela lista fixa).
  const lido: Valores | null = ajuste ? decodifica(ajuste) : null;
  if (lido) {
    Object.assign(vals, lido);
    if (lido.estudo || lido.dourada || lido.sol) luzAgora();
    if (lido.hora) world.setTimeOfDay(lido.hora, true);
  }

  // Para agentes e capturas: o mesmo que o botão escreve (docs/GANCHOS.md).
  const w = window as unknown as Record<string, unknown>;
  w.__mesa = () => ({ controles, travados: conta(vals), valores: structuredClone(vals), texto: texto(), endereco: endereco() });
  w.__mesaGui = gui;
  return { controles, grupos: Object.keys(GRUPOS).length };
}

let inspetor: Promise<unknown> | null = null;

/**
 * Inspetor do three (abas de desempenho, memória, linha do tempo e o modo Overdraw). O jogo não usa `setAnimationLoop`, então
 * o começo e o fim do quadro são marcados embrulhando `World.tick`. Com `cor`, entra também a extensão de gradação do three
 * (rodas, curvas, exporta a LUT `.cube`): o menu dela a carrega por um endereço relativo ao módulo, que não existe no arquivo
 * único, então ela vem por import direto. A prévia ao vivo dela converte a cor duas vezes e lava a imagem: serve para desenhar
 * e exportar a LUT, não para julgar a imagem.
 */
function abreInspetor(world: World, cor: boolean) {
  inspetor ??= (async () => {
    const { Inspector } = await import('three/addons/inspector/Inspector.js');
    const ins = new Inspector();
    world.renderer.inspector = ins;
    document.body.appendChild(ins.domElement);
    // Abre já o painel (o botão dele fica no canto de cima, por baixo da barra do jogo).
    (ins as unknown as { profiler: { togglePanel(): void } }).profiler.togglePanel();
    const tick = world.tick.bind(world);
    (world as unknown as { tick: (dt: number) => void }).tick = (dt: number) => {
      ins.begin();
      tick(dt);
      ins.finish();
    };
    (window as unknown as Record<string, unknown>).__inspetor = ins;
    return ins;
  })();
  if (cor) {
    void inspetor.then(async (ins) => {
      const w = window as unknown as Record<string, unknown>;
      if (w.__cor) return;
      const { ColorGrading } = await import('three/addons/inspector/extensions/color-grading/ColorGrading.js');
      const cg = new ColorGrading();
      (ins as { addTab: (t: unknown) => void }).addTab(cg);
      w.__cor = cg;
    });
  }
  return inspetor;
}
