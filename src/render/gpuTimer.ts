import type * as THREE from 'three/webgpu';

// O tempo de GPU (`?bench`/`?gpu`) tirado do world.ts (ponto 7 da auditoria): o renderizador nasce com trackTimestamp, e esta classe
// só lê o resultado dos passes de cada quadro. O `World` a cria, a inicia e a consulta; o que ela lê dele chega pelo `GpuHost`.

/** O que o medidor lê do `World`. */
export interface GpuHost {
  readonly renderer: THREE.WebGPURenderer;
  readonly scene: THREE.Scene;
  readonly cloudScene: THREE.Scene;
}

export class GpuTimer {
  /** Ligado só com `?bench`/`?gpu` (o renderizador nasce com trackTimestamp); sem suporte da placa, fica desligado. */
  on = false;
  private busy = false;
  private lastFrame = -1;
  /** Média móvel do tempo de GPU por quadro (ms), para o `?debug`; 0 sem medidor. */
  avg = 0;
  /** Soma dos passes de cada quadro resolvido, em ms. */
  private frames: number[] = [];
  /** Por tipo de passe (contexto de desenho): rótulo e a duração em cada quadro resolvido. */
  private passes = new Map<number, { label: string; ms: number[] }>();
  private labels = new Map<number, string>();

  constructor(private readonly h: GpuHost) {}

  init() {
    const b = this.h.renderer.backend as unknown as { trackTimestamp?: boolean };
    if (!b.trackTimestamp) return;
    this.on = true;
    // Rótulo de cada passe (contexto de desenho): o que se desenha e em que alvo. O uid do passe é `r:<chamada>:<contexto>:f<quadro>`.
    const insp = this.h.renderer.inspector as unknown as { beginRender: (uid: string, scene: THREE.Object3D, camera: THREE.Camera, rt: unknown) => void };
    const orig = insp.beginRender.bind(insp);
    insp.beginRender = (uid, scene, camera, rt) => {
      orig(uid, scene, camera, rt);
      const id = Number(uid.split(':')[2]);
      if (this.labels.has(id)) return;
      const t = rt as { width: number; height: number; textures?: unknown[]; samples?: number } | null;
      const mesh = scene as THREE.Mesh;
      const what = scene === this.h.scene ? ((camera as THREE.OrthographicCamera).isOrthographicCamera ? 'sombra' : 'cena') : scene === this.h.cloudScene ? 'nuvens' : mesh.isMesh ? ((mesh.material as THREE.Material).name || (mesh.material as THREE.Material).type) : scene.type;
      this.labels.set(id, `${what} ${t ? `${t.width}x${t.height}` : 'tela'}${t && t.textures && t.textures.length > 1 ? ` mrt${t.textures.length}` : ''}${t?.samples ? ` x${t.samples}` : ''}`);
    };
  }

  /** Pede ao renderizador o tempo dos passes dos quadros enviados (um pedido por vez); cada pedido cobre vários quadros. */
  poll() {
    if (this.busy) return;
    this.busy = true;
    const pool = (this.h.renderer.backend as unknown as { timestampQueryPool?: Record<string, { timestamps: Map<string, number> } | undefined> }).timestampQueryPool?.render;
    this.h.renderer.resolveTimestampsAsync('render').then(
      () => {
        // Os uids são `r:<chamada>:<contexto>:f<quadro>`: agrupa por quadro e, dentro dele, soma por contexto.
        const frames = new Map<number, Map<number, number>>();
        for (const [uid, d] of pool?.timestamps ?? []) {
          const [, , id, f] = uid.split(':');
          const fr = Number(f.slice(1));
          let per = frames.get(fr);
          if (!per) frames.set(fr, (per = new Map()));
          per.set(Number(id), (per.get(Number(id)) ?? 0) + d);
        }
        for (const [fr, per] of frames) {
          if (fr <= this.lastFrame) continue;
          this.lastFrame = fr;
          let total = 0;
          for (const [id, d] of per) {
            total += d;
            let p = this.passes.get(id);
            if (!p) this.passes.set(id, (p = { label: this.labels.get(id) ?? String(id), ms: [] }));
            p.ms.push(d);
          }
          this.frames.push(total);
          this.avg = this.avg ? this.avg + (total - this.avg) * 0.1 : total;
        }
        if (this.frames.length > 4000) {
          this.frames.splice(0, 2000);
          for (const p of this.passes.values()) p.ms.splice(0, 2000);
        }
      },
      () => {},
    ).finally(() => (this.busy = false));
  }

  /** Tempo de GPU dos quadros resolvidos desde `take()` (ms por quadro, soma dos passes) e por passe; zera o acúmulo. */
  take(): { frames: number[]; passes: { label: string; ms: number[] }[] } {
    const out = { frames: this.frames, passes: [...this.passes.values()] };
    this.frames = [];
    this.passes = new Map();
    return out;
  }
}
