const store = require('../infra/store');
const { AppError } = require('../infra/errors');

function canAccessPet(userId, petId) {
  const pet = store.get('pets', petId);
  if (!pet || pet.status === 'deleted') return false;
  if (pet.owner_id === userId) return true;
  const member = store.find('petMembers', (m) => m.pet_id === petId && m.user_id === userId && (m.status === 'active' || m.status === undefined));
  return !!member;
}

function petMemberRole(userId, petId) {
  const pet = store.get('pets', petId);
  if (!pet) return null;
  if (pet.owner_id === userId) return 'owner';
  const member = store.find('petMembers', (m) => m.pet_id === petId && m.user_id === userId && (m.status === 'active' || m.status === undefined));
  return member?.role || null;
}

function requirePetAccess(userId, petId) {
  if (!canAccessPet(userId, petId)) throw new AppError(403, 'FORBIDDEN', '无权访问该宠物数据');
  return store.get('pets', petId);
}

function requirePetOwner(userId, petId) {
  const pet = requirePetAccess(userId, petId);
  if (pet.owner_id !== userId) throw new AppError(403, 'FORBIDDEN', '只有宠物档案创建者可以执行该操作');
  return pet;
}

function hasPetPermission(userId, petId, permission) {
  const pet = store.get('pets', petId);
  if (!pet || pet.status === 'deleted') return false;
  if (pet.owner_id === userId) return true;
  const member = store.find('petMembers', (m) => m.pet_id === petId && m.user_id === userId && (m.status === 'active' || m.status === undefined));
  if (!member) return false;
  if (member.role === 'owner') return true;
  const permissions = Array.isArray(member.permission) ? member.permission : [];
  return permissions.includes(permission) || permissions.includes('manage');
}

function requirePetPermission(userId, petId, permission) {
  if (!hasPetPermission(userId, petId, permission)) throw new AppError(403, 'FORBIDDEN', '无权执行该宠物协同操作');
  return store.get('pets', petId);
}

function canAccessDiary(userId, diary) {
  if (!diary) return false;
  if (diary.user_id === userId) return true;
  return (diary.pet_ids || []).some((petId) => canAccessPet(userId, petId));
}

function requireDiaryAccess(userId, diary) {
  if (!canAccessDiary(userId, diary)) throw new AppError(403, 'FORBIDDEN', '无权访问该记录');
}

module.exports = { canAccessPet, petMemberRole, requirePetAccess, requirePetOwner, hasPetPermission, requirePetPermission, canAccessDiary, requireDiaryAccess };
