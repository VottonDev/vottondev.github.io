// Segments on a 13 by 13 board: column, row, horizontal or vertical length.
// Solid bulkheads divide the second encounter. Striped sections can be opened.
const layouts = [
  [
    {
      name: "Slipstream",
      cover: [
        [2, 3, 3],
        [8, 9, 3],
        [4, 7, 0, 2],
        [8, 4, 0, 2],
      ],
    },
    {
      name: "Scatter",
      cover: [
        [2, 2, 2],
        [9, 2, 0, 2],
        [6, 5, 0, 3],
        [2, 9, 0, 2],
        [9, 10, 2],
      ],
    },
    {
      name: "Switchback",
      cover: [
        [1, 4, 4],
        [8, 8, 4],
        [6, 1, 0, 2],
        [6, 10, 0, 2],
      ],
    },
    {
      name: "Fork",
      cover: [
        [3, 2, 0, 4],
        [9, 7, 0, 4],
        [5, 8, 2],
        [6, 4, 2],
      ],
    },
  ],
  [
    {
      name: "Bastion",
      walls: [
        [3, 3, 3],
        [9, 3, 0, 3],
        [7, 9, 3],
        [3, 7, 0, 3],
      ],
      cover: [
        [3, 4, 0, 1],
        [7, 3, 2],
        [9, 7, 0, 2],
        [5, 9, 1],
      ],
    },
    {
      name: "Split rail",
      walls: [
        [4, 1, 0, 4],
        [8, 8, 0, 4],
        [1, 8, 2],
        [10, 4, 2],
      ],
      cover: [
        [4, 5, 0, 2],
        [8, 6, 0, 2],
        [2, 3, 2],
        [9, 9, 2],
      ],
    },
    {
      name: "Crosswind",
      walls: [
        [1, 5, 3],
        [9, 7, 3],
        [7, 1, 0, 3],
        [5, 9, 0, 3],
      ],
      cover: [
        [3, 2, 0, 2],
        [9, 9, 0, 2],
        [2, 9, 2],
        [9, 3, 2],
        [5, 4, 1],
        [7, 8, 1],
      ],
    },
    {
      name: "Narrows",
      walls: [
        [2, 3, 4],
        [7, 9, 4],
        [2, 7, 0, 3],
        [10, 3, 0, 3],
      ],
      cover: [
        [4, 6, 0, 3],
        [8, 4, 0, 3],
        [7, 3, 3],
        [3, 9, 3],
      ],
    },
  ],
  [
    {
      name: "Fault line",
      cover: [
        [1, 3, 3],
        [9, 9, 3],
        [3, 8, 0, 2],
        [9, 3, 0, 2],
      ],
    },
    {
      name: "Perimeter",
      cover: [
        [2, 2, 0, 3],
        [8, 2, 3],
        [10, 8, 0, 3],
        [2, 10, 3],
      ],
    },
    {
      name: "Hourglass",
      cover: [
        [2, 3, 2],
        [9, 3, 2],
        [3, 9, 2],
        [8, 9, 2],
        [5, 5, 1],
        [7, 7, 1],
      ],
    },
  ],
];

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function buildArena(game, random) {
  const options = layouts[game.wave - 1];
  const layout = options[Math.floor(random() * options.length)];
  const mirror = random() < 0.5,
    turns = Math.floor(random() * 4);
  game.layout = layout.name;
  game.cover = [];
  function add(segments, solid) {
    for (const [col, row, width, height] of segments) {
      for (let i = 0; i < (width || height); i++) {
        let x = col + (width ? i : 0),
          y = row + (height ? i : 0);
        if (mirror) x = 12 - x;
        for (let j = 0; j < turns; j++) [x, y] = [12 - y, x];
        game.cover.push({
          x: 32 + 28 * x,
          y: 32 + 28 * y,
          solid,
          health: solid ? null : 4,
        });
      }
    }
  }
  add(layout.cover, false);
  add(layout.walls || [], true);
  // Keep the player's position when the next stage forms, unless inside a wall.
  if (
    (game.wave === 2 && distance(game.ship, { x: 200, y: 200 }) < 90) ||
    game.cover.some((b) => distance(b, game.ship) < 32)
  ) {
    const entries = [
      { x: 200, y: 365 },
      { x: 35, y: 200 },
      { x: 365, y: 200 },
      { x: 200, y: 35 },
      { x: 35, y: 35 },
      { x: 365, y: 365 },
    ];
    const safe = entries.filter((p) =>
      game.cover.every((b) => distance(b, p) > 32),
    );
    Object.assign(
      game.ship,
      safe.sort((a, b) => distance(a, game.ship) - distance(b, game.ship))[0],
    );
  }
  game.navigation = null;
}

// Clearance is conservative so the corners of raised blocks stay impassable.
function open(game, x, y, radius) {
  return game.cover.every(
    (b) => Math.abs(x - b.x) >= radius + 13 || Math.abs(y - b.y) >= radius + 13,
  );
}
const step = 20,
  width = 19;
function navigation(game) {
  if (game.navigation) return game.navigation;
  const radius = game.wave === 3 ? 30 : 17;
  const cells = Array.from({ length: width * width }, (_, id) => {
    const x = step * (1 + (id % width)),
      y = step * (1 + Math.floor(id / width));
    if (Math.min(x, y, 400 - x, 400 - y) < radius) return null;
    return open(game, x, y, radius) ? { x, y, id } : null;
  });
  for (const cell of cells) {
    if (!cell) continue;
    const i = cell.id;
    cell.edges = [i - width, i + width];
    if (i % width) cell.edges.push(i - 1);
    if (i % width < width - 1) cell.edges.push(i + 1);
    cell.edges = cell.edges.filter((j) => cells[j]);
    // Cut diagonally only where both adjacent sides are clear.
    for (const dx of [-1, 1])
      for (const dy of [-width, width]) {
        if (
          cell.edges.includes(i + dx) &&
          cell.edges.includes(i + dy) &&
          cells[i + dx + dy]
        )
          cell.edges.push(i + dx + dy);
      }
  }
  game.navigation = cells;
  return cells;
}

export function placeNode(game, node, random) {
  const cells = navigation(game).filter(Boolean);
  let best = -Infinity;
  for (const p of cells) {
    const away = distance(p, game.ship);
    const space = Math.min(155, ...game.nodes.map((n) => distance(n, p)));
    const score = Math.min(away, 190) + space + random() * 60;
    if (score > best) {
      best = score;
      node.x = p.x;
      node.y = p.y;
    }
  }
}

// Score a short horizon of reachable positions. A node can round a corner to
// regain sight of the ship, but never snaps through the intervening cover.
function plan(game, node) {
  const cells = navigation(game);
  const start =
    Math.round((node.y - step) / step) * width +
    Math.round((node.x - step) / step);
  const queue = [start],
    parent = new Map([[start, null]]);
  let target = start,
    best = -Infinity;
  const ship = game.ship;
  const hunter = node.pattern === "fan",
    flanker = node.pattern === "halo";
  const range = game.wave === 3 ? 170 : hunter ? 95 : flanker ? 140 : 200;
  const tx = ship.x + ship.vx * 0.3,
    ty = ship.y + ship.vy * 0.3;
  const dx = node.x - ship.x,
    dy = node.y - ship.y;
  for (let i = 0; i < queue.length; i++) {
    const cell = cells[queue[i]];
    const travel = distance(node, cell);
    if (travel > 145) continue;
    const vx = tx - cell.x,
      vy = ty - cell.y;
    const sight = game.cover.every((b) => {
      const t = Math.max(
        0,
        Math.min(
          1,
          ((b.x - cell.x) * vx + (b.y - cell.y) * vy) /
            (vx * vx + vy * vy || 1),
        ),
      );
      return Math.hypot(cell.x + t * vx - b.x, cell.y + t * vy - b.y) > 19;
    });
    const lateral =
      ((cell.y - ship.y) * dx - (cell.x - ship.x) * dy) /
      Math.max(1, Math.hypot(dx, dy));
    const crowd = game.nodes.some((n) => n !== node && distance(n, cell) < 65);
    const edge = Math.min(cell.x, cell.y, 400 - cell.x, 400 - cell.y);
    const score =
      (sight ? 95 : 0) -
      Math.max(0, 75 - edge) * 0.7 -
      Math.abs(Math.hypot(vx, vy) - range) +
      node.spin * lateral * (flanker ? 0.85 : 0.3) -
      (crowd ? 110 : 0) +
      18 * Math.sin(node.phase + cell.id * 7 + node.decisions);
    if (score > best) {
      best = score;
      target = cell.id;
    }
    for (const j of cell.edges) {
      if (parent.has(j)) continue;
      if (
        game.nodes.some(
          (n) => n !== node && distance(n, cells[j]) < (n.locked ? 52 : 37),
        )
      )
        continue;
      parent.set(j, cell.id);
      queue.push(j);
    }
  }
  const route = [];
  for (let i = target; i !== start; i = parent.get(i)) route.push(i);
  node.route = route;
  node.decisions++;
  if (node.decisions % 4 === 0) node.spin *= -1;
  node.think = 0.7 + 0.25 * Math.sin(node.phase + node.decisions);
}

export function steer(game, node, dt) {
  if (node.relay) return;
  node.think -= dt;
  if (
    node.think <= 0 &&
    (!node.route.length || (node.x % step === 0 && node.y % step === 0))
  )
    plan(game, node);
  if (!node.route.length) return;
  const next = navigation(game)[node.route.at(-1)];
  const length = distance(node, next);
  const move = Math.min(length, node.speed * dt);
  const x = node.x + ((next.x - node.x) * move) / length;
  const y = node.y + ((next.y - node.y) * move) / length;
  if (
    game.nodes.some(
      (n) =>
        n !== node && Math.hypot(n.x - x, n.y - y) < node.radius + n.radius,
    )
  ) {
    node.route = [];
    node.think = 0.15;
    return;
  }
  node.x = x;
  node.y = y;
  if (move === length) {
    node.x = next.x;
    node.y = next.y;
    node.route.pop();
  }
}
