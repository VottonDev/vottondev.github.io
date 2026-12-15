import { useEffect, useRef, useState } from "react";
import { advance, createGame, size } from "./uplink.mjs";
import { createRenderer, unproject } from "./arena.mjs";
import { createGameAudio } from "./uplinkAudio.mjs";
import { soundtrack, startMusic } from "./uplinkMusic.mjs";

const messages = {
  ready: "Break all three locks",
  paused: "Connection suspended",
  lost: "Signal lost",
  won: "[I] Signal restored",
};

export default function Uplink({ audio, bestTime, onWin, onExit }) {
  const canvas = useRef(null);
  const game = useRef(null);
  const renderer = useRef(null);
  const [mode, setMode] = useState("ready");
  const [hud, setHud] = useState({ wave: 1, lives: 3 });
  const running = mode === "running";

  const musicContext = useRef(null);
  const mixer = useRef(null);
  useEffect(() => {
    soundtrack();
  }, []);
  useEffect(() => {
    if (!running) return;
    let cancelled = false,
      stop;
    soundtrack().then((player) => {
      if (!cancelled)
        stop = startMusic(player, musicContext.current, game.current);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [running]);

  function enableSound() {
    mixer.current ||= createGameAudio(audio.context());
  }
  function silence() {
    mixer.current?.dispose();
    mixer.current = null;
  }
  useEffect(() => () => mixer.current?.dispose(), []);
  function toggleSound() {
    if (audio.sound) silence();
    else enableSound();
    audio.toggleSound();
    if (running) canvas.current.focus();
  }
  function toggle(fresh = false) {
    if (running) return setMode("paused");
    musicContext.current = audio.context();
    if (mode !== "paused") silence();
    if (audio.sound) enableSound();
    if (mode !== "paused") {
      mixer.current?.play("start");
      game.current = createGame(fresh ? undefined : game.current?.seed);
      setHud({ wave: 1, lives: 3 });
    }
    setMode("running");
    canvas.current.focus();
  }

  const win = useRef(onWin);
  useEffect(() => {
    win.current = onWin;
  });
  useEffect(() => {
    const el = canvas.current;
    const paint = (renderer.current ||= createRenderer(el));
    const g = (game.current ||= createGame());
    const sticks = new Map();
    paint(g, sticks);
    if (!running) return;

    const keys = new Set();
    let mouse,
      trigger = false,
      tapped = false,
      frame,
      elapsed = 0,
      last = performance.now();
    function key(event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const name = event.key.toLowerCase();
      if (name === "p" && event.type === "keydown" && !event.repeat)
        setMode("paused");
      if (
        ![
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
          " ",
          "shift",
          "w",
          "a",
          "s",
          "d",
        ].includes(name)
      )
        return;
      if (name === " " && event.type === "keydown" && event.target !== el)
        return;
      event.preventDefault();
      if (name === " " && event.type === "keydown" && !event.repeat)
        tapped = true;
      if (event.type === "keydown") keys.add(name);
      else keys.delete(name);
    }
    function steer(event) {
      const down = event.type === "pointerdown";
      if (down && event.button !== 0) return;
      const rect = el.getBoundingClientRect();
      const x = ((event.clientX - rect.left) * size) / rect.width;
      const y = ((event.clientY - rect.top) * size) / rect.height;
      if (down) {
        el.focus();
        el.setPointerCapture(event.pointerId);
      }
      if (event.pointerType !== "touch") {
        mouse = unproject(x, y);
        if (down) trigger = tapped = true;
        return;
      }
      if (down) {
        const role = x < size / 2 ? "move" : "aim";
        if (![...sticks.values()].some((s) => s.role === role))
          sticks.set(event.pointerId, { role, x, y, dx: 0, dy: 0 });
      }
      const stick = sticks.get(event.pointerId);
      if (!stick) return;
      const length = Math.max(24, Math.hypot(x - stick.x, y - stick.y));
      stick.dx = (x - stick.x) / length;
      stick.dy = (y - stick.y) / length;
    }
    function release(event) {
      sticks.delete(event.pointerId);
      if (event.pointerType !== "touch") trigger = false;
    }
    function controls() {
      const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
      let x = axis("d", "a"),
        y = axis("s", "w");
      let ax = axis("arrowright", "arrowleft"),
        ay = axis("arrowdown", "arrowup");
      let firing = keys.has(" ") || trigger || tapped;
      for (const stick of sticks.values()) {
        if (stick.role === "move") {
          x = stick.dx;
          y = stick.dy;
        } else if (Math.hypot(stick.dx, stick.dy) > 0.2) {
          ax = stick.dx;
          ay = stick.dy;
          firing = true;
        }
      }
      let aim;
      if (ax || ay) {
        aim = Math.atan2(ay, ax);
        mouse = null;
      } else if (mouse)
        aim = Math.atan2(mouse[1] - g.ship.y, mouse[0] - g.ship.x);
      const length =
        Math.max(1, Math.hypot(x, y)) * (keys.has("shift") ? 2.4 : 1);
      return { dx: x / length, dy: y / length, aim, firing };
    }
    function pause() {
      setMode("paused");
    }
    function cue(kind, x) {
      mixer.current?.play(kind, x);
    }
    function tick(now) {
      elapsed += Math.min((now - last) / 1000, 0.1);
      last = now;
      const { lives } = g.ship,
        wave = g.wave;
      // Keep collisions and fire rates independent of the refresh rate.
      while (elapsed >= 1 / 60) {
        const { dx, dy, aim, firing } = controls();
        advance(g, 1 / 60, dx, dy, aim, firing, cue);
        tapped = false;
        elapsed -= 1 / 60;
      }
      paint(g, sticks);

      if (lives !== g.ship.lives || wave !== g.wave) {
        setHud({ lives: g.ship.lives, wave: g.wave });
      }
      if (g.result) {
        setMode(g.result);
        cue(g.result);
        if (g.result === "won") win.current(g.time);
      } else frame = requestAnimationFrame(tick);
    }
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", pause);
    el.addEventListener("pointerdown", steer);
    el.addEventListener("pointermove", steer);
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", release);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", pause);
      el.removeEventListener("pointerdown", steer);
      el.removeEventListener("pointermove", steer);
      el.removeEventListener("pointerup", release);
      el.removeEventListener("pointercancel", release);
      el.removeEventListener("lostpointercapture", release);
    };
  }, [running]);

  const run = game.current;
  return (
    <section className="uplink">
      <header>
        <strong>07 / UPLINK</strong>
        <span aria-live="polite">
          Wave {hud.wave}/3 · {hud.lives} HP
        </span>
        <button
          onClick={toggleSound}
          aria-pressed={audio.sound}
          aria-label="Interface sound"
        >
          {audio.sound ? "SFX on" : "SFX off"}
        </button>
        <button onClick={onExit}>Exit ×</button>
      </header>
      <div className="arena">
        <canvas
          ref={canvas}
          width="800"
          height="800"
          tabIndex={0}
          aria-label="Uplink arena. WASD moves, arrows aim, Space fires. Shift slows movement. P pauses."
        />
        {!running && (
          <div className="uplink-status">
            <small>
              {mode === "ready"
                ? "STATION 07 / LINK TEST"
                : "STATION 07 / UPLINK"}
            </small>
            <strong role="status">{messages[mode]}</strong>
            {mode === "ready" && (
              <span>
                Destroy the nodes. Survive three waves.
                <br />
                Break striped cover. Crossed walls hold.
              </span>
            )}
            {run?.result && (
              <div className="run-report">
                <span>
                  {run.time.toFixed(2)}s · Wave {run.wave}/3
                </span>
                <span>
                  {run.hits} hits · {run.intercepted} rings broken
                </span>
                <span>
                  {run.fired
                    ? Math.round(
                        (100 * (run.hits + run.intercepted)) / run.fired,
                      )
                    : 0}
                  % accuracy
                </span>
              </div>
            )}
            {bestTime && <small>Best clear · {bestTime.toFixed(2)}s</small>}
            <div className="uplink-actions">
              <button
                autoFocus
                onKeyDown={(e) => {
                  if (e.repeat) e.preventDefault();
                }}
                onClick={() => toggle()}
              >
                {mode === "ready"
                  ? "Connect"
                  : mode === "paused"
                    ? "Resume"
                    : "Retry"}
              </button>
              {run?.result && (
                <button onClick={() => toggle(true)}>New run</button>
              )}
            </div>
          </div>
        )}
      </div>
      <div className="uplink-controls">
        <span>
          <span className="keys">
            WASD move · Shift slow · Click to fire
            <br />
            Mouse or arrows aim · Space fires
          </span>
          <span className="touch">
            Drag left half to move
            <br />
            Drag right half to aim and fire
          </span>
          <br />
          {hud.wave === 2
            ? "Clear escorts to unlock the relay"
            : "○ Break rings · ● Dodge cores"}
        </span>
        {running && <button onClick={() => toggle()}>Pause</button>}
      </div>
    </section>
  );
}
