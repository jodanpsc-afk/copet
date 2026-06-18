const { ok, created } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.get('/api/suggestions', (ctx) => ok(ctx.res, service.list(ctx.user.id, ctx.query)));
  router.post('/api/suggestions/generate', (ctx) => created(ctx.res, service.generate(ctx.user.id, ctx.body)));
  router.post('/api/suggestions/:suggestionId/dismiss', (ctx) => ok(ctx.res, service.dismiss(ctx.user.id, ctx.params.suggestionId)));
  router.post('/api/suggestions/:suggestionId/accept-reminder', (ctx) => created(ctx.res, service.acceptReminder(ctx.user.id, ctx.params.suggestionId, ctx.body)));
}

module.exports = { register };
