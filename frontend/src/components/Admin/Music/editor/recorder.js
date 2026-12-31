/** Asks for the microphone. Returns { start, stop, cancel }; stop() gives back the recording. */
export async function openMicrophone() {
  // Phone-call clean-up would damage singing and instruments, so it is all switched off.
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const release = () => stream.getTracks().forEach((track) => track.stop());
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks = [];
  recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);

  return {
    start: () => recorder.start(),
    stop: () =>
      new Promise((resolve) => {
        recorder.onstop = () => {
          release();
          resolve(new Blob(chunks, { type: recorder.mimeType.split(';')[0] || 'audio/webm' }));
        };
        recorder.stop();
      }),
    cancel: () => {
      if (recorder.state !== 'inactive') recorder.stop();
      release();
    },
  };
}

/** A metronome to sing to, louder on every fourth beat. Returns a function that stops it. */
export function startClick(bpm) {
  const context = new AudioContext();
  const beat = 60 / bpm;
  let count = 0;
  let next = context.currentTime + 0.05;
  // Clicks are booked a little ahead on the audio clock, which keeps them steady.
  const book = () => {
    for (; next < context.currentTime + 0.3; next += beat, count += 1) {
      const tone = context.createOscillator();
      const level = context.createGain();
      tone.frequency.value = count % 4 ? 1000 : 1500;
      level.gain.setValueAtTime(count % 4 ? 0.25 : 0.45, next);
      level.gain.exponentialRampToValueAtTime(0.001, next + 0.05);
      tone.connect(level).connect(context.destination);
      tone.start(next);
      tone.stop(next + 0.06);
    }
  };
  book();
  const timer = setInterval(book, 50);
  return () => {
    clearInterval(timer);
    void context.close();
  };
}
