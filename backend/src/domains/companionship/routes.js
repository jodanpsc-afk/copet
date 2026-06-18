const { ok, created } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.post('/api/companionship-records', (ctx) => created(ctx.res, service.createRecord(ctx.user.id, ctx.body)));
  router.get('/api/companionship-records', (ctx) => ok(ctx.res, service.listRecords(ctx.user.id, ctx.query)));
  router.get('/api/companionship-records/latest', (ctx) => ok(ctx.res, service.latestRecord(ctx.user.id, ctx.query)));
  router.delete('/api/companionship-records/:recordId', (ctx) => ok(ctx.res, service.deleteRecord(ctx.user.id, ctx.params.recordId)));
}

module.exports = { register };
