// Plays the arrangement: every track's clips in step, each track with its own volume, bass
// and treble. Plain Web Audio.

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

// Starts the clips of one track, as heard from `from` seconds on the timeline, at time `when`.
function schedule(context, track, nodes, when, from) {
  const sources = [];
  for (const clip of track.clips) {
    const skipped = Math.max(0, from - clip.start);
    const length = clip.duration - skipped;
    if (length <= 0) continue;
    const source = context.createBufferSource();
    source.buffer = track.buffer;
    source.connect(nodes.input);
    source.start(when + Math.max(0, clip.start - from), clip.offset + skipped, length);
    sources.push(source);
  }
  return sources;
}

const silenced = (track, anySolo) => track.settings.mute || (anySolo && !track.solo);

export function createMixer() {
  const context = new AudioContext();
  const tracks = new Map(); // name -> { buffer, settings, solo, clips, nodes, sources }
  let playing = false;
  let offset = 0; // where the playhead is, in seconds, while paused
  let startedAt = 0; // context time that matches second 0, while playing

  const length = () => Math.max(0, ...[...tracks.values()].flatMap((t) => t.clips.map((c) => c.start + c.duration)));
  const position = () => (playing ? Math.max(context.currentTime - startedAt, 0) : offset);
  const soloing = () => [...tracks.values()].some((t) => t.solo);

  function apply() {
    const anySolo = soloing();
    for (const track of tracks.values()) tune(track.nodes, track.settings, silenced(track, anySolo));
  }

  function stopTrack(track) {
    for (const source of track.sources) {
      source.stop();
      source.disconnect();
    }
    track.sources = [];
  }

  function restart() {
    tracks.forEach(stopTrack);
    const when = context.currentTime + 0.05; // a short lead so every track starts together
    startedAt = when - offset;
    for (const track of tracks.values()) track.sources = schedule(context, track, track.nodes, when, offset);
  }

  function pause() {
    offset = position();
    playing = false;
    tracks.forEach(stopTrack);
  }

  return {
    length,
    position,
    pause,
    isPlaying: () => playing,
    decode: (data) => context.decodeAudioData(data),
    // Seconds on the timeline right now; slightly negative during the lead-in. Used to place recordings.
    clock: () => context.currentTime - startedAt,
    latency: () => (context.outputLatency || 0) + (context.baseLatency || 0),

    /** Adds a track or changes it. Playback only restarts when what it plays has changed. */
    set(name, { buffer, settings, solo, clips }) {
      let track = tracks.get(name);
      const moved = !track || track.clips !== clips || track.buffer !== buffer;
      if (!track) {
        track = { nodes: channel(context, context.destination), sources: [] };
        tracks.set(name, track);
      }
      Object.assign(track, { buffer, settings, solo, clips });
      apply();
      if (moved && playing) {
        offset = position();
        restart();
      }
    },
    remove(name) {
      const track = tracks.get(name);
      if (!track) return;
      stopTrack(track);
      tracks.delete(name);
      apply();
    },
    async play() {
      await context.resume();
      playing = true;
      restart();
    },
    seek(seconds) {
      offset = Math.max(seconds, 0);
      if (playing) restart();
    },
    // The mix as you hear it, rendered faster than real time into a WAV file.
    async render() {
      const rate = context.sampleRate;
      const offline = new OfflineAudioContext(2, Math.ceil(length() * rate), rate);
      const anySolo = soloing();
      for (const track of tracks.values()) {
        const nodes = channel(offline, offline.destination);
        tune(nodes, track.settings, silenced(track, anySolo));
        schedule(offline, track, nodes, 0, 0);
      }
      return encodeWav(await offline.startRendering());
    },
    close() {
      tracks.forEach(stopTrack);
      void context.close();
    },
  };
}

export const PEAKS_PER_SECOND = 100;
const cache = new WeakMap();

/** Loudest sample in each hundredth of a second, for drawing waveforms. Worked out once per sound. */
export function peaks(buffer) {
  let result = cache.get(buffer);
  if (!result) {
    const data = buffer.getChannelData(0);
    const size = buffer.sampleRate / PEAKS_PER_SECOND;
    result = new Float32Array(Math.ceil(data.length / size));
    for (let i = 0; i < result.length; i += 1) {
      let peak = 0;
      const end = Math.min(Math.floor((i + 1) * size), data.length);
      for (let j = Math.floor(i * size); j < end; j += 1) peak = Math.max(peak, Math.abs(data[j]));
      result[i] = peak;
    }
    cache.set(buffer, result);
  }
  return result;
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
