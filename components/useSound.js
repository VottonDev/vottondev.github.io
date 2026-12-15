import { useRef, useEffect, useState } from "react";

const preference = "votton-interface-sound";
export default function useSound() {
  const [sound, setSound] = useState(true);
  useEffect(() => {
    try {
      setSound(localStorage.getItem(preference) !== "off");
    } catch {}
  }, []);

  function toggleSound() {
    setSound(!sound);
    try {
      localStorage.setItem(preference, sound ? "off" : "on");
    } catch {}
    if (!sound) tone([392, 523]);
  }

  const audio = useRef(null);
  const wind = useRef(null);
  useEffect(
    () => () => {
      audio.current?.close();
    },
    [],
  );
  function context() {
    if (!window.AudioContext) return;
    const ctx = (audio.current ||= new AudioContext());
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function tone(notes = [490]) {
    const ctx = context();
    if (!ctx) return;
    notes.forEach((frequency, i) => {
      const oscillator = ctx.createOscillator(),
        volume = ctx.createGain();
      const time = ctx.currentTime + i * 0.115;
      oscillator.frequency.value = frequency;
      oscillator.connect(volume).connect(ctx.destination);
      volume.gain.setValueAtTime(0.025, time);
      volume.gain.exponentialRampToValueAtTime(
        0.0001,
        time + (notes.length > 1 ? 0.7 : 0.07),
      );
      oscillator.start(time);
      oscillator.stop(time + 0.75);
    });
  }
  function noise(brief = false) {
    if (!brief && wind.current) {
      wind.current.stop();
      wind.current = null;
      return false;
    }
    const ctx = context();
    if (!ctx) return false;
    const source = ctx.createBufferSource(),
      buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter(),
      volume = ctx.createGain();
    filter.type = brief ? "bandpass" : "lowpass";
    filter.frequency.value = brief ? 1800 : 390;
    volume.gain.value = brief ? 0.023 : 0.08;
    source.connect(filter).connect(volume).connect(ctx.destination);
    source.start();
    if (brief) source.stop(ctx.currentTime + 0.35);
    else wind.current = source;
    return true;
  }
  return { sound, toggleSound, tone, noise, context };
}
