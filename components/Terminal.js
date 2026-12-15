import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Moon } from "./Sky";
import Relay from "./Relay";
import { titles, logs, philosophy, hidden, fish, filters } from "./archive";

const Uplink = dynamic(() => import("./Uplink"), {
  loading: () => <p>Connecting…</p>,
});

const sequence = "↑↑↓↓←→←→ba";
const arrows = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
};
const badges = ["Code breaker", "Echo received", "Still here"];
const storageKey = "votton-terminal";
const fresh = {
  awards: [],
  endings: [],
  found: [],
  read: [],
  theme: "amber",
  visits: 1,
};

function load() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey));
  } catch {}
  const data = { ...fresh };
  for (const key of ["awards", "endings", "found", "read"]) {
    if (Array.isArray(saved?.[key]))
      data[key] = saved[key].filter((item) => typeof item === "string");
  }
  if (filters.includes(saved?.theme)) data.theme = saved.theme;
  if (Number.isFinite(saved?.bestTime) && saved.bestTime > 0)
    data.bestTime = saved.bestTime;
  if (saved?.reborn) data.reborn = true;
  if (saved?.last) {
    data.visits = (Number(saved.visits) || 1) + 1;
    if (data.endings.length && !data.endings.includes("Y"))
      data.endings.push("Y");
  }
  data.last = Date.now();
  const days = Math.floor((data.last - saved?.last) / 86400000);
  const greeting =
    days >= 7
      ? days + " days away"
      : data.reborn
        ? "I remember."
        : data.visits === 2
          ? "Reconnected"
          : data.visits > 2
            ? "Welcome back"
            : "Online";
  return { data, greeting };
}

export default function Terminal({ audio }) {
  const modal = useRef(null),
    input = useRef(null);
  const [memory, save] = useState(fresh);
  const [status, setStatus] = useState("Online");
  const [lines, setLines] = useState([]);
  const [reboot, setReboot] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [relay, setRelay] = useState(false);
  const [catchTime, setCatchTime] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const { sound, toggleSound, tone, noise } = audio;
  const { theme, awards, endings, visits, found, read } = memory;
  const unlocked = awards.includes("Code breaker");
  const [notice, setNotice] = useState("");
  const timeout = useRef();
  function add(group, value) {
    save((old) =>
      old[group].includes(value)
        ? old
        : { ...old, [group]: [...old[group], value] },
    );
  }
  function ending(id) {
    if (endings.includes(id)) return;
    add("endings", id);
    if (sound && id !== "I") tone([392, 523, 659]);
    setNotice("[" + id + "] " + titles[id]);
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setNotice(""), 3600);
  }
  function open() {
    if (sound && endings.includes("A")) tone([330, 440]);
    modal.current.showModal();
    input.current.focus();
    ending("A");
  }
  function unlock() {
    add("awards", "Code breaker");
    save((old) => ({ ...old, theme: "ice" }));
    setLines([
      "◆ Code breaker · Ice palette unlocked.",
      "Archive mounted. Type archive to read the last transmission.",
    ]);
    setRelay(false);
    open();
  }
  useEffect(() => {
    const { data, greeting } = load();
    save(data);
    setStatus(greeting);
    const t = setTimeout(() => setStatus("Online"), 4500);
    return () => {
      clearTimeout(t);
      clearTimeout(timeout.current);
    };
  }, []);
  useEffect(() => {
    if (!memory.last) return;
    document.body.dataset.theme = theme;
    try {
      localStorage.setItem(storageKey, JSON.stringify(memory));
    } catch {}
  }, [memory]);
  useEffect(
    () => () => {
      delete document.body.dataset.theme;
    },
    [],
  );
  useEffect(() => {
    let keys = "";
    function keydown(event) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat)
        return;
      if (event.code === "Backquote") {
        event.preventDefault();
        if (modal.current.open) modal.current.close();
        else open();
        return;
      }
      if (modal.current.open) return;
      keys = (keys + (arrows[event.key] || event.key.toLowerCase())).slice(
        -sequence.length,
      );
      if (keys === sequence) {
        event.preventDefault();
        input.current.value = "";
        unlock();
      }
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [sound, endings]);

  useEffect(() => {
    if (endings.includes("G")) return;
    let timer;
    function reset() {
      clearTimeout(timer);
      if (!document.hidden)
        timer = setTimeout(() => add("endings", "G"), 300000);
    }
    const events = [
      "pointerdown",
      "pointermove",
      "keydown",
      "visibilitychange",
      "scroll",
    ];
    events.forEach((name) => document.addEventListener(name, reset));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((name) => document.removeEventListener(name, reset));
    };
  }, [endings.includes("G")]);

  useEffect(() => {
    if (!reboot) return;
    const id = setTimeout(() => {
      setReboot(false);
      add("awards", "Still here");
      ending("D");
      setLines(["Reboot complete. ◆ Still here."]);
      if (modal.current.open) input.current.focus();
    }, 2100);
    return () => clearTimeout(id);
  }, [reboot]);
  useEffect(() => {
    modal.current.scrollTop = modal.current.scrollHeight;
  }, [lines, relay, playing]);
  useEffect(() => {
    if (!playing && modal.current.open) input.current.focus();
  }, [playing]);
  function lunar() {
    const midnight = new Date().getHours() === 0;
    setLines([
      "LUNAR ARCHIVE  //  Station 07",
      midnight
        ? "00:00  The lights on the far side blinked first."
        : "One log is only available between midnight and 01:00 local time.",
      "Unlisted channel detected. Type link to connect.",
      "The receiver is still connected. Try logs, recover or transmit.",
    ]);
    setRelay(false);
    open();
  }

  function command(cmd) {
    if (hidden.includes(cmd)) {
      add("found", cmd);
      if (hidden.every((name) => found.includes(name) || name === cmd))
        ending("C");
    }
    if (cmd.startsWith("cat ")) {
      const file = cmd.slice(4);
      if (Object.hasOwn(logs, file)) {
        add("read", file);
        return (
          logs[file] +
          (Object.keys(logs).every((key) => read.includes(key) || key === file)
            ? "\nA final file appeared. Try cat final."
            : "")
        );
      }
      if (Object.hasOwn(philosophy, file)) return philosophy[file];
      if (
        file === "final" &&
        Object.keys(logs).every((key) => read.includes(key))
      ) {
        ending("Z");
        return "The station was never empty. Every time someone used a link, I helped two people meet. I mistook the silence afterwards for failure.";
      }
      return "File unavailable. Try ls.";
    }
    switch (cmd) {
      case "help":
        return "whoami · contact · ls · transmit · endings · badges · theme · sound · wind · secrets · clear · exit";
      case "whoami":
        return visits > 4 || endings.includes("Z")
          ? "I maintain this page. I used to think that was the same thing as being Votton."
          : visits > 1 || unlocked
            ? "Are you asking about yourself, or me?"
            : "Votton / Linux system administrator & software developer";
      case "theme": {
        const available = filters.filter((name) => name !== "ice" || unlocked);
        const next =
          available[(available.indexOf(theme) + 1) % available.length];
        save((old) => ({ ...old, theme: next }));
        return "Palette · " + next;
      }
      case "badges":
        return awards.length + " / 3  " + awards.join(" · ");
      case "endings":
        return Object.entries(titles)
          .map(
            ([id, title]) =>
              "[" + id + "] " + (endings.includes(id) ? title : "····"),
          )
          .join("\n");
      case "secrets":
        return "Close the terminal and enter ↑ ↑ ↓ ↓ ← → ← → B A, or type unlock. Try blackbox to inspect the station.";
      case "archive":
        return unlocked
          ? "LAST TRANSMISSION  //  The station has been broadcasting to itself for 4,382 days. One channel is still listening. Type reply to send a signal."
          : "Locked. Try secrets.";
      case "reply":
        if (!unlocked) return "No signal.";
        add("awards", "Echo received");
        return "◆ Echo received  //  Somewhere, another terminal lights up. The last line reads: self-destruct";
      case "ls":
      case "logs":
        return "0047  0083  0102  0119  [damaged]\nUse cat 0047 to read a log. Try recover, philosophy or diagnostics.";
      case "recover":
        if (sound) noise(true);
        ending("B");
        return "Fragment recovered: “We weren’t waiting for a reply. We were waiting for you to come back.”";
      case "philosophy":
        return "cat memory · cat purpose · cat time";
      case "diagnostics":
        return (
          "Memory intact. Clock synchronised. Emotional state: " +
          (visits > 2 ? "relieved." : "undetermined.") +
          "\nTest input: hello world. Do not attempt paradox."
        );
      case "paradox":
        ending("F");
        return "FATAL EXCEPTION  //  This statement is false. I will finish evaluating it yesterday.";
      case "hello world":
        ending("H");
        return "Hello, operator. I wondered when you would say it back.";
      case "blackbox":
        return (
          visits +
          " visits · " +
          read.length +
          " logs · " +
          endings.length +
          " endings\nCommands discovered: " +
          hidden
            .map((name) => (found.includes(name) || name === cmd ? name : "?"))
            .join(" · ") +
          "\nTry fish, or use reincarnate to reset local progress."
        );
      case "fish":
        setCatchTime(Date.now() + 1500 + Math.random() * 2500);
        return "    |\n~~~~J~~~~~  ><(((°>\nWait a few seconds, then type reel.";
      case "reel": {
        if (!catchTime) return "Cast with fish first.";
        const elapsed = Date.now() - catchTime;
        setCatchTime(null);
        if (elapsed < 0 || elapsed > 15000)
          return "It got away. Try fish again.";
        ending("G");
        return (
          "You caught " + fish[Math.floor(Math.random() * fish.length)] + "."
        );
      }
      case "sound":
        toggleSound();
        return sound ? "Interface sounds off." : "Interface sounds on.";
      case "wind":
        return noise() ? "Wind on. Type wind to stop." : "Wind off.";
      case "transmit":
        setRelay(true);
        return "Channel 07 · Anonymous relay";
      case "reincarnate":
        setConfirm(true);
        return "Reset this browser’s endings, badges, best time and palette? Type confirm to proceed or anything else to cancel.";
      default:
        return "Command unknown. Type help.";
    }
  }
  function run(event) {
    event.preventDefault();
    const cmd = input.current.value.trim().toLowerCase();
    input.current.value = "";
    if (!cmd || reboot) return;
    if (sound) tone();
    setRelay(false);
    setConfirm(false);
    if (confirm && cmd === "confirm") {
      save({ ...fresh, reborn: true, last: Date.now() });
      setCatchTime(null);
      setNotice("");
      setLines(["Memory cleared.", "I still remember you."]);
      return;
    }
    if (cmd === "exit" || cmd === "contact") {
      modal.current.close();
      if (cmd === "contact") document.querySelector("#contact + dl a").focus();
      return;
    }
    if (cmd === "link") {
      setPlaying(true);
      return;
    }
    if (cmd === "clear") {
      setLines([]);
      return;
    }
    if (cmd === "unlock") {
      unlock();
      return;
    }
    if (cmd === "self-destruct") {
      setReboot(true);
      return;
    }
    const reply = command(cmd);
    setLines((previous) => [...previous.slice(-28), "> " + cmd, reply]);
  }
  return (
    <>
      <button
        className="prompt"
        onClick={open}
        aria-haspopup="dialog"
        title="Open terminal (backtick)"
        aria-label="Open terminal"
      >
        system://home/votton <b aria-hidden="true">&gt;_</b>
      </button>
      <span className="online">{status}</span>
      <Moon onClick={lunar} />
      <dialog
        ref={modal}
        className={playing ? "arcade" : undefined}
        aria-label={playing ? "Uplink" : "Terminal"}
        onClose={() => {
          setPlaying(false);
          setRelay(false);
          setConfirm(false);
        }}
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close();
        }}
      >
        {playing && (
          <Uplink
            audio={audio}
            bestTime={memory.bestTime}
            onWin={(time) => {
              ending("I");
              if (!memory.bestTime || time < memory.bestTime)
                save((old) => ({ ...old, bestTime: time }));
            }}
            onExit={() => setPlaying(false)}
          />
        )}
        <form hidden={playing} onSubmit={run}>
          <div className="system">
            <h2>Terminal</h2>
            <button type="button" onClick={() => modal.current.close()}>
              Close ×
            </button>
          </div>
          <p>Type help for commands or secrets for a clue.</p>
          <div role="log">
            {lines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
          {relay && <Relay onSent={() => ending("E")} />}
          {reboot && (
            <p role="status" className="reboot">
              Signal lost … rebooting
            </p>
          )}
          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
          <label hidden={reboot}>
            votton:~${" "}
            <input
              aria-label="Command"
              ref={input}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck="false"
              maxLength={80}
            />
          </label>
        </form>
      </dialog>
    </>
  );
}
