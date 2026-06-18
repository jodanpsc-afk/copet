const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');

Page({
  data: { pet: null, suggestions: [] },
  onLoad() { this.setData({ pet: wx.getStorageSync('currentPet') || null }); },
  onShow() { if (requireLogin('/pages/suggestions/suggestions')) this.load(); },
  async load() {
    const pet = this.data.pet;
    if (!pet) return;
    const suggestions = await request({ url: `/api/suggestions?pet_id=${pet.id}` });
    this.setData({ suggestions });
  },
  async generate() {
    const pet = this.data.pet;
    if (!pet) return wx.showToast({ title: '请先创建宠物', icon: 'none' });
    await request({ url: '/api/suggestions/generate', method: 'POST', data: { pet_id: pet.id } });
    this.load();
  },
  async dismiss(e) {
    await request({ url: `/api/suggestions/${e.currentTarget.dataset.id}/dismiss`, method: 'POST' });
    this.load();
  },
  async accept(e) {
    await request({ url: `/api/suggestions/${e.currentTarget.dataset.id}/accept-reminder`, method: 'POST' });
    wx.showToast({ title: '已转为提醒' });
    this.load();
  }
});
