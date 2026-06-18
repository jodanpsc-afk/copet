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
    const owner = await api(base, '/api/auth/wechat-login', { method: 'POST', body: { code: 'owner', nickname: '主人' } });
    const member = await api(base, '/api/auth/wechat-login', { method: 'POST', body: { code: 'member', nickname: '成员' } });
    const pet = await api(base, '/api/pets', { method: 'POST', token: owner.token, body: { name: '共享宠物', type: '狗' } });
    const invite = await api(base, `/api/pets/${pet.id}/invites`, { method: 'POST', token: owner.token });
    const accepted = await api(base, `/api/family/invites/${invite.token}/accept`, { method: 'POST', token: member.token });
    assert(accepted.member.id, 'member accepted invite');
    const sharedHome = await api(base, `/api/home?pet_id=${pet.id}`, { token: member.token });
    assert(sharedHome.current_pet.id === pet.id, 'member can access shared pet');
    await api(base, `/api/pets/${pet.id}/members/${accepted.member.id}`, { method: 'DELETE', token: owner.token });
    const blocked = await raw(base, `/api/home?pet_id=${pet.id}`, { token: member.token });
    assert.strictEqual(blocked.status, 403, 'removed member cannot access pet');
    console.log('P1 permission test passed');
  } finally { s.close(); }
})().catch((error) => { console.error(error); process.exit(1); });
