const http = require('http');
const Router = require('./src/infra/router');
const { ok } = require('./src/infra/response');
const config = require('./src/config/env');
const mediaRoutes = require('./src/domains/media/routes');

const router = new Router();

router.get('/api/health', (ctx) => ok(ctx.res, { status: 'ok', env: config.env, time: new Date().toISOString() }), { auth: false });

require('./src/domains/auth/routes').register(router);
require('./src/domains/pets/routes').register(router);
mediaRoutes.register(router);
require('./src/domains/records/routes').register(router);
require('./src/domains/reminders/routes').register(router);
require('./src/domains/companionship/routes').register(router);
require('./src/domains/anniversaries/routes').register(router);
require('./src/domains/suggestions/routes').register(router);
require('./src/domains/family/routes').register(router);
require('./src/domains/community/routes').register(router);
require('./src/domains/moderation/routes').register(router);
require('./src/domains/messages/routes').register(router);
require('./src/domains/admin/routes').register(router);
require('./src/domains/platform/routes').register(router);
require('./src/domains/annual-reports/routes').register(router);
require('./src/domains/services/routes').register(router);
require('./src/domains/membership/routes').register(router);
require('./src/domains/social/routes').register(router);
require('./src/domains/home/routes').register(router);
require('./src/domains/ai/routes').register(router);

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (pathname.startsWith('/uploads/')) return mediaRoutes.serveUpload(req, res, pathname);
  return router.handle(req, res);
});

if (require.main === module) {
  server.listen(config.port, config.host, () => {
    console.log(`CoPet P0 API listening on http://${config.host}:${config.port}`);
  });
}

module.exports = server;
