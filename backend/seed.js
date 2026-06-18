const store = require('./src/infra/store');
const auth = require('./src/domains/auth/service');
const pets = require('./src/domains/pets/service');
const records = require('./src/domains/records/service');
const reminders = require('./src/domains/reminders/service');

store.clear();

const login = auth.loginWithWechat({ code: 'seed_user', nickname: '小周', avatar: '/images/copet-user-a.svg' });
const userId = login.user.id;
const pet = pets.createPet(userId, {
  name: '可乐', type: '猫', breed: '英短银渐层', gender: '未知', birth_date: '2024-03-20', home_date: '2024-06-01', weight: 4.2, avatar: '/images/copet-cat.svg'
});
records.createDiary(userId, { pet_ids: [pet.id], type: '日常记录', content: '晒太阳的时候睡着了，爪子还搭在窗台边。', mood: '被治愈', visibility: 'private', topic_tags: ['日常记录'] });
records.createHealthRecord(userId, { pet_id: pet.id, type: 'weight', record_date: new Date().toISOString().slice(0, 10), data: { weight: 4.2 }, remark: '食欲正常' });
reminders.createReminder(userId, { pet_id: pet.id, type: '喂食', title: '晚饭 45g', due_time: new Date().toISOString(), repeat_rule: 'daily', remark: '观察食欲' });

console.log(JSON.stringify({ token: login.token, user: login.user, pet }, null, 2));
