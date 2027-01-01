// Ports picked so a test run never collides with (or reuses) your dev servers.
const SITE_PORT = 3100;
const API_PORT = 5100;

module.exports = {
  SITE_PORT,
  API_PORT,
  SITE_URL: `http://127.0.0.1:${SITE_PORT}`,
  API_URL: `http://127.0.0.1:${API_PORT}`,
  // Fake accounts that exist only in the throwaway database.
  ADMIN: 'e2e-admin',
  STUDENT: 'e2e-student',
};
