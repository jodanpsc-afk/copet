const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { sanitizeText } = require('../../utils/validators');

function bindIdentity(userId, input = {}) {
  const provider = sanitizeText(input.provider, 50);
  const identifier = sanitizeText(input.identifier || input.openid || input.phone, 120);
  if (!provider || !identifier) throw new AppError(400, 'VALIDATION_ERROR', '登录方式和标识不能为空');
  const existing = store.find('userIdentities', (row) => row.provider === provider && row.identifier === identifier && row.status !== 'deleted');
  if (existing && existing.user_id !== userId) throw new AppError(409, 'IDENTITY_BOUND', '该登录方式已被其他账号绑定');
  if (existing) return existing;
  return store.insert('userIdentities', { user_id: userId, provider, identifier, status: 'active', meta: input.meta || {} });
}

function listIdentities(userId) {
  const explicit = store.filter('userIdentities', (row) => row.user_id === userId && row.status === 'active');
  const user = store.get('users', userId);
  const implicit = [];
  if (user?.openid) implicit.push({ id: 'implicit_wechat', user_id: userId, provider: 'wechat_miniprogram', identifier: user.openid.replace(/(.{6}).+/, '$1***'), status: 'active' });
  if (user?.phone) implicit.push({ id: 'implicit_phone', user_id: userId, provider: 'phone', identifier: user.phone.replace(/^(\d{3})\d+(\d{4})$/, '$1****$2'), status: 'active' });
  return [...implicit, ...explicit];
}

function removeIdentity(userId, id) {
  const row = store.get('userIdentities', id);
  if (!row || row.user_id !== userId) throw new AppError(404, 'NOT_FOUND', '登录方式不存在');
  return store.update('userIdentities', id, { status: 'deleted' });
}

function capabilities() {
  return {
    api_style: 'REST/JSON',
    user_key: 'internal_user_id',
    media_url: 'unified_url',
    channels: ['inbox', 'wechat', 'app'],
    auth_providers: ['wechat_miniprogram', 'phone', 'app_wechat_reserved', 'apple_reserved'],
    app_ready: true,
  };
}

module.exports = { bindIdentity, listIdentities, removeIdentity, capabilities };
