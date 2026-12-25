// As cenas de cada paisagem (tabuleiro vivo, leva 3): a barca a cavalo, a procissão, as filas da estrada e os rebanhos em festa. Aqui fica o que
// dá para testar sem tela: quando convidar quem joga a olhar, quando a cena conta como vista e o que o Almanaque guarda (`retalhos.cenas`, a lista
// das paisagens cuja cena já foi vista). Só enfeite: fora do save e das regras.
import type { Theme } from '../themes/types';

/** O nome da cena de cada paisagem, com o artigo ("a caravana de camelos"), ou null onde não há. Os nomes de fila e de festa são os do mundo. */
export function sceneName(t: Theme, droveName: (k: NonNullable<Theme['drove']>['kind']) => string, feteName: (k: NonNullable<Theme['fete']>['kind']) => string): string | null {
  return t.towboat ? 'a barca puxada a cavalo' : t.parade ? 'o cortejo da barca sagrada' : t.drove ? droveName(t.drove.kind) : t.fete ? feteName(t.fete.kind) : null;
}

/** Segundos com a cena na tela até o convite, e segundos de perto até ela contar como vista. */
export const SCENE = { invite: 2.5, look: 3, near: 5.5 };

/** O que a tela mostra agora: a cena está no quadro? A que distância está a câmera? Quem joga a acompanha? */
export interface SceneView {
  shown: boolean;
  dist: number;
  followed: boolean;
}

/** Acompanha a cena de uma partida. Cada aviso sai uma vez só: `convite` (chame o olhar) e `vista` (anote no caderno). */
export class SceneWatch {
  private on = 0;
  private close = 0;
  private invited = false;
  private done = false;

  /** Partida nova ou paisagem trocada. */
  reset() {
    this.on = this.close = 0;
    this.invited = this.done = false;
  }

  tick(dt: number, v: SceneView | null): 'convite' | 'vista' | null {
    // Fora do quadro a contagem recomeça: passar a câmera por cima não é ver.
    this.on = v?.shown ? this.on + dt : 0;
    this.close = v?.shown && (v.followed || v.dist <= SCENE.near) ? this.close + dt : 0;
    if (!this.done && this.close >= SCENE.look) {
      this.done = this.invited = true;
      return 'vista';
    }
    if (!this.invited && this.on >= SCENE.invite) {
      this.invited = true;
      return 'convite';
    }
    return null;
  }
}

/** "A caravana de camelos está no mapa. Quer acompanhar?" O verbo segue o artigo do nome. */
export function inviteText(name: string) {
  return `${name[0].toUpperCase()}${name.slice(1)} ${/^[ao]s /.test(name) ? 'estão' : 'está'} no mapa. Quer acompanhar?`;
}

/** Lê o valor guardado contra a lista de paisagens: o que for desconhecido ou repetido sai. Nunca lança. */
export function cleanScenes(raw: string | null, themeIds: readonly string[]): string[] {
  try {
    const list: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(list) ? themeIds.filter((id) => list.includes(id)) : [];
  } catch {
    return [];
  }
}
