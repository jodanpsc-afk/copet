const petService = require('../pets/service');
const { requirePetAccess } = require('../../utils/permissions');
const reminderService = require('../reminders/service');
const recordService = require('../records/service');

function home(userId, query = {}) {
  const pets = petService.listPets(userId);
  const currentPet = query.pet_id ? petService.decoratePet(requirePetAccess(userId, query.pet_id)) : petService.getDefaultPet(userId);
  const todayTodos = reminderService.generateDueTasks(userId).filter((task) => !currentPet || task.pet_id === currentPet.id);
  const timeline = currentPet ? recordService.timeline(userId, { pet_id: currentPet.id }).slice(0, 3) : [];
  const health = currentPet ? recordService.listHealthRecords(userId, { pet_id: currentPet.id }).slice(0, 3) : [];
  let latestCompanionship = null;
  let todayAnniversaries = [];
  let suggestions = [];
  let unreadMessageCount = 0;
  let communityRecommendations = [];
  if (currentPet) {
    try { latestCompanionship = require('../companionship/service').latestRecord(userId, { pet_id: currentPet.id }); } catch {}
    try { todayAnniversaries = require('../anniversaries/service').todayCards(userId, { pet_id: currentPet.id }); } catch {}
    try { suggestions = require('../suggestions/service').list(userId, { pet_id: currentPet.id }).slice(0, 2); } catch {}
  }
  try { unreadMessageCount = require('../messages/service').unreadCount(userId).count; } catch {}
  try { communityRecommendations = require('../community/service').listPosts(userId, { limit: 3 }); } catch {}
  return {
    user_state: pets.length ? 'has_pet' : 'empty_pet',
    pets,
    current_pet: currentPet,
    today_todos: todayTodos,
    latest_timeline: timeline,
    latest_health_records: health,
    latest_companionship: latestCompanionship,
    today_anniversaries: todayAnniversaries,
    suggestions,
    unread_message_count: unreadMessageCount,
    community_recommendations: communityRecommendations,
    quick_actions: [
      { key: 'diary', label: '写日记', path: '/pages/diary-form/diary-form' },
      { key: 'reminder', label: '设提醒', path: '/pages/reminder-form/reminder-form' },
      { key: 'ai', label: '问 AI', path: '/pages/assistant/assistant' },
      { key: 'health', label: '记健康', path: '/pages/health/health' },
    ],
  };
}

module.exports = { home };
