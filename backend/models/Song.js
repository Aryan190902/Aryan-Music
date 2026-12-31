const mongoose = require('mongoose');

// One separated instrument track of a song.
const trackSchema = new mongoose.Schema({
    name: { type: String, required: true },
    jobId: { type: String, required: true },
    status: { type: String, enum: ['working', 'done', 'failed'], default: 'working' },
    error: String,
}, { _id: false });

// A generated song. The audio itself stays with the music service; this is what we know about it.
const songSchema = new mongoose.Schema({
    title: { type: String, required: true },
    // 'vocal': the "mix" is the admin's own singing and the tracks are instruments added to it.
    source: { type: String, enum: ['lyrics', 'vocal'], default: 'lyrics' },
    genre: String,
    instruments: [String],
    voice: String,
    description: String,
    lyrics: String,
    instrumental: Boolean,
    language: String,
    seconds: Number,
    bpm: Number, // tempo and key, if the admin gave them for their vocal
    key: String,
    caption: String,
    jobId: { type: String, required: true },
    status: { type: String, enum: ['working', 'done', 'failed'], default: 'working' },
    error: String,
    tracks: [trackSchema],
    mix: { type: mongoose.Schema.Types.Mixed, default: {} }, // saved fader settings per track
    clips: { type: mongoose.Schema.Types.Mixed, default: {} }, // how each track was cut and arranged
    takes: [{ _id: false, id: String, name: String }], // microphone recordings
}, { timestamps: true, minimize: false });

module.exports = mongoose.model('Song', songSchema);
