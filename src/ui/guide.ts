// Três jogadas guiadas da primeira partida (J3.1): um cartão por jogada, no lugar da dica "Monte a
// paisagem". A primeira mostra onde encaixar (um anel no mapa), a segunda pede um giro, a terceira
// aponta a etiqueta de pontos. Nunca prende: qualquer jogada vale e avança, e dá para pular a
// qualquer momento. Acontece uma vez só. Puro: quem tem o DOM desenha o cartão e os realces.

/** Jogadas guiadas. */
export const GUIDE_STEPS = 3;
/** Quanto tempo o cartão de despedida fica na tela, em ms. */
export const GUIDE_BYE_MS = 9000;

interface GuideCard { title: string; html: string }
/** O que realçar na tela em cada passo: o anel na casa sugerida, os botões de girar, a etiqueta do fantasma. */
type GuideMark = 'anel' | 'giro' | 'etiqueta' | null;

/** A guia só vale para quem nunca a viu nem viu a dica do primeiro lance, fora dos modos de teste. */
export function guideWanted(stored: string | null, sawFirstTip: boolean, enabled: boolean) {
  return enabled && stored === null && !sawFirstTip;
}

/** A abertura é um replay de Terra contínua. No giro inicial, o anel liga as duas lavouras à peça da vez. */
export const BLOOM = { seed: 16058, start: [[0, 1, 0], [1, 0, 0]], q: 1, r: 1 } as const;
const LESSONS: readonly GuideCard[] = [
  { title: 'Dois campos, um encaixe', html: 'Passe a peça sobre o anel. Gire com <kbd>R</kbd> para comparar. Ligue as duas lavouras de uma vez e observe as tulipas.' },
  { title: 'Olhe para o que já plantou', html: 'Um encaixe entre duas lavouras faz florescer os dois lados. Agora procure um ponto em que possa unir duas bordas de uma vez.' },
  { title: 'Dê espaço à mata', html: 'Ao unir bosques, as árvores ficam mais densas. Experimente mais de um giro e observe as vizinhas em destaque.' },
  { title: 'Faça a vila crescer', html: 'Telhados vizinhos formam ruas. Compare o que muda na vila com os pontos da jogada antes de decidir.' },
  { title: 'Leia a encosta', html: 'Observe a prévia. Uma peça pode ganhar altura e desenvolver o terreno ao mesmo tempo. Tente prever quais vão mudar.' },
  { title: 'Siga a margem', html: 'Se vier um rio, procure outra margem de rio. Enquanto isso, preserve uma saída para a água.' },
  { title: 'Feche uma área', html: 'Procure uma área que só tenha uma abertura. Fechá-la desenvolve todo o grupo e devolve uma peça.' },
  { title: 'Escolha o seu caminho', html: 'Compare duas casas. Você prefere os pontos de agora ou uma ligação que faça crescer a paisagem?' },
];

export class Guide {
  /** Jogadas já feitas com a guia (0 a `GUIDE_STEPS`). */
  step = 0;
  /** A peça já foi girada neste passo. */
  turned = false;
  /** Pulada: some sem a despedida. */
  skipped = false;

  /** `touch`: tela de toque (os cartões falam em tocar, não em clicar e teclas). */
  constructor(private matchPoints: number, private touch = false, private mode = 'classico', readonly bloom = false) {}

  get length() {
    return this.bloom ? LESSONS.length : GUIDE_STEPS;
  }

  /** A guia ainda conduz uma jogada. */
  get active() {
    return !this.skipped && this.step < this.length;
  }

  /** Acabou pelas três jogadas (não pulada): mostra a despedida. */
  get finished() {
    return !this.skipped && this.step >= this.length;
  }

  /** Uma peça foi colocada, em qualquer casa: a guia avança. */
  placed() {
    if (!this.active) return;
    this.step++;
    this.turned = false;
  }

  /** O desfazer devolve a jogada: a guia volta um passo (nunca abaixo do primeiro). */
  undone() {
    if (this.skipped || this.step >= this.length) return;
    this.step = Math.max(0, this.step - 1);
    this.turned = false;
  }

  rotated() {
    if (this.active) this.turned = true;
  }

  skip() {
    this.skipped = true;
  }

  get mark(): GuideMark {
    if (!this.active) return null;
    if (this.bloom) return this.step === 0 ? 'anel' : 'etiqueta';
    return this.step === 0 ? 'anel' : this.step === 1 ? (this.turned ? null : 'giro') : 'etiqueta';
  }

  /** O cartão do passo, a despedida depois da terceira jogada, ou null se foi pulada. */
  get card(): GuideCard | null {
    if (this.skipped) return null;
    if (this.bloom) return LESSONS[this.step] ?? { title: 'Sua paisagem floresceu', html: 'Você completou as oito jogadas. Explore à vontade sem salvar ou volte à sua partida.' };
    if (this.step === 0 && this.mode === 'terra')
      return { title: 'Coloque a peça', html: `${this.touch ? 'Toque duas vezes na casa com o anel' : 'Clique na casa com o anel'}. Quanto maior a continuidade entre os terrenos, mais pontos você ganha. Compare os giros.` };
    if (this.step === 0)
      return { title: 'Coloque a peça', html: `${this.touch ? 'Toque na casa com o anel e toque de novo para colocar' : 'Leve a peça até a casa com o anel e clique'}. Cada borda igual à vizinha vale ${this.matchPoints} pontos.` };
    if (this.step === 1)
      return this.turned
        ? { title: 'Gire a peça', html: 'Isso. Agora coloque onde as bordas combinam com as vizinhas.' }
        : { title: 'Gire a peça', html: this.touch ? 'Gire com os botões ⟲ ⟳, embaixo, e veja as bordas mudarem de lugar.' : 'Gire com <kbd>R</kbd> ou o botão direito (no toque, os botões de girar) e veja as bordas mudarem de lugar.' };
    if (this.step === 2)
      return { title: 'Leia a etiqueta', html: 'A etiqueta sobre a peça diz quanto a jogada rende antes de colocar. Compare duas casas e fique com a maior.' };
    if (this.mode === 'zen') return { title: 'Pronto', html: 'No Zen as peças são infinitas. Quando quiser terminar, abra <b>Nova</b> e escolha <b>Encerrar e ver o resumo</b>.' };
    if (this.mode === 'exploradores') return { title: 'Pronto', html: 'Encontre os dez sítios antes que as peças acabem. Cada peça que sobrar soma pontos.' };
    return { title: 'Pronto', html: 'A partida acaba quando a pilha esvazia. As regras ficam no <b>?</b>, e as dicas aparecem conforme você joga.' };
  }
}
