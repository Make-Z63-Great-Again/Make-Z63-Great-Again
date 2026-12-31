// Decode each edited take on first use. No permission or network request is needed.
function createCameraSound() {
  let audio, lastTick = -Infinity;
  const samples = new Map(), next = new Map();
  return function playSound(kind, level = 1, pitch = 1) {
    if (!level || document.hidden || !window.AudioContext || !navigator.userActivation?.hasBeenActive) return;
    if (kind === 'tick') {
      const now = performance.now();
      if (now - lastTick < 32) return;
      lastTick = now;
    }
    try {
      audio ??= new AudioContext({ latencyHint: 'interactive' });
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const takes = Z63_FOLEY[kind], i = next.get(kind) || 0;
      next.set(kind, (i + 1) % takes.length);
      const key = kind + i;
      if (!samples.has(key)) {
        const bytes = atob(takes[i]);
        const buffer = audio.createBuffer(1, bytes.length / 2, 32000);
        const data = buffer.getChannelData(0);
        for (let j = 0; j < data.length; j++) {
          const x = bytes.charCodeAt(2 * j) | bytes.charCodeAt(2 * j + 1) << 8;
          data[j] = (x >= 32768 ? x - 65536 : x) / 32768;
        }
        samples.set(key, buffer);
      }
      const source = audio.createBufferSource(), gain = audio.createGain();
      source.buffer = samples.get(key);
      source.playbackRate.value = pitch;
      gain.gain.value = level;
      source.connect(gain).connect(audio.destination);
      source.start();
    } catch {
      // A browser without an audio output must still allow taking pictures.
    }
  };
}
