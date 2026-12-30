// What the song form may send, and how it becomes the description ACE-Step reads.
const TRACKS = ['vocals', 'backing_vocals', 'drums', 'percussion', 'bass', 'guitar',
    'keyboard', 'strings', 'synth', 'brass', 'woodwinds', 'fx'];

const VOICES = {
    any: '',
    female: 'female vocal',
    male: 'male vocal',
    duet: 'male and female duet',
    choir: 'choir vocals',
};

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

// Returns { song } or { error }.
function readSong(body = {}) {
    const instrumental = body.instrumental === true;
    const song = {
        title: text(body.title, 100),
        genre: text(body.genre, 40),
        instruments: Array.isArray(body.instruments)
            ? body.instruments.map((name) => text(name, 30)).filter(Boolean).slice(0, 8)
            : [],
        voice: Object.hasOwn(VOICES, body.voice) ? body.voice : 'any',
        description: text(body.description, 300),
        lyrics: instrumental ? '' : text(body.lyrics, 4096),
        instrumental,
        language: /^([a-z]{2,3}|unknown)$/.test(body.language) ? body.language : 'unknown',
        seconds: Number(body.seconds),
    };
    if (!Number.isInteger(song.seconds) || song.seconds < 10 || song.seconds > 240) {
        return { error: 'Choose a length between 10 and 240 seconds' };
    }
    if (!instrumental && !song.lyrics) return { error: 'Add lyrics, or choose instrumental' };

    song.caption = [
        song.genre,
        instrumental ? 'instrumental' : VOICES[song.voice],
        song.instruments.join(', '),
        song.description,
    ].filter(Boolean).join(', ').slice(0, 512);
    if (!song.caption) return { error: 'Pick a genre or describe the sound' };
    song.title = song.title || song.lyrics.split('\n').find((line) => line && !line.startsWith('['))?.slice(0, 60)
        || song.caption.slice(0, 60);
    return { song };
}

// Fader settings, kept inside sensible ranges.
function readMix(body = {}) {
    const clamp = (value, low, high, fallback) =>
        Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;
    const mix = {};
    for (const name of ['mix', ...TRACKS]) {
        const track = body?.[name];
        if (!track || typeof track !== 'object') continue;
        mix[name] = {
            volume: clamp(track.volume, 0, 1.5, 1),
            bass: clamp(track.bass, -12, 12, 0),
            treble: clamp(track.treble, -12, 12, 0),
            mute: track.mute === true,
        };
    }
    return mix;
}

module.exports = { TRACKS, readSong, readMix };
