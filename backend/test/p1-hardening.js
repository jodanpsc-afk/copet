const assert = require('assert');
const server = require('../server');
const store = require('../src/infra/store');

function listen() { return new Promise((resolve) => { const s = server.listen(0, '127.0.0.1', () => resolve(s)); }); }
async function raw(base, path, { method = 'GET', token, body } = {}) {
  const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, json: await res.json() };
}
async function api(base, path, options = {}) { const r = await raw(base, path, options); if (!r.json.success) throw new Error(`${options.method || 'GET'} ${path}: ${r.json.error?.message || r.status}`); return r.json.data; }

(async () => {
  store.clear();
  const s = await listen();
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    const author = await api(base, '/api/auth/wechat-login', { method: 'POST', body: { code: 'sec-a', nickname: '作者' } });
    const liker = await api(base, '/api/auth/wechat-login', { method: 'POST', body: { code: 'sec-b', nickname: '读者' } });
    const pet = await api(base, '/api/pets', { method: 'POST', token: author.token, body: { name: '审核宠物', type: '猫' } });
    const pending = await api(base, '/api/community/posts', { method: 'POST', token: author.token, body: { pet_ids: [pet.id], content: '加微信 私下卖药' } });
    assert.strictEqual(pending.status, 'pending');
    const likePending = await raw(base, `/api/community/posts/${pending.id}/like`, { method: 'POST', token: author.token });
    assert.strictEqual(likePending.status, 403, 'pending post cannot be liked');
    const badReport = await raw(base, '/api/community/reports', { method: 'POST', token: liker.token, body: { target_type: 'post', target_id: 'missing' } });
    assert.strictEqual(badReport.status, 404, 'missing report target rejected');
    const msg = require('../src/domains/messages/service').sendInAppMessage(liker.json?.id || liker.user?.id, { type: 'interaction', title: '测试', content: '测试' });
    assert(msg, 'message helper can create message');
    await api(base, '/api/messages/settings', { method: 'PUT', token: liker.token, body: { interaction: false } });
    const before = store.filter('messages', (m) => m.user_id === liker.user.id).length;
    require('../src/domains/messages/service').sendInAppMessage(liker.user.id, { type: 'interaction', title: '关闭后', content: '不应投递' });
    const after = store.filter('messages', (m) => m.user_id === liker.user.id).length;
    assert.strictEqual(after, before, 'message settings suppress disabled type');
    await api(base, `/api/messages/${msg.id}/read`, { method: 'POST', token: liker.token });
    assert(store.all('eventLogs').some((e) => e.event_name === 'message_read'), 'message_read tracked');
    console.log('P1 hardening test passed');
  } finally { s.close(); }
})().catch((error) => { console.error(error); process.exit(1); });
