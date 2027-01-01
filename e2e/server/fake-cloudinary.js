// Replaces the Cloudinary calls the backend makes. No file leaves the machine.
const path = require('node:path');

const { SITE_URL } = require('../settings');

module.exports = (cloudinary) => {
  cloudinary.uploader.upload = async (file, { folder = 'uploads' } = {}) => {
    const name = path.basename(file);
    return { public_id: `${folder}/${name}`, secure_url: `${SITE_URL}/upload/v1/${folder}/${name}` };
  };
  cloudinary.uploader.destroy = async () => ({ result: 'ok' });

  const search = {
    expression: () => search,
    sort_by: () => search,
    execute: async () => ({ resources: [] }),
  };
  Object.defineProperty(cloudinary, 'search', { value: search, configurable: true });
};
