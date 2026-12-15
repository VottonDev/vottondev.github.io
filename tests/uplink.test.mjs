import assert from "node:assert/strict";
import test from "node:test";
import { project, unproject } from "../components/arena.mjs";
import { advance, createGame } from "../components/uplink.mjs";

test("pulses cancel rings but pass through solid cores", () => {
  for (const kind of ["ring", "solid"]) {
    const game = createGame(32);
    game.cooldown = 1;
    game.shots = [kind, "pulse"].map((kind) => ({
      kind,
      x: 20,
      y: 20,
      vx: 0,
      vy: 0,
    }));
    advance(game, 1 / 60, 0, 0);
    assert.equal(game.shots.length, kind === "ring" ? 0 : 2);
  }
});

test("pointer aim maps back onto the play plane", () => {
  for (const [x, y] of [
    [0, 0],
    [400, 400],
    [15, 370],
    [250, 75],
  ]) {
    const [u, v] = project(x, y);
    const [a, b] = unproject(u, v);
    assert.ok(Math.hypot(x - a, y - b) < 1e-9);
  }
});

test("aim and fire are independent and releasing the trigger stops firing", () => {
  const game = createGame(32);
  advance(game, 1 / 60, 0, 1, 0);
  assert.equal(game.shots.length, 0);
  advance(game, 1 / 60, 0, 1, undefined, true);
  assert.equal(game.shots[0].vy, 0);
  assert.ok(game.shots[0].vx > 0);
  for (let i = 0; i < 15; i++) advance(game, 1 / 60, 0, 0);
  assert.equal(game.shots.length, 1);
  assert.equal(game.ship.angle, 0);
});

test("moving alone cannot clear even the first wave", () => {
  const game = createGame(32);
  for (let i = 0; i < 3600 && !game.result; i++)
    advance(game, 1 / 60, Math.sign(Math.cos(i / 30)), 0);
  assert.equal(game.result, "lost");
  assert.equal(game.wave, 1);
});

test("all three waves can be beaten with eight-direction keyboard inputs", () => {
  // A keyboard player evaluates the eight directions every eight frames,
  // favouring a clear shot and avoiding approaching projectiles.
  const game = createGame(0);
  const snap = (a) => (Math.round((a * 4) / Math.PI) * Math.PI) / 4;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const { ship } = game;
  let dx = 0,
    dy = 0;
  for (let i = 0; i < 5400 && !game.result; i++) {
    const node = game.nodes
      .filter((n) => !n.locked)
      .sort((a, b) => dist(ship, a) - dist(ship, b))[0];
    if (i % 8 === 0) {
      let best = -Infinity;
      for (let j = 0; j < 8; j++) {
        const x = Math.cos((j * Math.PI) / 4),
          y = Math.sin((j * Math.PI) / 4);
        const p = { x: ship.x + x * 29, y: ship.y + y * 29 };
        if (
          p.x < 12 ||
          p.y < 12 ||
          p.x > 388 ||
          p.y > 388 ||
          game.cover.some(
            (b) => Math.abs(p.x - b.x) < 19 && Math.abs(p.y - b.y) < 19,
          )
        )
          continue;
        const aim = Math.atan2(node.y - p.y, node.x - p.x);
        let score =
          -Math.abs(dist(p, node) - 80) - Math.abs(aim - snap(aim)) * 90;
        for (const s of game.shots)
          if (s.kind !== "pulse")
            score -=
              Math.max(
                0,
                30 -
                  Math.hypot(s.x + s.vx * 0.17 - p.x, s.y + s.vy * 0.17 - p.y),
              ) * 6;
        if (score > best) {
          best = score;
          dx = x;
          dy = y;
        }
      }
    }
    advance(
      game,
      1 / 60,
      dx,
      dy,
      snap(Math.atan2(node.y - ship.y, node.x - ship.x)),
      true,
    );
  }
  assert.equal(game.wave, 3);
  assert.equal(game.result, "won");
  const end = structuredClone(game);
  advance(game, 1 / 60, 1, 0, 0, true);
  assert.deepEqual(game, end);
});

test("each pulse and impact produces one cue, with short-lived visual feedback", () => {
  const game = createGame(32);
  game.cover = [];
  Object.assign(game.nodes[0], { x: 200, y: 169, think: 1 });
  game.ship.y = 215;
  const cues = [];
  const cue = (name, x) => cues.push([name, x]);
  advance(game, 1 / 60, 0, 0, -Math.PI / 2, true, cue);
  assert.deepEqual(cues, [["pulse", 200]]);
  for (let i = 0; i < 6; i++)
    advance(game, 1 / 60, 0, 0, undefined, false, cue);
  assert.deepEqual(
    cues.map(([name]) => name),
    ["pulse", "hit"],
  );
  assert.equal(game.hits, 1);
  assert.equal(game.effects[0].kind, "hit");
  for (let i = 0; i < 25; i++) advance(game, 1 / 60, 0, 0);
  assert.equal(game.effects.length, 0);
});

test("a seed repeats the encounter with distinct patrols and attacks", () => {
  const game = createGame(92841);
  const retry = createGame(game.seed);
  assert.notDeepEqual(game.nodes, createGame(92842).nodes);
  const start = game.nodes.map((n) => [n.x, n.y]);
  assert.equal(new Set(game.nodes.map((n) => n.pattern)).size, 3);
  for (let i = 0; i < 150; i++) {
    advance(game, 1 / 60, 0, 0);
    advance(retry, 1 / 60, 0, 0);
  }
  assert.deepEqual(game, retry);
  assert.notDeepEqual(
    game.nodes.map((n) => [n.x, n.y]),
    start,
  );
  assert.ok(game.shots.length > 0);
});

test("pillars stop both sides and only player pulses break them", () => {
  const g = createGame(456);
  const block = g.cover[0];
  g.ship.x = block.x;
  g.ship.y = block.y + 19;
  const shot = { x: block.x, y: block.y, vx: 0, vy: 0 };
  g.shots.push({ ...shot, kind: "solid" });
  advance(g, 1 / 60, 0, -1);
  assert.equal(g.ship.y, block.y + 19);
  assert.equal(g.shots.length, 0);
  assert.equal(block.health, 4);
  for (let i = 0; i < 4; i++) {
    g.shots.push({ ...shot, kind: "pulse" });
    advance(g, 1 / 60, 0, -1);
  }
  assert.ok(!g.cover.includes(block));
  advance(g, 1 / 60, 0, -1);
  assert.ok(g.ship.y < block.y + 19);
});

test("the core switches patterns and increases its spiral density at half health", () => {
  const game = createGame(25);
  // Clear the first two formations without simulating player movement.
  for (let i = 0; i < 2; i++) {
    game.nodes = [];
    advance(game, 1 / 60, 0, 0);
  }
  const core = game.nodes[0];
  function burst() {
    game.shots = [];
    core.cooldown = core.remaining = 0;
    advance(game, 1 / 60, 0, 0);
    return game.shots.length;
  }
  assert.equal(burst(), 5);
  assert.equal(core.pattern, "spiral");
  burst();
  assert.equal(core.pattern, "halo");
  core.health = core.maxHealth / 2;
  assert.equal(burst(), 7);
  assert.equal(core.pattern, "spiral");
});

test("each wave uses different cover and has a connected navigation grid", () => {
  const layouts = new Set();
  for (let i = 0; i < 80; i++) {
    const game = createGame((i * 42918371) >>> 0);
    for (let wave = 1; wave <= 3; wave++) {
      if (wave > 1) {
        game.nodes = [];
        advance(game, 1 / 60, 0, 0);
      }
      layouts.add(game.layout);
      assert.equal(
        game.cover.some((b) => b.solid),
        wave === 2,
      );
      assert.ok(
        game.cover.every(
          (b) => Math.hypot(b.x - game.ship.x, b.y - game.ship.y) > 25,
        ),
      );
      const cells = game.navigation.filter(Boolean);
      const visited = new Set([cells[0].id]);
      for (const id of visited)
        for (const j of game.navigation[id].edges) visited.add(j);
      assert.equal(visited.size, cells.length, game.layout);
    }
  }
  assert.equal(layouts.size, 11);
});

test("steering reacts to the player's position on the same map", () => {
  const left = createGame(224),
    right = createGame(224);
  left.ship.x = 30;
  right.ship.x = 370;
  for (let i = 0; i < 55; i++) {
    advance(left, 1 / 60, 0, 0);
    advance(right, 1 / 60, 0, 0);
  }
  const positions = (g) => g.nodes.map((n) => [n.x, n.y]);
  assert.notDeepEqual(positions(left), positions(right));
});

test("the relay rejects hits until the last escort falls", () => {
  const game = createGame(92);
  game.nodes = [];
  advance(game, 1 / 60, 0, 0);
  const relay = game.nodes.find((n) => n.relay);
  const pulse = () =>
    game.shots.push({ x: relay.x, y: relay.y, vx: 0, vy: 0, kind: "pulse" });
  pulse();
  advance(game, 1 / 60, 0, 0);
  assert.equal(relay.health, relay.maxHealth);
  game.nodes = [relay];
  advance(game, 1 / 60, 0, 0);
  pulse();
  advance(game, 1 / 60, 0, 0);
  assert.equal(relay.health, relay.maxHealth - 1);
});
