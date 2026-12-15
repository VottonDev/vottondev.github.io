import useSound from "../components/useSound";
import Sky from "../components/Sky";
import Terminal from "../components/Terminal";
import Head from "next/head";
import { useRef, useState } from "react";

const channels = [
  ["Email", "me@votton.pw", "mailto:me@votton.pw"],
  ["Telegram", "@Votton", "https://t.me/Votton"],
  ["Discord", "votton"],
  ["GitHub", "VottonDev", "https://github.com/VottonDev"],
  ["Community", "Willard Networks", "https://willard.network"],
];

function Discord({ handle }) {
  const text = useRef(null);
  const [status, setStatus] = useState("Copy");
  async function copy() {
    try {
      await navigator.clipboard.writeText(handle);
      setStatus("Copied");
    } catch {
      window.getSelection()?.selectAllChildren(text.current);
      setStatus("Selected");
    }
  }
  return (
    <div className="discord">
      <span ref={text}>{handle}</span>
      <button
        onClick={copy}
        onBlur={() => setStatus("Copy")}
        aria-live="polite"
      >
        {status}
      </button>
    </div>
  );
}

export default function Home() {
  const audio = useSound();
  const [route, setRoute] = useState(null);
  return (
    <main
      onClickCapture={(event) => {
        const control = event.target.closest("button, a");
        // The terminal and moon already play their own opening chime.
        if (audio.sound && control && !control.matches(".prompt, .moon, .uplink button")) {
          audio.tone();
        }
      }}
      onChange={(event) => {
        if (audio.sound && event.target.tagName === "SELECT") audio.tone([620]);
      }}
    >
      <Head>
        <title>
          Votton · Linux System Administrator &amp; Software Developer
        </title>
        <meta
          name="description"
          content="Votton’s personal site and contact details. Linux system administration and software development."
        />
        <meta property="og:title" content="Votton" />
        <meta
          property="og:description"
          content="Linux system administrator and software developer."
        />
        <meta property="og:url" content="https://votton.pw/" />
        <meta name="theme-color" content="#242421" />
        <link rel="icon" href="/mark.svg" />
        <link rel="manifest" href="/manifest.json" />
      </Head>
      <Sky route={route} />
      <header>
        <div className="system">
          <Terminal audio={audio} />
        </div>
        <h1>
          Votton<span aria-hidden="true">_</span>
        </h1>
        <p>Linux system administrator &amp; software developer</p>
      </header>
      <section aria-labelledby="contact">
        <h2 id="contact">
          Communication channels
          <span className="staff" aria-hidden="true" />
        </h2>
        <dl>
          {channels.map(([label, value, url], i) => (
            <div
              className="channel"
              key={label}
              onPointerEnter={() => setRoute(i)}
              onPointerLeave={() => setRoute(null)}
              onFocus={() => setRoute(i)}
              onBlur={() => setRoute(null)}
            >
              <dt>{label}</dt>
              <dd>
                {url ? (
                  <a href={url}>
                    {value}
                    <span aria-hidden="true">↗</span>
                  </a>
                ) : (
                  <Discord handle={value} />
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <footer>
        <iframe
          id="soundtrack"
          src="https://www.youtube.com/embed/8jpJM6nc6fE?enablejsapi=1&autoplay=1&loop=1&playlist=8jpJM6nc6fE"
          title="Amusement Park by Keigo Hoashi — music player"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
        <div>
          <h2>Soundtrack</h2>
          <p>
            Amusement Park
            <br />
            <span>Keigo Hoashi</span>
          </p>
          <a href="https://www.youtube.com/watch?v=8jpJM6nc6fE">YouTube ↗</a>
        </div>
      </footer>
    </main>
  );
}
