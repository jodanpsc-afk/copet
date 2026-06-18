const { request } = require('./request');

function mimeFromPath(path, fileType = 'image') {
  const lower = String(path || '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  return fileType === 'video' ? 'video/mp4' : 'image/jpeg';
}

function readBase64(filePath) {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().readFile({ filePath, encoding: 'base64', success: (res) => resolve(res.data), fail: reject });
  });
}

async function chooseAndUpload({ count = 1, mediaType = ['image'], bizType = 'temp', visibility = 'private' } = {}) {
  const picked = await new Promise((resolve, reject) => {
    wx.chooseMedia({ count, mediaType, sourceType: ['album', 'camera'], success: resolve, fail: reject });
  });
  const files = picked.tempFiles || [];
  const uploaded = [];
  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    const base64 = await readBase64(file.tempFilePath);
    const mimeType = mimeFromPath(file.tempFilePath, file.fileType);
    uploaded.push(await request({ url: '/api/media/upload', method: 'POST', data: { mime_type: mimeType, data: base64, biz_type: bizType, visibility } }));
  }
  return uploaded;
}

module.exports = { chooseAndUpload };
