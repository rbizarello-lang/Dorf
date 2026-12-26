// Qualidade gráfica (o botão, o nível do Auto e a resolução dinâmica), tirada do main.ts (ponto 7 da auditoria). O main.ts cria uma
// `QualityControl` depois do mundo e lê `mode` e `live`; quem troca o nível chama `apply`, e o laço chama `adapt` a cada passo.
import { DynRes } from './render/dynres';
import { CapProbe } from './render/framePacing';
import { readGpuInfo } from './render/gpu';
import { autoStartTier, gpuName, tierForGpu, type GpuInfo } from './render/gpuTier';
import { PHONE, phoneLower } from './render/phone';
import type { Quality, World } from './render/world';
import type { Hud } from './ui/hud';

export type QualityMode = 'auto' | Quality;
// O seletor em tempo real vai até o Ultra. O Cinema só existe na foto e no vídeo; para medir o Cinema ao
// vivo, `?quality=cinema` vale junto de um gancho de depuração (debug, perf, stress, auto ou demo).
export const QUALITIES: QualityMode[] = ['auto', 'ultra', 'high', 'medium', 'low'];
export const pickQ = (v: string | null) => (v && (QUALITIES as string[]).includes(v) ? (v as QualityMode) : v === 'cinema' ? 'ultra' : null);

export const qualityLabel: Record<QualityMode, string> = { auto: 'Auto', cinema: 'Cinema', ultra: 'Ultra', high: 'Alta', medium: 'Média', low: 'Baixa' };
export const QUALITY_NOTE: Record<Quality, string> = {
  cinema: 'Desenha 1,5× acima da tela, com mais luz, sombra e vegetação, grão e lente. Só na foto e no vídeo',
  ultra: 'Oclusão reforçada, desfoque de miniatura, grão de filme e lente. Só à mão (o Auto não o escolhe): para placas bem acima da RTX 3060',
  high: 'Oclusão, bloom, desfoque de miniatura, grão de filme e lente',
  medium: 'Leve, para notebooks e celulares',
  low: 'Sem sombras nem pós-processamento',
};
const LOWER: Record<Quality, Quality> = { cinema: 'ultra', ultra: 'high', high: 'medium', medium: 'low', low: 'low' };

export class QualityControl {
  readonly gpu: GpuInfo;
  readonly gpuLabel: string;
  readonly autoStart: Quality;
  /** Resolução dinâmica do Auto: cede antes de o nível descer. */
  readonly dynres: DynRes;
  private autoLevel: Quality;
  /** Só no celular: separa a placa lenta do Modo Pouca Energia, que limita os quadros a 30 por segundo. */
  private readonly probe = new CapProbe();

  /**
   * `mode` é o nível escolhido (o da URL, o salvo ou o Auto); `nativa` e `taau` são o `?nativa=` e o `?taau=` da URL; `phone` liga o perfil de celular (`phoneProfile`); `playing` diz se a tela é a do jogo
   * (o Auto não mexe durante foto, vídeo e gravação).
   */
  constructor(private readonly world: World, private readonly btn: HTMLElement, private readonly hud: Hud, public mode: QualityMode, coarsePointer: boolean, nativa: string | null, taau: string | null, private readonly phone: boolean, private readonly playing: () => boolean) {
    // O modo Auto começa pelo nome da placa de vídeo (gpuTier.ts). Sem um nome conhecido, começa em
    // Média nas telas de toque (celular, tablet) e em Alta no computador.
    this.gpu = readGpuInfo(world.renderer);
    this.gpuLabel = gpuName(this.gpu);
    this.autoStart = phone ? 'high' : autoStartTier(this.gpu, coarsePointer);
    this.autoLevel = this.autoStart;
    // Placa que aguenta o Ultra: a Alta (do Auto, que nunca escolhe o Ultra, ou escolhida à mão) desenha os pixels da tela (até 4K)
    // em vez de parar em 1440p e deixar o navegador ampliar; no Auto, se o quadro ficar lento, a resolução dinâmica cede.
    // `?nativa=1` força em qualquer placa e `?nativa=0` volta aos tetos de antes (densidade 1,25 e 1440p), para capturas antes e depois.
    const nativeRes = nativa === '1' || (nativa !== '0' && (phone || tierForGpu(this.gpu) === 'ultra'));
    world.resBase = nativa === '0';
    world.taauOn = taau !== '0';
    world.phone = phone;
    world.setNativeRes(nativeRes);
    this.dynres = phone ? new DynRes({ steps: PHONE.steps, climbs: PHONE.climbs, hold: (mean) => this.holdDrop(mean) }) : new DynRes();
  }

  /** O nível desenhado agora: o do Auto, ou o escolhido. */
  get live(): Quality {
    return this.mode === 'auto' ? this.autoLevel : this.mode;
  }

  autoNote() {
    return `${qualityLabel[this.autoLevel]}${this.dynres.step ? `, resolução ${Math.round(this.dynres.scale * 100)}%` : ''}`;
  }

  updateTitle() {
    this.btn.title = `Qualidade gráfica: ${qualityLabel[this.mode]}${this.mode === 'auto' ? ` (${this.autoNote()})` : ''}${this.gpuLabel ? ` · ${this.gpuLabel}` : ''}`;
  }

  apply(mode: QualityMode) {
    this.mode = mode;
    if (mode === 'auto') this.autoLevel = this.autoStart;
    this.dynres.target = 60;
    this.dynres.reset();
    this.world.setResolutionScale(1);
    this.world.setQuality(mode === 'auto' ? this.autoLevel : mode);
    this.btn.textContent = qualityLabel[mode];
    this.updateTitle();
  }

  /** Celular: antes de descer por um quadro de 30 qps ou menos, a sonda confere se o teto é do sistema. No fim da linha não há o que segurar. */
  private holdDrop(mean: number): boolean {
    const bottom = this.dynres.step === PHONE.steps.length - 1 && phoneLower(this.autoLevel) === this.autoLevel;
    return mean > 1 / 34 && this.dynres.target === 60 && !bottom && this.probe.start(performance.now());
  }

  /**
   * Celular: um intervalo (ms) entre quadros do navegador. Enquanto a sonda mede, devolve `true` e o laço não desenha. Se o sistema
   * limita os quadros, a meta vira 30 qps e a imagem fica; se a placa é que é lenta, a janela lenta seguinte já desce.
   */
  probing(delta: number): boolean {
    if (!this.probe.active) return false;
    if (this.probe.push(delta)) this.dynres.target = 30;
    return true;
  }

  /** O degrau de resolução do mapa, guardado enquanto se passeia na rua. */
  private mapStep: number | null = null;

  /** O passeio na rua pesa mais que o mapa: ali só a resolução cede (nunca o nível), e o mapa volta no degrau em que estava. */
  walking(on: boolean) {
    if (on === (this.mapStep !== null)) return;
    const step = on ? this.dynres.step : this.mapStep!;
    this.mapStep = on ? step : null;
    this.dynres.reset(step);
    if (this.mode === 'auto') this.world.setResolutionScale(this.dynres.scale);
    this.updateTitle();
  }

  /** Modo Auto: com o quadro lento, a resolução cede um degrau por vez; no menor degrau, o nível desce. */
  adapt(dt: number, now: number) {
    if (this.mode !== 'auto' || document.hidden || !this.playing()) return;
    const ev = this.dynres.push(dt, now / 1000);
    if (ev === 'up' || ev === 'down') this.world.setResolutionScale(this.dynres.scale);
    const lower = this.phone ? phoneLower(this.autoLevel) : LOWER[this.autoLevel];
    if (ev === 'floor' && lower !== this.autoLevel && this.mapStep === null) {
      this.autoLevel = lower;
      this.dynres.reset(this.phone ? PHONE.mediumStep : 0);
      this.world.setResolutionScale(this.dynres.scale);
      this.world.setQuality(this.autoLevel);
      this.hud.toast(`Qualidade ajustada para ${qualityLabel[this.autoLevel]} para manter a fluidez.`);
    }
    if (ev) this.updateTitle();
  }
}
