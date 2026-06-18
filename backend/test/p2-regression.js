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
    const a = await api(base, '/api/auth/wechat-login', { method: 'POST', body: { code: 'p2-a', nickname: 'A' } });
    const b = await api(base, '/api/auth/wechat-login', { method: 'POST', body: { code: 'p2-b', nickname: 'B' } });
    const pet = await api(base, '/api/pets', { method: 'POST', token: a.token, body: { name: '公开宠物', type: '猫', home_date: '2025-01-01' } });
    await api(base, '/api/ai/chat', { method: 'POST', token: a.token, body: { pet_id: pet.id, question: '今天不吃饭怎么办' } });
    const report = await api(base, `/api/annual-reports/2026?pet_id=${pet.id}`, { token: a.token });
    assert(report.stats.ai_questions >= 1, 'annual report counts AI questions');
    const noPrivacy = await raw(base, '/api/annual-reports/2026/share-token', { method: 'POST', token: a.token, body: { privacy_confirmed: false } });
    assert.strictEqual(noPrivacy.status, 400, 'share token requires privacy confirmation');
    await api(base, '/api/community/posts', { method: 'POST', token: a.token, body: { pet_ids: [pet.id], content: '公开社区内容' } });
    const follow = await api(base, `/api/follows/pets/${pet.id}`, { method: 'POST', token: b.token });
    assert.strictEqual(follow.status, 'active', 'user can follow public pet without private access');
    const plans = await api(base, '/api/membership/plans');
    assert(plans.length >= 2, 'membership plans available');
    const order = await api(base, '/api/orders', { method: 'POST', token: a.token, body: { plan: 'plus' } });
    await api(base, `/api/orders/${order.id}/pay/mock`, { method: 'POST', token: a.token });
    const repeatPay = await raw(base, `/api/orders/${order.id}/pay/mock`, { method: 'POST', token: a.token });
    assert.strictEqual(repeatPay.status, 409, 'mock pay is not repeatable');
    console.log('P2 regression test passed');
  } finally { s.close(); }
})().catch((error) => { console.error(error); process.exit(1); });
