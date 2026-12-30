// Admin-only music studio. Mounted at /api/music.
const express = require('express');
const { Router } = express;
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/auth');
const roleMiddleware = require('../middleware/role');
const Song = require('../models/Song');
const music = require('../services/music');
const { TRACKS, TAKE_ID, readSong, readMix, readClips } = require('../services/songOptions');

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
    const jobs = new Set(song.tracks.filter((t) => t.status === 'working').map((t) => t.jobId));
    for (const jobId of jobs) {
        const { status, error } = await music.status(jobId);
        if (status === 'working') continue;
        await Song.updateOne(
            { _id: song._id },
            { $set: { 'tracks.$[track].status': status, 'tracks.$[track].error': error } },
            { arrayFilters: [{ 'track.jobId': jobId }] },
        );
        changed = true;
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

router.post('/songs/:id/tracks', handle(async (req, res) => {
    const song = await findSong(req.params.id);
    if (!song) return res.status(404).json({ msg: 'Not found' });
    if (song.status !== 'done') return res.status(409).json({ msg: 'The song is not ready yet' });
    const asked = Array.isArray(req.body.tracks) ? req.body.tracks.filter((t) => TRACKS.includes(t)) : [];
    const have = new Set(song.tracks.filter((t) => t.status !== 'failed').map((t) => t.name));
    const wanted = [...new Set(asked)].filter((name) => !have.has(name));
    if (!asked.length) return res.status(400).json({ msg: 'Pick at least one track' });
    if (!wanted.length) return res.json({ song });

    const jobId = await music.startTracks(song.jobId, wanted);
    await Song.updateOne({ _id: song._id }, { $pull: { tracks: { name: { $in: wanted } } } });
    await Song.updateOne(
        { _id: song._id },
        { $push: { tracks: { $each: wanted.map((name) => ({ name, jobId, status: 'working' })) } } },
    );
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
