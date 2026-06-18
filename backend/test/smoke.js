const assert = require('assert');
const server = require('../server');
const store = require('../src/infra/store');

function listen() {
  return new Promise((resolve) => {
    const s = server.listen(0, '127.0.0.1', () => resolve(s));
  });
}

async function api(base, path, { method = 'GET', token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  if (!json.success) throw new Error(`${method} ${path}: ${json.error?.message || res.status}`);
  return json.data;
}

(async () => {
  store.clear();
  const s = await listen();
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    const login = await api(base, '/api/auth/wechat-login', { method: 'POST', body: { code: 'smoke', nickname: '测试用户' } });
    assert(login.token && login.user.id, 'login returns token and internal user id');
    const token = login.token;

    const pet = await api(base, '/api/pets', { method: 'POST', token, body: { name: '可乐', type: '猫', birth_date: '2024-03-20', home_date: '2024-06-01', weight: 4.2 } });
    assert(pet.id && pet.age_text && pet.growth_stage, 'pet has derived fields');

    const homeEmptyTodo = await api(base, '/api/home', { token });
    assert(homeEmptyTodo.current_pet.id === pet.id, 'home uses default pet');

    const diary = await api(base, '/api/diaries', { method: 'POST', token, body: { pet_ids: [pet.id], content: '今天晒太阳睡着了', visibility: 'private' } });
    assert(diary.id, 'diary created');

    const health = await api(base, '/api/health-records', { method: 'POST', token, body: { pet_id: pet.id, type: 'weight', data: { weight: 4.3 }, remark: '体重小幅增加' } });
    assert(health.id, 'health created');

    const reminder = await api(base, '/api/reminders', { method: 'POST', token, body: { pet_id: pet.id, type: '喂食', title: '晚饭 45g', due_time: new Date().toISOString(), repeat_rule: 'daily' } });
    assert(reminder.id, 'reminder created');

    const todos = await api(base, '/api/todos/today', { token });
    assert(todos.length >= 1, 'today todo generated');
    const done = await api(base, `/api/todos/${todos[0].id}/complete`, { method: 'POST', token, body: { note: '已完成' } });
    assert(done.status === 'completed', 'todo completed');

    const ai = await api(base, '/api/ai/chat', { method: 'POST', token, body: { pet_id: pet.id, question: '可乐今天不吃饭怎么办？' } });
    assert(ai.answer.includes('不能替代专业兽医诊断'), 'medical safety disclaimer present');

    const timeline = await api(base, `/api/timeline?pet_id=${pet.id}`, { token });
    assert(timeline.some((item) => item.kind === 'diary') && timeline.some((item) => item.kind === 'health'), 'timeline aggregates records');

    const events = store.all('eventLogs');
    for (const name of ['user_login', 'pet_create', 'diary_create', 'health_record_create', 'reminder_create', 'todo_complete', 'ai_ask']) {
      assert(events.some((e) => e.event_name === name), `event ${name} recorded`);
    }

    console.log('P0 smoke test passed');
  } finally {
    s.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
