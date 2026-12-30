// Plays several tracks in step, each with its own volume, bass and treble. Plain Web Audio.

export const DEFAULTS = { volume: 1, bass: 0, treble: 0, mute: false };

// One track's controls: bass shelf, then treble shelf, then volume.
function channel(context, destination) {
  const low = context.createBiquadFilter();
  low.type = 'lowshelf';
  low.frequency.value = 200;
  const high = context.createBiquadFilter();
  high.type = 'highshelf';
  high.frequency.value = 3000;
  const gain = context.createGain();
  low.connect(high).connect(gain).connect(destination);
  return { input: low, low, high, gain };
}

function tune(nodes, settings, silenced) {
  nodes.low.gain.value = settings.bass;
  nodes.high.gain.value = settings.treble;
  nodes.gain.gain.value = silenced ? 0 : settings.volume;
}

export function createMixer() {
  const context = new AudioContext();
  const tracks = new Map(); // name -> { buffer, settings, solo, nodes, source }
  let playing = false;
  let offset = 0; // where playback is, in seconds, while paused
  let startedAt = 0; // context time that matches second 0, while playing

  const duration = () => Math.max(0, ...[...tracks.values()].map((t) => t.buffer.duration));
  const position = () => (playing ? Math.min(Math.max(context.currentTime - startedAt, 0), duration()) : offset);
  const soloing = () => [...tracks.values()].some((t) => t.solo);
  const silenced = (track, anySolo) => track.settings.mute || (anySolo && !track.solo);

  function apply() {
    const anySolo = soloing();
    for (const track of tracks.values()) tune(track.nodes, track.settings, silenced(track, anySolo));
  }

  function stopSources() {
    for (const track of tracks.values()) {
      track.source?.stop();
      track.source?.disconnect();
      track.source = null;
    }
  }

  function startSources() {
    stopSources();
    const when = context.currentTime + 0.05; // a short lead so every track starts together
    startedAt = when - offset;
    for (const track of tracks.values()) {
      if (offset >= track.buffer.duration) continue;
      track.source = context.createBufferSource();
      track.source.buffer = track.buffer;
      track.source.connect(track.nodes.input);
      track.source.start(when, offset);
    }
  }

  function pause() {
    offset = position();
    playing = false;
    stopSources();
  }

  return {
    duration,
    position,
    isPlaying: () => playing,
    pause,
    async add(name, data, settings, solo = false) {
      const buffer = await context.decodeAudioData(data);
      const nodes = tracks.get(name)?.nodes ?? channel(context, context.destination);
      offset = position();
      stopSources();
      tracks.set(name, { buffer, settings, solo, nodes, source: null });
      apply();
      if (playing) startSources();
      return buffer;
    },
    update(name, settings, solo) {
      const track = tracks.get(name);
      if (!track) return;
      Object.assign(track, { settings, solo });
      apply();
    },
    async play() {
      await context.resume();
      if (offset >= duration()) offset = 0;
      playing = true;
      startSources();
    },
    seek(seconds) {
      offset = Math.min(Math.max(seconds, 0), duration());
      if (playing) startSources();
    },
    // The mix as you hear it, rendered faster than real time into a WAV file.
    async render() {
      const rate = context.sampleRate;
      const offline = new OfflineAudioContext(2, Math.ceil(duration() * rate), rate);
      const anySolo = soloing();
      for (const track of tracks.values()) {
        const nodes = channel(offline, offline.destination);
        tune(nodes, track.settings, silenced(track, anySolo));
        const source = offline.createBufferSource();
        source.buffer = track.buffer;
        source.connect(nodes.input);
        source.start(0);
      }
      return encodeWav(await offline.startRendering());
    },
    close() {
      stopSources();
      void context.close();
    },
  };
}

// Loudest sample in each of `count` slices, for drawing a waveform.
export function peaks(buffer, count = 600) {
  const data = buffer.getChannelData(0);
  const size = Math.max(1, Math.floor(data.length / count));
  return Array.from({ length: count }, (_, i) => {
    let peak = 0;
    for (let j = i * size; j < Math.min((i + 1) * size, data.length); j += 1) peak = Math.max(peak, Math.abs(data[j]));
    return peak;
  });
}

// 16-bit WAV. Turned down as a whole if the faders pushed it past full scale.
export function encodeWav(audio) {
  const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));
  let peak = 1;
  for (const samples of channels) for (const sample of samples) peak = Math.max(peak, Math.abs(sample));

  const bytes = audio.length * channels.length * 2;
  const view = new DataView(new ArrayBuffer(44 + bytes));
  const text = (at, value) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + bytes, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, channels.length, true);
  view.setUint32(24, audio.sampleRate, true);
  view.setUint32(28, audio.sampleRate * channels.length * 2, true);
  view.setUint16(32, channels.length * 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, bytes, true);
  let at = 44;
  for (let i = 0; i < audio.length; i += 1) {
    for (const samples of channels) {
      view.setInt16(at, (samples[i] / peak) * 32767, true);
      at += 2;
    }
  }
  return new Blob([view.buffer], { type: 'audio/wav' });
}
