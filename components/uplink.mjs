import { buildArena, placeNode, steer } from "./encounters.mjs";
export const size = 400;
const tau = Math.PI * 2;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createGame(seed = Math.floor(Math.random() * 4294967296)) {
  const game = {
    seed,
    randomState: seed,
    ship: { x: 200, y: 300, lives: 3, shield: 0, angle: -Math.PI / 2 },
    time: 0,
    wave: 0,
    shots: [],
    effects: [],
    fired: 0,
    hits: 0,
    intercepted: 0,
    cooldown: 0,
    result: null,
  };
  nextWave(game);
  return game;
}

// Expose a seed so a retry repeats the layout and attack schedule.
function random(game) {
  game.randomState = (Math.imul(1664525, game.randomState) + 1013904223) >>> 0;
  return game.randomState / 4294967296;
}

function nextWave(game) {
  game.wave++;
  game.waveStart = game.time;
  game.ship.lives = Math.min(3, game.ship.lives + 1);
  game.shots = [];
  const boss = game.wave === 3;
  const count = boss ? 1 : game.wave + 2;
  const roll = () => random(game);
  buildArena(game, roll);
  const offset = Math.floor(roll() * 3);
  game.nodes = [];
  for (let i = 0; i < count; i++) {
    const relay = game.wave === 2 && i === 0;
    const pattern = boss
      ? "spiral"
      : relay
        ? "halo"
        : ["fan", "spiral", "halo"][(i + offset) % 3];
    const health = boss ? 36 : relay ? 8 : 5;
    const node = {
      relay,
      pattern,
      locked: relay,
      x: 200,
      y: 200,
      speed:
        (boss ? 52 : pattern === "fan" ? 84 : pattern === "halo" ? 69 : 48) *
        (0.85 + roll() * 0.3),
      phase: roll() * tau,
      spin: roll() < 0.5 ? 1 : -1,
      think: 0,
      decisions: 0,
      route: [],
      radius: boss ? 30 : 17,
      health,
      maxHealth: health,
      cooldown: 1 + i * 0.23,
      remaining: 0,
      burst: 0,
    };
    if (!relay) placeNode(game, node, roll);
    game.nodes.push(node);
  }
  game.ship.shield = 1.35;
}

function attack(game, node, dt, cue) {
  const boss = game.wave === 3;
  const intense = boss && node.health <= node.maxHealth / 2;
  node.cooldown -= dt;
  if (node.cooldown > 0) return;
  if (!node.remaining) {
    cue("volley", node.x);
    const lead = node.pattern === "fan" ? 0.25 : 0;
    node.heading = Math.atan2(
      game.ship.y + game.ship.vy * lead - node.y,
      game.ship.x + game.ship.vx * lead - node.x,
    );
    node.step = 0;
    node.burst++;
    if (boss) {
      node.pattern = node.burst % 2 ? "spiral" : "halo";
      node.spin *= -1;
    }
    node.remaining =
      node.pattern === "spiral"
        ? boss
          ? 15
          : 7
        : node.pattern === "fan"
          ? 2
          : boss
            ? 3
            : 1;
  }
  const spiral = node.pattern === "spiral";
  const fan = node.pattern === "fan";
  const count = spiral
    ? boss
      ? intense
        ? 7
        : 5
      : 3
    : fan
      ? 5
      : boss
        ? 22
        : 12;
  for (let i = 0; i < count; i++) {
    // Leave a moving opening in the rings.
    if (node.pattern === "halo" && (i === 0 || (boss && (i === 1 || i === 11))))
      continue;
    const angle = fan
      ? node.heading + (i - 2) * 0.24 + node.step * node.spin * 0.12
      : node.heading +
        (i * tau) / count +
        node.step * node.spin * (spiral ? 0.115 : 0.19);
    const solid = game.wave > 1 && (i + node.step) % (intense ? 3 : 4) === 0;
    fire(
      game,
      node,
      angle,
      fan ? 105 : boss ? 93 : 77,
      solid ? "solid" : "ring",
    );
  }
  node.step++;
  node.remaining--;
  node.cooldown = node.remaining
    ? spiral
      ? 0.14
      : 0.31
    : boss
      ? intense
        ? 0.5
        : 0.8
      : 1.5 + 0.3 * Math.sin(node.phase + node.burst * 2.4);
}

function fire(game, source, angle, speed, kind) {
  game.shots.push({
    x: source.x,
    y: source.y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    kind,
  });
}

// Advance by seconds. Aim is a world-space angle, independent of movement.
export function advance(game, dt, dx, dy, aim, firing = false, cue = () => {}) {
  if (game.result) return;
  const { ship, nodes, shots, wave } = game;
  game.time += dt;
  game.effects = game.effects.filter((e) => game.time - e.start < 0.4);
  function burst(kind, source) {
    const { x, y } = source;
    game.effects.push({ kind, x, y, start: game.time });
    cue(kind, x);
  }
  const clamp = (n) => Math.max(12, Math.min(size - 12, n));
  const blocked = (x, y) =>
    game.cover.some((b) => Math.abs(x - b.x) < 18 && Math.abs(y - b.y) < 18);
  const nextX = clamp(ship.x + dx * 170 * dt);
  const nextY = clamp(ship.y + dy * 170 * dt);
  const oldX = ship.x,
    oldY = ship.y;
  if (!blocked(nextX, ship.y)) ship.x = nextX;
  if (!blocked(ship.x, nextY)) ship.y = nextY;
  ship.vx = (ship.x - oldX) / dt;
  ship.vy = (ship.y - oldY) / dt;
  ship.shield -= dt;
  const boss = wave === 3;
  for (const node of nodes) {
    steer(game, node, dt);
    attack(game, node, dt, cue);
  }
  if (Number.isFinite(aim)) ship.angle = aim;
  game.cooldown -= dt;
  if (firing && game.cooldown <= 0) {
    fire(game, ship, ship.angle, 420, "pulse");
    cue("pulse", ship.x);
    game.fired++;
    game.cooldown = 0.12;
  }
  for (const shot of shots) {
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    const block = game.cover.find(
      (b) =>
        (b.solid || b.health) &&
        Math.abs(shot.x - b.x) < 16 &&
        Math.abs(shot.y - b.y) < 16,
    );
    if (block) {
      shot.dead = true;
      if (!block.solid && shot.kind === "pulse") {
        game.hits++;
        burst(--block.health ? "hit" : "break", block);
        if (!block.health) game.navigation = null;
      }
    }
    if (shot.x < -6 || shot.y < -6 || shot.x > size + 6 || shot.y > size + 6)
      shot.dead = true;
  }
  game.cover = game.cover.filter((b) => b.solid || b.health);
  for (const pulse of shots) {
    if (pulse.kind !== "pulse" || pulse.dead) continue;
    const ring = shots.find(
      (s) => !s.dead && s.kind === "ring" && distance(s, pulse) < 8,
    );
    if (ring) {
      ring.dead = pulse.dead = true;
      game.intercepted++;
      burst("deflect", ring);
      continue;
    }
    const hit = nodes.find(
      (n) => n.health > 0 && distance(n, pulse) < n.radius + 3,
    );
    if (hit) {
      pulse.dead = true;
      if (hit.locked) {
        burst("deflect", pulse);
        continue;
      }
      hit.health--;
      if (boss && hit.health === hit.maxHealth / 2) {
        game.cover = [];
        game.navigation = null;
        cue("boss");
      }
      game.hits++;
      if (hit.health) burst("hit", pulse);
      else burst("break", hit);
      hit.flash = game.time + 0.07;
    }
  }
  game.nodes = nodes.filter((n) => n.health > 0);
  if (game.nodes.length === 1 && game.nodes[0].locked) {
    game.nodes[0].locked = false;
    cue("wave");
  }
  game.shots = shots.filter((s) => !s.dead);
  if (
    ship.shield <= 0 &&
    (game.nodes.some((n) => distance(n, ship) < n.radius + 4) ||
      game.shots.some((s) => s.kind !== "pulse" && distance(s, ship) < 9))
  ) {
    burst("damage", ship);
    ship.shield = 1.5;
    if (--ship.lives === 0) game.result = "lost";
  }
  if (!game.result && !game.nodes.length) {
    if (boss) game.result = "won";
    else {
      nextWave(game);
      cue(game.wave === 3 ? "boss" : "wave");
    }
  }
}
