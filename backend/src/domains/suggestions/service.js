const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { required, sanitizeText } = require('../../utils/validators');
const { requirePetAccess } = require('../../utils/permissions');
const { EVENTS, track } = require('../analytics/service');

function existingActiveReminder(petId, type) {
  return store.find('reminders', (r) => r.pet_id === petId && r.type === type && r.status === 'active');
}

function buildSuggestion(userId, pet, type, title, content, action = {}) {
  const dismissed = store.find('suggestions', (s) => s.user_id === userId && s.pet_id === pet.id && s.type === type && s.status === 'dismissed');
  if (dismissed) return null;
  const existing = store.find('suggestions', (s) => s.user_id === userId && s.pet_id === pet.id && s.type === type && s.status === 'active');
  if (existing) return existing;
  return store.insert('suggestions', {
    user_id: userId,
    pet_id: pet.id,
    type,
    title,
    content,
    action,
    safety_note: ['symptom_observation', 'medication', 'vaccine', 'deworm'].includes(type) ? '涉及疾病、用药或异常症状时，AI 建议不能替代专业兽医诊断，严重请及时就医。' : '',
    status: 'active',
  });
}

function generate(userId, input = {}) {
  const petId = required(input.pet_id, 'pet_id', '宠物');
  const pet = requirePetAccess(userId, petId);
  const suggestions = [];
  if (pet.type && !existingActiveReminder(pet.id, '体重')) suggestions.push(buildSuggestion(userId, pet, 'weight', `为 ${pet.name} 建立体重观察`, `${pet.name} 当前档案体重为 ${pet.weight || '待补充'}，建议每周记录一次体重，便于观察健康趋势。`, { type: 'create_reminder', default_type: '体重' }));
  const vaccine = store.filter('healthRecords', (r) => r.pet_id === pet.id && r.type === 'vaccine')[0];
  if (!vaccine && !existingActiveReminder(pet.id, '疫苗')) suggestions.push(buildSuggestion(userId, pet, 'vaccine', `${pet.name} 的疫苗计划待完善`, `暂未看到 ${pet.name} 的疫苗记录，可以补录历史记录或设置下一次疫苗提醒。`, { type: 'create_reminder', default_type: '疫苗' }));
  const deworm = store.filter('healthRecords', (r) => r.pet_id === pet.id && r.type === 'deworm')[0];
  if (!deworm && !existingActiveReminder(pet.id, '驱虫')) suggestions.push(buildSuggestion(userId, pet, 'deworm', `为 ${pet.name} 设置驱虫提醒`, `暂未看到 ${pet.name} 的驱虫记录，可按兽医建议设置体内/体外驱虫提醒。`, { type: 'create_reminder', default_type: '驱虫' }));
  const symptom = store.filter('healthRecords', (r) => r.pet_id === pet.id && r.type === 'symptom').sort((a, b) => String(b.record_date).localeCompare(String(a.record_date)))[0];
  if (symptom) suggestions.push(buildSuggestion(userId, pet, 'symptom_observation', `关注 ${pet.name} 最近的异常症状`, `最近记录过异常症状，建议持续观察精神、食欲、排便等变化；若症状加重或持续，请及时就医。`, { type: 'ask_ai', prompt: '异常症状需要观察哪些信号？' }));
  if (!store.find('diaries', (d) => d.user_id === userId && (d.pet_ids || []).includes(pet.id))) suggestions.push(buildSuggestion(userId, pet, 'newbie_task', `记录 ${pet.name} 的第一个成长瞬间`, `写下今天和 ${pet.name} 相处的一件小事，帮助形成持续陪伴记录。`, { type: 'create_diary' }));
  const active = suggestions.filter(Boolean);
  track(userId, EVENTS.SUGGESTION_GENERATE, { pet_id: pet.id, count: active.length });
  return list(userId, { pet_id: pet.id });
}

function list(userId, query = {}) {
  const petId = query.pet_id;
  if (petId) requirePetAccess(userId, petId);
  const rows = store.filter('suggestions', (s) => s.user_id === userId && s.status === 'active' && (!petId || s.pet_id === petId));
  return rows.map((s) => ({ ...s, pet_name: store.get('pets', s.pet_id)?.name || '' })).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function dismiss(userId, suggestionId) {
  const suggestion = store.get('suggestions', suggestionId);
  if (!suggestion || suggestion.user_id !== userId) throw new AppError(404, 'NOT_FOUND', '建议不存在');
  const updated = store.update('suggestions', suggestionId, { status: 'dismissed', dismissed_at: new Date().toISOString() });
  track(userId, EVENTS.SUGGESTION_DISMISS, { suggestion_id: suggestionId, type: suggestion.type });
  return updated;
}

function acceptReminder(userId, suggestionId, input = {}) {
  const suggestion = store.get('suggestions', suggestionId);
  if (!suggestion || suggestion.user_id !== userId) throw new AppError(404, 'NOT_FOUND', '建议不存在');
  requirePetAccess(userId, suggestion.pet_id);
  const reminderService = require('../reminders/service');
  const due = input.due_time || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const reminder = reminderService.createReminder(userId, {
    pet_id: suggestion.pet_id,
    type: input.type || suggestion.action?.default_type || '体重',
    title: input.title || suggestion.title,
    due_time: due,
    repeat_rule: input.repeat_rule || 'none',
    remark: '由 AI 个性化建议生成',
    source_type: 'suggestion',
    source_id: suggestion.id,
  });
  store.update('suggestions', suggestionId, { status: 'accepted', reminder_id: reminder.id, accepted_at: new Date().toISOString() });
  track(userId, EVENTS.SUGGESTION_ACCEPT_REMINDER, { suggestion_id: suggestionId, reminder_id: reminder.id });
  return { suggestion: store.get('suggestions', suggestionId), reminder };
}

module.exports = { generate, list, dismiss, acceptReminder };
