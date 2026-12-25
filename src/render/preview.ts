import * as THREE from 'three/webgpu';
import { attribute, mix, uniform, vec3 } from 'three/tsl';
import type { TileDef } from '../core/tiles';
import type { Theme } from '../themes/types';
import { FRONT } from './front';
import { createRenderer } from './gpu';
import { KitMesh } from './kitMesh';
import { instGeometry, setInstColor, type Lib } from './lib';
import { LiveTile } from './liveTile';
import { U } from './materials';
import { MAGRA } from './magra';
import { NIGHT_FRAME, goldenAmount } from './nightLight';
import { TILE_T, tc, type BuildOpts, type TileBuild } from './tileBuilder';
import { OrphanBuild } from './orphanBuilds';
import { SEASON_SUN } from './skyPalette';
import { TULIP_AXIS_X, TULIP_AXIS_Z } from './tulipFields';
import { dropWarm, warmMeshes } from './warmKits';
import { CAM_AT, CAM_FOV, CAM_TO, pileScale, pileSpread } from './pileFit';

type FieldPose = BuildOpts['fieldPose'];

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const tmpC = new THREE.Color();
const tmpBounce = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
/** Luz da pilha na noite fechada (cor que multiplica sol e céu do tema, e a força) e o toque quente da hora dourada. */
const PILE_MOON = new THREE.Color(0.6, 0.74, 1.05);
const PILE_MOON_K = 0.62;
const PILE_GOLD = new THREE.Color('#ffab55');

/** A pilha em placas (cada uma com o filete de chão e a terra embaixo). `?pilha=base` (main.ts) volta ao prisma listrado. */
export const PILE = { on: true };
/** Passo entre placas e a altura de cada uma no prisma de antes: a altura total da pilha é a mesma nos dois. */
const PITCH = 0.17, OLD_PITCH = 0.075;

/** Quadros da pilha antes de preparar os materiais que ela ainda não mostrou. */
const WARM_DELAY = 30;

/**
 * Quadros entre a troca da peça da vez e a montagem dela. No quadro da jogada o `World` já monta a peça que cai; montar aqui a
 * próxima no mesmo quadro dobrava a parte síncrona da jogada (~15 ms a mais). Até lá a pilha mostra a peça anterior.
 */
const SWAP_DELAY = 2;

/** Número de 0 a 1 que só depende de `n`: a pilha sai sempre igual. */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Uma placa da pilha, com o topo em y = 0: hexágono de beira irregular, o filete do chão do tema que dobra na quina, a terra em
 * duas faixas e o pé recuado e escuro, que faz a sombra sobre a placa de baixo. `part` = (chão ou terra, claridade).
 */
function plateGeometry() {
  const SEG = 5, N = 6 * SEG;
  /** [y, recuo do raio, peso do chão, claridade, quanto a altura ondula] */
  const rings = [
    [0, -0.02, 1, 0.92, 0],
    [-0.006, -0.006, 1, 0.98, 0],
    [-0.024, -0.008, 1, 0.66, 1],
    [-0.028, -0.014, 0, 0.55, 1],
    [-0.072, 0, 0, 1.4, 0.6],
    [-0.122, -0.004, 0, 0.92, 0.8],
    [-0.156, -0.036, 0, 0.2, 0],
  ];
  const at = (ring: number, i: number): number[] => {
    const k = i % N, side = Math.floor(k / SEG), t = (k % SEG) / SEG;
    const a = side * Math.PI / 3, b = a + Math.PI / 3;
    const x = Math.cos(a) * (1 - t) + Math.cos(b) * t, z = Math.sin(a) * (1 - t) + Math.sin(b) * t;
    const [y, inset, turf, shade, wave] = rings[ring];
    const r = 1 + (inset + (hash(k) - 0.55) * (k % SEG ? 0.022 : 0.008)) / Math.hypot(x, z);
    return [x * r, y + (hash(k + 60) - 0.5) * 0.022 * wave, z * r, turf, shade * (0.93 + 0.14 * hash(k + 120 + ring))];
  };
  const pos: number[] = [], part: number[] = [];
  const tri = (...vs: number[][]) => {
    for (const v of vs) {
      pos.push(v[0], v[1], v[2]);
      part.push(v[3], v[4]);
    }
  };
  for (let i = 0; i < N; i++) {
    const a = at(0, i), b = at(0, i + 1);
    tri([0, 0, 0, 1, 0.45], [b[0], b[1], b[2], 1, 0.45], [a[0], a[1], a[2], 1, 0.45]);
    for (let j = 1; j < rings.length; j++) {
      const c = at(j - 1, i), d = at(j - 1, i + 1), e = at(j, i + 1), f = at(j, i);
      tri(c, d, e);
      tri(c, e, f);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 2));
  g.computeVertexNormals();
  return g;
}

/**
 * A peça da vez sobre a pilha, no canto do HUD. Tem canvas e renderizador próprios:
 * o pipeline de pós-processamento desenha direto no canvas principal, e uma viewport
 * recortada por cima dele não funciona no WebGPU. Usa os mesmos materiais do mapa.
 */
export class PreviewView {
  readonly canvas = document.createElement('canvas');
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(CAM_FOV, 1, 0.1, 50);
  private sun = new THREE.DirectionalLight();
  private hemi = new THREE.HemisphereLight();
  private pillar: THREE.InstancedMesh;
  private soil = uniform(new THREE.Color());
  private turf = uniform(new THREE.Color());
  private tile: LiveTile | null = null;
  private def: TileDef | null = null;
  private build: ((pose: FieldPose) => TileBuild) | null = null;
  private fieldPose: FieldPose;
  private fieldProjection = new THREE.Vector4(TULIP_AXIS_X, TULIP_AXIS_Z, 0, 0);
  private theme: Theme | null = null;
  /** Largura da peça mostrada (`pileSpread`), medida uma vez por peça. */
  private spread = 0;
  private angle = 0;
  private drop = 0;
  /** Quadros até montar a peça da vez que `set` pediu (0 = a que está à mostra já é ela). */
  private swapIn = 0;
  private time = 0;
  private w = 0;
  private h = 0;
  /**
   * Tamanho da caixa da pilha, lido só quando ela muda (`ResizeObserver`): o `getBoundingClientRect` a cada quadro forçava o
   * navegador a refazer o layout antes do desenho (ponto 4 da auditoria). `box` = o elemento observado.
   */
  private box: Element | null = null;
  private seen: ResizeObserver | null = null;
  /** Malhas que deixam prontos os materiais de toda peça que a pilha ainda vai mostrar (`warmMeshes`), e os quadros até prepará-las. */
  private warmed: THREE.Mesh[] = [];
  private warmIn = 0;
  /** Ainda há material sendo preparado? */
  warming = false;
  private rw = 0;
  private rh = 0;

  static async create(forceWebGL: boolean, lib: Lib) {
    const canvas = document.createElement('canvas');
    const { renderer } = await createRenderer(canvas, forceWebGL);
    return new PreviewView(canvas, renderer, lib);
  }

  private constructor(
    canvas: HTMLCanvasElement,
    private renderer: THREE.WebGPURenderer,
    private lib: Lib,
  ) {
    this.canvas = canvas;
    this.canvas.className = 'preview-canvas';
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.scene.add(this.sun, this.hemi);
    this.sun.position.set(-2, 4, 3);
    const slab = PILE.on ? plateGeometry() : new THREE.CylinderGeometry(1, 1, 0.07, 6).rotateY(Math.PI / 6);
    const mat = new THREE.MeshStandardNodeMaterial({ flatShading: true, roughness: 0.95 });
    if (PILE.on) {
      const part = attribute<'vec2'>('part', 'vec2');
      // O filete segue a estação do mapa: puxa para o chão dela e, no inverno, para a neve da peça do topo.
      const rim = mix(mix(this.turf, U.seasonGround.xyz, U.seasonGround.w), vec3(0.86, 0.9, 0.96), U.snow.mul(0.8));
      mat.colorNode = mix(this.soil, rim, part.x).mul(part.y).mul(attribute<'vec3'>('iColor', 'vec3'));
    } else mat.colorNode = attribute('iColor', 'vec3');
    this.pillar = new KitMesh(instGeometry(slab, 40), mat, 40);
    this.scene.add(this.pillar);
    this.cam.position.set(CAM_AT.x, CAM_AT.y, CAM_AT.z);
    this.cam.lookAt(CAM_TO.x, CAM_TO.y, CAM_TO.z);
  }

  /** A luz do tema, levada pela hora: de dia a dele; ao luar mais fria e fraca; na hora dourada com um toque quente. */
  private light(night: number, golden: number) {
    const theme = this.theme;
    if (!theme) return;
    const dim = 1 - (1 - PILE_MOON_K) * night;
    this.sun.color.set(theme.sun).lerp(SEASON_SUN.sun, SEASON_SUN.k * (1 - night)).lerp(PILE_GOLD, 0.55 * golden).multiply(tmpC.setScalar(1).lerp(PILE_MOON, night));
    this.sun.intensity = theme.sunIntensity * dim;
    this.hemi.color.set(theme.hemiSky).lerp(PILE_GOLD, 0.12 * golden).multiply(tmpC.setScalar(1).lerp(PILE_MOON, night));
    this.hemi.groundColor.set(theme.hemiGround);
    this.hemi.intensity = theme.hemiIntensity * dim;
  }

  setTheme(theme: Theme) {
    this.theme = theme;
    this.light(0, 0);
    this.soil.value.copy(tc(theme.side)).lerp(tc(theme.sideDark), 0.1);
    // O chão puxado um pouco para a terra: na cor cheia o filete vencia a placa e a pilha lia como listras de relva.
    this.turf.value.copy(tc(theme.ground[0])).lerp(this.soil.value, 0.18);
    this.soil.value.lerp(tc(theme.ground[3]), 0.12);
    // Nas placas a cor é do material e a instância só varia o tom; contada do fundo, por isso é refeita com a pilha (`set`).
    if (!PILE.on) for (let i = 0; i < 40; i++) setInstColor(this.pillar, i, tc(theme.side).clone().lerp(tc(theme.sideDark), i % 2 ? 0.45 : 0.1));
    this.pillar.geometry.getAttribute('iColor').needsUpdate = true;
    this.tile?.dispose();
    this.tile = null;
    this.def = null;
    this.build = null;
    this.swapIn = 0;
    this.setFieldPose(null);
  }

  /**
   * O renderizador da pilha é outro, com programas próprios: sem isto, o kit que estreia no topo dela compilava no meio da jogada. O
   * `World` chama a cada mapa, tema ou nível novo; na Baixa (`on` falso) nada é preparado, como no mapa.
   */
  prepare(on: boolean) {
    dropWarm(this.warmed);
    this.warmed = [];
    this.warmIn = on ? WARM_DELAY : 0;
    this.warming = on;
  }

  private async warm() {
    const meshes = (this.warmed = warmMeshes(this.lib, false));
    try {
      for (const mesh of meshes) {
        this.scene.add(mesh);
        mesh.visible = true;
        const compiled = this.renderer.compileAsync(mesh, this.cam, this.scene);
        mesh.visible = false;
        await compiled;
        if (meshes !== this.warmed) return;
      }
    } catch (e) {
      // A troca de nível descarta o material no meio e chama `prepare` de novo.
      if (!(e instanceof OrphanBuild)) console.warn('Pilha sem preparo', e);
    }
    if (meshes === this.warmed) this.warming = false;
  }

  /** Troca a peça mostrada (com uma pequena queda) e ajusta a altura da pilha. */
  set(def: TileDef | null, build: (pose: FieldPose) => TileBuild, angle: number, stack: number) {
    this.build = build;
    if (def !== this.def) {
      this.def = def;
      this.swapIn = def ? SWAP_DELAY : 0;
      this.setFieldPose(def);
      if (!def) {
        this.tile?.dispose();
        this.tile = null;
      }
    }
    this.angle = angle;
    const n = Math.min(40, Math.ceil(Math.max(0, stack - 1) * MAGRA.pile));
    const count = PILE.on ? Math.ceil(n * OLD_PITCH / PITCH - 0.01) : n;
    for (let i = 0; i < count; i++) {
      if (!PILE.on) {
        this.pillar.setMatrixAt(i, tmpM.makeTranslation(0, -TILE_T - 0.035 - i * OLD_PITCH, 0));
        continue;
      }
      // Desencontro contado do fundo: ao gastar uma peça, as placas de baixo continuam as mesmas. Os giros de 60° trocam a beira.
      const k = count - 1 - i;
      tmpQ.setFromAxisAngle(UP, Math.floor(hash(k + 7) * 6) * Math.PI / 3 + (hash(k + 19) - 0.5) * 0.07);
      const s = 0.97 + 0.045 * hash(k + 31);
      tmpP.set((hash(k + 43) - 0.5) * 0.03, -TILE_T - 0.014 - i * PITCH, (hash(k + 53) - 0.5) * 0.03);
      this.pillar.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS.set(s, 1, s)));
      setInstColor(this.pillar, i, tmpC.setScalar(0.9 + 0.18 * hash(k + 71)));
    }
    this.pillar.count = count;
    this.pillar.geometry.getAttribute('iColor').needsUpdate = true;
    this.pillar.instanceMatrix.needsUpdate = true;
  }

  /** Monta a peça da vez (na posição do campo que estiver valendo) e a deixa cair sobre a pilha. */
  private swap() {
    this.tile?.dispose();
    this.tile = new LiveTile(this.def!, this.build!(this.fieldPose), '', this.lib, false);
    this.spread = pileSpread(this.tile.build.pos);
    this.scene.add(this.tile.group);
    this.projectField();
    this.drop = 0.6;
  }

  /** Leva o desenho dos canteiros à posição do campo que está valendo. */
  private projectField() {
    const pose = this.fieldPose;
    const a = (pose?.turn ?? 0) * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
    const x = pose?.x ?? 0, z = pose?.z ?? 0;
    this.fieldProjection.set(TULIP_AXIS_X * c + TULIP_AXIS_Z * s, TULIP_AXIS_Z * c - TULIP_AXIS_X * s,
      x * TULIP_AXIS_X + z * TULIP_AXIS_Z, -x * TULIP_AXIS_Z + z * TULIP_AXIS_X);
  }

  setFieldPose(def: TileDef | null, pose?: FieldPose) {
    if (def !== this.def) return;
    const last = this.fieldPose;
    if (last?.x === pose?.x && last?.z === pose?.z && last?.turn === pose?.turn && last?.stage === pose?.stage) return;
    this.fieldPose = pose;
    // À espera da troca, a pilha ainda mostra a peça anterior: `swap` usa a posição guardada.
    if (this.swapIn) return;
    this.projectField();
    if (this.tile && def && this.build) {
      const old = this.tile;
      this.tile = new LiveTile(def, this.build(pose), '', this.lib, false);
      this.spread = pileSpread(this.tile.build.pos);
      this.tile.group.position.copy(old.group.position);
      this.tile.inner.rotation.copy(old.inner.rotation);
      old.dispose();
      this.scene.add(this.tile.group);
    }
  }

  clearFieldPose() {
    this.setFieldPose(this.def);
  }

  /** Mede a caixa da pilha agora e passa a medir de novo só quando ela muda de tamanho (ou o canvas muda de caixa). */
  private watch() {
    const box = this.canvas.parentElement;
    if (box === this.box) return;
    this.seen?.disconnect();
    this.box = box;
    const read = () => {
      const r = box?.getBoundingClientRect();
      this.rw = r?.width ?? 0;
      this.rh = r?.height ?? 0;
    };
    read();
    this.seen = box && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null;
    this.seen?.observe(box!);
  }

  render(dt: number) {
    this.watch();
    // Sem `ResizeObserver` (navegador antigo), a medida de sempre, a cada quadro.
    if (!this.seen && this.box) {
      const r = this.box.getBoundingClientRect();
      this.rw = r.width;
      this.rh = r.height;
    }
    const rw = this.rw, rh = this.rh;
    if (this.swapIn > 0 && --this.swapIn === 0) this.swap();
    if (rw < 4 || !this.tile) return;
    if (this.warmIn > 0 && --this.warmIn === 0) void this.warm();
    this.time += dt;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (rw !== this.w || rh !== this.h) {
      this.w = rw;
      this.h = rh;
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(rw, rh, false);
      this.cam.aspect = rw / rh;
      this.cam.updateProjectionMatrix();
    }
    const tile = this.tile;
    this.drop = Math.max(0, this.drop - dt * 2.4);
    const fit = pileScale(this.spread, this.cam.aspect);
    tile.group.scale.setScalar(fit);
    // Encolhida, a peça desce o que o pé dela subiu, para continuar assentada na pilha.
    tile.group.position.y = this.drop * this.drop * 2.5 + Math.sin(this.time * 1.6) * 0.02 - (1 - fit) * TILE_T;
    tile.inner.rotation.y += (-this.angle - tile.inner.rotation.y) * (1 - Math.exp(-dt * 16));
    // A pilha segue a hora só de leve (`light`): é informação de jogo e a peça da vez tem de se distinguir de noite como de dia.
    // O que é da noite do tabuleiro (janelas, lampiões, reflexos) continua desligado nela.
    const hour = NIGHT_FRAME.on ? THREE.MathUtils.smoothstep(U.night.value, 0.25, 0.9) : 0;
    this.light(hour, NIGHT_FRAME.on ? goldenAmount(U.sunDir.value.y, U.night.value) : 0);
    // Sem o mapa do chão (luz rebatida, lampiões e costura de cor): ele é do tabuleiro, não da pilha.
    const night = U.night.value, seam = U.seam.value, land = U.land.value, clouds = U.clouds.value, lamps = U.lamps.value, halo = U.halo.value, flood = U.flood.value, glint = U.lampGlint.value, front = FRONT.on.value;
    const bounce = tmpBounce.copy(U.bounce.value);
    U.night.value = 0;
    U.clouds.value = 0;
    U.lamps.value = 0;
    U.seam.value = 0;
    U.land.value = 0;
    U.halo.value = 0;
    U.lampGlint.value = 0; // o reflexo das luzes na água lê as poças do mapa do chão
    FRONT.on.value = 0; // a peça fica na origem: a frente que passa por lá a cobriria de neve ou areia
    U.flood.value = 0; // a várzea é do mapa de rios do tabuleiro, não da pilha
    U.tulipPreview.value.copy(this.fieldProjection);
    U.bounce.value.setRGB(0, 0, 0);
    this.renderer.render(this.scene, this.cam);
    U.night.value = night;
    U.clouds.value = clouds;
    U.lamps.value = lamps;
    U.seam.value = seam;
    U.land.value = land;
    U.halo.value = halo;
    U.lampGlint.value = glint;
    U.flood.value = flood;
    FRONT.on.value = front;
    U.bounce.value.copy(bounce);
  }
}
