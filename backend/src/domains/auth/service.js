const store = require('../../infra/store');
const { issueToken } = require('../../infra/token');
const { AppError } = require('../../infra/errors');
const { maskPhone, sanitizeText } = require('../../utils/validators');
const { EVENTS, track } = require('../analytics/service');

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    nickname: user.nickname,
    avatar: user.avatar,
    gender: user.gender,
    city: user.city,
    pet_role: user.pet_role,
    community_name: user.community_name,
    phone_masked: maskPhone(user.phone),
    privacy: user.privacy,
    created_at: user.created_at,
  };
}

function defaultPrivacy() {
  return {
    default_diary_visibility: 'private',
    allow_follow: true,
    show_same_city: false,
  };
}

function loginWithWechat({ code, openid, unionid, nickname, avatar }) {
  const resolvedOpenid = openid || (code ? `dev_openid_${code}` : `dev_openid_${Date.now()}`);
  let user = store.find('users', (row) => row.openid === resolvedOpenid);
  if (!user) {
    user = store.insert('users', {
      openid: resolvedOpenid,
      unionid: unionid || null,
      nickname: sanitizeText(nickname, 40) || '伴宠用户',
      avatar: avatar || '',
      gender: '',
      city: '',
      pet_role: '新手养宠人',
      community_name: sanitizeText(nickname, 40) || '伴宠用户',
      phone: '',
      privacy: defaultPrivacy(),
      status: 'active',
    });
  } else {
    const patch = {};
    if (unionid && !user.unionid) patch.unionid = unionid;
    if (nickname) patch.nickname = sanitizeText(nickname, 40);
    if (avatar) patch.avatar = avatar;
    if (Object.keys(patch).length) user = store.update('users', user.id, patch);
  }
  const token = issueToken({ user_id: user.id });
  store.insert('sessions', { user_id: user.id, token, platform: 'wechat_miniprogram', status: 'active' });
  track(user.id, EVENTS.LOGIN, { platform: 'wechat_miniprogram' });
  return { token, user: publicUser(user) };
}

function bindPhone(userId, phone) {
  if (!/^1\d{10}$/.test(String(phone || ''))) throw new AppError(400, 'VALIDATION_ERROR', '请输入有效手机号');
  const user = store.update('users', userId, { phone: String(phone) });
  return publicUser(user);
}

function updateProfile(userId, input) {
  const patch = {
    nickname: sanitizeText(input.nickname, 40),
    avatar: sanitizeText(input.avatar, 500),
    gender: sanitizeText(input.gender, 20),
    city: sanitizeText(input.city, 50),
    pet_role: sanitizeText(input.pet_role, 50),
    community_name: sanitizeText(input.community_name, 40),
  };
  Object.keys(patch).forEach((key) => (patch[key] === '' || patch[key] === undefined) && delete patch[key]);
  return publicUser(store.update('users', userId, patch));
}

function updatePrivacy(userId, input) {
  const user = store.get('users', userId);
  const privacy = {
    ...defaultPrivacy(),
    ...(user.privacy || {}),
    ...(input || {}),
  };
  if (!['private', 'public'].includes(privacy.default_diary_visibility)) {
    throw new AppError(400, 'VALIDATION_ERROR', '日记默认可见性只能是 private 或 public');
  }
  privacy.allow_follow = !!privacy.allow_follow;
  privacy.show_same_city = !!privacy.show_same_city;
  return publicUser(store.update('users', userId, { privacy }));
}

function submitFeedback(userId, input) {
  const content = sanitizeText(input.content, 1000);
  if (!content) throw new AppError(400, 'VALIDATION_ERROR', '反馈内容不能为空');
  const feedback = store.insert('feedbacks', {
    user_id: userId,
    type: sanitizeText(input.type, 40) || 'general',
    content,
    contact: sanitizeText(input.contact, 100),
    status: 'open',
  });
  track(userId, EVENTS.FEEDBACK_SUBMIT, { type: feedback.type });
  return feedback;
}

function logout(userId, token) {
  const session = store.find('sessions', (row) => row.user_id === userId && row.token === token && row.status === 'active');
  if (session) store.update('sessions', session.id, { status: 'revoked' });
  return { ok: true };
}

module.exports = { publicUser, loginWithWechat, bindPhone, updateProfile, updatePrivacy, submitFeedback, logout };
