import { instrumentTrack, trackLabel } from '../options';

// Which of ACE-Step's track names each instrument on the song form comes under.
const PART_OF = {
  piano: 'keyboard', harmonium: 'keyboard', 'acoustic guitar': 'guitar', 'electric guitar': 'guitar',
  'bass guitar': 'bass', drums: 'drums', tabla: 'percussion', dholak: 'percussion', sitar: 'strings',
  violin: 'strings', strings: 'strings', synth: 'synth', flute: 'woodwinds', saxophone: 'woodwinds',
};

/** The vocals and instruments this song was asked for, as { name, detail }. */
export function partsOf(song) {
  // With your own vocal, every instrument you asked for is a track of its own.
  if (song.source === 'vocal') {
    return (song.instruments ?? []).map(instrumentTrack).map((name) => ({ name, detail: '', label: trackLabel(name) }));
  }
  const parts = new Map();
  const add = (name, detail) => parts.set(name, [...(parts.get(name) ?? []), detail]);
  if (!song.instrumental) {
    add('vocals', song.voice && song.voice !== 'any' ? song.voice : 'lead');
    if (song.voice === 'duet' || song.voice === 'choir') add('backing_vocals', song.voice);
  }
  for (const instrument of song.instruments ?? []) {
    if (PART_OF[instrument]) add(PART_OF[instrument], instrument);
  }
  return [...parts].map(([name, details]) => ({ name, detail: details.join(', '), label: trackLabel(name) }));
}

export const COLOURS = ['#ff6b6f', '#f5b342', '#3ccb7f', '#4ea8ff', '#a78bfa', '#f472b6', '#2dd4bf', '#d9b84a'];
