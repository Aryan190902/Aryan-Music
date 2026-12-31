// Admin-only music studio. Mounted at /api/music.
const express = require('express');
const { Router } = express;
const mongoose = require('mongoose');
const multer = require('multer');
const authMiddleware = require('../middleware/auth');
const roleMiddleware = require('../middleware/role');
const Song = require('../models/Song');
const music = require('../services/music');
const {
    TRACKS, BACKING_PARTS, slug, TAKE_ID,
    readSong, readVocal, backingCaption, readMix, readClips,
} = require('../services/songOptions');

const router = Router();
router.use(authMiddleware, roleMiddleware(['Admin']));

const handle = (action) => async (req, res) => {
    try {
        await action(req, res);
    } catch (err) {
        if (err instanceof music.NotConfigured) {
            return res.status(503).json({ msg: "The music service isn't set up yet" });
        }
        // Never pass the service's 401 on: the site would take it as the admin being signed out.
        if (err.isAxiosError) return res.status(502).json({ msg: "The music service didn't answer" });
        console.error(err);
        res.status(500).json({ msg: 'Server error' });
    }
};

const vocalUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 60 * 1024 * 1024, files: 1, fields: 10 },
}).single('vocal');
const takeVocal = (req, res, next) => vocalUpload(req, res, (err) => {
    if (!err) return next();
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    res.status(tooBig ? 413 : 400).json({ msg: tooBig ? 'That file is over 60 MB' : "Couldn't read the upload" });
});

// Asks for the backing to a vocal. Answers the track to show as being made.
async function startBacking(song, vocalId) {
    const jobId = await music.startBacking(vocalId, {
        instruments: song.instruments.map(slug),
        caption: backingCaption(song),
        bpm: song.bpm ?? null,
        key: song.key ?? '',
    });
    return { name: 'backing', jobId, status: 'working' };
}

const findSong = async (id) => (mongoose.isValidObjectId(id) ? Song.findById(id) : null);

// Ask the service about anything still being made and record what it says.
async function refresh(song) {
    let changed = false;
    if (song.status === 'working') {
        const { status, error } = await music.status(song.jobId);
        if (status !== 'working') {
            await Song.updateOne({ _id: song._id }, { $set: { status, error } });
            changed = true;
        }
    }
    const working = song.tracks.filter((t) => t.status === 'working');
    for (const jobId of new Set(working.map((t) => t.jobId))) {
        const { status, error, ready = [] } = await music.status(jobId);
        for (const { name } of working.filter((t) => t.jobId === jobId)) {
            // A part can be played before its job ends. A vocal's job can also end without one.
            let next = ready.includes(name) ? 'done' : status;
            if (next === 'done' && song.source === 'vocal' && !ready.includes(name)) next = 'failed';
            if (next === 'working') continue;
            await Song.updateOne(
                { _id: song._id },
                { $set: { 'tracks.$[track].status': next, 'tracks.$[track].error': error } },
                { arrayFilters: [{ 'track.jobId': jobId, 'track.name': name }] },
            );
            changed = true;
        }
    }
    return changed ? Song.findById(song._id) : song;
}

router.get('/songs', handle(async (req, res) => {
    const songs = await Song.find().sort({ createdAt: -1 }).limit(100);
    // A service that is down shouldn't hide the list.
    const fresh = await Promise.all(songs.map((song) => refresh(song).catch(() => song)));
    res.json({ songs: fresh.filter(Boolean) });
}));

router.post('/songs', handle(async (req, res) => {
    const { song, error } = readSong(req.body);
    if (error) return res.status(400).json({ msg: error });
    const jobId = await music.startSong({
        caption: song.caption,
        lyrics: song.lyrics,
        instrumental: song.instrumental,
        language: song.language,
        seconds: song.seconds,
    });
    res.status(201).json({ song: await Song.create({ ...song, jobId }) });
}));

// Your own singing (a file or a recording) plus the instruments its backing should have.
router.post('/vocals', takeVocal, handle(async (req, res) => {
    const { song, error } = readVocal(req.body);
    if (error) return res.status(400).json({ msg: error });
    if (!req.file?.size) return res.status(400).json({ msg: 'Add your vocal first' });
    let vocal;
    try {
        vocal = await music.startVocal(req.file.buffer, req.file.mimetype);
    } catch (err) {
        const status = err.response?.status;
        if (status === 422 || status === 413) return res.status(status).json({ msg: err.response.data.detail });
        if (status === 404) {
            return res.status(503).json({ msg: 'The music service is out of date. Deploy it again.' });
        }
        throw err;
    }
    let tracks;
    try {
        tracks = [await startBacking(song, vocal.id)];
    } catch (err) {
        await music.remove(vocal.id).catch(() => {}); // don't leave a vocal that no song points to
        throw err;
    }
    const saved = await Song.create({ ...song, seconds: vocal.seconds, jobId: vocal.id, status: 'done', tracks });
    res.status(201).json({ song: saved });
}));

router.post('/songs/:id/tracks', handle(async (req, res) => {
    const song = await findSong(req.params.id);
    if (!song) return res.status(404).json({ msg: 'Not found' });
    if (song.status !== 'done') return res.status(409).json({ msg: 'The song is not ready yet' });
    // A vocal's parts are split from its backing, not from the singing.
    const vocal = song.source === 'vocal';
    const allowed = vocal ? ['backing', ...BACKING_PARTS] : TRACKS;
    const asked = Array.isArray(req.body.tracks) ? req.body.tracks.filter((t) => allowed.includes(t)) : [];
    const have = new Set(song.tracks.filter((t) => t.status !== 'failed').map((t) => t.name));
    const wanted = [...new Set(asked)].filter((name) => !have.has(name));
    if (!asked.length) return res.status(400).json({ msg: 'Pick at least one track' });
    if (!wanted.length) return res.json({ song });

    let tracks;
    if (vocal && wanted.includes('backing')) {
        tracks = [await startBacking(song, song.jobId)];
    } else {
        const source = vocal ? song.tracks.find((t) => t.name === 'backing' && t.status === 'done')?.jobId : song.jobId;
        if (!source) return res.status(409).json({ msg: 'The backing track is not ready yet' });
        const jobId = await music.startTracks(source, wanted);
        tracks = wanted.map((name) => ({ name, jobId, status: 'working' }));
    }
    await Song.updateOne({ _id: song._id }, { $pull: { tracks: { name: { $in: tracks.map((t) => t.name) } } } });
    await Song.updateOne({ _id: song._id }, { $push: { tracks: { $each: tracks } } });
    res.status(202).json({ song: await Song.findById(song._id) });
}));

router.put('/songs/:id/mix', handle(async (req, res) => {
    const song = await findSong(req.params.id);
    if (!song) return res.status(404).json({ msg: 'Not found' });
    await Song.updateOne(
        { _id: song._id },
        { $set: { mix: readMix(req.body.mix), clips: readClips(req.body.clips) } },
    );
    res.json({ msg: 'Saved' });
}));

// A microphone recording, sent as the raw audio the browser made.
router.post('/songs/:id/takes', express.raw({ type: 'audio/*', limit: '30mb' }), handle(async (req, res) => {
    const song = await findSong(req.params.id);
    if (!song) return res.status(404).json({ msg: 'Not found' });
    if (song.status !== 'done') return res.status(409).json({ msg: 'The song is not ready yet' });
    if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ msg: 'No audio received' });
    if (song.takes.length >= 30) return res.status(400).json({ msg: 'This song has 30 recordings. Delete one first.' });
    const take = {
        id: `take-${Date.now().toString(36)}`,
        // Numbered after the highest one left, so deleting never makes two with one name.
        name: `Recording ${Math.max(0, ...song.takes.map((t) => Number(t.name.split(' ')[1]) || 0)) + 1}`,
    };
    await music.saveTake(song.jobId, take.id, req.body, req.get('content-type'));
    await Song.updateOne({ _id: song._id }, { $push: { takes: take } });
    res.status(201).json({ take });
}));

router.delete('/songs/:id/takes/:take', handle(async (req, res) => {
    const song = await findSong(req.params.id);
    const { take } = req.params;
    if (!song || !TAKE_ID.test(take)) return res.status(404).json({ msg: 'Not found' });
    await music.removeTake(song.jobId, take);
    await Song.updateOne({ _id: song._id }, { $pull: { takes: { id: take } } });
    res.json({ msg: 'Deleted' });
}));

router.get('/songs/:id/audio/:name', handle(async (req, res) => {
    const song = await findSong(req.params.id);
    const { name } = req.params;
    let jobId = song?.tracks.find((t) => t.name === name && t.status === 'done')?.jobId;
    if (song?.status === 'done' && (name === 'mix' || song.takes.some((take) => take.id === name))) jobId = song.jobId;
    if (!jobId) return res.status(404).json({ msg: 'Not found' });
    const { data, type } = await music.audio(jobId, name);
    res.set('Cache-Control', 'private, max-age=86400');
    res.type(type).send(Buffer.from(data));
}));

router.delete('/songs/:id', handle(async (req, res) => {
    const song = await findSong(req.params.id);
    if (!song) return res.status(404).json({ msg: 'Not found' });
    for (const jobId of new Set([song.jobId, ...song.tracks.map((t) => t.jobId)])) {
        await music.remove(jobId);
    }
    await song.deleteOne();
    res.json({ msg: 'Deleted' });
}));

module.exports = router;
