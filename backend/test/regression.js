const assert = require('assert');
const server = require('../server');
const store = require('../src/infra/store');

function listen() {
  return new Promise((resolve) => {
    const s = server.listen(0, '127.0.0.1', () => resolve(s));
  });
}

async function raw(base, path, { method = 'GET', token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

async function api(base, path, options = {}) {
  const res = await raw(base, path, options);
  if (!res.json.success) throw new Error(`${options.method || 'GET'} ${path}: ${res.json.error?.message || res.status}`);
  return res.json.data;
}

(async () => {
  store.clear();
  const s = await listen();
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    const loginA = await api(base, '/api/auth/wechat-login', { method: 'POST', body: { code: 'security-a', nickname: 'A' } });
    const tokenA = loginA.token;
    const petA = await api(base, '/api/pets', { method: 'POST', token: tokenA, body: { name: '可乐', type: '猫' } });

    await api(base, '/api/auth/logout', { method: 'POST', token: tokenA });
    const afterLogout = await raw(base, '/api/users/me', { token: tokenA });
    assert.strictEqual(afterLogout.status, 401, 'logout should revoke token server-side');

    const loginB = await api(base, '/api/auth/wechat-login', { method: 'POST', body: { code: 'security-b', nickname: 'B' } });
    const tokenB = loginB.token;
    const petB = await api(base, '/api/pets', { method: 'POST', token: tokenB, body: { name: '奶茶', type: '狗' } });

    const beforeDiaryCount = store.all('diaries').length;
    const badDiary = await raw(base, '/api/diaries', { method: 'POST', token: tokenB, body: { pet_ids: [petB.id], content: '带非法媒体', media_ids: ['missing-media'] } });
    assert.strictEqual(badDiary.status, 403, 'invalid media diary should fail');
    assert.strictEqual(store.all('diaries').length, beforeDiaryCount, 'invalid media diary must not leave dirty record');

    const beforeHealthCount = store.all('healthRecords').length;
    const badHealth = await raw(base, '/api/health-records', { method: 'POST', token: tokenB, body: { pet_id: petB.id, type: 'vaccine', data: { name: '疫苗' }, media_ids: ['missing-media'] } });
    assert.strictEqual(badHealth.status, 403, 'invalid media health should fail');
    assert.strictEqual(store.all('healthRecords').length, beforeHealthCount, 'invalid media health must not leave dirty record');

    const reminder = await api(base, '/api/reminders', { method: 'POST', token: tokenB, body: { pet_id: petB.id, type: '喂食', title: '早餐', due_time: new Date().toISOString(), repeat_rule: 'daily' } });
    const tasks = await api(base, '/api/todos/today', { token: tokenB });
    const task = tasks.find((item) => item.reminder_id === reminder.id);
    assert(task, 'today task should exist');
    await api(base, `/api/todos/${task.id}/complete`, { method: 'POST', token: tokenB });
    const next1 = store.get('reminders', reminder.id).next_due_time;
    await api(base, `/api/todos/${task.id}/complete`, { method: 'POST', token: tokenB });
    const next2 = store.get('reminders', reminder.id).next_due_time;
    assert.strictEqual(next2, next1, 'double complete should be idempotent');

    const vaccine = await api(base, '/api/health-records', { method: 'POST', token: tokenB, body: { pet_id: petB.id, type: 'vaccine', data: { name: '狂犬疫苗' }, next_reminder_time: new Date(Date.now() + 86400000).toISOString(), remark: '已接种' } });
    assert(vaccine.id && vaccine.reminder?.id, 'vaccine health record should create optional next reminder');
    const updated = await api(base, `/api/health-records/${vaccine.id}`, { method: 'PUT', token: tokenB, body: { remark: '已接种，状态良好' } });
    assert.strictEqual(updated.remark, '已接种，状态良好', 'health record can update');
    await api(base, `/api/health-records/${vaccine.id}`, { method: 'DELETE', token: tokenB });
    assert.strictEqual(store.get('reminders', vaccine.reminder.id).status, 'cancelled', 'deleting source health record cancels generated reminder');

    const crossPet = await raw(base, `/api/home?pet_id=${petA.id}`, { token: tokenB });
    assert.strictEqual(crossPet.status, 403, 'home pet_id branch should enforce pet permission');

    console.log('P0 regression test passed');
  } finally {
    s.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
