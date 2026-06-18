const { request } = require('../../utils/request');

Page({
  data: { detail: null },
  onLoad(options) { this.petId = options.pet_id || wx.getStorageSync('currentPet')?.id; this.load(); },
  async load() { if (!this.petId) return; this.setData({ detail: await request({ url: `/api/pets/${this.petId}` }) }); },
  goDiary() { wx.navigateTo({ url: `/pages/diary-form/diary-form?pet_id=${this.petId}` }); },
  goReminder() { wx.navigateTo({ url: `/pages/reminder-form/reminder-form?pet_id=${this.petId}` }); },
  goHealth() { wx.navigateTo({ url: `/pages/health/health?pet_id=${this.petId}` }); },
  goAI() { wx.setStorageSync('pendingAiPetId', this.petId); wx.switchTab({ url: '/pages/assistant/assistant' }); }
});
