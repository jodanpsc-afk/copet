const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');

Page({
  data: { pet: null, anniversaries: [], cards: [], form: { title: '', type: 'custom', date: '', remind_days_before: 1 } },
  onLoad() { this.setData({ pet: wx.getStorageSync('currentPet') || null }); },
  onShow() { if (requireLogin('/pages/anniversary/anniversary')) this.load(); },
  async load() { const pet = this.data.pet; if (!pet) return; const anniversaries = await request({ url: `/api/anniversaries?pet_id=${pet.id}` }); const cards = await request({ url: `/api/anniversaries/cards/today?pet_id=${pet.id}` }); this.setData({ anniversaries, cards }); },
  input(e) { this.setData({ [`form.${e.currentTarget.dataset.field}`]: e.detail.value }); },
  async submit() { const pet = this.data.pet; if (!pet) return; await request({ url: '/api/anniversaries', method: 'POST', data: { ...this.data.form, pet_id: pet.id } }); wx.showToast({ title: '已创建' }); this.setData({ form: { title: '', type: 'custom', date: '', remind_days_before: 1 } }); this.load(); },
  async reminder(e) { await request({ url: `/api/anniversaries/${e.currentTarget.dataset.id}/reminder`, method: 'POST' }); wx.showToast({ title: '提醒已生成' }); this.load(); }
});
