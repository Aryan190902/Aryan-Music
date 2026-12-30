// Choices on the song form. Track names match the backend's services/songOptions.js.
export const GENRES = [
  ['none', 'No genre'], ['pop', 'Pop'], ['rock', 'Rock'], ['lo-fi', 'Lo-fi'], ['bollywood', 'Bollywood'],
  ['hindustani classical', 'Hindustani classical'], ['indian folk', 'Indian folk'], ['devotional', 'Devotional'],
  ['jazz', 'Jazz'], ['hip hop', 'Hip hop'], ['electronic dance music', 'Electronic dance'], ['ambient', 'Ambient'],
];

export const INSTRUMENTS = [
  'piano', 'acoustic guitar', 'electric guitar', 'bass guitar', 'drums', 'tabla', 'sitar', 'flute',
  'harmonium', 'violin', 'strings', 'synth', 'saxophone', 'dholak',
];

export const VOICES = [['any', 'Let the model choose'], ['female', 'Female'], ['male', 'Male'], ['duet', 'Duet'], ['choir', 'Choir']];

export const LANGUAGES = [
  ['unknown', 'Detect from lyrics'], ['en', 'English'], ['hi', 'Hindi'], ['pa', 'Punjabi'], ['ta', 'Tamil'],
  ['te', 'Telugu'], ['bn', 'Bengali'], ['es', 'Spanish'], ['fr', 'French'],
];

export const LENGTHS = [['30', '30 seconds'], ['60', '1 minute'], ['120', '2 minutes'], ['180', '3 minutes'], ['240', '4 minutes'], ['300', '5 minutes']];

export const TRACKS = [
  ['vocals', 'Vocals'], ['backing_vocals', 'Backing vocals'], ['drums', 'Drums'], ['percussion', 'Percussion'],
  ['bass', 'Bass'], ['guitar', 'Guitar'], ['keyboard', 'Keyboard'], ['strings', 'Strings'], ['synth', 'Synth'],
  ['brass', 'Brass'], ['woodwinds', 'Woodwinds'], ['fx', 'Effects'],
];

export const trackLabel = (name) => (name === 'mix' ? 'Full song' : Object.fromEntries(TRACKS)[name] ?? name);

/** 75 -> "1:15" */
export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export const lengthLabel = (seconds) => Object.fromEntries(LENGTHS)[String(seconds)] ?? `${seconds} seconds`;
