const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');

function canFollowPet(userId, petId) {
  const pet = store.get('pets', petId);
  if (!pet || pet.status !== 'active') return false;
  if (pet.owner_id === userId) return true;
  const owner = store.get('users', pet.owner_id);
  const ownerAllowsFollow = owner?.privacy?.allow_follow !== false;
  const hasPublicContent = !!store.find('communityPosts', (post) => post.status === 'approved' && (post.pet_ids || []).includes(petId));
  return ownerAllowsFollow || hasPublicContent;
}

function setFollow(userId, targetType, targetId, active) {
  if (targetType === 'pet' && !canFollowPet(userId, targetId)) throw new AppError(403, 'FORBIDDEN', '该宠物暂不可关注');
  if (targetType === 'user') {
    const target = store.get('users', targetId);
    if (!target) throw new AppError(404, 'NOT_FOUND', '用户不存在');
    if (target.privacy?.allow_follow === false && targetId !== userId) throw new AppError(403, 'FORBIDDEN', '该用户暂不允许被关注');
  }
  const existing = store.find('follows', (f) => f.user_id === userId && f.target_type === targetType && f.target_id === targetId);
  if (active && !existing) return store.insert('follows', { user_id: userId, target_type: targetType, target_id: targetId, status: 'active' });
  if (active && existing) return store.update('follows', existing.id, { status: 'active' });
  if (!active && existing) return store.update('follows', existing.id, { status: 'cancelled' });
  return { active: false };
}

function following(userId) {
  return store.filter('follows', (f) => f.user_id === userId && f.status === 'active');
}

function followers(userId) {
  return store.filter('follows', (f) => f.target_type === 'user' && f.target_id === userId && f.status === 'active');
}

function followingFeed(userId) {
  const userIds = following(userId).filter((f) => f.target_type === 'user').map((f) => f.target_id);
  const petIds = following(userId).filter((f) => f.target_type === 'pet').map((f) => f.target_id);
  return store.filter('communityPosts', (p) => p.status === 'approved' && (userIds.includes(p.user_id) || (p.pet_ids || []).some((id) => petIds.includes(id))));
}

function localFeed(userId) {
  const user = store.get('users', userId);
  if (!user?.privacy?.show_same_city || !user.city) return [];
  const localUsers = store.filter('users', (u) => u.city === user.city && u.privacy?.show_same_city).map((u) => u.id);
  return store.filter('communityPosts', (p) => p.status === 'approved' && localUsers.includes(p.user_id));
}

module.exports = { setFollow, canFollowPet, following, followers, followingFeed, localFeed };
