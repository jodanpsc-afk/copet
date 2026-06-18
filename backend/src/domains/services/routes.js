const { ok, created } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.get('/api/services', (ctx) => ok(ctx.res, service.list(ctx.query)), { auth: false });
  router.get('/api/services/favorites', (ctx) => ok(ctx.res, service.favorites(ctx.user.id)));
  router.get('/api/services/:serviceId', (ctx) => ok(ctx.res, service.detail(ctx.params.serviceId)), { auth: false });
  router.post('/api/services/:serviceId/favorite', (ctx) => ok(ctx.res, service.favorite(ctx.user.id, ctx.params.serviceId, true)));
  router.delete('/api/services/:serviceId/favorite', (ctx) => ok(ctx.res, service.favorite(ctx.user.id, ctx.params.serviceId, false)));
  router.post('/api/services/:serviceId/reviews', (ctx) => created(ctx.res, service.review(ctx.user.id, ctx.params.serviceId, ctx.body)));
  router.post('/api/merchant-applications', (ctx) => created(ctx.res, service.applyMerchant(ctx.user.id, ctx.body)));
}

module.exports = { register };
