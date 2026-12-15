// Attach to the existing iframe only after the arcade has been opened.
let playerReady;
export function soundtrack() {
  const frame = document.getElementById("soundtrack");
  if (!frame) return Promise.resolve(null);
  if (playerReady?.frame === frame) return playerReady.promise;
  const promise = new Promise((resolve) => {
    function attach() {
      new window.YT.Player(frame, {
        events: {
          onReady: ({ target }) => resolve(target),
          onError: () => resolve(null),
        },
      });
    }
    if (window.YT?.Player) return attach();
    const script = document.createElement("script");
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      window.onYouTubeIframeAPIReady = previous;
      attach();
      previous?.();
    };
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
  playerReady = { frame, promise };
  return promise;
}

// A quiet six-beat ostinato. Schedule ahead on the audio clock so dropped
// animation frames don't move the notes. Each wave adds a voice.
export function startMusic(player, ctx, game) {
  if (
    !player ||
    !ctx ||
    player.getPlayerState() !== 1 ||
    player.isMuted() ||
    !player.getVolume()
  )
    return;
  const bus = ctx.createGain();
  bus.gain.value = player.getVolume() / 100;
  bus.connect(ctx.destination);
  player.pauseVideo();

  function note(time, midi, duration, level, type) {
    const source = ctx.createOscillator(),
      envelope = ctx.createGain();
    source.type = type;
    source.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    source.connect(envelope).connect(bus);
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(level, time + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    source.start(time);
    source.stop(time + duration);
  }

  const roots = [45, 41, 48, 43, 45, 38, 41, 40];
  const steps = [0, 7, 12, 15, 12, 7, 3, 7, 14, 12, 7, 3];
  let index = 0,
    next = ctx.currentTime + 0.08;
  function schedule() {
    if (next < ctx.currentTime) next = ctx.currentTime;
    while (next < ctx.currentTime + 0.14) {
      const i = index % 12;
      const bar = Math.floor(index / 12) % roots.length;
      const root = roots[bar];
      const pitch =
        steps[i] +
        ([1, 2, 3, 6, 7].includes(bar) && steps[i] % 12 === 3 ? 1 : 0);
      if (i % 6 === 0) note(next, root - 12, 0.8, 0.035, "triangle");
      if (i % 3 !== 2 || game.wave === 3)
        note(next, root + pitch + 12, 0.24, 0.009, "square");
      if (game.wave >= 2 && i % 3 === 1)
        note(next, root + pitch + 19, 0.43, 0.012, "sine");
      index++;
      next += 0.14;
    }
  }
  schedule();
  const timer = setInterval(schedule, 60);
  return () => {
    clearInterval(timer);
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
    setTimeout(() => bus.disconnect(), 100);
    player.playVideo();
  };
}
