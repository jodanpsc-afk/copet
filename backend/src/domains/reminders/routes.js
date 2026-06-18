const { ok, created } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.post('/api/reminders', (ctx) => created(ctx.res, service.createReminder(ctx.user.id, ctx.body)));
  router.get('/api/reminders', (ctx) => ok(ctx.res, service.listReminders(ctx.user.id, ctx.query)));
  router.put('/api/reminders/:reminderId', (ctx) => ok(ctx.res, service.updateReminder(ctx.user.id, ctx.params.reminderId, ctx.body)));
  router.delete('/api/reminders/:reminderId', (ctx) => ok(ctx.res, service.cancelReminder(ctx.user.id, ctx.params.reminderId)));

  router.get('/api/todos/today', (ctx) => ok(ctx.res, service.generateDueTasks(ctx.user.id, ctx.query.date)));
  router.post('/api/todos/:taskId/complete', (ctx) => ok(ctx.res, service.completeTask(ctx.user.id, ctx.params.taskId, ctx.body)));
  router.post('/api/todos/:taskId/skip', (ctx) => ok(ctx.res, service.skipTask(ctx.user.id, ctx.params.taskId)));
  router.post('/api/todos/:taskId/snooze', (ctx) => ok(ctx.res, service.snoozeTask(ctx.user.id, ctx.params.taskId, ctx.body)));
}

module.exports = { register };
