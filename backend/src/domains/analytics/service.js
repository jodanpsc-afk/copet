const store = require('../../infra/store');

const EVENTS = {
  LOGIN: 'user_login',
  PET_CREATE: 'pet_create',
  PET_SWITCH: 'pet_switch',
  DIARY_CREATE: 'diary_create',
  HEALTH_CREATE: 'health_record_create',
  FEEDING_CREATE: 'feeding_record_create',
  REMINDER_CREATE: 'reminder_create',
  TODO_COMPLETE: 'todo_complete',
  AI_ASK: 'ai_ask',
  MEDIA_UPLOAD: 'media_upload',
  FEEDBACK_SUBMIT: 'feedback_submit',
  COMPANIONSHIP_CREATE: 'companionship_create',
  ANNIVERSARY_CREATE: 'anniversary_create',
  ANNIVERSARY_REMINDER_CREATE: 'anniversary_reminder_create',
  HEALTH_TREND_VIEW: 'health_trend_view',
  SUGGESTION_GENERATE: 'suggestion_generate',
  SUGGESTION_ACCEPT_REMINDER: 'suggestion_accept_reminder',
  SUGGESTION_DISMISS: 'suggestion_dismiss',
  FAMILY_INVITE_CREATE: 'family_invite_create',
  FAMILY_INVITE_ACCEPT: 'family_invite_accept',
  FAMILY_MEMBER_REMOVE: 'family_member_remove',
  COMMUNITY_POST_CREATE: 'community_post_create',
  COMMUNITY_POST_LIKE: 'community_post_like',
  COMMUNITY_COMMENT_CREATE: 'community_comment_create',
  COMMUNITY_FAVORITE: 'community_favorite',
  COMMUNITY_REPORT_CREATE: 'community_report_create',
  MESSAGE_READ: 'message_read',
  ADMIN_LOGIN: 'admin_login',
  ADMIN_CONTENT_APPROVE: 'admin_content_approve',
  ADMIN_CONTENT_TAKE_DOWN: 'admin_content_take_down',
  ADMIN_REPORT_RESOLVE: 'admin_report_resolve',
  ANNUAL_REPORT_VIEW: 'annual_report_view',
  SERVICE_FAVORITE: 'service_favorite',
  MEMBERSHIP_ORDER_CREATE: 'membership_order_create',
};

function safeProperties(properties = {}) {
  const blocked = ['phone', 'openid', 'unionid', 'password', 'token', 'content', 'message', 'answer'];
  const out = {};
  for (const [key, value] of Object.entries(properties || {})) {
    if (blocked.includes(key)) continue;
    out[key] = value;
  }
  return out;
}

function track(userId, eventName, properties = {}) {
  try {
    return store.insert('eventLogs', {
      user_id: userId || null,
      event_name: eventName,
      properties_json: safeProperties(properties),
      env: process.env.APP_ENV || 'development',
      occurred_at: new Date().toISOString(),
    });
  } catch (error) {
    console.warn('analytics failed:', error.message);
    return null;
  }
}

module.exports = { EVENTS, track };
