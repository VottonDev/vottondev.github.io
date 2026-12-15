import { useEffect, useRef, useState } from "react";
import { openings, closings, validPair } from "./messages.mjs";

const key = "votton-last-note";
export default function Relay({ onSent }) {
  const panel = useRef(null);
  const [note, setNote] = useState("Listening…");
  const [preview, setPreview] = useState(false);
  const [state, setState] = useState("loading");
  const [pair, setPair] = useState([0, 0]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/transmission", { signal: controller.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const { latest, preview } = await r.json();
        if (controller.signal.aborted) return;
        setPreview(preview);
        let mine;
        try {
          mine = localStorage.getItem(key);
        } catch {}
        if (!latest) setNote("No signal yet. You can leave the first note.");
        else if (latest.id === mine)
          setNote("Your last note is still on the air.");
        else if (validPair(latest.pair))
          setNote(
            "“" +
              openings[latest.pair[0]] +
              " " +
              closings[latest.pair[1]] +
              "”",
          );
        else throw Error();
        setState("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setNote("Relay offline. Try again later.");
          setState("offline");
        }
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (state === "ready") panel.current.scrollIntoView({ block: "nearest" });
  }, [state]);
  async function send() {
    setState("sending");
    try {
      const response = await fetch("/api/transmission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pair),
      });
      if (!response.ok) throw Error();
      const { latest } = await response.json();
      try {
        localStorage.setItem(key, latest.id);
      } catch {}
      setNote("Sent. Your note is now on the air.");
      setState("sent");
      onSent();
    } catch {
      setState("ready");
      setNote("Transmission failed. Please try again.");
    }
  }
  return (
    <section ref={panel} className="relay">
      <h2>Incoming transmission</h2>
      <p role="status">{note}</p>
      {preview && (
        <small>
          Local preview · Only browsers on this development server share notes.
        </small>
      )}
      {["ready", "sending"].includes(state) && (
        <>
          <p>
            Choose two preset phrases. Your note will replace the current one.
          </p>
          {[openings, closings].map((options, i) => (
            <select
              key={i}
              aria-label={i ? "Closing" : "Opening"}
              value={pair[i]}
              onChange={(e) =>
                setPair(
                  pair.map((n, j) => (i === j ? Number(e.target.value) : n)),
                )
              }
            >
              {options.map((text, k) => (
                <option value={k} key={text}>
                  {text}
                </option>
              ))}
            </select>
          ))}
          <button type="button" disabled={state === "sending"} onClick={send}>
            Transmit ↗
          </button>
        </>
      )}
    </section>
  );
}
