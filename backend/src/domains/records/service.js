const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { required, oneOf, nonNegativeNumber, validDate, sanitizeText } = require('../../utils/validators');
const { requirePetAccess, requireDiaryAccess, requirePetPermission } = require('../../utils/permissions');
const mediaService = require('../media/service');
const { EVENTS, track } = require('../analytics/service');

const DIARY_TYPES = ['日常记录', '成长节点', '健康记录', '情绪记录', '照片视频'];
const HEALTH_TYPES = ['vaccine', 'deworm', 'weight', 'bath', 'medical', 'medication', 'symptom'];

function createDiary(userId, input) {
  const petIds = Array.isArray(input.pet_ids) ? input.pet_ids : [input.pet_id].filter(Boolean);
  if (!petIds.length) throw new AppError(400, 'VALIDATION_ERROR', '请选择关联宠物');
  petIds.forEach((petId) => requirePetPermission(userId, petId, 'record'));
  const content = sanitizeText(required(input.content, 'content', '文字记录'), 3000);
  const mediaIds = Array.isArray(input.media_ids) ? input.media_ids : [];
  mediaService.validateMediaOwnership(userId, mediaIds);
  const diary = store.insert('diaries', {
    user_id: userId,
    pet_ids: petIds,
    type: oneOf(input.type || '日常记录', DIARY_TYPES, '日记类型'),
    content,
    mood: sanitizeText(input.mood, 50),
    visibility: input.visibility === 'public' ? 'public' : 'private',
    topic_tags: Array.isArray(input.topic_tags) ? input.topic_tags.map((tag) => sanitizeText(tag, 30)).filter(Boolean).slice(0, 10) : [],
    media_ids: mediaIds,
    status: 'published',
  });
  const media = mediaService.attachMedia(userId, diary.media_ids, 'diary', diary.id, diary.visibility);
  track(userId, EVENTS.DIARY_CREATE, { diary_id: diary.id, pet_ids: petIds, type: diary.type, visibility: diary.visibility });
  if (diary.visibility === 'public') {
    try { require('../community/service').syncDiaryPost(userId, diary); } catch (error) { /* P1 community sync is best-effort */ }
  }
  return { ...diary, media };
}

function listDiaries(userId, query = {}) {
  const rows = store.filter('diaries', (d) => {
    if (query.pet_id && !(d.pet_ids || []).includes(query.pet_id)) return false;
    if (query.type && d.type !== query.type) return false;
    try { requireDiaryAccess(userId, d); return true; } catch { return false; }
  });
  return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function deleteDiary(userId, diaryId) {
  const diary = store.get('diaries', diaryId);
  requireDiaryAccess(userId, diary);
  return store.softDelete('diaries', diaryId);
}

function createHealthRecord(userId, input) {
  const petId = required(input.pet_id, 'pet_id', '宠物');
  requirePetPermission(userId, petId, 'view_health');
  const type = oneOf(required(input.type, 'type', '健康类型'), HEALTH_TYPES, '健康类型');
  const recordDate = validDate(input.record_date || new Date().toISOString(), '记录日期', { allowFuture: true });
  const data = { ...(input.data || {}) };
  if (type === 'weight') data.weight = nonNegativeNumber(required(data.weight ?? input.weight, 'weight', '体重'), '体重');
  const mediaIds = Array.isArray(input.media_ids) ? input.media_ids : [];
  mediaService.validateMediaOwnership(userId, mediaIds);
  const record = store.insert('healthRecords', {
    user_id: userId,
    pet_id: petId,
    type,
    record_date: recordDate,
    data_json: data,
    remark: sanitizeText(input.remark, 1000),
    media_ids: mediaIds,
  });
  const media = mediaService.attachMedia(userId, record.media_ids, 'health_record', record.id, 'private');

  let reminder = null;
  if (input.next_reminder_time || data.next_reminder_time) {
    const reminderService = require('../reminders/service');
    reminder = reminderService.createReminder(userId, {
      pet_id: petId,
      type: type === 'vaccine' ? '疫苗' : type === 'deworm' ? '驱虫' : type === 'bath' ? '洗澡' : type === 'medication' ? '用药' : '复诊',
      title: input.next_reminder_title || `${type} 下次提醒`,
      due_time: input.next_reminder_time || data.next_reminder_time,
      repeat_rule: 'none',
      remark: '由健康记录自动生成',
      source_type: 'health_record',
      source_id: record.id,
    });
  }
  track(userId, EVENTS.HEALTH_CREATE, { health_record_id: record.id, pet_id: petId, type });
  return { ...record, media, reminder };
}

function listHealthRecords(userId, query = {}) {
  return store.filter('healthRecords', (r) => {
    if (query.pet_id && r.pet_id !== query.pet_id) return false;
    if (query.type && r.type !== query.type) return false;
    try { requirePetPermission(userId, r.pet_id, 'view_health'); return true; } catch { return false; }
  }).sort((a, b) => String(b.record_date).localeCompare(String(a.record_date)));
}

function updateHealthRecord(userId, recordId, input = {}) {
  const old = store.get('healthRecords', recordId);
  if (!old) throw new AppError(404, 'NOT_FOUND', '健康记录不存在');
  requirePetPermission(userId, old.pet_id, 'view_health');
  const patch = {};
  if (input.type !== undefined) patch.type = oneOf(input.type, HEALTH_TYPES, '健康类型');
  if (input.record_date !== undefined) patch.record_date = validDate(input.record_date, '记录日期', { allowFuture: true });
  if (input.data !== undefined || input.weight !== undefined) {
    const type = patch.type || old.type;
    const data = { ...(old.data_json || {}), ...(input.data || {}) };
    if (type === 'weight') data.weight = nonNegativeNumber(required(data.weight ?? input.weight, 'weight', '体重'), '体重');
    patch.data_json = data;
  }
  if (input.remark !== undefined) patch.remark = sanitizeText(input.remark, 1000);
  if (input.media_ids !== undefined) {
    const mediaIds = Array.isArray(input.media_ids) ? input.media_ids : [];
    mediaService.validateMediaOwnership(userId, mediaIds);
    patch.media_ids = mediaIds;
  }
  const updated = store.update('healthRecords', recordId, patch);
  const media = input.media_ids !== undefined ? mediaService.attachMedia(userId, updated.media_ids, 'health_record', updated.id, 'private') : [];
  return { ...updated, media };
}

function deleteHealthRecord(userId, recordId) {
  const record = store.get('healthRecords', recordId);
  if (!record) throw new AppError(404, 'NOT_FOUND', '健康记录不存在');
  requirePetPermission(userId, record.pet_id, 'view_health');
  store.filter('reminders', (r) => r.source_type === 'health_record' && r.source_id === recordId && r.status === 'active')
    .forEach((r) => store.update('reminders', r.id, { status: 'cancelled' }));
  return store.softDelete('healthRecords', recordId);
}

function createFeedingRecord(userId, input) {
  const petId = required(input.pet_id, 'pet_id', '宠物');
  requirePetPermission(userId, petId, 'record');
  const dangerous = ['巧克力', '葡萄', '洋葱', '大蒜', '酒精', '咖啡'];
  const foodType = sanitizeText(required(input.food_type, 'food_type', '食物类型'), 100);
  const warning = dangerous.find((item) => foodType.includes(item));
  const record = store.insert('feedingRecords', {
    user_id: userId,
    pet_id: petId,
    food_type: foodType,
    amount: sanitizeText(input.amount, 50),
    brand: sanitizeText(input.brand, 80),
    record_time: input.record_time || new Date().toISOString(),
    remark: sanitizeText(input.remark, 1000),
    warning: warning ? `${warning} 可能对宠物有风险，请谨慎并咨询兽医` : '',
  });
  track(userId, EVENTS.FEEDING_CREATE, { feeding_record_id: record.id, pet_id: petId, has_warning: !!warning });
  return record;
}

function listFeedingRecords(userId, query = {}) {
  return store.filter('feedingRecords', (r) => {
    if (query.pet_id && r.pet_id !== query.pet_id) return false;
    try { requirePetPermission(userId, r.pet_id, 'view_health'); return true; } catch { return false; }
  }).sort((a, b) => String(b.record_time).localeCompare(String(a.record_time)));
}

function timeline(userId, query = {}) {
  const petId = query.pet_id;
  if (petId) requirePetAccess(userId, petId);
  const items = [];
  for (const d of listDiaries(userId, petId ? { pet_id: petId } : {})) {
    items.push({ id: d.id, kind: 'diary', title: d.type, text: d.content, pet_ids: d.pet_ids, visibility: d.visibility, created_at: d.created_at, data: d });
  }
  for (const h of listHealthRecords(userId, petId ? { pet_id: petId } : {})) {
    items.push({ id: h.id, kind: 'health', title: h.type, text: h.remark || JSON.stringify(h.data_json || {}), pet_id: h.pet_id, created_at: h.record_date, data: h });
  }
  for (const f of listFeedingRecords(userId, petId ? { pet_id: petId } : {})) {
    items.push({ id: f.id, kind: 'feeding', title: '喂养记录', text: `${f.food_type} ${f.amount || ''}`.trim(), pet_id: f.pet_id, created_at: f.record_time, data: f });
  }
  try {
    const companionship = require('../companionship/service');
    for (const c of companionship.listRecords(userId, petId ? { pet_id: petId } : {})) {
      items.push({ id: c.id, kind: 'companionship', title: c.mood || '陪伴时光', text: c.content, pet_ids: c.pet_ids, visibility: c.visibility, created_at: c.created_at, data: c });
    }
  } catch (error) { /* optional P1 domain */ }
  return items.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}

function healthRange(range = 'month') {
  const end = new Date();
  const start = new Date(end);
  if (range === 'week') start.setDate(end.getDate() - 7);
  else if (range === 'year') start.setFullYear(end.getFullYear() - 1);
  else start.setMonth(end.getMonth() - 1);
  return { start, end, range: ['week', 'month', 'year'].includes(range) ? range : 'month' };
}

function inRange(dateText, start, end) {
  const date = new Date(dateText);
  return !Number.isNaN(date.getTime()) && date >= start && date <= end;
}

function healthTrends(userId, query = {}) {
  const petId = required(query.pet_id, 'pet_id', '宠物');
  requirePetPermission(userId, petId, 'view_health');
  const { start, end, range } = healthRange(query.range);
  const health = listHealthRecords(userId, { pet_id: petId }).filter((r) => inRange(r.record_date, start, end));
  const feeding = listFeedingRecords(userId, { pet_id: petId }).filter((r) => inRange(r.record_time, start, end));
  const weightPoints = health.filter((r) => r.type === 'weight' && r.data_json?.weight !== undefined && r.data_json?.weight !== null).sort((a, b) => String(a.record_date).localeCompare(String(b.record_date))).map((r) => ({ date: r.record_date, weight: Number(r.data_json.weight), record_id: r.id }));
  const feedingByDate = {};
  feeding.forEach((r) => {
    const day = String(r.record_time).slice(0, 10);
    feedingByDate[day] = feedingByDate[day] || { date: day, count: 0, amount_text: '' };
    feedingByDate[day].count += 1;
    if (r.amount) feedingByDate[day].amount_text = [feedingByDate[day].amount_text, r.amount].filter(Boolean).join(' / ');
  });
  const counts = health.reduce((acc, r) => {
    acc[r.type] = (acc[r.type] || 0) + 1;
    return acc;
  }, {});
  track(userId, EVENTS.HEALTH_TREND_VIEW || 'health_trend_view', { pet_id: petId, range });
  return {
    range,
    pet_id: petId,
    weight_points: weightPoints,
    feeding_points: Object.values(feedingByDate).sort((a, b) => a.date.localeCompare(b.date)),
    medical_count: counts.medical || 0,
    symptom_count: counts.symptom || 0,
    vaccine_count: counts.vaccine || 0,
    deworm_count: counts.deworm || 0,
    bath_count: counts.bath || 0,
    medication_count: counts.medication || 0,
  };
}

function healthStats(userId, query = {}) {
  const trends = healthTrends(userId, query);
  const weights = trends.weight_points.map((p) => p.weight);
  return {
    ...trends,
    latest_weight: weights.length ? weights[weights.length - 1] : null,
    weight_delta: weights.length >= 2 ? Number((weights[weights.length - 1] - weights[0]).toFixed(2)) : 0,
    total_health_records: trends.medical_count + trends.symptom_count + trends.vaccine_count + trends.deworm_count + trends.bath_count + trends.medication_count + trends.weight_points.length,
  };
}

module.exports = { createDiary, listDiaries, deleteDiary, createHealthRecord, listHealthRecords, updateHealthRecord, deleteHealthRecord, createFeedingRecord, listFeedingRecords, timeline, healthTrends, healthStats };
