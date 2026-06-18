const { ok, created } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.post('/api/ai/chat', async (ctx) => created(ctx.res, await service.ask(ctx.user.id, ctx.body)));
  router.get('/api/ai/sessions', (ctx) => ok(ctx.res, service.listSessions(ctx.user.id)));
  router.get('/api/ai/sessions/:sessionId', (ctx) => ok(ctx.res, service.getSession(ctx.user.id, ctx.params.sessionId)));
}

module.exports = { register };
