const { ok } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.get('/api/messages', (ctx) => ok(ctx.res, service.listMessages(ctx.user.id, ctx.query)));
  router.get('/api/messages/unread-count', (ctx) => ok(ctx.res, service.unreadCount(ctx.user.id)));
  router.post('/api/messages/:messageId/read', (ctx) => ok(ctx.res, service.markRead(ctx.user.id, ctx.params.messageId)));
  router.post('/api/messages/read-all', (ctx) => ok(ctx.res, service.readAll(ctx.user.id)));
  router.get('/api/messages/settings', (ctx) => ok(ctx.res, service.getSettings(ctx.user.id)));
  router.put('/api/messages/settings', (ctx) => ok(ctx.res, service.updateSettings(ctx.user.id, ctx.body)));
}

module.exports = { register };
