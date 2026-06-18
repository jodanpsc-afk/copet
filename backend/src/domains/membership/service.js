const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { EVENTS, track } = require('../analytics/service');

function ensurePlans() {
  if (store.all('membershipPlans').length) return;
  store.insert('membershipPlans', { key: 'free', name: '免费版', price: 0, rights: { pet_limit: 3, ai_monthly: 50, cloud_storage_mb: 200, annual_report_pro: false }, status: 'active' });
  store.insert('membershipPlans', { key: 'plus', name: '伴宠 Plus', price: 1900, rights: { pet_limit: 20, ai_monthly: 500, cloud_storage_mb: 2048, annual_report_pro: true }, status: 'active' });
}

function plans() { ensurePlans(); return store.filter('membershipPlans', (p) => p.status === 'active'); }

function status(userId) {
  ensurePlans();
  const active = store.find('memberships', (m) => m.user_id === userId && m.status === 'active' && (!m.expired_at || new Date(m.expired_at) > new Date()));
  const plan = active ? store.find('membershipPlans', (p) => p.key === active.plan) : store.find('membershipPlans', (p) => p.key === 'free');
  return { membership: active || null, plan, rights: plan.rights };
}

function currentUsage(userId) {
  const now = new Date();
  const monthPrefix = now.toISOString().slice(0, 7);
  const mediaBytes = store.filter('media', (m) => m.owner_id === userId).reduce((sum, m) => sum + Number(m.size || 0), 0);
  return {
    pets: store.filter('pets', (p) => p.owner_id === userId && p.status !== 'deleted').length,
    ai_monthly: store.filter('aiMessages', (m) => m.user_id === userId && m.role === 'user' && String(m.created_at || '').startsWith(monthPrefix)).length,
    cloud_storage_mb: Number((mediaBytes / 1024 / 1024).toFixed(2)),
  };
}

function assertRight(userId, right, increment = 1) {
  const s = status(userId);
  const usage = currentUsage(userId);
  const limit = s.rights?.[right];
  if (limit === undefined || limit === null) return { allowed: true, limit, used: usage[right] || 0, plan: s.plan.key };
  const used = usage[right] || 0;
  if (used + increment > limit) throw new AppError(403, 'RIGHT_LIMIT_EXCEEDED', '当前会员权益额度不足', { right, used, limit, plan: s.plan.key });
  return { allowed: true, limit, used, remaining: limit - used, plan: s.plan.key };
}

function createOrder(userId, input = {}) {
  ensurePlans();
  const plan = store.find('membershipPlans', (p) => p.key === (input.plan || 'plus'));
  if (!plan) throw new AppError(404, 'NOT_FOUND', '会员方案不存在');
  const order = store.insert('orders', { user_id: userId, type: 'membership', plan: plan.key, amount: plan.price, status: 'pending' });
  track(userId, EVENTS.MEMBERSHIP_ORDER_CREATE, { order_id: order.id, plan: plan.key, amount: plan.price });
  return order;
}

function mockPay(userId, orderId) {
  const order = store.get('orders', orderId);
  if (!order || order.user_id !== userId) throw new AppError(404, 'NOT_FOUND', '订单不存在');
  if (order.status !== 'pending') throw new AppError(409, 'ORDER_ALREADY_PAID', '订单已处理，不能重复支付');
  const paid = store.update('orders', orderId, { status: 'paid', paid_at: new Date().toISOString(), pay_channel: 'mock' });
  const expired = new Date(); expired.setFullYear(expired.getFullYear() + 1);
  const existing = store.find('memberships', (m) => m.user_id === userId && m.status === 'active');
  if (existing) store.update('memberships', existing.id, { plan: order.plan, expired_at: expired.toISOString() });
  else store.insert('memberships', { user_id: userId, plan: order.plan, status: 'active', started_at: new Date().toISOString(), expired_at: expired.toISOString() });
  return { order: paid, membership: status(userId).membership };
}

function checkRight(userId, right) {
  const s = status(userId);
  const usage = currentUsage(userId);
  const limit = s.rights?.[right] ?? null;
  const used = usage[right] ?? 0;
  return { right, value: limit, used, allowed: limit === null || used < limit, remaining: limit === null ? null : Math.max(0, limit - used), plan: s.plan.key };
}

module.exports = { plans, status, currentUsage, assertRight, createOrder, mockPay, checkRight };
