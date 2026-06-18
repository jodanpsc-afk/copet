const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const config = require('../../config/env');
const store = require('../../infra/store');
const { AppError } = require('../../infra/errors');
const { sanitizeText } = require('../../utils/validators');
const { EVENTS, track } = require('../analytics/service');

const IMAGE_LIMIT = 8 * 1024 * 1024;
const VIDEO_LIMIT = 80 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime'];

function ensureUploadDir() {
  if (!fs.existsSync(config.uploadDir)) fs.mkdirSync(config.uploadDir, { recursive: true });
}

function extFromMime(mime) {
  return ({ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'video/mp4': '.mp4', 'video/quicktime': '.mov' })[mime] || '.bin';
}

function uploadBase64(userId, input) {
  const mime = sanitizeText(input.mime_type || input.mimeType, 80);
  if (!ALLOWED.includes(mime)) throw new AppError(400, 'UNSUPPORTED_MEDIA_TYPE', '暂不支持该文件类型');
  const isVideo = mime.startsWith('video/');
  const max = isVideo ? VIDEO_LIMIT : IMAGE_LIMIT;
  const data = String(input.data || '').replace(/^data:[^;]+;base64,/, '');
  if (!data) throw new AppError(400, 'VALIDATION_ERROR', '上传内容不能为空');
  const buffer = Buffer.from(data, 'base64');
  if (buffer.length > max) throw new AppError(413, 'FILE_TOO_LARGE', isVideo ? '视频大小超过限制' : '图片大小超过限制');
  try { require('../membership/service').assertRight(userId, 'cloud_storage_mb', buffer.length / 1024 / 1024); } catch (error) { if (error.code === 'RIGHT_LIMIT_EXCEEDED') throw error; }
  ensureUploadDir();
  const filename = `${randomUUID()}${extFromMime(mime)}`;
  fs.writeFileSync(path.join(config.uploadDir, filename), buffer);
  const url = `${config.publicBaseUrl}/api/media/${filename}/content`;
  const media = store.insert('media', {
    owner_id: userId,
    biz_type: sanitizeText(input.biz_type, 50) || 'temp',
    biz_id: sanitizeText(input.biz_id, 80) || null,
    url,
    file_name: filename,
    mime_type: mime,
    size: buffer.length,
    status: 'uploaded',
    visibility: input.visibility || 'private',
  });
  track(userId, EVENTS.MEDIA_UPLOAD, { media_id: media.id, biz_type: media.biz_type, mime_type: media.mime_type, size: media.size });
  return media;
}

function listMedia(userId, query = {}) {
  return store.filter('media', (m) => m.owner_id === userId && (!query.biz_type || m.biz_type === query.biz_type));
}

function validateMediaOwnership(userId, mediaIds) {
  if (!Array.isArray(mediaIds) || !mediaIds.length) return [];
  return mediaIds.map((id) => {
    const media = store.get('media', id);
    if (!media || media.owner_id !== userId) throw new AppError(403, 'FORBIDDEN', '无权使用该媒体资源');
    return media;
  });
}

function attachMedia(userId, mediaIds, bizType, bizId, visibility = 'private') {
  const mediaRows = validateMediaOwnership(userId, mediaIds);
  return mediaRows.map((media) => store.update('media', media.id, { biz_type: bizType, biz_id: bizId, visibility }));
}

function getMediaForRead(userId, key) {
  const media = store.find('media', (m) => m.id === key || m.file_name === key);
  if (!media) throw new AppError(404, 'NOT_FOUND', '媒体不存在');
  if (media.visibility !== 'public' && media.owner_id !== userId) throw new AppError(403, 'FORBIDDEN', '无权访问该媒体资源');
  return media;
}

module.exports = { uploadBase64, listMedia, validateMediaOwnership, attachMedia, getMediaForRead, IMAGE_LIMIT, VIDEO_LIMIT, ALLOWED };
