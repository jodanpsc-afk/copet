const { ok, created } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.get('/api/community/posts', (ctx) => ok(ctx.res, service.listPosts(ctx.user.id, ctx.query)));
  router.post('/api/community/posts', (ctx) => created(ctx.res, service.createPost(ctx.user.id, ctx.body)));
  router.get('/api/community/posts/:postId', (ctx) => ok(ctx.res, service.getPost(ctx.user.id, ctx.params.postId)));
  router.delete('/api/community/posts/:postId', (ctx) => ok(ctx.res, service.deletePost(ctx.user.id, ctx.params.postId)));
  router.post('/api/community/posts/:postId/like', (ctx) => ok(ctx.res, service.setInteraction(ctx.user.id, ctx.params.postId, 'like', true)));
  router.delete('/api/community/posts/:postId/like', (ctx) => ok(ctx.res, service.setInteraction(ctx.user.id, ctx.params.postId, 'like', false)));
  router.post('/api/community/posts/:postId/favorite', (ctx) => ok(ctx.res, service.setInteraction(ctx.user.id, ctx.params.postId, 'favorite', true)));
  router.delete('/api/community/posts/:postId/favorite', (ctx) => ok(ctx.res, service.setInteraction(ctx.user.id, ctx.params.postId, 'favorite', false)));
  router.get('/api/community/posts/:postId/comments', (ctx) => ok(ctx.res, service.listComments(ctx.user.id, ctx.params.postId)));
  router.post('/api/community/posts/:postId/comments', (ctx) => created(ctx.res, service.createComment(ctx.user.id, ctx.params.postId, ctx.body)));
  router.delete('/api/community/comments/:commentId', (ctx) => ok(ctx.res, service.deleteComment(ctx.user.id, ctx.params.commentId)));
  router.post('/api/community/reports', (ctx) => created(ctx.res, service.report(ctx.user.id, ctx.body)));
  router.get('/api/users/me/posts', (ctx) => ok(ctx.res, service.myPosts(ctx.user.id)));
  router.get('/api/users/me/favorites', (ctx) => ok(ctx.res, service.myFavorites(ctx.user.id)));
}

module.exports = { register };
