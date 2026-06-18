const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { required, sanitizeText } = require('../../utils/validators');
const { requirePetAccess } = require('../../utils/permissions');
const mediaService = require('../media/service');
const moderation = require('../moderation/service');
const messages = require('../messages/service');
const { EVENTS, track } = require('../analytics/service');

const CHANNELS = ['晒宠日常', '新手求助', '健康护理', '宠物饮食', '好物分享', '同城宠友', '治愈故事'];

function publicUser(userId) {
  const user = store.get('users', userId);
  return user ? { id: user.id, nickname: user.community_name || user.nickname, avatar: user.avatar } : null;
}

function petBriefs(petIds = []) {
  return petIds.map((id) => store.get('pets', id)).filter(Boolean).map((pet) => ({ id: pet.id, name: pet.name, avatar: pet.avatar, type: pet.type }));
}

function mediaList(ids = []) {
  return ids.map((id) => store.get('media', id)).filter(Boolean);
}

function countInteraction(targetType, targetId, action) {
  return store.filter('interactions', (row) => row.target_type === targetType && row.target_id === targetId && row.action === action).length;
}

function decoratePost(post, userId = null) {
  const liked = userId ? !!store.find('interactions', (row) => row.user_id === userId && row.target_type === 'post' && row.target_id === post.id && row.action === 'like') : false;
  const favorited = userId ? !!store.find('interactions', (row) => row.user_id === userId && row.target_type === 'post' && row.target_id === post.id && row.action === 'favorite') : false;
  return {
    ...post,
    author: publicUser(post.user_id),
    pets: petBriefs(post.pet_ids || []),
    media: mediaList(post.media_ids || []),
    like_count: countInteraction('post', post.id, 'like'),
    favorite_count: countInteraction('post', post.id, 'favorite'),
    comment_count: store.filter('comments', (row) => row.post_id === post.id && row.status === 'approved').length,
    liked,
    favorited,
  };
}

function canSeePost(post, userId) {
  if (!post || post.status === 'deleted') return false;
  if (post.status === 'approved') return true;
  return post.user_id === userId;
}

function createPost(userId, input = {}) {
  moderation.requireNotBanned(userId);
  const petIds = Array.isArray(input.pet_ids) ? input.pet_ids : [input.pet_id].filter(Boolean);
  petIds.forEach((petId) => requirePetAccess(userId, petId));
  const content = sanitizeText(required(input.content, 'content', '内容'), 3000);
  const mediaIds = Array.isArray(input.media_ids) ? input.media_ids : [];
  mediaService.validateMediaOwnership(userId, mediaIds);
  const textAudit = moderation.auditText(content);
  const mediaAudit = moderation.auditMedia(mediaIds);
  const status = textAudit.status === 'approved' && mediaAudit.status === 'approved' ? 'approved' : 'pending';
  const post = store.insert('communityPosts', {
    user_id: userId,
    pet_ids: petIds,
    source_type: input.source_type || 'post',
    source_id: input.source_id || null,
    channel: CHANNELS.includes(input.channel) ? input.channel : '晒宠日常',
    topic_tags: Array.isArray(input.topic_tags) ? input.topic_tags.map((tag) => sanitizeText(tag, 30)).filter(Boolean).slice(0, 10) : [],
    content,
    media_ids: mediaIds,
    visibility: 'public',
    status,
    moderation_reason: textAudit.reason || mediaAudit.reason || '',
  });
  mediaService.attachMedia(userId, mediaIds, 'community_post', post.id, 'public');
  track(userId, EVENTS.COMMUNITY_POST_CREATE, { post_id: post.id, channel: post.channel, status });
  return decoratePost(post, userId);
}

function syncDiaryPost(userId, diary) {
  if (diary.visibility !== 'public') return null;
  const existing = store.find('communityPosts', (post) => post.source_type === 'diary' && post.source_id === diary.id);
  if (existing) return existing;
  return createPost(userId, { pet_ids: diary.pet_ids, source_type: 'diary', source_id: diary.id, channel: diary.type === '健康记录' ? '健康护理' : '晒宠日常', topic_tags: diary.topic_tags || [], content: diary.content, media_ids: diary.media_ids || [] });
}

function syncCompanionshipPost(userId, record) {
  if (record.visibility !== 'public') return null;
  const existing = store.find('communityPosts', (post) => post.source_type === 'companionship' && post.source_id === record.id);
  if (existing) return existing;
  return createPost(userId, { pet_ids: record.pet_ids, source_type: 'companionship', source_id: record.id, channel: '治愈故事', content: record.content, media_ids: record.media_ids || [] });
}

function listPosts(userId, query = {}) {
  const limit = Math.min(Number(query.limit || 20), 50);
  const rows = store.filter('communityPosts', (post) => {
    if (query.channel && post.channel !== query.channel) return false;
    return canSeePost(post, userId);
  }).sort((a, b) => b.created_at.localeCompare(a.created_at));
  return rows.slice(0, limit).map((post) => decoratePost(post, userId));
}

function getPost(userId, postId) {
  const post = store.get('communityPosts', postId);
  if (!canSeePost(post, userId)) throw new AppError(404, 'NOT_FOUND', '内容不存在或不可见');
  return decoratePost(post, userId);
}

function deletePost(userId, postId) {
  const post = store.get('communityPosts', postId);
  if (!post) throw new AppError(404, 'NOT_FOUND', '内容不存在');
  if (post.user_id !== userId) throw new AppError(403, 'FORBIDDEN', '无权删除该内容');
  return store.update('communityPosts', postId, { status: 'deleted', deleted_at: new Date().toISOString() });
}

function ensurePostApproved(post) {
  if (post.status !== 'approved') throw new AppError(403, 'CONTENT_NOT_APPROVED', '内容审核通过后才可互动');
}

function setInteraction(userId, postId, action, on) {
  const post = getPost(userId, postId);
  ensurePostApproved(post);
  const existing = store.find('interactions', (row) => row.user_id === userId && row.target_type === 'post' && row.target_id === postId && row.action === action);
  if (on && !existing) {
    store.insert('interactions', { user_id: userId, target_type: 'post', target_id: postId, action });
    if (post.user_id !== userId) messages.sendInAppMessage(post.user_id, { type: 'interaction', title: action === 'like' ? '有人点赞了你的内容' : '有人收藏了你的内容', content: `${publicUser(userId)?.nickname || '宠友'} ${action === 'like' ? '点赞' : '收藏'}了你的社区内容`, target_type: 'post', target_id: postId });
  }
  if (!on && existing) store.softDelete('interactions', existing.id);
  track(userId, action === 'like' ? EVENTS.COMMUNITY_POST_LIKE : EVENTS.COMMUNITY_FAVORITE, { post_id: postId, active: !!on });
  return decoratePost(store.get('communityPosts', postId), userId);
}

function listComments(userId, postId) {
  getPost(userId, postId);
  return store.filter('comments', (row) => row.post_id === postId && (row.status === 'approved' || row.user_id === userId)).sort((a, b) => a.created_at.localeCompare(b.created_at)).map((row) => ({ ...row, author: publicUser(row.user_id) }));
}

function createComment(userId, postId, input = {}) {
  moderation.requireNotBanned(userId);
  const post = getPost(userId, postId);
  ensurePostApproved(post);
  const content = sanitizeText(required(input.content, 'content', '评论'), 1000);
  const audit = moderation.auditText(content);
  const comment = store.insert('comments', { post_id: postId, user_id: userId, content, status: audit.status === 'approved' ? 'approved' : 'pending', moderation_reason: audit.reason });
  if (comment.status === 'approved' && post.user_id !== userId) messages.sendInAppMessage(post.user_id, { type: 'interaction', title: '有人评论了你的内容', content: `${publicUser(userId)?.nickname || '宠友'} 评论了你的社区内容`, target_type: 'post', target_id: postId });
  track(userId, EVENTS.COMMUNITY_COMMENT_CREATE, { post_id: postId, comment_id: comment.id, status: comment.status });
  return { ...comment, author: publicUser(userId) };
}

function deleteComment(userId, commentId) {
  const comment = store.get('comments', commentId);
  if (!comment) throw new AppError(404, 'NOT_FOUND', '评论不存在');
  const post = store.get('communityPosts', comment.post_id);
  if (comment.user_id !== userId && post?.user_id !== userId) throw new AppError(403, 'FORBIDDEN', '无权删除该评论');
  return store.update('comments', commentId, { status: 'deleted', deleted_at: new Date().toISOString() });
}

function report(userId, input = {}) {
  const targetType = sanitizeText(required(input.target_type, 'target_type', '举报对象类型'), 30);
  const targetId = sanitizeText(required(input.target_id, 'target_id', '举报对象'), 80);
  if (targetType === 'post') {
    getPost(userId, targetId);
  } else if (targetType === 'comment') {
    const comment = store.get('comments', targetId);
    if (!comment || comment.status === 'deleted') throw new AppError(404, 'NOT_FOUND', '评论不存在');
    getPost(userId, comment.post_id);
  } else {
    throw new AppError(400, 'VALIDATION_ERROR', '暂只支持举报帖子或评论');
  }
  const existing = store.find('reports', (row) => row.user_id === userId && row.target_type === targetType && row.target_id === targetId && row.status === 'open');
  if (existing) return existing;
  const row = store.insert('reports', { user_id: userId, target_type: targetType, target_id: targetId, reason: sanitizeText(input.reason, 300) || '违规内容', status: 'open' });
  track(userId, EVENTS.COMMUNITY_REPORT_CREATE, { report_id: row.id, target_type: targetType, target_id: targetId });
  return row;
}

function myPosts(userId) {
  return store.filter('communityPosts', (post) => post.user_id === userId && post.status !== 'deleted').sort((a, b) => b.created_at.localeCompare(a.created_at)).map((post) => decoratePost(post, userId));
}

function myFavorites(userId) {
  return store.filter('interactions', (row) => row.user_id === userId && row.target_type === 'post' && row.action === 'favorite').map((row) => store.get('communityPosts', row.target_id)).filter(Boolean).filter((post) => canSeePost(post, userId)).map((post) => decoratePost(post, userId));
}

module.exports = { CHANNELS, createPost, syncDiaryPost, syncCompanionshipPost, listPosts, getPost, deletePost, setInteraction, listComments, createComment, deleteComment, report, myPosts, myFavorites, decoratePost };
