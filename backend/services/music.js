// Talks to the music service (ACE-Step on Modal). Its key never reaches the browser.
const axios = require('axios');

class NotConfigured extends Error {}

function client() {
    const { MUSIC_SERVICE_URL, MUSIC_API_KEY } = process.env;
    if (!MUSIC_SERVICE_URL || !MUSIC_API_KEY) throw new NotConfigured();
    return axios.create({
        baseURL: MUSIC_SERVICE_URL.replace(/\/+$/, ''),
        headers: { 'X-API-Key': MUSIC_API_KEY },
        timeout: 150000,
    });
}

module.exports = {
    NotConfigured,
    startSong: async (request) => (await client().post('/jobs', request)).data.id,
    startTracks: async (jobId, tracks) => (await client().post(`/jobs/${jobId}/tracks`, { tracks })).data.id,
    // Your own singing, stored as a new song. Answers { id, seconds }.
    startVocal: async (data, type) => (await client().post('/vocals', data,
        { headers: { 'Content-Type': type }, maxBodyLength: Infinity })).data,
    // One backing track to fit an uploaded vocal. It can then be split like any song.
    startBacking: async (jobId, request) => (await client().post(`/jobs/${jobId}/backing`, request)).data.id,
    status: async (jobId) => (await client().get(`/jobs/${jobId}`)).data,
    audio: async (jobId, name) => {
        const reply = await client().get(`/jobs/${jobId}/audio/${name}`, { responseType: 'arraybuffer' });
        return { data: reply.data, type: reply.headers['content-type'] || 'audio/mpeg' };
    },
    remove: async (jobId) => { await client().delete(`/jobs/${jobId}`); },
    saveTake: async (jobId, take, data, type) => {
        await client().put(`/jobs/${jobId}/takes/${take}`, data,
            { headers: { 'Content-Type': type }, maxBodyLength: Infinity });
    },
    removeTake: async (jobId, take) => { await client().delete(`/jobs/${jobId}/takes/${take}`); },
};
