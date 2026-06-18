const fs = require('fs');
const path = require('path');
const { ok, created, json } = require('../../infra/response');
const config = require('../../config/env');
const service = require('./service');

function streamFile(res, fileName, mimeType, isPrivate = false) {
  const filePath = path.join(config.uploadDir, fileName);
  if (!fs.existsSync(filePath)) return json(res, 404, { success: false, error: { code: 'NOT_FOUND', message: '文件不存在' } });
  const ext = path.extname(fileName).toLowerCase();
  const mime = mimeType || (ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : ext === '.gif' ? 'image/gif' : ext === '.mp4' ? 'video/mp4' : 'image/jpeg');
  res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': isPrivate ? 'private, max-age=60' : 'public, max-age=86400' });
  fs.createReadStream(filePath).pipe(res);
}

function serveUpload(req, res, pathname) {
  const filename = path.basename(pathname.replace('/uploads/', ''));
  // Direct /uploads access is retained only for backwards-compatible public media.
  const all = require('../../infra/store').all('media');
  const matched = all.find((m) => m.file_name === filename);
  if (matched && matched.visibility !== 'public') return json(res, 403, { success: false, error: { code: 'FORBIDDEN', message: '私密媒体请通过授权接口访问' } });
  return streamFile(res, filename, matched?.mime_type, false);
}

function register(router) {
  router.post('/api/media/upload', (ctx) => created(ctx.res, service.uploadBase64(ctx.user.id, ctx.body)));
  router.get('/api/media', (ctx) => ok(ctx.res, service.listMedia(ctx.user.id, ctx.query)));
  router.get('/api/media/:mediaKey/content', (ctx) => {
    const media = service.getMediaForRead(ctx.user.id, ctx.params.mediaKey);
    return streamFile(ctx.res, media.file_name, media.mime_type, media.visibility !== 'public');
  });
}

module.exports = { register, serveUpload };
