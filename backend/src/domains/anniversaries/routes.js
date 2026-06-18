const { ok, created } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.get('/api/anniversaries', (ctx) => ok(ctx.res, service.listAnniversaries(ctx.user.id, ctx.query)));
  router.post('/api/anniversaries', (ctx) => created(ctx.res, service.createAnniversary(ctx.user.id, ctx.body)));
  router.put('/api/anniversaries/:anniversaryId', (ctx) => ok(ctx.res, service.updateAnniversary(ctx.user.id, ctx.params.anniversaryId, ctx.body)));
  router.delete('/api/anniversaries/:anniversaryId', (ctx) => ok(ctx.res, service.deleteAnniversary(ctx.user.id, ctx.params.anniversaryId)));
  router.post('/api/anniversaries/:anniversaryId/reminder', (ctx) => created(ctx.res, service.createReminder(ctx.user.id, ctx.params.anniversaryId)));
  router.get('/api/anniversaries/cards/today', (ctx) => ok(ctx.res, service.todayCards(ctx.user.id, ctx.query)));
}

module.exports = { register };
