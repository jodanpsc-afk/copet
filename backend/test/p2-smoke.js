const assert = require('assert');
const server = require('../server');
const store = require('../src/infra/store');

function listen() { return new Promise((resolve) => { const s = server.listen(0, '127.0.0.1', () => resolve(s)); }); }
async function api(base, path, { method = 'GET', token, body } = {}) {
  const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json();
  if (!json.success) throw new Error(`${method} ${path}: ${json.error?.message || res.status}`);
  return json.data;
}

(async () => {
  store.clear();
  const s = await listen();
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    const login = await api(base, '/api/auth/wechat-login', { method: 'POST', body: { code: 'p2', nickname: 'P2用户' } });
    const token = login.token;
    const pet = await api(base, '/api/pets', { method: 'POST', token, body: { name: '摩卡', type: '狗', home_date: '2025-01-01' } });
    await api(base, '/api/diaries', { method: 'POST', token, body: { pet_ids: [pet.id], content: '年度报告素材' } });
    const report = await api(base, `/api/annual-reports/2026?pet_id=${pet.id}`, { token });
    assert(report.stats.diaries >= 1, 'annual report generated');
    const services = await api(base, '/api/services');
    assert(services.length >= 1, 'services listed');
    await api(base, `/api/services/${services[0].id}/favorite`, { method: 'POST', token });
    const plans = await api(base, '/api/membership/plans');
    assert(plans.length >= 2, 'membership plans available');
    const order = await api(base, '/api/orders', { method: 'POST', token, body: { plan: 'plus' } });
    const paid = await api(base, `/api/orders/${order.id}/pay/mock`, { method: 'POST', token });
    assert(paid.membership.plan === 'plus', 'mock membership active');
    console.log('P2 smoke test passed');
  } finally { s.close(); }
})().catch((error) => { console.error(error); process.exit(1); });
