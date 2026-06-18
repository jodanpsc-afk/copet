const assert = require('assert');
const server = require('../server');
const store = require('../src/infra/store');

function listen() { return new Promise((resolve) => { const s = server.listen(0, '127.0.0.1', () => resolve(s)); }); }
async function api(base, path, { method = 'GET', token, adminToken, body } = {}) {
  const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...((token || adminToken) ? { authorization: `Bearer ${token || adminToken}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json();
  if (!json.success) throw new Error(`${method} ${path}: ${json.error?.message || res.status}`);
  return json.data;
}

(async () => {
  store.clear();
  const s = await listen();
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    const login = await api(base, '/api/auth/wechat-login', { method: 'POST', body: { code: 'moderation', nickname: '社区用户' } });
    const pet = await api(base, '/api/pets', { method: 'POST', token: login.token, body: { name: '奶盖', type: '猫' } });
    const pending = await api(base, '/api/community/posts', { method: 'POST', token: login.token, body: { pet_ids: [pet.id], content: '加微信 私下卖药', channel: '健康护理' } });
    assert.strictEqual(pending.status, 'pending', 'sensitive content pending');
    const admin = await api(base, '/api/admin/login', { method: 'POST', body: { username: 'admin', password: 'copet-admin' } });
    const contents = await api(base, '/api/admin/contents', { adminToken: admin.token });
    assert(contents.some((c) => c.id === pending.id), 'admin sees pending content');
    const down = await api(base, `/api/admin/contents/${pending.id}/take-down`, { method: 'POST', adminToken: admin.token, body: { reason: '违规内容' } });
    assert.strictEqual(down.status, 'taken_down', 'admin can take down content');
    await api(base, `/api/admin/users/${login.user.id}/ban`, { method: 'POST', adminToken: admin.token, body: { reason: '测试禁言' } });
    const res = await fetch(base + '/api/community/posts', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${login.token}` }, body: JSON.stringify({ pet_ids: [pet.id], content: '新的帖子' }) });
    assert.strictEqual(res.status, 403, 'banned user cannot post');
    console.log('P1 community moderation test passed');
  } finally { s.close(); }
})().catch((error) => { console.error(error); process.exit(1); });
