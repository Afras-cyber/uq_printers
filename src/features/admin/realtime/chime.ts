let context: AudioContext | null = null;

/**
 * Prepares the audio context. Browsers only allow sound after a user gesture, so call this
 * from the click that turns the chime on.
 */
export function unlockChime() {
  context ??= new AudioContext();
  void context.resume();
}

/** A short two-note chime drawn with Web Audio (no sound file to load). */
export function playChime() {
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    const start = context.currentTime;
    for (const [i, freq] of [880, 1318.5].entries()) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const at = start + i * 0.14;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.2, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
      osc.connect(gain).connect(context.destination);
      osc.start(at);
      osc.stop(at + 0.32);
    }
  } catch {
    // No audio device or blocked by the browser: the toast still shows.
  }
}
