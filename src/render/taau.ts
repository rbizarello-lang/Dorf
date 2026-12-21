import type * as THREE from 'three/webgpu';
import { Fn, clamp, exp, float, ivec2, luminance, max, min, mix, select, smoothstep, texture, uv, vec2, vec4 } from 'three/tsl';
import TAAUNode from 'three/addons/tsl/display/TAAUNode.js';
// @ts-expect-error o three não publica os tipos deste módulo
import { clipAABB, sampleCurrentDepth, samplePreviousDepth } from 'three/addons/tsl/utils/TAAUtils.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** Quadros que a média guarda com a imagem parada e com ela em movimento (em confiança somada, ver `resolve`). */
const HOLD_STILL = 18;
const HOLD_MOVING = 7;

/**
 * Reconstrução temporal da Alta em telas grandes. O alvo, os desvios da câmera e a reprojeção são os do `TAAUNode` do three; a
 * conta que junta os quadros é outra. A de lá pesa as 9 amostras vizinhas numa gaussiana do tamanho do pixel da CENA e as mistura
 * com peso fixo: a imagem parada converge para a cena borrada (perdia 80% do detalhe do TRAA até na escala 1, e o traço de tinta
 * sumia). Aqui a gaussiana tem o tamanho do pixel da TELA e a amostra entra com a confiança dela (perto do centro do pixel vale 1,
 * longe quase nada), somada no alfa da história: a média é a reconstrução de verdade, e converge em poucos quadros depois de um corte.
 */
class SharpTAAU extends TAAUNode {
  static get type() {
    return 'SharpTAAU';
  }

  setup(builder: N): N {
    const self = this as N;
    const out = (TAAUNode.prototype as N).setup.call(this, builder);
    const historyTex: N = texture(self._historyRenderTarget.textures[0]);
    const beauty: N = self.beautyNode;

    /** História em Catmull-Rom (5 leituras): com a câmera andando, a bilinear amolece um pouco a cada quadro. */
    const history = (at: N, size: N) => {
      const p = at.mul(size), c = p.sub(0.5).floor().add(0.5).toConst(), f = p.sub(c).toConst();
      const w0 = f.mul(f.mul(f.mul(-0.5).add(1)).sub(0.5)).toConst();
      const w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1).toConst();
      const w2 = f.mul(f.mul(f.mul(-1.5).add(2)).add(0.5)).toConst();
      const w3 = f.mul(f).mul(f.mul(0.5).sub(0.5)).toConst();
      const w12 = w1.add(w2).toConst();
      const t0 = c.sub(1).div(size).toConst(), t3 = c.add(2).div(size).toConst(), t12 = c.add(w2.div(w12)).div(size).toConst();
      const taps: [N, N][] = [
        [vec2(t12.x, t0.y), w12.x.mul(w0.y)],
        [vec2(t0.x, t12.y), w0.x.mul(w12.y)],
        [t12, w12.x.mul(w12.y)],
        [vec2(t3.x, t12.y), w3.x.mul(w12.y)],
        [vec2(t12.x, t3.y), w12.x.mul(w3.y)],
      ];
      let sum: N = vec4(0), weight: N = float(0);
      for (const [q, w] of taps) (sum = sum.add(historyTex.sample(q).mul(w))), (weight = weight.add(w));
      return sum.div(weight).max(0);
    };

    const resolve = Fn(() => {
      const at = uv();
      const inSize = vec2(beauty.size()).toConst();
      const outSize = vec2(historyTex.size()).toConst();
      const ratio = outSize.div(inSize).toConst();
      const pIn: N = at.mul(inSize).toConst();
      // A amostra do texel (m, n) foi desenhada em m + 0,5 + desvio.
      const nearF: N = pIn.sub(vec2(0.5).add(self._jitterOffset)).round().toConst();

      const depth: N = sampleCurrentDepth(self.depthNode, nearF, self._cameraNearFar);
      const closest = depth.get('closestDepth');
      const offset = self.velocityNode.load(depth.get('closestPositionTexel')).xy.mul(vec2(0.5, -0.5));
      const from = at.sub(offset).toConst();
      const before = samplePreviousDepth(self._previousDepthNode, from, self._previousCameraProjectionMatrixInverse, self._previousCameraWorldMatrix, self._cameraWorldMatrixInverse, self._cameraNearFar, self.camera);
      const inside = from.greaterThanEqual(0).all().and(from.lessThanEqual(1).all());
      const isEdge = depth.get('farthestDepth').sub(closest).greaterThan(self.edgeDepthDiff);
      const valid = inside.and(isEdge.or(closest.sub(before).greaterThan(self.depthThreshold).not()));

      const sharpSum: N = vec4(0).toVar(), sharpW: N = float(0).toVar(), wideSum: N = vec4(0).toVar(), wideW: N = float(0).toVar();
      const m1: N = vec4(0).toVar(), m2: N = vec4(0).toVar(), lo: N = vec4(1e4).toVar(), hi: N = vec4(0).toVar();
      for (let y = -1; y <= 1; y++) {
        for (let x = -1; x <= 1; x++) {
          // Na beira da tela o vizinho de fora é a própria beira: lido como preto, ele deixava um fio escuro de um pixel.
          const tap: N = clamp(nearF.add(vec2(x, y)), vec2(0), inSize.sub(1)).toConst();
          const d = pIn.sub(vec2(tap).add(vec2(0.5).add(self._jitterOffset))).toConst();
          const c = beauty.load(ivec2(tap)).max(0).toConst();
          const dOut = d.mul(ratio).toConst();
          const ws = exp(dOut.dot(dOut).mul(-2.2)).toConst(), ww = exp(d.dot(d).mul(-2.29)).toConst();
          sharpSum.addAssign(c.mul(ws));
          sharpW.addAssign(ws);
          wideSum.addAssign(c.mul(ww));
          wideW.addAssign(ww);
          m1.addAssign(c);
          m2.addAssign(c.mul(c));
          lo.assign(min(lo, c));
          hi.assign(max(hi, c));
        }
      }
      const now = sharpSum.div(sharpW.max(1e-5)).toConst();
      const trust = sharpW.min(1).toConst();
      const wide = wideSum.div(wideW.max(1e-5)).toConst();

      // Parado, a história só é cortada pelo mínimo e o máximo da vizinhança (guarda o traço fino que este quadro não acertou);
      // em movimento, pela variância, que não deixa rastro.
      const moving = smoothstep(0.05, 1.5, offset.mul(outSize).length()).toConst();
      const mean = m1.div(9).toConst();
      const dev = m2.div(9).sub(mean.mul(mean)).max(0).sqrt().toConst();
      const past = history(from, outSize).toConst();
      const held = clipAABB(mean, past, mix(min(lo, mean.sub(dev)), mean.sub(dev), moving), mix(max(hi, mean.add(dev)), mean.add(dev), moving)).toConst();
      const hold = min(historyTex.sample(from).a, mix(float(HOLD_STILL), float(HOLD_MOVING), moving)).toConst();

      // Pesos pela luminância: um brilho isolado (água, bloom) não pisca.
      const kNow = trust.div(luminance(now.rgb).add(1)).toConst(), kPast = hold.div(luminance(held.rgb).add(1)).toConst();
      const blend = now.rgb.mul(kNow).add(held.rgb.mul(kPast)).div(kNow.add(kPast).max(1e-5));
      return select(valid, vec4(blend, hold.add(trust)), vec4(wide.rgb, 0.3));
    });

    self._resolveMaterial.colorNode = resolve();
    self._resolveMaterial.outputNode = null;
    return out;
  }
}

/** `beauty` e a profundidade no tamanho da cena; a saída, no do quadro. O alfa da saída é a confiança acumulada, não opacidade. */
export const sharpTaau = (beauty: N, depth: N, velocity: N, camera: THREE.Camera): TAAUNode => new SharpTAAU(beauty, depth, velocity, camera);
