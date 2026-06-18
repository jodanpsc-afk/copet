const store = require('../../infra/store');
const { sanitizeText } = require('../../utils/validators');
const { EVENTS, track } = require('../analytics/service');

const TYPES = ['reminder', 'interaction', 'system', 'audit'];

function sendInAppMessage(userId, payload = {}) {
  if (!userId) return null;
  const type = TYPES.includes(payload.type) ? payload.type : 'system';
  const settings = getSettings(userId);
  if (!payload.force && (settings.channels?.inbox === false || settings[type] === false)) return null;
  return store.insert('messages', {
    user_id: userId,
    type,
    title: sanitizeText(payload.title, 100) || '伴宠消息',
    content: sanitizeText(payload.content, 1000),
    target_type: sanitizeText(payload.target_type, 50),
    target_id: sanitizeText(payload.target_id, 80),
    status: 'unread',
    channel: payload.channel || 'inbox',
    created_at: payload.created_at || new Date().toISOString(),
    read_at: null,
  });
}

function sendWechatSubscribeMessage(userId, payload = {}) {
  return { channel: 'wechat', status: 'reserved', user_id: userId, title: payload.title || '' };
}

function sendAppPush(userId, payload = {}) {
  return { channel: 'app', status: 'reserved', user_id: userId, title: payload.title || '' };
}

function listMessages(userId, query = {}) {
  return store.filter('messages', (row) => {
    if (row.user_id !== userId) return false;
    if (query.type && row.type !== query.type) return false;
    if (query.status && row.status !== query.status) return false;
    return true;
  }).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function unreadCount(userId) {
  return { count: store.filter('messages', (row) => row.user_id === userId && row.status === 'unread').length };
}

function markRead(userId, messageId) {
  const msg = store.get('messages', messageId);
  if (!msg || msg.user_id !== userId) return null;
  if (msg.status === 'read') return msg;
  const updated = store.update('messages', messageId, { status: 'read', read_at: new Date().toISOString() });
  track(userId, EVENTS.MESSAGE_READ, { message_id: messageId, type: msg.type });
  return updated;
}

function readAll(userId) {
  const unread = store.filter('messages', (row) => row.user_id === userId && row.status === 'unread');
  unread.forEach((row) => {
    store.update('messages', row.id, { status: 'read', read_at: new Date().toISOString() });
    track(userId, EVENTS.MESSAGE_READ, { message_id: row.id, type: row.type, source: 'read_all' });
  });
  return unreadCount(userId);
}

function getSettings(userId) {
  let settings = store.find('notificationSettings', (row) => row.user_id === userId);
  if (!settings) {
    settings = store.insert('notificationSettings', { user_id: userId, reminder: true, interaction: true, system: true, audit: true, channels: { inbox: true, wechat: false, app: false } });
  }
  return settings;
}

function updateSettings(userId, input = {}) {
  const current = getSettings(userId);
  const patch = {
    reminder: input.reminder !== undefined ? !!input.reminder : current.reminder,
    interaction: input.interaction !== undefined ? !!input.interaction : current.interaction,
    system: input.system !== undefined ? !!input.system : current.system,
    audit: input.audit !== undefined ? !!input.audit : current.audit,
    channels: { ...(current.channels || {}), ...(input.channels || {}) },
  };
  return store.update('notificationSettings', current.id, patch);
}

module.exports = { sendInAppMessage, sendWechatSubscribeMessage, sendAppPush, listMessages, unreadCount, markRead, readAll, getSettings, updateSettings };
