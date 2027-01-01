// Stands in for the ACE-Step service on Modal: every job finishes at once.
const http = require('node:http');
const { randomBytes, randomUUID } = require('node:crypto');

module.exports = () => {
  const key = randomBytes(24).toString('hex');
  const server = http.createServer((req, res) => {
    const reply = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    req.resume();
    req.on('end', () => {
      if (req.headers['x-api-key'] !== key) return reply(401, {});
      if (req.method === 'POST' && req.url === '/jobs') return reply(200, { id: randomUUID() });
      if (req.method === 'GET' && /^\/jobs\/[\w-]+$/.test(req.url)) return reply(200, { status: 'done' });
      if (req.method === 'DELETE') return reply(200, {});
      return reply(404, {});
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ key, url: `http://127.0.0.1:${server.address().port}` });
    });
  });
};
