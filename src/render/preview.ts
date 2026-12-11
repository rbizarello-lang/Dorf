import * as THREE from 'three/webgpu';
import { attribute } from 'three/tsl';
import type { TileDef } from '../core/tiles';
import type { Theme } from '../themes/types';
import { createRenderer } from './gpu';
import { instGeometry, setInstColor, type Lib } from './lib';
import { LiveTile } from './liveTile';
import { U } from './materials';
import { MAGRA } from './magra';
import { TILE_T, tc, type BuildOpts, type TileBuild } from './tileBuilder';
import { TULIP_AXIS_X, TULIP_AXIS_Z } from './tulipFields';

type FieldPose = BuildOpts['fieldPose'];

const tmpM = new THREE.Matrix4();
const tmpBounce = new THREE.Color();

/**
 * A peça da vez sobre a pilha, no canto do HUD. Tem canvas e renderizador próprios:
 * o pipeline de pós-processamento desenha direto no canvas principal, e uma viewport
 * recortada por cima dele não funciona no WebGPU. Usa os mesmos materiais do mapa.
 */
export class PreviewView {
  readonly canvas = document.createElement('canvas');
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  private sun = new THREE.DirectionalLight();
  private hemi = new THREE.HemisphereLight();
  private pillar: THREE.InstancedMesh;
  private tile: LiveTile | null = null;
  private def: TileDef | null = null;
  private build: ((pose: FieldPose) => TileBuild) | null = null;
  private fieldPose: FieldPose;
  private fieldProjection = new THREE.Vector4(TULIP_AXIS_X, TULIP_AXIS_Z, 0, 0);
  private angle = 0;
  private drop = 0;
  private time = 0;
  private w = 0;
  private h = 0;
  /**
   * Tamanho da caixa da pilha, lido só quando ela muda (`ResizeObserver`): o `getBoundingClientRect` a cada quadro forçava o
   * navegador a refazer o layout antes do desenho (ponto 4 da auditoria). `box` = o elemento observado.
   */
  private box: Element | null = null;
  private seen: ResizeObserver | null = null;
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
    const slab = new THREE.CylinderGeometry(1, 1, 0.07, 6).rotateY(Math.PI / 6);
    const mat = new THREE.MeshStandardNodeMaterial({ flatShading: true, roughness: 0.95 });
    mat.colorNode = attribute('iColor', 'vec3');
    this.pillar = new THREE.InstancedMesh(instGeometry(slab, 40), mat, 40);
    this.scene.add(this.pillar);
    this.cam.position.set(0, 3.2, 4.4);
    this.cam.lookAt(0, -0.55, 0);
  }

  setTheme(theme: Theme) {
    this.sun.color.set(theme.sun);
    this.sun.intensity = theme.sunIntensity;
    this.hemi.color.set(theme.hemiSky);
    this.hemi.groundColor.set(theme.hemiGround);
    this.hemi.intensity = theme.hemiIntensity;
    for (let i = 0; i < 40; i++) setInstColor(this.pillar, i, tc(theme.side).clone().lerp(tc(theme.sideDark), i % 2 ? 0.45 : 0.1));
    this.pillar.geometry.getAttribute('iColor').needsUpdate = true;
    this.tile?.dispose();
    this.tile = null;
    this.def = null;
    this.build = null;
    this.setFieldPose(null);
  }

  /** Troca a peça mostrada (com uma pequena queda) e ajusta a altura da pilha. */
  set(def: TileDef | null, build: (pose: FieldPose) => TileBuild, angle: number, stack: number) {
    this.build = build;
    if (def !== this.def) {
      this.tile?.dispose();
      this.tile = null;
      this.def = def;
      this.setFieldPose(def);
      if (def) {
        this.tile = new LiveTile(def, build(undefined), '', this.lib, false);
        this.scene.add(this.tile.group);
        this.drop = 0.6;
      }
    }
    this.angle = angle;
    const n = Math.min(40, Math.ceil(Math.max(0, stack - 1) * MAGRA.pile));
    for (let i = 0; i < n; i++) this.pillar.setMatrixAt(i, tmpM.makeTranslation(0, -TILE_T - 0.035 - i * 0.075, 0));
    this.pillar.count = n;
    this.pillar.instanceMatrix.needsUpdate = true;
  }

  setFieldPose(def: TileDef | null, pose?: FieldPose) {
    if (def !== this.def) return;
    const last = this.fieldPose;
    if (last?.x === pose?.x && last?.z === pose?.z && last?.turn === pose?.turn && last?.stage === pose?.stage) return;
    this.fieldPose = pose;
    const a = (pose?.turn ?? 0) * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
    const x = pose?.x ?? 0, z = pose?.z ?? 0;
    this.fieldProjection.set(TULIP_AXIS_X * c + TULIP_AXIS_Z * s, TULIP_AXIS_Z * c - TULIP_AXIS_X * s,
      x * TULIP_AXIS_X + z * TULIP_AXIS_Z, -x * TULIP_AXIS_Z + z * TULIP_AXIS_X);
    if (this.tile && def && this.build) {
      const old = this.tile;
      this.tile = new LiveTile(def, this.build(pose), '', this.lib, false);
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
    if (rw < 4 || !this.tile) return;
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
    tile.group.position.y = this.drop * this.drop * 2.5 + Math.sin(this.time * 1.6) * 0.02;
    tile.inner.rotation.y += (-this.angle - tile.inner.rotation.y) * (1 - Math.exp(-dt * 16));
    // A pilha usa sempre luz de dia, para a peça da vez ficar legível.
    // Sem o mapa do chão (luz rebatida, lampiões e costura de cor): ele é do tabuleiro, não da pilha.
    const night = U.night.value, seam = U.seam.value, land = U.land.value, clouds = U.clouds.value, lamps = U.lamps.value, halo = U.halo.value, flood = U.flood.value, glint = U.lampGlint.value;
    const bounce = tmpBounce.copy(U.bounce.value);
    U.night.value = 0;
    U.clouds.value = 0;
    U.lamps.value = 0;
    U.seam.value = 0;
    U.land.value = 0;
    U.halo.value = 0;
    U.lampGlint.value = 0; // o reflexo das luzes na água lê as poças do mapa do chão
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
    U.bounce.value.copy(bounce);
  }
}
