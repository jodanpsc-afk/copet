const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { required, oneOf, validDate, sanitizeText } = require('../../utils/validators');
const { requirePetAccess, requirePetOwner } = require('../../utils/permissions');
const { companionshipDays, dateOnly, addDays } = require('../../utils/dates');
const { EVENTS, track } = require('../analytics/service');

const TYPES = ['birthday', 'home_day', 'neuter', 'custom'];

function titleFor(type, pet) {
  if (type === 'birthday') return `${pet.name} 的生日`;
  if (type === 'home_day') return `${pet.name} 的到家纪念日`;
  if (type === 'neuter') return '绝育纪念日';
  return '自定义纪念日';
}

function ensureAutoForPet(userId, petId) {
  const pet = requirePetAccess(userId, petId);
  const autos = [];
  if (pet.birth_date) autos.push({ type: 'birthday', date: pet.birth_date });
  if (pet.home_date) autos.push({ type: 'home_day', date: pet.home_date });
  for (const item of autos) {
    const existing = store.find('anniversaries', (row) => row.pet_id === petId && row.type === item.type && row.is_auto && row.status !== 'deleted');
    if (!existing) {
      store.insert('anniversaries', {
        pet_id: petId,
        user_id: pet.owner_id,
        type: item.type,
        title: titleFor(item.type, pet),
        date: item.date,
        remind_days_before: 1,
        reminder_id: null,
        is_auto: true,
        status: 'active',
      });
    }
  }
}

function decorate(row) {
  const pet = store.get('pets', row.pet_id);
  const days = row.type === 'home_day' ? companionshipDays(row.date) : null;
  return { ...row, pet_name: pet?.name || '', pet_avatar: pet?.avatar || '', companionship_days: days };
}

function listAnniversaries(userId, query = {}) {
  if (query.pet_id) ensureAutoForPet(userId, query.pet_id);
  return store.filter('anniversaries', (row) => {
    if (row.status === 'deleted') return false;
    if (query.pet_id && row.pet_id !== query.pet_id) return false;
    try { requirePetAccess(userId, row.pet_id); return true; } catch { return false; }
  }).sort((a, b) => String(a.date).localeCompare(String(b.date))).map(decorate);
}

function createAnniversary(userId, input = {}) {
  const petId = required(input.pet_id, 'pet_id', '宠物');
  requirePetAccess(userId, petId);
  const type = oneOf(input.type || 'custom', TYPES, '纪念日类型');
  const date = validDate(required(input.date, 'date', '纪念日日期'), '纪念日日期', { allowFuture: true });
  const ann = store.insert('anniversaries', {
    pet_id: petId,
    user_id: userId,
    type,
    title: sanitizeText(input.title, 100) || titleFor(type, store.get('pets', petId)),
    date,
    remind_days_before: Number(input.remind_days_before ?? 1),
    reminder_id: null,
    is_auto: false,
    status: 'active',
  });
  track(userId, EVENTS.ANNIVERSARY_CREATE || 'anniversary_create', { anniversary_id: ann.id, pet_id: petId, type });
  return decorate(ann);
}

function updateAnniversary(userId, id, input = {}) {
  const ann = store.get('anniversaries', id);
  if (!ann) throw new AppError(404, 'NOT_FOUND', '纪念日不存在');
  requirePetAccess(userId, ann.pet_id);
  if (ann.user_id !== userId) requirePetOwner(userId, ann.pet_id);
  const patch = {};
  if (input.title !== undefined) patch.title = sanitizeText(input.title, 100);
  if (input.date !== undefined) patch.date = validDate(input.date, '纪念日日期', { allowFuture: true });
  if (input.remind_days_before !== undefined) patch.remind_days_before = Number(input.remind_days_before || 0);
  return decorate(store.update('anniversaries', id, patch));
}

function deleteAnniversary(userId, id) {
  const ann = store.get('anniversaries', id);
  if (!ann) throw new AppError(404, 'NOT_FOUND', '纪念日不存在');
  requirePetAccess(userId, ann.pet_id);
  if (ann.is_auto) throw new AppError(400, 'AUTO_ANNIVERSARY', '自动纪念日不能删除，可编辑提醒设置');
  return store.update('anniversaries', id, { status: 'deleted', deleted_at: new Date().toISOString() });
}

function reminderDueFor(ann) {
  const year = new Date().getFullYear();
  const [, month, day] = ann.date.match(/^(\d{4})-(\d{2})-(\d{2})$/) || [];
  const base = month && day ? `${year}-${month}-${day}T09:00:00.000Z` : `${ann.date}T09:00:00.000Z`;
  return addDays(base, -Number(ann.remind_days_before || 0)).toISOString();
}

function createReminder(userId, id) {
  const ann = store.get('anniversaries', id);
  if (!ann) throw new AppError(404, 'NOT_FOUND', '纪念日不存在');
  requirePetAccess(userId, ann.pet_id);
  const reminderService = require('../reminders/service');
  const reminder = reminderService.createReminder(userId, {
    pet_id: ann.pet_id,
    type: '纪念日',
    title: ann.title,
    due_time: reminderDueFor(ann),
    repeat_rule: 'yearly',
    remark: '由纪念日生成',
    source_type: 'anniversary',
    source_id: ann.id,
  });
  store.update('anniversaries', ann.id, { reminder_id: reminder.id });
  track(userId, EVENTS.ANNIVERSARY_REMINDER_CREATE || 'anniversary_reminder_create', { anniversary_id: ann.id, reminder_id: reminder.id });
  return reminder;
}

function todayCards(userId, query = {}) {
  const today = dateOnly(new Date());
  const [, month, day] = today.match(/^(\d{4})-(\d{2})-(\d{2})$/) || [];
  return listAnniversaries(userId, query).filter((ann) => ann.date.slice(5) === `${month}-${day}`).map((ann) => ({
    anniversary_id: ann.id,
    pet_id: ann.pet_id,
    pet_name: ann.pet_name,
    title: ann.title,
    date: ann.date,
    type: ann.type,
    text: ann.type === 'home_day' ? `${ann.pet_name} 已陪伴你 ${ann.companionship_days ?? 0} 天` : `今天是 ${ann.title}`,
  }));
}

module.exports = { listAnniversaries, createAnniversary, updateAnniversary, deleteAnniversary, createReminder, todayCards, ensureAutoForPet };
