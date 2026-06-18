const { request } = require('../../utils/request');

Page({
  data: { pet: null, type: '喂食', types: ['喂食','饮水','疫苗','驱虫','洗澡','体重','用药','复诊'], date: '', time: '18:30', repeat: 'daily', remark: '', subscribeEnabled: false, saving: false },
  async onLoad(options) {
    const date = new Date().toISOString().slice(0,10);
    let pet = wx.getStorageSync('currentPet');
    if (options.pet_id) {
      const detail = await request({ url: `/api/pets/${options.pet_id}` });
      pet = detail.pet;
    }
    this.setData({ pet, date });
  },
  selectType(e) { this.setData({ type: e.currentTarget.dataset.type }); },
  onDate(e) { this.setData({ date: e.detail.value }); },
  onTime(e) { this.setData({ time: e.detail.value }); },
  onRemark(e) { this.setData({ remark: e.detail.value }); },
  async askSubscribe() {
    const tmplIds = ['demo-template-id'];
    if (!wx.requestSubscribeMessage || tmplIds[0] === 'demo-template-id') {
      wx.showToast({ title: '请替换订阅模板 ID', icon: 'none' });
      this.setData({ subscribeEnabled: false });
      return false;
    }
    try {
      const res = await new Promise((resolve, reject) => wx.requestSubscribeMessage({ tmplIds, success: resolve, fail: reject }));
      const enabled = tmplIds.some((id) => res[id] === 'accept');
      this.setData({ subscribeEnabled: enabled });
      return enabled;
    } catch (e) {
      this.setData({ subscribeEnabled: false });
      return false;
    }
  },
  async submit() {
    if (!this.data.pet?.id) return wx.showToast({ title: '请先创建宠物档案', icon: 'none' });
    this.setData({ saving: true });
    try {
      await request({ url: '/api/reminders', method: 'POST', data: { pet_id: this.data.pet.id, type: this.data.type, title: this.data.remark || this.data.type, due_time: `${this.data.date}T${this.data.time}:00`, repeat_rule: this.data.repeat, remark: this.data.remark, subscribe_message_enabled: this.data.subscribeEnabled } });
      wx.showToast({ title: '提醒已保存' });
      wx.switchTab({ url: '/pages/home/home' });
    } finally { this.setData({ saving: false }); }
  }
});
