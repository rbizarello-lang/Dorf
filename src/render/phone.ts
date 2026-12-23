// Perfil de celular da Alta (`?celular=1`, desligado por padrão; docs/propostas/celular/). Só contas, sem DOM (tests/phone.ts).
//
// O padrão de hardware é o iPhone 16e: tela de 2532×1170 com densidade 3, 60 Hz. Pela regra comum o Auto põe o celular na Média com
// densidade 1,25 e o navegador amplia 17% dos pixels até a tela inteira. Aqui a Alta desenha a cena num orçamento de celular e a
// reconstrução temporal (`taauSplit`) a leva aos pixels da tela.
import type { Quality } from './world';

export const PHONE = {
  /** Teto da densidade do quadro na Alta: a tela do iPhone tem 3. */
  dpr: 3,
  /** Pixels da cena na Alta (a do computador tem 1440p, 3,7 milhões); o quadro sai com os pixels da tela. */
  scene: 1.1e6,
  /** Média, para onde o Auto desce se a Alta não couber: teto da densidade e pixels desenhados. */
  mediumDpr: 2,
  mediumPixels: 0.66e6,
  /** Degrau em que o Auto chega à Média: ali ela desenha menos pixels que o último degrau da Alta, senão descer de nível pesaria mais. */
  mediumStep: 1,
  /**
   * Degraus da resolução dinâmica: poucos e largos, porque cada troca realoca os alvos de desenho e o WebKit demora a devolver a
   * memória deles no WebGPU (WebKit 312563).
   */
  steps: [1, 0.82, 0.64],
  /** Quantas vezes por sessão a resolução pode voltar a subir, pelo mesmo motivo. */
  climbs: 1,
} as const;

/** O nível de baixo no Auto do celular: a Baixa, sem sombra nem pós, fica só para quem a escolhe. */
export const phoneLower = (q: Quality): Quality => (q === 'medium' || q === 'low' ? q : 'medium');

/**
 * WebKit (todo navegador de iPhone) com WebGPU anterior ao Safari 26.4: os lotes instanciados piscam e derrubam a página em cerca de
 * um minuto (WebKit 301627 e 302711). O aplicativo da Tela de Início não diz a versão no `userAgent`, então o sinal é o `WebTransport`,
 * que entrou no mesmo 26.4. Na dúvida fica o WebGL2, que desenha a mesma imagem.
 */
export const needsWebGL = (env: { vendor: string; webTransport: boolean }) => env.vendor.startsWith('Apple') && !env.webTransport;

/** Tempo mínimo entre duas voltas sozinhas (ms): uma placa que cai logo de novo mostra o cartão, em vez de recarregar sem parar. */
const RETURN_GAP = 120_000;

/** Depois de perder a placa de vídeo, a página pode recarregar sozinha? `last` é a hora da volta anterior, como foi guardada. */
export function canReturn(last: string | null, now: number): boolean {
  if (last === null) return true;
  const t = Number(last);
  return Number.isFinite(t) && t <= now && now - t > RETURN_GAP;
}
