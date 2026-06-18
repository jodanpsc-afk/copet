const { ok, created } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.post('/api/diaries', (ctx) => created(ctx.res, service.createDiary(ctx.user.id, ctx.body)));
  router.get('/api/diaries', (ctx) => ok(ctx.res, service.listDiaries(ctx.user.id, ctx.query)));
  router.delete('/api/diaries/:diaryId', (ctx) => ok(ctx.res, service.deleteDiary(ctx.user.id, ctx.params.diaryId)));

  router.post('/api/health-records', (ctx) => created(ctx.res, service.createHealthRecord(ctx.user.id, ctx.body)));
  router.get('/api/health-records', (ctx) => ok(ctx.res, service.listHealthRecords(ctx.user.id, ctx.query)));
  router.put('/api/health-records/:recordId', (ctx) => ok(ctx.res, service.updateHealthRecord(ctx.user.id, ctx.params.recordId, ctx.body)));
  router.delete('/api/health-records/:recordId', (ctx) => ok(ctx.res, service.deleteHealthRecord(ctx.user.id, ctx.params.recordId)));

  router.post('/api/feeding-records', (ctx) => created(ctx.res, service.createFeedingRecord(ctx.user.id, ctx.body)));
  router.get('/api/feeding-records', (ctx) => ok(ctx.res, service.listFeedingRecords(ctx.user.id, ctx.query)));

  router.get('/api/timeline', (ctx) => ok(ctx.res, service.timeline(ctx.user.id, ctx.query)));
  router.get('/api/health-trends', (ctx) => ok(ctx.res, service.healthTrends(ctx.user.id, ctx.query)));
  router.get('/api/health-stats', (ctx) => ok(ctx.res, service.healthStats(ctx.user.id, ctx.query)));
}

module.exports = { register };
