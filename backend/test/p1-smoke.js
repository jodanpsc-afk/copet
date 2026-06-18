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
    const login = await api(base, '/api/auth/wechat-login', { method: 'POST', body: { code: 'p1-smoke', nickname: 'P1用户' } });
    const token = login.token;
    const pet = await api(base, '/api/pets', { method: 'POST', token, body: { name: '布丁', type: '猫', birth_date: '2024-06-18', home_date: '2024-06-18', weight: 4 } });

    const companion = await api(base, '/api/companionship-records', { method: 'POST', token, body: { pet_id: pet.id, mood: '治愈', content: '今天趴在我腿上睡着了', visibility: 'public' } });
    assert(companion.id, 'companionship record created');
    const home = await api(base, '/api/home', { token });
    assert(home.latest_companionship?.id === companion.id, 'home shows latest companionship');
    const timeline = await api(base, `/api/timeline?pet_id=${pet.id}`, { token });
    assert(timeline.some((item) => item.kind === 'companionship'), 'timeline includes companionship');

    const anns = await api(base, `/api/anniversaries?pet_id=${pet.id}`, { token });
    assert(anns.some((a) => a.type === 'birthday') && anns.some((a) => a.type === 'home_day'), 'auto anniversaries generated');
    const custom = await api(base, '/api/anniversaries', { method: 'POST', token, body: { pet_id: pet.id, title: '第一次洗澡', date: '2026-06-18' } });
    const annReminder = await api(base, `/api/anniversaries/${custom.id}/reminder`, { method: 'POST', token });
    assert(annReminder.id, 'anniversary reminder created');

    await api(base, '/api/health-records', { method: 'POST', token, body: { pet_id: pet.id, type: 'weight', record_date: '2026-06-01', data: { weight: 4.1 } } });
    await api(base, '/api/health-records', { method: 'POST', token, body: { pet_id: pet.id, type: 'weight', record_date: '2026-06-10', data: { weight: 4.3 } } });
    await api(base, '/api/feeding-records', { method: 'POST', token, body: { pet_id: pet.id, food_type: '猫粮', amount: '45g', record_time: '2026-06-10T08:00:00.000Z' } });
    const trend = await api(base, `/api/health-trends?pet_id=${pet.id}&range=year`, { token });
    assert(trend.weight_points.length >= 2 && trend.feeding_points.length >= 1, 'health trends generated');

    const suggestions = await api(base, '/api/suggestions/generate', { method: 'POST', token, body: { pet_id: pet.id } });
    assert(suggestions.length, 'suggestions generated');
    const accepted = await api(base, `/api/suggestions/${suggestions[0].id}/accept-reminder`, { method: 'POST', token });
    assert(accepted.reminder.id, 'suggestion converted to reminder');

    const posts = await api(base, '/api/community/posts', { token });
    assert(posts.some((p) => p.source_type === 'companionship'), 'public companionship appears in community');
    const post = posts[0];
    await api(base, `/api/community/posts/${post.id}/like`, { method: 'POST', token });
    await api(base, `/api/community/posts/${post.id}/favorite`, { method: 'POST', token });
    const comment = await api(base, `/api/community/posts/${post.id}/comments`, { method: 'POST', token, body: { content: '真可爱' } });
    assert(comment.id, 'comment created');
    const report = await api(base, '/api/community/reports', { method: 'POST', token, body: { target_type: 'post', target_id: post.id, reason: '测试举报' } });
    assert(report.id, 'report created');

    const msg = await api(base, '/api/messages/unread-count', { token });
    assert(typeof msg.count === 'number', 'message unread count available');

    console.log('P1 smoke test passed');
  } finally { s.close(); }
})().catch((error) => { console.error(error); process.exit(1); });
