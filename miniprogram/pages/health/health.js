const { request } = require('../../utils/request');
const { chooseAndUpload } = require('../../utils/media');

Page({
  data: { pet: null, records: [], type: 'weight', currentTypeLabel: '体重', types: [{ key: 'weight', label: '体重', short: 'kg' }, { key: 'vaccine', label: '疫苗', short: '苗' }, { key: 'deworm', label: '驱虫', short: '虫' }, { key: 'bath', label: '洗澡', short: '澡' }, { key: 'medical', label: '就医', short: '医' }, { key: 'medication', label: '用药', short: '药' }, { key: 'symptom', label: '症状', short: '症' }], weight: '', itemName: '', nextReminderTime: '', remark: '', media: [], saving: false },
  async onLoad(options) {
    this.petId = options.pet_id || wx.getStorageSync('currentPet')?.id;
    let pet = wx.getStorageSync('currentPet');
    if (options.pet_id) {
      const detail = await request({ url: `/api/pets/${options.pet_id}` });
      pet = detail.pet;
    }
    this.setData({ pet });
    this.load();
  },
  async load() { if (this.petId) this.setData({ records: await request({ url: `/api/health-records?pet_id=${this.petId}` }) }); },
  selectType(e) {
    const type = e.currentTarget.dataset.type;
    const current = this.data.types.find((item) => item.key === type);
    this.setData({ type, currentTypeLabel: current?.label || '健康' });
  },
  onInput(e) { this.setData({ [e.currentTarget.dataset.field]: e.detail.value }); },
  async chooseMedia() {
    try {
      const media = await chooseAndUpload({ count: 3, mediaType: ['image'], bizType: 'health_record', visibility: 'private' });
      this.setData({ media: [...this.data.media, ...media] });
    } catch (e) {}
  },
  async saveHealth() {
    if (!this.petId) return wx.showToast({ title: '请先创建宠物档案', icon: 'none' });
    if (this.data.type === 'weight' && !this.data.weight) return wx.showToast({ title: '请填写体重', icon: 'none' });
    this.setData({ saving: true });
    try {
      const data = this.data.type === 'weight'
        ? { weight: this.data.weight }
        : { name: this.data.itemName, next_reminder_time: this.data.nextReminderTime };
      await request({ url: '/api/health-records', method: 'POST', data: { pet_id: this.petId, type: this.data.type, record_date: new Date().toISOString().slice(0,10), data, next_reminder_time: this.data.nextReminderTime, remark: this.data.remark || this.data.itemName, media_ids: this.data.media.map((m) => m.id) } });
      wx.showToast({ title: '已记录' });
      this.setData({ weight: '', itemName: '', nextReminderTime: '', remark: '', media: [] });
      this.load();
    } finally { this.setData({ saving: false }); }
  },
  goTrend() { wx.navigateTo({ url: '/pages/health-trend/health-trend' }); }
});
