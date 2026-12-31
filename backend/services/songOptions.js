// What the song form may send, and how it becomes the description ACE-Step reads.
const TRACKS = ['vocals', 'backing_vocals', 'drums', 'percussion', 'bass', 'guitar',
    'keyboard', 'strings', 'synth', 'brass', 'woodwinds', 'fx'];

// What can be asked for in the backing to a vocal.
const INSTRUMENTS = ['piano', 'acoustic guitar', 'electric guitar', 'bass guitar', 'drums', 'tabla', 'sitar',
    'flute', 'harmonium', 'violin', 'strings', 'synth', 'saxophone', 'dholak'];
const slug = (instrument) => instrument.replaceAll(' ', '_');
const MOST_INSTRUMENTS = 8;
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const KEYS = NOTES.flatMap((note) => [`${note} major`, `${note} minor`]);
// What a backing can be split into. There is no voice in it to pull out.
const BACKING_PARTS = TRACKS.filter((name) => !['vocals', 'backing_vocals'].includes(name));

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
    if (!Number.isInteger(song.seconds) || song.seconds < 10 || song.seconds > 300) {
        return { error: 'Choose a length between 10 seconds and 5 minutes' };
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

// The details sent with an uploaded vocal. Returns { song } or { error }.
function readVocal(body = {}) {
    let asked;
    try {
        asked = JSON.parse(body.instruments);
    } catch {
        asked = [];
    }
    const instruments = [...new Set(Array.isArray(asked) ? asked : [])].filter((name) => INSTRUMENTS.includes(name));
    if (!instruments.length) return { error: 'Choose at least one instrument' };
    if (instruments.length > MOST_INSTRUMENTS) return { error: `Choose up to ${MOST_INSTRUMENTS} instruments` };
    const song = {
        source: 'vocal',
        title: text(body.title, 100) || 'My vocal',
        genre: text(body.genre, 40),
        instruments,
        description: text(body.description, 300),
        voice: 'any',
        instrumental: false,
    };
    if (body.bpm) {
        const bpm = Number(body.bpm);
        if (!Number.isInteger(bpm) || bpm < 40 || bpm > 240) return { error: 'Choose a tempo from 40 to 240' };
        song.bpm = bpm;
    }
    if (KEYS.includes(body.key)) song.key = body.key;
    song.caption = [song.genre, instruments.join(', '), song.description].filter(Boolean).join(', ').slice(0, 512);
    return { song };
}

// What ACE-Step is told about the backing to make.
const backingCaption = (song) => [
    song.genre, `accompaniment with ${song.instruments.join(', ')}`, song.description,
    'in time and in key with the singer, clean studio recording',
].filter(Boolean).join(', ').slice(0, 512);

const TAKE_ID = /^take-[a-z0-9]{4,20}$/;
const clamp = (value, low, high, fallback) =>
    Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;
// The tracks a request may talk about: the full song, the split parts and recordings.
const trackNames = (body) => ['mix', 'backing', ...TRACKS, ...Object.keys(body ?? {}).filter((key) => TAKE_ID.test(key)).slice(0, 30)];

// Fader settings, kept inside sensible ranges.
function readMix(body = {}) {
    const mix = {};
    for (const name of trackNames(body)) {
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

// Where each piece of each track sits on the timeline, in seconds.
function readClips(body = {}) {
    const clips = {};
    for (const name of trackNames(body)) {
        if (!Array.isArray(body?.[name])) continue;
        clips[name] = body[name].slice(0, 200)
            .filter((clip) => clip && [clip.start, clip.offset, clip.duration].every(Number.isFinite))
            .map((clip) => ({
                start: clamp(clip.start, 0, 900, 0),
                offset: clamp(clip.offset, 0, 900, 0),
                duration: clamp(clip.duration, 0.01, 900, 0.01),
            }));
    }
    return clips;
}

module.exports = {
    TRACKS, BACKING_PARTS, slug, TAKE_ID,
    readSong, readVocal, backingCaption, readMix, readClips,
};
