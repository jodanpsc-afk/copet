const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { sanitizeText } = require('../../utils/validators');
const { EVENTS, track } = require('../analytics/service');

const TYPES = ['宠物医院', '宠物美容', '宠物寄养', '宠物用品', '宠物保险', '宠物摄影', '宠物训练'];

function ensureDemoServices() {
  if (store.all('services').length) return;
  [
    { type: '宠物医院', name: '伴宠友好动物医院', city: '深圳', address: '南山区示例路 88 号', contact: '0755-000000', rating: 4.8, external_url: 'https://example.com/hospital', status: 'active', description: '疫苗、驱虫、常规体检与急诊转诊。' },
    { type: '宠物美容', name: '暖爪宠物洗护', city: '深圳', address: '福田区示例街 12 号', contact: '0755-111111', rating: 4.6, external_url: 'https://example.com/grooming', status: 'active', description: '猫狗洗护、美容造型、基础护理。' },
  ].forEach((row) => store.insert('services', row));
}

function list(query = {}) {
  ensureDemoServices();
  return store.filter('services', (s) => s.status === 'active' && (!query.type || s.type === query.type) && (!query.city || s.city === query.city));
}

function detail(serviceId) {
  ensureDemoServices();
  const service = store.get('services', serviceId);
  if (!service || service.status !== 'active') throw new AppError(404, 'NOT_FOUND', '服务不存在');
  const reviews = store.filter('serviceReviews', (r) => r.service_id === serviceId && r.status !== 'deleted');
  return { ...service, reviews };
}

function favorite(userId, serviceId, active = true) {
  detail(serviceId);
  const existing = store.find('serviceFavorites', (row) => row.user_id === userId && row.service_id === serviceId);
  if (active && !existing) store.insert('serviceFavorites', { user_id: userId, service_id: serviceId });
  if (!active && existing) store.softDelete('serviceFavorites', existing.id);
  track(userId, EVENTS.SERVICE_FAVORITE, { service_id: serviceId, active });
  return { active };
}

function review(userId, serviceId, input = {}) {
  detail(serviceId);
  const content = sanitizeText(input.content, 1000);
  if (!content) throw new AppError(400, 'VALIDATION_ERROR', '评价内容不能为空');
  const existing = store.find('serviceReviews', (r) => r.user_id === userId && r.service_id === serviceId && r.status !== 'deleted');
  if (existing) throw new AppError(409, 'DUPLICATE_REVIEW', '你已评价过该服务');
  const audit = require('../moderation/service').auditText(content);
  return store.insert('serviceReviews', { user_id: userId, service_id: serviceId, rating: Math.max(1, Math.min(5, Number(input.rating || 5))), content, status: audit.status === 'approved' ? 'published' : 'pending', moderation_reason: audit.reason });
}

function applyMerchant(userId, input = {}) {
  const name = sanitizeText(input.name, 100);
  const contact = sanitizeText(input.contact, 100);
  if (!name) throw new AppError(400, 'VALIDATION_ERROR', '商家名称不能为空');
  if (!contact) throw new AppError(400, 'VALIDATION_ERROR', '联系方式不能为空');
  const description = sanitizeText(input.description, 1000);
  const audit = require('../moderation/service').auditText(`${name} ${description}`);
  return store.insert('merchantApplications', { user_id: userId, service_type: TYPES.includes(input.service_type) ? input.service_type : '宠物服务', name, contact, description, status: audit.status === 'approved' ? 'pending' : 'blocked', moderation_reason: audit.reason });
}

function favorites(userId) {
  return store.filter('serviceFavorites', (row) => row.user_id === userId).map((row) => store.get('services', row.service_id)).filter(Boolean);
}

module.exports = { TYPES, list, detail, favorite, review, applyMerchant, favorites };
