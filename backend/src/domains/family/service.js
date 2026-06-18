const { randomBytes } = require('crypto');
const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { sanitizeText } = require('../../utils/validators');
const { requirePetOwner, requirePetAccess } = require('../../utils/permissions');
const { EVENTS, track } = require('../analytics/service');
const messages = require('../messages/service');

function memberPublic(row) {
  const user = store.get('users', row.user_id);
  return { ...row, nickname: user?.nickname || '', avatar: user?.avatar || '', community_name: user?.community_name || '' };
}

function listMembers(userId, petId) {
  const pet = requirePetAccess(userId, petId);
  const owner = store.get('users', pet.owner_id);
  const members = store.filter('petMembers', (m) => m.pet_id === petId && (m.status === 'active' || m.status === undefined)).map(memberPublic);
  return [{ id: `owner_${pet.owner_id}`, pet_id: petId, user_id: pet.owner_id, role: 'owner', permission: ['manage', 'record', 'reminder', 'view_health'], status: 'active', nickname: owner?.nickname || '', avatar: owner?.avatar || '' }, ...members];
}

function createInvite(userId, petId, input = {}) {
  requirePetOwner(userId, petId);
  const token = randomBytes(16).toString('hex');
  const invite = store.insert('inviteTokens', {
    token,
    pet_id: petId,
    created_by: userId,
    role: input.role === 'viewer' ? 'viewer' : 'member',
    permission: input.permission || ['record', 'reminder', 'view_health'],
    expires_at: input.expires_at || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    status: 'active',
    accepted_by: null,
    accepted_at: null,
  });
  track(userId, EVENTS.FAMILY_INVITE_CREATE, { pet_id: petId, invite_id: invite.id });
  return { ...invite, path: `/pages/invite-accept/invite-accept?token=${token}` };
}

function acceptInvite(userId, token) {
  const invite = store.find('inviteTokens', (row) => row.token === token && row.status === 'active');
  if (!invite) throw new AppError(404, 'NOT_FOUND', '邀请不存在或已失效');
  if (new Date(invite.expires_at) < new Date()) {
    store.update('inviteTokens', invite.id, { status: 'expired' });
    throw new AppError(400, 'INVITE_EXPIRED', '邀请已过期');
  }
  const pet = store.get('pets', invite.pet_id);
  if (!pet || pet.status !== 'active') throw new AppError(404, 'NOT_FOUND', '共享宠物不存在');
  if (pet.owner_id === userId) throw new AppError(400, 'OWNER_JOIN', '创建者已拥有该宠物');
  let member = store.find('petMembers', (m) => m.pet_id === invite.pet_id && m.user_id === userId);
  if (member) {
    member = store.update('petMembers', member.id, { role: invite.role, permission: invite.permission, status: 'active', removed_at: null });
  } else {
    member = store.insert('petMembers', { pet_id: invite.pet_id, user_id: userId, role: invite.role, permission: invite.permission, status: 'active', joined_at: new Date().toISOString() });
  }
  store.update('inviteTokens', invite.id, { status: 'accepted', accepted_by: userId, accepted_at: new Date().toISOString() });
  messages.sendInAppMessage(pet.owner_id, { type: 'system', title: '家庭成员已加入', content: `${store.get('users', userId)?.nickname || '成员'} 已加入 ${pet.name} 的家庭协同`, target_type: 'pet', target_id: pet.id });
  track(userId, EVENTS.FAMILY_INVITE_ACCEPT, { pet_id: pet.id, invite_id: invite.id });
  return { member: memberPublic(member), pet };
}

function updateMember(userId, petId, memberId, input = {}) {
  requirePetOwner(userId, petId);
  const member = store.get('petMembers', memberId);
  if (!member || member.pet_id !== petId) throw new AppError(404, 'NOT_FOUND', '成员不存在');
  const patch = {};
  if (input.role) patch.role = input.role === 'viewer' ? 'viewer' : 'member';
  if (input.permission) patch.permission = input.permission;
  return memberPublic(store.update('petMembers', memberId, patch));
}

function removeMember(userId, petId, memberId) {
  requirePetOwner(userId, petId);
  const member = store.get('petMembers', memberId);
  if (!member || member.pet_id !== petId) throw new AppError(404, 'NOT_FOUND', '成员不存在');
  const updated = store.update('petMembers', memberId, { status: 'removed', removed_at: new Date().toISOString() });
  messages.sendInAppMessage(member.user_id, { type: 'system', title: '家庭协同已移除', content: `你已被移出 ${store.get('pets', petId)?.name || '宠物'} 的家庭协同`, target_type: 'pet', target_id: petId });
  track(userId, EVENTS.FAMILY_MEMBER_REMOVE, { pet_id: petId, member_id: memberId });
  return updated;
}

module.exports = { listMembers, createInvite, acceptInvite, updateMember, removeMember };
