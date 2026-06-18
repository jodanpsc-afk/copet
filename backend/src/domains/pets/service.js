const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { required, oneOf, nonNegativeNumber, validDate, sanitizeText } = require('../../utils/validators');
const { requirePetAccess, requirePetOwner } = require('../../utils/permissions');
const { formatAge, companionshipDays, growthStage } = require('../../utils/dates');
const { EVENTS, track } = require('../analytics/service');

const PET_TYPES = ['猫', '狗', '兔', '仓鼠', '鸟', '异宠', '其他'];
const GENDERS = ['公', '母', '未知', ''];

function normalizePet(input) {
  const birthDate = validDate(input.birth_date, '出生日期', { allowFuture: false });
  const homeDate = validDate(input.home_date, '到家日期', { allowFuture: true });
  return {
    name: sanitizeText(required(input.name, 'name', '宠物昵称'), 40),
    avatar: sanitizeText(input.avatar, 500),
    type: oneOf(required(input.type, 'type', '宠物类型'), PET_TYPES, '宠物类型'),
    breed: sanitizeText(input.breed, 60),
    gender: oneOf(input.gender || '未知', GENDERS, '性别') || '未知',
    birth_date: birthDate,
    home_date: homeDate,
    weight: nonNegativeNumber(input.weight, '体重'),
    status: input.status || 'active',
  };
}

function decoratePet(pet) {
  if (!pet) return null;
  return {
    ...pet,
    age_text: formatAge(pet.birth_date),
    companionship_days: companionshipDays(pet.home_date),
    growth_stage: growthStage(pet),
  };
}

function listPets(userId) {
  const owned = store.filter('pets', (pet) => pet.owner_id === userId && pet.status !== 'deleted');
  const sharedIds = store.filter('petMembers', (m) => m.user_id === userId && (m.status === 'active' || m.status === undefined)).map((m) => m.pet_id);
  const shared = sharedIds.map((id) => store.get('pets', id)).filter(Boolean).filter((pet) => pet.status !== 'deleted');
  const unique = [...owned, ...shared].filter((pet, idx, arr) => arr.findIndex((p) => p.id === pet.id) === idx);
  return unique.map(decoratePet);
}

function getDefaultPet(userId) {
  const user = store.get('users', userId);
  let pet = user.default_pet_id ? store.get('pets', user.default_pet_id) : null;
  if (!pet || pet.status !== 'active') pet = listPets(userId).find((item) => item.status === 'active') || null;
  return decoratePet(pet);
}

function createPet(userId, input) {
  try { require('../membership/service').assertRight(userId, 'pet_limit', 1); } catch (error) { if (error.code === 'RIGHT_LIMIT_EXCEEDED') throw error; }
  const data = normalizePet(input);
  const pet = store.insert('pets', { ...data, owner_id: userId, is_default: false });
  const existingPets = listPets(userId).filter((item) => item.id !== pet.id);
  if (input.is_default || existingPets.length === 0) setDefaultPet(userId, pet.id);
  track(userId, EVENTS.PET_CREATE, { pet_id: pet.id, pet_type: pet.type });
  return decoratePet(store.get('pets', pet.id));
}

function updatePet(userId, petId, input) {
  requirePetOwner(userId, petId);
  const old = store.get('pets', petId);
  const data = normalizePet({ ...old, ...input, name: input.name ?? old.name, type: input.type ?? old.type });
  return decoratePet(store.update('pets', petId, data));
}

function archivePet(userId, petId) {
  requirePetOwner(userId, petId);
  const pet = store.update('pets', petId, { status: 'archived' });
  store.filter('reminders', (r) => r.pet_id === petId).forEach((r) => store.update('reminders', r.id, { status: 'cancelled' }));
  return decoratePet(pet);
}

function deletePet(userId, petId) {
  requirePetOwner(userId, petId);
  store.filter('reminders', (r) => r.pet_id === petId).forEach((r) => store.update('reminders', r.id, { status: 'cancelled' }));
  store.filter('todoTasks', (t) => t.pet_id === petId && t.status === 'pending').forEach((t) => store.update('todoTasks', t.id, { status: 'cancelled' }));
  return decoratePet(store.update('pets', petId, { status: 'deleted', deleted_at: new Date().toISOString() }));
}

function setDefaultPet(userId, petId) {
  requirePetAccess(userId, petId);
  const pets = store.filter('pets', (pet) => pet.owner_id === userId);
  pets.forEach((pet) => store.update('pets', pet.id, { is_default: pet.id === petId }));
  const user = store.update('users', userId, { default_pet_id: petId });
  track(userId, EVENTS.PET_SWITCH, { pet_id: petId });
  return decoratePet(store.get('pets', user.default_pet_id));
}

function petSummary(userId, petId) {
  const pet = decoratePet(requirePetAccess(userId, petId));
  const records = require('../records/service');
  const diaries = records.listDiaries(userId, { pet_id: petId });
  const health = records.listHealthRecords(userId, { pet_id: petId });
  const reminders = store.filter('reminders', (r) => r.pet_id === petId && r.status === 'active').sort((a, b) => String(a.next_due_time || a.due_time).localeCompare(String(b.next_due_time || b.due_time)));
  return {
    pet,
    latest_diary: diaries[0] || null,
    latest_health_record: health[0] || null,
    latest_reminder: reminders[0] || null,
    counts: { diaries: diaries.length, health_records: health.length, active_reminders: reminders.length },
  };
}

module.exports = { PET_TYPES, GENDERS, decoratePet, listPets, getDefaultPet, createPet, updatePet, archivePet, deletePet, setDefaultPet, petSummary };
