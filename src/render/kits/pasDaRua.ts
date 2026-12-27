import * as THREE from 'three/webgpu';

/**
 * As pás do moinho de perto, no passeio: a verga que afina, a grade de ripas, o pano esticado na frente dela e a tábua que corta o vento. A
 * silhueta e o eixo são os de `sailsGeometry` (o mapa); as cores saem dele, a primeira a da madeira e a mais clara a do pano. Em fatias: uma pá por vez.
 */
export function* pasDaRua(map: THREE.BufferGeometry): Generator<void, THREE.BufferGeometry> {
  const at = map.attributes.color, C = (i: number) => new THREE.Color().fromBufferAttribute(at, i), wood = C(0);
  let sail = wood;
  for (let i = 0; i < at.count; i++) if (at.getX(i) > sail.r) sail = C(i);
  const pos: number[] = [], col: number[] = [], P = new THREE.Vector3();
  const put = (g: THREE.BufferGeometry, turn: number, tone: (x: number, y: number, z: number) => THREE.Color) => {
    const flat = g.index ? g.toNonIndexed() : g, p = flat.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const c = tone(p.getX(i), p.getY(i), p.getZ(i));
      P.fromBufferAttribute(p, i).applyAxisAngle(new THREE.Vector3(0, 0, 1), turn);
      pos.push(P.x, P.y, P.z), col.push(c.r, c.g, c.b);
    }
  };
  const tint = new THREE.Color(), paint = (c: THREE.Color, k: number) => () => tint.copy(c).multiplyScalar(k);
  const bar = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  // O cubo do eixo, com a cinta de ferro.
  put(new THREE.CylinderGeometry(0.0105, 0.012, 0.028, 12).rotateX(Math.PI / 2), 0, paint(wood, 1));
  put(new THREE.CylinderGeometry(0.0112, 0.0112, 0.004, 12).rotateX(Math.PI / 2).translate(0, 0, 0.0075), 0, paint(wood, 0.55));
  const FOOT = 0.05, TIP = 0.16, X0 = 0.005, X1 = 0.039, ROWS = 11;
  for (let n = 0; n < 4; n++) {
    yield;
    const a = (n * Math.PI) / 2, arm = bar(-0.004, 0.004, 0.004, 0.162, -0.0035, 0.003), v = arm.attributes.position;
    for (let i = 0; i < v.count; i++) if (v.getY(i) > 0.1) v.setX(i, v.getX(i) * 0.55), v.setZ(i, v.getZ(i) * 0.6);
    put(arm, a, (_x, y) => tint.copy(wood).multiplyScalar(0.8 + y * 2));
    // A tábua do vento, do outro lado da verga.
    put(bar(-0.0092, -0.0034, FOOT, TIP - 0.004, -0.001, 0.0002), a, paint(wood, 1.35));
    for (let r = 0; r <= ROWS; r++) {
      const y = FOOT + ((TIP - FOOT - 0.0012) * r) / ROWS;
      put(bar(-0.0085, X1, y, y + 0.0012, -0.0014, 0), a, paint(wood, 1.15));
    }
    for (const x of [0.0155, 0.027, X1 - 0.0012]) put(bar(x, x + 0.0012, FOOT, TIP, -0.0024, -0.0012), a, paint(wood, 1));
    // O pano enche entre as ripas e escurece onde encosta nelas.
    const cloth = new THREE.PlaneGeometry(X1 - X0, TIP - FOOT, 6, ROWS * 2).translate((X0 + X1) / 2, (FOOT + TIP) / 2, 0), c = cloth.attributes.position;
    const belly = (x: number, y: number) => Math.sin((Math.PI * (x - X0)) / (X1 - X0)) * (0.6 + 0.4 * Math.abs(Math.sin((Math.PI * ROWS * (y - FOOT)) / (TIP - FOOT))));
    for (let i = 0; i < c.count; i++) c.setZ(i, 0.0014 + 0.0034 * belly(c.getX(i), c.getY(i)));
    put(cloth, a, (_x, _y, z) => tint.copy(sail).multiplyScalar(0.72 + 85 * (z - 0.0014)));
    const back = cloth.clone(), ix = back.index!;
    for (let i = 0; i < ix.count; i += 3) {
      const t = ix.getX(i);
      ix.setX(i, ix.getX(i + 1)), ix.setX(i + 1, t);
    }
    put(back.translate(0, 0, -0.0004), a, paint(sail, 0.7));
    // A corda da beira.
    for (const [x0, x1, y0, y1] of [[X0, X1, FOOT, FOOT + 0.0011], [X0, X1, TIP - 0.0011, TIP], [X0, X0 + 0.0011, FOOT, TIP], [X1 - 0.0011, X1, FOOT, TIP]]) put(bar(x0, x1, y0, y1, 0.0008, 0.0026), a, paint(sail, 0.6));
  }
  yield;
  const g = new THREE.BufferGeometry(), count = pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  for (const k of ['tint', 'glow']) g.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(count), 1));
  g.computeVertexNormals();
  return g;
}
