const { ok, created } = require('../../infra/response');
const { getBearer } = require('../../infra/request');
const service = require('./service');

function register(router) {
  router.post('/api/auth/wechat-login', (ctx) => created(ctx.res, service.loginWithWechat(ctx.body)), { auth: false });
  router.post('/api/auth/bind-phone', (ctx) => ok(ctx.res, service.bindPhone(ctx.user.id, ctx.body.phone)));
  router.post('/api/auth/logout', (ctx) => ok(ctx.res, service.logout(ctx.user.id, getBearer(ctx.req))));

  router.get('/api/users/me', (ctx) => ok(ctx.res, service.publicUser(ctx.user)));
  router.put('/api/users/me', (ctx) => ok(ctx.res, service.updateProfile(ctx.user.id, ctx.body)));
  router.put('/api/users/me/privacy', (ctx) => ok(ctx.res, service.updatePrivacy(ctx.user.id, ctx.body)));
  router.post('/api/feedbacks', (ctx) => created(ctx.res, service.submitFeedback(ctx.user.id, ctx.body)));

  router.get('/api/agreement/:type', (ctx) => {
    const docs = {
      user: { title: '用户协议', content: '欢迎使用伴宠 CoPet。你应合法、合理使用产品能力，不发布违法违规内容。' },
      privacy: { title: '隐私政策', content: '伴宠 CoPet 仅为建档、记录、提醒和问答收集必要信息，不采集不必要隐私。手机号等敏感信息不会明文返回。' },
      ai: { title: 'AI 免责声明', content: 'AI 建议仅供参考，不能替代专业兽医诊断。出现严重、急性或持续异常症状时，请及时就医。' },
      about: { title: '关于我们', content: '伴宠 CoPet：你陪它长大，它伴你生活。' },
    };
    ok(ctx.res, docs[ctx.params.type] || docs.about);
  }, { auth: false });
}

module.exports = { register };
