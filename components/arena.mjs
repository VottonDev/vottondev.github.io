import { size } from "./uplink.mjs";

const tau = Math.PI * 2;
const center = size / 2;
const tilt = Math.PI / 6;
const up = Math.sin(tilt),
  forward = Math.cos(tilt);
const distance = 800,
  focal = 630;

// The play plane is z = 0. All moving objects hover over the deck below it.
export function project(x, y, z = 0) {
  const scale = focal / (distance - (y - center) * up - z * forward);
  return [
    center + (x - center) * scale,
    180 + ((y - center) * forward - z * up) * scale,
    scale,
  ];
}

export function unproject(x, y) {
  const depth = ((y - 180) * distance) / (focal * forward + (y - 180) * up);
  return [
    center + ((x - center) * (distance - depth * up)) / focal,
    center + depth,
  ];
}

export function createRenderer(canvas) {
  // Keep the high-resolution deck affordable on small screens.
  const resolution = Math.min(
    1200,
    Math.ceil(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1.5)),
  );
  canvas.width = canvas.height = Math.max(800, resolution);
  const ctx = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const style = getComputedStyle(canvas);
  const ink = style.color,
    sky = style.getPropertyValue("--sky").trim();
  const accent = style.getPropertyValue("--hover").trim();
  ctx.setTransform(canvas.width / size, 0, 0, canvas.height / size, 0, 0);
  ctx.lineJoin = "round";

  function path(points) {
    ctx.beginPath();
    for (const [x, y, z] of points) {
      const [u, v] = project(x, y, z);
      ctx.lineTo(u, v);
    }
  }
  function line(points, alpha = 1, width = 1) {
    path(points);
    ctx.strokeStyle = ink;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function face(points, light, edge = 0.5) {
    path(points);
    ctx.closePath();
    ctx.fillStyle = sky;
    ctx.fill();
    ctx.fillStyle = ctx.strokeStyle = ink;
    ctx.globalAlpha = light;
    ctx.fill();
    ctx.globalAlpha = edge;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function ring(x, y, z, r, angle = 0, arc = tau) {
    const count = Math.ceil(arc * 8);
    return Array.from({ length: count + 1 }, (_, i) => {
      const a = angle + (i * arc) / count;
      return [x + r * Math.cos(a), y + r * Math.sin(a), z];
    });
  }

  // Cache the stationary geometry at the canvas resolution.
  const deck = document.createElement("canvas");
  deck.width = canvas.width;
  deck.height = canvas.height;
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);
  for (let i = -200; i <= 600; i += 40) {
    line(
      [
        [i, -200, -65],
        [i, 600, -65],
      ],
      0.08,
    );
    line(
      [
        [-200, i, -65],
        [600, i, -65],
      ],
      0.08,
    );
  }
  face(
    [
      [0, 400, -12],
      [400, 400, -12],
      [400, 400, -36],
      [0, 400, -36],
    ],
    0.16,
  );
  for (let i = 0; i < 400; i += 10)
    line(
      [
        [i, 400, -13],
        [i, 400, -35],
      ],
      0.25,
    );
  face(
    [
      [0, 0, -12],
      [400, 0, -12],
      [400, 400, -12],
      [0, 400, -12],
    ],
    0.035,
  );
  for (let i = 0; i <= 400; i += 25) {
    line(
      [
        [i, 0, -12],
        [i, 400, -12],
      ],
      i % 100 ? 0.09 : 0.19,
    );
    line(
      [
        [0, i, -12],
        [400, i, -12],
      ],
      i % 100 ? 0.09 : 0.19,
    );
  }
  for (const r of [60, 65, 155]) line(ring(200, 200, -12, r), 0.2);
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48;
    line(
      [155, i % 6 ? 159 : 165].map((r) => [
        200 + r * Math.cos(a),
        200 + r * Math.sin(a),
        -12,
      ]),
      0.38,
    );
  }
  for (const x of [0, 400]) {
    const outer = x ? 406 : -6;
    for (let y = 0; y < 400; y += 50) {
      face(
        [
          [x, y, -12],
          [x, y + 46, -12],
          [x, y + 46, 1],
          [x, y, 1],
        ],
        0.18,
      );
      face(
        [
          [x, y, 1],
          [outer, y, 1],
          [outer, y + 46, 1],
          [x, y + 46, 1],
        ],
        0.5,
      );
    }
  }
  deck.getContext("2d").drawImage(canvas, 0, 0);

  function pillar({ x, y, health, solid }) {
    const corner = (a, b, z) => [x + a * 13, y + b * 13, z];
    const top = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => corner(a, b, 12));
    const side = x < 200 ? 1 : -1;
    face(
      [
        corner(side, -1, -12),
        corner(side, 1, -12),
        corner(side, 1, 12),
        corner(side, -1, 12),
      ],
      0.3,
    );
    face([corner(-1, 1, -12), corner(1, 1, -12), top[2], top[3]], 0.16);
    face(top, solid ? 0.08 : 0.42, 0.9);
    if (solid) {
      line([top[0], top[2]], 0.65);
      line([top[1], top[3]], 0.65);
      return;
    }
    for (let i = 0; i < health; i++)
      line(
        [
          [x - 9 + i * 5, y + 6, 13],
          [x - 6 + i * 5, y - 6, 13],
        ],
        1,
        1.5,
      );
  }

  function node(n, time) {
    const { x, y, radius: r } = n;
    const angle = time + n.phase;
    if (n.locked) {
      line(ring(x, y, 0, 29), 1, 2);
      line(ring(x, y, 0, 32), 0.65);
    }
    // A contracting ring gives advance warning even with the sound off.
    if (!n.remaining && n.cooldown < 0.32)
      line(
        ring(x, y, 0, r + 7 + (reduced.matches ? 0 : n.cooldown * 45)),
        0.85,
        1.4,
      );
    for (let i = 0; i < 4; i++)
      line(ring(x, y, 0, r + 5, angle + (i * tau) / 4, 1.1), 0.85, 2);
    // A rotating octahedron with four equatorial vertices and two poles.
    const vertices = [0, 1, 2, 3].map((i) => {
      const a = angle + (i * tau) / 4;
      return [x + r * Math.cos(a), y + r * Math.sin(a), 0];
    });
    const faces = [];
    for (let i = 0; i < 4; i++) {
      const a = vertices[i],
        b = vertices[(i + 1) % 4];
      for (const sign of [-1, 1]) {
        const z = sign * r * 1.15;
        const light =
          0.36 + 0.22 * sign + 0.19 * Math.cos(angle + ((i + 1) * tau) / 4);
        faces.push({
          points: [a, b, [x, y, z]],
          depth: (a[1] + b[1]) * up + z * forward,
          light,
        });
      }
    }
    faces.sort((a, b) => a.depth - b.depth);
    for (const f of faces) face(f.points, n.flash > time ? 1 : f.light, 0.92);
    const [u, v, s] = project(x, y);
    ctx.fillStyle = ink;
    ctx.fillRect(
      u - r * s,
      v + (r + 10) * s,
      (2 * r * s * n.health) / n.maxHealth,
      1.8,
    );
  }

  function shipModel(ship, cooldown) {
    const { x, y, angle } = ship;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const local = (a, b, z) => [x + a * c - b * s, y + a * s + b * c, z];
    if (ship.shield > 0) line(ring(x, y, 0, 19), 0.9, 1.5);
    line([local(18, 0, 0), local(52, 0, 0)], 0.55);
    if (cooldown > 0.065 && !reduced.matches) {
      const length = (cooldown - 0.065) * 175;
      line([local(17, -length / 2, 0), local(17, length / 2, 0)], 0.95, 1.6);
      line([local(17, 0, 0), local(17 + length, 0, 0)], 1, 2.2);
    }
    for (const side of [-1, 1]) {
      face(
        [local(17, 0, 0), local(-12, side * 12, -3), local(-6, 0, 6)],
        side > 0 ? 0.55 : 1,
        1,
      );
      face(
        [local(-12, side * 12, -3), local(-7, side * 3, 0), local(-6, 0, 6)],
        0.25,
      );
    }
    // The centre dot shows the collision radius, excluding the wings.
    const [u, v, scale] = project(x, y);
    ctx.beginPath();
    ctx.arc(u, v, 4 * scale, 0, tau);
    ctx.fillStyle = sky;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    ctx.stroke();
    line([local(-8, 0, 0), local(-15, 0, 0)], 0.8, 2);
  }

  function feedback(game) {
    for (const effect of game.effects) {
      const { kind, x, y, start } = effect;
      const t = (game.time - start) / 0.4;
      const heavy = kind === "break" || kind === "damage";
      if (kind === "damage") {
        ctx.strokeStyle = ink;
        ctx.globalAlpha = 0.7 * (1 - t);
        ctx.lineWidth = 6;
        ctx.strokeRect(0, 0, size, size);
        ctx.globalAlpha = 1;
      }
      if (reduced.matches) continue;
      const radius = (heavy ? 42 : 17) * (1 - (1 - t) ** 3);
      if (heavy || kind === "deflect")
        line(ring(x, y, 0, radius), 0.75 * (1 - t), 1.5);
      const count = heavy ? 12 : 5;
      for (let i = 0; i < count; i++) {
        const a = (i * tau) / count + start;
        const point = (r) => [
          x + Math.cos(a) * r,
          y + Math.sin(a) * r,
          (i % 4) * 18 * t * (1 - t),
        ];
        const r = radius * (0.7 + (i % 3) * 0.24);
        line([point(r), point(r + 7 * (1 - t))], 1 - t, 1.6);
      }
    }
    ctx.fillStyle = ink;
    ctx.font = "bold 10px Plex, monospace";
    ctx.textAlign = "left";
    ctx.fillText(game.time.toFixed(2) + "s", 12, 21);
    ctx.textAlign = "center";
    if (game.time - game.waveStart < 1.5)
      ctx.fillText(
        "0" + game.wave + " / " + game.layout.toUpperCase(),
        200,
        21,
      );
    else if (game.wave === 2)
      ctx.fillText(
        game.nodes.some((n) => n.locked)
          ? "CLEAR THE ESCORTS"
          : "RELAY EXPOSED",
        200,
        21,
      );
    else if (game.wave === 3 && game.nodes.length) {
      const core = game.nodes[0];
      ctx.fillText(
        core.health <= core.maxHealth / 2 ? "OVERDRIVE" : "THE CORE",
        200,
        21,
      );
    }
    ctx.textAlign = "right";
    ctx.fillText(
      game.nodes.length + " " + (game.nodes.length === 1 ? "NODE" : "NODES"),
      388,
      21,
    );
  }

  return (game, sticks) => {
    ctx.drawImage(deck, 0, 0, size, size);
    const { ship, nodes, shots, time } = game;
    for (const item of [ship, ...nodes]) {
      const [u, v, s] = project(item.x + 4, item.y + 4, -12);
      ctx.fillStyle = sky;
      ctx.beginPath();
      ctx.ellipse(
        u,
        v,
        (item.radius || 12) * s,
        (item.radius || 12) * s * 0.65,
        0,
        0,
        tau,
      );
      ctx.fill();
    }
    for (const n of nodes) node(n, time);
    for (const block of game.cover) pillar(block);
    for (const shot of shots) {
      const { x, y, vx, vy, kind } = shot;
      if (kind === "pulse") {
        line(
          [
            [x, y, 0],
            [x - vx * 0.03, y - vy * 0.03, 0],
          ],
          1,
          2.5,
        );
        continue;
      }
      const [u, v, s] = project(x, y);
      ctx.beginPath();
      ctx.arc(u, v, 5 * s, 0, tau);
      ctx.fillStyle = kind === "solid" ? accent : sky;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    shipModel(ship, game.cooldown);
    feedback(game);
    for (const stick of sticks.values()) {
      ctx.strokeStyle = ctx.fillStyle = ink;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(stick.x, stick.y, 26, 0, tau);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(stick.x + stick.dx * 22, stick.y + stick.dy * 22, 7, 0, tau);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  };
}
