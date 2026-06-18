const { ok } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.get('/api/home', (ctx) => ok(ctx.res, service.home(ctx.user.id, ctx.query)));
}

module.exports = { register };
