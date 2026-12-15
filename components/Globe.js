import { useEffect, useRef } from "react";
import rows from "./land.json";

const rad = Math.PI / 180;
const tilt = 26 * rad;
const sinTilt = Math.sin(tilt),
  cosTilt = Math.cos(tilt);

// Natural Earth land samples, evenly spaced along each latitude.
function point(lon, lat) {
  const radius = Math.cos(lat * rad);
  return [
    radius * Math.sin(lon * rad),
    Math.sin(lat * rad),
    radius * Math.cos(lon * rad),
  ];
}
const land = rows.flatMap(([lat, longitudes]) =>
  longitudes.map((lon) => point(lon, lat)),
);
const grid = [];
for (let lon = 0; lon < 360; lon += 15)
  grid.push(Array.from({ length: 91 }, (_, i) => point(lon, i * 2 - 90)));
for (let lat = -75; lat <= 75; lat += 15)
  grid.push(Array.from({ length: 181 }, (_, i) => point(i * 2, lat)));

function Earth() {
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame,
      last = 0,
      angle = 20 * rad;
    // Paint coverage directly into one reusable buffer. Thousands of tiny
    // arcs in a single canvas path are expensive to rasterize.
    const size = el.width;
    const scale = size / 2;
    const image = ctx.createImageData(size, size);
    const pixels = image.data;
    const roll = -13 * rad;
    const dx = scale * Math.cos(roll);
    const dy = scale * Math.sin(roll);

    function dot(x, y, radius) {
      const edge = radius + 0.5;
      const left = Math.max(0, Math.ceil(x - edge));
      const right = Math.min(size - 1, Math.floor(x + edge));
      const bottom = Math.min(size - 1, Math.floor(y + edge));
      for (let j = Math.max(0, Math.ceil(y - edge)); j <= bottom; j++) {
        const row = (j - y) ** 2;
        for (let i = left; i <= right; i++) {
          const distance = Math.sqrt(row + (i - x) ** 2);
          const alpha = (j * size + i) * 4 + 3;
          pixels[alpha] = Math.max(pixels[alpha], 255 * (edge - distance));
        }
      }
    }

    // Scan along the longer axis, shading the nearest pixel and its
    // two neighbours by their perpendicular distance to the grid line.
    function segment(x0, y0, x1, y1) {
      const steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
      const start = steep ? y0 : x0;
      const end = steep ? y1 : x1;
      if (start === end) return;
      const slope = (steep ? x1 - x0 : y1 - y0) / (end - start);
      const normal = 1 / Math.sqrt(1 + slope * slope);
      const last = Math.min(size - 1, Math.round(Math.max(start, end)));
      for (
        let i = Math.max(0, Math.round(Math.min(start, end)));
        i <= last;
        i++
      ) {
        const center = (steep ? x0 : y0) + (i - start) * slope;
        const middle = Math.round(center);
        for (let j = middle - 1; j <= middle + 1; j++) {
          if (j < 0 || j >= size) continue;
          const alpha = (steep ? j * size + i : i * size + j) * 4 + 3;
          const coverage = Math.min(
            1,
            0.5 + 0.002 * scale - Math.abs(j - center) * normal,
          );
          pixels[alpha] = Math.max(pixels[alpha], 255 * 0.42 * coverage);
        }
      }
    }

    function draw(now) {
      if (!reduced.matches) frame = requestAnimationFrame(draw);
      if (last && now - last < 40) return;
      // Decrease the longitude facing the viewer so the land moves east.
      if (last) angle -= (Math.min(now - last, 100) * 2 * Math.PI) / 150000;
      last = now;
      const sin = Math.sin(angle),
        cos = Math.cos(angle);
      // Rotate around the polar axis, tilt towards the viewer and cull the far side.
      let x, y;
      function project([east, north, front]) {
        const depth = front * cos + east * sin;
        const u = east * cos - front * sin;
        const v = depth * sinTilt - north * cosTilt;
        x = scale - 0.5 + u * dx - v * dy;
        y = scale - 0.5 + u * dy + v * dx;
        return depth * cosTilt + north * sinTilt;
      }
      for (let i = 3; i < pixels.length; i += 4) pixels[i] = 0;
      for (const line of grid) {
        let visible = false,
          prevX,
          prevY;
        for (const p of line) {
          if (project(p) < 0) {
            visible = false;
            continue;
          }
          if (visible) segment(prevX, prevY, x, y);
          prevX = x;
          prevY = y;
          visible = true;
        }
      }
      for (const p of land) {
        const depth = project(p);
        if (depth > 0) dot(x, y, 0.0085 * scale * Math.sqrt(depth));
      }
      ctx.putImageData(image, 0, 0);
    }
    function restart() {
      cancelAnimationFrame(frame);
      // Resolve the theme colour once, including on reduced-motion redraws.
      ctx.fillStyle = getComputedStyle(el).color;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      for (let i = 0; i < pixels.length; i += 4) {
        pixels[i] = r;
        pixels[i + 1] = g;
        pixels[i + 2] = b;
      }
      last = 0;
      draw(performance.now());
    }
    const observer = new MutationObserver(restart);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    reduced.addEventListener("change", restart);
    restart();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener("change", restart);
    };
  }, []);
  return <canvas ref={canvas} width="600" height="600" />;
}
const routes = [
  "M181 134 Q259 41 303 182",
  "M203 223 Q268 68 283 130",
  "M175 196 Q285 96 268 255",
  "M186 102 Q343 127 251 210",
  "M168 218 Q278 323 301 151",
];
export function Globe({ route }) {
  return (
    <div className="globe">
      <Earth />
      <svg
        viewBox="0 0 400 360"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth=".65"
      >
        <defs>
          <radialGradient id="atmos">
            <stop stopColor="currentColor" stopOpacity=".01" />
            <stop offset=".86" stopColor="currentColor" stopOpacity=".09" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".28" />
          </radialGradient>
        </defs>
        <path
          opacity=".34"
          strokeDasharray="2 4"
          d="M0 180H400M200 0V360M64 44L336 316M64 316L336 44"
        />
        <circle cx="200" cy="180" r="155" opacity=".35" />
        <circle
          cx="200"
          cy="180"
          r="149"
          strokeWidth="6"
          strokeDasharray=".8 4.4"
          opacity=".55"
        />
        <circle cx="200" cy="180" r="128" strokeDasharray="2 4" />
        <circle cx="200" cy="180" r="120" fill="url(#atmos)" />
        {route != null && (
          <g key={route} className="route">
            <path d={routes[route]} opacity=".45" />
            <path
              d={routes[route]}
              pathLength="100"
              strokeWidth="1.7"
              className="signal"
            />
          </g>
        )}
        <g className="orbit">
          <ellipse
            cx="200"
            cy="180"
            rx="185"
            ry="56"
            transform="rotate(-26 200 180)"
          />
          <ellipse
            cx="200"
            cy="180"
            rx="176"
            ry="71"
            transform="rotate(38 200 180)"
            opacity=".55"
          />
          <circle cx="34" cy="261" r="4" fill="currentColor" />
          <circle cx="34" cy="261" r="8" />
          <circle cx="339" cy="286" r="3" fill="currentColor" />
        </g>
        <path d="M190 112L255 47H350M160 230L85 305H25" />
        <g fill="currentColor">
          <circle cx="190" cy="112" r="3" />
          <circle cx="160" cy="230" r="3" />
          <rect x="347" y="44" width="6" height="6" />
          <rect x="22" y="302" width="6" height="6" />
        </g>
        <circle className="ping" cx="190" cy="112" r="9" />
        <path
          d="M45 173v14m-7-7h14M355 173v14m-7-7h14M193 25h14m-7-7v14M193 335h14m-7-7v14"
          strokeWidth="1.3"
        />
      </svg>
    </div>
  );
}
