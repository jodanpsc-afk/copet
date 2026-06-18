let token = '';
function base(){ return document.getElementById('baseUrl').value.replace(/\/$/,''); }
function escapeHtml(value){ return String(value ?? '').replace(/[&<>'"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[ch])); }
async function api(path, options={}){
  const res = await fetch(base()+path, { ...options, headers: { 'Content-Type':'application/json', Authorization:'Bearer '+token, ...(options.headers||{}) } });
  const json = await res.json();
  if(!json.success) throw new Error(json.error?.message || '请求失败');
  return json.data;
}
async function login(){
  const username = document.getElementById('username').value;
  const password = document.getElementById('password').value;
  const data = await api('/api/admin/login', { method:'POST', body: JSON.stringify({ username, password }), headers: { Authorization:'' } });
  token = data.token;
  await refresh();
}
function statCard(k,v){ return `<div class="stat"><b>${escapeHtml(v)}</b><span>${escapeHtml(k)}</span></div>`; }
async function refresh(){
  const d = await api('/api/admin/dashboard');
  document.getElementById('dashboard').innerHTML = Object.entries(d).map(([k,v])=>statCard(k,v)).join('');
  const contents = await api('/api/admin/contents');
  document.getElementById('contents').innerHTML = contents.slice(0,20).map(c=>`<div class="row"><div><b>${escapeHtml(c.content_type)}</b><p>${escapeHtml((c.content||'').slice(0,120))}</p><small>${escapeHtml(c.status)} ${escapeHtml(c.moderation_reason||'')}</small></div><div><button onclick="approve('${escapeHtml(c.id)}')">通过</button><button onclick="down('${escapeHtml(c.id)}')">下架</button></div></div>`).join('') || '<p>暂无内容</p>';
  const reports = await api('/api/admin/reports');
  document.getElementById('reports').innerHTML = reports.map(r=>`<div class="row"><div><b>${escapeHtml(r.target_type)}</b><p>${escapeHtml(r.reason)}</p><small>${escapeHtml(r.status)}</small></div><button onclick="resolveReport('${escapeHtml(r.id)}')">处理</button></div>`).join('') || '<p>暂无举报</p>';
  const feedbacks = await api('/api/admin/feedbacks');
  document.getElementById('feedbacks').innerHTML = feedbacks.map(f=>`<div class="row"><div><b>${escapeHtml(f.type)}</b><p>${escapeHtml(f.content)}</p><small>${escapeHtml(f.status)}</small></div><button onclick="feedback('${escapeHtml(f.id)}')">标记处理</button></div>`).join('') || '<p>暂无反馈</p>';
  const logs = await api('/api/admin/audit-logs');
  document.getElementById('logs').innerHTML = logs.slice(0,30).map(l=>`<div class="log">${escapeHtml(l.created_at||'')} · ${escapeHtml(l.action)} · ${escapeHtml(l.target_type)}/${escapeHtml(l.target_id)}</div>`).join('') || '<p>暂无日志</p>';
}
async function approve(id){ await api(`/api/admin/contents/${id}/approve`, {method:'POST', body:'{}'}); refresh(); }
async function down(id){ await api(`/api/admin/contents/${id}/take-down`, {method:'POST', body:JSON.stringify({reason:'后台下架'})}); refresh(); }
async function resolveReport(id){ await api(`/api/admin/reports/${id}/resolve`, {method:'POST', body:JSON.stringify({result:'已处理'})}); refresh(); }
async function feedback(id){ await api(`/api/admin/feedbacks/${id}`, {method:'PUT', body:JSON.stringify({status:'resolved', reply:'已处理'})}); refresh(); }
