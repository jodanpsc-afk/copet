const { ok, created } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.get('/api/pets/:petId/members', (ctx) => ok(ctx.res, service.listMembers(ctx.user.id, ctx.params.petId)));
  router.post('/api/pets/:petId/invites', (ctx) => created(ctx.res, service.createInvite(ctx.user.id, ctx.params.petId, ctx.body)));
  router.post('/api/family/invites/:token/accept', (ctx) => created(ctx.res, service.acceptInvite(ctx.user.id, ctx.params.token)));
  router.put('/api/pets/:petId/members/:memberId', (ctx) => ok(ctx.res, service.updateMember(ctx.user.id, ctx.params.petId, ctx.params.memberId, ctx.body)));
  router.delete('/api/pets/:petId/members/:memberId', (ctx) => ok(ctx.res, service.removeMember(ctx.user.id, ctx.params.petId, ctx.params.memberId)));
}

module.exports = { register };
