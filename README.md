# Votton

Use Node 22 and the npm lockfile to match the static deployment build. The locked Next.js release does not start with Node 26.

```sh
npm ci
npm run dev -- -H 127.0.0.1
```

Open [the local site](http://127.0.0.1:3000).

Run `bash scripts/build-workers.sh` to install dependencies and export the site into `out/`. Stop the development server before running that script in the same checkout.

IBM Plex Mono is served locally. The original YouTube soundtrack requests autoplay and loops. Browsers that block autoplay provide a play button in the embedded player.

Click the system path or press the backtick key to open the terminal. Type `help` for commands or `secrets` for a clue. Theme and badge selections are local to the browser.

The rotating globe uses land samples from Natural Earth via world-atlas. Both globe rotation and decorative motion respect the device’s reduced motion preference.

## Transmissions

The terminal command `transmit` opens an optional shared message slot. The local Next.js server keeps the latest note in memory. The static export alone has no relay backend. Cloudflare Workers serves the same endpoint through a SQLite-backed Durable Object configured in `wrangler.jsonc`. The first Worker deployment applies the Relay migration. No deployment is needed to preview the site locally.

Visitors select two approved phrases. The app stores only their numeric indices and a random receipt for the latest note. It never accepts custom text, names or URLs. Keep existing phrase indices stable when editing the vocabulary. Review every combination before updating the test fixture.

Run `node --test tests/transmission.test.mjs` to check the vocabulary and validation. To also exercise the HTTP endpoint, set `TEST_RELAY_PORT` to the port of a disposable local instance. This overwrites its message slot.

Interface sounds start enabled on the first interaction. Type `sound` in the terminal to toggle them. This preference is saved in the browser independently of the YouTube soundtrack and optional `wind` ambience.
