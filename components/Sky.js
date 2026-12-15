import { useEffect, useRef, useState } from "react";
import { Globe } from "./Globe";

// Approximate phase relative to the new moon of 6 January 2000.
function phaseNow() {
  const cycles =
    (Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / (29.53059 * 86400000);
  return cycles - Math.floor(cycles);
}

export function Moon({ onClick }) {
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const update = () => setPhase(phaseNow());
    update();
    const id = setInterval(update, 3600000);
    return () => clearInterval(id);
  }, []);
  const cosine = Math.cos(phase * 2 * Math.PI);
  const side = phase < 0.5 ? 1 : 0;
  return (
    <button
      className="moon"
      type="button"
      onClick={onClick}
      aria-label="Open lunar archive"
      title="Lunar archive"
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r="48"
          stroke="currentColor"
          fill="none"
          strokeDasharray="1 5"
        />
        <circle
          cx="50"
          cy="50"
          r="36"
          stroke="currentColor"
          fill="var(--sky)"
        />
        <path
          fill="currentColor"
          d={`M50 14 A36 36 0 0 ${side} 50 86 A${Math.abs(cosine * 36)} 36 0 0 ${cosine > 0 ? 1 - side : side} 50 14`}
        />
        <g fill="var(--sky)" opacity=".16">
          <circle cx="34" cy="42" r="11" />
          <circle cx="65" cy="58" r="7" />
          <circle cx="58" cy="30" r="5" />
        </g>
      </svg>
    </button>
  );
}

export default function Sky({ route }) {
  const sky = useRef(null);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    function drift(event) {
      if (motion.matches || event.pointerType !== "mouse") return;
      sky.current.style.setProperty(
        "--dx",
        (event.clientX / innerWidth - 0.5) * 14 + "px",
      );
      sky.current.style.setProperty(
        "--dy",
        (event.clientY / innerHeight - 0.5) * 10 + "px",
      );
    }
    window.addEventListener("pointermove", drift);
    return () => window.removeEventListener("pointermove", drift);
  }, []);
  return (
    <div className="sky" ref={sky} aria-hidden="true">
      <div className="dust">
        {Array.from({ length: 24 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 100) + "%",
              top: ((i * 67) % 100) + "%",
              animationDelay: -i * 3.4 + "s",
              animationDuration: 28 + (i % 7) * 5 + "s",
            }}
          />
        ))}
      </div>
      <div className="meteor" />
      <Globe route={route} />
    </div>
  );
}
