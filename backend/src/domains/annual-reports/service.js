const { randomBytes } = require('crypto');
const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { requirePetAccess } = require('../../utils/permissions');
const { companionshipDays } = require('../../utils/dates');
const { EVENTS, track } = require('../analytics/service');

function report(userId, year, query = {}) {
  const y = Number(year) || new Date().getFullYear();
  const start = `${y}-01-01`;
  const end = `${y}-12-31`;
  const pets = query.pet_id ? [requirePetAccess(userId, query.pet_id)] : require('../pets/service').listPets(userId);
  const petIds = pets.map((p) => p.id);
  const inYear = (date) => String(date || '').slice(0, 10) >= start && String(date || '').slice(0, 10) <= end;
  const diaries = store.filter('diaries', (d) => d.user_id === userId && (d.pet_ids || []).some((id) => petIds.includes(id)) && inYear(d.created_at));
  const companionship = store.filter('companionshipRecords', (d) => d.user_id === userId && (d.pet_ids || []).some((id) => petIds.includes(id)) && inYear(d.created_at));
  const health = store.filter('healthRecords', (h) => petIds.includes(h.pet_id) && inYear(h.record_date));
  const feeding = store.filter('feedingRecords', (f) => petIds.includes(f.pet_id) && inYear(f.record_time));
  const ai = store.filter('aiMessages', (m) => m.user_id === userId && m.role === 'user' && inYear(m.created_at));
  const moodStats = companionship.reduce((acc, r) => { const mood = r.mood || '未标注'; acc[mood] = (acc[mood] || 0) + 1; return acc; }, {});
  const photos = store.filter('media', (m) => m.owner_id === userId && m.mime_type?.startsWith('image/')).slice(0, 6);
  const payload = {
    year: y,
    pets: pets.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, companionship_days: companionshipDays(p.home_date) })),
    stats: { diaries: diaries.length, companionship: companionship.length, health: health.length, feeding: feeding.length, ai_questions: ai.length, mood_stats: moodStats },
    warm_photos: photos,
    privacy_notice: '分享前请确认报告包含宠物昵称、记录统计和部分照片。',
    mode: diaries.length + companionship.length + health.length ? 'full' : 'simple',
  };
  track(userId, EVENTS.ANNUAL_REPORT_VIEW, { year: y, mode: payload.mode });
  return payload;
}

function shareToken(userId, year, input = {}) {
  if (input.privacy_confirmed !== true) throw new AppError(400, 'PRIVACY_CONFIRM_REQUIRED', '生成分享前必须确认报告包含宠物昵称、统计和照片等信息');
  const expires = new Date();
  expires.setDate(expires.getDate() + 7);
  return store.insert('annualReports', { user_id: userId, year: Number(year), token: randomBytes(12).toString('hex'), privacy_confirmed: true, status: 'active', expires_at: expires.toISOString(), created_at: new Date().toISOString() });
}

module.exports = { report, shareToken };
