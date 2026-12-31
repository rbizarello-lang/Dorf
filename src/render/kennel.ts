// O dia do cachorro (tabuleiro vivo), sem three: o de quintal fica sentado à porta, levanta, dá uma volta curta, fareja o chão e volta a
// sentar no lugar dele; o do rebanho senta quando o rebanho para. Os dois olham quem passa e abanam o rabo. Ele só muda de lugar andando
// (`steer`), devagar, e só por onde a grade da vila diz que o chão é livre. O corpo de cada momento sai de `paws.ts`.
import { spinTo, steer, turn, type Turner } from './turning';

/** O jeito do corpo agora, que vai à placa por `packBody` e `packHead`. */
export interface Manner {
  sit: number;
  dip: number;
  yaw: number;
  wag: number;
}

export interface Dog extends Turner, Manner {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  /** O lugar dele, ao lado da porta, e para onde olha dali. */
  home: { x: number; z: number; face: number };
  mood: 'senta' | 'olha' | 'vai' | 'fareja' | 'volta' | 'vira';
  wait: number;
  to: [number, number];
  /** Por onde ele veio, da porta até aqui: sem linha reta livre, volta parando nos mesmos pontos. */
  trail: [number, number][];
  /** Sorteio próprio: não mexe no `Math.random` da cena. */
  luck: number;
  /** Tempo de vida dele, para o vaivém dos olhos. */
  age: number;
  foot?: { x: number; z: number; gen: number; rise: number; gx: number; gz: number };
}

export interface Yard {
  /** Dá para pisar ali? null = ainda não se sabe. */
  open(x: number, z: number): boolean | null;
  /** Quem passa perto. */
  near(x: number, z: number): { x: number; z: number } | null;
}

/** Passo de passeio: abaixo do trote (`paws.ts`). */
const STROLL = 0.019;
/** Até onde ele vai, a contar da porta, e o maior giro da cabeça. */
const ROAM = [0.11, 0.28], LOOK = 1.15;

const roll = (d: Dog, lo: number, hi: number) => { d.luck = (d.luck * 16807) % 2147483647; return lo + ((d.luck - 1) / 2147483646) * (hi - lo); };

export function pup(x: number, y: number, z: number, face: number, seed: number): Dog {
  const d: Dog = { x, y, z, heading: face, speed: 0, home: { x, z, face }, mood: 'senta', wait: 0, to: [x, z], trail: [], luck: 1 + (Math.abs(Math.floor(seed)) % 2147483645), age: 0, sit: 1, dip: 0, yaw: 0, wag: 0 };
  roll(d, 0, 1);
  d.wait = roll(d, 4, 26);
  d.age = roll(d, 0, 60);
  return d;
}

/** A linha reta até (x, z) é livre, com folga dos lados e adiante, porque ele não para de estalo? null = a grade ainda vem. */
function clear(d: Dog, x: number, z: number, yard: Yard): boolean | null {
  const far = Math.hypot(x - d.x, z - d.z), ux = (x - d.x) / (far || 1), uz = (z - d.z) / (far || 1), atHome = (px: number, pz: number) => Math.hypot(px - d.home.x, pz - d.home.z) < 0.05;
  for (let s = 0.02; s < far + 0.02; s += 0.02) for (const side of [0, 0.016, -0.016]) {
    const px = d.x + ux * s - uz * side, pz = d.z + uz * s + ux * side;
    // Rente à porta a grade não dá folga, e é de lá que ele sai.
    if (atHome(px, pz)) continue;
    const free = yard.open(px, pz);
    if (!free) return free;
  }
  return true;
}

/** Um passeio em linha reta por chão livre; false = não achou; null = a grade ainda vem. */
function route(d: Dog, yard: Yard): boolean | null {
  for (let k = 0; k < 6; k++) {
    // Da porta ele sai para a frente da casa; de onde fareja, para qualquer lado.
    const a = d.home.face + roll(d, -1.25, 1.25), r = roll(d, ROAM[0], ROAM[1]), x = d.home.x + Math.cos(a) * r, z = d.home.z + Math.sin(a) * r, far = Math.hypot(x - d.x, z - d.z);
    if (far < 0.07) continue;
    const free = clear(d, x, z, yard);
    if (free === null) return null;
    if (!free) continue;
    if (Math.hypot(d.x - d.home.x, d.z - d.home.z) < 0.03) d.trail = [];
    d.trail.push([d.x, d.z]);
    d.to = [x, z];
    return true;
  }
  return false;
}

/** O próximo ponto da volta: a porta, se a linha até ela é livre, ou de onde ele veio. */
function back(d: Dog, yard: Yard): [number, number] {
  const { x, z } = d.home;
  if (d.trail.length < 2 || clear(d, x, z, yard)) return (d.trail = []), [x, z];
  return d.trail.pop()!;
}

/** Leva o corpo ao jeito pedido, cada parte no tempo dela. */
function settle(m: Manner, dt: number, sit: number, dip: number, yaw: number, wag: number) {
  const near = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-dt * k));
  // Sentar e levantar levam pouco mais de um segundo, a passo constante.
  m.sit += Math.max(-dt * 0.8, Math.min(dt * 0.75, sit - m.sit));
  m.dip = near(m.dip, dip, 2.6);
  m.yaw = near(m.yaw, Math.max(-LOOK, Math.min(LOOK, yaw)), 2.4);
  m.wag = near(m.wag, wag, 2);
}

/** Olhar de quem não tem nada a fazer: para num lado, depois no outro. */
const idly = (t: number) => Math.max(-1, Math.min(1, Math.sin(t * 0.37) * 2.4 + Math.sin(t * 0.23 + 1) * 1.2)) * 0.45;

export function live(d: Dog, dt: number, yard: Yard) {
  d.age += dt;
  d.wait -= dt;
  const { home } = d, still = d.mood === 'senta' || d.mood === 'olha', by = yard.near(d.x, d.z);
  let sit = 0, dip = 0, yaw = idly(d.age), wag = 0.12, goal = 0;
  if (d.mood === 'senta') {
    sit = 1;
    if (d.wait <= 0 && !by) (d.mood = 'olha'), (d.wait = roll(d, 1.8, 3.4));
  } else if (d.mood === 'olha') {
    if (d.wait <= 0 && d.sit < 0.02) {
      const way = route(d, yard);
      if (way === null) d.wait = 1;
      else if (way) (d.mood = 'vai'), (d.wait = 24);
      else (d.mood = 'fareja'), (d.wait = roll(d, 2.5, 4));
    }
  } else if (d.mood === 'fareja') {
    dip = 1;
    yaw = Math.sin(d.age * 1.1) * 0.4;
    wag = 0.35;
    if (d.wait <= 0) {
      const again = roll(d, 0, 1) < 0.45 && route(d, yard);
      d.mood = again ? 'vai' : 'volta';
      d.wait = 24;
      if (!again) d.to = back(d, yard);
    }
  } else if (d.mood === 'vira') {
    const rest = turn(d.heading, home.face);
    yaw = rest * 0.8;
    if (Math.abs(rest) < 0.14) (d.mood = 'senta'), (d.wait = roll(d, 14, 34));
  } else {
    const dx = d.to[0] - d.x, dz = d.to[1] - d.z, far = Math.hypot(dx, dz), aim = Math.atan2(dz, dx);
    // A cabeça vai na frente da curva, e o focinho baixa de vez em quando para o cheiro do caminho.
    yaw = turn(d.heading, aim) * 0.7;
    dip = Math.max(0, Math.sin(d.age * 0.8) - 0.55) * 0.7 * (d.speed / STROLL);
    wag = 0.45;
    // Alguém bem na frente: espera passar, e a espera não gasta o prazo da reta.
    const stop = by && Math.hypot(by.x - d.x, by.z - d.z) < 0.07 && Math.cos(turn(d.heading, Math.atan2(by.z - d.z, by.x - d.x))) > 0.3;
    if (stop) d.wait += dt;
    const faces = d.sit > 0.03 || stop ? (spinTo(d, 0, dt, 1.3), 0) : steer(d, aim, d.speed, dt, 1.3);
    // Vira quase no lugar e só então anda: em curva aberta sairia da linha que foi conferida.
    goal = STROLL * Math.max(0, (faces - 0.93) / 0.07) * Math.min(1, 0.35 + far / 0.05);
    if (far < 0.012 || d.wait <= 0) {
      if (d.mood === 'vai') (d.mood = 'fareja'), (d.wait = roll(d, 2.6, 5));
      else if (Math.hypot(d.to[0] - home.x, d.to[1] - home.z) < 0.001) d.mood = 'vira';
      else (d.to = back(d, yard)), (d.wait = 24);
    }
  }
  if (d.mood === 'vira') steer(d, home.face, 0, dt, 1.3);
  else if (still || d.mood === 'fareja') spinTo(d, 0, dt, 1.3);
  if (by && d.mood !== 'fareja') {
    const at = turn(d.heading, Math.atan2(by.z - d.z, by.x - d.x));
    // Quem passa por trás ele só ouve.
    if (Math.abs(at) < 2 && (still || Math.abs(at) < 1)) yaw = at;
    wag = 1;
    if (still) dip = -0.35;
  }
  d.speed += (goal - d.speed) * (1 - Math.exp(-dt * 3));
  d.x += Math.cos(d.heading) * d.speed * dt;
  d.z += Math.sin(d.heading) * d.speed * dt;
  settle(d, dt, sit, dip, yaw, wag);
}

/** O do rebanho, que o `Town` leva: sentado, vigia o rebanho parado (`at`, rad), e está de pé antes de a marcha recomeçar (`wait`, s). */
export function tend(m: Manner & { still: number }, dt: number, speed: number, wait: number, at: number) {
  m.still = speed < 0.003 ? m.still + dt : 0;
  const watch = m.still > 2.5 && wait > 2;
  // Se o tiram do lugar sentado, levanta de um salto.
  if (m.still === 0) m.sit = Math.max(0, m.sit - dt * 3);
  settle(m, dt, watch ? 1 : 0, watch ? 0 : 0.12, watch ? at : 0, watch ? 0.15 : 0.3);
}
