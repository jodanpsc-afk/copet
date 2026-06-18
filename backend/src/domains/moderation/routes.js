const { ok } = require('../../infra/response');
const service = require('./service');

function register(router) {
  router.get('/api/moderation/sensitive-words', (ctx) => ok(ctx.res, { words: service.SENSITIVE_WORDS }));
}

module.exports = { register };
