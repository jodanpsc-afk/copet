const { ok } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.post('/api/follows/users/:userId', (ctx) => ok(ctx.res, service.setFollow(ctx.user.id, 'user', ctx.params.userId, true)));
  router.delete('/api/follows/users/:userId', (ctx) => ok(ctx.res, service.setFollow(ctx.user.id, 'user', ctx.params.userId, false)));
  router.post('/api/follows/pets/:petId', (ctx) => ok(ctx.res, service.setFollow(ctx.user.id, 'pet', ctx.params.petId, true)));
  router.delete('/api/follows/pets/:petId', (ctx) => ok(ctx.res, service.setFollow(ctx.user.id, 'pet', ctx.params.petId, false)));
  router.get('/api/following', (ctx) => ok(ctx.res, service.following(ctx.user.id)));
  router.get('/api/followers', (ctx) => ok(ctx.res, service.followers(ctx.user.id)));
  router.get('/api/community/following-feed', (ctx) => ok(ctx.res, service.followingFeed(ctx.user.id)));
  router.get('/api/community/local-feed', (ctx) => ok(ctx.res, service.localFeed(ctx.user.id)));
}

module.exports = { register };
