const store = require('../../infra/store');
const config = require('../../config/env');
const { AppError } = require('../../infra/errors');
const { required, sanitizeText } = require('../../utils/validators');
const { requirePetAccess } = require('../../utils/permissions');
const { decoratePet } = require('../pets/service');
const { EVENTS, track } = require('../analytics/service');

const MEDICAL_KEYWORDS = ['吐', '呕', '拉稀', '腹泻', '便血', '发烧', '不吃', '拒食', '用药', '药', '抽搐', '呼吸', '疼', '伤口', '中毒', '急', '病', '症状', '咳嗽'];
const DISCLAIMER = 'AI 建议不能替代专业兽医诊断；如果出现持续拒食、频繁呕吐、呼吸异常、抽搐、明显疼痛、疑似中毒等严重或急性情况，请及时就医。';

function isMedicalQuestion(text) {
  return MEDICAL_KEYWORDS.some((keyword) => String(text || '').includes(keyword));
}

function buildPetContext(pet) {
  if (!pet) return '未选择宠物。';
  return `宠物：${pet.name}；类型：${pet.type || '未知'}；年龄：${pet.age_text || '待补充'}；体重：${pet.weight ?? '待补充'}kg；成长阶段：${pet.growth_stage || '待补充'}。`;
}

function fallbackAnswer(question, pet) {
  const context = pet ? `${pet.name}` : '它';
  const lower = String(question || '');
  let answer;
  if (lower.includes('驱虫')) {
    answer = `${context} 的驱虫频率需要结合年龄、生活环境和既往用药。一般建议记录上次体内/体外驱虫时间，并在伴宠里设置下次提醒；如果刚接回家、体重较轻或有异常症状，先咨询兽医再用药。`;
  } else if (lower.includes('不吃') || lower.includes('拒食')) {
    answer = `${context} 食欲下降时，先观察精神、饮水、排便、是否呕吐和是否躲藏。可以记录持续时间和伴随症状；如果超过 24 小时仍明显拒食，或伴随呕吐、精神差、呼吸异常，请尽快就医。`;
  } else if (lower.includes('能不能吃')) {
    answer = `先确认食物名称、宠物类型、体重和是否有基础病。巧克力、葡萄、洋葱、大蒜、酒精、咖啡因等常见食物可能对宠物有风险，不确定时不要喂，并咨询兽医。`;
  } else {
    answer = `我会结合宠物档案给出养宠建议。你可以补充宠物类型、年龄、体重、症状持续时间和最近饮食/排便情况，这样建议会更准确。`;
  }
  return isMedicalQuestion(question) ? `${answer}\n\n${DISCLAIMER}` : answer;
}

async function callClaude(question, pet, history) {
  if (!config.ai.apiKey) return null;
  let Anthropic;
  try {
    Anthropic = require('@anthropic-ai/sdk');
    Anthropic = Anthropic.default || Anthropic;
  } catch {
    return null;
  }
  const client = new Anthropic({ apiKey: config.ai.apiKey, baseURL: config.ai.baseUrl || undefined });
  const response = await client.messages.create({
    model: config.ai.model || 'claude-opus-4-8',
    max_tokens: 16000,
    thinking: { type: 'adaptive' },
    output_config: { effort: 'medium' },
    system: [
      { type: 'text', text: `你是伴宠 CoPet 的 AI 养宠助手。回答温暖、务实、简洁。必须遵守：不要做确定性诊断；疾病、用药、急症类回答必须包含“AI 建议不能替代专业兽医诊断；严重或急性情况请及时就医”。宠物上下文：${buildPetContext(pet)}` },
    ],
    messages: [
      ...history.slice(-8).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
      { role: 'user', content: question },
    ],
  });
  if (response.stop_reason === 'refusal') return null;
  const text = response.content.filter((block) => block.type === 'text').map((block) => block.text).join('\n').trim();
  return text || null;
}

async function ask(userId, input) {
  try { require('../membership/service').assertRight(userId, 'ai_monthly', 1); } catch (error) { if (error.code === 'RIGHT_LIMIT_EXCEEDED') throw error; }
  const question = sanitizeText(required(input.question, 'question', '问题'), 2000);
  const petId = input.pet_id || null;
  let pet = null;
  if (petId) pet = decoratePet(requirePetAccess(userId, petId));
  let session = null;
  if (input.session_id) {
    session = store.get('aiSessions', input.session_id);
    if (!session || session.user_id !== userId) throw new AppError(404, 'NOT_FOUND', '会话不存在');
  } else {
    session = store.insert('aiSessions', { user_id: userId, pet_id: petId, title: question.slice(0, 30), status: 'active' });
  }

  const history = store.filter('aiMessages', (m) => m.session_id === session.id).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const userMessage = store.insert('aiMessages', { session_id: session.id, user_id: userId, pet_id: petId, role: 'user', content: question, safety_type: isMedicalQuestion(question) ? 'medical' : 'general' });

  let answer = null;
  let source = 'fallback';
  try {
    answer = await callClaude(question, pet, history);
    if (answer) source = 'claude';
  } catch (error) {
    console.warn('AI provider failed:', error.message);
  }
  if (!answer) answer = fallbackAnswer(question, pet);
  if (isMedicalQuestion(question) && !answer.includes('不能替代专业兽医诊断')) answer = `${answer}\n\n${DISCLAIMER}`;

  const assistantMessage = store.insert('aiMessages', { session_id: session.id, user_id: userId, pet_id: petId, role: 'assistant', content: answer, safety_type: isMedicalQuestion(question) ? 'medical' : 'general', source });
  track(userId, EVENTS.AI_ASK, { session_id: session.id, pet_id: petId, safety_type: assistantMessage.safety_type, source });
  return { session, messages: [userMessage, assistantMessage], answer, source, disclaimer: isMedicalQuestion(question) ? DISCLAIMER : '' };
}

function listSessions(userId) {
  return store.filter('aiSessions', (s) => s.user_id === userId).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

function getSession(userId, sessionId) {
  const session = store.get('aiSessions', sessionId);
  if (!session || session.user_id !== userId) throw new AppError(404, 'NOT_FOUND', '会话不存在');
  const messages = store.filter('aiMessages', (m) => m.session_id === sessionId).sort((a, b) => a.created_at.localeCompare(b.created_at));
  return { session, messages };
}

module.exports = { ask, listSessions, getSession, isMedicalQuestion, DISCLAIMER };
