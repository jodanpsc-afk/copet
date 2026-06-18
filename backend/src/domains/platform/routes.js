const { ok, created } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.post('/api/auth/bind-identity', (ctx) => created(ctx.res, service.bindIdentity(ctx.user.id, ctx.body)));
  router.get('/api/auth/identities', (ctx) => ok(ctx.res, service.listIdentities(ctx.user.id)));
  router.delete('/api/auth/identities/:identityId', (ctx) => ok(ctx.res, service.removeIdentity(ctx.user.id, ctx.params.identityId)));
  router.get('/api/platform/capabilities', (ctx) => ok(ctx.res, service.capabilities()), { auth: false });
}

module.exports = { register };
