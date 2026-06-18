const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { sanitizeText } = require('../../utils/validators');

const SENSITIVE_WORDS = ['赌博', '色情', '违法', '辱骂', '私下卖药', '售卖药品', '加微信', '引流'];

function auditText(text = '') {
  const content = sanitizeText(text, 10000);
  const hit = SENSITIVE_WORDS.find((word) => content.includes(word));
  if (hit) return { status: 'pending', reason: `命中敏感词：${hit}`, hit_word: hit };
  return { status: 'approved', reason: '' };
}

function auditMedia(mediaIds = []) {
  return { status: 'approved', reason: '', media_count: Array.isArray(mediaIds) ? mediaIds.length : 0 };
}

function isUserBanned(userId) {
  const ban = store.find('moderationBans', (row) => row.user_id === userId && row.status === 'active');
  if (!ban) return false;
  if (ban.expires_at && new Date(ban.expires_at) <= new Date()) {
    store.update('moderationBans', ban.id, { status: 'expired' });
    return false;
  }
  return true;
}

function requireNotBanned(userId) {
  if (isUserBanned(userId)) throw new AppError(403, 'USER_BANNED', '账号已被禁言，暂不能发布或评论');
}

function banUser(adminId, userId, input = {}) {
  const ban = store.insert('moderationBans', {
    user_id: userId,
    reason: sanitizeText(input.reason, 300) || '违反社区规范',
    expires_at: input.expires_at || null,
    status: 'active',
    created_by: adminId,
  });
  store.insert('adminAuditLogs', { admin_id: adminId, action: 'user_ban', target_type: 'user', target_id: userId, detail: { reason: ban.reason } });
  return ban;
}

function unbanUser(adminId, userId) {
  store.filter('moderationBans', (row) => row.user_id === userId && row.status === 'active').forEach((row) => store.update('moderationBans', row.id, { status: 'cancelled' }));
  store.insert('adminAuditLogs', { admin_id: adminId, action: 'user_unban', target_type: 'user', target_id: userId, detail: {} });
  return { ok: true };
}

module.exports = { SENSITIVE_WORDS, auditText, auditMedia, isUserBanned, requireNotBanned, banUser, unbanUser };
