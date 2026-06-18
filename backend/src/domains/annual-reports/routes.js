const { ok, created } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.get('/api/annual-reports/:year', (ctx) => ok(ctx.res, service.report(ctx.user.id, ctx.params.year, ctx.query)));
  router.post('/api/annual-reports/:year/share-token', (ctx) => created(ctx.res, service.shareToken(ctx.user.id, ctx.params.year, ctx.body)));
}

module.exports = { register };
