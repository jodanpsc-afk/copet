const { ok, created } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.get('/api/membership/status', (ctx) => ok(ctx.res, service.status(ctx.user.id)));
  router.get('/api/membership/plans', (ctx) => ok(ctx.res, service.plans()), { auth: false });
  router.post('/api/orders', (ctx) => created(ctx.res, service.createOrder(ctx.user.id, ctx.body)));
  router.post('/api/orders/:orderId/pay/mock', (ctx) => ok(ctx.res, service.mockPay(ctx.user.id, ctx.params.orderId)));
  router.get('/api/rights/check', (ctx) => ok(ctx.res, service.checkRight(ctx.user.id, ctx.query.right)));
}

module.exports = { register };
