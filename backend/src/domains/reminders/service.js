const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { required, oneOf, validDate, sanitizeText } = require('../../utils/validators');
const { requirePetAccess, requirePetPermission } = require('../../utils/permissions');
const { dateOnly, todayDate, addDays, toDate } = require('../../utils/dates');
const { EVENTS, track } = require('../analytics/service');

const REMINDER_TYPES = ['疫苗', '驱虫', '洗澡', '体重', '用药', '复诊', '喂食', '饮水', '换粮', '纪念日'];
const REPEAT_RULES = ['none', 'daily', 'weekly', 'monthly', 'yearly'];

function normalizeRepeat(input) {
  if (typeof input === 'object' && input) return input;
  const rule = input || 'none';
  oneOf(rule, REPEAT_RULES, '重复规则');
  return { type: rule };
}

function nextDueFrom(dueTime, repeatRule) {
  const rule = normalizeRepeat(repeatRule);
  if (rule.type === 'none') return null;
  if (rule.type === 'daily') return addDays(dueTime, Number(rule.interval || 1)).toISOString();
  if (rule.type === 'weekly') return addDays(dueTime, 7 * Number(rule.interval || 1)).toISOString();
  if (rule.type === 'monthly') {
    const date = toDate(dueTime);
    date.setMonth(date.getMonth() + Number(rule.interval || 1));
    return date.toISOString();
  }
  if (rule.type === 'yearly') {
    const date = toDate(dueTime);
    date.setFullYear(date.getFullYear() + Number(rule.interval || 1));
    return date.toISOString();
  }
  return null;
}

function ensureTodoForReminder(reminder, date = todayDate()) {
  const due = dateOnly(reminder.next_due_time || reminder.due_time);
  if (reminder.status !== 'active' || due !== date) return null;
  const existing = store.find('todoTasks', (task) => task.reminder_id === reminder.id && task.due_date === date && task.status !== 'cancelled');
  if (existing) return existing;
  return store.insert('todoTasks', {
    reminder_id: reminder.id,
    pet_id: reminder.pet_id,
    user_id: reminder.user_id,
    due_date: date,
    due_time: reminder.next_due_time || reminder.due_time,
    title: reminder.title,
    type: reminder.type,
    status: 'pending',
    completed_by: null,
    completed_at: null,
  });
}

function generateDueTasks(userId, date = todayDate()) {
  const tasks = [];
  for (const reminder of store.filter('reminders', (r) => r.status === 'active')) {
    try { requirePetAccess(userId, reminder.pet_id); } catch { continue; }
    const task = ensureTodoForReminder(reminder, date);
    if (task) tasks.push(decorateTask(task));
  }
  return tasks.sort((a, b) => String(a.due_time).localeCompare(String(b.due_time)));
}

function decorateTask(task) {
  const pet = store.get('pets', task.pet_id);
  const user = task.completed_by ? store.get('users', task.completed_by) : null;
  return { ...task, pet_name: pet?.name || '', pet_avatar: pet?.avatar || '', completed_by_name: user?.nickname || user?.community_name || '' };
}

function createReminder(userId, input) {
  const petId = required(input.pet_id, 'pet_id', '宠物');
  requirePetPermission(userId, petId, 'reminder');
  const type = oneOf(required(input.type, 'type', '提醒类型'), REMINDER_TYPES, '提醒类型');
  const dueTime = toDate(required(input.due_time, 'due_time', '提醒时间'));
  if (!dueTime) throw new AppError(400, 'VALIDATION_ERROR', '提醒时间无效');
  const repeatRule = normalizeRepeat(input.repeat_rule || 'none');
  const reminder = store.insert('reminders', {
    pet_id: petId,
    user_id: userId,
    type,
    title: sanitizeText(input.title, 100) || type,
    due_time: dueTime.toISOString(),
    repeat_rule: repeatRule,
    advance_minutes: Number(input.advance_minutes || 0),
    remark: sanitizeText(input.remark, 1000),
    status: 'active',
    next_due_time: dueTime.toISOString(),
    subscribe_message_enabled: !!input.subscribe_message_enabled,
    completion_record: !!input.completion_record,
    source_type: input.source_type || null,
    source_id: input.source_id || null,
  });
  ensureTodoForReminder(reminder, todayDate());
  track(userId, EVENTS.REMINDER_CREATE, { reminder_id: reminder.id, pet_id: petId, type, repeat_type: repeatRule.type });
  return reminder;
}

function listReminders(userId, query = {}) {
  return store.filter('reminders', (r) => {
    if (query.pet_id && r.pet_id !== query.pet_id) return false;
    try { requirePetAccess(userId, r.pet_id); return true; } catch { return false; }
  }).sort((a, b) => String(a.next_due_time || a.due_time).localeCompare(String(b.next_due_time || b.due_time)));
}

function updateReminder(userId, reminderId, input) {
  const reminder = store.get('reminders', reminderId);
  if (!reminder) throw new AppError(404, 'NOT_FOUND', '提醒不存在');
  requirePetPermission(userId, reminder.pet_id, 'reminder');
  const patch = {};
  if (input.title !== undefined) patch.title = sanitizeText(input.title, 100);
  if (input.type !== undefined) patch.type = oneOf(input.type, REMINDER_TYPES, '提醒类型');
  if (input.remark !== undefined) patch.remark = sanitizeText(input.remark, 1000);
  if (input.repeat_rule !== undefined) patch.repeat_rule = normalizeRepeat(input.repeat_rule);
  if (input.due_time !== undefined) {
    const due = toDate(input.due_time);
    if (!due) throw new AppError(400, 'VALIDATION_ERROR', '提醒时间无效');
    patch.due_time = due.toISOString();
    patch.next_due_time = due.toISOString();
  }
  return store.update('reminders', reminderId, patch);
}

function cancelReminder(userId, reminderId) {
  const reminder = store.get('reminders', reminderId);
  if (!reminder) throw new AppError(404, 'NOT_FOUND', '提醒不存在');
  requirePetPermission(userId, reminder.pet_id, 'reminder');
  store.filter('todoTasks', (task) => task.reminder_id === reminderId && task.status === 'pending').forEach((task) => store.update('todoTasks', task.id, { status: 'cancelled' }));
  return store.update('reminders', reminderId, { status: 'cancelled' });
}

function completeTask(userId, taskId, input = {}) {
  const task = store.get('todoTasks', taskId);
  if (!task) throw new AppError(404, 'NOT_FOUND', '待办不存在');
  requirePetPermission(userId, task.pet_id, 'reminder');
  if (task.status !== 'pending') return decorateTask(task);
  const updatedTask = store.update('todoTasks', taskId, { status: 'completed', completed_by: userId, completed_at: new Date().toISOString(), completion_note: sanitizeText(input.note, 500) });
  const reminder = store.get('reminders', task.reminder_id);
  if (reminder && reminder.status === 'active') {
    const next = nextDueFrom(reminder.next_due_time || reminder.due_time, reminder.repeat_rule);
    if (next) {
      store.update('reminders', reminder.id, { next_due_time: next });
    } else {
      store.update('reminders', reminder.id, { status: 'done', next_due_time: null });
    }
  }
  if (input.create_record) {
    const records = require('../records/service');
    if (task.type === '喂食' || task.type === '饮水') {
      records.createFeedingRecord(userId, { pet_id: task.pet_id, food_type: task.title, amount: input.amount || '', remark: '由提醒完成生成' });
    } else {
      records.createHealthRecord(userId, { pet_id: task.pet_id, type: mapTypeToHealth(task.type), record_date: todayDate(), remark: '由提醒完成生成' });
    }
  }
  track(userId, EVENTS.TODO_COMPLETE, { task_id: taskId, reminder_id: task.reminder_id, pet_id: task.pet_id, type: task.type });
  return decorateTask(updatedTask);
}

function mapTypeToHealth(type) {
  if (type === '疫苗') return 'vaccine';
  if (type === '驱虫') return 'deworm';
  if (type === '洗澡') return 'bath';
  if (type === '体重') return 'weight';
  if (type === '用药') return 'medication';
  return 'medical';
}

function skipTask(userId, taskId) {
  const task = store.get('todoTasks', taskId);
  if (!task) throw new AppError(404, 'NOT_FOUND', '待办不存在');
  requirePetPermission(userId, task.pet_id, 'reminder');
  if (task.status !== 'pending') return decorateTask(task);
  return decorateTask(store.update('todoTasks', taskId, { status: 'skipped', completed_by: userId, completed_at: new Date().toISOString() }));
}

function snoozeTask(userId, taskId, input = {}) {
  const task = store.get('todoTasks', taskId);
  if (!task) throw new AppError(404, 'NOT_FOUND', '待办不存在');
  requirePetPermission(userId, task.pet_id, 'reminder');
  if (task.status !== 'pending') return decorateTask(task);
  const days = Number(input.days || 1);
  const newDate = dateOnly(addDays(task.due_date, days));
  store.update('todoTasks', taskId, { status: 'snoozed', completed_by: userId, completed_at: new Date().toISOString() });
  const newTask = store.insert('todoTasks', { ...task, id: undefined, due_date: newDate, due_time: addDays(task.due_time || task.due_date, days).toISOString(), status: 'pending', completed_by: null, completed_at: null });
  const reminder = store.get('reminders', task.reminder_id);
  if (reminder) store.update('reminders', reminder.id, { next_due_time: newTask.due_time });
  return decorateTask(newTask);
}

module.exports = { REMINDER_TYPES, createReminder, listReminders, updateReminder, cancelReminder, generateDueTasks, completeTask, skipTask, snoozeTask, nextDueFrom };
