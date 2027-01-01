// Runs the real backend against a throwaway database, with fake outside services.
// Nothing here can reach your MongoDB, Cloudinary or Modal.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { ADMIN, STUDENT, API_PORT, API_URL, SITE_URL } = require('../settings');
const startFakeMusicService = require('./fake-music-service');
const fakeCloudinary = require('./fake-cloudinary');

const backend = path.resolve(__dirname, '../../backend');
const fromBackend = (name) => require(require.resolve(name, { paths: [backend] }));

async function main() {
  const password = process.env.E2E_PASSWORD;
  if (!password) throw new Error('Start the tests with "npm test", which sets E2E_PASSWORD.');

  const mongo = await MongoMemoryServer.create();
  const music = await startFakeMusicService();

  // Every setting the backend reads, so nothing falls through to a real one.
  Object.assign(process.env, {
    PORT: String(API_PORT),
    MONGODB_URI: mongo.getUri().replace(/\/$/, ''),
    JWT_SECRET: require('node:crypto').randomBytes(32).toString('hex'),
    ALLOWED_ORIGINS: SITE_URL,
    BACKEND_URL: API_URL,
    CLOUDINARY_CLOUD_NAME: 'e2e',
    CLOUDINARY_API_KEY: 'e2e',
    CLOUDINARY_API_SECRET: 'e2e',
    MUSIC_SERVICE_URL: music.url,
    MUSIC_API_KEY: music.key,
    TRUST_PROXY: '',
  });

  // A fresh working folder: your backend/.env is not read, and uploads land here.
  const workdir = fs.mkdtempSync(path.join(os.tmpdir(), 'aryan-music-e2e-'));
  fs.mkdirSync(path.join(workdir, 'uploads'));
  process.chdir(workdir);

  fakeCloudinary(require(path.join(backend, 'cloudinaryConfig.js')));

  // Seed the accounts through the app's own model, so passwords are hashed as usual.
  const mongoose = fromBackend('mongoose');
  const { schema } = require(path.join(backend, 'models/Users.js'));
  const seed = await mongoose.createConnection(`${process.env.MONGODB_URI}/MainDB`).asPromise();
  await seed.model('Users', schema).create(
    [
      { name: 'Test Admin', username: ADMIN, role: 'Admin' },
      { name: 'Test Student', username: STUDENT, role: 'Student' },
    ].map((user) => ({ ...user, password, mobileNo: '9000000000' })),
  );
  await seed.close();

  const stop = async () => {
    await mongo.stop();
    fs.rmSync(workdir, { recursive: true, force: true });
    process.exit(0);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);

  require(path.join(backend, 'server.js'));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
