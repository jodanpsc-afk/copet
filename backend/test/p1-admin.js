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
    const login = await api(base, '/api/auth/wechat-login', { method: 'POST', body: { code: 'admin-test', nickname: '反馈用户' } });
    await api(base, '/api/feedbacks', { method: 'POST', token: login.token, body: { type: 'bug', content: '后台测试反馈' } });
    const admin = await api(base, '/api/admin/login', { method: 'POST', body: { username: 'admin', password: 'copet-admin' } });
    const dashboard = await api(base, '/api/admin/dashboard', { adminToken: admin.token });
    assert(dashboard.users >= 1, 'dashboard returns user count');
    const feedbacks = await api(base, '/api/admin/feedbacks', { adminToken: admin.token });
    assert(feedbacks.length === 1, 'feedback list visible');
    const updated = await api(base, `/api/admin/feedbacks/${feedbacks[0].id}`, { method: 'PUT', adminToken: admin.token, body: { status: 'resolved', reply: '已处理' } });
    assert.strictEqual(updated.status, 'resolved', 'feedback updated');
    const logs = await api(base, '/api/admin/audit-logs', { adminToken: admin.token });
    assert(logs.some((l) => l.action === 'feedback_update'), 'audit log recorded');
    console.log('P1 admin test passed');
  } finally { s.close(); }
})().catch((error) => { console.error(error); process.exit(1); });
