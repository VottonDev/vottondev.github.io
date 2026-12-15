// All cues share the site's unlocked AudioContext. Only the game bus is muted
// or disconnected, leaving interface sounds and wind alone.
export function createGameAudio(ctx) {
  if (!ctx) return;
  const bus = ctx.createGain();
  bus.connect(ctx.destination);
  const noise = ctx.createBuffer(
    1,
    Math.ceil(ctx.sampleRate * 0.3),
    ctx.sampleRate,
  );
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  function play(event, x = 200) {
    const now = ctx.currentTime;
    const pan = ctx.createStereoPanner();
    pan.pan.value = (x - 200) / 350;
    pan.connect(bus);
    function voice(type, from, to, duration, level, delay = 0) {
      const start = now + delay;
      const end = start + duration;
      const envelope = ctx.createGain();
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(level, start + 0.004);
      envelope.gain.exponentialRampToValueAtTime(0.0001, end);
      envelope.connect(pan);
      let source, pitch;
      if (type === "noise") {
        source = ctx.createBufferSource();
        source.buffer = noise;
        const filter = ctx.createBiquadFilter();
        pitch = filter.frequency;
        source.connect(filter).connect(envelope);
      } else {
        source = ctx.createOscillator();
        source.type = type;
        pitch = source.frequency;
        source.connect(envelope);
      }
      pitch.setValueAtTime(from, start);
      pitch.exponentialRampToValueAtTime(to, end);
      source.start(start);
      source.stop(end);
    }

    switch (event) {
      case "pulse":
        voice("triangle", 740 + Math.random() * 60, 145, 0.105, 0.031);
        voice("noise", 4200, 950, 0.035, 0.014);
        break;
      case "volley":
        voice("sine", 155, 335, 0.19, 0.022);
        break;
      case "deflect":
        voice("sine", 1140, 1680, 0.095, 0.021);
        break;
      case "hit":
        voice("triangle", 340, 92, 0.085, 0.047);
        voice("noise", 3100, 600, 0.065, 0.029);
        break;
      case "break":
        voice("sine", 205, 48, 0.32, 0.078);
        voice("noise", 3600, 140, 0.28, 0.06);
        voice("triangle", 988, 494, 0.19, 0.026, 0.04);
        break;
      case "damage":
        voice("sawtooth", 185, 52, 0.28, 0.032);
        voice("noise", 1900, 260, 0.22, 0.05);
        break;
      default: {
        const notes = {
          start: [330, 494, 660],
          wave: [494, 659, 988],
          boss: [196, 147, 98],
          won: [330, 494, 659, 740, 988, 1318],
          lost: [330, 247, 165, 82],
        }[event];
        notes.forEach((hz, i) => voice("sine", hz, hz, 0.48, 0.038, i * 0.095));
      }
    }
  }
  return { play, dispose: () => bus.disconnect() };
}
