import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, exp, float, fract, length, max, mix, normalize, positionGeometry, positionPrevious, positionWorld, sin, smoothstep, texture, uniform, uv, vec2, vec3, dot } from 'three/tsl';
import { mulberry32 } from '../core/rng';
import { WIND_FREQ, WIND_SPEED } from '../core/worldRhythm';
import type { OwnWeather } from '../themes/types';
import { tempests } from './boardClarity';
import { AR, FRONT, FRONTS, flashAt, rainAtCpu, type FrontKind } from './front';
import { FX } from './fx';
import { U, noiseTex } from './materials';

// O que a frente e o vento põem no ar (`?ar=`, ver front.ts): véus de chuva, neve, areia ou neblina, o arco-íris depois da chuva e a
// fumaça em coluna das chaminés. Um draw call por malha, só com ela à vista; tudo anda no shader, pelo tempo do mundo.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

function strips(n: number, sx: number, sy: number, attrs: Record<string, number>) {
  const base = new THREE.PlaneGeometry(1, 1, sx, sy);
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(base.index);
  g.setAttribute('position', base.getAttribute('position'));
  g.setAttribute('uv', base.getAttribute('uv'));
  for (const [k, size] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size));
  g.instanceCount = n;
  return g;
}
const soft = () => new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, order: number) => {
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = order;
  return o;
};
const gust = (xz: N, drift: N): N => texture(noiseTex, xz.mul(WIND_FREQ.gust).sub(drift.mul(WIND_SPEED.gust * WIND_FREQ.gust))).level(float(0)).g;

/** Cores de cada frente; o tema troca as do clima dele em `Theme.ownWeather`. */
const COLORS: Record<FrontKind, Required<Omit<OwnWeather, 'kind'>>> = {
  rain: { veil: ['#dce6f1', '#dce6f1'], coat: '#ffffff', air: '#e4ebf3' },
  storm: { veil: ['#8f9db1', '#d5dfeb'], coat: '#ffffff', air: '#aab6c6' },
  snow: { veil: ['#eef3fb', '#f7faff'], coat: '#f4f8fb', air: '#f2f6fb' },
  blizzard: { veil: ['#e3ebf6', '#ffffff'], coat: '#f4f8fb', air: '#eef4fb' },
  sand: { veil: ['#c99a5e', '#ecc98d'], coat: '#dcb878', air: '#e6bd84' },
  fog: { veil: ['#e9ecee', '#ffffff'], coat: '#ffffff', air: '#ffffff' },
};
/** Fileiras de véus na largura da frente e o máximo de colunas ao longo dela. */
const VEIL_ROWS = 5, VEIL_COLS = 18;
/** Volutas por chaminé e a vida de cada uma, em segundos do mundo. */
const PUFFS = 11, PUFF_LIFE = 6.5;

export class AirLayer {
  readonly group = new THREE.Group();
  /** Ilha (centro e raio), para a frente e o arco. */
  private isle = { x: 0, z: 0, r: 6 };
  private age = -1;
  private kind: FrontKind = 'rain';
  /** Segundos-mundo por segundo, de onde a beira sai e quanto anda, fixados na saída: a ilha que cresce no meio não faz a frente saltar. */
  private speed = 0.55;
  private from = 0;
  private span = 23;
  /** 1 = inteira; cai a zero quando quem joga a desliga ou chama outra, que espera em `next`. */
  private fade = 1;
  private leaving = false;
  private next: { kind: FrontKind; colors: Omit<OwnWeather, 'kind'> } | null = null;
  /** Celular e Baixa: menos véus, mais opacos. */
  lite = false;
  private bowSet = false;
  /** Movimento reduzido: a tempestade passa sem relâmpagos (o trovão fica). */
  calm = false;
  private struck = -1;
  /** Trovão: segundos até ele chegar e a força (som). */
  onThunder: ((delay: number, k: number) => void) | null = null;
  private bow = { at: uniform(new THREE.Vector3()), side: uniform(new THREE.Vector3(1, 0, 0)), r: uniform(8), k: uniform(0) };
  private smokeColor = uniform(new THREE.Color('#ffffff'));
  private smokeAt = new THREE.Color();
  private share = uniform(0.4);
  private veil: THREE.Mesh | null = null;
  private arc: THREE.Mesh | null = null;
  private plume: THREE.Mesh | null = null;

  constructor() {
    if (AR.has('frente')) this.group.add((this.veil = this.veils()), (this.arc = this.rainbow()));
    if (AR.has('fumaca')) this.group.add((this.plume = this.columns()));
  }

  /** Véus: cartões altos dentro da frente, que se leem com a ilha inteira na tela. `aS` = (ao longo, através, acaso, acaso). */
  private veils() {
    const g = strips(VEIL_ROWS * VEIL_COLS, 1, 1, { aS: 4 });
    const s = attribute('aS', 'vec4');
    const m = soft();
    const perp = vec2(FRONT.dir.y.negate(), FRONT.dir.x);
    const local = positionGeometry.x.mul(FRONT.size.y).mul(s.w.mul(0.5).add(0.85));
    const y = positionGeometry.y.add(0.5);
    const place = (lead: N) => {
      const c = FRONT.dir.mul(lead.sub(s.x)).add(perp.mul(s.y));
      // O alto do véu vai atrás: a chuva cai inclinada e o vento empurra o pé.
      return vec3(c.x, 0, c.y).add(vec3(FX.right.x, 0, FX.right.z).normalize().mul(local)).sub(vec3(FRONT.dir.x, 0, FRONT.dir.y).mul(y.mul(FRONT.lean))).add(vec3(0, y.mul(FRONT.size.x).mul(s.z.mul(0.35).add(0.8)).sub(0.15), 0));
    };
    m.positionNode = Fn(() => {
      positionPrevious.assign(place(FRONT.lead.sub(U.dt.mul(FRONT.speed))));
      return place(FRONT.lead);
    })();
    const q = uv();
    // Riscos de chuva: o ruído esticado na vertical, descendo; duas larguras.
    const fine = texture(noiseTex, vec2(q.x.mul(4.2).add(s.z.mul(9)), q.y.mul(0.2).add(U.time.mul(0.34)).add(s.w))).b;
    const wide = texture(noiseTex, vec2(q.x.mul(0.8).add(s.w.mul(5)), q.y.mul(0.07).add(U.time.mul(0.17)).add(s.z))).g;
    const rain = smoothstep(0.45, 0.8, fine).mul(0.6).add(smoothstep(0.3, 0.8, wide).mul(0.4));
    // Neve, areia e neblina: massa mole. A da nevasca e a da areia corre no rumo da frente um pouco mais depressa que ela; a outra anda com o véu.
    const w = positionWorld.toVarying() as N;
    const along = dot(w.xz, FRONT.dir).sub(FRONT.lead.mul(1.35)), side = dot(w.xz, perp);
    const drop = U.time.mul(FRONT.fall);
    // Neve e neblina leem o ruído na largura do próprio véu: lido no rumo da frente, ele teria um lado cego e viraria riscas; lido no mundo,
    // escorregaria quando a câmera gira. Nevasca e areia querem mesmo os fiapos (`rush`).
    const across = local.toVarying() as N;
    const read = (soft: [number, number], rush: [number, number, number], fall: number, off: N) =>
      texture(noiseTex, mix(vec2(across.mul(soft[0]).add(off.x), w.y.mul(soft[1]).add(off.y)), vec2(along.mul(rush[0]).add(off.x), w.y.mul(rush[1]).add(side.mul(rush[2])).add(off.y)), FRONT.rush).add(vec2(0, drop.mul(fall))));
    const roll = read([0.16, 0.3], tempests ? [0.12, 0.2, 0.13] : [0.075, 0.2, 0.15], 0.25, s.zw).g;
    const wisp = read([0.6, 1], [0.22, 0.6, 0.42], 1, s.wz).b;
    // Na nevasca e na areia os fiapos entram com menos peso e beira mais larga: cheios, de perto liam como riscos.
    const mass = tempests ? smoothstep(mix(float(0.32), float(0.24), FRONT.rush), mix(float(0.72), float(0.8), FRONT.rush), mix(roll, wisp, mix(float(0.35), float(0.2), FRONT.rush))) : smoothstep(0.32, 0.72, mix(roll, wisp, 0.35));
    const body = mix(mass, rain, FRONT.streak);
    const edge = smoothstep(0, 0.36, q.x).mul(smoothstep(1, 0.64, q.x)).mul(smoothstep(1, 0.35, q.y)).mul(smoothstep(0, 0.1, q.y));
    // Relâmpago: um clarão dentro do véu, no lugar dele, mais forte no alto; a tela não pisca.
    const bolt = exp(side.sub(FRONT.flash.x).div(2.4).pow(2).negate()).mul(FRONT.flash.y).mul(smoothstep(0.1, 0.8, q.y).mul(0.7).add(0.3)).toVar();
    m.colorNode = mix(FRONT.veilA, FRONT.veilB, body).mul(FX.ambient).add(vec3(0.78, 0.86, 1).mul(bolt));
    // De perto o véu cobriria a rua: rareia, e quem conta o tempo são as partículas e o chão.
    const near = smoothstep(2, 11, length(cameraPosition.sub(positionWorld))).mul(0.65).add(0.35);
    // O pé some antes do chão: o cartão que o cortasse deixaria uma linha reta na relva.
    m.opacityNode = body.mul(edge).mul(smoothstep(0.06, 0.5, w.y)).mul(FRONT.on).mul(FRONT.alpha.mul(mix(float(1), smoothstep(7, 1, s.x).mul(0.9).add(0.45), FRONT.wall)).add(bolt.mul(0.25))).mul(near).min(0.85);
    return mesh(g, m, 3);
  }

  private rainbow() {
    const g = new THREE.RingGeometry(0.84, 1, 96, 1, 0, Math.PI);
    const m = soft();
    m.positionNode = Fn(() => {
      const p = this.bow.at.add(this.bow.side.mul(positionGeometry.x.mul(this.bow.r))).add(vec3(0, positionGeometry.y.mul(this.bow.r).mul(0.62), 0)).toVar();
      positionPrevious.assign(p);
      return p;
    })();
    const r = (positionGeometry.xy as N).length().sub(0.84).div(0.16);
    const band = (c: number, w: number) => smoothstep(w, 0, r.sub(c).abs());
    const col = vec3(1, 0.36, 0.3).mul(band(0.8, 0.22)).add(vec3(1, 0.78, 0.3).mul(band(0.63, 0.2))).add(vec3(0.45, 0.95, 0.5).mul(band(0.47, 0.2))).add(vec3(0.35, 0.65, 1).mul(band(0.32, 0.2))).add(vec3(0.66, 0.45, 1).mul(band(0.18, 0.18)));
    m.colorNode = col.mul(0.55).add(0.45).mul(FX.ambient).mul(1.15);
    m.opacityNode = smoothstep(0, 0.3, r).mul(smoothstep(1, 0.75, r)).mul(smoothstep(0.02, 0.4, positionGeometry.y)).mul(this.bow.k).mul(0.42);
    return mesh(g, m, 1);
  }

  /**
   * Uma coluna por chaminé acesa: volutas em fila que saem da boca, sobem, derivam com o vento, crescem e se desfazem. São cartões virados
   * para a câmera ao longo de um caminho no espaço: um cartão só, em pé, encurtava visto de cima e virava um cone branco no telhado.
   */
  private columns() {
    const g = strips(1, 1, 1, { aC: 4 });
    // No lugar do plano, uma fila de cartões: quatro cantos por voluta e o lugar dela na fila em `z`.
    const pos = new Float32Array(PUFFS * 12), quv = new Float32Array(PUFFS * 8), idx: number[] = [];
    for (let i = 0; i < PUFFS; i++) {
      for (let c = 0; c < 4; c++) {
        pos.set([(c & 1) - 0.5, (c >> 1) - 0.5, i / PUFFS], (i * 4 + c) * 3);
        quv.set([c & 1, c >> 1], (i * 4 + c) * 2);
      }
      idx.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2);
    }
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(quv, 2));
    g.instanceCount = 0;
    const a = attribute('aC', 'vec4');
    const m = soft();
    m.fog = true;
    const size = fract(a.w.mul(7.3)).mul(0.34).add(0.56);
    // Sorteio da voluta e a idade dela, de 0 (na boca) a 1 (desfeita).
    const dice = fract(positionGeometry.z.mul(37.7).add(a.w.mul(91.3)));
    const ageAt = (t: N): N => fract(t.div(PUFF_LIFE).add(positionGeometry.z).add(a.w.mul(13)));
    const wideAt = (k: N) => mix(0.09, 0.5, k.pow(0.85)).mul(dice.mul(0.2).add(0.9)).mul(size);
    const at = (k: N, drift: N) => {
      const gu = smoothstep(0.3, 0.7, gust(a.xz, drift));
      const rise = k.pow(1.2).mul(gu.mul(-0.3).add(0.78));
      const bend = k.pow(1.35).mul(gu.mul(0.5).add(0.22));
      const curl = sin(k.mul(5).add(dice.mul(6.28))).mul(k).mul(0.06);
      // Nasce um pouco dentro da boca, e a beira da chaminé corta o pé da primeira voluta.
      const c = a.xyz.sub(vec3(0, 0.01, 0)).add(vec3(bend.mul(U.wind.x).add(curl.mul(U.wind.y)), rise, bend.mul(U.wind.y).sub(curl.mul(U.wind.x))).mul(size));
      return c.add(FX.right.mul(positionGeometry.x.mul(wideAt(k)))).add(FX.up.mul(positionGeometry.y.mul(wideAt(k))));
    };
    m.positionNode = Fn(() => {
      const k = ageAt(U.time);
      // A voluta que acabou de voltar à boca não tem quadro anterior: sem o piso em zero, o TRAA a buscaria no alto da coluna.
      positionPrevious.assign(at(max(k.sub(U.dt.div(PUFF_LIFE)), 0), U.windDrift.sub(U.wind.mul(U.dt))));
      return at(k, U.windDrift);
    })();
    const age = ageAt(U.time).toVarying() as N;
    // O ruído segue de uma voluta para a vizinha: cada uma é um disco macio, e o desenho (rolos, vãos, farrapos) é o da coluna. Com recorte
    // próprio elas se leem como bolhas. Ele fica preso à voluta: multiplicado pelo tempo no plano da tela, ferveria quando a câmera gira.
    const onScreen = (v: N) => vec2(dot(v, FX.right), dot(v, FX.up));
    const q = positionGeometry.xy.mul(wideAt(ageAt(U.time))).add(onScreen(vec3(U.wind.x.mul(0.3), 0.5, U.wind.y.mul(0.3))).mul(positionGeometry.z)).toVarying() as N;
    const puffy = (p: N): N => texture(noiseTex, p.mul(0.62).add(a.w)).g.mul(0.6).add(texture(noiseTex, p.mul(1.9).add(a.w.mul(3.1))).g.mul(0.4));
    const here = puffy(q), young = float(1).sub(smoothstep(0.06, 0.24, age));
    // Perto da boca há uma ou duas volutas sobrepostas, no alto há cinco: as novas são mais cheias, senão a coluna parece solta da chaminé.
    const disc = float(1).sub(smoothstep(young.mul(0.1), 1, length(uv().sub(0.5)).mul(2)));
    // Luz: o lado de cada rolo virado para o sol (na tela) clareia, o outro escurece.
    const sunward = onScreen(normalize(U.sunDir));
    const sun = here.sub(puffy(q.add(sunward.mul(0.05)))).mul(4).add(0.55).clamp(0.12, 1);
    m.colorNode = (this.smokeColor as N).mul((FX.ambient as N).mul(0.44).add((U.sun as N).mul(sun).mul(float(1).sub(U.night.mul(0.75))).mul(0.5)));
    // Quantas chaminés estão acesas: mais no frio e à noite.
    const lit = smoothstep(0, 0.08, this.share.sub(fract(a.w.mul(3.7))));
    // Na boca a fumaça sai cheia; com a idade só sobra o miolo dos rolos, e a coluna se desfaz em farrapos.
    const worn = age.mul(0.32).add(0.2), body = mix(float(0.8), here, smoothstep(0.1, 0.5, age));
    // De cima a coluna encurta na tela e as volutas se empilham umas sobre as outras: cada uma fica mais rala, na medida em que encurta.
    const stacked = mix(0.42, 1, smoothstep(0.15, 0.85, (FX.up as N).y));
    m.opacityNode = disc.mul(stacked).mul(smoothstep(worn, worn.add(0.42), body)).mul(smoothstep(0, 0.03, age)).mul(float(1).sub(age).pow(1.1)).mul(lit).mul(young.mul(0.12).add(0.46));
    return mesh(g, m, 2);
  }

  /** Lista de chaminés do mapa (x, y, z já no mundo, e um sorteio de 0 a 1), só quando muda. */
  setChimneys(list: Float32Array) {
    if (!this.plume) return;
    const g = this.plume.geometry as THREE.InstancedBufferGeometry, n = list.length / 4;
    let a = g.getAttribute('aC') as THREE.InstancedBufferAttribute;
    // O buffer cresce em dobro: trocar o atributo a cada peça deixaria um buffer velho na placa por jogada.
    if (a.count < n) {
      g.dispose();
      g.setAttribute('aC', (a = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(64, n * 2) * 4), 4)));
    }
    (a.array as Float32Array).set(list);
    a.needsUpdate = true;
    g.instanceCount = n;
    this.plume.visible = n > 0;
  }

  /** A i-ésima chaminé acesa (gancho `__chamine`): o lugar no mundo. */
  litChimney(i: number) {
    const g = this.plume?.geometry as THREE.InstancedBufferGeometry | undefined, a = g?.getAttribute('aC');
    for (let k = 0; a && k < g!.instanceCount; k++) if (this.share.value - ((a.getW(k) * 3.7) % 1) > 0.08 && i-- === 0) return [a.getX(k), a.getY(k), a.getZ(k)];
    return null;
  }

  setIsle(x: number, z: number, r: number) {
    this.isle.x = x;
    this.isle.z = z;
    this.isle.r = r;
  }

  /** Começa a frente; `age` = segundos já andados (capturas) e `colors` as cores do tema para o tempo dele. */
  startFront(kind: FrontKind, age = 0, colors: Omit<OwnWeather, 'kind'> = {}) {
    if (this.age >= 0 && age === 0 && FRONT.on.value * this.fade > 0.02) {
      // Ainda há chão molhado ou coberto da anterior: ele some primeiro, para a troca não piscar.
      this.next = { kind, colors };
      this.leaving = true;
      return;
    }
    const f = FRONTS[kind], c = { ...COLORS[kind], ...colors };
    this.kind = kind;
    this.next = null;
    this.leaving = false;
    this.fade = 1;
    FRONT.dir.value.copy(U.wind.value).normalize();
    const { x, z, r } = this.isle, d = FRONT.dir.value;
    this.from = x * d.x + z * d.y - r - 2;
    this.span = r * 2 + f.len + 3;
    // Num mapa grande a câmera está mais longe: a frente anda mais (até 2,4 vezes) e a travessia fica perto de um minuto.
    this.speed = f.speed * THREE.MathUtils.clamp(this.span / f.speed / 65, 1, 2.4);
    FRONT.speed.value = this.speed;
    FRONT.len.value = f.len;
    FRONT.dry.value = f.dry;
    FRONT.wet.value = f.wet;
    FRONT.gloom.value = f.gloom;
    FRONT.fogH.value = f.fogH;
    FRONT.streak.value = f.veil.streak;
    FRONT.wall.value = kind === 'sand' && tempests ? 1 : 0;
    FRONT.rough.value = kind === 'storm' ? 2.2 : 1;
    FRONT.flash.value.set(0, 0);
    this.struck = -1;
    FRONT.rush.value = f.veil.rush;
    FRONT.fall.value = f.veil.fall;
    FRONT.alpha.value = f.veil.alpha * (this.lite ? 1.4 : 1);
    FRONT.lean.value = f.veil.lean;
    FRONT.size.value.set(f.veil.h, f.veil.w);
    FRONT.veilA.value.set(c.veil[0]);
    FRONT.veilB.value.set(c.veil[1]);
    const col = this.smokeAt;
    col.set(c.coat);
    FRONT.coat.value.set(col.r, col.g, col.b, f.coat);
    col.set(c.air);
    FRONT.fog.value.set(col.r, col.g, col.b, f.fog);
    // A beira começa já fora da ilha: com a posição da frente anterior, a ilha aparecia coberta de neve por um quadro.
    FRONT.lead.value = this.from + age * this.speed;
    FRONT.on.value = 1;
    this.age = age;
    this.bowSet = false;
    this.layVeils(f.len, f.veil.w);
  }

  /** Reparte os véus em fileiras e colunas com folga pequena: a largura toda da ilha, sem vãos, qualquer que seja o tamanho dela. */
  private layVeils(len: number, width: number) {
    if (!this.veil) return;
    const g = this.veil.geometry as THREE.InstancedBufferGeometry, a = g.getAttribute('aS') as THREE.InstancedBufferAttribute;
    const d = FRONT.dir.value, mid = -d.y * this.isle.x + d.x * this.isle.z, half = this.isle.r + 0.5;
    const cols = Math.min(VEIL_COLS, Math.ceil((half * 2) / (width * 0.55)) + 1), gap = (half * 2) / (cols - 1);
    // Num mapa enorme as colunas se afastam: o véu alarga junto.
    FRONT.size.value.y = Math.max(width, gap / 0.6);
    const R = mulberry32(5);
    const rows = this.lite ? 3 : VEIL_ROWS;
    let n = 0;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) a.setXYZW(n++, 0.8 + ((r + R() * 0.8) / rows) * (len - 2), mid - half + (c + (r % 2 ? 0.5 : 0) + (R() - 0.5) * 0.5) * gap, R(), R());
    a.needsUpdate = true;
    g.instanceCount = n;
  }

  /** Quem joga desligou: a frente some, e o molhado com ela. */
  stop() {
    this.next = null;
    this.leaving = this.age >= 0;
  }

  /** Tira a frente e tudo o que ela deixou, na hora. */
  clear() {
    this.age = -1;
    this.next = null;
    this.leaving = false;
    FRONT.flash.value.y = 0;
    FRONT.on.value = 0;
    this.bow.k.value = 0;
  }

  /** Segundos que a frente leva para atravessar a ilha. */
  private get crossing() {
    return this.span / this.speed;
  }

  /** Frente no mapa (a que espera a vez conta como a próxima, no começo) e os segundos dela. */
  get now(): { wx: FrontKind; age: number } | null {
    if (this.next) return { wx: this.next.kind, age: 0 };
    return this.age < 0 || this.leaving ? null : { wx: this.kind, age: this.age };
  }

  /** A frente que está mesmo no mapa: na troca é a que sai, até a próxima começar (`now` já responde pela próxima). */
  get over(): FrontKind | null {
    return this.age < 0 ? null : this.kind;
  }

  /** Força da frente sobre a ilha como um todo (luz geral e som), de 0 a 1. */
  get strength() {
    if (this.age < 0) return 0;
    const u = this.age / this.crossing;
    return THREE.MathUtils.smoothstep(u, 0.02, 0.3) * (1 - THREE.MathUtils.smoothstep(u, 0.62, 1)) * this.fade;
  }

  /** A frente em curso, para o clima do jogo. */
  get active() {
    return !!this.next || (this.age >= 0 && !this.leaving && this.age < this.crossing);
  }

  /** Volume do clima para quem olha o ponto (x, z): sobe quando a frente chega perto e some quando ela vai embora. */
  heardAt(x: number, z: number) {
    return this.next || this.age < 0 ? 0 : 0.35 * this.strength + 0.65 * rainAtCpu(x, z);
  }

  tick(dt: number, camera: THREE.Camera, smoke: string, cold: number) {
    this.smokeColor.value.set(smoke).lerp(this.smokeAt.setRGB(1, 1, 1), 0.45);
    this.share.value = Math.min(1, 0.5 + 0.4 * cold + 0.25 * U.night.value);
    if (this.veil) this.veil.visible = this.age >= 0 && this.age < this.crossing + 4;
    if (this.arc) this.arc.visible = this.bow.k.value > 0.004;
    if (this.age < 0) return;
    this.age += dt;
    const { x, z, r } = this.isle, S = THREE.MathUtils.smoothstep;
    FRONT.lead.value = this.from + this.age * this.speed;
    if (this.kind === 'storm') {
      const f = flashAt(this.age), d = FRONT.dir.value, k = f.k * this.strength;
      FRONT.flash.value.set(-d.y * x + d.x * z + f.side * r * 0.8, this.calm ? 0 : k * (1 - 0.35 * U.night.value));
      if (k > 0.1 && f.n !== this.struck) {
        this.struck = f.n;
        this.onThunder?.(f.delay, this.strength);
      }
    }
    if (this.leaving) this.fade = Math.max(0, this.fade - dt / (this.next ? 1.2 : 2.5));
    const over = this.age - this.crossing;
    // Depois da última faixa molhada secar, a frente sai de cena.
    FRONT.on.value = (1 - S(over, 25, 45)) * this.fade;
    this.bow.k.value = this.kind === 'rain' || this.kind === 'storm' ? S(over, -13, -4) * (1 - S(over, 12, 24)) * (1 - U.night.value) * this.fade : 0;
    if (this.bow.k.value < 0.01 || !this.bowSet) {
      this.bowSet = true;
      const e = camera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, dx = e[8] / l, dz = e[10] / l;
      this.bow.at.value.set(x - dx * r * 0.3, -0.3, z - dz * r * 0.3);
      this.bow.side.value.set(dz, 0, -dx);
      this.bow.r.value = r * 0.68;
    }
    if (over > 45 || this.fade === 0) {
      const next = this.next;
      this.clear();
      if (next) this.startFront(next.kind, 0, next.colors);
    }
  }
}
