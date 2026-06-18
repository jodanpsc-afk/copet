function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      const type = req.headers['content-type'] || '';
      if (type.includes('application/json')) {
        try { return resolve(JSON.parse(raw)); } catch (error) { return reject(error); }
      }
      return resolve({ raw });
    });
    req.on('error', reject);
  });
}

function getBearer(req) {
  const auth = req.headers.authorization || '';
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : '';
}

module.exports = { parseBody, getBearer };
