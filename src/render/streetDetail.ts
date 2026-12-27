import * as THREE from 'three/webgpu';
import { Discard, Fn, If, abs, atan, cross, dFdx, dFdy, dot, float, floor, fract, fwidth, hash, length, luminance, max, min, mix, normalGeometry, positionGeometry, select, smoothstep, step, texture, uniform, vec2, vec3, frameId, interleavedGradientNoise, screenCoordinate } from 'three/tsl';
import type { HouseKind, TrimStyle } from '../themes/types';
import { boardHouses, streetShaders } from './boardClarity';

/**
 * O que só se vê a um palmo do olho, no passeio na rua (`street.ts`): pedrinhas, torrões e folhas no chão; tijolo, reboco, tábua e
 * cantaria nas paredes; e o tamanho das plantas. Tudo atrás de `STREET_REAL` (0 na vista de mapa): lá o ramo não roda e a imagem é a de
 * sempre. O relevo é pintado (borda clara para o sol, escura do outro lado), sem mexer na normal, que os materiais já montam à parte.
 */
type N = any;

/** Quanto da camada realista aparece, 0 a 1: entra no fim da descida (`StreetView.step`). */
export const STREET_REAL = uniform(0);

/** `signed` de materials.ts (que importa este arquivo): semente nunca negativa. */
const sg = (n: N): N => abs(n).mul(2).add(step(0, n));

// ---------------------------------------------------------------- tamanho das plantas

/**
 * No mapa a flor e a tulipa são graúdas para se lerem de longe; ao lado de gente de 0,1 a tulipa teria a altura do peito. Quanto da altura
 * de mapa cada planta guarda na rua (o que não está aqui já tem tamanho de verdade).
 */
const NEAR_PLANT: Record<string, number> = { 'crop:tulip': 0.5, flower: 0.55, 'crop:wheat': 0.75, 'crop:barley': 0.72, 'crop:corn': 0.85, 'crop:sugarcane': 0.9, 'crop:pumpkin': 0.7, lily: 0.7, grass: 0.62 };

type WallLook = 'reboco' | 'tijolo' | 'tabua' | 'cantaria' | 'ripa';
const LOOKS: WallLook[] = ['reboco', 'tijolo', 'tabua', 'cantaria', 'ripa'];
/** Do que a parede é feita, pelo acabamento da casa: [a de cor clara, a de cor escura]. Sem entrada = reboco nas duas. */
const TRIM_LOOKS: Partial<Record<TrimStyle, readonly [WallLook, WallLook]>> = {
  tijolo: ['reboco', 'tijolo'], tabuado: ['ripa', 'ripa'], ianque: ['tabua', 'tabua'], laft: ['tabua', 'tabua'], troncos: ['tabua', 'tabua'],
  chale: ['reboco', 'tabua'], koshi: ['reboco', 'ripa'], machiya: ['reboco', 'ripa'], pedra: ['cantaria', 'cantaria'],
};
export const looksCode = (pale: WallLook, deep: WallLook) => 1 + LOOKS.indexOf(pale) + 8 * LOOKS.indexOf(deep);
/** As duas aparências num número só, o `userData.near` da geometria da parede; 0 (sem marca) = não é parede de casa. */
export function wallCode(k: Pick<HouseKind, 'architecture' | 'trimStyle'>) {
  const cut = k.architecture === 'ashlar' || k.architecture === 'stepped' || k.architecture === 'drum';
  const [pale, deep] = cut ? (['cantaria', 'cantaria'] as const) : (k.trimStyle && TRIM_LOOKS[k.trimStyle]) || (['reboco', 'reboco'] as const);
  return looksCode(pale, deep);
}
/** Soma-se ao `near` das formas de perto (`streetHouses.ts`): nelas o tijolo e o reboco aparecem também no tabuleiro. */
export const NEAR_LOT = 64;
/** O número que o kit leva para o shader (`userData.near`): o tamanho da planta na rua, ou nada. */
export const plantNear = (key: string): number | undefined => (Object.hasOwn(NEAR_PLANT, key) ? NEAR_PLANT[key] : undefined);

/** Lê `userData.near` da geometria do lote que está sendo desenhado. */
const ofKit = (none: number): N => (uniform(none) as N).onObjectUpdate(({ object }: { object: THREE.Mesh }) => object.geometry.userData.near ?? none);

/** Fator de tamanho da planta: 1 no mapa, o de `NEAR_PLANT` na rua. */
export const plantScale = (): N => !streetShaders ? float(1) : mix(float(1), ofKit(1), STREET_REAL);

// ---------------------------------------------------------------- chão

/** Pedrinhas ou torrões soltos: uma por casinha de grade. Devolve (cobertura, luz da borda, sorteio, sombra no chão). */
const grit = (p: N, size: number, dens: N, seed: number, sun: N, px: N) => {
  const q: N = p.div(size), c: N = floor(q);
  const r1 = hash(sg(c.x).add(sg(c.y).mul(1693)).add(seed)), r2 = hash(r1.mul(9973).add(7)), r3 = hash(r2.mul(9689).add(13));
  const rad = r3.mul(0.17).add(0.12);
  const d0 = fract(q).sub(vec2(r1, r2).mul(0.44).add(0.28));
  const d = vec2(d0.x.add(d0.y.mul(r3.sub(0.5))), d0.y.mul(r1.mul(0.5).add(1)));
  const aa = px.div(size).mul(0.7).add(0.02);
  const on = step(r2, dens);
  const body = float(1).sub(smoothstep(rad.sub(aa), rad.add(aa), length(d))).mul(on);
  const lee = float(1).sub(smoothstep(rad.mul(0.8), rad.mul(1.35).add(aa), length(d.add(sun.mul(rad.mul(0.6)))))).mul(on).mul(float(1).sub(body));
  return { body, lit: dot(d.div(rad), sun), id: r1, lee };
};

/** Folha caída: elipse pontuda com a nervura, girada ao acaso. */
const leafAt = (p: N, size: number, dens: N, seed: number, px: N) => {
  const q: N = p.div(size), c: N = floor(q);
  const r1 = hash(sg(c.x).add(sg(c.y).mul(1279)).add(seed)), r2 = hash(r1.mul(9973).add(3)), r3 = hash(r2.mul(9689).add(17));
  const f = fract(q).sub(vec2(r1, r2).mul(0.3).add(0.35));
  const a = r3.mul(6.2832), s = a.sin(), k = a.cos();
  const d = vec2(f.x.mul(k).add(f.y.mul(s)), f.y.mul(k).sub(f.x.mul(s)));
  const w = float(0.13).mul(float(1).sub(d.x.div(0.34).pow(2))).max(0);
  const aa = px.div(size).mul(0.7).add(0.015);
  const body = float(1).sub(smoothstep(w.sub(aa), w.add(aa), abs(d.y))).mul(step(abs(d.x), 0.34)).mul(step(r2, dens));
  const rib = float(1).sub(smoothstep(0, float(0.02).add(aa), abs(d.y)));
  return { body, rib, id: r3 };
};

/**
 * O chão de perto, por cima da cor pronta dele. `sp` = pesos [prado, mata, plantação, vila] do vértice; o que sobra de 1 é terra nua
 * (estrada, beira de rio). `flat` = quanto a face olha para cima, `bare` = quanto da neve está fora.
 */
export function groundNear(color: N, o: { p: N; sp: N; vcol: N; flat: N; bare: N; noise: THREE.Texture; sunDir: N; night: N }): N {
  if (!streetShaders) return color;
  return Fn(() => {
    const c = vec3(color).toVar();
    If(STREET_REAL.greaterThan(0), () => {
      const p = vec2(o.p).toVar(), px = length(fwidth(p)).toVar();
      const w = o.sp.toVar();
      const soil = float(1).sub(w.x).sub(w.y).sub(w.z).sub(w.w).clamp(0, 1).toVar();
      const earth = max(soil, w.w).max(w.z.mul(0.8)).max(w.y.mul(0.7)).clamp(0, 1).toVar();
      const k = STREET_REAL.mul(o.flat).mul(o.bare).toVar();
      If((k as N).greaterThan(0.001).and(px.lessThan(0.012)), () => {
        const sun = o.sunDir.xz.div(length(o.sunDir.xz).max(0.001)).mul(float(1).sub(o.night.mul(0.5))).toVar();
        // Terra: dois grãos do mesmo ruído, com o lado do sol mais claro, e manchas de barro seco e úmido.
        const at = (q: N) => texture(o.noise, q);
        const n1 = at(p.mul(5.3)).b, n1b = at(p.add(sun.mul(0.0035)).mul(5.3)).b;
        const n2 = at(p.mul(19).add(vec2(0.31, 0.7))).g, n3 = at(p.mul(1.9).add(vec2(0.6, 0.2))).r;
        const fine = float(1).sub(smoothstep(0.0012, 0.004, px));
        const rough = n1.sub(n1b).mul(0.9).add(n1.sub(0.5).mul(0.2)).add(n2.sub(0.5).mul(0.3).mul(fine));
        const damp = mix(vec3(0.84, 0.8, 0.78), vec3(1.08, 1.06, 1.02), smoothstep(0.35, 0.65, n3));
        c.assign(mix(c, c.mul(rough.add(1).max(0.4)).mul(damp), k.mul(earth.mul(0.8).add(0.2))));
        // Folhas na mata (cada uma com o seu tom, tirado do chão do tema) e poucas na vila.
        const leaves = w.y.mul(0.95).add(w.w.mul(0.1)).add(w.x.mul(0.06));
        const seen = float(1).sub(smoothstep(0.002, 0.005, px)).toVar();
        for (const [size, seed] of [[0.013, 5], [0.0095, 905]] as const) {
          const l = leafAt(p.add(n3.mul(0.02)), size, leaves.mul(seed === 5 ? 0.85 : 0.6), seed, px);
          const tone = mix(o.vcol.mul(vec3(1.9, 1.05, 0.5)), o.vcol.mul(vec3(1.25, 0.8, 0.5)), l.id).mul(l.rib.mul(0.3).add(l.id.mul(0.5)).add(0.75));
          c.assign(mix(c, tone, l.body.mul(k).mul(seen).mul(0.92)));
        }
        // Pedrinhas: graúdas e raras, miúdas e muitas. Na lavoura são torrões da própria terra.
        const stony = soil.mul(0.85).add(w.w.mul(0.6)).add(w.z.mul(0.5)).add(w.y.mul(0.14)).add(w.x.mul(0.05)).mul(smoothstep(0.3, 0.6, n3).mul(0.7).add(0.3)).toVar();
        for (const [size, seed, dens] of [[0.023, 11, 0.3], [0.0095, 411, 0.7], [0.0047, 811, 0.85]] as const) {
          const g = grit(p, size, stony.mul(dens), seed, sun, px);
          const show = k.mul(float(1).sub(smoothstep(size * 0.18, size * 0.42, px))).toVar();
          const rock = mix(mix(c, vec3(luminance(c)), 0.55).mul(g.id.mul(0.55).add(0.95)), c.mul(1.12), w.z).mul(g.lit.mul(0.34).add(1));
          c.mulAssign(float(1).sub(g.lee.mul(show).mul(0.34)));
          c.assign(mix(c, rock, g.body.mul(show)));
        }
      });
    });
    return c;
  })();
}

// ---------------------------------------------------------------- paredes

/** Fiada, de tijolo ou de pedra lavrada: altura e largura da peça, junta. */
const BRICK = { h: 0.0048, w: 0.0145, joint: 0.0006 };
const ASHLAR = { h: 0.0225, w: 0.047, joint: 0.0011 };
const BOARD = { h: 0.0128, len: 0.12 };

/**
 * A parede de perto, por cima da cor dela: só no que é tingido (`tint` 1), em pé, e nos lotes marcados com `wallCode`. A escolha entre a
 * aparência da parede clara e a da escura sai da cor da casa. `scale` = a escala do lote, na horizontal e na vertical.
 */
export function wallNear(color: N, o: { tint: N; own: N; seed: N; scale: N; noise: THREE.Texture }): N {
  if (!streetShaders) return color;
  const mark = ofKit(0), lot = step(NEAR_LOT - 0.5, mark), code = mark.sub(lot.mul(NEAR_LOT)), real = max(STREET_REAL as N, lot) as N;
  return Fn(() => {
    const c = vec3(color).toVar();
    If(real.mul(code).greaterThan(0), () => {
      const pg: N = positionGeometry.toVar();
      const across = cross(dFdx(pg) as N, dFdy(pg) as N).toVar(), n: N = across.div(length(across).max(1e-9)).toVar();
      const flat: N = length(n.xz).max(0.001);
      const u = pg.x.mul(n.z).sub(pg.z.mul(n.x)).div(flat).mul(o.scale.x).toVar(), v = pg.y.mul(o.scale.y).toVar();
      const px = length(vec2(fwidth(u as N), fwidth(v as N)) as N).toVar();
      const own = hash(o.seed.add(77)).toVar();
      const k = real.mul(step(0.98, o.tint)).mul(smoothstep(0.75, 0.9, flat)).mul(float(1).sub(smoothstep(0.004, 0.011, px))).toVar();
      const looks = code.sub(1), deep = floor(looks.div(8)), pale = looks.sub(deep.mul(8));
      // Na casa, a parede escura é a da cor escura; na igreja e no Centro, que têm as duas, a tinta diz qual (`SECOND_LOOK`).
      const look = select(luminance(o.own).greaterThan(0.3).and(o.tint.greaterThan(0.992)), pale, deep).add(0.5).floor().toVar();
      const at = (x: N, y: N) => texture(o.noise, vec2(x, y).add(own));
      If(k.greaterThan(0.001), () => {
        const wide = at(u.mul(2.6), v.mul(2.6)).toVar(), fine = at(u.mul(13), v.mul(13)).toVar();
        const small = float(1).sub(smoothstep(0.0012, 0.0035, px)).toVar();
        If(look.lessThan(0.5), () => {
          // Reboco: a desempenadeira, o grão da cal, escorridos embaixo do beiral, trincas finas e uma ou outra falha.
          const trowel = at(u.mul(5.2).add(v.mul(1.7)), v.mul(2.1).sub(u.mul(0.9))).r;
          const run = at(u.mul(9), v.mul(0.7)).g;
          const vein = at(u.mul(1.15).add(0.4), v.mul(1.15)).a.sub(0.5).toVar();
          // Pela inclinação do ruído, a trinca tem a mesma espessura onde ele é raso.
          const crack = float(1).sub(smoothstep(0.5, 1.6, abs(vein).div(max(fwidth(vein), px.mul(1.2))))).mul(smoothstep(0.55, 0.64, wide.g));
          // A falha do reboco é rara e fica no pé da parede, onde a umidade o solta.
          const loose = wide.b.add(fine.b.sub(0.5).mul(0.12)).sub(smoothstep(0.012, 0.075, v).mul(0.16)).toVar();
          const bald = smoothstep(0.755, 0.77, loose), rim = smoothstep(0.74, 0.755, loose).sub(bald);
          const tone = trowel.sub(0.5).mul(0.2).add(run.sub(0.5).mul(0.14)).add(fine.g.sub(0.5).mul(0.2).mul(small)).add(1);
          const wall = c.mul(tone).mul(float(1).sub(crack.mul(0.34)));
          c.assign(mix(c, mix(wall.mul(rim.mul(0.14).add(1)), c.mul(vec3(0.74, 0.64, 0.54)).mul(fine.r.sub(0.5).mul(0.5).add(1)), bald.mul(0.8)), k));
        }).ElseIf(look.sub(2).abs().lessThan(0.5).or(look.greaterThan(3.5)), () => {
          // Tábua deitada (a de cima sombreia a de baixo) ou ripa em pé, com o veio ao comprido e a emenda de topo desencontrada.
          const up = step(3.5, look), along = mix(u, v, up), across = mix(v, u, up);
          const y = across.div(BOARD.h), row = floor(y), f = fract(y);
          const r = hash(sg(row).mul(31).add(own.mul(977)));
          const x = along.div(BOARD.len).add(r.mul(7)), end = min(fract(x), float(1).sub(fract(x))).mul(BOARD.len);
          const grain = at(along.mul(1.8).add(r.mul(3)), across.mul(34)).g;
          const show = float(1).sub(smoothstep(0.25, 0.6, px.div(BOARD.h)));
          const aa = px.div(BOARD.h).max(0.03);
          const lap = mix(float(0.5), float(1), smoothstep(0, aa.add(0.14), float(1).sub(f))).mul(float(1).sub(smoothstep(0.02, aa.add(0.14), f)).mul(0.14).add(1));
          const butt = smoothstep(0.0002, px.add(0.001), end).mul(0.4).add(0.6);
          const wood = c.mul(lap).mul(butt).mul(r.sub(0.5).mul(0.2).add(1)).mul(grain.sub(0.5).mul(mix(float(0.2), float(0.46), small)).add(1));
          c.assign(mix(c, wood, k.mul(show)));
        }).Else(() => {
          // Fiadas: tijolo com junta clara, ou pedra lavrada com junta funda.
          const stone = step(2.5, look).toVar();
          const h = mix(BRICK.h, ASHLAR.h, stone), w = mix(BRICK.w, ASHLAR.w, stone), joint = mix(BRICK.joint, ASHLAR.joint, stone);
          const y = v.div(h), row = floor(y), fy = fract(y);
          const x = u.div(w).add(row.mul(0.5)).add(hash(sg(row).add(own.mul(613))).mul(0.45).mul(stone)), col = floor(x), fx = fract(x);
          const d = min(min(fx, float(1).sub(fx)).mul(w), min(fy, float(1).sub(fy)).mul(h));
          const body = smoothstep(joint.mul(0.4), joint.mul(0.6).add(px.mul(0.8)).max(joint), d.add(fine.b.sub(0.5).mul(0.0009)));
          const id = hash(sg(col).mul(733).add(sg(row).mul(41)).add(own.mul(4099)));
          const show = float(1).sub(smoothstep(0.28, 0.65, px.div(h)));
          const own2 = id.sub(0.5).mul(mix(float(0.42), float(0.2), stone)).sub(step(0.9, id).mul(0.2)).add(1);
          const bevel = fy.sub(0.5).mul(0.2).add(1).mul(fine.g.sub(0.5).mul(mix(float(0.24), float(0.36), stone)).mul(small).add(1));
          const face = c.mul(own2).mul(bevel).mul(vec3(1, id.sub(0.5).mul(0.1).add(1), 1));
          const mortar = mix(mix(c, vec3(0.5, 0.45, 0.39), 0.3), c.mul(0.6), stone);
          c.assign(mix(c, mix(mortar, face, body), k.mul(show)));
        });
      });
    });
    return c;
  })();
}

/** A dissolução (`Pool.melt`) viaja na mesma saída de vértice da pincelada, em degraus de `MELT` somados a ela: a textura se repete a cada 1. */
const MELT = 8, MELT_STEPS = 60;
export const packMelt = (brush: N, k: N): N => boardHouses ? vec2(brush.x.add(select(k.equal(0), float(0), k.add(1).mul(MELT_STEPS / 2).floor().add(1)).mul(MELT)), brush.y) : brush;
/** Casa que troca de forma: a que sai perde pontos e a que chega ocupa os mesmos, sem buraco entre as duas; a média temporal alisa. */
export function melt(color: N, packed: N): N {
  if (!boardHouses) return color;
  return Fn(() => {
    const n = floor(packed.div(MELT)).toVar();
    If((n as N).greaterThan(0), () => {
      const k = n.sub(0.5).div(MELT_STEPS / 2).sub(1).toVar(), grain = interleavedGradientNoise((screenCoordinate.xy as N).add(float(frameId.mod(32)).mul(5.588238)));
      If(select(k.greaterThan(0), grain.lessThan(k), grain.greaterThanEqual(k.negate())) as N, () => {
        Discard();
      });
    });
    return vec3(color);
  })();
}

// ---------------------------------------------------------------- gente e bichos

/** Quem anda (x, z) e até onde as figuras saem do lote do mapa para o de perto (`streetFigures.ts`); alcance 0 = nenhuma. */
export const STREET_CUT = uniform(new THREE.Vector3());
/** 1 no lote do mapa cuja forma de perto já está pronta (`userData.near`). */
export const STREET_LENT: N = streetShaders ? ofKit(0) : float(0);
/** Quanto a perna comprida da rua segue o passo do mapa, e quanto o joelho dobra (rad). */
export const STRIDE_NEAR = 0.72, KNEE = 0.95;

/**
 * O acabamento da figura de perto, por cima da cor dela: trama do pano, lã, pelo, pena, palha. `stuff` é o `glow` do vértice, negativo só no
 * nível da rua (`STUFF`, kits/figura.ts); no do mapa o ramo não roda.
 */
export function figureNear(color: N, stuff: N, noise: THREE.Texture): N {
  if (!streetShaders) return color;
  return Fn(() => {
    const c = vec3(color).toVar();
    const of = stuff.negate().add(0.5).floor().toVar();
    If(of.greaterThan(0.5), () => {
      const p: N = positionGeometry.toVar(), px = length(fwidth(p) as N).toVar();
      const at = (q: N) => texture(noise, q);
      const is = (n: number) => abs(of.sub(n)).lessThan(0.5);
      const small = float(1).sub(smoothstep(0.0004, 0.0016, px)).toVar();
      If(is(1), () => {
        // Pano: a trama, que some antes de cintilar, e o amassado largo.
        const weave = p.y.mul(5200).sin().mul(p.x.add(p.z).mul(5200).sin()).mul(0.1).mul(float(1).sub(smoothstep(0.00012, 0.0004, px)));
        const worn = at(vec2(p.x.add(p.z.mul(0.7)), p.y).mul(23)).g.sub(0.5).mul(0.24).add(at(vec2(p.z.sub(p.x), p.y.mul(0.5)).mul(60)).b.sub(0.5).mul(0.16).mul(small));
        c.mulAssign(weave.add(worn).add(1));
      }).ElseIf(is(2), () => {
        // Lã: caracóis fundos.
        const curl = at(vec2(p.x.add(p.z.mul(0.5)), p.y.add(p.z.mul(0.4))).mul(64)).g.sub(0.5).mul(0.5).mul(small);
        c.mulAssign(curl.add(at(vec2(p.x, p.y.add(p.z)).mul(17)).b.sub(0.5).mul(0.2)).add(1));
      }).ElseIf(is(3), () => {
        c.mulAssign(at(vec2(p.y, p.z.add(p.x)).mul(40)).g.sub(0.5).mul(0.09).add(1));
      }).ElseIf(is(4).or(is(8)), () => {
        // Pelo e cabelo: fios finos num sentido e compridos no outro. O cabelo desce; o pelo corre do pescoço para a garupa e para baixo.
        const down = step(6, of).toVar();
        const along = mix(p.x.mul(0.87).add(p.y.mul(0.5)).mul(26), p.y.sub(p.x.mul(0.45)).mul(13), down);
        const across = mix(p.y.mul(0.87).sub(p.x.mul(0.5)), p.x.add(p.y.mul(0.45)), down).add(p.z.mul(0.8)).toVar();
        const hair = at(vec2(across.mul(150), along)).g.sub(0.5).mul(small).mul(mix(float(0.34), float(0.75), down));
        c.mulAssign(hair.add(at(vec2(across.mul(9), along.mul(0.4))).b.sub(0.5).mul(0.16)).add(1));
      }).ElseIf(is(5), () => {
        c.mulAssign(at(vec2(p.x.add(p.z), p.y).mul(75)).g.sub(0.5).mul(0.3).mul(small).add(1));
      }).ElseIf(is(6), () => {
        // Penas em escama: cada uma escura na raiz e clara na borda.
        const q = vec2(p.x.mul(300), p.y.mul(420).add(p.z.mul(120))).toVar(), row = floor(q.x);
        const f = vec2(fract(q.x), fract(q.y.add(row.mul(0.5))).sub(0.5)).toVar();
        const edge = f.x.sub(f.y.mul(f.y).mul(1.6)).fract();
        c.mulAssign(edge.oneMinus().sub(0.5).mul(0.34).mul(float(1).sub(smoothstep(0.0006, 0.0018, px))).add(1));
      }).ElseIf(of.greaterThan(8.5).and(of.lessThan(11.5)), () => {
        // Madeira: o veio comprido no sentido da peça, os sulcos finos e as manchas do tempo.
        const run = mix(p.x, mix(p.y, p.z, step(10.5, of)), step(9.5, of)).toVar();
        const side = mix(p.y.add(p.z.mul(0.83)), mix(p.x.add(p.z.mul(0.83)), p.x.add(p.y.mul(0.83)), step(10.5, of)), step(9.5, of)).toVar();
        const vein = at(vec2(run.mul(5), side.mul(74))).g.sub(0.5).mul(0.5).add(at(vec2(run.mul(11), side.mul(190))).b.sub(0.5).mul(0.42).mul(small));
        c.mulAssign(vein.add(at(vec2(run.mul(3.1), side.mul(9))).g.sub(0.5).mul(0.26)).add(1));
      }).ElseIf(is(12), () => {
        // Barro: as voltas do torno e a queima desigual.
        c.mulAssign(at(vec2(p.y.mul(150), p.x.add(p.z).mul(6))).g.sub(0.5).mul(0.2).mul(small).add(at(vec2(p.x.add(p.z), p.y).mul(19)).b.sub(0.5).mul(0.3)).add(1));
      }).ElseIf(is(13), () => {
        c.mulAssign(at(vec2(p.x.sub(p.z), p.y.add(p.z)).mul(70)).g.sub(0.5).mul(0.34).mul(small).add(1));
      }).ElseIf(is(14), () => {
        // Casca de fruta: pintas miúdas e um lado mais maduro.
        c.mulAssign(at(vec2(p.x.add(p.z.mul(0.6)), p.y.add(p.z.mul(0.5))).mul(120)).b.sub(0.5).mul(0.2).mul(small).add(at(vec2(p.x.add(p.y), p.z).mul(31)).g.sub(0.5).mul(0.3)).add(1));
      }).ElseIf(is(15), () => {
        // Pedra: grão, manchas largas e o líquen claro no alto.
        const q = vec2(p.x.add(p.y.mul(0.6)), p.z.add(p.y.mul(0.5))).toVar();
        c.mulAssign(at(q.mul(70)).g.sub(0.5).mul(0.4).mul(small).add(at(q.mul(13)).b.sub(0.5).mul(0.5)).add(1));
      }).Else(() => {
        // Palha trançada.
        const q = vec2(atan(p.x, p.z).mul(26), p.y.add(length(p.xz)).mul(900));
        c.mulAssign(q.x.sin().mul(q.y.sin()).mul(0.2).mul(small).add(at(vec2(p.x, p.z).mul(30)).g.sub(0.5).mul(0.25)).add(1));
      });
    });
    return c;
  })();
}

// ---------------------------------------------------------------- casca

/**
 * A casca do tronco de perto (`kits/casca.ts`), por cima da cor dele. `code` é o `glow` do vértice, de -21 para baixo só na árvore da rua. A volta
 * do tronco sai da normal, que serve a tronco torto e a galho; a textura lê com a derivada da normal, sem risco onde o ângulo dá a volta.
 */
export function barkNear(color: N, code: N, noise: THREE.Texture): N {
  if (!streetShaders) return color;
  return Fn(() => {
    const c = vec3(color).toVar(), of = code.negate().sub(20.5).floor().toVar(), n: N = normalGeometry, p: N = positionGeometry;
    const q = n.x.mul(n.x).add(n.z.mul(n.z)).max(1e-3), turn = (d: N) => n.z.mul(d.x).sub(n.x.mul(d.z)).div(q).div(6.28318);
    const gx = vec2(turn(dFdx(n)), dFdx(p.y)).toVar(), gy = vec2(turn(dFdy(n)), dFdy(p.y)).toVar();
    If(of.greaterThanEqual(0), () => {
      const uv = vec2(atan(n.x, n.z).div(6.28318), p.y).toVar();
      const at = (u: number, v: number, off: N = vec2(0)) => (texture(noise, uv.mul(vec2(u, v)).add(off)) as N).grad(gx.mul(vec2(u, v)), gy.mul(vec2(u, v)));
      const is = (i: number) => abs(of.sub(i)).lessThan(0.5);
      const stain = at(1, 2.3).b.sub(0.5).mul(0.34).toVar();
      If(is(0), () => {
        // Sulco: cristas compridas que se juntam e se abrem, com a fenda escura entre elas.
        const h = at(4, 5).g.mul(0.62).add(at(9, 13).g.mul(0.38)).toVar();
        c.mulAssign(mix(float(0.42), float(1.16), smoothstep(0.36, 0.58, h)).add(at(14, 60).b.sub(0.5).mul(0.3)).add(stain));
      }).ElseIf(is(1), () => {
        // Placas: ilhas lisas em volta de um risco fundo.
        const h = abs(at(3, 11).g.sub(0.5)).add(abs(at(6, 19, vec2(0.37)).b.sub(0.5)).mul(0.5)).toVar();
        c.mulAssign(mix(float(0.46), float(1.08), smoothstep(0.015, 0.075, h)).add(at(9, 70).g.sub(0.5).mul(0.34)).add(stain));
      }).ElseIf(is(3), () => {
        c.mulAssign(at(16, 9).g.sub(0.5).mul(0.6).add(stain).add(1));
      }).ElseIf(is(4), () => {
        // Fibra: tiras compridas que se soltam.
        c.mulAssign(mix(float(0.55), float(1.12), smoothstep(0.36, 0.6, at(10, 2.6).g)).add(at(24, 8).b.sub(0.5).mul(0.4)).add(stain));
      }).ElseIf(is(5), () => {
        // Bétula: lenticelas deitadas e as manchas pretas onde caiu um galho.
        const line = smoothstep(0.66, 0.72, at(1, 34).g), scar = smoothstep(0.7, 0.76, at(1, 5, vec2(0.61, 0.2)).b);
        c.mulAssign(stain.mul(0.5).add(1));
        c.assign(mix(c, vec3(0.035, 0.03, 0.026), max(line.mul(0.72), scar.mul(0.9))));
      }).ElseIf(is(6), () => {
        // Plátano: a casca cai em placas e deixa manchas creme, verdes e pardas.
        const a = at(1, 2).b, b = at(1, 2.7, vec2(0.4, 0.7)).b;
        c.assign(mix(c, c.mul(vec3(0.62, 0.66, 0.46)), smoothstep(0.5, 0.56, a)));
        c.assign(mix(c, c.mul(vec3(0.6, 0.5, 0.42)), smoothstep(0.55, 0.61, b)));
        c.mulAssign(at(7, 30).g.sub(0.5).mul(0.2).add(1));
      }).Else(() => {
        // Lisa: pele fina, com risquinhos deitados.
        c.mulAssign(at(3, 48).g.sub(0.5).mul(0.42).add(stain).add(1));
      });
    });
    return c;
  })();
}
