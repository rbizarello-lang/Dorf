import * as THREE from 'three/webgpu';

// Milésimos do raio da peça. O vão é o mesmo da passagem original. A pele
// externa sobe mais à esquerda para abrigar a casa acessível pelo patamar alto.
type Point = [number, number];
type Face = [number, number, number, number, number?]; // centro, piso, raio, altura até o arranque, recuo da porta
const section: Point[] = [
  [-358,-65],[-97,-65],[-97,12],[-99,66],[-96,94],[-86,113],[-64,132],[-38,141],[-6,145],
  [27,139],[56,134],[78,117],[94,95],[99,72],[100,42],[97,13],[97,-65],[265,-65],
  [265,20],[253,98],[224,149],[206,202],[172,244],[120,269],[65,256],[29,248],
  [-16,264],[-70,289],[-108,352],[-141,369],[-171,328],[-216,312],[-268,222],
  [-320,180],[-346,117],[-358,22],
];
const fronts: Face[] = [
  [-303,33,20,44,7],[-259,60,11,19],
  [-156,121,21,50,14],[-205,151,12,19],[-112,149,12,19],
  [148,55,20,46,9],[116,80,9,16],
  [-36,169,11,21],[0,166,11,21],[36,165,11,21],
];
const back: Face[] = [
  [-211,167,15,28],[-165,166,15,28],[-61,179,10,18],[-28,174,10,18],[137,144,13,20],
];

export function tuffArchGeometry(count: 2 | 3 | 4 = 3): THREE.BufferGeometry {
  const outline = section.slice();
  if (count === 2) outline.splice(21,12,[201,226],[144,317],[111,328],[73,273],[29,252],[-16,253],[-70,252],[-132,279],[-180,258],[-204,272],[-248,253],[-268,222]);
  if (count === 4) outline.splice(19,8,[264,112],[262,187],[257,253],[214,278],[175,368],[143,374],[81,272],[2,252]);
  const positions: number[] = [], colors: number[] = [], glow: number[] = [];
  const [stone, base, ochre, cut, glass, wood, pale] = [
    0xeed1aa, 0xc28f73, 0xa54331, 0xac795e, 0x37313a, 0x84382a, 0xf8ddb1,
  ].map(c => new THREE.Color(c));
  const rock = (y: number) => base.clone().lerp(stone, THREE.MathUtils.smoothstep(y, -15, 180));
  const pt = (x: number, y: number, z: number, c = rock(y), light = 0) => ({ x, y, z, c, light });
  type V = ReturnType<typeof pt>;
  function tri(a: V, b: V, c: V) {
    for (const v of [a, b, c]) {
      positions.push(v.x / 1000, v.y / 1000, v.z / 1000);
      colors.push(v.c.r, v.c.g, v.c.b);
      glow.push(v.light);
    }
  }
  function fan(ring: V[], sign = 1) {
    for (let i = 2; i < ring.length; i++) {
      if (sign > 0) tri(ring[0], ring[i - 1], ring[i]);
      else tri(ring[0], ring[i], ring[i - 1]);
    }
  }
  function strip(a: V[], b: V[], reverse = false) {
    if (reverse) [a,b] = [b,a];
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      tri(a[i], a[j], b[j]); tri(a[i], b[j], b[i]);
    }
  }
  // O alto recua para formar ombros talhados. A boca do túnel conserva
  // uma garganta mais larga que a rua mesmo nas seções da base.
  function contour(z: number, inset: number) {
    return outline.map(([x, y], i) => {
      const outer = i === 0 || i >= 17;
      const t = outer ? THREE.MathUtils.smoothstep(y, -25, 240) : 0;
      const dx = outer ? -Math.sign(x) * inset * (0.3 + 0.35 * t) : Math.sign(x) * inset * 0.13;
      const dy = outer ? -inset * t : Math.max(0,y) * inset / 700;
      const wear = outer && t > 0.55 && z !== 64 && z !== -80 ? Math.sin(i*11+count) : 0;
      return pt(x + dx, y + dy + 12*wear, z + 15*wear);
    });
  }
  const rear = contour(-80, 26), ridge = contour(-13, 0), shoulder = contour(32, 17), face = contour(64, 24);
  strip(rear,ridge); strip(ridge,shoulder); strip(shoulder,face);
  // Os vãos são furos na própria triangulação da fachada. As paredes do
  // recuo se encontram com a folha ou o vidro ao fundo, sem sobreposição.
  function carve(edge: V[], apertures: Face[], sign: number, outer = false) {
    const holes: V[][] = [];
    // As salas escavadas têm a própria face de fundo. Recortar cada plano
    // separadamente evita vincos diagonais entre vãos de recuos diferentes.
    if (outer) {
      function room(poly: Point[], depth: number, openings: Face[]) {
        const rim = poly.map(([x,y]) => pt(x,y,64));
        const inner = poly.map(([x,y]) => pt(x,y,64-depth,rock(y).multiplyScalar(0.76)));
        holes.push(rim);
        strip(rim,inner);
        carve(inner,openings,1);
      }
      room([[-60,160],[55,160],[55,195],[44,212],[3,215],[-42,219],[-60,199]],38,fronts.slice(7));
      if (count >= 3) room([[-230,113],[-94,113],[-93,182],[-114,207],[-172,223],[-211,209],[-230,189]],29,fronts.slice(2,5));
      if (count === 4) room([[142,147],[234,147],[234,212],[211,232],[157,222],[142,202]],21,[[205,154,20,44,17],[161,185,11,18]]);
    }
    for (const [cx, floor, r, h, recess = 0] of apertures) {
      function arch(radius: number, depth: number, color: THREE.Color, light = 0) {
        const p = (x: number, y: number) => pt(cx + x, floor + y, edge[0].z - sign * depth, color, light);
        const ring = [p(-radius, r - radius), p(radius, r - radius)];
        for (let i = 0; i <= 4; i++) ring.push(p(radius * Math.cos(i * Math.PI / 4), h + radius * Math.sin(i * Math.PI / 4)));
        return ring;
      }
      const door = recess > 0, inner = r - (door ? 4 : 2.5);
      const d = recess + (door ? 16 : 14);
      const mouth = r + (door ? cx === 148 ? 2 : 6 : 0);
      holes.push(arch(mouth, 0, rock(floor + h)));
      if (door) strip(arch(mouth,0,stone),arch(r,recess,cut),sign < 0);
      strip(arch(r,recess,ochre), arch(inner,recess,ochre), sign < 0);
      strip(arch(inner,recess,cut), arch(inner,d,base), sign < 0);
      fan(arch(inner,d,door ? wood : glass,door ? 0 : 0.65), sign);
    }
    const flat = (vs: V[]) => vs.map(v => new THREE.Vector2(v.x,v.y));
    const vs = [...edge, ...holes.flat()];
    for (const [a,b,c] of THREE.ShapeUtils.triangulateShape(flat(edge), holes.map(flat))) {
      if (sign > 0) tri(vs[a], vs[b], vs[c]);
      else tri(vs[a], vs[c], vs[b]);
    }
  }
  const front = fronts.slice(0,2).concat(fronts.slice(5,7));
  if (count === 2) front.push([-166,99,15,22],[-214,102,13,21]);
  if (count !== 4) front.push([188,81,11,16]);
  carve(face,front,1,true); carve(rear,back,-1);

  // Desenho horário em XZ, portanto visto de cima. Patamares com o pé
  // enterrado e cortes quebrados na frente, sem lajes em balanço.
  function landing(poly: Point[], y: number, floor = -65) {
    const top = poly.map(([x,z]) => pt(x,y,z,rock(y + 35)));
    const bottom = poly.map(([x,z]) => pt(x,floor,z,base));
    strip(bottom, top);
    for (const [a,b,c] of THREE.ShapeUtils.triangulateShape(poly.map(([x,z]) => new THREE.Vector2(x,z)), [])) {
      tri(top[a], top[c], top[b]);
      tri(bottom[a], bottom[b], bottom[c]);
    }
  }
  landing([[-347,50],[-342,119],[-329,140],[-274,140],[-227,114],[-225,50]],33);
  // Parapeito da varanda escavada e pedras de contenção ao lado das escadas.
  landing([[-60,53],[-61,66],[-11,70],[56,66],[56,54]],175,159);
  landing([[-60,52],[-61,69],[-18,72],[57,68],[57,52]],179,174);
  landing([[110,75],[113,108],[122,121],[127,112],[120,77]],68,53);
  landing([[-342,86],[-338,118],[-329,132],[-327,111],[-329,83]],49,32);
  function circle(x: number, y: number, z: number, r: number, color: THREE.Color, n: number) {
    const step = n === 5 ? 1.257 : Math.PI / 3;
    return Array.from({ length: n }, (_, i) => pt(x + Math.cos(i * step) * r, y, z - Math.sin(i * step) * r, color));
  }
  function leaves(x: number, y: number, z: number, scale: number) {
    for (let i=0; i<3; i++) {
      const c = new THREE.Color([0x80824a,0x677039,0x95934e][i]);
      const u = x + (i-1)*scale, h = y + (i===1 ? 0.72 : 0.32)*scale;
      const ring = circle(u,h,z,scale,c,5);
      const tip = pt(u-2,h+scale*0.9,z,c), root = pt(u,h-scale*1.1,z, c);
      for (let j=0; j<5; j++) {
        tri(ring[j],ring[(j+1)%5],tip);
        tri(ring[(j+1)%5],ring[j],root);
      }
    }
  }
  leaves(-44,178,62,8);
  leaves(115,67,95,8);
  leaves(-331,48,100,7);
  if (count >= 3) {
    landing([[-233,16],[-226,81],[-177,86],[-177,138],[-135,143],[-111,120],[-108,16]],121);
    landing([[-130,141],[-111,121],[-110,98],[-117,98],[-121,117],[-137,137]],135,120);
    leaves(-122,134,126,7);
  }
  landing([[108,27],[111,103],[120,125],[175,125],[181,160],[225,160],[238,146],[237,27]],55);
  if (count === 4) landing([[183,5],[184,88],[229,88],[240,68],[234,5]],154);
  // Banqueta junto à soleira e vasos bojudos de barro nas pontas dos terraços.
  landing([[-342,97],[-336,117],[-330,117],[-333,97]],45,32);
  function jar(x: number, y: number, z: number) {
    const ring = (h: number, r: number, c: THREE.Color) => circle(x, y+h, z, r, c, 6);
    const belly = ring(9,8,ochre), lip = ring(18,4,wood);
    strip(ring(-1,5,wood),belly); strip(belly,lip);
    fan(lip);
  }
  jar(-252,33,101);
  if (count >= 3) jar(-121,121,74);
  if (count < 4) jar(211,55,113);
  // O primeiro lanço chega à soleira baixa. O segundo atravessa a face,
  // saindo do mesmo piso e desembocando no patamar da moradia superior.
  function stairs(x: number, z: number, h: number, n: number, run: number, w = 26, cross = false) {
    for (let i = 0; i < n; i++) {
      const p = (u: number, v: number): Point => cross ? [x + v, z + u] : [x + u, z - v];
      const a = i * run, b = a + run, y = h + 11 * (i + 1);
      const top = [p(-w,a),p(w,a),p(w,b),p(-w,b)].map(([u,v]) => pt(u,y,v,pale));
      fan(top);
      for (const j of [0,1,3]) {
        const k = (j+1)%4, low = j === 0 && i > 0 ? y - 11 : -65;
        const l = pt(top[j].x, low, top[j].z, cut), r = pt(top[k].x, low, top[k].z, cut);
        tri(l,r,top[k]); tri(l,top[k],top[j]);
      }
    }
  }
  stairs(-306,180,0,3,40/3);
  if (count >= 3) stairs(-277,112,33,8,12.5,26,true);
  stairs(148,180,0,5,11);
  if (count === 4) stairs(206,160,55,9,8,21);
  const geo = new THREE.BufferGeometry();
  for (const [name, data, width] of [
    ['position', positions, 3], ['color', colors, 3],
    ['tint', new Float32Array(glow.length), 1], ['glow', glow, 1],
  ] as const) geo.setAttribute(name, new THREE.Float32BufferAttribute(data, width));
  geo.computeVertexNormals();
  return geo;
}
