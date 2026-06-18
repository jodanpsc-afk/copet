const { ok } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.post('/api/admin/login', (ctx) => ok(ctx.res, service.login(ctx.body)), { auth: false });
  router.get('/api/admin/dashboard', (ctx) => ok(ctx.res, service.dashboard(ctx)), { auth: false });
  router.get('/api/admin/users', (ctx) => ok(ctx.res, service.users(ctx)), { auth: false });
  router.get('/api/admin/contents', (ctx) => ok(ctx.res, service.contents(ctx)), { auth: false });
  router.post('/api/admin/contents/:contentId/approve', (ctx) => ok(ctx.res, service.updateContent(ctx, ctx.params.contentId, 'approved', 'content_approve')), { auth: false });
  router.post('/api/admin/contents/:contentId/take-down', (ctx) => ok(ctx.res, service.updateContent(ctx, ctx.params.contentId, 'taken_down', 'content_take_down')), { auth: false });
  router.post('/api/admin/contents/:contentId/restore', (ctx) => ok(ctx.res, service.updateContent(ctx, ctx.params.contentId, 'approved', 'content_restore')), { auth: false });
  router.get('/api/admin/reports', (ctx) => ok(ctx.res, service.reports(ctx)), { auth: false });
  router.post('/api/admin/reports/:reportId/resolve', (ctx) => ok(ctx.res, service.resolveReport(ctx, ctx.params.reportId)), { auth: false });
  router.get('/api/admin/feedbacks', (ctx) => ok(ctx.res, service.feedbacks(ctx)), { auth: false });
  router.put('/api/admin/feedbacks/:feedbackId', (ctx) => ok(ctx.res, service.updateFeedback(ctx, ctx.params.feedbackId)), { auth: false });
  router.post('/api/admin/users/:userId/ban', (ctx) => ok(ctx.res, service.ban(ctx, ctx.params.userId)), { auth: false });
  router.post('/api/admin/users/:userId/unban', (ctx) => ok(ctx.res, service.unban(ctx, ctx.params.userId)), { auth: false });
  router.get('/api/admin/audit-logs', (ctx) => ok(ctx.res, service.auditLogs(ctx)), { auth: false });
}

module.exports = { register };
