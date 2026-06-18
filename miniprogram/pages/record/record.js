const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');

Page({
  data: { timeline: [], pet: null },
  onShow() { if (requireLogin('/pages/record/record')) this.load(); },
  async load() {
    const pet = wx.getStorageSync('currentPet');
    const url = pet?.id ? `/api/timeline?pet_id=${pet.id}` : '/api/timeline';
    this.setData({ pet, timeline: await request({ url }) });
  },
  add() { wx.navigateTo({ url: '/pages/diary-form/diary-form' }); }
});
