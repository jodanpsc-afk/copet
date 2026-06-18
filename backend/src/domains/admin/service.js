const { randomBytes } = require('crypto');
const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { sanitizeText } = require('../../utils/validators');
const moderation = require('../moderation/service');
const { EVENTS, track } = require('../analytics/service');
const messages = require('../messages/service');

function ensureDefaultAdmin() {
  let admin = store.find('adminUsers', (row) => row.username === (process.env.ADMIN_USERNAME || 'admin'));
  if (!admin) {
    admin = store.insert('adminUsers', { username: process.env.ADMIN_USERNAME || 'admin', password: process.env.ADMIN_PASSWORD || 'copet-admin', role: 'super_admin', status: 'active' });
  }
  return admin;
}

function login(input = {}) {
  ensureDefaultAdmin();
  const username = sanitizeText(input.username, 80);
  const password = String(input.password || '');
  const admin = store.find('adminUsers', (row) => row.username === username && row.status === 'active');
  if (!admin || admin.password !== password) throw new AppError(401, 'ADMIN_UNAUTHORIZED', '管理员账号或密码错误');
  const token = `admin_${randomBytes(24).toString('hex')}`;
  store.update('adminUsers', admin.id, { token, last_login_at: new Date().toISOString() });
  track(null, EVENTS.ADMIN_LOGIN, { admin_id: admin.id });
  return { token, admin: { id: admin.id, username: admin.username, role: admin.role } };
}

function adminFromContext(ctx) {
  const raw = ctx.req.headers.authorization || ctx.query.admin_token || '';
  const token = raw.replace(/^Bearer\s+/i, '');
  const admin = store.find('adminUsers', (row) => row.token === token && row.status === 'active');
  if (!admin) throw new AppError(401, 'ADMIN_UNAUTHORIZED', '请先登录管理后台');
  return admin;
}

function audit(admin, action, targetType, targetId, detail = {}) {
  return store.insert('adminAuditLogs', { admin_id: admin.id, action, target_type: targetType, target_id: targetId, detail, created_at: new Date().toISOString() });
}

function dashboard(ctx) {
  adminFromContext(ctx);
  return {
    users: store.all('users').length,
    pets: store.all('pets').filter((p) => p.status !== 'deleted').length,
    diaries: store.all('diaries').length,
    community_posts: store.all('communityPosts').filter((p) => p.status !== 'deleted').length,
    pending_contents: store.all('communityPosts').filter((p) => p.status === 'pending').length + store.all('comments').filter((c) => c.status === 'pending').length,
    open_reports: store.all('reports').filter((r) => r.status === 'open').length,
    feedbacks: store.all('feedbacks').length,
    reminders: store.all('reminders').length,
    ai_questions: store.all('aiMessages').filter((m) => m.role === 'user').length,
  };
}

function users(ctx) {
  adminFromContext(ctx);
  return store.all('users').map((user) => ({ id: user.id, nickname: user.nickname, community_name: user.community_name, city: user.city, status: user.status, pet_count: store.filter('pets', (p) => p.owner_id === user.id && p.status !== 'deleted').length, created_at: user.created_at }));
}

function contents(ctx) {
  adminFromContext(ctx);
  const status = ctx.query.status;
  const posts = store.all('communityPosts').filter((p) => !status || p.status === status).map((p) => ({ ...p, content_type: 'post' }));
  const comments = store.all('comments').filter((c) => !status || c.status === status).map((c) => ({ ...c, content_type: 'comment' }));
  return [...posts, ...comments].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}

function findContent(id) {
  const post = store.get('communityPosts', id);
  if (post) return { type: 'post', collection: 'communityPosts', row: post };
  const comment = store.get('comments', id);
  if (comment) return { type: 'comment', collection: 'comments', row: comment };
  throw new AppError(404, 'NOT_FOUND', '内容不存在');
}

function updateContent(ctx, id, status, actionName) {
  const admin = adminFromContext(ctx);
  const found = findContent(id);
  const row = store.update(found.collection, id, { status, moderation_reason: sanitizeText(ctx.body.reason, 300) });
  audit(admin, actionName, found.type, id, { status, reason: row.moderation_reason });
  if (found.type === 'post') messages.sendInAppMessage(row.user_id, { type: 'audit', title: status === 'approved' ? '内容审核通过' : status === 'taken_down' ? '内容已下架' : '内容状态更新', content: row.moderation_reason || '请查看社区规范', target_type: 'post', target_id: id });
  track(null, actionName === 'content_approve' ? EVENTS.ADMIN_CONTENT_APPROVE : EVENTS.ADMIN_CONTENT_TAKE_DOWN, { content_id: id, content_type: found.type });
  return row;
}

function reports(ctx) {
  adminFromContext(ctx);
  return store.all('reports').sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}

function resolveReport(ctx, reportId) {
  const admin = adminFromContext(ctx);
  const report = store.get('reports', reportId);
  if (!report) throw new AppError(404, 'NOT_FOUND', '举报不存在');
  const updated = store.update('reports', reportId, { status: 'resolved', result: sanitizeText(ctx.body.result, 300) || '已处理', resolved_by: admin.id, resolved_at: new Date().toISOString() });
  audit(admin, 'report_resolve', 'report', reportId, { result: updated.result });
  track(null, EVENTS.ADMIN_REPORT_RESOLVE, { report_id: reportId });
  return updated;
}

function feedbacks(ctx) {
  adminFromContext(ctx);
  return store.all('feedbacks').sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}

function updateFeedback(ctx, feedbackId) {
  const admin = adminFromContext(ctx);
  const updated = store.update('feedbacks', feedbackId, { status: ctx.body.status || 'processing', reply: sanitizeText(ctx.body.reply, 1000), handled_by: admin.id });
  if (!updated) throw new AppError(404, 'NOT_FOUND', '反馈不存在');
  audit(admin, 'feedback_update', 'feedback', feedbackId, { status: updated.status });
  return updated;
}

function ban(ctx, userId) {
  const admin = adminFromContext(ctx);
  return moderation.banUser(admin.id, userId, ctx.body);
}

function unban(ctx, userId) {
  const admin = adminFromContext(ctx);
  return moderation.unbanUser(admin.id, userId);
}

function auditLogs(ctx) {
  adminFromContext(ctx);
  return store.all('adminAuditLogs').sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}

module.exports = { login, dashboard, users, contents, updateContent, reports, resolveReport, feedbacks, updateFeedback, ban, unban, auditLogs, adminFromContext };
