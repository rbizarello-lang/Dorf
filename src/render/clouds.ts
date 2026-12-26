import * as THREE from 'three/webgpu';
import { Break, Discard, Fn, If, Loop, attribute, cameraPosition, dot, exp, float, frameId, int, interleavedGradientNoise, max, mix, normalWorld, normalize, positionLocal, positionWorld, screenCoordinate, smoothstep, texture, uniform, uniformArray, varying, vec2, vec3, vec4 } from 'three/tsl';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { boardClarity } from './boardClarity';
import { CLOUD_SLOTS, boardClear, cloudLayout, edgeFade, screenClear, wrapUnit, type CloudSpot } from './cloudLayout';
import { GROUND_EXTENT, groundMap } from './groundMap';
import { CLOUD_BASE, CLOUD_TOP, U, cloudPuff, noiseTex } from './materials';
import { NIGHT_FRAME } from './nightLight';
import { WIND_SPEED } from '../core/worldRhythm';

// Nuvens: cúmulos de miniatura que aparecem quando a câmera se afasta além do enquadramento de jogo, numa cena própria que o
// pós-processamento compõe por cima (post.ts). Cada forma é uma superfície só (esferas fundidas, base chata), e o céu inteiro é uma
// malha só: 1 draw call, com o lugar e a força de cada nuvem em uniformes (`PLACE`, `POWER`).
// Andam com o vento numa caixa em volta da ilha e se recolhem, inteiras, antes de cobrir o tabuleiro na tela (cloudLayout.ts).
// O material não mistura (`NoBlending`): com o teste de profundidade, só a superfície mais perto fica em cada pixel, e os calombos
// não somam opacidade uns sobre os outros. O que ele escreve é cor já multiplicada pelo alfa, como a composição espera.
//
// `?nuvens=base` volta às volumétricas de antes: um raio marchado por uma laje, com a cobertura do ruído da sombra no chão.

/** Passos do raio dentro da laje. */
const STEPS = 22;
/** Densidade dentro da nuvem (por unidade de distância) e quanto ela apaga o sol. */
const SIGMA = 2.5;
const SUN_SIGMA = 2;
/** Distância da amostra na direção do sol: as faces viradas para ele ficam claras. */
const SUN_PROBE = 0.45;
/** Opacidade máxima: mesmo a nuvem mais densa deixa ver um pouco o que está embaixo. */
const MAX_ALPHA = 0.85;
/**
 * Nível da mipmap do mapa do chão que diz onde há peça (texel de 3,2 unidades): a nuvem se abre
 * a essa distância da beira do tabuleiro, e as vagas da fronteira ficam à vista.
 */
const BOARD_LOD = 5;

/** Uniformes das nuvens, atualizados pelo World. */
export const CL = {
  /** 0 com a câmera perto, 1 longe: as nuvens aparecem aos poucos com o zoom. */
  fade: uniform(0),
  /** Foco da câmera (x, z) e distância dela: as nuvens se abrem em volta do foco. */
  focus: uniform(new THREE.Vector3()),
  /** Luz do sol, do céu (por cima) e do chão (por baixo) que chega às nuvens. */
  sun: uniform(new THREE.Color()),
  sky: uniform(new THREE.Color()),
  ground: uniform(new THREE.Color()),
  /** 1 com TRAA: o começo do raio muda a cada quadro e a média apaga o ruído; 0 deixa o ruído parado. */
  temporal: uniform(1),
  /** O azul escuro que multiplica a nuvem à noite (`#noite=base` volta ao mais claro, posto em `update`). */
  night: uniform(new THREE.Color(0.24, 0.3, 0.46)),
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

/**
 * Densidade (0 a 1) no ponto: abaixo do topo do campo de altura e acima da base. O topo sobe
 * com a cobertura e ganha calombos de um ruído fino que anda devagar. Perto do foco da câmera
 * a nuvem também se abre (quando quem joga olha o vazio fora do tabuleiro).
 */
const density = (p: N) => {
  const clear = smoothstep(CL.focus.z.mul(0.06), CL.focus.z.mul(0.22), p.xz.sub(CL.focus.xy).length());
  const c = cloudPuff(p.xz).mul(clear);
  // Os calombos andam com as nuvens: com `U.oneWind`, no rumo do vento (antes, só pelo tempo e num rumo fixo).
  const slide = mix(vec2(U.time.mul(0.021), U.time.mul(0.011)), U.windDrift.mul(-WIND_SPEED.cloud * 0.16), U.oneWind);
  const bump = texture(noiseTex, p.xz.mul(0.16).add(slide)).a;
  // No máximo até o topo da laje (acima dele o raio nem começa).
  const top = float(CLOUD_BASE).add(c.sqrt().mul(bump.mul(0.42).add(0.56)).mul(CLOUD_TOP - CLOUD_BASE));
  return smoothstep(-0.08, 0.3, top.sub(p.y)).mul(smoothstep(CLOUD_BASE, CLOUD_BASE + 0.25, p.y)).mul(smoothstep(0, 0.08, c));
};

/** As volumétricas de antes (`?nuvens=base`). */
function makeVolumeMesh() {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  m.colorNode = Fn(() => {
    const ro = cameraPosition;
    const rd = normalize(positionWorld.sub(ro));
    // A malha é o topo da laje: o raio entra por ela e sai pela base.
    const t0 = float(CLOUD_TOP).sub(ro.y).div(rd.y);
    const t1 = float(CLOUD_BASE).sub(ro.y).div(rd.y);
    const pIn = ro.add(rd.mul(t0)).xz, pOut = ro.add(rd.mul(t1)).xz;
    // Onde este olhar chega ao chão há peça? Então a nuvem se abre (o vazio fica em 0 no mapa).
    const pGround = ro.add(rd.mul(ro.y.negate().div(rd.y))).xz;
    const g = texture(groundMap.texture, pGround.div(GROUND_EXTENT * 2).add(0.5)).level(float(BOARD_LOD)).rgb;
    const boardOpen = float(1).sub(smoothstep(0.004, 0.03, max(g.r, max(g.g, g.b))));
    const mid = pIn.add(pOut).mul(0.5);
    let open = boardOpen;
    if (boardClarity) {
      // Mede a posição da nuvem ao longo da vista no plano do chão. A transição acompanha o
      // giro e o zoom, reduz o véu do lado da câmera e devolve a opacidade depois do foco.
      const view = normalize(CL.focus.xy.sub(ro.xz));
      const depth = mid.sub(CL.focus.xy).dot(view).div(CL.focus.z);
      open = boardOpen.mul(smoothstep(-0.24, 0.035, depth));
    }
    // Sem nuvem no caminho (a maior parte da tela): sai antes de marchar.
    If(cloudPuff(pIn).add(cloudPuff(pOut)).add(cloudPuff(mid)).mul(open).lessThan(1e-3), () => {
      Discard();
    });
    const dt = t1.sub(t0).div(STEPS);
    // Começo sorteado por pixel (e por quadro, com TRAA): troca as faixas dos passos por ruído fino.
    const jitter = interleavedGradientNoise(screenCoordinate.xy.add(float(frameId).mul(5.588).mul(CL.temporal)));
    const t = t0.add(dt.mul(jitter)).toVar();
    const T = float(1).toVar();
    const col = vec3(0).toVar();
    const sunDir = U.sunDir.normalize();
    Loop(STEPS, () => {
      const p = ro.add(rd.mul(t));
      const d = density(p);
      If(d.greaterThan(1e-3), () => {
        // Um passo curto na direção do sol: se ainda há nuvem lá, este ponto está na sombra dela.
        const sunT = exp(density(p.add(sunDir.mul(SUN_PROBE))).mul(-SUN_SIGMA));
        // Céu por cima e chão por baixo; um pouco do sol chega espalhado também à sombra.
        const h = smoothstep(CLOUD_BASE, CLOUD_TOP, p.y);
        const light = CL.sun.mul(sunT.mul(0.85).add(0.15)).add(mix(CL.ground, CL.sky, h));
        const stepT = exp(d.mul(SIGMA).mul(dt).negate());
        col.addAssign(light.mul(T.mul(float(1).sub(stepT))));
        T.mulAssign(stepT);
      });
      If(T.lessThan(0.03), () => {
        Break();
      });
      t.addAssign(dt);
    });
    const a = float(1).sub(T);
    return vec4(col.div(a.max(1e-4)), a.mul(CL.fade).mul(MAX_ALPHA).mul(open));
  })();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), m);
  mesh.position.y = CLOUD_TOP;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

let volume = false;
/** `?nuvens=base`. Vale antes do primeiro quadro. */
export const setCloudsBase = (base: boolean) => {
  volume = base;
};

/**
 * Esferas de cada forma (x, y, z, raio), em volta da origem. A primeira é o miolo; cada uma das outras precisa cortar o raio
 * tangente por dentro dele (d² - r² < R²), senão a superfície fundida ganha um degrau.
 */
const SHAPES: [number, number, number, number][][] = [
  [[0, 0.02, 0, 0.6], [-0.62, -0.02, 0.06, 0.4], [0.6, -0.02, -0.08, 0.45], [0.12, 0.34, -0.05, 0.44], [-0.28, 0.2, -0.18, 0.4], [0.2, 0, 0.4, 0.36]],
  [[0, 0, 0, 0.55], [-0.52, -0.02, -0.14, 0.42], [-0.2, 0.3, 0.02, 0.43], [0.5, -0.02, 0.1, 0.42], [0.8, -0.06, 0.02, 0.3], [-0.75, -0.06, 0.12, 0.28], [0.18, 0.02, -0.4, 0.34]],
  [[0, 0.04, 0, 0.66], [0.55, -0.04, 0.22, 0.38], [-0.5, -0.02, 0.3, 0.42], [-0.3, 0.02, -0.48, 0.38], [0.32, 0.26, -0.22, 0.42], [-0.1, 0.42, 0.08, 0.38]],
  [[0, -0.02, 0, 0.5], [-0.58, -0.04, 0.02, 0.36], [0.55, -0.02, -0.02, 0.4], [0.28, 0.24, 0.02, 0.38], [-0.24, 0.14, 0.1, 0.36], [0.84, -0.08, 0.08, 0.26]],
];
/** Base chata (y local): o que desce além dela é achatado. */
const FLAT = -0.16;
/** Altura de uma forma, em raios. */
const TALL = 0.95;

/** Calombos de couve-flor por cima das esferas: rumos espalhados por igual na esfera e o alcance (ângulo) de cada um. */
const LUMPS = Array.from({ length: 74 }, (_, i) => {
  const y = 1 - (2 * i + 1) / 74, a = i * 2.39996, r = Math.sqrt(1 - y * y);
  return { at: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), reach: 0.29 + 0.1 * Math.abs(Math.sin(i * 12.9898)) };
});
/** Quanto o calombo sobressai, em partes do raio. */
const LUMP = 0.3;

/**
 * Superfície única das esferas: para cada direção, a saída mais distante (união macia), com os calombos por cima. `shade` escurece os
 * vincos e o pé; `body` é a normal sem os calombos, que pesa metade na opacidade (só com a dos calombos, cada um abriria um anel transparente).
 */
function puffGeometry(balls: [number, number, number, number][]) {
  const ico = new THREE.IcosahedronGeometry(1, 8);
  ico.deleteAttribute('normal');
  ico.deleteAttribute('uv');
  const g = mergeVertices(ico);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const shade = new Float32Array(pos.count);
  const lump = new Float32Array(pos.count);
  const d = new THREE.Vector3();
  const K = 16;
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    let sum = 0, first = 0, second = 0;
    for (const [x, y, z, r] of balls) {
      const b = d.x * x + d.y * y + d.z * z;
      const disc = b * b - (x * x + y * y + z * z) + r * r;
      if (disc <= 0) continue;
      const t = b + Math.sqrt(disc);
      if (t <= 0) continue;
      sum += t ** K;
      if (t > first) [first, second] = [t, first];
      else second = Math.max(second, t);
    }
    for (const { at, reach } of LUMPS) {
      const k = Math.acos(Math.min(1, d.dot(at))) / reach;
      if (k < 1) lump[i] = Math.max(lump[i], Math.sqrt(1 - k * k));
    }
    d.multiplyScalar(sum ** (1 / K));
    if (d.y < FLAT) d.y = FLAT + (d.y - FLAT) * 0.34;
    pos.setXYZ(i, d.x, d.y, d.z);
    const crease = THREE.MathUtils.smoothstep(second / first, 0.8, 1);
    shade[i] = (1 - crease * 0.12) * (0.84 + 0.16 * THREE.MathUtils.smoothstep(d.y, FLAT, 0.55));
  }
  g.computeVertexNormals();
  g.setAttribute('body', (g.getAttribute('normal') as THREE.BufferAttribute).clone());
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i);
    // A barriga fica lisa: calombo ali recorta a beira em dentes.
    const k = THREE.MathUtils.lerp(0.4, lump[i], THREE.MathUtils.smoothstep(d.y, FLAT - 0.1, FLAT + 0.3));
    d.multiplyScalar(1 + LUMP * (k - 0.4));
    pos.setXYZ(i, d.x, d.y, d.z);
    shade[i] *= 0.6 + 0.4 * lump[i];
  }
  g.setAttribute('shade', new THREE.BufferAttribute(shade, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Centro no mundo (xyz) e tamanho (w, 0 = recolhida) de cada nuvem, e quanto ela aparece. */
const PLACE = uniformArray(Array.from({ length: CLOUD_SLOTS }, () => new THREE.Vector4()), 'vec4');
const POWER = uniformArray(new Array<number>(CLOUD_SLOTS).fill(0), 'float');

/** Opacidade do miolo da nuvem inteira: rala no entorno seco (`update`). */
const BODY = uniform(0.97);

/** Todas as nuvens numa geometria só, já giradas e na proporção: o vértice sabe a sombra (x), o tom (y) e o lugar (z) da nuvem dele. */
function skyGeometry(spots: readonly CloudSpot[]) {
  const shapes = SHAPES.map(puffGeometry);
  const parts = spots.map((s, i) => {
    const g = shapes[i % shapes.length].clone().scale(1, TALL, 1).rotateY(s.yaw);
    (g.getAttribute('body') as THREE.BufferAttribute).applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(new THREE.Matrix4().makeRotationY(s.yaw)));
    const shade = g.getAttribute('shade');
    const cloud = new Float32Array(shade.count * 3);
    for (let v = 0; v < shade.count; v++) cloud.set([shade.getX(v), s.tone, i], v * 3);
    g.deleteAttribute('shade');
    return g.setAttribute('cloud', new THREE.BufferAttribute(cloud, 3));
  });
  const sky = mergeGeometries(parts);
  for (const g of [...shapes, ...parts]) g.dispose();
  return sky;
}

function puffMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ blending: THREE.NoBlending, premultipliedAlpha: true });
  const slot = int((attribute('cloud', 'vec3') as N).z.add(0.5));
  const place = PLACE.element(slot) as N;
  m.positionNode = positionLocal.mul(place.w).add(place.xyz);
  const power = varying(POWER.element(slot) as N) as N;
  m.colorNode = Fn(() => {
    const n = normalize(normalWorld);
    const body = normalize(normalize(attribute('body', 'vec3') as N).add(n.mul(0.9)));
    const view = normalize(cameraPosition.sub(positionWorld));
    const cloud = attribute('cloud', 'vec3') as N;
    // Pinceladas largas: o ruído quebra a passagem do sol para a sombra, como tinta.
    const dab = texture(noiseTex, positionWorld.xz.add(positionWorld.y).mul(0.23)).a.sub(0.5);
    // A nuvem é translúcida: o sol atravessa e o lado de sombra guarda mais de um terço da luz. Sem isso, com o sol atrás dela, ela ficava
    // mais escura que o entorno e lia como uma mancha azul (Alpes, Nova Inglaterra, Capadócia).
    const lit = smoothstep(-0.6, 0.8, dot(n, U.sunDir.normalize()).add(dab.mul(0.35))).mul(0.62).add(0.38);
    const sky = vec3(0.92, 0.97, 1.06).mul(CL.sky as N).mul(n.y.mul(0.3).add(1));
    const bounce = CL.ground.mul(smoothstep(0.2, -0.7, n.y));
    // De noite, um azul escuro discreto. O todo fica abaixo do ombro da curva de tom (0,92): com sol e céu somados por inteiro, o lado de
    // luz e o de sombra estouravam no mesmo branco e a nuvem lia como um disco chapado; o vinco entre os calombos também pesa mais.
    const col = sky.add(vec3(1.02, 1, 1).mul(CL.sun as N).mul(lit.mul(1.1).add(0.05))).add(bounce).mul(cloud.x.pow(1.5)).mul(0.92).mul(cloud.y).mul(dab.mul(0.07).add(1)).mul(mix(vec3(1), CL.night as N, U.night));
    // Borda macia pelo ângulo com a vista e um véu leve no corpo todo.
    // A nuvem que se recolhe perde a beira primeiro e guarda o miolo: com a opacidade caindo por igual, ela virava um disco leitoso e
    // chapado por cima das montanhas do entorno.
    const thin = float(1).sub(power).mul(0.72);
    const soft = smoothstep(thin.add(0.02), thin.mul(0.6).add(0.55), max(dot(body, view), 0).add(dab.mul(thin).mul(0.8)));
    return vec4(col as N, soft.mul(smoothstep(0, 0.3, power)).mul(mix(power, BODY, 0.8)).mul(float(1).sub(U.night.mul(0.45))));
  })();
  return m;
}

/** O céu de nuvens do mundo: a malha vai na cena das nuvens e `update` a move. */
export class CloudSky {
  readonly group = new THREE.Group();
  private volumeMesh: THREE.Mesh | null = null;
  private sky: THREE.Mesh | null = null;
  private spots = cloudLayout();
  private center = new THREE.Vector2();
  private half = 0;
  private last = new THREE.Vector2();

  private build() {
    if (volume) {
      this.volumeMesh = makeVolumeMesh();
      this.group.add(this.volumeMesh);
      return;
    }
    this.sky = new THREE.Mesh(skyGeometry(this.spots), puffMaterial());
    this.sky.frustumCulled = false;
    this.sky.visible = false;
    this.group.add(this.sky);
  }

  /**
   * Um quadro, depois de `CL.fade`. `dry` = entorno de areia ou chapada (poucas e ralas); `isle` = o círculo das peças; sem `on` (Baixa,
   * maquete na mesa) a malha nem é montada.
   * O movimento sai do vento do mundo, então a foto e o vídeo congelam e repetem as nuvens junto com o resto.
   */
  update(on: boolean, dt: number, camera: THREE.Camera, target: THREE.Vector3, dist: number, isle: { x: number; z: number; r: number } | null, cells: readonly { x: number; z: number }[], dry: boolean) {
    if (!this.volumeMesh && !this.sky) {
      if (!on) return;
      this.build();
      if (!NIGHT_FRAME.on) CL.night.value.setRGB(0.45, 0.58, 0.85);
    }
    const fade = CL.fade.value;
    if (this.volumeMesh) {
      this.volumeMesh.visible = fade > 1e-3;
      return;
    }
    // A caixa cresce com a ilha, devagar; as nuvens guardam o lugar relativo nela e não pulam.
    const c = isle ?? { x: 0, z: 0, r: 2 };
    const half = Math.max(17, c.r + 7);
    const k = !this.half || Math.abs(half - this.half) > 5 ? 1 : 1 - Math.exp(-dt / 4);
    this.half += (half - this.half) * k;
    this.center.x += (c.x - this.center.x) * k;
    this.center.y += (c.z - this.center.y) * k;
    // O mesmo caminho da sombra no chão (`cloudDrift`, materials.ts).
    const wind = U.oneWind.value > 0.5;
    const ox = wind ? U.windDrift.value.x * WIND_SPEED.cloud : -(U.time.value as number) * 0.13;
    const oz = wind ? U.windDrift.value.y * WIND_SPEED.cloud : -(U.time.value as number) * 0.071;
    const du = (ox - this.last.x) / this.half, dv = (oz - this.last.y) / this.half;
    this.last.set(ox, oz);
    // Chuva e neve fecham um pouco o céu; o sol aberto limpa (`U.clouds`, o clima do World).
    const cover = U.clouds.value;
    const count = (dry ? 8 : 15) + THREE.MathUtils.clamp((cover - 0.16) / 0.14, 0, 1);
    BODY.value = dry ? 0.62 : 0.97;
    const strength = Math.sqrt(fade) * Math.min(1, cover / 0.16) * (dry ? 0.6 : 0.95);
    let shown = false;
    // A vaga mais longe fica a uma casa (1,73) da peça mais longe; `c.r` já tem uma unidade de folga.
    const bound = { x: c.x, z: c.z, r: c.r + 1.9 };
    const look = { x: target.x, z: target.z, r: dist * 0.08 };
    for (let i = 0; i < CLOUD_SLOTS; i++) {
      const s = this.spots[i];
      s.u = wrapUnit(s.u + du);
      s.v = wrapUnit(s.v + dv);
      // Em anel: o meio da caixa (que a ilha tapa) é empurrado para fora, e a nuvem contorna o tabuleiro em vez de sumir sob ele.
      const x = s.u * this.half, z = s.v * this.half, d = Math.hypot(x, z) || 1;
      const out = Math.hypot(d, c.r * 0.5) / d;
      tmpPos.set(this.center.x + x * out, s.y, this.center.y + z * out);
      const r = s.r * (dry ? 0.85 : 1);
      let k2 = strength > 1e-3 ? edgeFade(s.u, s.v) * THREE.MathUtils.clamp(count - i, 0, 1) : 0;
      if (k2 > 0) k2 *= Math.min(boardClear(camera.position, tmpPos, r, r * TALL * 0.7, bound, cells, 2.2), screenClear(camera.position, tmpPos, r, r * TALL * 0.7, look, 2.5));
      // Encolhe e some junto, inteira.
      const size = k2 > 0.004 ? r * (0.6 + 0.4 * k2) : 0;
      (PLACE.array[i] as THREE.Vector4).set(tmpPos.x, tmpPos.y, tmpPos.z, size);
      (POWER.array as number[])[i] = strength * k2;
      if (size) shown = true;
    }
    this.sky!.visible = shown;
  }
}

const tmpPos = new THREE.Vector3();
