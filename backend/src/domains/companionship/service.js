const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { required, oneOf, sanitizeText } = require('../../utils/validators');
const { requirePetAccess } = require('../../utils/permissions');
const mediaService = require('../media/service');
const moderation = require('../moderation/service');
const { EVENTS, track } = require('../analytics/service');

const MOODS = ['开心', '治愈', '感动', '平静', '难过', '焦虑', '其他', ''];

function decorate(record) {
  const pets = (record.pet_ids || []).map((id) => store.get('pets', id)).filter(Boolean).map((pet) => ({ id: pet.id, name: pet.name, avatar: pet.avatar }));
  const media = (record.media_ids || []).map((id) => store.get('media', id)).filter(Boolean);
  return { ...record, pets, media };
}

function createRecord(userId, input = {}) {
  const petIds = Array.isArray(input.pet_ids) ? input.pet_ids : [input.pet_id].filter(Boolean);
  if (!petIds.length) throw new AppError(400, 'VALIDATION_ERROR', '请选择关联宠物');
  petIds.forEach((petId) => requirePetAccess(userId, petId));
  const content = sanitizeText(required(input.content, 'content', '陪伴内容'), 3000);
  const mediaIds = Array.isArray(input.media_ids) ? input.media_ids : [];
  mediaService.validateMediaOwnership(userId, mediaIds);
  const visibility = input.visibility === 'public' ? 'public' : 'private';
  const audit = visibility === 'public' ? moderation.auditText(content) : { status: 'approved', reason: '' };
  const record = store.insert('companionshipRecords', {
    user_id: userId,
    pet_ids: petIds,
    mood: oneOf(input.mood || '', MOODS, '心情') || '',
    content,
    media_ids: mediaIds,
    visibility,
    status: 'published',
    moderation_status: audit.status,
    moderation_reason: audit.reason,
  });
  mediaService.attachMedia(userId, record.media_ids, 'companionship', record.id, visibility);
  if (visibility === 'public') {
    try { require('../community/service').syncCompanionshipPost(userId, record); } catch (error) { /* community domain may not be initialized in isolated tests */ }
  }
  track(userId, EVENTS.COMPANIONSHIP_CREATE || 'companionship_create', { record_id: record.id, pet_ids: petIds, visibility });
  return decorate(record);
}

function listRecords(userId, query = {}) {
  return store.filter('companionshipRecords', (row) => {
    if (query.pet_id && !(row.pet_ids || []).includes(query.pet_id)) return false;
    if (query.visibility && row.visibility !== query.visibility) return false;
    if (row.status !== 'published') return false;
    if (row.user_id === userId) return true;
    if (row.visibility !== 'public') return false;
    return (row.pet_ids || []).some((petId) => {
      try { requirePetAccess(userId, petId); return true; } catch { return false; }
    });
  }).sort((a, b) => b.created_at.localeCompare(a.created_at)).map(decorate);
}

function latestRecord(userId, query = {}) {
  return listRecords(userId, query)[0] || null;
}

function deleteRecord(userId, recordId) {
  const record = store.get('companionshipRecords', recordId);
  if (!record) throw new AppError(404, 'NOT_FOUND', '陪伴记录不存在');
  if (record.user_id !== userId) {
    const can = (record.pet_ids || []).some((petId) => {
      const pet = store.get('pets', petId);
      return pet?.owner_id === userId;
    });
    if (!can) throw new AppError(403, 'FORBIDDEN', '无权删除该陪伴记录');
  }
  store.filter('communityPosts', (post) => post.source_type === 'companionship' && post.source_id === recordId).forEach((post) => store.update('communityPosts', post.id, { status: 'deleted' }));
  return store.update('companionshipRecords', recordId, { status: 'deleted', deleted_at: new Date().toISOString() });
}

module.exports = { createRecord, listRecords, latestRecord, deleteRecord, decorate };
