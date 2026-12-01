// Piloto de modelos prontos: converte modelos glTF (.glb e .gltf) e .obj de acervos CC0 em geometria embutida no código.
// O jogo segue sem pasta de arte: o que entra no repositório é só `src/render/kits/modelos.data.ts`, gerado aqui,
// com a posição dos vértices, a cor por vértice (lida da paleta do modelo) e os triângulos. Sem textura e sem
// esqueleto: o modelo vira um kit como os desenhados em código (`color`, `tint`, `glow`, sombreamento por face).
//
// Uso: node scripts/modelos.mjs kenney=<pasta> quaternius=<pasta> fazenda=<pasta> kaykit=<pasta>   (grava src/render/kits/modelos.data.ts)
//      node scripts/modelos.mjs ... --cores    (só lista as cores de cada modelo, por área, para escolher a primária)
// Cada acervo é uma pasta fora do repositório (`ACERVOS`, abaixo, diz o que cada uma contém e de onde vem). Os arquivos
// de origem NÃO vão para o repositório; o gerado guarda o nome e o sha256 de cada um, para se saber de onde veio e
// refazer igual. Lê .glb e .gltf com o .bin ao lado (cor de material ou paleta em PNG ao lado) e .obj com .mtl (cor `Kd` do material).
//
// Formato de cada modelo (base64 de um binário, little-endian):
//   u16 vértices, u16 triângulos, f32×3 mínimo da caixa, f32×3 tamanho da caixa,
//   vértices × (u16×3 posição na caixa), vértices × (u8×3 cor sRGB + u8 papel), triângulos × 3 índices (u8 até 256 vértices, senão u16).
// Papel 0 = cor fixa. Papel 1 = cor primária: a cor guardada é só o tom (200 = igual à primária), e quem monta o kit
// decide se a primária vem do tema ou da cor da instância (`modeloGeometry` em src/render/kits/modelos.ts).
// Papel 2 = cor fixa que acende à noite (o atributo `glow` do kit, como as janelas das casas).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/** Os acervos de origem: todos CC0 1.0 (domínio público, sem crédito obrigatório). O nome é o prefixo de `src` em `MODELOS`. */
const ACERVOS = {
  kenney: { nome: 'Kenney', url: 'https://kenney.nl', pasta: 'a pasta `3d/` do acervo, um kit por subpasta (`watercraft/boat-row-small.glb`, paleta em `watercraft/Textures/colormap.png`)' },
  quaternius: { nome: 'Quaternius', url: 'https://quaternius.com', pasta: 'os pacotes em .glb, um por subpasta (`ships_pack/Boat.glb`, `nature_pack/CommonTree_1.glb`)' },
  fazenda: { nome: 'Quaternius, Farm Buildings Pack', url: 'https://quaternius.com/packs/farmbuildings.html', pasta: 'a pasta `OBJ/` do pacote (`Barn.obj` e `Barn.mtl`)' },
  kaykit: { nome: 'KayKit', url: 'https://kaylousberg.com', pasta: 'a pasta `Assets/gltf/` do Medieval Hexagon Pack (`decoration/props/wheelbarrow.gltf`, com o .bin e a paleta `hexagons_medieval.png` ao lado)' },
};

/**
 * Os modelos do piloto. `src` = acervo:arquivo; `size` = maior medida no plano do chão, em unidades do jogo (a peça tem raio 1);
 * `turn` = giro em graus para a frente ficar no +x (frente dos bichos e proa dos barcos no jogo);
 * `primary` = cor de origem que vira a primária ('#rrggbb'), 'auto' (a de maior área) ou nada (todas fixas);
 * `cells` = simplifica juntando os vértices numa grade de tantas células na maior medida (os pacotes do Quaternius têm
 * 1 a 4 mil triângulos por modelo; o kit mais pesado desenhado em código tem 768); `max` = teto de triângulos do modelo;
 * `far` = as células da versão leve de longe (`MODELOS_LONGE`), que o jogo troca com o zoom aberto como faz com as árvores;
 * `tilt` = inclinação em graus antes de pôr o pé no chão (a escada de mão sai encostada, não a prumo);
 * `glow` = cores de origem que acendem à noite, como as janelas (a chama do lampião).
 */
const MODELOS = {
  // A ordem é a da galeria (`?modelos&gallery=modelo:`, 4 por fila): os altos atrás, os miúdos na frente.
  // Quaternius: Ultimate Nature Pack (`nature_pack`), Ships Pack (`ships_pack`) e Farm Buildings Pack (`fazenda`).
  // Kenney: Survival Kit, Nature Kit e Cube Pets.
  arvore: { src: 'quaternius:nature_pack/CommonTree_1.glb', size: 0.22, turn: 0, cells: 12, far: 6 },
  salgueiro: { src: 'quaternius:nature_pack/Willow_3.glb', size: 0.2, turn: 0, cells: 12, far: 6 },
  pinheiro: { src: 'kenney:nature/tree_pineTallA_detailed.glb', size: 0.075, turn: 0, primary: 'auto' },
  silo: { src: 'fazenda:Silo.obj', size: 0.06, turn: 0, cells: 12, far: 6 },
  celeiro: { src: 'fazenda:Barn.obj', size: 0.13, turn: 0, cells: 28, max: 1700, far: 8 },
  veleiro: { src: 'quaternius:ships_pack/BoatWSail.glb', size: 0.12, turn: 90, primary: '#bcb092', max: 1100 },
  galinheiro: { src: 'fazenda:ChickenCoop.obj', size: 0.07, turn: 0, cells: 16, far: 6 },
  poco: { src: 'fazenda:Well.obj', size: 0.06, turn: 0, cells: 16, max: 1000, far: 8 },
  bote: { src: 'quaternius:ships_pack/Boat.glb', size: 0.1, turn: 90, primary: 'auto' },
  barraca: { src: 'kenney:survival/tent-canvas.glb', size: 0.085, turn: 0, primary: 'auto' },
  tronco: { src: 'quaternius:nature_pack/WoodLog.glb', size: 0.09, turn: 0, far: 6 },
  pedra: { src: 'quaternius:nature_pack/Rock_Moss_5.glb', size: 0.05, turn: 0 },
  toco: { src: 'quaternius:nature_pack/TreeStump.glb', size: 0.045, turn: 0 },
  fogueira: { src: 'kenney:survival/campfire-pit.glb', size: 0.04, turn: 0 },
  placa: { src: 'kenney:survival/signpost.glb', size: 0.03, turn: 0 },
  porco: { src: 'kenney:cube-pets/animal-pig.glb', size: 0.04, turn: 90, primary: 'auto' },
  // Enfeites pedidos pela frente dos detalhes vivos (`Theme.details`), até ~250 triângulos cada e sem versão de longe:
  // lá eles entram juntos numa malha por região, escondida com o zoom aberto. Kenney (Holiday, Fantasy Town, Nature
  // e Survival Kit) e KayKit (Medieval Hexagon Pack).
  lampiao: { src: 'kenney:holiday/lantern.glb', size: 0.016, turn: 0, glow: ['#ff9c35', '#ffd263'] },
  escada: { src: 'kaykit:decoration/props/ladder.gltf', size: 0.024, turn: 0, tilt: 12 },
  carroca: { src: 'kenney:fantasy-town/cart.glb', size: 0.07, turn: 0, cells: 12 },
  fonte: { src: 'kenney:fantasy-town/fountain-round.glb', size: 0.07, turn: 0, cells: 10, max: 280 },
  carrinho: { src: 'kaykit:decoration/props/wheelbarrow.gltf', size: 0.04, turn: 0, cells: 10 },
  banco: { src: 'kenney:holiday/bench.glb', size: 0.045, turn: 0 },
  canoa: { src: 'kenney:nature/canoe.glb', size: 0.08, turn: 0, primary: 'auto' },
  caixote: { src: 'kenney:survival/box.glb', size: 0.03, turn: 0 },
  cogumelos: { src: 'kenney:nature/mushroom_redGroup.glb', size: 0.025, turn: 0, primary: '#f19398' },
  balde: { src: 'kenney:survival/bucket.glb', size: 0.018, turn: 0 },
};

const MAX_TRIS = 800;
// `--cores` só lista (cores e contagens), sem cobrar o teto: é como se escolhe o `cells` de um modelo pesado.
const LISTING = process.argv.includes('--cores');
const OUT = new URL('../src/render/kits/modelos.data.ts', import.meta.url);

// ---------------------------------------------------------------- leitura

/** PNG de 8 bits sem entrelaçamento (RGB, RGBA, paleta ou cinza): devolve `{ w, h, rgb(x, y) }`. Basta para as paletas dos kits. */
function readPng(file) {
  const b = fs.readFileSync(file);
  let o = 8, w = 0, h = 0, type = 0, plte = null;
  const idat = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), tag = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len);
    if (tag === 'IHDR') {
      w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9];
      if (d[8] !== 8 || d[12] !== 0) throw new Error(`${file}: PNG fora do formato esperado (8 bits, sem entrelaçamento)`);
    } else if (tag === 'PLTE') plte = d;
    else if (tag === 'IDAT') idat.push(d);
    o += 12 + len;
  }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  const raw = zlib.inflateSync(Buffer.concat(idat)), row = w * ch, px = Buffer.alloc(h * row);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const a = x >= ch ? px[y * row + x - ch] : 0, up = y ? px[(y - 1) * row + x] : 0, ul = y && x >= ch ? px[(y - 1) * row + x - ch] : 0;
      const p = a + up - ul, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - ul);
      const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? up : f === 3 ? (a + up) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? up : ul;
      px[y * row + x] = (raw[y * (row + 1) + 1 + x] + pred) & 255;
    }
  }
  const rgb = (x, y) => {
    const i = y * row + x * ch;
    if (type === 3) return [plte[px[i] * 3], plte[px[i] * 3 + 1], plte[px[i] * 3 + 2]];
    if (type === 0 || type === 4) return [px[i], px[i], px[i]];
    return [px[i], px[i + 1], px[i + 2]];
  };
  return { w, h, rgb };
}

function readGlb(file) {
  const b = fs.readFileSync(file);
  if (file.endsWith('.gltf')) {
    // glTF em texto: os dados ficam num .bin ao lado (um só, como nos pacotes do KayKit). O sha256 cobre os dois arquivos.
    const json = JSON.parse(b.toString('utf8'));
    if (json.buffers.length !== 1 || !json.buffers[0].uri || json.buffers[0].uri.startsWith('data:')) throw new Error(`${file}: esperava um .bin ao lado`);
    const bin = fs.readFileSync(path.join(path.dirname(file), decodeURIComponent(json.buffers[0].uri)));
    return { json, bin, sha: createHash('sha256').update(b).update(bin).digest('hex') };
  }
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: não é um .glb`);
  let o = 12, json = null, bin = null;
  while (o < b.length) {
    const len = b.readUInt32LE(o), type = b.readUInt32LE(o + 4), d = b.subarray(o + 8, o + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(d.toString('utf8'));
    else if (type === 0x004e4942) bin = d;
    o += 8 + len;
  }
  return { json, bin, sha: createHash('sha256').update(b).digest('hex') };
}

const COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const READ = { 5120: ['readInt8', 1], 5121: ['readUInt8', 1], 5122: ['readInt16LE', 2], 5123: ['readUInt16LE', 2], 5125: ['readUInt32LE', 4], 5126: ['readFloatLE', 4] };
const NORM = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

function accessor({ json, bin }, i) {
  const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = COMPS[a.type], [fn, size] = READ[a.componentType];
  const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = v.byteStride || size * n;
  const out = new Float64Array(a.count * n);
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = bin[fn](start + k * stride + c * size) / (a.normalized ? NORM[a.componentType] : 1);
  return out;
}

// Matrizes 4×4 em ordem de coluna, como no glTF.
const mul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
function local(n) {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [sx, sy, sz] = n.scale ?? [1, 1, 1], [tx, ty, tz] = n.translation ?? [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}
const det3 = (m) => m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const lum = ([r, g, b]) => 0.2126 * toLinear(r / 255) + 0.7152 * toLinear(g / 255) + 0.0722 * toLinear(b / 255);

/** Triângulos soltos do modelo no espaço da cena: `[{ p: [[x,y,z]×3], c: [[r,g,b]×3] }]`, com a cor de cada vértice em sRGB de 8 bits. */
function trianglesGlb(file) {
  const glb = readGlb(file), { json } = glb, dir = path.dirname(file), pngs = new Map(), out = [];
  const texture = (mat) => {
    const t = mat?.pbrMetallicRoughness?.baseColorTexture;
    if (!t) return null;
    const uri = json.images[json.textures[t.index].source].uri;
    if (!uri) throw new Error(`${file}: textura embutida não é lida aqui`);
    const p = path.join(dir, decodeURIComponent(uri));
    if (!pngs.has(p)) pngs.set(p, readPng(p));
    const tr = t.extensions?.KHR_texture_transform;
    return { png: pngs.get(p), off: tr?.offset ?? [0, 0], scale: tr?.scale ?? [1, 1], rot: tr?.rotation ?? 0 };
  };
  const visit = (i, parent) => {
    const n = json.nodes[i], m = mul(parent, local(n)), flip = det3(m) < 0;
    for (const prim of n.mesh === undefined ? [] : json.meshes[n.mesh].primitives) {
      if ((prim.mode ?? 4) !== 4) continue;
      const pos = accessor(glb, prim.attributes.POSITION), uv = prim.attributes.TEXCOORD_0 === undefined ? null : accessor(glb, prim.attributes.TEXCOORD_0);
      const idx = prim.indices === undefined ? Float64Array.from({ length: pos.length / 3 }, (_, k) => k) : accessor(glb, prim.indices);
      const mat = prim.material === undefined ? null : json.materials[prim.material], tex = texture(mat);
      const f = mat?.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1];
      const color = (k) => {
        let lin = [f[0], f[1], f[2]];
        if (tex && uv) {
          // Paleta: leitura sem filtro, com repetição (os UV dos kits passam de 1) e a origem no canto de cima.
          const c = Math.cos(tex.rot), s = Math.sin(tex.rot), u0 = uv[k * 2] * tex.scale[0], v0 = uv[k * 2 + 1] * tex.scale[1];
          const u = c * u0 + s * v0 + tex.off[0], v = -s * u0 + c * v0 + tex.off[1];
          const x = Math.min(tex.png.w - 1, Math.floor((u - Math.floor(u)) * tex.png.w)), y = Math.min(tex.png.h - 1, Math.floor((v - Math.floor(v)) * tex.png.h));
          lin = tex.png.rgb(x, y).map((t, j) => toLinear(t / 255) * f[j]);
        }
        return lin.map((t) => Math.round(Math.min(1, Math.max(0, toSrgb(t))) * 255));
      };
      const at = (k) => {
        const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2];
        return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
      };
      for (let t = 0; t + 2 < idx.length; t += 3) {
        const ks = flip ? [idx[t], idx[t + 2], idx[t + 1]] : [idx[t], idx[t + 1], idx[t + 2]];
        out.push({ p: ks.map(at), c: ks.map(color) });
      }
    }
    for (const c of n.children ?? []) visit(c, m);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const r of json.scenes[json.scene ?? 0].nodes) visit(r, I);
  return { tris: out, sha: glb.sha };
}

/** .obj com .mtl: polígonos em leque, cor `Kd` do material (linear, como o Blender grava) em sRGB de 8 bits. */
function trianglesObj(file) {
  const raw = fs.readFileSync(file), dir = path.dirname(file), v = [], out = [], mats = new Map();
  let cur = [200, 200, 200];
  for (const line of raw.toString('utf8').split('\n')) {
    const [k, ...a] = line.trim().split(/\s+/);
    if (k === 'mtllib') {
      let name = null;
      for (const l of fs.readFileSync(path.join(dir, a.join(' ')), 'utf8').split('\n')) {
        const [mk, ...ma] = l.trim().split(/\s+/);
        if (mk === 'newmtl') name = ma.join(' ');
        else if (mk === 'Kd' && name) mats.set(name, ma.map((t) => Math.round(Math.min(1, Math.max(0, toSrgb(Number(t)))) * 255)));
      }
    } else if (k === 'v') v.push(a.slice(0, 3).map(Number));
    else if (k === 'usemtl') cur = mats.get(a.join(' ')) ?? [200, 200, 200];
    else if (k === 'f') {
      const ix = a.map((t) => { const i = parseInt(t, 10); return i < 0 ? v.length + i : i - 1; });
      for (let i = 1; i + 1 < ix.length; i++) out.push({ p: [v[ix[0]], v[ix[i]], v[ix[i + 1]]], c: [cur, cur, cur] });
    }
  }
  return { tris: out, sha: createHash('sha256').update(raw).digest('hex') };
}

// ---------------------------------------------------------------- conversão

const triangles = (file) => (file.endsWith('.obj') ? trianglesObj(file) : trianglesGlb(file));

const area = ({ p: [a, b, c] }) => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
};
const hex = (c) => '#' + c.map((t) => t.toString(16).padStart(2, '0')).join('');
const unhex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Cores do modelo por área (a do triângulo repartida pelos 3 vértices), da maior para a menor. */
function palette(tris) {
  const by = new Map();
  for (const t of tris) for (const c of t.c) by.set(hex(c), (by.get(hex(c)) ?? 0) + area(t) / 3);
  return [...by].sort((a, b) => b[1] - a[1]);
}

/**
 * Simplificação por grade: os vértices que caem na mesma célula viram um só (a média deles) e os triângulos que
 * perdem um canto somem. Tosca, mas previsível e sem dependência; serve para tirar ripas e chanfros que a esta escala
 * não se veem. A cor de cada triângulo fica.
 */
function simplify(tris, cells) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t.p) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  const step = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / cells, sum = new Map();
  const cell = (p) => p.map((v, k) => Math.floor((v - lo[k]) / step + 1e-6)).join(',');
  for (const t of tris) for (const p of t.p) {
    const s = sum.get(cell(p)) ?? [0, 0, 0, 0];
    sum.set(cell(p), [s[0] + p[0], s[1] + p[1], s[2] + p[2], s[3] + 1]);
  }
  const out = [], seen = new Set();
  for (const t of tris) {
    const ks = t.p.map(cell);
    if (ks[0] === ks[1] || ks[1] === ks[2] || ks[0] === ks[2]) continue;
    // O mesmo triângulo (nas duas faces) aparece várias vezes depois da junção: fica um por cor.
    const key = [...ks].sort().join('|') + '|' + hex(t.c[0]);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ p: ks.map((k) => { const s = sum.get(k); return [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; }), c: t.c });
  }
  return out;
}

function convert(id, spec, roots, cells = spec.cells) {
  const [lib, rel] = spec.src.split(':');
  if (!roots[lib]) throw new Error(`${id}: falta a pasta do acervo "${lib}" (passe ${lib}=<pasta>)`);
  const { tris: all, sha } = triangles(path.join(roots[lib], rel));
  const full = all.filter((t) => area(t) > 1e-10);
  const tris = cells ? simplify(full, cells).filter((t) => area(t) > 1e-10) : full;
  // Inclinação (em torno de x), giro em torno de y, centro no plano, pé no chão e escala pela maior medida no plano.
  if (spec.tilt) {
    const b = (spec.tilt * Math.PI) / 180, cb = Math.cos(b), sb = Math.sin(b);
    for (const t of tris) t.p = t.p.map(([x, y, z]) => [x, y * cb - z * sb, y * sb + z * cb]);
  }
  const a = ((spec.turn ?? 0) * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a);
  for (const t of tris) t.p = t.p.map(([x, y, z]) => [x * co + z * si, y, -x * si + z * co]);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t.p) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  const s = spec.size / Math.max(hi[0] - lo[0], hi[2] - lo[2]), cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2;
  for (const t of tris) t.p = t.p.map(([x, y, z]) => [(x - cx) * s, (y - lo[1]) * s, (z - cz) * s]);
  const min = [((lo[0] - hi[0]) / 2) * s, 0, ((lo[2] - hi[2]) / 2) * s], span = [(hi[0] - lo[0]) * s, (hi[1] - lo[1]) * s, (hi[2] - lo[2]) * s].map((v) => Math.max(v, 1e-6));

  // Cor primária: os vértices perto dela guardam só o tom (200 = igual), para o tema ou a instância darem a cor.
  const pal = palette(tris);
  const prim = spec.primary === 'auto' ? unhex(pal[0][0]) : spec.primary ? unhex(spec.primary) : null;
  const glow = (spec.glow ?? []).map(unhex);
  const tone = (c) => {
    const v = Math.round(Math.min(255, (200 * lum(c)) / Math.max(lum(prim), 1e-4)));
    return [v, v, v, 1];
  };

  // Solda os vértices iguais em posição (já nos 16 bits), cor e papel.
  const verts = new Map(), vlist = [], idx = [];
  for (const t of tris) {
    for (let k = 0; k < 3; k++) {
      const q = t.p[k].map((v, j) => Math.round(((v - min[j]) / span[j]) * 65535));
      const c = prim && near(t.c[k], prim) < 40 ? tone(t.c[k]) : [...t.c[k], glow.some((g) => near(t.c[k], g) < 40) ? 2 : 0];
      const key = q.join(',') + '|' + c.join(',');
      if (!verts.has(key)) { verts.set(key, vlist.length); vlist.push({ q, c }); }
      idx.push(verts.get(key));
    }
  }
  const nv = vlist.length, nt = idx.length / 3;
  if (nv > 65535) throw new Error(`${id}: vértices demais (${nv})`);
  if (nt > (spec.max ?? MAX_TRIS) && !LISTING) throw new Error(`${id}: ${nt} triângulos, acima do teto de ${spec.max ?? MAX_TRIS} (o kit mais pesado do jogo tem 768)`);
  const wide = nv > 256, buf = Buffer.alloc(28 + nv * 10 + idx.length * (wide ? 2 : 1));
  buf.writeUInt16LE(nv, 0); buf.writeUInt16LE(nt, 2);
  for (let k = 0; k < 3; k++) { buf.writeFloatLE(min[k], 4 + k * 4); buf.writeFloatLE(span[k], 16 + k * 4); }
  vlist.forEach((v, i) => {
    for (let k = 0; k < 3; k++) buf.writeUInt16LE(v.q[k], 28 + i * 6 + k * 2);
    for (let k = 0; k < 4; k++) buf[28 + nv * 6 + i * 4 + k] = v.c[k];
  });
  idx.forEach((v, i) => (wide ? buf.writeUInt16LE(v, 28 + nv * 10 + i * 2) : (buf[28 + nv * 10 + i] = v)));
  return { id, src: spec.src, sha, nv, nt, from: full.length, span, primary: prim ? hex(prim) : null, pal, data: buf.toString('base64'), gz: zlib.gzipSync(buf, { level: 9 }).length };
}

// ---------------------------------------------------------------- saída

const args = process.argv.slice(2), flag = args.find((a) => a.startsWith('--')), roots = {};
for (const a of args) {
  const m = /^(\w+)=(.+)$/.exec(a);
  if (m && Object.hasOwn(ACERVOS, m[1]) && fs.existsSync(m[2])) roots[m[1]] = m[2];
}
if (!Object.keys(roots).length) {
  console.error('Uso: node scripts/modelos.mjs ' + Object.keys(ACERVOS).map((k) => `${k}=<pasta>`).join(' ') + ' [--cores]');
  for (const [k, a] of Object.entries(ACERVOS)) console.error(`  ${k}: ${a.nome} (${a.url}), ${a.pasta}`);
  process.exit(2);
}
const done = Object.entries(MODELOS).map(([id, spec]) => convert(id, spec, roots));
const far = Object.entries(MODELOS).filter(([, spec]) => spec.far).map(([id, spec]) => convert(id, spec, roots, spec.far));
for (const m of done) {
  console.log(`${m.id.padEnd(10)} ${String(m.nt).padStart(4)} triângulos${m.from !== m.nt ? ` (de ${m.from})` : ''} ${String(m.nv).padStart(4)} vértices ${(m.data.length / 1024).toFixed(1).padStart(5)} KB (gzip ${(m.gz / 1024).toFixed(1)}) altura ${m.span[1].toFixed(3)} primária ${m.primary ?? '-'}  ${m.src}`);
  if (flag === '--cores') console.log('   ' + m.pal.slice(0, 8).map(([c, a]) => `${c} ${((a / m.pal.reduce((s, x) => s + x[1], 0)) * 100).toFixed(0)}%`).join('  '));
}
console.log('de longe: ' + far.map((m) => `${m.id} ${m.nt}`).join(', '));
console.log(`total: ${done.reduce((s, m) => s + m.nt, 0)} triângulos, ${([...done, ...far].reduce((s, m) => s + m.data.length, 0) / 1024).toFixed(1)} KB no código (gzip ${([...done, ...far].reduce((s, m) => s + m.gz, 0) / 1024).toFixed(1)} KB)`);
if (flag === '--cores') process.exit(0);

const lines = [
  '// GERADO por scripts/modelos.mjs: não edite à mão. Para mudar um modelo, mude a lista `MODELOS` do script e rode de novo.',
  '// Origem: acervos de ' + [...new Set(Object.values(ACERVOS).map((a) => a.nome.split(',')[0]))].map((n) => `${n} (${Object.values(ACERVOS).find((a) => a.nome.startsWith(n)).url.split('/').slice(0, 3).join('/')})`).join(', ').replace(/, ([^,]*)$/, ' e $1') + ', todos sob Creative Commons Zero (CC0 1.0): uso livre, sem crédito obrigatório.',
  '// Cada linha traz o acervo, o arquivo de origem e o sha256 dele; os arquivos de origem não ficam no repositório.',
  '// Formato do binário (base64): ver o cabeçalho de scripts/modelos.mjs.',
  'export const MODELOS = {',
  ...done.flatMap((m) => [`  // ${m.src} · sha256 ${m.sha} · ${m.nt} triângulos${m.from !== m.nt ? ` (simplificado de ${m.from})` : ''}`, `  ${m.id}: '${m.data}',`]),
  '} as const;',
  '',
  'export type ModeloId = keyof typeof MODELOS;',
  '',
  '/** Versão leve de longe dos modelos pesados (mesmo formato), trocada com o zoom aberto. */',
  'export const MODELOS_LONGE: Partial<Record<ModeloId, string>> = {',
  ...far.flatMap((m) => [`  // ${m.nt} triângulos`, `  ${m.id}: '${m.data}',`]),
  '};',
  '',
  '/** A cor primária de origem de cada modelo que tem uma (a que o tema ou a instância substituem). */',
  `export const PRIMARIAS: Partial<Record<ModeloId, string>> = { ${done.filter((m) => m.primary).map((m) => `${m.id}: '${m.primary}'`).join(', ')} };`,
  '',
];
fs.writeFileSync(OUT, lines.join('\n'));
console.log(`gravado: ${path.relative(process.cwd(), OUT.pathname)}`);
